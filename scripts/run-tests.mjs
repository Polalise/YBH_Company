import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { finishHistoryInvocation, historyInvocationEnv } from './history-test-storage.mjs';
import { directoryIdentity, testTempRoot, tempEnvironment } from './test-temp.mjs';

const args = process.argv.slice(2);
const root = testTempRoot();
const rootIdentity = directoryIdentity(root);
const invocation = mkdtempSync(path.join(root, 'history-invocation-'));
const invocationIdentity = directoryIdentity(invocation);
const setup = new URL('./history-test-storage.mjs', import.meta.url);
const result = spawnSync(process.execPath, [
  '--import', setup.href, '--import', 'tsx', '--test',
  ...(args.length ? args : ['tests/*.test.ts']),
], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  env: { ...process.env, ...tempEnvironment(root), [historyInvocationEnv]: invocation },
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
// On a signal or launch failure, leave staged results and payload for diagnosis.
if (result.status !== null && result.signal === null) {
  try {
    finishHistoryInvocation(root, rootIdentity, invocation, invocationIdentity, result.status);
  } catch (error) {
    console.error('History storage could not finish the invocation:', error.message);
  }
}
