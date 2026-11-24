import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { testTempRoot, tempEnvironment } from './test-temp.mjs';

const args = process.argv.slice(2);
const root = testTempRoot();
const setup = new URL('./history-test-storage.mjs', import.meta.url);
const result = spawnSync(process.execPath, [
  '--import', setup.href, '--import', 'tsx', '--test',
  ...(args.length ? args : ['tests/*.test.ts']),
], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  env: { ...process.env, ...tempEnvironment(root) },
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
