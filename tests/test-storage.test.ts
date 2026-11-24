import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('history storage keeps one successful run per condition and every teardown failure', t => {
  const root = mkdtempSync(path.join(tmpdir(), 'retention-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const inherited = path.join(root, 'inherited');
  mkdirSync(inherited);
  const file = path.join(root, 'probe-history.test.mjs');
  writeFileSync(file, `
    import { test } from 'node:test';
    import { tmpdir } from 'node:os';
    import { writeFileSync } from 'node:fs';
    import path from 'node:path';
    for (const name of ['one', 'two']) test(name, t => {
      writeFileSync(path.join(tmpdir(), 'payload'), process.env.ATTEMPT);
      if (name === 'one' && process.env.FAIL === 'yes') t.after(() => { throw Error('probe teardown'); });
    });
  `);
  for (const [attempt, fail] of ['no', 'yes', 'yes', 'no'].entries()) {
    const env: NodeJS.ProcessEnv = { ...process.env, TEMP: inherited, TMP: inherited, TMPDIR: inherited,
      GITHUB_ACTIONS: 'true', RUNNER_TEMP: root, ATTEMPT: String(attempt), FAIL: fail };
    delete env.NODE_TEST_CONTEXT;
    const child = spawnSync(process.execPath, ['scripts/run-tests.mjs', file], { env, encoding: 'utf8' });
    assert.equal(child.status, fail === 'yes' ? 1 : 0, child.stderr + child.stdout);
  }
  const history = path.join(root, 'YBH_Company-test-temp', 'history');
  const records = [];
  for (const group of readdirSync(history)) {
    for (const run of readdirSync(path.join(history, group))) {
      const directory = path.join(history, group, run);
      const status = readdirSync(directory).find(name => ['success.json', 'failed.json'].includes(name));
      assert.ok(status);
      const { condition } = JSON.parse(readFileSync(path.join(directory, status), 'utf8'));
      records.push([condition, status, readFileSync(path.join(directory, 'payload'), 'utf8')].join(' '));
    }
  }
  assert.deepEqual(records.sort(), ['one failed.json 1', 'one failed.json 2', 'one success.json 3', 'two success.json 3']);
  assert.deepEqual(readdirSync(inherited), []);
});
