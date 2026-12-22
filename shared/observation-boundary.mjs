import {publicSessionContext} from './session-context.mjs';
import {publicDeclaredSurface} from './declared-surface.mjs';
import {publicHookAdapterState} from './input-adapters.mjs';
import {observerHealth,publicStorageState} from './observer-health.mjs';
// Public boundary for U001 observation, U004 health and U015 context additions. Other snapshot fields retain their existing contracts.
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const signals = ['session-list','turn','tool','permission-request','session-end'];
const supported = {
  'codex:local-log': ['session-list','turn','tool'],
  'claude:local-log': ['session-list','turn','tool'],
  'work:desktop-catalog': ['session-list'],
  'codex:local-hook': ['session-end'],
  'claude:local-hook': ['permission-request','session-end'],
};
function clock(value) {
  if (typeof value !== 'string' || value.length > 35 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) || !Number.isFinite(Date.parse(value))) return undefined;
  const canonical = new Date(value).toISOString();
  return canonical.slice(0, 19) === value.slice(0, 19) ? canonical : undefined;
}
export function publicObserverHealth(snapshot) {
  if (!object(snapshot) || !object(snapshot.observer) || !Array.isArray(snapshot.sessions) || !Array.isArray(snapshot.events)) return undefined;
  const health = snapshot.observer.health;
  if (!object(health) || health.schema !== 'ybh-observer-health/v1' || health.scope !== 'bounded-observation-metadata' || !object(health.local) || !object(health.hooks) || !object(health.catalog)) return undefined;
  // Rebuild counters/states and live receipts from the bounded snapshot; never trust health-provided receipt clocks.
  return observerHealth(snapshot, {
    issues: Array.isArray(health.local.issues) ? health.local.issues.slice(0, 16) : [],
    lastPollAttemptAt: health.local.lastPollAttemptAt,
    lastPollCompletedAt: health.local.lastPollCompletedAt,
    lastSuccessfulCheckAt: health.local.lastSuccessfulCheckAt,
    lastCompletedPollParseErrors: health.local.lastCompletedPollParseErrors,
    lastCompletedPollUnsupported: health.local.lastCompletedPollUnsupported,
    lastCompletedPollDurationMs: health.local.lastCompletedPollDurationMs,
    assessedAt:health.local.pollFreshness?.assessedAt,
    staleAfterMs:health.local.pollFreshness?.staleAfterMs,
    recentIssues:health.local.recentIssues,
    lastCompletedStageDurationsMs:health.local.lastCompletedStageDurationsMs,
  });
}
export function publicSupport(value) {
  if (!Array.isArray(value)) return [];
  const rows = [], seen = new Set();
  for (const row of value.slice(0, 100)) {
    if (!object(row) || typeof row.provider !== 'string' || typeof row.surface !== 'string' || typeof row.signal !== 'string') continue;
    const allowed = supported[`${row.provider}:${row.surface}`];
    if (!allowed || !signals.includes(row.signal) || row.scope !== 'adapter-implementation') continue;
    const expected = allowed.includes(row.signal) ? 'supported' : 'unsupported';
    const reason = expected === 'supported' ? 'implementation-supported' : 'not-supported-by-adapter';
    if (row.status !== expected && row.status !== 'unknown') continue;
    if (row.reasonCode !== (row.status === 'unknown' ? 'unverified-path' : reason)) continue;
    const key = `${row.provider}:${row.surface}:${row.signal}`;
    if (seen.has(key)) continue; seen.add(key);
    const clean={ provider: row.provider, surface: row.surface, signal: row.signal, status: row.status, reasonCode: row.reasonCode, scope: 'adapter-implementation' };
    // Producer metadata is not a runtime capability verification. Hooks and Work
    // have no trustworthy version contract and must remain unknown.
    const versions=new Map();let limited=false;const evidence=row.versionEvidence;
    if(object(evidence)&&evidence.basis==='session-metadata'&&evidence.compatibility==='unverified'&&Array.isArray(evidence.versions)&&row.surface==='local-log'){
      for(const entry of evidence.versions.slice(0,5)){
        const at=clock(entry?.lastObservedAt),version=entry?.version;
        if(typeof version!=='string'||!/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][A-Za-z0-9.-]{1,40})?$/.test(version)||!at)continue;
        if(!versions.has(version)||versions.get(version)<at)versions.set(version,at);
      }
      limited=evidence.limited===true||evidence.versions.length>5;
    }
    if(Object.hasOwn(row,'versionEvidence'))clean.versionEvidence={basis:'session-metadata',status:versions.size?'recorded':'unknown',versions:[...versions].map(([version,lastObservedAt])=>({version,lastObservedAt})).sort((a,b)=>b.lastObservedAt.localeCompare(a.lastObservedAt)||a.version.localeCompare(b.version)),limited,compatibility:'unverified'};
    rows.push(clean);
    if (rows.length === 25) break;
  }
  return rows;
}
export function publicSessionObservation(value, provider) {
  if (!Array.isArray(value)) return [];
  const rows = [], seen = new Set();
  for (const row of value.slice(0, 100)) {
    if (!object(row) || typeof provider !== 'string' || typeof row.surface !== 'string' || typeof row.signal !== 'string' || !supported[`${provider}:${row.surface}`]?.includes(row.signal)) continue;
    if (!['explicit','inferred','metadata','unknown'].includes(row.basis) || !['partial','unknown'].includes(row.coverage) || typeof row.restoredOnly !== 'boolean') continue;
    const key = `${row.surface}:${row.signal}`;
    if (seen.has(key)) continue; seen.add(key);
    const clean = { surface: row.surface, signal: row.signal, basis: row.basis, coverage: row.coverage, restoredOnly: row.restoredOnly };
    for (const field of ['lastOccurredAt','lastObservedAt','lastLiveObservedAt']) {
      const at = clock(row[field]); if (at !== undefined) clean[field] = at;
    }
    // Invalid historical/catalog combinations cannot manufacture a live observation.
    if (clean.restoredOnly || provider === 'work' || !clean.lastObservedAt || clean.lastLiveObservedAt > clean.lastObservedAt) delete clean.lastLiveObservedAt;
    if (provider === 'work') { clean.basis = 'metadata'; clean.coverage = 'unknown'; clean.restoredOnly = false; delete clean.lastOccurredAt; }
    rows.push(clean);
    if (rows.length === 5) break;
  }
  return rows;
}
// Registry rows can carry local extension fields. They are not public DTOs.
// Preserve valid declared metadata and omissions; never spread nested settings.
function publicProject(project) {
  const result={};
  for(const key of ['id','name','root','color','commonGitDir'])if(Object.hasOwn(project,key)&&typeof project[key]==='string')result[key]=project[key];
  for(const key of ['floor','sessionCount'])if(Object.hasOwn(project,key)&&typeof project[key]==='number'&&Number.isFinite(project[key]))result[key]=project[key];
  for(const key of ['enabled','exists'])if(Object.hasOwn(project,key)&&typeof project[key]==='boolean')result[key]=project[key];
  if(Object.hasOwn(project,'workProjectIds')&&Array.isArray(project.workProjectIds)&&project.workProjectIds.every(id=>typeof id==='string'))result.workProjectIds=[...project.workProjectIds];
  return result;
}
export function publicObservation(event) {if(!object(event))return event;const {fileWork,sourceStreamId,...rest}=event;return rest;}
export function publicHookInput(hooks){if(!object(hooks))return hooks;const {inputAdapter,...rest}=hooks,clean=publicHookAdapterState(inputAdapter);return {...rest,...(clean?{inputAdapter:clean}:{})};}
export function snapshotObservationBoundary(snapshot) {
  if (!object(snapshot) || !Array.isArray(snapshot.sessions) || !Number.isSafeInteger(snapshot.lastSeq) || snapshot.lastSeq < 0 || snapshot.sessions.some(session => !object(session)) || (Object.hasOwn(snapshot, 'observer') && !object(snapshot.observer))) throw new Error('Unsupported snapshot');
  if(Object.hasOwn(snapshot,'projects')&&(!Array.isArray(snapshot.projects)||snapshot.projects.some(project=>!object(project))))throw new Error('Unsupported project metadata');
  return {
    ...snapshot,
    ...(Array.isArray(snapshot.projects)?{projects:snapshot.projects.map(publicProject)}:{}),
    ...(Object.hasOwn(snapshot,'historyVersion')?{historyVersion:typeof snapshot.historyVersion==='string'&&/^[a-f0-9]{64}$/.test(snapshot.historyVersion)?snapshot.historyVersion:undefined}:{}),
    ...(Array.isArray(snapshot.events)?{events:snapshot.events.map(publicObservation)}:{}),
    ...(object(snapshot.observer) ? { observer: { ...snapshot.observer, ...(Object.hasOwn(snapshot.observer,'hooks')?{hooks:publicHookInput(snapshot.observer.hooks)}:{}), ...(Object.hasOwn(snapshot.observer, 'support') ? { support: publicSupport(snapshot.observer.support) } : {}), ...(Object.hasOwn(snapshot.observer, 'health') ? { health: publicObserverHealth(snapshot) } : {}), ...(Object.hasOwn(snapshot.observer, 'storage') ? { storage: publicStorageState(snapshot.observer.storage) } : {}) } } : {}),
    ...(Array.isArray(snapshot.sessions) ? { sessions: snapshot.sessions.map(session => {const {context,declaredExecutionSurface,...rest}=session;const declaration=publicDeclaredSurface(declaredExecutionSurface,session.provider);return {...rest,...(declaration?{declaredExecutionSurface:declaration}:{}),...(Object.hasOwn(session,'context')?{context:publicSessionContext(context,session.provider)}:{}),...(Object.hasOwn(session,'observation')?{observation:publicSessionObservation(session.observation,session.provider)}:{})};}) } : {}),
  };
}
