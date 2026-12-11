import {createHash, randomUUID} from 'node:crypto';
import {closeSync, fstatSync, lstatSync, mkdtempSync, openSync, readSync, realpathSync, rmSync, writeFileSync, type BigIntStats} from 'node:fs';
import {tmpdir} from 'node:os';
import {isAbsolute, join, relative, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';
import {ORCA_SESSIONS_PAGE_SIZE, type OrcaObservedSession, type OrcaSessionPage, type OrcaSessionPageRequest} from '../shared/orca-sessions.ts';
import {assertNativeLocalSyntax, sameNativeStat} from './native-local-file.ts';

export function orcaDataRoot() {
  return process.env.ORCA_USER_DATA_PATH ||
    (process.platform === 'win32' && process.env.APPDATA ? join(process.env.APPDATA, 'orca') : undefined);
}

const sessionDatabase = 'agent-session-domain.db';
const orchestrationDatabase = 'orchestration.db';
type SourceFile = {name: string; stat: BigIntStats};

function canonicalRoot(root: string) {
  assertNativeLocalSyntax(root);
  if (!isAbsolute(root) || (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(root))) {
    throw Error('Invalid Orca directory');
  }
  const selected = resolve(root);
  const physical = realpathSync.native(selected);
  if (relative(selected, physical) || !lstatSync(selected).isDirectory()) {
    throw Error('Aliased Orca directory');
  }
  return physical;
}

function selectedFiles(root: string): SourceFile[] {
  const files: SourceFile[] = [];
  for (const name of [sessionDatabase, orchestrationDatabase]) {
    const file = join(root, name);
    const stat = lstatSync(file, {bigint: true});
    const wal = lstatSync(file + '-wal', {bigint: true, throwIfNoEntry: false});
    const shared = lstatSync(file + '-shm', {throwIfNoEntry: false});
    if (!stat.isFile() || lstatSync(file + '-journal', {throwIfNoEntry: false}) ||
      ((wal || shared) && (!wal?.isFile() || !shared?.isFile()))) {
      throw Error('Unexpected Orca database files');
    }
    files.push({name, stat});
    if (wal) files.push({name: name + '-wal', stat: wal});
  }
  return files;
}

function fingerprint(root: string, source: SourceFile, destination?: string) {
  const file = join(root, source.name);
  const input = openSync(file, 'r');
  let output: number | undefined;
  try {
    if (!sameNativeStat(source.stat, fstatSync(input, {bigint: true})) ||
      relative(file, realpathSync.native(file))) throw Error('Orca source changed');
    if (destination) output = openSync(join(destination, source.name), 'wx', 0o600);
    const hash = createHash('sha256');
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    const size = Number(source.stat.size);
    let offset = 0;
    while (offset < size) {
      const bytes = readSync(input, buffer, 0, Math.min(buffer.length, size - offset), offset);
      if (!bytes) throw Error('Orca source truncated');
      const chunk = buffer.subarray(0, bytes);
      hash.update(chunk);
      if (output !== undefined) writeFileSync(output, chunk);
      offset += bytes;
    }
    if (!sameNativeStat(source.stat, fstatSync(input, {bigint: true}))) throw Error('Orca source changed');
    return hash.digest('hex');
  } finally {
    try { if (output !== undefined) closeSync(output); }
    finally { closeSync(input); }
  }
}

function copyDatabases(root: string, destination: string, files: SourceFile[]) {
  // Match two observations across both databases. The second pass also catches
  // writes that have yet to update the modification time on Windows.
  const copies = files.map(file => fingerprint(root, file, destination));
  for (const [index, file] of files.entries()) {
    if (copies[index] !== fingerprint(root, file)) throw Error('Orca source changed');
  }
  const after = selectedFiles(canonicalRoot(root));
  if (files.length !== after.length ||
    files.some((file, index) => file.name !== after[index].name || !sameNativeStat(file.stat, after[index].stat))) {
    throw Error('Orca source set changed');
  }
}

function readOnlyDatabase(root: string, name: string) {
  const url = pathToFileURL(join(root, name));
  url.searchParams.set('mode', 'ro');
  return url.href;
}

// Query only the known Orca schemas and copy only allowlisted scalar metadata.
// Orca dispatch membership and provider subagent relationships are separate.
const catalog = `
  WITH sessions AS (
    SELECT session_id, CASE WHEN json_valid(record_json) THEN record_json END AS record
    FROM main.agent_session_records
  ), classified AS (
    SELECT session_id,
      CASE
        WHEN EXISTS (
          SELECT 1 FROM orchestration.dispatch_contexts AS dispatch
          WHERE dispatch.assignee_orca_session_id = sessions.session_id
            AND CASE WHEN json_valid(dispatch.host_scope) THEN
              json_extract(dispatch.host_scope, '$.kind') = 'local'
              AND json_extract(dispatch.host_scope, '$.hostId') = 'local'
            END
        ) THEN 'worker'
        WHEN EXISTS (
          SELECT 1 FROM orchestration.bot_conversation_acts_for AS bot
          WHERE bot.session_id = sessions.session_id
        ) THEN 'bot'
      END AS kind,
      CASE json_extract(record, '$.provider')
        WHEN 'codex' THEN 'codex'
        WHEN 'claude' THEN 'claude'
        ELSE 'other'
      END AS provider,
      json_extract(record, '$.createdAt') AS created,
      json_extract(record, '$.updatedAt') AS updated
    FROM sessions
    WHERE json_type(record, '$.schemaVersion') = 'integer'
      AND json_extract(record, '$.schemaVersion') = 2
      AND json_type(record, '$.provider') = 'text'
      AND json_extract(record, '$.location.executionHostId') = 'local'
      AND json_type(record, '$.location.wslDistro') = 'null'
  )
  SELECT kind, provider, created, updated
  FROM classified
  WHERE kind IS NOT NULL
    AND typeof(created) = 'integer' AND created BETWEEN 1 AND 8640000000000000
    AND typeof(updated) = 'integer' AND updated BETWEEN created AND 8640000000000000
  ORDER BY updated DESC, session_id
`;

type CatalogRow = Pick<OrcaObservedSession, 'kind' | 'provider'> & {created: number; updated: number};

const snapshotLifetimeMs = 10 * 60 * 1000;
const maxSnapshots = 16;
const snapshots = new Map<string, {root: string; expiresAt: number; rows: CatalogRow[]}>();

function catalogPage(rows: CatalogRow[], page: number, snapshot?: string): OrcaSessionPage {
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
    ...(snapshot ? {snapshot} : {}),
  };
}

export function readOrcaSessions(root: string | undefined, {page, snapshot}: OrcaSessionPageRequest): OrcaSessionPage {
  for (const [token, entry] of snapshots) {
    if (entry.expiresAt <= Date.now()) snapshots.delete(token);
  }
  if (snapshot) {
    const entry = snapshots.get(snapshot);
    if (!entry || entry.root !== root) return {status: 'expired'};
    return catalogPage(entry.rows, page, snapshot);
  }
  if (page !== 1) return {status: 'expired'};
  if (!root) return {status: 'unavailable'};

  let database: DatabaseSync | undefined;
  let temporary: string | undefined;
  try {
    const source = canonicalRoot(root);
    const files = selectedFiles(source);
    temporary = mkdtempSync(join(tmpdir(), 'office-orca-read-'));
    copyDatabases(source, temporary, files);

    // SQLite can rebuild its WAL index and update read marks in this copy.
    // The source SHM is never opened by SQLite or copied.
    database = new DatabaseSync(readOnlyDatabase(temporary, sessionDatabase), {readOnly: true, timeout: 150});
    database.exec('PRAGMA query_only = ON');
    database.prepare('ATTACH DATABASE ? AS orchestration').run(readOnlyDatabase(temporary, orchestrationDatabase));
    const rows = database.prepare(catalog).all() as CatalogRow[];
    if (rows.length <= ORCA_SESSIONS_PAGE_SIZE) return catalogPage(rows, page);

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
    try { database?.close(); }
    finally { if (temporary) rmSync(temporary, {recursive: true, force: true}); }
  }
}
