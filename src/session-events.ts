import {activityLabels,stageLabels,type Observation,type Session,type Snapshot,type WorkDetail} from '../shared/contracts.ts';
import {isHistoryKindSource} from '../shared/history.ts';
import {canonicalObservationTime} from './attention-time.ts';

/** Ownership is literal retained scope, not provider authentication or current execution. */
export function eventOwnedBy(session:Session|undefined,event:Observation):boolean{
 if(!session||!event||event.sessionId!==session.id||event.projectId!==session.projectId||!['claude','codex'].includes(session.provider||''))return false;
 if(event.kind==='permission.requested'&&session.provider!=='claude')return false;
 return event.evidence?.source===((event.kind==='permission.requested'||event.kind==='session.ended')?'hook':session.provider==='claude'?'claude':'rollout');
}
/** Index the full scope before filtering. A second owner makes the ID ambiguous permanently within this batch. */
export function uniqueOwnerIndex<T extends {id:string}>(rows:readonly T[]){
 const owners=new Map<string,T|undefined>();
 for(const row of rows)if(row)owners.set(row.id,owners.has(row.id)?undefined:row);
 return owners;
}
export function ownedSessionEvents<E extends Observation>(sessions:readonly Session[],events:readonly E[]):E[]{
 const owners=uniqueOwnerIndex(sessions);
 return events.filter(event=>eventOwnedBy(owners.get(event?.sessionId),event));
}

const identifier=(value:unknown,max=1000):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
export {identifier as isEventIdentifier};
// Public names can contain emoji joiners or end on a space at the server's truncation boundary.
const displayText=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max&&
 /[^\s\p{Cf}]/u.test(value)&&!/[\p{Cc}\p{Bidi_Control}]/u.test(value);
const toolEvent=(event:Observation)=>event.kind==='tool.started'||event.kind==='tool.completed';

export function activityTimeLabel(event:Observation){
 const {source,historical,occurredAtSource}=event.evidence;
 const receipt=historical?'기록 복원':'새 기록 수신';
 if(source!=='rollout'||!toolEvent(event))return receipt;
 const timeSource=occurredAtSource==='observed'?'수신 시각 대체':occurredAtSource==='recorded'?'기록 시각':'시각 출처 미제공';
 return `${receipt} · ${timeSource}`;
}

export const ACTIVITY_LIMIT=35;
export const activityKindLabels={all:'전체',request:'요청',result:'결과',permission:'권한',turn:'턴',session:'세션',usage:'사용량·한도'};
export type ActivityKind=keyof typeof activityKindLabels;
function activityKind(event:Observation):ActivityKind|undefined{
 switch(event.kind){
  case 'tool.started':return 'request';
  case 'tool.completed':return 'result';
  case 'permission.requested':return 'permission';
  case 'turn.started':case 'turn.returned':case 'turn.interrupted':return 'turn';
  case 'session.observed':case 'session.ended':return 'session';
  case 'usage.observed':case 'quota.exceeded':return 'usage';
 }
}

// Validated timestamps have at most nine fractional digits. Date.parse handles
// the UTC offset but loses precision within the same millisecond.
const nanoseconds=(time:string)=>Number((/\.(\d+)/.exec(time)?.[1]??'').padEnd(9,'0'));
const compareOccurrence=(a:Observation,b:Observation)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt)||
 nanoseconds(a.occurredAt)-nanoseconds(b.occurredAt);

function webUrl(value:unknown){
 // The public target has already lost credentials, query and fragment. Reject
 // malformed authorities before URL can repair them or discard empty delimiters.
 if(!identifier(value,32768)||!/^https?:\/\/[^\s\\@/?#]+(?:\/[^\s\\?#]*)?$/i.test(value))return false;
 try{const url=new URL(value);return !!url.hostname&&!url.username&&!url.password;}catch{return false;}
}

function validDetail(detail:WorkDetail){
 if(!detail||typeof detail!=='object'||Array.isArray(detail)||!displayText(detail.label,200)||
    !Array.isArray(detail.targets)||detail.targets.length>3||
    detail.stage!==undefined&&(typeof detail.stage!=='string'||!Object.hasOwn(stageLabels,detail.stage))||
    detail.limited!==undefined&&typeof detail.limited!=='boolean')return false;
 for(const target of detail.targets){
  if(!target||typeof target!=='object'||Array.isArray(target)||!displayText(target.name,200))return false;
  if(target.kind==='file'){
   if(target.url!==undefined)return false;
  }else if(target.kind!=='web'||!webUrl(target.url))return false;
 }
 return true;
}

function validDisplayEvent(event:Observation):boolean{
 const {evidence}=event;
 // Only sequenced rollout events can supply usage rows. Never synthesize them from session samples.
 const supported=isHistoryKindSource(event.kind,evidence.source)||evidence.source==='rollout'&&activityKind(event)==='usage';
 return supported&&identifier(event.key)&&identifier(event.sessionId)&&identifier(event.projectId)&&
  displayText(event.summary,2000)&&typeof event.activity==='string'&&Object.hasOwn(activityLabels,event.activity)&&
  (event.outcome===undefined||['succeeded','failed','unknown'].includes(event.outcome))&&
  (event.tool===undefined||identifier(event.tool))&&(event.toolId===undefined||identifier(event.toolId))&&(event.turnId===undefined||identifier(event.turnId))&&
  !Array.isArray(evidence)&&displayText(evidence.file,2000)&&Number.isSafeInteger(evidence.lineOffset)&&evidence.lineOffset>=0&&
  typeof evidence.historical==='boolean'&&(evidence.occurredAtSource===undefined||['recorded','observed'].includes(evidence.occurredAtSource))&&
  !!canonicalObservationTime(event.occurredAt)&&!!canonicalObservationTime(event.observedAt)&&
  (event.detail===undefined||toolEvent(event)&&validDetail(event.detail));
}

function duplicates<T,K>(rows:readonly T[],identity:(row:T)=>K){
 const seen=new Set<K>(),repeated=new Set<K>();
 for(const row of rows){const id=identity(row);if(seen.has(id))repeated.add(id);seen.add(id);}
 return repeated;
}

export function sessionEventBatch<E extends Observation & {seq?:number}>(sessions:readonly Session[],events:readonly E[]){
 const owned=ownedSessionEvents(sessions,events);
 // Count both sides in the received window, before shape, search or display limits.
 const keys=duplicates(owned,e=>e.key),seqs=duplicates(owned,e=>e.seq);
 const isDuplicate=(event:E)=>keys.has(event.key)||event.seq!==undefined&&seqs.has(event.seq);
 return {owned,isDuplicate};
}

function selectDisplayEvents<E extends Observation & {seq?:number}>(sessions:readonly Session[],events:readonly E[],requireSequence:boolean){
 const {owned,isDuplicate}=sessionEventBatch(sessions,events);
 const latest=new Map<string,E>(),uncertain=new Set<string>(),timeline:E[]=[];
 for(const event of owned){
  const {sessionId,seq}=event,candidate=toolEvent(event)&&event.detail!==undefined;
  const validSequence=seq===undefined ? !requireSequence : Number.isSafeInteger(seq)&&seq>0;
  if(!validSequence||isDuplicate(event)||!validDisplayEvent(event)){
   // Missing detail is normal for many tool results. A broken candidate,
   // however, cannot be silently replaced by an older target.
   if(candidate)uncertain.add(sessionId);
   continue;
  }
  timeline.push(event);
  const old=latest.get(sessionId);
  if(candidate&&(!old||compareOccurrence(event,old)>=0))latest.set(sessionId,event);
 }
 for(const id of uncertain)latest.delete(id);
 return {latest,timeline};
}

export function latestOwnedWork(sessions:readonly Session[],events:readonly Observation[]){
 return selectDisplayEvents(sessions,events,false).latest;
}

function activityWindow(scoped:Snapshot['events'],kind:ActivityKind){
 const matches=kind==='all'?scoped:scoped.filter(e=>activityKind(e)===kind);
 const rows=matches.slice(0,ACTIVITY_LIMIT);
 return {rows,matched:matches.length,omitted:matches.length-rows.length};
}

export function sessionEventDisplay(sessions:readonly Session[],events:readonly Snapshot['events'][number][]){
 const {latest,timeline}=selectDisplayEvents(sessions,events,true);
 const labels=new Map<string,string[]>();
 for(const {sessionId,detail} of timeline)if(detail){
  const list=labels.get(sessionId)??[];
  list.push(detail.label);
  labels.set(sessionId,list);
 }
 // Sort the validated copy once per snapshot. Scope and kind are applied before the display cap.
 timeline.sort((a,b)=>compareOccurrence(b,a)||b.seq-a.seq);
 return {
  latest,labels,
  desktopTimeline:(floor:string,actor?:Session,kind:ActivityKind='all')=>
   activityWindow(timeline.filter(e=>(floor==='all'||e.projectId===floor)&&(!actor||eventOwnedBy(actor,e))),kind),
  mobileTimeline:(visible:readonly Session[],kind:ActivityKind='all')=>{
   const ids=new Set(visible.map(s=>s.id));
   const scoped=timeline.filter(e=>ids.has(e.sessionId));
   return {...activityWindow(scoped,kind),recent:scoped.filter(e=>activityKind(e)!=='usage').slice(0,5)};
  },
 };
}
