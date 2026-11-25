import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export function directoryIdentity(directory) {
  const stat = lstatSync(directory, { bigint: true });
  if (!stat.isDirectory() || realpathSync.native(directory) !== directory) {
    throw new Error('Aliased test storage directory: ' + directory);
  }
  return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`;
}

export function ensureDirectory(directory) {
  directoryIdentity(path.dirname(directory));
  try {
    mkdirSync(directory);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  directoryIdentity(directory);
}

export function testTempRoot() {
  const hosted = process.env.GITHUB_ACTIONS === 'true';
  if (hosted && !path.isAbsolute(process.env.RUNNER_TEMP || '')) {
    throw new Error('GitHub Actions requires an absolute RUNNER_TEMP');
  }
  const name = 'YBH_Company-test-temp';
  const localWindows = process.platform === 'win32' && !hosted;
  const base = path.resolve(hosted ? process.env.RUNNER_TEMP : localWindows ? 'F:/' : tmpdir());
  // The OS temp path can have a platform-defined alias (for example /var on macOS).
  // An explicit runner base or the fixed Windows volume must already be canonical.
  const parent = hosted || localWindows || path.basename(base) === name ? base : realpathSync.native(base);
  directoryIdentity(parent);
  const root = !hosted && !localWindows && path.basename(parent) === name ? parent : path.join(parent, name);
  ensureDirectory(root);
  return root;
}

export function tempEnvironment(directory) {
  return { TEMP: directory, TMP: directory, TMPDIR: directory };
}
