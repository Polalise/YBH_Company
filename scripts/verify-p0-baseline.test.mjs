import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {open} from 'node:fs/promises';
import fs, {copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {executeStages, requireLinkedBranch, stagesFor, withRunFiles, baselineSummary} from './verify-p0-baseline.mjs';

function temporaryRoot(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'p0-root-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  return root;
}

test('P2 release cannot remove a successor installed immediately after the final path check', async t => {
  const root = temporaryRoot(t), lock = path.join(root, 'baseline.lock');
  const stat = fs.lstatSync;
  let armed = false, swapped = false;
  const hook = t.mock.method(fs, 'lstatSync', (name, options) => {
    const result = stat(name, options);
    if (armed && name === lock && !swapped) {
      swapped = true;
      if (result) renameSync(lock, path.join(root, 'relocated'));
      writeFileSync(lock, 'next owner', {flag: 'wx'});
    }
    return result;
  });
  syncBuiltinESMExports();
  try {
    await withRunFiles(root, path.join(root, 'report'), () => { armed = true; });
  } finally {
    hook.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(swapped, true);
  assert.equal(readFileSync(lock, 'utf8'), 'next owner');
  await assert.rejects(withRunFiles(root, path.join(root, 'later'), () => assert.fail()), {code: 'EEXIST'});
});

test('P3 ENOSPC on the first write releases ownership and permits an immediate retry', async t => {
  const root = temporaryRoot(t), lock = path.join(root, 'baseline.lock');
  const full = Object.assign(Error('disk full'), {code: 'ENOSPC'});
  let handle;
  await assert.rejects(withRunFiles(root, path.join(root, 'report'), file => file.writeFile('report'), {
    async open(name, flags) {
      handle = await open(name, flags);
      handle.writeFile = async () => {throw full;};
      return handle;
    },
  }), error => error === full);
  assert.equal(handle.fd, -1);
  assert.throws(() => readFileSync(lock), {code: 'ENOENT'});
  assert.equal(await withRunFiles(root, path.join(root, 'retry'), () => 'ran'), 'ran');
});

test('P3 failed acquisition closes the transaction without publishing a lock or opening a report', async t => {
  const root = temporaryRoot(t), report = path.join(root, 'report');
  const exec = DatabaseSync.prototype.exec;
  t.mock.method(DatabaseSync.prototype, 'exec', function (sql) {
    exec.call(this, sql);
    assert.equal(this.isTransaction, true);
    throw Object.assign(Error('disk full'), {code: 'ENOSPC'});
  }, {times: 1});
  await assert.rejects(withRunFiles(root, report, () => assert.fail()), {code: 'ENOSPC'});
  assert.deepEqual(fs.readdirSync(root), ['baseline-coordination.sqlite']);
  assert.equal(await withRunFiles(root, report, () => 'ran'), 'ran');
});

test('P2 only the owning connection can release the lock across processes', async t => {
  const root = temporaryRoot(t), report = path.join(root, 'other');
  const runner = new URL('verify-p0-baseline.mjs', import.meta.url).href;
  const compete = () => spawnSync(process.execPath, ['--input-type=module', '-e', `
    const {withRunFiles} = await import(process.argv[1]);
    try { await withRunFiles(process.argv[2], process.argv[3], () => {}); }
    catch (error) { if (error.code !== 'EEXIST') throw error; process.exitCode = 2; }
  `, runner, root, report], {encoding: 'utf8'});
  await withRunFiles(root, path.join(root, 'first'), async () => {
    const other = compete();
    assert.equal(other.status, 2, other.stderr);
    assert.throws(() => readFileSync(report), {code: 'ENOENT'});
    await assert.rejects(withRunFiles(root, report, () => assert.fail()), {code: 'EEXIST'});
    assert.equal(compete().status, 2);
  });
  const retry = compete();
  assert.equal(retry.status, 0, retry.stderr);
});

test('P2 coordination refuses an alias or leftover journal before opening SQLite', async t => {
  const root = temporaryRoot(t), file = path.join(root, 'baseline-coordination.sqlite');
  const run = () => withRunFiles(root, path.join(root, 'report'), () => assert.fail());
  writeFileSync(file, '');
  fs.linkSync(file, path.join(root, 'alias'));
  await assert.rejects(run(), /coordination file/);
  fs.unlinkSync(path.join(root, 'alias'));
  writeFileSync(file + '-journal', 'other data');
  await assert.rejects(run(), /coordination file/);
  assert.equal(readFileSync(file + '-journal', 'utf8'), 'other data');
});

test('P2 a successor acquiring at close remains the owner after cleanup', async t => {
  const root = temporaryRoot(t), file = path.join(root, 'baseline-coordination.sqlite');
  const close = DatabaseSync.prototype.close;
  let successor;
  const hook = t.mock.method(DatabaseSync.prototype, 'close', function () {
    close.call(this);
    successor = new DatabaseSync(file);
    successor.exec('PRAGMA journal_mode=MEMORY; BEGIN EXCLUSIVE');
  }, {times: 1});
  try {
    await withRunFiles(root, path.join(root, 'first'), () => {});
    hook.mock.restore();
    assert.equal(successor.isTransaction, true);
    await assert.rejects(withRunFiles(root, path.join(root, 'third'), () => assert.fail()), {code: 'EEXIST'});
  } finally {
    hook.mock.restore();
    successor?.close();
  }
  assert.equal(await withRunFiles(root, path.join(root, 'retry'), () => 'ran'), 'ran');
});

test('P2-1 plan rejects an ignored nested copy even inside a named linked worktree', t => {
  const root = temporaryRoot(t), work = path.join(root, 'work');
  const git = (...args) => execFileSync('git', args, {cwd: root, stdio: 'pipe'});
  git('init', '--initial-branch=main');
  writeFileSync(path.join(root, '.gitignore'), 'ignored/\n');
  git('add', '.gitignore');
  git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('worktree', 'add', '-b', 'fixture', work);
  const plan = directory => {
    const scripts = path.join(directory, 'scripts');
    mkdirSync(scripts, {recursive: true});
    for (const name of ['verify-p0-baseline.mjs', 'run-provenance.mjs', 'artifact-provenance.mjs'])
      copyFileSync(new URL(name, import.meta.url), path.join(scripts, name));
    return spawnSync(process.execPath, ['scripts/verify-p0-baseline.mjs', '--plan'], {cwd: directory, encoding: 'utf8'});
  };
  const valid = plan(work);
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(JSON.parse(valid.stdout).branch, 'fixture');
  const nested = plan(path.join(work, 'ignored'));
  assert.equal(nested.status, 1);
  assert.match(nested.stderr, /worktree root/);
  assert.equal(nested.stdout, '');
});

test('P2-2 a replacement lock survives cleanup even with identical contents', async t => {
  const root = temporaryRoot(t), lock = path.join(root, 'baseline.lock');
  let replacement;
  const result = withRunFiles(root, path.join(root, 'report'), async () => {
    // A legacy owner arriving mid-run is never removed by the current runner.
    writeFileSync(lock, 'legacy owner', {flag: 'wx'});
    replacement = readFileSync(lock);
    renameSync(lock, path.join(root, 'relocated'));
    writeFileSync(lock, replacement, {flag: 'wx'});
  });
  await assert.rejects(result, /lock ownership/);
  assert.deepEqual(readFileSync(lock), replacement);
});

test('main, detached HEAD and primary checkout cannot run the baseline', () => {
  for (const branch of ['main', 'master', 'HEAD', ''])
    assert.throws(() => requireLinkedBranch({branch, gitDir: 'linked', commonDir: 'shared'}));
  assert.throws(() => requireLinkedBranch({branch: 'codex/166-p0-integration', gitDir: 'same', commonDir: 'same'}));
  assert.doesNotThrow(() => requireLinkedBranch({branch: 'codex/166-p0-integration', gitDir: 'linked', commonDir: 'shared'}));
});

test('stages are sequential and a failed stage prevents later execution', async () => {
  let active = 0, maximum = 0;
  const called = [], recorded = [];
  const results = await executeStages([{name: 'first'}, {name: 'failure'}, {name: 'forbidden'}], async stage => {
    active++; maximum = Math.max(maximum, active); called.push(stage.name);
    await new Promise(resolve => setTimeout(resolve, 5));
    active--;
    return {exitCode: stage.name === 'failure' ? 1 : 0, signal: null};
  }, result => recorded.push(result.name));
  assert.deepEqual(called, ['first', 'failure']);
  assert.deepEqual(recorded, called);
  assert.equal(maximum, 1);
  assert.equal(results.at(-1).exitCode, 1);
});

test('launch errors and termination signals cannot be reported as success', async () => {
  const failed = await executeStages([{name: 'bad'}, {name: 'later'}], async () => {throw Error('launch');});
  assert.equal(failed.length, 1);
  assert.equal(failed[0].launchFailed, true);
  const stopped = await executeStages([{name: 'stop'}, {name: 'later'}], async () => ({exitCode: null, signal: 'SIGTERM'}));
  assert.equal(stopped.length, 1);
});

test('the full plan uses standard serial discovery and runs each standalone suite only once', () => {
  const baseline = stagesFor('fixture-root', true), full = stagesFor('fixture-root');
  const names = ['backlog', 'documents', 'current-contracts', 'provenance-integrity',
    'provenance-mobile-integrity', 'provenance-runtime-integrity', 'provenance-full-integrity',
    'provenance-root-integrity', 'provenance-floor-reviews-integrity', 'provenance-source-inventory',
    'standalone', 'remote'];
  assert.deepEqual(baseline.map(stage => stage.name), names);
  assert.deepEqual(full.map(stage => stage.name), [...names, 'unit', 'types', 'build']);
  const args = (plan, name) => plan.find(stage => stage.name === name).args;
  assert.deepEqual(args(full, 'unit'), ['scripts/run-tests.mjs', '--test-concurrency=1']);
  assert.deepEqual(args(full, 'remote'), ['scripts/run-tests.mjs', 'scripts/remote-gateway.test.mjs']);
  assert.deepEqual(args(full, 'standalone').slice(0, 2), ['scripts/run-tests.mjs', '--test-concurrency=1']);
  assert.equal(args(baseline, 'standalone')[0], '--test');
  for (const name of ['verify-p0-baseline', 'run-provenance', 'provenance-inventory', 'artifact-provenance', 'capture-staging']) {
    const file = 'scripts/' + name + '.test.mjs';
    assert(args(baseline, 'standalone').includes(file));
    assert(!args(full, 'standalone').includes(file));
  }
  for (const plan of [baseline, full]) {
    const files = plan.flatMap(stage => stage.args).filter(arg => arg.endsWith('.test.mjs'));
    assert.equal(files.length, new Set(files).size);
    assert(plan.every(stage => !stage.args.some(arg => /--live|server\/index|install|tsx/.test(arg))));
  }
});

test('the combined plan selects serial Hook and History fixtures without full discovery', () => {
  assert.throws(() => stagesFor('root', true, true), /only one/);
  const plan = stagesFor('root', false, true);
  assert.deepEqual(plan.slice(0, 10), stagesFor('root').slice(0, 10));
  const [tooling, remote, combined, types, build] = plan.slice(10);
  assert.deepEqual(plan.slice(10).map(stage => stage.name), ['tooling', 'remote', 'combined', 'types', 'build']);
  assert.deepEqual([types, build], stagesFor('root').slice(-2));
  assert.deepEqual(remote.args, ['--test', 'scripts/remote-gateway.test.mjs']);
  assert.deepEqual(tooling.args, [
    '--test', '--test-concurrency=1', 'scripts/verify-p0-baseline.test.mjs', 'scripts/run-provenance.test.mjs',
  ]);
  assert.deepEqual(combined.args, [
    '--import', 'tsx', '--test', '--test-concurrency=1',
    'tests/p0-combined.test.ts', 'tests/hook-history.test.ts', 'tests/hook-input-adapters.test.ts',
    'tests/collector-hook-ack-recovery.test.ts', 'tests/collector-hook-http.test.ts',
    'tests/history.test.ts', 'tests/history-provenance.test.ts', 'tests/history-revision.test.ts',
    'tests/handoff-export-allowlist.test.ts', 'tests/observation-support.test.ts', 'tests/observation-boundary.test.ts',
  ]);
  assert(plan.every(stage => !stage.args.includes('scripts/run-tests.mjs')));
});

test('P2-2 an in-place change of owner preserves the new lock', async t => {
  const root = temporaryRoot(t), lock = path.join(root, 'baseline-coordination.sqlite');
  await assert.rejects(withRunFiles(root, path.join(root, 'report'), async () => {
    writeFileSync(lock, 'different owner');
  }), /lock ownership/);
  assert.equal(readFileSync(lock, 'utf8'), 'different owner');
});

test('report-open failure releases only the lock acquired by this invocation', async t => {
  const root = temporaryRoot(t), report = path.join(root, 'report');
  writeFileSync(report, 'existing report');
  await assert.rejects(withRunFiles(root, report, () => assert.fail()), {code: 'EEXIST'});
  assert.equal(readFileSync(report, 'utf8'), 'existing report');
  assert.throws(() => readFileSync(path.join(root, 'baseline.lock')), {code: 'ENOENT'});
});

test('an existing lock is never removed; recording failure does not start another stage', async t => {
  const root = temporaryRoot(t), lock = path.join(root, 'baseline.lock');
  writeFileSync(lock, 'existing lock');
  await assert.rejects(withRunFiles(root, path.join(root, 'report'), () => assert.fail()), {code: 'EEXIST'});
  assert.equal(readFileSync(lock, 'utf8'), 'existing lock');
  const called = [];
  await assert.rejects(executeStages([{name: 'first'}, {name: 'later'}],
    async stage => {called.push(stage.name); return {exitCode: 0};},
    () => {throw Error('disk full');}));
  assert.deepEqual(called, ['first']);
});

test('report and lock handles are cleaned up even if report close fails', async t => {
  const root = temporaryRoot(t);
  await assert.rejects(withRunFiles(root, 'report', async () => {}, {
    async open() {
      return {async close() {throw Error('close failed');}};
    },
  }), /close failed/);
  assert.equal(await withRunFiles(root, path.join(root, 'retry'), () => 'ran'), 'ran');
  assert.throws(() => readFileSync(path.join(root, 'baseline.lock')), {code: 'ENOENT'});
});

test('baseline success requires unchanged inputs and does not imply P0 acceptance', () => {
  const stages = [{name: 'one'}, {name: 'two'}];
  const success = [{exitCode: 0}, {exitCode: 0}];
  assert.equal(baselineSummary(stages, success, true).baselineStatus, 'passed');
  assert.equal(baselineSummary(stages, success, false).baselineStatus, 'failed');
  assert.deepEqual(baselineSummary(stages, [{exitCode: 1}], true).notRun, ['two']);
  assert.equal(baselineSummary(stages, [{exitCode: 0, signal: 'SIGTERM'}, {exitCode: 0}], true).baselineStatus, 'failed');
});
