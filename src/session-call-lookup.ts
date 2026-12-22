import type {Observation,Session} from '../shared/contracts.ts';
import {historyCallIdentity,isHistoryCallKind} from '../shared/history-call-identity.ts';
import {canonicalSessionTime} from './session-times.ts';
export const SESSION_CALL_DISPLAY_LIMIT=10;
/** true: restored record, false: received record, undefined: the record does not say. */
export type Restoration=boolean|undefined;
export interface SessionCallRow {key:string;kind:'tool.started'|'tool.completed';occurredAt?:string;historical:Restoration}
export interface SessionCallGroup {historical:Restoration;requests:number;results:number}
export type SessionCallLookup={kind:'metadata'|'unknown'|'idle'|'invalid-query'}|{kind:'searched';toolRecords:number;matched:number;omitted:number;groups:SessionCallGroup[];rows:SessionCallRow[];missingIds:number;invalidIds:number;permissions:number;partial:boolean};
const validId=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Exact ID over every received record of one session, in received order. Never pairs, sorts, fetches or infers execution. */
export function sessionCallLookup(session:Session,sessions:readonly Session[],events:readonly Observation[],query:unknown):SessionCallLookup{
 if(!session||!validId(session.id,1000)||!validId(session.projectId,200)||!Array.isArray(sessions)||sessions.length>10000||sessions.filter(s=>s?.id===session.id).length!==1)return {kind:'unknown'};
 if(session.provider==='work')return {kind:'metadata'};
 if(!['codex','claude'].includes(session.provider||'')||session.projectionRecovery!==undefined||!Array.isArray(events)||events.length>10000)return {kind:'unknown'};
 if(query==='')return {kind:'idle'};if(historyCallIdentity(query)===null)return {kind:'invalid-query'};
 const keys=new Set<string>(),groups=new Map<Restoration,SessionCallGroup>(),rows:SessionCallRow[]=[];let toolRecords=0,matched=0,missingIds=0,invalidIds=0,permissions=0;
 for(const event of events){
  if(event?.sessionId!==session.id||event.projectId!==session.projectId||!isHistoryCallKind(event.kind))continue;
  const source=event.kind==='permission.requested'?'hook':session.provider==='claude'?'claude':'rollout';
  if(!validId(event.key,1000)||keys.has(event.key)||event.evidence?.source!==source)return {kind:'unknown'};
  keys.add(event.key);
  if(event.kind==='permission.requested'){if(event.toolId===query)permissions++;continue;}
  toolRecords++;
  if(event.toolId===undefined){missingIds++;continue;}
  if(historyCallIdentity(event.toolId)===null){invalidIds++;continue;}
  if(event.toolId!==query)continue;
  const historical=typeof event.evidence.historical==='boolean'?event.evidence.historical:undefined,kind=event.kind as SessionCallRow['kind'];
  matched++;
  const group=groups.get(historical)??{historical,requests:0,results:0};
  groups.set(historical,kind==='tool.started'?{...group,requests:group.requests+1}:{...group,results:group.results+1});
  if(rows.length<SESSION_CALL_DISPLAY_LIMIT)rows.push({key:event.key,kind,occurredAt:canonicalSessionTime(event.occurredAt),historical});
 }
 return {kind:'searched',toolRecords,matched,omitted:matched-rows.length,groups:[...groups.values()],rows,missingIds,invalidIds,permissions,partial:session.historyLimited===true};
}
