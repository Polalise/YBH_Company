import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { directoryIdentity } from './test-temp.mjs';

export const historyInvocationEnv = 'YBH_TEST_HISTORY_INVOCATION';
export const historyInvocationIdEnv = 'YBH_TEST_HISTORY_INVOCATION_ID';
export const completionName = 'history-completion.json';
export const completionSchema = 'ybh-history-test-completion/v1';

export function isHistoryFile(file) {
  return typeof file === 'string' && /history.*\.test\.[cm]?[jt]s$/.test(path.basename(file));
}

// Node's per-file summary includes descendants, including skipped or TODO
// cases whose parent can still report a pass and whose process can exit 0.
export default async function* historyTestReport(events) {
  const invocation = process.env[historyInvocationEnv];
  const invocationId = process.env[historyInvocationIdEnv];
  let invocationIdentity;
  try {
    invocationIdentity = directoryIdentity(invocation);
  } catch (error) {
    console.error('History storage could not locate completion evidence:', error.message);
  }
  const files = new Map();
  const summaries = new Map();
  let final;
  let interrupted = false;

  for await (const { type, data } of events) {
    if (type === 'test:interrupted') interrupted = true;
    if (type === 'test:summary') {
      if (data.file === undefined) {
        if (final) interrupted = true;
        final = data;
      } else if (isHistoryFile(data.file)) {
        summaries.set(data.file, summaries.has(data.file) ? null : data);
      }
    }
    if ((type !== 'test:pass' && type !== 'test:fail') || data.nesting !== 0) continue;
    const file = data.entryFile ?? data.file;
    if (!isHistoryFile(file)) continue;
    if (!files.has(file)) files.set(file, new Map());
    const conditions = files.get(file);
    conditions.set(data.name, !conditions.has(data.name) && type === 'test:pass' &&
      data.details?.type === 'test' && data.skip === undefined && data.todo === undefined);
  }

  const complete = [];
  if (!interrupted && final?.success === true) {
    for (const [file, conditions] of files) {
      const summary = summaries.get(file);
      const counts = summary?.counts;
      if (summary?.success !== true || !Number.isSafeInteger(counts?.tests) || counts.tests < 1 ||
          counts.tests !== counts.passed || counts.failed !== 0 || counts.cancelled !== 0 ||
          counts.skipped !== 0 || counts.todo !== 0) continue;
      for (const [condition, passed] of conditions) {
        if (passed) complete.push([file, condition]);
      }
    }
  }
  if (!invocationIdentity) return;
  try {
    if (directoryIdentity(invocation) !== invocationIdentity) throw new Error('Invocation changed');
    writeFileSync(path.join(invocation, completionName), JSON.stringify({
      schema: completionSchema, invocationId, complete,
    }), { flag: 'wx' });
  } catch (error) {
    console.error('History storage could not write completion evidence:', error.message);
  }
}
