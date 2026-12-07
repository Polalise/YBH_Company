import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error plain .mjs runner without type declarations
import { assessSoak, rssSlopeBytesPerHour } from '../scripts/soak-ci-runner.mjs';

const complete = { durationReached: true, normalExit: true, integrityMismatches: 0, stopReason: undefined };

test('a complete consistent run passes', () => {
  assert.deepEqual(assessSoak(complete), { verdict: 'PASS', reason: null, limitStop: false });
});

test('RSS trend uses elapsed time and reports insufficient samples', () => {
  assert.equal(rssSlopeBytesPerHour([]), null);
  const sample = (hours: number, combinedRssBytes: number) => ({ elapsedMs: hours * 3_600_000, combinedRssBytes });
  assert.equal(rssSlopeBytesPerHour([sample(1, 50), sample(1, 60)]), null);
  assert.equal(rssSlopeBytesPerHour([sample(1, 400), sample(2, 400), sample(4, 400)]), 0);
  const slope = rssSlopeBytesPerHour([sample(1, 400), sample(2, 500), sample(4, 700)]);
  assert.ok(slope !== null && Math.abs(slope - 100) < 1e-9);
});

test('an integrity mismatch or incomplete shutdown fails the run', () => {
  assert.equal(assessSoak({ ...complete, integrityMismatches: 2 }).reason, 'integrity-mismatch');
  assert.equal(assessSoak({ ...complete, durationReached: false }).reason, 'duration-incomplete');
  assert.equal(assessSoak({ ...complete, normalExit: false }).reason, 'abnormal-exit');
});

test('resource stops fail even if the requested duration elapsed and the leaf drained', () => {
  for (const reason of ['rss-limit', 'low-available-ram', 'directory-growth-limit']) {
    assert.deepEqual(assessSoak({ ...complete, stopReason: reason }), { verdict: 'FAIL', reason, limitStop: true });
  }
});
