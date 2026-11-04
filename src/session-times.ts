import type {Session} from '../shared/contracts.ts';
export type ReceivedTime={kind:'time';iso:string}|{kind:'unknown';reason:'missing'|'invalid'|'provider'|'session'|'metadata'|'turn'|'recovery'};
export interface SessionTimesModel {kind:'local'|'catalog'|'unknown';start:ReceivedTime;event:ReceivedTime;received:ReceivedTime;partial:boolean;recovery:boolean;orderUnconfirmed:boolean}
const unknown=(reason:Extract<ReceivedTime,{kind:'unknown'}>['reason']):ReceivedTime=>({kind:'unknown',reason});
const id=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
/** Explicit timezone and real calendar fields only. Never parse a local date, coerce objects or normalize invalid days. */
export function canonicalSessionTime(value:unknown):string|undefined{
 if(typeof value!=='string'||value.length>35)return;
 const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);if(!m)return;
 const offset=m[8]==='Z'?0:(m[9]==='+'?1:-1)*(Number(m[10])*60+Number(m[11]));if(m[8]!=='Z'&&(Number(m[10])>23||Number(m[11])>59))return;
 const stamp=Date.parse(value);if(!Number.isFinite(stamp))return;const local=new Date(stamp+offset*60000),fields=[local.getUTCFullYear(),local.getUTCMonth()+1,local.getUTCDate(),local.getUTCHours(),local.getUTCMinutes(),local.getUTCSeconds()];if(fields.some((n,i)=>n!==Number(m[i+1]))||local.getUTCMilliseconds()!==Number((m[7]||'0').padEnd(3,'0')))return;
 const iso=new Date(stamp).toISOString();return /^\d{4}-/.test(iso)?iso:undefined;
}
const time=(value:unknown):ReceivedTime=>{const iso=canonicalSessionTime(value);return iso?{kind:'time',iso}:unknown(value===undefined?'missing':'invalid');};
/** Individual retained timestamp fields, never wall-clock age, elapsed work, turn completion or clock synchronization. */
export function sessionTimes(session:Session|undefined):SessionTimesModel{
 const unavailable=(reason:'session'|'provider'):SessionTimesModel=>({kind:'unknown',start:unknown(reason),event:unknown(reason),received:unknown(reason),partial:false,recovery:false,orderUnconfirmed:false});
 if(!session||!id(session.id,1000)||!id(session.projectId,200))return unavailable('session');
 if(!['codex','claude','work'].includes(session.provider||''))return unavailable('provider');
 const kind=session.provider==='work'?'catalog':'local',recovery=session.projectionRecovery!==undefined,event=time(session.lastEventAt),received=time(session.lastObservedAt),start=kind==='catalog'?unknown('metadata'):recovery?unknown('recovery'):!id(session.turnId,200)||!['active','returned','interrupted'].includes(session.phase)?unknown('turn'):time(session.turnStartedAt);
 const reversed=(a:ReceivedTime,b:ReceivedTime)=>a.kind==='time'&&b.kind==='time'&&a.iso>b.iso;
 return {kind,start,event,received,partial:session.historyLimited===true,recovery,orderUnconfirmed:reversed(start,event)||reversed(event,received)};
}
