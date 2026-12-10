import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { appendFileSync, createWriteStream, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { lstat, readdir } from 'node:fs/promises';
import { freemem } from 'node:os';
import path from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { finished } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { bundleNativeSoakLeaf } from './soak-native-owner.mjs';
import { SOAK_GUARDS } from './observation-soak.mjs';

const minuteMs = 60_000;
const integrityFields = ['missing', 'duplicate', 'invalidKeys', 'outOfOrder', 'sequenceMismatch'];
const limits = new Set(['rss-limit', 'low-available-ram', 'directory-growth-limit', 'output-limit']);
const watchdogIntervalMs = 1_000;
const timingCapacity = 256;

function timingBuffer() {
  const entries = new Array(timingCapacity);
  let count = 0;
  return {
    add(entry) { entries[count++ % timingCapacity] = entry; },
    snapshot() {
      const end = count % timingCapacity;
      return count < timingCapacity ? entries.slice(0, count) : entries.slice(end).concat(entries.slice(0, end));
    },
  };
}

function timestamp() {
  return { monoMs: performance.now(), utcMs: Date.now() };
}

export function rssSlopeBytesPerHour(samples) {
  if (samples.length < 2) return null;
  const hours = samples.map(sample => sample.elapsedMs / 3_600_000);
  const meanTime = hours.reduce((sum, time) => sum + time, 0) / hours.length;
  const meanRss = samples.reduce((sum, sample) => sum + sample.combinedRssBytes, 0) / samples.length;
  const variance = hours.reduce((sum, time) => sum + (time - meanTime) ** 2, 0);
  if (!variance) return null;
  return samples.reduce((sum, sample, index) =>
    sum + (hours[index] - meanTime) * (sample.combinedRssBytes - meanRss), 0) / variance;
}

export function assessSoak({ durationReached, normalExit, integrityMismatches, stopReason }) {
  const limitStop = limits.has(stopReason);
  const reason = stopReason ?? (integrityMismatches > 0 ? 'integrity-mismatch'
    : !durationReached ? 'duration-incomplete' : !normalExit ? 'abnormal-exit' : null);
  return { verdict: reason ? 'FAIL' : 'PASS', reason, limitStop };
}

async function directorySizes(root) {
  const totals = { directoryBytes: 0, sqliteBytes: 0, recordsBytes: 0 };
  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      let info;
      try {
        info = await lstat(file);
      } catch (error) {
        if (error.code === 'ENOENT') continue; // SQLite can remove its WAL/SHM as the leaf drains.
        throw error;
      }
      if (info.isDirectory()) await visit(file);
      else if (info.isFile()) {
        totals.directoryBytes += info.size;
        if (/^fixture\.sqlite(?:-(?:wal|shm|journal))?$/.test(entry.name)) totals.sqliteBytes += info.size;
        if (entry.name.endsWith('.jsonl') && directory !== path.join(root, 'reports')) totals.recordsBytes += info.size;
      } else throw new Error('Unexpected owned directory entry');
    }
  }
  await visit(root);
  return totals;
}

async function runSoak(root, durationMinutes, sessions) {
  const reports = path.join(root, 'reports');
  mkdirSync(root); // Exclusive, under a canonical pre-existing parent.
  mkdirSync(reports);
  const metricsFile = path.join(reports, 'metrics.jsonl');
  const stderrFile = path.join(reports, 'leaf-stderr.log');
  writeFileSync(stderrFile, '');
  const begin = performance.now();
  const elapsed = () => Math.round(performance.now() - begin);
  const metrics = createWriteStream(metricsFile, { flags: 'wx' });
  const metricsDone = finished(metrics).catch(() => stop('report-write-failed'));
  const timings = timingBuffer();
  const loopDelay = monitorEventLoopDelay({ resolution: 20 });
  const lastFrame = {};
  let timeoutTimings, nextWatchdogAt, scanStartedAt;
  const record = (type, fields = {}) => {
    const queuedAt = timestamp();
    const queuedBytes = metrics.writableLength;
    return metrics.write(
      JSON.stringify({ type, at: new Date().toISOString(), elapsedMs: elapsed(), ...fields }) + '\n', () => {
        timings.add({ type: 'metrics-write', recordType: type, queuedAt, queuedBytes,
          callbackMs: performance.now() - queuedAt.monoMs });
      });
  };
  const nonce = randomBytes(32).toString('hex');
  const worker = path.join(root, 'leaf.mjs');
  const temp = path.join(root, 'process-temp');
  const integrity = Object.fromEntries(integrityFields.map(field => [field, 0]));
  integrity.outputMismatch = 0;
  const durationMs = durationMinutes * minuteMs;
  const periodicSamples = [];
  let child, bundleSha256, initialDirectoryBytes, closed, drained, receipt, exitCode = null, exitSignal = null;
  let monitor, deadline, killTimer, readyAt, rssAt, leafRssBytes, lastCycleAt, lastSequence = 0;
  let childClosed = false, finalRssReported = false;
  let stopRequested = false, stopReason, durationReached = false, killed = false, stopAt;
  let cycles = 0, checkedCycles = 0, events = 0, frames = 0, outputBytes = 0, peakRssBytes = null, finalRssBytes = null;
  let lowRamSince, lastReportAt = -minuteMs, directoryScan;

  function stop(reason, evidence = {}) {
    const newReason = reason !== undefined && (stopReason === undefined || (limits.has(reason) && !limits.has(stopReason)));
    const logStop = childClosed ? newReason : !stopRequested || newReason;
    if (newReason) stopReason = reason;
    if (child && !childClosed && !stopRequested) {
      stopRequested = true;
      stopAt = elapsed();
      child.stdin.end(`STOP ${nonce}\n`, 'ascii');
      killTimer = setTimeout(() => {
        stopReason ??= 'fixture-shutdown-timeout';
        killed = child.kill();
      }, 5_000);
    }
    if (logStop) {
      try { record('stop', { reason: reason ?? 'requested-duration-reached', ...evidence }); }
      catch { stopReason ??= 'report-write-failed'; }
    }
  }

  function resourceSample(type, sizes, availableRamBytes) {
    const runnerRssBytes = process.memoryUsage.rss();
    const combinedRssBytes = leafRssBytes === undefined ? null : runnerRssBytes + leafRssBytes;
    const sample = { elapsedMs: elapsed(), runnerRssBytes, leafRssBytes: leafRssBytes ?? null,
      combinedRssBytes, leafRssAgeMs: rssAt === undefined ? null : elapsed() - rssAt,
      availableRamBytes, ...sizes, cycles, events, frames, lastSequence, integrity: { ...integrity } };
    record(type, sample);
    if (type === 'resources' && combinedRssBytes !== null) periodicSamples.push(sample);
    return sample;
  }

  function sampleRam() {
    const availableRam = freemem();
    if (!Number.isSafeInteger(availableRam) || availableRam < 0 || initialDirectoryBytes === undefined) throw new Error('Resource sample unavailable');
    const now = elapsed();
    if (availableRam < SOAK_GUARDS.stopRamBytes) {
      lowRamSince ??= now;
      if (now - lowRamSince >= SOAK_GUARDS.lowRamDurationMs) stop('low-available-ram', { availableRamBytes: availableRam, lowRamMs: now - lowRamSince });
    } else lowRamSince = undefined;
    return availableRam;
  }

  async function sampleResources(type, availableRam) {
    const startedAt = timestamp();
    scanStartedAt = startedAt.monoMs;
    let sizes;
    try {
      sizes = await directorySizes(root);
    } finally {
      timings.add({ type: 'directory-scan', recordType: type, startedAt, durationMs: performance.now() - startedAt.monoMs });
      scanStartedAt = undefined;
    }
    const now = elapsed();
    const directoryGrowthBytes = sizes.directoryBytes - initialDirectoryBytes;
    if (directoryGrowthBytes > SOAK_GUARDS.cumulativeWriteBytes) stop('directory-growth-limit', { directoryGrowthBytes, ...sizes });
    if (type === 'final-resources' || (rssAt !== undefined && now - lastReportAt >= minuteMs)) {
      const sample = resourceSample(type, sizes, availableRam);
      lastReportAt = now;
      return sample;
    }
  }

  function tick() {
    const tickAt = timestamp();
    const scheduledMonoMs = nextWatchdogAt;
    const tickDelayMs = Math.max(0, tickAt.monoMs - scheduledMonoMs);
    nextWatchdogAt = tickAt.monoMs + watchdogIntervalMs;
    timings.add({ type: 'watchdog', tickAt, scheduledMonoMs, tickDelayMs, loopDelayMaxMs: loopDelay.count ? loopDelay.max / 1e6 : null,
      rssSequence: lastFrame.rss?.sequence ?? null, sampleSequence: lastFrame.sample?.sequence ?? null,
      pendingScanMs: scanStartedAt === undefined ? null : tickAt.monoMs - scanStartedAt });
    loopDelay.reset();
    try {
      const availableRam = sampleRam();
      // Let stdout and watchdog timers run while the guest disk is busy.
      if (!directoryScan) {
        directoryScan = sampleResources('resources', availableRam)
          .catch(() => stop('resource-monitor-failed'))
          .finally(() => { directoryScan = undefined; });
      }
      const now = elapsed();
      if (readyAt === undefined && now - launchAt >= minuteMs) stop('fixture-ready-timeout');
      if (readyAt !== undefined && !stopRequested) {
        const rssAgeMs = now - (rssAt ?? readyAt);
        const cycleAgeMs = now - lastCycleAt;
        if (rssAgeMs >= 5_000 || cycleAgeMs >= 30_000) {
          timeoutTimings = timings.snapshot();
          stop('fixture-telemetry-timeout', { rssAgeMs, cycleAgeMs });
        }
      }
    } catch {
      stop('resource-monitor-failed');
    }
  }

  function recordFrame(type, data, arrivedAt, processedMonoMs) {
    const { timing, phase, stages, loopDelayMaxMs, rssTimerDelayMs, cycleStartDelayMs } = data;
    if (!timing) return;
    const [sequence, generatedMonoMs, generatedUtcMs, timeOriginUtcMs, stdoutQueuedBytes, writtenSequence, callbackMs] = timing;
    const generation = { generatedMonoMs, generatedUtcMs, timeOriginUtcMs, stdoutQueuedBytes,
      previousWrite: writtenSequence === null ? null : { sequence: writtenSequence, callbackMs } };
    const previous = lastFrame[type];
    const generatedEpochMs = timeOriginUtcMs + generatedMonoMs;
    const processingMs = processedMonoMs - arrivedAt.monoMs;
    const entry = { type, sequence, generation, arrivedAt,
      processedAt: { monoMs: processedMonoMs, utcMs: Date.now() },
      generationGapMs: previous ? generatedMonoMs - previous.generation.generatedMonoMs : null,
      arrivalDelayMs: performance.timeOrigin - generatedEpochMs + arrivedAt.monoMs,
      processingMs, phase: phase && { name: phase[0], startedMonoMs: phase[1] },
      stages, loopDelayMaxMs, rssTimerDelayMs, cycleStartDelayMs };
    lastFrame[type] = entry;
    timings.add(entry);
  }

  function handleFrame(line, arrivedAt) {
    const { type, nonce: frameNonce, ...data } = JSON.parse(line);
    if (frameNonce !== nonce || closed) throw new Error('Unexpected fixture frame');
    switch (type) {
      case 'rss': {
        if (!Number.isSafeInteger(data.rssBytes) || data.rssBytes <= 0 || typeof data.final !== 'boolean' || finalRssReported) throw new Error('Invalid RSS');
        finalRssReported = data.final;
        leafRssBytes = data.rssBytes;
        rssAt = elapsed();
        recordFrame(type, data, arrivedAt, performance.now());
        finalRssBytes = process.memoryUsage.rss() + leafRssBytes;
        peakRssBytes = Math.max(peakRssBytes ?? 0, finalRssBytes);
        if (finalRssBytes > SOAK_GUARDS.rssBytes) stop('rss-limit', { combinedRssBytes: finalRssBytes, leafRssBytes });
        return;
      }
      case 'ready':
        if (readyAt !== undefined || data.sessions !== sessions || data.cadenceMs !== 5000) throw new Error('Invalid ready');
        readyAt = elapsed();
        lastCycleAt = readyAt;
        if (!stopRequested) deadline = setTimeout(() => { durationReached = true; stop(); }, durationMs);
        break;
      case 'integrity':
        if (readyAt === undefined || drained || data.cycle !== checkedCycles + 1 || checkedCycles !== cycles ||
            integrityFields.some(field => !Number.isSafeInteger(data[field]) || data[field] < 0)) throw new Error('Invalid integrity frame');
        checkedCycles++;
        for (const field of integrityFields) integrity[field] += data[field];
        if (integrityFields.some(field => data[field] > 0) || data.rows !== sessions || data.previousSeq !== lastSequence ||
            !Number.isSafeInteger(data.snapshotSeq) || data.snapshotSeq <= lastSequence || data.lastRowSeq !== data.snapshotSeq) stop('integrity-mismatch');
        lastSequence = data.snapshotSeq;
        break;
      case 'sample':
        if (drained || data.cycles !== checkedCycles || data.cycles !== cycles + 1 || data.events !== data.cycles * sessions ||
            data.frames !== data.cycles || data.lastSeq !== lastSequence) throw new Error('Invalid output counts');
        ({ cycles, events, frames } = data);
        lastCycleAt = elapsed();
        recordFrame(type, data, arrivedAt, performance.now());
        break;
      case 'drained':
        if (!stopRequested || drained) throw new Error('Unexpected drain');
        drained = data;
        break;
      case 'closed': closed = data; break;
      case 'failure':
        if (data.outputMismatch === true) integrity.outputMismatch++;
        stop(data.outputMismatch === true ? 'integrity-mismatch' : 'fixture-failed');
        break;
      default: throw new Error('Unknown fixture frame');
    }
    if (type === 'sample') {
      const { cycles, events, frames, lastSeq } = data;
      record(type, { cycles, events, frames, lastSeq });
    } else record(type, data);
  }

  let launchAt;
  try {
    record('start', { durationMinutes, sessions, node: process.version, limits: {
      rssBytes: SOAK_GUARDS.rssBytes, availableRamBytes: SOAK_GUARDS.stopRamBytes,
      lowRamMs: SOAK_GUARDS.lowRamDurationMs, directoryGrowthBytes: SOAK_GUARDS.cumulativeWriteBytes,
    } });
    mkdirSync(temp);
    await bundleNativeSoakLeaf(worker);
    bundleSha256 = createHash('sha256').update(readFileSync(worker)).digest('hex');
    writeFileSync(path.join(root, 'leaf.config'), JSON.stringify({ nonce, sessions }), { flag: 'wx' });
    initialDirectoryBytes = (await directorySizes(root)).directoryBytes;
    record('baseline', { initialDirectoryBytes, bundleSha256 });
    if (stopReason) throw new Error('Cannot write the soak metrics');
    launchAt = elapsed();
    child = spawn(process.execPath, [worker, '--owned-native', root, nonce], {
      cwd: root, windowsHide: true, env: {
        SystemRoot: process.env.SystemRoot, HOME: root, USERPROFILE: root,
        TEMP: temp, TMP: temp, TMPDIR: temp, NODE_DISABLE_COMPILE_CACHE: '1', YBH_SOAK_CI_TELEMETRY: '1',
      },
    });
    child.stdin.on('error', () => { if (!stopRequested) stop('fixture-stdin-failed'); });
    let pending = '';
    function accountOutput(bytes) {
      outputBytes += bytes;
      if (outputBytes <= SOAK_GUARDS.stdoutBytes) return true;
      stop('output-limit');
      return false;
    }
    child.stdout.setEncoding('utf8').on('data', chunk => {
      // This is when the chunk containing the frame's newline reaches the JS callback.
      const arrivedAt = timestamp();
      if (!accountOutput(Buffer.byteLength(chunk))) return;
      pending += chunk;
      let end;
      try {
        while ((end = pending.indexOf('\n')) >= 0) {
          if (end > 4096) throw new Error('Oversized fixture frame');
          const line = pending.slice(0, end);
          pending = pending.slice(end + 1);
          handleFrame(line, arrivedAt);
        }
        if (pending.length > 4096) throw new Error('Oversized fixture frame');
      } catch {
        pending = '';
        stop('fixture-protocol-failed');
      }
    });
    child.stderr.on('data', chunk => {
      if (!accountOutput(chunk.length)) return;
      try { appendFileSync(stderrFile, chunk); } catch { stop('report-write-failed'); }
    });
    child.on('error', () => stop('fixture-launch-failed'));
    loopDelay.enable();
    nextWatchdogAt = performance.now() + watchdogIntervalMs;
    monitor = setInterval(tick, watchdogIntervalMs);
    [exitCode, exitSignal] = await new Promise(resolve => child.once('close', (...status) => resolve(status)));
    childClosed = true;
    if (pending) stopReason ??= 'fixture-protocol-failed';
    try { receipt = JSON.parse(readFileSync(path.join(root, 'leaf-result.json'), 'utf8')); } catch { /* Early exit leaves no receipt. */ }
  } catch (error) {
    stopReason ??= 'runner-setup-failed';
    console.error(error);
  } finally {
    clearInterval(monitor);
    loopDelay.disable();
    clearTimeout(deadline);
    clearTimeout(killTimer);
  }

  let final;
  try {
    await directoryScan;
    final = await sampleResources('final-resources', sampleRam());
    if (!finalRssReported) stop('final-rss-unavailable');
    if (final.combinedRssBytes > SOAK_GUARDS.rssBytes) stop('rss-limit', {
      combinedRssBytes: final.combinedRssBytes, leafRssBytes: final.leafRssBytes,
    });
  } catch { stopReason ??= 'resource-monitor-failed'; }
  metrics.end();
  await metricsDone;
  const sameCounts = report => report?.cycles === cycles && report.events === events && report.frames === frames;
  const normalExit = exitCode === 0 && !exitSignal && !killed && cycles > 0 && cycles === checkedCycles &&
    sameCounts(closed) && closed.success === true && sameCounts(drained) && drained.lastSeq === lastSequence &&
    sameCounts(receipt) && receipt.closed === true && receipt.sessions === sessions && receipt.lastSeq === lastSequence && receipt.modelCalls === 0;
  const integrityMismatches = Object.values(integrity).reduce((total, count) => total + count, 0);
  const summary = {
    schema: 1, scope: 'ci-synthetic-node-leaf', longAcceptance: false, actualJobAcceptance: false,
    ...assessSoak({ durationReached, normalExit, integrityMismatches, stopReason }),
    stopReason: stopReason ?? (stopRequested ? 'requested-duration-reached' : 'fixture-exited-before-stop'),
    durationMinutes, observedDurationMs: stopAt !== undefined && readyAt !== undefined ? stopAt - readyAt : null,
    sessions, bundleSha256, cycles, events, frames, lastSequence, integrityMismatches, integrity,
    normalExit, durationReached, exitCode, exitSignal, killed, peakRssBytes, finalRssBytes,
    rssSlopeBytesPerHour: rssSlopeBytesPerHour(periodicSamples),
    initialDirectoryBytes: initialDirectoryBytes ?? null, finalDirectoryBytes: final?.directoryBytes ?? null,
    directoryGrowthBytes: final && initialDirectoryBytes !== undefined ? final.directoryBytes - initialDirectoryBytes : null,
    sqliteBytes: final?.sqliteBytes ?? null, recordsBytes: final?.recordsBytes ?? null,
  };
  writeFileSync(path.join(reports, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  const markdown = [
    `# U009 CI synthetic soak — ${summary.verdict}`, '',
    'Supplemental evidence for the synthetic Windows fixture. U009 8–24 hour and protected Job acceptance remain open.', '',
    `- Stop reason: ${summary.stopReason} (limit stop: ${summary.limitStop})`,
    ...(summary.reason ? [`- Failure reason: ${summary.reason}`] : []),
    `- Sessions: ${sessions}, requested minutes: ${durationMinutes}, observed milliseconds: ${summary.observedDurationMs}`,
    `- Cycles: ${cycles}, events: ${events}, SSE frames: ${frames}, integrity mismatches: ${integrityMismatches}`,
    `- Peak/final combined RSS: ${peakRssBytes}/${finalRssBytes} bytes`,
    `- Combined RSS linear slope: ${summary.rssSlopeBytesPerHour ?? 'unavailable'} bytes/hour`,
    `- Directory growth: ${summary.directoryGrowthBytes} bytes`,
    `- Normal exit: ${normalExit}`, '',
  ].join('\n');
  writeFileSync(path.join(reports, 'summary.md'), markdown);
  try {
    writeFileSync(path.join(reports, 'timing.json'), JSON.stringify({
      schema: 1, runnerSha256: createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
      bundleSha256, runnerTimeOriginUtcMs: performance.timeOrigin, capacityPerWindow: timingCapacity,
      timeout: timeoutTimings ?? null, tail: timings.snapshot(),
    }) + '\n', { flags: 'wx' });
  } catch (error) {
    // Diagnostic output cannot alter the existing acceptance verdict.
    console.error('Could not save soak timing diagnostics:', error.message);
  }
  console.log(markdown);
  return summary.verdict === 'PASS' ? 0 : 1;
}

export function parseSoakArgs(args, env = process.env, platform = process.platform) {
  const [rootArg, minutesArg, sessionsArg, mode, ...extra] = args;
  const hosted = env.GITHUB_ACTIONS === 'true' && env.RUNNER_ENVIRONMENT === 'github-hosted';
  const isolatedVm = mode === '--isolated-vm' && env.GITHUB_ACTIONS !== 'true';
  const durationMinutes = Number(minutesArg), sessions = Number(sessionsArg);
  if (platform !== 'win32' || !rootArg || !/^[a-z]:\\/i.test(rootArg) || extra.length ||
      (mode !== undefined && !isolatedVm) || !/^[1-9]\d{0,2}$/.test(minutesArg ?? '') ||
      durationMinutes > (hosted ? 340 : isolatedVm ? 500 : 5) ||
      !(sessionsArg === '10' || (hosted && sessionsArg === '30')) ||
      (!hosted && !isolatedVm && !/^D:\\/i.test(rootArg))) {
    throw new Error('Hosted CI allows 1–340 minutes and 10 or 30 sessions. Local runs require D:, 1–5 minutes and 10 sessions. The --isolated-vm mode allows 1–500 minutes and 10 sessions under C:\\U009\\runs in the guest.');
  }
  const root = path.win32.resolve(rootArg);
  const parent = path.win32.dirname(root);
  if (isolatedVm && parent.toLowerCase() !== 'c:\\u009\\runs') {
    throw new Error('The isolated VM soak root must be a direct child of C:\\U009\\runs.');
  }
  return { root, parent, durationMinutes, sessions, hosted };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { root, parent, durationMinutes, sessions, hosted } = parseSoakArgs(process.argv.slice(2));
  if (realpathSync.native(parent).toLowerCase() !== parent.toLowerCase() ||
      (hosted && parent.toLowerCase() !== path.resolve(process.env.RUNNER_TEMP).toLowerCase())) {
    throw new Error('The soak root must be under the canonical owned parent.');
  }
  process.exitCode = await runSoak(root, durationMinutes, sessions);
}
