import {createHash} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {Session} from '../shared/contracts.ts';
import type {ModelEfficiency, ToolEfficiency, UsageEfficiency} from '../shared/usage-efficiency.ts';
import {ledgerTime, type UsageLedgerQuery} from '../shared/usage-ledger.ts';
import {sessionContextFromRecord} from '../shared/session-context.mjs';
import {redactPublicText} from './progress.ts';

const MODEL_STORAGE_LIMIT = 100000;
const WINDOW_LIMIT = 10000;
const NAME_LIMIT = 100;
const preparedModelStores = new WeakSet<DatabaseSync>();
const name = (value: unknown): value is string => typeof value === 'string' &&
  /^[A-Za-z0-9_./:-]{1,100}$/.test(value) && redactPublicText(value) === value;
const identity = (value: unknown): value is string => typeof value === 'string' &&
  value.length > 0 && value.length <= 1000 && !/[\s\p{Cc}\p{Cf}]/u.test(value);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
type Provider = 'claude' | 'codex';
type ModelSignal = {model: string; id: string; at: string; provider: Provider};
type ModelRow = {id: string; project_id: string; session_id: string; provider: Provider; model: string; at: string; ambiguous: number};
type ToolRow = {seq: number; key: string; project: string; session: string; source: string; kind: string;
  tool: unknown; call: unknown; turn: unknown; outcome: unknown; at: string; observed: string; clock: unknown};

export function recordedModelSignal(record: unknown, session: Pick<Session, 'provider' | 'id' | 'parentSessionId'>): ModelSignal | undefined {
  if (!record || typeof record !== 'object') return;
  const row = record as {type?: unknown; timestamp?: unknown; sessionId?: unknown; payload?: Record<string, unknown>;
    message?: {id?: unknown; role?: unknown; model?: unknown}; isMeta?: unknown; isCompactSummary?: unknown; isVisibleInTranscriptOnly?: unknown};
  if (row.isMeta || row.isCompactSummary || row.isVisibleInTranscriptOnly) return;
  if (session.provider === 'codex' && row.type === 'turn_context') {
    const payload = row.payload;
    if (!payload || payload.isMeta || payload.isCompactSummary || payload.isVisibleInTranscriptOnly || !identity(payload.turn_id)) return;
    const context = sessionContextFromRecord(undefined, record)?.model;
    if (context && name(context.value)) return {provider: 'codex', id: payload.turn_id, model: context.value, at: context.occurredAt};
  }
  if (session.provider !== 'claude' || row.type !== 'assistant' || row.message?.role !== 'assistant') return;
  const owner = session.parentSessionId ?? session.id;
  if (typeof row.sessionId !== 'string' || `claude:${row.sessionId}` !== owner) return;
  const {id, model} = row.message;
  if (typeof id !== 'string' || !/^msg_[A-Za-z0-9_-]{1,180}$/.test(id) || !name(model)) return;
  if (typeof row.timestamp !== 'string') return;
  const at = row.timestamp.replace(/T(\d\d:\d\d:\d\d)Z$/, 'T$1.000Z');
  if (ledgerTime(at)) return {provider: 'claude', id, model, at};
}

function prepareModelStore(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS usage_model_records (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, session_id TEXT NOT NULL, provider TEXT NOT NULL,
    model TEXT NOT NULL, at TEXT NOT NULL, ambiguous INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS usage_model_records_period ON usage_model_records(at, id);
    CREATE INDEX IF NOT EXISTS usage_model_records_project ON usage_model_records(project_id, at, id);
    CREATE TABLE IF NOT EXISTS usage_model_state (id INTEGER PRIMARY KEY CHECK(id=1), admitted INTEGER NOT NULL, limited INTEGER NOT NULL);
    INSERT OR IGNORE INTO usage_model_state VALUES(1, 0, 0);`);
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='usage_model_legacy_projects'").get()) {
    db.exec(`CREATE TABLE usage_model_legacy_projects (
      session_id TEXT NOT NULL, project_id TEXT NOT NULL, PRIMARY KEY(session_id, project_id));
      INSERT INTO usage_model_legacy_projects
      SELECT DISTINCT session_id, project_id FROM usage_model_records WHERE provider='codex';`);
  }
}

function restoreLegacyCodexModel(db: DatabaseSync, id: string, turnId: string, sessionId: string): ModelRow | undefined {
  // The old digest includes the project and cannot be reversed. Probe the old
  // project scopes only when the native turn ID is observed again.
  const projects = db.prepare('SELECT project_id FROM usage_model_legacy_projects WHERE session_id=?').all(sessionId);
  if (!projects.length) return;
  const find = db.prepare('SELECT *, rowid AS stored_order FROM usage_model_records WHERE id=?');
  const matches = projects.flatMap(({project_id}) => {
    const legacy = find.get(digest(JSON.stringify(['codex', project_id, sessionId, turnId])));
    return legacy ? [legacy as ModelRow & {stored_order: number}] : [];
  }).sort((a,b) => a.stored_order - b.stored_order);
  const first = matches[0];
  if (!first) return;
  const duplicates = matches.slice(1);
  const ambiguous = first.ambiguous || duplicates.some(row => row.ambiguous || row.model !== first.model) ? 1 : 0;
  db.prepare('UPDATE usage_model_records SET id=?,ambiguous=? WHERE id=?').run(id,ambiguous,first.id);
  if (duplicates.length) {
    const remove = db.prepare('DELETE FROM usage_model_records WHERE id=?');
    for (const row of duplicates) remove.run(row.id);
    db.prepare('UPDATE usage_model_state SET admitted=admitted-? WHERE id=1').run(duplicates.length);
  }
  return {...first,id,ambiguous};
}

export function recordUsageModel(db: DatabaseSync, signal: ModelSignal, session: Pick<Session, 'id' | 'projectId'>) {
  // Claude's message ID is provider-wide. Codex turn IDs only identify local context.
  const id = digest(JSON.stringify(signal.provider === 'claude'
    ? [signal.provider, signal.id] : [signal.provider, session.id, signal.id]));
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!preparedModelStores.has(db)) prepareModelStore(db);
    let old = db.prepare('SELECT * FROM usage_model_records WHERE id=?').get(id) as ModelRow | undefined;
    if (!old && signal.provider === 'codex') old = restoreLegacyCodexModel(db,id,signal.id,session.id);
    if (old) {
      // Reassignment does not change the first recorded project of a model record.
      if (old.model !== signal.model || old.session_id !== session.id) {
        db.prepare('UPDATE usage_model_records SET ambiguous=1 WHERE id=? AND ambiguous=0').run(id);
      } else if (old.project_id === session.projectId && signal.at < old.at) {
        db.prepare('UPDATE usage_model_records SET at=? WHERE id=?').run(signal.at, id);
      }
    } else {
      const state = db.prepare('SELECT admitted, limited FROM usage_model_state WHERE id=1').get()!;
      if (Number(state.admitted) < MODEL_STORAGE_LIMIT) {
        db.prepare('INSERT INTO usage_model_records(id,project_id,session_id,provider,model,at) VALUES(?,?,?,?,?,?)')
          .run(id, session.projectId, session.id, signal.provider, signal.model, signal.at);
        db.prepare('UPDATE usage_model_state SET admitted=admitted+1 WHERE id=1').run();
      } else if (!state.limited) {
        db.prepare('UPDATE usage_model_state SET limited=1 WHERE id=1').run();
      }
    }
    db.exec('COMMIT');
    preparedModelStores.add(db);
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

function summarizeTools(rows: ToolRow[]) {
  let excluded = 0;
  const scopes = new Map<string, ToolRow[]>();
  for (const row of rows) {
    const start = row.kind === 'tool.started';
    // Legacy matching clocks have no provenance. A replay can supply the explicit source.
    const hasRecordedClock = row.source === 'claude' || row.clock === 'recorded' ||
      row.clock === null && row.at !== row.observed;
    if (!identity(row.call) || row.call === row.key || !ledgerTime(row.at) || !hasRecordedClock) {
      if (start) excluded++;
      continue;
    }
    const key = JSON.stringify([row.project, row.session, row.source, row.call]);
    const group = scopes.get(key);
    if (group) group.push(row);
    else scopes.set(key, [row]);
  }
  const tools = new Map<string, ToolEfficiency>();
  for (const group of scopes.values()) {
    const explicitTurns = group.every(row => identity(row.turn));
    const turns = new Map<unknown, {starts: ToolRow[]; ends: ToolRow[]}>();
    for (const row of group) {
      const key = explicitTurns ? row.turn : null;
      const turn = turns.get(key) ?? {starts: [], ends: []};
      (row.kind === 'tool.started' ? turn.starts : turn.ends).push(row);
      turns.set(key, turn);
    }
    for (const {starts, ends} of turns.values()) {
      const start = starts[0];
      if (!start) continue;
      if (starts.length !== 1 || !name(start.tool) || start.tool === 'unknown' || start.turn !== null && !identity(start.turn)) {
        excluded += starts.length;
        continue;
      }
      const end = ends.length === 1 ? ends[0] : undefined;
      const outcome = end && end.seq > start.seq && end.at >= start.at &&
        (end.tool === null || end.tool === start.tool) &&
        (start.source === 'claude' ? end.turn === start.turn : identity(start.turn) && start.turn === end.turn) &&
        (end.outcome === 'succeeded' || end.outcome === 'failed') ? end.outcome : 'unknown';
      const provider = start.source === 'claude' ? 'claude' : 'codex';
      const key = JSON.stringify([provider, start.tool]);
      const item = tools.get(key) ?? {provider, tool: start.tool, requests: 0, succeeded: 0, failed: 0, unknown: 0};
      item.requests++;
      item[outcome]++;
      tools.set(key, item);
    }
  }
  return {excluded, tools: [...tools.values()].sort((a, b) => b.requests - a.requests || a.tool.localeCompare(b.tool))};
}

function summarizeModels(rows: ModelRow[]) {
  const counts = new Map<string, ModelEfficiency>();
  const bySession = new Map<string, {provider: Provider; times: Map<string, Set<string | null>>}>();
  const changes = {codex: 0, claude: 0};
  let excluded = 0;
  for (const row of rows) {
    const scope = JSON.stringify([row.project_id, row.session_id, row.provider]);
    const session = bySession.get(scope) ?? {provider: row.provider, times: new Map<string, Set<string | null>>()};
    const labels = session.times.get(row.at) ?? new Set<string | null>();
    labels.add(row.ambiguous ? null : row.model);
    session.times.set(row.at, labels);
    bySession.set(scope, session);
    if (row.ambiguous) {
      excluded++;
      continue;
    }
    const key = JSON.stringify([row.provider, row.model]);
    const item = counts.get(key) ?? {provider: row.provider, model: row.model,
      evidence: row.provider === 'claude' ? 'assistant-response' : 'turn-context', count: 0};
    item.count++;
    counts.set(key, item);
  }
  // The SQL sorts by time. A conflicting timestamp breaks the observed sequence.
  for (const {provider, times} of bySession.values()) {
    let previous: string | null = null;
    for (const labels of times.values()) {
      const model = labels.size === 1 ? [...labels][0] : null;
      if (previous && model && previous !== model) changes[provider]++;
      previous = model;
    }
  }
  return {models: [...counts.values()].sort((a, b) => b.count - a.count || a.model.localeCompare(b.model)), changes, excluded};
}

export function readUsageEfficiency(db: DatabaseSync, query: UsageLedgerQuery, allowedProjects: readonly string[]): UsageEfficiency {
  const projects = query.projectId ? [query.projectId] : allowedProjects;
  const params = [query.from, query.until, ...projects, ...(query.sessionId ? [query.sessionId] : []), WINDOW_LIMIT + 1];
  const allowed = `IN (${projects.map(() => '?').join(',') || 'NULL'})`;
  const rows = db.prepare(`SELECT e.seq, e.event_key AS key, e.session_id AS session,
    json_extract(e.data,'$.projectId') AS project, json_extract(e.data,'$.evidence.source') AS source,
    json_extract(e.data,'$.kind') AS kind, json_extract(e.data,'$.tool') AS tool, json_extract(e.data,'$.toolId') AS call,
    json_extract(e.data,'$.turnId') AS turn, json_extract(e.data,'$.outcome') AS outcome,
    json_extract(e.data,'$.occurredAt') AS at, json_extract(e.data,'$.observedAt') AS observed,
    json_extract(e.data,'$.evidence.occurredAtSource') AS clock
    FROM events e JOIN sessions s ON s.id=e.session_id
    WHERE json_extract(e.data,'$.occurredAt')>=? AND json_extract(e.data,'$.occurredAt')<?
      AND json_extract(e.data,'$.projectId') ${allowed} ${query.sessionId ? 'AND e.session_id=?' : ''}
      AND json_extract(e.data,'$.kind') IN ('tool.started','tool.completed')
      AND ((json_extract(e.data,'$.evidence.source')='claude' AND json_extract(s.data,'$.provider')='claude')
        OR (json_extract(e.data,'$.evidence.source')='rollout' AND json_extract(s.data,'$.provider')='codex'))
      ORDER BY json_extract(e.data,'$.occurredAt') DESC, e.seq DESC LIMIT ?`).all(...params) as ToolRow[];
  const modelTable = db.prepare("SELECT 1 FROM sqlite_master WHERE name='usage_model_records'").get();
  const models = modelTable ? db.prepare(`SELECT m.* FROM usage_model_records m JOIN sessions s ON s.id=m.session_id
    WHERE m.at>=? AND m.at<? AND m.project_id ${allowed} ${query.sessionId ? 'AND m.session_id=?' : ''}
      AND m.provider=json_extract(s.data,'$.provider')
    ORDER BY m.at, m.id LIMIT ?`).all(...params) as ModelRow[] : [];
  const toolWindowLimited = rows.length > WINDOW_LIMIT, modelWindowLimited = models.length > WINDOW_LIMIT;
  const tools = summarizeTools(toolWindowLimited ? [] : rows);
  const model = summarizeModels(modelWindowLimited ? [] : models);
  return {
    tools: tools.tools.slice(0, NAME_LIMIT), models: model.models.slice(0, NAME_LIMIT),
    toolWindowLimited, modelWindowLimited,
    modelStorageLimited: !!(modelTable && db.prepare('SELECT limited FROM usage_model_state WHERE id=1').get()?.limited),
    toolNamesLimited: tools.tools.length > NAME_LIMIT, modelNamesLimited: model.models.length > NAME_LIMIT,
    excludedToolRequests: tools.excluded, excludedModelRecords: model.excluded, modelLabelChanges: model.changes,
  };
}
