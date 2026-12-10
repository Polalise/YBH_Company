import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
// @ts-expect-error plain .mjs runner without type declarations
import { assessSoak, parseSoakArgs, rssSlopeBytesPerHour } from '../scripts/soak-ci-runner.mjs';

const complete = { durationReached: true, normalExit: true, integrityMismatches: 0, stopReason: undefined };

test('the isolated VM opt-in allows 500 minutes with 10 sessions under its owned guest path', () => {
  const guest = 'C:\\U009\\runs\\main';
  for (const minutes of ['30', '500']) {
    assert.equal(parseSoakArgs([guest, minutes, '10', '--isolated-vm'], {}, 'win32').durationMinutes, Number(minutes));
  }
  for (const args of [[guest, '500', '10'], [guest, '501', '10', '--isolated-vm'],
    [guest, '500', '30', '--isolated-vm'], ['C:\\U009\\runs\\..\\main', '500', '10', '--isolated-vm']]) {
    assert.throws(() => parseSoakArgs(args, {}, 'win32'));
  }
});

test('existing local and hosted invocation limits stay in effect', () => {
  const hosted = { GITHUB_ACTIONS: 'true', RUNNER_ENVIRONMENT: 'github-hosted' };
  assert.equal(parseSoakArgs(['D:\\main', '5', '10'], {}, 'win32').durationMinutes, 5);
  assert.throws(() => parseSoakArgs(['D:\\main', '6', '10'], {}, 'win32'));
  assert.equal(parseSoakArgs(['C:\\temp\\main', '340', '30'], hosted, 'win32').durationMinutes, 340);
  assert.throws(() => parseSoakArgs(['C:\\temp\\main', '341', '10'], hosted, 'win32'));
  assert.throws(() => parseSoakArgs(['C:\\U009\\runs\\main', '30', '10', '--isolated-vm'], hosted, 'win32'));
});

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

test('timing evidence distinguishes blocked generation from slow frame handling', { skip: process.platform !== 'win32' }, async t => {
  const parent = await realpath(await mkdtemp(path.join(tmpdir(), 'soak-timing-')));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const execute = promisify(execFile);
  for (const delay of ['producer', 'consumer']) {
    await t.test(delay, async () => {
      const root = path.join(parent, delay);
      const leafPreload = `
        const interval = globalThis.setInterval;
        const write = process.stdout.write;
        let sampled = false, intercepted = false, blocked = false;
        process.stdout.write = function(chunk, ...args) {
          if (typeof chunk === 'string' && chunk.includes('"type":"sample"')) sampled = true;
          return write.call(this, chunk, ...args);
        };
        globalThis.setInterval = (fn, ms, ...args) => {
          if (ms !== 1_000 || intercepted) return interval(fn, ms, ...args);
          intercepted = true;
          return interval((...parameters) => {
            if (sampled && !blocked) {
              blocked = true;
              Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5_800);
            }
            fn(...parameters);
          }, ms, ...args);
        };
      `;
      const preload = `
        import cp from 'node:child_process';
        import { syncBuiltinESMExports } from 'node:module';
        const timeout = globalThis.setTimeout;
        globalThis.setTimeout = (fn, ms, ...args) => timeout(fn, ms === 60_000 ? 12_000 : ms, ...args);
        if (${delay === 'producer'}) {
          const spawn = cp.spawn;
          cp.spawn = (file, args, options) => args?.[0]?.endsWith('leaf.mjs')
            ? spawn(file, ['--import', ${JSON.stringify('data:text/javascript,' + encodeURIComponent(leafPreload))}, ...args], options)
            : spawn(file, args, options);
          syncBuiltinESMExports();
        } else {
          const parse = JSON.parse;
          let rss = 0;
          JSON.parse = (value, ...args) => {
            if (typeof value === 'string' && value.includes('"type":"rss"') && ++rss === 2) {
              Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1_100);
            }
            return parse(value, ...args);
          };
        }
      `;
      const run = execute(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(preload),
        path.resolve('scripts/soak-ci-runner.mjs'), root, '1', '10'], {
        env: { ...process.env, GITHUB_ACTIONS: 'true', RUNNER_ENVIRONMENT: 'github-hosted', RUNNER_TEMP: parent },
        timeout: 90_000, windowsHide: true,
      });
      if (delay === 'producer') await assert.rejects(run, { code: 1 });
      else await run;
      const reports = path.join(root, 'reports');
      const summary = JSON.parse(await readFile(path.join(reports, 'summary.json'), 'utf8'));
      const { tail, timeout, capacityPerWindow } = JSON.parse(await readFile(path.join(reports, 'timing.json'), 'utf8'));
      assert.ok(tail.length <= capacityPerWindow);
      assert.ok(tail.some((entry: { type: string; durationMs?: number }) =>
        entry.type === 'directory-scan' && entry.durationMs! >= 0));
      assert.ok(tail.some((entry: { type: string; callbackMs?: number }) =>
        entry.type === 'metrics-write' && entry.callbackMs! >= 0));
      const samples = tail.filter((entry: { type: string }) => entry.type === 'sample');
      assert.ok(samples.length > 0);
      for (const stage of ['jsonl', 'collectorSqlite', 'snapshot', 'sse']) assert.ok(samples[0].stages[stage] >= 0, stage);
      const frames = tail.filter((entry: { type: string }) => entry.type === 'rss');
      assert.ok(frames.length >= 2);
      assert.ok(frames.every((entry: {
        sequence: number;
        generation: { generatedUtcMs: number };
        arrivedAt: { monoMs: number; utcMs: number };
        processedAt: { monoMs: number };
      }, index: number) => entry.sequence === index + 1 && entry.generation.generatedUtcMs > 0 &&
        entry.arrivedAt.utcMs > 0 && entry.processedAt.monoMs >= entry.arrivedAt.monoMs));
      if (delay === 'producer') {
        assert.equal(summary.stopReason, 'fixture-telemetry-timeout');
        assert.ok(timeout.length <= capacityPerWindow);
        const tick = timeout.at(-1);
        assert.equal(tick.type, 'watchdog');
        assert.ok(tick.rssSequence > 0 && tick.tickDelayMs >= 0 && tick.loopDelayMaxMs > 0);
        const late = frames.find((entry: { generationGapMs: number }) => entry.generationGapMs >= 5_000);
        assert.ok(late);
        assert.ok(late.arrivalDelayMs < 1_000 && late.processingMs < 1_000);
      } else {
        assert.equal(summary.verdict, 'PASS');
        assert.equal(timeout, null);
        assert.ok(frames[1].processingMs >= 1_000);
        assert.ok(frames[1].generationGapMs < 2_000);
      }
    });
  }
});

test('slow resource scans leave telemetry responsive and final resource checks still apply', { skip: process.platform !== 'win32' }, async t => {
  const parent = await realpath(await mkdtemp(path.join(tmpdir(), 'soak-final-')));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const execute = promisify(execFile);
  for (const defect of ['slow-scan', 'late-growth', 'unavailable']) {
    await t.test(defect, async () => {
      const root = path.join(parent, defect);
      const preload = `
        import cp from 'node:child_process';
        import syncFs from 'node:fs';
        import fs from 'node:fs/promises';
        import path from 'node:path';
        import { syncBuiltinESMExports } from 'node:module';
        const spawn = cp.spawn, lstat = fs.lstat, timeout = globalThis.setTimeout;
        let launched = false, closed = false, delayed = false;
        cp.spawn = (file, args, options) => {
          const child = spawn(file, args, options);
          if (path.basename(args?.[0] ?? '') === 'leaf.mjs') {
            launched = true;
            child.prependOnceListener('close', () => { closed = true; });
          }
          return child;
        };
        fs.lstat = async (file, options) => {
          if (${defect === 'slow-scan'} && launched && !closed && !delayed) {
            delayed = true;
            await new Promise(resolve => timeout(resolve, 6_000));
          }
          const stat = await lstat(file, options);
          if (closed && file === ${JSON.stringify(path.join(root, 'leaf.config'))}) {
            ${defect === 'late-growth' ? 'stat.size += 9 * 1024 ** 3;' : defect === 'unavailable' ? "throw new Error('Injected missing final measurement');" : ''}
          }
          return stat;
        };
        const syncStat = syncFs.lstatSync;
        syncFs.lstatSync = (file, options) => {
          if (${defect === 'slow-scan'} && launched && !closed && !delayed) {
            delayed = true;
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 6_000);
          }
          return syncStat(file, options);
        };
        // Allow the first polling cycle to finish after ready on a busy Windows host.
        globalThis.setTimeout = (fn, ms, ...args) => timeout(fn, ms === 60_000 ? 15_000 : ms, ...args);
        syncBuiltinESMExports();
      `;
      const run = execute(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(preload),
        path.resolve('scripts/soak-ci-runner.mjs'), root, '1', '10'], {
        env: { ...process.env, GITHUB_ACTIONS: 'true', RUNNER_ENVIRONMENT: 'github-hosted', RUNNER_TEMP: parent },
        timeout: 120_000, windowsHide: true,
      });
      if (defect === 'slow-scan') await run;
      else await assert.rejects(run, { code: 1 });
      const reports = path.join(root, 'reports');
      const summary = JSON.parse(await readFile(path.join(reports, 'summary.json'), 'utf8'));
      assert.equal(summary.normalExit, true);
      assert.equal(summary.durationReached, true);
      if (defect === 'slow-scan') {
        assert.equal(summary.verdict, 'PASS');
        assert.ok(summary.cycles >= 2);
        return;
      }
      assert.equal(summary.verdict, 'FAIL');
      assert.equal(summary.limitStop, defect === 'late-growth');
      assert.equal(summary.reason, defect === 'late-growth' ? 'directory-growth-limit' : 'resource-monitor-failed');
      if (defect === 'late-growth') {
        const metrics = (await readFile(path.join(reports, 'metrics.jsonl'), 'utf8')).trim().split('\n').map(line => JSON.parse(line));
        assert.ok(summary.directoryGrowthBytes > 8 * 1024 ** 3);
        assert.equal(metrics.at(-1).type, 'final-resources');
        assert.equal(metrics.at(-1).directoryBytes, summary.finalDirectoryBytes);
      }
    });
  }
});
