import { mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export function testTempRoot() {
  const hosted = process.env.GITHUB_ACTIONS === 'true' && process.env.RUNNER_TEMP;
  const localWindows = process.platform === 'win32' && !hosted;
  const base = hosted || (localWindows ? 'F:/' : tmpdir());
  const name = 'YBH_Company-test-temp';
  const root = !hosted && !localWindows && path.basename(base) === name ? base : path.join(base, name);
  mkdirSync(root, { recursive: true });
  const actual = realpathSync.native(root);
  if (localWindows && path.parse(actual).root.toUpperCase() !== 'F:\\') {
    throw new Error('Windows test storage must resolve to drive F: ' + actual);
  }
  return actual;
}

export function tempEnvironment(directory) {
  return { TEMP: directory, TMP: directory, TMPDIR: directory };
}
