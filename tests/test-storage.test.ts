import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const launcher = 'scripts/run-tests.mjs';
const storageName = 'YBH_Company-test-temp';
const probe = `
  import { after, test } from 'node:test';
  import { tmpdir } from 'node:os';
  import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
  import assert from 'node:assert/strict';
  import path from 'node:path';
  let last;
  for (const name of ['one', 'two']) test(name, t => {
    last = tmpdir();
    writeFileSync(path.join(last, 'payload'), process.env.ATTEMPT);
    if (name !== 'one') return;
    if (process.env.MODE === 'marker-error') mkdirSync(path.join(last, 'success.json'));
    if (process.env.MODE === 'marker-io') {
      const { token } = JSON.parse(readFileSync(path.join(last, 'owner.json'), 'utf8'));
      const pending = path.join(process.env.YBH_TEST_HISTORY_INVOCATION, 'publish-' + token + '.tmp');
      writeFileSync(pending, 'injected exclusive-write collision');
    }
    if (process.env.MODE === 'case-error') t.after(() => { throw Error('probe case teardown'); });
    if (process.env.MODE === 'exit-17') process.exit(17);
  });
  after(() => {
    assert(!existsSync(path.join(last, 'success.json')), 'premature success marker in file teardown');
    if (process.env.MODE === 'file-error') throw Error('probe file teardown');
    if (process.env.MODE === 'exit-0') process.exit(0);
  });
`;

function fixture(t: TestContext) {
  const root = mkdtempSync(path.join(realpathSync.native(tmpdir()), 'retention-test-'));
  assert.equal(realpathSync.native(root), root);
  t.after(() => {
    assert.equal(realpathSync.native(root), root);
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  const inherited = path.join(root, 'inherited');
  mkdirSync(inherited);
  const storage = path.join(root, storageName);
  const file = path.join(root, 'probe-history.test.mjs');
  writeFileSync(file, probe);
  function environment(attempt: string, mode = '') {
    const env: NodeJS.ProcessEnv = {
      ...process.env, TEMP: inherited, TMP: inherited, TMPDIR: inherited,
      GITHUB_ACTIONS: 'true', RUNNER_TEMP: root, ATTEMPT: attempt, MODE: mode,
    };
    delete env.NODE_TEST_CONTEXT;
    return env;
  }
  function run(attempt: string, mode = '', selected = file) {
    const result = spawnSync(process.execPath, [launcher, selected], {
      env: environment(attempt, mode), encoding: 'utf8', timeout: 20000,
    });
    if (result.error) throw result.error;
    const expected = ['case-error', 'file-error', 'exit-17'].includes(mode) ? 1 : 0;
    assert.equal(result.status, expected, result.stderr + result.stdout);
    return result;
  }
  function records() {
    const history = path.join(storage, 'history');
    return readdirSync(history).flatMap(group => {
      const groupPath = path.join(history, group);
      return readdirSync(groupPath, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => {
        const directory = path.join(groupPath, entry.name);
        const names = readdirSync(directory, { withFileTypes: true });
        const statuses = names.filter(item => item.isFile()).map(item => item.name);
        const { file: entryFile, condition } = JSON.parse(readFileSync(path.join(directory, 'owner.json'), 'utf8'));
        const payload = path.join(directory, 'payload');
        return {
          directory, entryFile, condition,
          status: statuses.includes('success.json') ? 'success' : statuses.includes('failed.json') ? 'failed' : 'pending',
          attempt: existsSync(payload) ? readFileSync(payload, 'utf8') : '',
        };
      });
    });
  }
  return { root, inherited, storage, file, environment, run, records };
}

test('publishes only after teardown and a normal runner exit, preserving prior successes on failures and interruption', t => {
  const f = fixture(t);
  f.run('baseline');
  f.run('case', 'case-error');
  f.run('file', 'file-error');
  f.run('interrupted', 'exit-17');
  f.run('early-zero', 'exit-0');
  assert.deepEqual(f.records().filter(r => r.status === 'success').map(r => r.attempt), ['baseline', 'baseline']);
  f.run('recovery');
  assert.deepEqual(f.records().map(r => `${r.condition} ${r.status} ${r.attempt}`).sort(), [
    'one failed case', 'one failed file', 'one pending early-zero', 'one pending interrupted', 'one success recovery',
    'two failed case', 'two failed file', 'two pending early-zero', 'two success recovery',
  ]);
  assert.deepEqual(readdirSync(f.inherited), []);
});

test('refuses an aliased storage root before launching any tests', t => {
  const f = fixture(t);
  const outside = path.join(f.root, 'outside');
  mkdirSync(outside);
  symlinkSync(outside, f.storage, process.platform === 'win32' ? 'junction' : 'dir');
  const result = spawnSync(process.execPath, [launcher, f.file], {
    env: f.environment('aliased'), encoding: 'utf8', timeout: 20000,
  });
  assert.equal(result.status, 1, result.stderr + result.stdout);
  assert.match(result.stderr, /Aliased test storage directory/);
  assert.deepEqual(readdirSync(outside), []);
});

test('prunes only intact owned successes and preserves conflicts, unknown markers, and external links', t => {
  const f = fixture(t);
  const outside = path.join(f.root, 'outside');
  mkdirSync(outside);
  const canary = path.join(outside, 'canary');
  writeFileSync(canary, 'preserved');
  const preserved = new Set<string>();
  const changes = [
    (directory: string) => writeFileSync(path.join(directory, 'success.json'), '{'),
    (directory: string) => writeFileSync(path.join(directory, 'failed.json'), '{}'),
    (directory: string) => writeFileSync(path.join(directory, 'success.extra'), '{}'),
    (directory: string) => {
      const marker = path.join(directory, 'owner.json');
      const owner = JSON.parse(readFileSync(marker, 'utf8'));
      writeFileSync(marker, JSON.stringify({ ...owner, condition: 'other condition' }));
    },
    (directory: string) => {
      const marker = path.join(directory, 'success.json');
      const result = JSON.parse(readFileSync(marker, 'utf8'));
      writeFileSync(marker, JSON.stringify({ ...result, exitCode: 1 }));
    },
    (directory: string) => symlinkSync(outside, path.join(directory, 'external'), process.platform === 'win32' ? 'junction' : 'dir'),
    (directory: string) => linkSync(canary, path.join(directory, 'external-file')),
  ];
  for (const [index, change] of changes.entries()) {
    const attempt = String(index);
    f.run(attempt);
    const damaged = f.records().find(r => r.attempt === attempt && r.condition === 'one')!;
    change(damaged.directory);
    preserved.add(damaged.directory);
  }
  const group = path.dirname([...preserved][0]);
  const unknown = path.join(group, 'run-legacy');
  mkdirSync(unknown);
  writeFileSync(path.join(unknown, 'success.json'), '{}');
  const junction = path.join(group, 'run-linked');
  symlinkSync(outside, junction, process.platform === 'win32' ? 'junction' : 'dir');
  f.run('healthy');
  for (const directory of [...preserved, unknown, junction]) assert(existsSync(directory), directory);
  assert.equal(readFileSync(canary, 'utf8'), 'preserved');
  for (const entry of readdirSync(group)) {
    const directory = path.join(group, entry);
    if (![...preserved, unknown, junction].includes(directory)) {
      assert.equal(readFileSync(path.join(directory, 'payload'), 'utf8'), 'healthy');
    }
  }
  assert.equal(readdirSync(group).length, preserved.size + 3);
});

test('isolates marker conflicts and recovers other conditions on later success', t => {
  const f = fixture(t);
  f.run('baseline');
  assert.match(f.run('conflict', 'marker-error').stderr, /could not publish a result/);
  assert.deepEqual(f.records().map(r => `${r.condition} ${r.status} ${r.attempt}`).sort(), [
    'one pending conflict', 'one success baseline', 'two success conflict',
  ]);
  const io = f.run('write-failure', 'marker-io');
  assert.match(io.stderr, /could not publish a result.*EEXIST/);
  assert.deepEqual(f.records().map(r => `${r.condition} ${r.status} ${r.attempt}`).sort(), [
    'one pending conflict', 'one pending write-failure', 'one success baseline', 'two success write-failure',
  ]);
  f.run('recovery');
  assert.deepEqual(f.records().map(r => `${r.condition} ${r.status} ${r.attempt}`).sort(), [
    'one pending conflict', 'one pending write-failure', 'one success recovery', 'two success recovery',
  ]);
});

test('continues past an actual Windows sharing violation and prunes after release', {
  skip: process.platform !== 'win32', timeout: 30000,
}, async t => {
  const f = fixture(t);
  f.run('baseline');
  const locked = f.records().find(r => r.condition === 'one')!;
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    "$stream = [IO.File]::Open($env:YBH_LOCK_PATH, 'Open', 'Read', 'ReadWrite'); " +
    "try { [Console]::WriteLine('locked'); [Console]::ReadLine() | Out-Null } finally { $stream.Dispose() }",
  ], { env: { ...process.env, YBH_LOCK_PATH: path.join(locked.directory, 'payload') } });
  const exited = once(child, 'close');
  try {
    const ready = await Promise.race([once(child.stdout, 'data'), exited]);
    assert.match(String(ready[0]), /locked/);
    assert.match(f.run('locked').stderr, /could not prune a completed run/);
    assert(existsSync(path.join(locked.directory, 'success.json')));
    assert.deepEqual(f.records().filter(r => r.condition === 'two').map(r => r.attempt), ['locked']);
  } finally {
    child.stdin.end('\n');
    await exited;
  }
  f.run('unlocked');
  assert.deepEqual(f.records().map(r => r.attempt), ['unlocked', 'unlocked']);
});

test('concurrent runs retain one success per path and condition, while bare Node does not retain', async t => {
  const f = fixture(t);
  const secondDir = path.join(f.root, 'other');
  mkdirSync(secondDir);
  const second = path.join(secondDir, path.basename(f.file));
  writeFileSync(second, probe);
  f.run('first');
  await Promise.all([f.file, f.file, second, second].map((file, index) =>
    promisify(execFile)(process.execPath, [launcher, file], {
      env: f.environment(`concurrent-${index}`), timeout: 20000,
    })));
  const retained = f.records();
  assert.equal(retained.length, 4);
  assert(retained.every(r => r.status === 'success' && r.attempt.startsWith('concurrent-')));
  assert.equal(new Set(retained.map(r => JSON.stringify([r.entryFile, r.condition]))).size, 4);
  const direct = spawnSync(process.execPath, ['--import', 'tsx', '--test', f.file], {
    env: f.environment('direct'), encoding: 'utf8', timeout: 20000,
  });
  assert.equal(direct.status, 0, direct.stderr + direct.stdout);
  assert.deepEqual(f.records(), retained);
  assert.equal(readFileSync(path.join(f.inherited, 'payload'), 'utf8'), 'direct');
});
