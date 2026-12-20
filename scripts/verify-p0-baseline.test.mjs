import test from 'node:test';
import assert from 'node:assert/strict';
import {executeStages, requireLinkedBranch, stagesFor, withRunFiles, baselineSummary} from './verify-p0-baseline.mjs';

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

test('report-open failure releases only the lock acquired by this invocation', async () => {
  const calls = [];
  const io = {
    async open(name) {
      calls.push(['open', name]);
      if (name === 'report') throw Error('report unavailable');
      return {async close() {calls.push(['close', name]);}};
    },
    async unlink(name) {calls.push(['unlink', name]);},
  };
  await assert.rejects(withRunFiles('output', 'report', () => assert.fail('must not run'), io));
  assert.deepEqual(calls.map(call => call[0]), ['open', 'open', 'close', 'unlink']);
});

test('an existing lock is never removed; recording failure does not start another stage', async () => {
  let removed = false;
  await assert.rejects(withRunFiles('output', 'report', () => assert.fail(), {
    async open() {throw Object.assign(Error('busy'), {code: 'EEXIST'});},
    async unlink() {removed = true;},
  }));
  assert.equal(removed, false);
  const called = [];
  await assert.rejects(executeStages([{name: 'first'}, {name: 'later'}],
    async stage => {called.push(stage.name); return {exitCode: 0};},
    () => {throw Error('disk full');}));
  assert.deepEqual(called, ['first']);
});

test('report and lock handles are cleaned up even if report close fails', async () => {
  const calls = [];
  await assert.rejects(withRunFiles('output', 'report', async () => {}, {
    async open(name) {
      return {async close() {calls.push(name); if (name === 'report') throw Error('close failed');}};
    },
    async unlink(name) {calls.push('unlink:' + name);},
  }));
  assert.equal(calls.length, 3);
  assert.equal(calls[0], 'report');
  assert(calls[2].startsWith('unlink:'));
});

test('baseline success requires unchanged inputs and does not imply P0 acceptance', () => {
  const stages = [{name: 'one'}, {name: 'two'}];
  const success = [{exitCode: 0}, {exitCode: 0}];
  assert.equal(baselineSummary(stages, success, true).baselineStatus, 'passed');
  assert.equal(baselineSummary(stages, success, false).baselineStatus, 'failed');
  assert.deepEqual(baselineSummary(stages, [{exitCode: 1}], true).notRun, ['two']);
  assert.equal(baselineSummary(stages, [{exitCode: 0, signal: 'SIGTERM'}, {exitCode: 0}], true).baselineStatus, 'failed');
});
