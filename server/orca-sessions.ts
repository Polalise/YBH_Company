import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ORCA_SESSIONS_PAGE_SIZE, type OrcaSessionPage, type OrcaSessionPageRequest} from '../shared/orca-sessions.ts';
import type {CatalogRow} from './orca-sessions-reader.ts';

export function orcaDataRoot() {
  return process.env.ORCA_USER_DATA_PATH ||
    (process.platform === 'win32' && process.env.APPDATA ? join(process.env.APPDATA, 'orca') : undefined);
}

const snapshotLifetimeMs = 10 * 60 * 1000;
const maxSnapshots = 16;
const snapshots = new Map<string, {root: string; expiresAt: number; rows: CatalogRow[]}>();

function catalogPage(rows: CatalogRow[], page: number, snapshot: string): OrcaSessionPage {
  const start = (page - 1) * ORCA_SESSIONS_PAGE_SIZE;
  const end = start + ORCA_SESSIONS_PAGE_SIZE;
  return {
    status: 'available',
    hasNext: end < rows.length,
    sessions: rows.slice(start, end).map(row => ({
      kind: row.kind,
      provider: row.provider,
      createdAt: new Date(row.created).toISOString(),
      updatedAt: new Date(row.updated).toISOString(),
    })),
    snapshot,
  };
}

type ReaderOptions = {readerFile?: URL; timeoutMs?: number};
const readerTimeoutMs = 2500;
let readerActive = false;

async function readCatalog(root: string, {readerFile, timeoutMs = readerTimeoutMs}: ReaderOptions) {
  // The parent owns the copy so it can remove it even when the reader is killed mid-read.
  const temporary = await mkdtemp(join(tmpdir(), 'office-orca-read-'));
  try {
    const reader = fork(readerFile ?? new URL('./orca-sessions-reader.ts', import.meta.url), [], {
      execArgv: [], stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true,
    });
    const closed = new Promise<void>(resolve => reader.once('close', () => resolve()));
    let timer: NodeJS.Timeout | undefined;
    try {
      return await new Promise<CatalogRow[] | undefined>(resolve => {
        const fail = () => resolve(undefined);
        timer = setTimeout(fail, timeoutMs);
        reader.once('message', ({rows}: {rows?: CatalogRow[]}) => resolve(rows));
        reader.on('error', fail);
        reader.once('close', fail);
        reader.send({root, temporary}, error => { if (error) fail(); });
      });
    } finally {
      clearTimeout(timer);
      reader.kill('SIGKILL');
      await closed;
    }
  } finally {
    await rm(temporary, {recursive: true, force: true, maxRetries: 3});
  }
}

export async function readOrcaSessions(
  root: string | undefined, {page, snapshot}: OrcaSessionPageRequest, options: ReaderOptions = {},
): Promise<OrcaSessionPage> {
  for (const [token, entry] of snapshots) {
    if (entry.expiresAt <= Date.now()) snapshots.delete(token);
  }
  if (snapshot) {
    const entry = snapshots.get(snapshot);
    if (!entry || entry.root !== root) return {status: 'expired'};
    return catalogPage(entry.rows, page, snapshot);
  }
  if (page !== 1) return {status: 'expired'};
  if (!root || readerActive) return {status: 'unavailable'};
  readerActive = true;
  try {
    const rows = await readCatalog(root, options);
    if (!rows) return {status: 'unavailable'};
    // Keep only the ordered, allowlisted metadata after discarding the database copy.
    const token = randomUUID();
    if (snapshots.size >= maxSnapshots) {
      const oldest = snapshots.keys().next();
      if (!oldest.done) snapshots.delete(oldest.value);
    }
    snapshots.set(token, {root, expiresAt: Date.now() + snapshotLifetimeMs, rows});
    return catalogPage(rows, page, token);
  } catch {
    return {status: 'unavailable'};
  } finally {
    readerActive = false;
  }
}
