import { after, beforeEach } from 'node:test';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { testTempRoot, tempEnvironment } from './test-temp.mjs';

// File workers run independently. The history suite uses serial top-level cases.
const filename = path.basename(process.argv[1] || '');
if (/history.*\.test\.[cm]?[jt]s$/.test(filename)) {
  const root = testTempRoot();
  const runs = [];
  beforeEach(t => {
    const key = createHash('sha256').update(filename + '\n' + t.fullName).digest('hex').slice(0, 20);
    const group = path.join(root, 'history', key);
    mkdirSync(group, { recursive: true });
    if (realpathSync.native(group) !== group) throw new Error('Aliased history storage: ' + group);
    const directory = mkdtempSync(path.join(group, 'run-'));
    Object.assign(process.env, tempEnvironment(directory));
    runs.push({ t, directory });
  });
  // TestContext.passed now includes failures from per-test teardown hooks.
  after(() => {
    Object.assign(process.env, tempEnvironment(root));
    for (const { t, directory } of runs) {
      const result = { file: filename, condition: t.fullName, error: t.error?.message };
      writeFileSync(path.join(directory, t.passed ? 'success.json' : 'failed.json'),
        JSON.stringify(result), { flag: 'wx' });
      if (t.passed) pruneSuccesses(path.dirname(directory));
    }
  });
}

function pruneSuccesses(group) {
  const completed = [];
  for (const entry of readdirSync(group, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^run-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const directory = path.join(group, entry.name);
    try {
      if (realpathSync.native(directory) !== directory) continue;
      const marker = lstatSync(path.join(directory, 'success.json'), { bigint: true });
      if (marker.isFile()) completed.push({ directory, time: marker.mtimeNs });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  completed.sort((a, b) => a.time === b.time ? b.directory.localeCompare(a.directory) : a.time > b.time ? -1 : 1);
  for (const { directory } of completed.slice(1)) {
    rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}
