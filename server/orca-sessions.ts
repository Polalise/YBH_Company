import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdir, mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {ORCA_SESSIONS_PAGE_SIZE, type OrcaSessionKindFilter, type OrcaSessionProviderFilter, type OrcaSessionPage, type OrcaSessionPageRequest} from '../shared/orca-sessions.ts';
import type {CatalogRow} from './orca-sessions-reader.ts';
import {isPhysicalCopyRoot, removeOrcaCopy} from './orca-session-copies.ts';

export function orcaDataRoot() {
  return process.env.ORCA_USER_DATA_PATH ||
    (process.platform === 'win32' && process.env.APPDATA ? join(process.env.APPDATA, 'orca') : undefined);
}

const snapshotLifetimeMs = 10 * 60 * 1000;
const maxSnapshots = 16;
const snapshots = new Map<string, {root: string; kind: OrcaSessionKindFilter; provider: OrcaSessionProviderFilter; expiresAt: number; rows: CatalogRow[]}>();

function catalogPage(rows: CatalogRow[], page: number, snapshot: string): OrcaSessionPage {
  const start = (page - 1) * ORCA_SESSIONS_PAGE_SIZE;
  const end = start + ORCA_SESSIONS_PAGE_SIZE;
  return {
    status: 'available',
    total: rows.length,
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

type ReaderOptions = {readerFile?: URL; timeoutMs?: number; copyRoot?: string; signal?: AbortSignal};
const readerTimeoutMs = 2500;
type ActiveRead = {root: string; controller: AbortController; result: Promise<CatalogRow[] | undefined>; clients: number};
let active: ActiveRead | undefined;

async function readCatalog(root: string, options: ReaderOptions, signal: AbortSignal) {
  const {readerFile, timeoutMs = readerTimeoutMs, copyRoot = join(tmpdir(), 'office-orca-reader-copies')} = options;
  await mkdir(dirname(copyRoot), {recursive: true});
  isPhysicalCopyRoot(dirname(copyRoot));
  await mkdir(copyRoot, {recursive: true, mode: 0o700});
  isPhysicalCopyRoot(copyRoot);
  const temporary = await mkdtemp(join(copyRoot, 'reader-'));
  try {
    signal.throwIfAborted();
    const reader = fork(readerFile ?? new URL('./orca-sessions-reader.ts', import.meta.url), [], {
      execArgv: [], stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true,
    });
    const closed = new Promise<void>(resolve => reader.once('close', () => resolve()));
    let timer: NodeJS.Timeout | undefined;
    let cancel: (() => void) | undefined;
    try {
      return await new Promise<CatalogRow[] | undefined>(resolve => {
        const fail = () => resolve(undefined);
        cancel = fail;
        signal.addEventListener('abort', fail, {once: true});
        timer = setTimeout(fail, timeoutMs);
        reader.once('message', ({rows}: {rows?: CatalogRow[]}) => resolve(rows));
        reader.on('error', fail);
        reader.once('close', fail);
        reader.send({root, temporary}, error => { if (error) fail(); });
      });
    } finally {
      if (cancel) signal.removeEventListener('abort', cancel);
      clearTimeout(timer);
      reader.kill('SIGKILL');
      await closed;
    }
  } finally {
    await removeOrcaCopy(temporary);
  }
}

async function sharedCatalog(root: string, options: ReaderOptions, signal?: AbortSignal): Promise<CatalogRow[] | undefined> {
  if (signal?.aborted || (active && (active.root !== root || active.clients >= 2))) return;
  if (!active) {
    const controller = new AbortController();
    const result = readCatalog(root, options, controller.signal).catch(() => undefined).finally(() => { active = undefined; });
    active = {root, controller, result, clients: 0};
  }
  const read = active;
  const retry = read.controller.signal.aborted;
  read.clients++;
  let cancel: (() => void) | undefined;
  let rows: CatalogRow[] | undefined;
  try {
    rows = signal ? await Promise.race([read.result, new Promise<undefined>(resolve => {
      cancel = () => resolve(undefined);
      signal.addEventListener('abort', cancel, {once: true});
    })]) : await read.result;
  } finally {
    if (cancel) signal?.removeEventListener('abort', cancel);
    if (--read.clients === 0) read.controller.abort();
  }
  // A reopen can arrive while the abandoned child is closing. Wait for cleanup
  // before acquiring the single physical reader slot.
  if (retry && !signal?.aborted) return sharedCatalog(root, options, signal);
  return rows;
}

export async function readOrcaSessions(
  root: string | undefined, {page, kind = 'all', provider = 'all', snapshot}: OrcaSessionPageRequest, options: ReaderOptions = {},
): Promise<OrcaSessionPage> {
  for (const [token, entry] of snapshots) {
    if (entry.expiresAt <= Date.now()) snapshots.delete(token);
  }
  if (snapshot) {
    const entry = snapshots.get(snapshot);
    if (!entry || entry.root !== root || entry.kind !== kind || entry.provider !== provider) return {status: 'expired'};
    return catalogPage(entry.rows, page, snapshot);
  }
  if (page !== 1) return {status: 'expired'};
  if (!root) return {status: 'unavailable'};
  const catalog = await sharedCatalog(root, options, options.signal);
  if (!catalog || options.signal?.aborted) return {status: 'unavailable'};
  const rows = kind === 'all' && provider === 'all' ? catalog : catalog.filter(row =>
    (kind === 'all' || row.kind === kind) && (provider === 'all' || row.provider === provider));
  // Keep only the ordered, allowlisted metadata after discarding the database copy.
  const token = randomUUID();
  if (snapshots.size >= maxSnapshots) {
    const oldest = snapshots.keys().next();
    if (!oldest.done) snapshots.delete(oldest.value);
  }
  snapshots.set(token, {root, kind, provider, expiresAt: Date.now() + snapshotLifetimeMs, rows});
  return catalogPage(rows, page, token);
}
