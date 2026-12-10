import {lstatSync} from 'node:fs';
import {isAbsolute, join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';
import {ORCA_SESSIONS_PAGE_SIZE, type OrcaObservedSession, type OrcaSessionPage} from '../shared/orca-sessions.ts';

export function orcaDataRoot() {
  return process.env.ORCA_USER_DATA_PATH ||
    (process.platform === 'win32' && process.env.APPDATA ? join(process.env.APPDATA, 'orca') : undefined);
}

function readOnlyDatabase(root: string, name: string) {
  const file = join(root, name);
  if (!lstatSync(file, {throwIfNoEntry: false})?.isFile()) return;
  const wal = lstatSync(file + '-wal', {throwIfNoEntry: false});
  const shared = lstatSync(file + '-shm', {throwIfNoEntry: false});
  if (wal || shared) {
    if (!wal?.isFile() || !shared?.isFile()) return;
  } else if (lstatSync(file + '-journal', {throwIfNoEntry: false})) return;
  const url = pathToFileURL(file);
  url.searchParams.set('mode', 'ro');
  // Opening a closed WAL database in normal read-only mode can create sidecars.
  // An open database needs normal locking to include its current WAL records.
  if (!wal) url.searchParams.set('immutable', '1');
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
  LIMIT ? OFFSET ?
`;

type CatalogRow = Pick<OrcaObservedSession, 'kind' | 'provider'> & {created: number; updated: number};

export function readOrcaSessions(root: string | undefined, page: number): OrcaSessionPage {
  let database: DatabaseSync | undefined;
  try {
    if (!root || !isAbsolute(root) || !lstatSync(root, {throwIfNoEntry: false})?.isDirectory()) {
      return {status: 'unavailable'};
    }
    const sessions = readOnlyDatabase(root, 'agent-session-domain.db');
    const orchestration = readOnlyDatabase(root, 'orchestration.db');
    if (!sessions || !orchestration) return {status: 'unavailable'};

    database = new DatabaseSync(sessions, {readOnly: true, timeout: 150});
    database.exec('PRAGMA query_only = ON');
    database.prepare('ATTACH DATABASE ? AS orchestration').run(orchestration);
    const rows = database.prepare(catalog).all(ORCA_SESSIONS_PAGE_SIZE + 1, (page - 1) * ORCA_SESSIONS_PAGE_SIZE) as CatalogRow[];
    return {
      status: 'available',
      hasNext: rows.length > ORCA_SESSIONS_PAGE_SIZE,
      sessions: rows.slice(0, ORCA_SESSIONS_PAGE_SIZE).map(row => ({
        kind: row.kind,
        provider: row.provider,
        createdAt: new Date(row.created).toISOString(),
        updatedAt: new Date(row.updated).toISOString(),
      })),
    };
  } catch {
    return {status: 'unavailable'};
  } finally {
    database?.close();
  }
}
