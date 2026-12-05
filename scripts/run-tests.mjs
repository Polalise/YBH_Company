import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { finishHistoryInvocation } from './history-test-storage.mjs';
import {
  historyCompletionKeys, historyEvidenceFd, historyInvocationEnv, historyInvocationIdEnv,
} from './history-test-report.mjs';
import { directoryIdentity, testTempRoot, tempEnvironment } from './test-temp.mjs';

// Node understands aliases. Check every argument for forms that could change
// the runner or reporter, including tokens after a file selector.
function standardTestFileSelection(args) {
  let hasFileSelector = false;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (!arg) return undefined;
    if (!arg.startsWith('-')) {
      hasFileSelector = true;
      continue;
    }
    const concurrency = /^--test[-_]concurrency(?:=(.*))?$/.exec(arg);
    if (!concurrency || concurrency[0] !== arg) return undefined;
    const value = concurrency[1] ?? args[++index];
    if (!value || /\D/.test(value) || !Number.isSafeInteger(Number(value))) return undefined;
  }
  return hasFileSelector;
}

const args = process.argv.slice(2);
const root = testTempRoot();
const rootIdentity = directoryIdentity(root);
const invocation = mkdtempSync(path.join(root, 'history-invocation-'));
const invocationIdentity = directoryIdentity(invocation);
const invocationId = randomUUID();
const setup = new URL('./history-test-storage.mjs', import.meta.url);
const reporter = new URL('./history-test-report.mjs', import.meta.url);
const hasFileSelector = standardTestFileSelection(args);
const collectEvidence = hasFileSelector !== undefined && !process.env.NODE_OPTIONS?.trim();
const reporterArgs = collectEvidence ? [
  '--test-isolation=process',
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  `--test-reporter=${reporter.href}`, '--test-reporter-destination=stderr',
] : [];
const result = spawnSync(process.execPath, [
  '--import', setup.href, '--import', 'tsx', '--test',
  ...reporterArgs,
  ...args,
  ...(hasFileSelector === false ? ['tests/*.test.ts'] : []),
], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  env: {
    ...process.env, ...tempEnvironment(root),
    [historyInvocationEnv]: invocation, [historyInvocationIdEnv]: invocationId,
  },
  stdio: ['inherit', 'inherit', 'inherit', collectEvidence ? 'pipe' : 'ignore'],
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
// On a signal or launch failure, leave staged results and payload for diagnosis.
if (result.status !== null && result.signal === null) {
  let evidence = new Set();
  if (collectEvidence && result.status === 0) {
    try {
      evidence = historyCompletionKeys(result.output?.[historyEvidenceFd]);
    } catch (error) {
      console.error('History storage could not verify completion evidence:', error.message);
    }
  }
  try {
    finishHistoryInvocation(root, rootIdentity, invocation, invocationIdentity, invocationId, result.status, evidence);
  } catch (error) {
    console.error('History storage could not finish the invocation:', error.message);
  }
}
