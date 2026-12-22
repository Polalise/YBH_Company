// Diagnostic metadata only: no raw errors, paths, configuration or event bodies are copied.
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
const storageIssueCodes = ['integrity-corrupt','integrity-unavailable','backup-blocked','backup-failed','backup-disk-full','backup-permission','backup-busy','backup-timeout','backup-prune-failed','backup-shrunk'];
const storageIntegrity = ['pending','ok','corrupt','unavailable','disabled'];
const storageBackup = ['pending','ok','failed','blocked','disabled'];
const storageIssueLimit = 32;
const storageKeys = ['integrity','backup','issues','generations','lastCheckAt','lastCheckDurationMs','lastBackupAttemptAt','lastBackupAt','lastBackupDurationMs'];
const issueCodes = ['discovery-failed','source-changed','source-unreadable','storage-retry','poll-failed'];
function clock(v) {
  if (typeof v !== 'string' || v.length > 24 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v) || !Number.isFinite(Date.parse(v))) return undefined;
  const at = new Date(v).toISOString();
  return at.slice(0,19) === v.slice(0,19) ? at : undefined;
}
// Any repeated ID is ambiguous, including a conflicting Work/unknown provider.
// Keep unrelated unique owners and the legacy matching absent-project contract.
function ownerIndex(sessions) {
  const owners=new Map(),seen=new Set(),duplicates=new Set();
  for(const session of sessions) {
    if(!object(session)||typeof session.id!=='string'||!session.id)continue;
    if(seen.has(session.id)){duplicates.add(session.id);owners.delete(session.id);continue;}
    seen.add(session.id);
    if(['codex','claude'].includes(session.provider))owners.set(session.id,session);
  }
  return {owners,ambiguous:duplicates.size>0};
}
// Only a bounded retained subset is inspected; neither event occurrence time nor now establishes freshness.
function lastLiveReceipt(snapshot,index) {
  if(count(snapshot.lastSeq)===null)return {status:'invalid-snapshot-sequence'};
  if(index.ambiguous)return {status:'ambiguous-owner'};
  const owners=index.owners;
  const receipts=[];let invalidSequence=false,invalidTime=false;
  for(const event of snapshot.events) {
    if(!object(event)||event.evidence?.historical!==false)continue;
    const owner=owners.get(event.sessionId);
    if(!owner||typeof owner.projectId!=='string'||!owner.projectId||event.projectId!==owner.projectId||event.evidence.source!==(owner.provider==='codex'?'rollout':'claude'))continue;
    const seq=count(event.seq),at=clock(event.observedAt);
    if(seq===null||seq===0||seq>snapshot.lastSeq)invalidSequence=true;
    if(!at)invalidTime=true;
    receipts.push({seq,at});
  }
  if(invalidSequence)return {status:'invalid-record-sequence'};
  if(invalidTime)return {status:'invalid-receipt-time'};
  receipts.sort((a,b)=>a.seq-b.seq);
  if(receipts.some((r,i)=>i>0&&r.seq===receipts[i-1].seq))return {status:'duplicate-record-sequence'};
  if(receipts.some((r,i)=>i>0&&r.at<receipts[i-1].at))return {status:'receipt-order-reversed'};
  return receipts.length?{status:'available',at:receipts.at(-1).at}:{status:'no-eligible-records'};
}
const withClock = (target, name, value) => { const at = clock(value); if(at) target[name] = at; };
function pollFreshness(input){
  const assessedAt=clock(input.assessedAt),completedAt=clock(input.lastPollCompletedAt),threshold=count(input.staleAfterMs);
  const report={state:'unknown',ageMs:null,staleAfterMs:threshold&&threshold<=3600000?threshold:null};
  if(assessedAt)report.assessedAt=assessedAt;
  if(!assessedAt||!completedAt||report.staleAfterMs===null)return report;
  const age=Date.parse(assessedAt)-Date.parse(completedAt);
  if(age<0){report.state='clock-ahead';return report;}
  if(!Number.isSafeInteger(age))return report;
  report.ageMs=age;report.state=age>=report.staleAfterMs?'stale':'fresh';return report;
}
function recentIssues(input){
  const allowed=[...issueCodes,'parse-errors','unsupported-records'];
  if(!Array.isArray(input))return [];
  return input.slice(0,20).flatMap(row=>{const at=clock(row?.observedAt);return object(row)&&allowed.includes(row.code)&&at?[{code:row.code,observedAt:at}]:[];});
}
// Rebuild storage from allowed codes, counts and UTC times. Any other key or a damaged container withholds all of it.
export function publicStorageState(input) {
  try {
    if (!object(input) || Reflect.ownKeys(input).some(key => !storageKeys.includes(key))) return undefined;
    const {integrity, backup, issues} = input;
    if (!storageIntegrity.includes(integrity) || !storageBackup.includes(backup) || !Array.isArray(issues) || issues.length > storageIssueLimit) return undefined;
    const result = { integrity, backup, issues: [...new Set(issues.filter(code => storageIssueCodes.includes(code)))], generations: count(input.generations) };
    for (const key of ['lastCheckAt', 'lastBackupAttemptAt', 'lastBackupAt']) withClock(result, key, input[key]);
    for (const key of ['lastCheckDurationMs', 'lastBackupDurationMs']) { const value = count(input[key]); if (value !== null) result[key] = value; }
    return result;
  } catch { return undefined; }
}
function storageHealth(value) {
  const input = publicStorageState(value);
  if (!input) return { state: 'unknown', issues: [], generations: null };
  const {integrity, backup, issues, ...measured} = input;
  const state = integrity === 'disabled' ? 'disabled' : integrity === 'corrupt' ? 'corrupt' : integrity === 'pending' ? 'starting' : issues.length || integrity === 'unavailable' ? 'attention' : 'ok';
  return { state, issues, ...measured };
}
const localProviders = ['codex','claude'];
const unclassifiedSessions = sessions => sessions.filter(s => object(s) && s.provider !== 'work' && !localProviders.includes(s.provider)).length;
export function observerHealth(snapshot, telemetry) {
  if (!object(snapshot) || !object(snapshot.observer) || !Array.isArray(snapshot.sessions) || !Array.isArray(snapshot.events)) throw new Error('Unsupported diagnostic snapshot');
  const observer = snapshot.observer;
  const input = object(telemetry) ? telemetry : object(observer.health?.local) ? observer.health.local : {};
  const locals = snapshot.sessions.filter(s => object(s) && localProviders.includes(s.provider));
  const index=ownerIndex(snapshot.sessions),owners=index.owners;
  // Counts, state and receipt clocks must describe the selected owner, not another
  // provider or a prior project mapping of the same session ID. Matching absent
  // project IDs retain the bounded-count behavior of legacy diagnostic inputs.
  const records = snapshot.events.filter(e => {
    if (!object(e)) return false;
    const owner = owners.get(e.sessionId);
    return owner !== undefined && e.projectId === owner.projectId && e.evidence?.source === (owner.provider === 'codex' ? 'rollout' : 'claude');
  });
  const restoredRecords=records.filter(e=>e.evidence.historical===true).length;
  const liveRecords=records.filter(e=>e.evidence.historical===false).length;
  const issues = [...new Set(Array.isArray(input.issues) ? input.issues.filter(c => issueCodes.includes(c)) : [])];
  if (observer.status === 'error' && !issues.length) issues.push('poll-failed');
  const parseErrors = count(observer.parseErrors), unsupported = count(observer.unsupported);
  if (parseErrors > 0) issues.push('parse-errors');
  if (unsupported > 0) issues.push('unsupported-records');
  const files = count(observer.files);
  let state = observer.status === 'starting' ? 'starting' : observer.status === 'error' ? 'error' : observer.status !== 'watching' ? 'unknown' : records.length ? restoredRecords===records.length ? 'restored-only' : 'records-present' : locals.length ? 'metadata-only' : unclassifiedSessions(snapshot.sessions) ? 'unknown' : 'no-data';
  if (['records-present','restored-only'].includes(state) && issues.length) state = 'degraded';
  const local = { state, issues, files, sessions: locals.length, records: records.length, restoredRecords, liveRecords, parseErrors, unsupported };
  const eventClocks=records.map(e=>clock(e.observedAt)).filter(Boolean).sort();
  if(eventClocks.length)local.lastEventObservedAt=eventClocks.at(-1);
  const receipt=lastLiveReceipt(snapshot,index);
  local.lastLiveReceiptStatus=receipt.status;
  withClock(local, 'lastLiveEventObservedAt', receipt.at);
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
  if(input.assessedAt!==undefined||input.staleAfterMs!==undefined||object(input.pollFreshness)){
    local.pollFreshness=pollFreshness({assessedAt:input.assessedAt??input.pollFreshness?.assessedAt,staleAfterMs:input.staleAfterMs??input.pollFreshness?.staleAfterMs,lastPollCompletedAt:input.lastPollCompletedAt});
    local.eventTiming={latency:'unmeasured',clockSkew:'unmeasured',reason:'event-clock-origin-unverified'};
  }
  if(Array.isArray(input.recentIssues))local.recentIssues=recentIssues(input.recentIssues);
  if(object(input.lastCompletedStageDurationsMs)){
    local.lastCompletedStageDurationsMs={};
    for(const key of ['discovery','records','hooks'])if(Object.hasOwn(input.lastCompletedStageDurationsMs,key)){
      local.lastCompletedStageDurationsMs[key]=clock(input.lastPollCompletedAt)?count(input.lastCompletedStageDurationsMs[key]):null;
    }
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
// For the doctor and the diagnostic panel only. The published v1 report does not carry this count.
export function diagnosticReport(snapshot, telemetry) {
  const report = observerHealth(snapshot, telemetry);
  return { ...report, local: { ...report.local, unclassifiedSessions: unclassifiedSessions(snapshot.sessions) } };
}
