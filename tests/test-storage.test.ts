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
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { directoryIdentity, historyRunPathLength, windowsHistoryTempLimit } from '../scripts/test-temp.mjs';

const launcher = 'scripts/run-tests.mjs';
const storageName = process.platform === 'win32' ? 'ybh-t' : 'YBH_Company-test-temp';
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
  const runnerBase = process.platform === 'win32' && process.env.GITHUB_ACTIONS === 'true'
    ? process.env.RUNNER_TEMP || tmpdir() : tmpdir();
  let base = realpathSync.native(runnerBase);
  // A nested runner needs room for its own fixture prefix. Use a fresh sibling
  // under the nearest physical ancestor that can leave that room.
  if (process.platform === 'win32') {
    while (historyRunPathLength(path.join(base, 't-XXXXXX', storageName)) > windowsHistoryTempLimit) {
      const parent = path.dirname(base);
      if (parent === base) throw new Error('No physical ancestor can fit a nested History test fixture');
      base = parent;
    }
  }
  directoryIdentity(base);
  const root = mkdtempSync(path.join(base, 't-'));
  assert.equal(path.dirname(root), base);
  const rootIdentity = directoryIdentity(root);
  t.after(() => {
    assert.equal(directoryIdentity(root), rootIdentity);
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
  function run(attempt: string, mode = '', selected = file, replaySource?: string, flags: string[] = [], preload?: string) {
    const launcherArgs = preload ? ['--import', pathToFileURL(preload).href, launcher] : [launcher];
    const result = spawnSync(process.execPath, [...launcherArgs, ...flags, selected], {
      env: { ...environment(attempt, mode), YBH_REPLAY_SOURCE: replaySource }, encoding: 'utf8', timeout: 20000,
    });
    if (result.error) throw result.error;
    const expected = ['case-error', 'file-error', 'exit-17', 'child-error', 'cancelled'].includes(mode) ? 1 : 0;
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

test('rejects a Windows runner root that cannot leave room for History fixtures', { skip: process.platform !== 'win32' }, t => {
  const f = fixture(t);
  const longRunner = path.join(f.root, 'x'.repeat(120));
  const result = spawnSync(process.execPath, [launcher, f.file], {
    env: { ...f.environment('too-long'), RUNNER_TEMP: longRunner }, encoding: 'utf8', timeout: 20000,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Windows History test TEMP would be \d+ characters \(maximum 128\).*shorter RUNNER_TEMP/);
  assert(!existsSync(longRunner));
  assert(!existsSync(f.storage));
});

test('preserves staged failures replayed under a later successful invocation', t => {
  const f = fixture(t);
  writeFileSync(f.file, `
    import { after, test } from 'node:test';
    import { tmpdir } from 'node:os';
    import { readFileSync, writeFileSync } from 'node:fs';
    import path from 'node:path';
    const invocation = process.env.YBH_TEST_HISTORY_INVOCATION;
    const source = process.env.YBH_REPLAY_SOURCE;
    if (!source) test('target', () => {
      writeFileSync(path.join(tmpdir(), 'payload'), process.env.ATTEMPT);
      if (process.env.MODE !== 'file-error') return;
      const { token } = JSON.parse(readFileSync(path.join(tmpdir(), 'owner.json'), 'utf8'));
      writeFileSync(path.join(invocation, 'publish-' + token + '.tmp'), 'block publication');
      after(() => { throw Error('probe file teardown'); });
    });
    if (source) test('copy prior result', () => {
      const bytes = readFileSync(source);
      const staged = JSON.parse(bytes);
      staged.invocationId = process.env.YBH_TEST_HISTORY_INVOCATION_ID;
      writeFileSync(path.join(invocation, path.basename(source)),
        process.env.MODE === 'rebinding' ? JSON.stringify(staged) : bytes);
    });
  `);
  f.run('baseline');
  f.run('failed', 'file-error');
  const pendingFiles = () => readdirSync(f.storage).filter(name => name.startsWith('history-invocation-')).flatMap(name => {
    const invocation = path.join(f.storage, name);
    return readdirSync(invocation).filter(marker => /^[a-f0-9-]{36}\.json$/.test(marker))
      .map(marker => path.join(invocation, marker));
  });
  const [prior] = pendingFiles();
  assert(prior);
  for (const [mode, reason] of [['replay', /Invalid staged result/], ['rebinding', /Run ownership or result marker conflicts/]] as const) {
    assert.match(f.run('success', mode, f.file, prior).stderr, reason);
    assert.deepEqual(f.records().filter(r => r.condition === 'target').map(r => [r.status, r.attempt]).sort(), [
      ['pending', 'failed'], ['success', 'baseline'],
    ]);
  }
  const raw = readFileSync(prior, 'utf8');
  const retained = pendingFiles().map(marker => readFileSync(marker, 'utf8'));
  assert.equal(retained.length, 3);
  assert.equal(retained.filter(bytes => bytes === raw).length, 2);
});

test('keeps automatic cleanup limited to standard selectors and concurrency options', t => {
  const f = fixture(t);
  f.run('baseline');
  const original = f.records().sort((a, b) => a.condition.localeCompare(b.condition));
  const setup = path.join(f.root, 'custom-setup.mjs');
  writeFileSync(setup, "export function globalSetup() { console.log('custom setup ran'); }");

  const custom = [
    ['--test-reporter=tap', '--test-reporter-destination=stdout'],
    ['--test_reporter', 'tap', '--test_reporter_destination', 'stdout'],
    ['--test_reporter=tap', '--test_reporter_destination=stdout'],
    ['--test-global-setup', setup],
    ['--test_global_setup=' + setup],
    ['--test_global_setup', setup],
    ['--no-warnings'],
    // An option-shaped argument after a selector also makes the run ineligible.
    [f.file, '--test_reporter=tap'],
  ];
  for (const [index, args] of custom.entries()) {
    const positionalFirst = args[0] === f.file;
    const selectors = positionalFirst ? args.slice(0, -1) : args;
    const selected = positionalFirst ? args.at(-1) : f.file;
    const result = f.run('custom-' + index, '', selected, undefined, selectors);
    if (!positionalFirst && args.some(arg => /reporter/.test(arg))) assert.match(result.stdout, /TAP version/);
    if (args.some(arg => /setup/.test(arg))) assert.match(result.stdout, /custom setup ran/);
    assert.deepEqual(f.records().filter(r => r.status === 'success').sort((a, b) => a.condition.localeCompare(b.condition)), original);
    assert.equal(f.records().filter(r => r.attempt === 'custom-' + index && r.status === 'pending').length, 2);
  }

  const standard = [
    [], ['--test-concurrency=0'], ['--test-concurrency', '1'],
    ['--test_concurrency=2'], ['--test_concurrency', '2'],
  ];
  let previous = original;
  for (const [index, flags] of standard.entries()) {
    const attempt = 'standard-' + index;
    f.run(attempt, '', f.file, undefined, flags);
    assert(previous.every(record => !existsSync(record.directory)));
    previous = f.records().filter(r => r.status === 'success');
    assert.equal(previous.length, 2);
    assert(previous.every(record => record.attempt === attempt));
  }
  assert.equal(f.records().filter(r => r.status === 'pending').length, 2 * custom.length);
});

test('keeps the default test files when only concurrency is specified', t => {
  const f = fixture(t);
  const preload = path.join(f.root, 'runner-arguments.mjs');
  writeFileSync(preload, `
    import childProcess from 'node:child_process';
    import { syncBuiltinESMExports } from 'node:module';
    childProcess.spawnSync = (_command, args) => {
      console.log(JSON.stringify(args));
      return { status: 23, signal: null };
    };
    syncBuiltinESMExports();
  `);
  for (const flags of [['--test-concurrency=4'], ['--test_concurrency', '4']]) {
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, launcher, ...flags], {
      env: f.environment('default-selection'), encoding: 'utf8', timeout: 20000,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 23, result.stderr + result.stdout);
    assert.deepEqual(JSON.parse(result.stdout).slice(-flags.length - 1), [...flags, 'tests/*.test.ts']);
  }
});

test('preserves complete artifacts when Node reports skipped, TODO or unverified execution', t => {
  const f = fixture(t);
  writeFileSync(f.file, `
    import { test } from 'node:test';
    import { tmpdir } from 'node:os';
    import { mkdirSync, writeFileSync } from 'node:fs';
    import path from 'node:path';
    const mode = process.env.MODE;
    const mark = name => writeFileSync(path.join(tmpdir(), name), process.env.ATTEMPT);
    test('parent', async t => {
      mark('payload');
      if (mode === 'blocked-evidence') mkdirSync(path.join(process.env.YBH_TEST_HISTORY_INVOCATION, 'history-completion.json'));
      if (mode === 'ambiguous-owner') t.diagnostic('ybh-history-owner:' + 'a'.repeat(64));
      if (mode === 'skip-parent') t.skip('runtime parent skip');
      const timeout = mode === 'cancelled' ? 10 : undefined;
      await t.test('child', { skip: mode === 'skip-option' || mode === 'forged-evidence', timeout }, async t => {
        if (timeout) { await new Promise(resolve => setTimeout(resolve, 40)); return; }
        if (mode === 'todo') t.todo('runtime child todo');
        await t.test('grandchild', t => {
          if (mode === 'skip-runtime') { t.skip('runtime grandchild skip'); return; }
          mark('child-only-artifact');
        });
      });
    });
  `);
  f.run('baseline');
  const [original] = f.records();
  const originalArtifact = path.join(original.directory, 'child-only-artifact');
  assert.equal(original.status, 'success');
  const originalMarker = readFileSync(path.join(original.directory, 'success.json'), 'utf8');
  const other = path.join(f.root, 'second-history.test.mjs');
  writeFileSync(other, "import { test } from 'node:test'; test('independent', () => {});");
  const helper = path.join(f.root, 'helper.test.mjs');
  writeFileSync(helper, `
    import { test } from 'node:test';
    import { writeFileSync } from 'node:fs';
    import path from 'node:path';
    test('unrelated worker', () => {
      const receipt = {
        schema: 'ybh-history-test-completion/v1',
        invocationId: process.env.YBH_TEST_HISTORY_INVOCATION_ID,
        complete: [[${JSON.stringify(f.file)}, 'parent']],
      };
      writeFileSync(path.join(process.env.YBH_TEST_HISTORY_INVOCATION, 'history-completion.json'), JSON.stringify(receipt));
      console.log(JSON.stringify(receipt));
    });
  `);
  const transportProbe = path.join(f.root, 'transport-probe.mjs');
  writeFileSync(transportProbe, `
    import childProcess from 'node:child_process';
    import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    import path from 'node:path';
    import { directoryIdentity } from ${JSON.stringify(pathToFileURL(path.resolve('scripts/test-temp.mjs')).href)};
    const spawn = childProcess.spawnSync;
    childProcess.spawnSync = (command, args, options) => {
      if (process.env.MODE === 'pipe-io') {
        return spawn(command, args, { ...options, stdio: ['inherit', 'inherit', 'inherit', 'ignore'] });
      }
      const result = spawn(command, args, options);
      if (process.env.MODE === 'rebound-directory') {
        const invocation = options.env.YBH_TEST_HISTORY_INVOCATION;
        const name = readdirSync(invocation).find(file => /^[a-f0-9-]{36}\\.json$/.test(file));
        const marker = path.join(invocation, name);
        const staged = JSON.parse(readFileSync(marker, 'utf8'));
        const group = path.dirname(staged.directory);
        const relative = path.relative(${JSON.stringify(f.root)}, group);
        if (!relative.startsWith(path.join(${JSON.stringify(storageName)}, 'history') + path.sep) ||
            relative.split(path.sep).length !== 3) throw Error('Unexpected synthetic group');
        directoryIdentity(group);
        const owner = JSON.parse(readFileSync(path.join(staged.directory, 'owner.json'), 'utf8'));
        const directory = mkdtempSync(path.join(group, 'run-'));
        writeFileSync(path.join(directory, 'owner.json'), JSON.stringify({
          ...owner, run: path.basename(directory), directoryIdentity: directoryIdentity(directory),
        }));
        writeFileSync(path.join(directory, 'payload'), process.env.ATTEMPT);
        writeFileSync(marker, JSON.stringify({ ...staged, directory }));
        return result;
      }
      result.output[3] = Buffer.from('{');
      return result;
    };
    syncBuiltinESMExports();
  `);
  const forged = f.run('forged-evidence', 'forged-evidence', f.file, undefined, [helper]);
  assert.match(forged.stderr, /conflicting completion file/);
  assert.match(forged.stdout, /skipped 1/);
  const pipeFailure = f.run('pipe-io', 'pipe-io', f.file, undefined, [], transportProbe);
  if (process.platform === 'win32') assert.match(pipeFailure.stderr, /could not send completion evidence/);
  assert.match(f.run('truncated', 'truncated', f.file, undefined, [], transportProbe).stderr,
    /could not verify completion evidence/);
  f.run('rebound-directory', 'rebound-directory', f.file, undefined, [], transportProbe);
  for (const mode of ['skip-option', 'skip-runtime', 'skip-parent', 'todo', 'custom-reporter', 'blocked-evidence', 'ambiguous-owner']) {
    const flags = mode === 'custom-reporter' ? ['--test-reporter=tap'] : mode === 'blocked-evidence' ? [] : [other];
    const result = f.run(mode, mode, f.file, undefined, flags);
    if (mode === 'blocked-evidence') assert.match(result.stderr, /conflicting completion file/);
    assert.deepEqual(f.records().filter(r => r.condition === 'parent' && r.status === 'success'), [original]);
    assert.equal(readFileSync(originalArtifact, 'utf8'), 'baseline');
    assert.equal(readFileSync(path.join(original.directory, 'success.json'), 'utf8'), originalMarker);
  }
  assert.match(f.run('cancelled', 'cancelled').stdout, /cancelled [1-9]/);
  assert.deepEqual(f.records().filter(r => r.condition === 'parent' && r.status === 'success'), [original]);
  assert.equal(readFileSync(originalArtifact, 'utf8'), 'baseline');
  assert.deepEqual(f.records().filter(r => r.condition === 'independent').map(r => r.status), ['success']);
  assert.deepEqual(f.records().filter(r => r.status === 'pending').map(r => r.attempt).sort(), [
    'ambiguous-owner', 'blocked-evidence', 'custom-reporter', 'forged-evidence', 'pipe-io', 'rebound-directory',
    'rebound-directory', 'skip-option', 'skip-parent', 'skip-runtime', 'todo', 'truncated',
  ]);
  f.run('replacement');
  assert(!existsSync(original.directory));
  const [replacement] = f.records().filter(r => r.condition === 'parent' && r.status === 'success');
  assert.equal(readFileSync(path.join(replacement.directory, 'child-only-artifact'), 'utf8'), 'replacement');
});

test('stores descendants and overlapping parent callbacks in the owning top-level run', t => {
  const f = fixture(t);
  writeFileSync(f.file, `
    import { describe, test } from 'node:test';
    import assert from 'node:assert/strict';
    import { tmpdir } from 'node:os';
    import { writeFileSync } from 'node:fs';
    import path from 'node:path';
    function mark(name, directory) {
      for (const value of [tmpdir(), process.env.TEMP, process.env.TMP, process.env.TMPDIR]) {
        assert.equal(value, directory);
      }
      writeFileSync(path.join(directory, name), process.env.ATTEMPT);
    }
    if (process.env.MODE === 'suite-child') {
      describe('parent', () => test('child', () => mark('child-artifact', tmpdir())));
    } else test('parent', async t => {
      const parent = tmpdir();
      mark('before-child', parent);
      t.after(() => mark('parent-teardown', parent));
      const entered = Promise.withResolvers();
      const release = Promise.withResolvers();
      const callback = entered.promise.then(() => {
        try { mark('parent-during-child', parent); }
        finally { release.resolve(); }
      });
      await t.test('child', async t => {
        mark('child-artifact', parent);
        t.after(() => mark('child-teardown', parent));
        entered.resolve();
        await release.promise;
        await t.test('grandchild', () => mark('grandchild-artifact', parent));
        mark('after-grandchild', parent);
      });
      await callback;
      mark('after-child', parent);
      await t.test('sibling', () => mark('sibling-artifact', parent));
      mark('after-sibling', parent);
    });
  `);
  f.run('old');
  const [baseline] = f.records();
  assert.deepEqual(f.records().map(r => [r.condition, r.status]), [['parent', 'success']]);
  const artifacts = [
    'after-child', 'after-grandchild', 'after-sibling', 'before-child', 'child-artifact',
    'child-teardown', 'grandchild-artifact', 'parent-during-child', 'parent-teardown', 'sibling-artifact',
  ];
  const assertArtifacts = (directory: string, attempt: string) => {
    assert.deepEqual(readdirSync(directory).filter(name => !['owner.json', 'success.json'].includes(name)).sort(), artifacts);
    for (const file of artifacts) assert.equal(readFileSync(path.join(directory, file), 'utf8'), attempt);
  };
  assertArtifacts(baseline.directory, 'old');

  f.run('suite', 'suite-child');
  f.run('filtered', '', f.file, undefined, ['--test-name-pattern=parent', '--test-skip-pattern=sibling']);
  assert.deepEqual(f.records(), [baseline]);
  assertArtifacts(baseline.directory, 'old');
  const untracked = readdirSync(f.storage).filter(name => name.startsWith('history-untracked-')).map(name => path.join(f.storage, name));
  assert.equal(untracked.length, 2);
  assert.deepEqual(untracked.map(dir => readFileSync(path.join(dir, 'child-artifact'), 'utf8')).sort(), ['filtered', 'suite']);
  for (const dir of untracked) assert(!existsSync(path.join(dir, 'sibling-artifact')));

  f.run('new');
  const [recovered] = f.records();
  assert.equal(f.records().length, 1);
  assert.equal(recovered.status, 'success');
  assert(!existsSync(baseline.directory));
  assertArtifacts(recovered.directory, 'new');
});

test('keeps native child scheduling and preserves successes after suite-only or failed child runs', t => {
  const f = fixture(t);
  writeFileSync(f.file, `
    import { describe, test } from 'node:test';
    import { tmpdir } from 'node:os';
    import { writeFileSync } from 'node:fs';
    import { setTimeout } from 'node:timers/promises';
    import path from 'node:path';
    const mode = process.env.MODE;
    const mark = (name) => writeFileSync(path.join(tmpdir(), name), process.env.ATTEMPT);
    if (mode === 'suite-parallel') {
      describe('suite', { concurrency: true }, () => {
        test('first', async () => { mark('first-artifact'); await setTimeout(30); });
        test('second', () => mark('second-artifact'));
      });
    } else {
      test('parent', { concurrency: mode === 'parallel' }, async t => {
        const parent = tmpdir();
        mark('payload');
        if (mode === 'unawaited') {
          t.test('unobserved', async () => { await setTimeout(30); mark('completed-child'); });
          return;
        }
        if (mode === 'child-error') await t.test('failed child', () => { throw Error('child failed'); });
        if (mode === 'parallel') {
          await Promise.all([
            t.test('first', async () => { await setTimeout(30); mark('first-child'); }),
            t.test('second', () => mark('second-child')),
          ]);
          if (tmpdir() !== parent) throw Error('parent scope changed');
        }
      });
    }
  `);
  f.run('baseline');
  f.run('unawaited', 'unawaited');
  const completed = f.records().find(r => r.status === 'success')!;
  assert.equal(completed.attempt, 'unawaited');
  assert(existsSync(path.join(completed.directory, 'completed-child')));
  f.run('child-error', 'child-error');
  f.run('suite-parallel', 'suite-parallel');
  assert.deepEqual(f.records().filter(r => r.status === 'success'), [completed]);
  f.run('parallel', 'parallel');
  const runs = f.records();
  assert.deepEqual(runs.map(r => [r.condition, r.status, r.attempt]).sort(), [
    ['parent', 'failed', 'child-error'], ['parent', 'success', 'parallel'],
  ]);
  const parent = runs.find(run => run.status === 'success')!;
  for (const file of ['first-child', 'second-child']) assert(existsSync(path.join(parent.directory, file)));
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
    ...['v1', 'v2', 'v3', 'v4', 'v5', 'v6'].map(version => (directory: string) => {
      for (const name of ['owner.json', 'success.json']) {
        const marker = path.join(directory, name);
        const data = JSON.parse(readFileSync(marker, 'utf8'));
        if (version === 'v1') delete data.invocationId;
        if (['v1', 'v2', 'v3'].includes(version)) delete data.completed;
        writeFileSync(marker, JSON.stringify({ ...data, schema: data.schema.replace('/v7', '/' + version) }));
      }
    }),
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
