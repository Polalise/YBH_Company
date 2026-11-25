import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { finishHistoryInvocation } from './history-test-storage.mjs';
import { historyInvocationEnv, historyInvocationIdEnv } from './history-test-report.mjs';
import { directoryIdentity, testTempRoot, tempEnvironment } from './test-temp.mjs';

const args = process.argv.slice(2);
const root = testTempRoot();
const rootIdentity = directoryIdentity(root);
const invocation = mkdtempSync(path.join(root, 'history-invocation-'));
const invocationIdentity = directoryIdentity(invocation);
const invocationId = randomUUID();
const setup = new URL('./history-test-storage.mjs', import.meta.url);
const reporter = new URL('./history-test-report.mjs', import.meta.url);
// Preserve caller-provided reporting. Without our receipt the launcher cannot
// promote any results from that invocation.
const customReporter = /(?:^|\s|['"])--(?:test-reporter(?:-destination)?|experimental-(?:default-)?config-file)(?:$|[=\s'"])/;
const collectEvidence = !args.some(arg => customReporter.test(arg)) && !customReporter.test(process.env.NODE_OPTIONS ?? '');
const reporterArgs = collectEvidence ? [
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  `--test-reporter=${reporter.href}`, '--test-reporter-destination=stderr',
] : [];
const result = spawnSync(process.execPath, [
  '--import', setup.href, '--import', 'tsx', '--test',
  ...reporterArgs,
  ...(args.length ? args : ['tests/*.test.ts']),
], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  env: {
    ...process.env, ...tempEnvironment(root),
    [historyInvocationEnv]: invocation, [historyInvocationIdEnv]: invocationId,
  },
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
// On a signal or launch failure, leave staged results and payload for diagnosis.
if (result.status !== null && result.signal === null) {
  try {
    finishHistoryInvocation(root, rootIdentity, invocation, invocationIdentity, invocationId, result.status, collectEvidence);
  } catch (error) {
    console.error('History storage could not finish the invocation:', error.message);
  }
}
