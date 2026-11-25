import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

export const historyInvocationEnv = 'YBH_TEST_HISTORY_INVOCATION';
export const historyInvocationIdEnv = 'YBH_TEST_HISTORY_INVOCATION_ID';
export const historyEvidenceFd = 3;
export const historyEvidenceLimit = 256 * 1024;
export const historyOwnerDiagnostic = 'ybh-history-owner:';

export function isHistoryFile(file) {
  return typeof file === 'string' && /history.*\.test\.[cm]?[jt]s$/.test(path.basename(file));
}

export function historyOwnerProof(directory, owner) {
  return createHash('sha256').update(JSON.stringify([
    directory, owner.directoryIdentity, owner.invocationId, owner.token,
  ])).digest('hex');
}

// The CLI hosts this reporter in the runner process. Test workers' stdout and
// stderr arrive as test:stdout/test:stderr events and never enter this pipe.
export default async function* historyTestReport(events) {
  const records = [];
  let size = 2;
  for await (const { type, data } of events) {
    const file = data.entryFile ?? data.file;
    const summary = type === 'test:summary' && data.file === undefined;
    const relevant = isHistoryFile(file) && (type === 'test:summary' ||
      (data.nesting === 0 && (type === 'test:pass' || type === 'test:fail' ||
        (type === 'test:diagnostic' && data.message?.startsWith(historyOwnerDiagnostic)))));
    if (!summary && !relevant && type !== 'test:interrupted') continue;

    const record = JSON.stringify({
      type, file, source: data.file, line: data.line, column: data.column,
      name: data.name, kind: data.details?.type, skip: data.skip, todo: data.todo,
      message: type === 'test:diagnostic' ? data.message : undefined,
      success: data.success, counts: data.counts,
    });
    size += Buffer.byteLength(record) + 1;
    if (size <= historyEvidenceLimit) records.push(record);
  }

  if (size > historyEvidenceLimit) return;
  try {
    writeFileSync(historyEvidenceFd, '[' + records.join(',') + ']');
  } catch (error) {
    console.error('History storage could not send completion evidence:', error.message);
  }
}

export function historyCompletionKeys(output) {
  if (!Buffer.isBuffer(output) || output.length === 0 || output.length > historyEvidenceLimit) return new Set();
  const events = JSON.parse(output.toString('utf8'));
  if (!Array.isArray(events)) throw new Error('Invalid test evidence stream');
  const files = new Map();
  const summaries = new Map();
  let final;

  for (const event of events) {
    if (final) return new Set();
    const { type, file, source, line, column } = event;
    if (type === 'test:interrupted') return new Set();
    if (type === 'test:summary') {
      if (file === undefined) {
        final = event;
      } else if (isHistoryFile(file) && file === source) {
        summaries.set(file, summaries.has(file) ? null : event);
      }
      continue;
    }

    if (!isHistoryFile(file) || file !== source || !Number.isSafeInteger(line) || line < 1 ||
        !Number.isSafeInteger(column) || column < 1) throw new Error('Unverified test evidence location');
    if (!files.has(file)) files.set(file, { conditions: new Map(), latest: undefined });
    const state = files.get(file);
    if (type === 'test:diagnostic') {
      const latest = state.latest;
      const proof = event.message?.slice(historyOwnerDiagnostic.length);
      if (latest?.line !== line || latest.column !== column || !event.message?.startsWith(historyOwnerDiagnostic) ||
          !/^[a-f0-9]{64}$/.test(proof ?? '')) {
        throw new Error('Unverified run ownership evidence');
      }
      latest.proof = latest.proof === undefined ? proof : null;
      continue;
    }
    if ((type !== 'test:pass' && type !== 'test:fail') || typeof event.name !== 'string' || !event.name) {
      throw new Error('Invalid test completion event');
    }
    const passed = !state.conditions.has(event.name) && type === 'test:pass' &&
      event.kind === 'test' && event.skip === undefined && event.todo === undefined;
    state.latest = { line, column, passed };
    state.conditions.set(event.name, state.latest);
  }

  const complete = new Set();
  if (final?.success !== true) return complete;
  for (const [file, { conditions }] of files) {
    const summary = summaries.get(file);
    const counts = summary?.counts;
    if (summary?.success !== true || !Number.isSafeInteger(counts?.tests) || counts.tests < 1 ||
        counts.tests !== counts.passed || counts.failed !== 0 || counts.cancelled !== 0 ||
        counts.skipped !== 0 || counts.todo !== 0) continue;
    for (const [condition, { passed, proof }] of conditions) {
      if (passed && proof) complete.add(JSON.stringify([file, condition, proof]));
    }
  }
  return complete;
}
