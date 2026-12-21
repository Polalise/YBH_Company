import {lstatSync, readFileSync, readdirSync, realpathSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {lstat, rmdir, unlink} from 'node:fs/promises';
import {basename, dirname, join, relative, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const leaseName = 'lease.sqlite';
const markerName = 'orca-reader-owner';
const databaseNames = ['agent-session-domain.db', 'orchestration.db'];
const copyFiles = new Set([...databaseNames.flatMap(name => [name, name + '-wal', name + '-shm', name + '-journal']),
  leaseName + '-journal', markerName, leaseName]);
const retryableCopyErrors = new Set(['EACCES', 'EBUSY', 'EMFILE', 'ENFILE', 'EPERM']);

export function orcaCopyRoot(workspace: string) {
  return join(workspace, '.office', 'orca-reader-copies');
}

export function isPhysicalCopyRoot(path: string) {
  const stat = lstatSync(path, {throwIfNoEntry: false});
  if (!stat) return false;
  if (!stat.isDirectory() || relative(path, realpathSync.native(path))) throw Error('Aliased Orca copy root');
  return true;
}

function lockLease(path: string) {
  const lease = new DatabaseSync(path, {timeout: 0});
  try {
    lease.exec('BEGIN EXCLUSIVE');
    return lease;
  } catch (error) {
    lease.close();
    throw error;
  }
}

function ownerMarker(path: string) {
  return 'office-orca-reader-v1:' + basename(path);
}

export function ownOrcaCopy(path: string) {
  const lease = lockLease(join(path, leaseName));
  try {
    // No source bytes are copied before the durable ownership marker exists.
    writeFileSync(join(path, markerName), ownerMarker(path), {flag: 'wx', flush: true});
    return lease;
  } catch (error) {
    lease.close();
    throw error;
  }
}

async function removeOrcaCopyOnce(copy: string) {
  if (!isPhysicalCopyRoot(copy)) return;
  for (const name of copyFiles) {
    const file = join(copy, name);
    try {
      if ((await lstat(file)).isFile()) await unlink(file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  try { await rmdir(copy); }
  catch (error) {
    const {code} = error as NodeJS.ErrnoException;
    if (code !== 'ENOENT' && code !== 'ENOTEMPTY') throw error;
  }
}

export async function removeOrcaCopy(copy: string) {
  // Retrying the allowlisted pass preserves foreign entries and handles a temporary sharing lock.
  for (let attempt = 0; ; attempt++) {
    try {
      await removeOrcaCopyOnce(copy);
      return;
    } catch (error) {
      const {code} = error as NodeJS.ErrnoException;
      if (attempt === 3 || !retryableCopyErrors.has(code ?? '')) throw error;
      await delay(100 * (attempt + 1));
    }
  }
}

export function removeStaleOrcaCopies(root: string) {
  if (!isPhysicalCopyRoot(root)) return;
  for (const entry of readdirSync(root, {withFileTypes: true})) {
    if (!entry.isDirectory() || !/^reader-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const copy = join(root, entry.name);
    try {
      if (!isPhysicalCopyRoot(copy)) continue;
      const marker = join(copy, markerName);
      const identity = ownerMarker(copy);
      const stat = lstatSync(marker, {throwIfNoEntry: false});
      const leasePath = join(copy, leaseName);
      if (!stat?.isFile() || stat.size !== identity.length || readFileSync(marker, 'utf8') !== identity ||
          !lstatSync(leasePath, {throwIfNoEntry: false})?.isFile()) continue;
      // A surviving reader still owns the copy after a server-only termination.
      const lease = lockLease(leasePath);
      lease.close();
      const files = readdirSync(copy, {withFileTypes: true});
      const owned = files.filter(file => file.isFile() && copyFiles.has(file.name));
      for (const file of owned) {
        if (file.name !== markerName && file.name !== leaseName) unlinkSync(join(copy, file.name));
      }
      unlinkSync(marker);
      unlinkSync(leasePath);
      if (owned.length === files.length) rmdirSync(copy);
    } catch (error) {
      const {code, errcode} = error as NodeJS.ErrnoException & {errcode?: number};
      if (code !== 'ENOENT' && ((errcode ?? 0) & 0xff) !== 5) throw error;
    }
  }
}

const file = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === file) {
  try {
    removeStaleOrcaCopies(orcaCopyRoot(dirname(dirname(file))));
  } catch {
    console.error('[office] Orca reader cleanup failed');
    process.exitCode = 1;
  }
}
