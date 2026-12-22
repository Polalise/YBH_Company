import type {Observation, Session} from './contracts.ts';

export type ObservationSurface = 'local-log' | 'local-hook' | 'desktop-catalog';
export type ObservationSignal = 'session-list' | 'turn' | 'tool' | 'permission-request' | 'session-end';
export interface ObservationSupport {
  provider: 'codex' | 'claude' | 'work';
  surface: ObservationSurface;
  signal: ObservationSignal;
  status: 'supported' | 'unsupported' | 'unknown';
  reasonCode: 'implementation-supported' | 'not-supported-by-adapter' | 'unverified-path';
  scope: 'adapter-implementation';
  verifiedAt?: string;
  runtimeVersion?: string;
  versionEvidence?: {basis:'session-metadata';status:'recorded'|'unknown';versions:{version:string;lastObservedAt:string}[];limited:boolean;compatibility:'unverified'};
}
export interface SessionObservation {
  surface: ObservationSurface;
  signal: ObservationSignal;
  basis: 'explicit' | 'inferred' | 'metadata' | 'unknown';
  coverage: 'partial' | 'unknown';
  restoredOnly: boolean;
  lastOccurredAt?: string;
  lastObservedAt?: string;
  lastLiveObservedAt?: string;
}
const signals: ObservationSignal[] = ['session-list','turn','tool','permission-request','session-end'];
// This describes this adapter, not every provider version or a successful connection.
export function observationSupport(sessions:readonly Session[]=[]): ObservationSupport[] {
  const paths: [ObservationSupport['provider'], ObservationSurface, ObservationSignal[]][] = [
    ['codex','local-log',['session-list','turn','tool']],
    ['claude','local-log',['session-list','turn','tool']],
    ['work','desktop-catalog',['session-list']],
    ['codex','local-hook',['session-end']],
    ['claude','local-hook',['permission-request','session-end']],
  ];
  return paths.flatMap(([provider,surface,supported])=>signals.map(signal=>({
    provider,surface,signal,status:supported.includes(signal)?'supported' as const:'unsupported' as const,
    reasonCode:supported.includes(signal)?'implementation-supported' as const:'not-supported-by-adapter' as const,
    scope:'adapter-implementation' as const,
    versionEvidence:versionEvidence(sessions,provider,surface),
  })));
}
function versionEvidence(sessions:readonly Session[],provider:ObservationSupport['provider'],surface:ObservationSurface):NonNullable<ObservationSupport['versionEvidence']>{
  const versions=new Map<string,string>();
  if(surface==='local-log')for(const session of sessions){
    if(session.provider!==provider||typeof session.version!=='string'||!/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][A-Za-z0-9.-]{1,40})?$/.test(session.version))continue;
    const at=calendarTime(session.lastObservedAt);if(!at)continue;
    versions.set(session.version,latest(versions.get(session.version),at)!);
  }
  const rows=[...versions].map(([version,lastObservedAt])=>({version,lastObservedAt})).sort((a,b)=>b.lastObservedAt.localeCompare(a.lastObservedAt)||a.version.localeCompare(b.version));
  return {basis:'session-metadata',status:rows.length?'recorded':'unknown',versions:rows.slice(0,5),limited:rows.length>5,compatibility:'unverified'};
}
/** Explicit-timezone calendar input. Impossible dates are refused, never repaired; valid future instants are kept. */
export function calendarTime(value:unknown,maxFractionDigits=3):string|undefined{
 if(typeof value!=='string'||value.length>35)return;
 const parts=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);if(!parts||(parts[7]?.length??0)>maxFractionDigits)return;
 const offset=parts[8]==='Z'?0:(parts[9]==='+'?1:-1)*(Number(parts[10])*60+Number(parts[11]));
 if(parts[8]!=='Z'&&(Number(parts[10])>23||Number(parts[11])>59))return;
 const stamp=Date.parse(value);if(!Number.isFinite(stamp))return;
 const local=new Date(stamp+offset*60000),fields=[local.getUTCFullYear(),local.getUTCMonth()+1,local.getUTCDate(),local.getUTCHours(),local.getUTCMinutes(),local.getUTCSeconds()];
 if(fields.some((n,i)=>n!==Number(parts[i+1]))||local.getUTCMilliseconds()!==Number((parts[7]||'0').padEnd(3,'0').slice(0,3)))return;
 const iso=new Date(stamp).toISOString();return /^\d{4}-/.test(iso)?iso:undefined;
}
function signalFor(kind:unknown):ObservationSignal|undefined {
  switch(kind){
    case 'session.observed':return 'session-list';
    case 'turn.started':case 'turn.returned':case 'turn.interrupted':return 'turn';
    case 'tool.started':case 'tool.completed':return 'tool';
    case 'permission.requested':return 'permission-request';
    case 'session.ended':return 'session-end';
    default:return undefined;
  }
}
const latest=(a:string|undefined,b:string|undefined)=>!a?b:!b?a:a>b?a:b;
export function sessionObservation(session:Session, events:readonly Observation[]):SessionObservation[] {
  if(session.provider==='work'){
    const observed=calendarTime(session.lastObservedAt);if(!observed)return [];
    return [{
    surface:'desktop-catalog',signal:'session-list',basis:'metadata',coverage:'unknown',restoredOnly:false,
    lastObservedAt:observed,
  }];
  }
  const expected=session.provider==='codex'?'rollout':session.provider==='claude'?'claude':undefined;
  if(!expected)return [];
  const groups=new Map<string,SessionObservation>();
  for(const event of events){
    if(!event||event.sessionId!==session.id||event.projectId!==session.projectId)continue;
    // Keep late foreign-turn records in events/history, not the current session projection.
    if(session.turnId&&event.turnId&&session.turnId!==event.turnId)continue;
    const source=event.evidence?.source;
    if(source!==expected&&source!=='hook')continue;
    const signal=signalFor(event.kind);
    if(!signal)continue;
    if(source==='hook'&&!['permission-request','session-end'].includes(signal))continue;
    if(source!=='hook'&&['permission-request','session-end'].includes(signal))continue;
    if(source==='hook'&&session.provider==='codex'&&signal==='permission-request')continue;
    const occurred=calendarTime(event.occurredAt),observed=calendarTime(event.observedAt);
    if(!occurred||!observed)continue;
    const surface:ObservationSurface=source==='hook'?'local-hook':'local-log',key=surface+':'+signal;
    const historical=event.evidence.historical===true;
    const value:SessionObservation=groups.get(key)||{surface,signal,basis:signal==='session-list'?'metadata' as const:'explicit' as const,
      coverage:'partial' as const,restoredOnly:true};
    value.lastOccurredAt=latest(value.lastOccurredAt,occurred);
    value.lastObservedAt=latest(value.lastObservedAt,observed);
    if(event.evidence.historical===false)value.lastLiveObservedAt=latest(value.lastLiveObservedAt,observed);
    value.restoredOnly=value.restoredOnly&&historical;
    groups.set(key,value);
  }
  return [...groups.values()].sort((a,b)=>(a.surface+':'+a.signal).localeCompare(b.surface+':'+b.signal));
}
