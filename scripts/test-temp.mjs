import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const historyDirectoryName = 'history';
export const historyGroupKeyLength = 50;
export const historyRunPrefix = 'run-';

// The current History capture fixtures need up to 125 characters below TEMP,
// including SQLite's -wal filename. Keep the complete path below 255 units.
export const windowsHistoryTempLimit = 128;

export function historyRunPathLength(root) {
  return path.join(root, historyDirectoryName, '0'.repeat(historyGroupKeyLength), historyRunPrefix + 'XXXXXX').length;
}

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
  const windows = process.platform === 'win32';
  const name = windows && hosted ? 'ybh-t' : 'YBH_Company-test-temp';
  const localWindows = windows && !hosted;
  const base = path.resolve(hosted ? process.env.RUNNER_TEMP : localWindows ? 'F:/' : tmpdir());
  // The OS temp path can have a platform-defined alias (for example /var on macOS).
  // An explicit runner base or the fixed Windows volume must already be canonical.
  const parent = hosted || localWindows || path.basename(base) === name ? base : realpathSync.native(base);
  const root = !hosted && !localWindows && path.basename(parent) === name ? parent : path.join(parent, name);
  if (windows) {
    const length = historyRunPathLength(root);
    if (length > windowsHistoryTempLimit) {
      throw new Error(`Windows History test TEMP would be ${length} characters (maximum ${windowsHistoryTempLimit}). Use a shorter ${hosted ? 'RUNNER_TEMP' : 'test storage path'}.`);
    }
  }
  directoryIdentity(parent);
  ensureDirectory(root);
  return root;
}

export function tempEnvironment(directory) {
  return { TEMP: directory, TMP: directory, TMPDIR: directory };
}

export function windowsAndroidTestTempRoot() {
  const temp = path.resolve(tmpdir());
  if (path.parse(temp).root.toUpperCase() === 'F:\\') {
    directoryIdentity(temp);
    return temp;
  }
  if (process.env.GITHUB_ACTIONS === 'true' && process.env.RUNNER_OS === 'Windows' &&
      process.env.GITHUB_WORKFLOW === 'CI' && process.env.GITHUB_JOB === 'verify') {
    // The verify job mounts a private NTFS F: volume for its Windows tests.
    const fixtureRoot = 'F:\\CodexTemp';
    directoryIdentity(fixtureRoot);
    return fixtureRoot;
  }
  throw new Error('Windows Android tests require a dedicated F: TEMP directory.');
}
