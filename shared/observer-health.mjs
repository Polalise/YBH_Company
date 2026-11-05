// Diagnostic metadata only: no raw errors, paths, configuration or event bodies are copied.
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
const storageIssueCodes = ['integrity-corrupt','integrity-unavailable','backup-blocked','backup-failed','backup-disk-full','backup-permission','backup-busy','backup-timeout','backup-prune-failed','backup-shrunk'];
const issueCodes = ['discovery-failed','source-changed','source-unreadable','storage-retry','poll-failed'];
function clock(v) {
  if (typeof v !== 'string' || v.length > 24 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v) || !Number.isFinite(Date.parse(v))) return undefined;
  const at = new Date(v).toISOString();
  return at.slice(0,19) === v.slice(0,19) ? at : undefined;
}
// Only a bounded retained subset is inspected; neither event occurrence time nor now establishes freshness.
function lastLiveReceipt(snapshot) {
  if(count(snapshot.lastSeq)===null)return;
  const owners=new Map();
  for(const session of snapshot.sessions) {
    if(!object(session)||!['codex','claude'].includes(session.provider)||typeof session.id!=='string'||!session.id||typeof session.projectId!=='string'||!session.projectId)continue;
    if(owners.has(session.id))return;
    owners.set(session.id,session);
  }
  const receipts=[];
  for(const event of snapshot.events) {
    if(!object(event)||event.evidence?.historical!==false)continue;
    const owner=owners.get(event.sessionId);
    if(!owner||event.projectId!==owner.projectId||event.evidence.source!==(owner.provider==='codex'?'rollout':'claude'))continue;
    const seq=count(event.seq),at=clock(event.observedAt);
    if(seq===null||seq===0||seq>snapshot.lastSeq||!at)return;
    receipts.push({seq,at});
  }
  receipts.sort((a,b)=>a.seq-b.seq);
  for(let i=1;i<receipts.length;i++)if(receipts[i].seq===receipts[i-1].seq||receipts[i].at<receipts[i-1].at)return;
  return receipts.at(-1)?.at;
}
const withClock = (target, name, value) => { const at = clock(value); if(at) target[name] = at; };
function storageHealth(input) {
  if (!object(input)) return { state: 'unknown', issues: [], generations: null };
  const issues = [...new Set(Array.isArray(input.issues) ? input.issues.filter(c => storageIssueCodes.includes(c)) : [])];
  const state = input.integrity === 'disabled' ? 'disabled' : input.integrity === 'corrupt' ? 'corrupt' : input.integrity === 'pending' ? 'starting' : issues.length || input.integrity === 'unavailable' ? 'attention' : input.integrity === 'ok' ? 'ok' : 'unknown';
  const report = { state, issues, generations: count(input.generations) };
  withClock(report, 'lastCheckAt', input.lastCheckAt);
  withClock(report, 'lastBackupAttemptAt', input.lastBackupAttemptAt);
  withClock(report, 'lastBackupAt', input.lastBackupAt);
  for (const key of ['lastCheckDurationMs', 'lastBackupDurationMs']) { const value = count(input[key]); if (value !== null) report[key] = value; }
  return report;
}
export function observerHealth(snapshot, telemetry) {
  if (!object(snapshot) || !object(snapshot.observer) || !Array.isArray(snapshot.sessions) || !Array.isArray(snapshot.events)) throw new Error('Unsupported diagnostic snapshot');
  const observer = snapshot.observer;
  const input = object(telemetry) ? telemetry : object(observer.health?.local) ? observer.health.local : {};
  const locals = snapshot.sessions.filter(s => object(s) && s.provider !== 'work');
  const localIds = new Set(locals.map(s => s.id).filter(id => typeof id === 'string'));
  const records = snapshot.events.filter(e => object(e) && localIds.has(e.sessionId) && ['rollout','claude'].includes(e.evidence?.source));
  const restoredRecords=records.filter(e=>e.evidence.historical===true).length;
  const liveRecords=records.filter(e=>e.evidence.historical===false).length;
  const issues = [...new Set(Array.isArray(input.issues) ? input.issues.filter(c => issueCodes.includes(c)) : [])];
  if (observer.status === 'error' && !issues.length) issues.push('poll-failed');
  const parseErrors = count(observer.parseErrors), unsupported = count(observer.unsupported);
  if (parseErrors > 0) issues.push('parse-errors');
  if (unsupported > 0) issues.push('unsupported-records');
  const files = count(observer.files);
  let state = observer.status === 'starting' ? 'starting' : observer.status === 'error' ? 'error' : observer.status !== 'watching' ? 'unknown' : records.length ? restoredRecords===records.length ? 'restored-only' : 'records-present' : locals.length ? 'metadata-only' : 'no-data';
  if (['records-present','restored-only'].includes(state) && issues.length) state = 'degraded';
  const local = { state, issues, files, sessions: locals.length, records: records.length, restoredRecords, liveRecords, parseErrors, unsupported };
  const eventClocks=records.map(e=>clock(e.observedAt)).filter(Boolean).sort();
  if(eventClocks.length)local.lastEventObservedAt=eventClocks.at(-1);
  withClock(local, 'lastLiveEventObservedAt', lastLiveReceipt(snapshot));
  withClock(local, 'lastPollAttemptAt', input.lastPollAttemptAt);
  withClock(local, 'lastPollCompletedAt', input.lastPollCompletedAt ?? observer.lastPollAt);
  withClock(local, 'lastSuccessfulCheckAt', input.lastSuccessfulCheckAt);
  // Absent legacy measurements stay absent. A count requires a completed poll and a coherent cumulative total.
  for (const [key,total] of [['lastCompletedPollParseErrors',parseErrors],['lastCompletedPollUnsupported',unsupported]]) {
    if (input[key] === undefined) continue;
    const delta=count(input[key]);
    local[key]=clock(input.lastPollCompletedAt)&&delta!==null&&total!==null&&delta<=total?delta:null;
  }
  if(input.lastCompletedPollDurationMs!==undefined) {
    local.lastCompletedPollDurationMs=clock(input.lastPollCompletedAt)?count(input.lastCompletedPollDurationMs):null;
  }
  const hooks = observer.hooks;
  const hookState = !object(hooks) ? 'unknown' : hooks.status === 'disabled' ? 'disabled' : hooks.status === 'error' ? 'error' : hooks.status === 'watching' ? count(hooks.accepted) > 0 ? 'records-present' : 'no-data' : 'unknown';
  const hook = { state: hookState, issues: hookState === 'error' ? ['hook-inbox-failed'] : [], accepted: count(hooks?.accepted), rejected: count(hooks?.rejected), pending: count(hooks?.pending) };
  if (hook.rejected > 0) hook.issues.push('rejected-packets');
  withClock(hook, 'lastPollAttemptAt', hooks?.lastPollAt);
  const work = observer.work;
  const configured = Array.isArray(snapshot.projects) ? snapshot.projects.some(p => object(p) && p.enabled === true && Array.isArray(p.workProjectIds) && p.workProjectIds.length > 0) : undefined;
  const workState = configured === false ? 'not-configured' : !object(work) ? 'unknown' : work.stale === true ? 'stale' : work.status === 'watching' ? count(work.sessions) > 0 ? 'metadata-only' : 'no-data' : ['unavailable','error'].includes(work.status) ? work.status : 'unknown';
  const catalog = { state: workState, issues: workState === 'error' ? ['catalog-failed'] : workState === 'unavailable' ? ['catalog-unavailable'] : workState === 'stale' ? ['retained-stale-catalog'] : [], sessions: count(work?.sessions) };
  withClock(catalog, 'lastSuccessfulCheckAt', work?.lastSuccessAt);
  return { schema: 'ybh-observer-health/v1', scope: 'bounded-observation-metadata', local, hooks: hook, catalog, storage: storageHealth(observer.storage), limitations: ['not-process-liveness','not-task-completion','not-full-history','not-runtime-registration-verification'] };
}
