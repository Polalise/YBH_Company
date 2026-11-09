import type {Observation,Session} from '../shared/contracts.ts';
import {historyCallIdentity,isHistoryCallKind} from '../shared/history-call-identity.ts';
import {canonicalSessionTime} from './session-times.ts';
export const SESSION_CALL_DISPLAY_LIMIT=10;
export type CallIdentity={kind:'value';value:string}|{kind:'missing'|'invalid'};
export interface SessionCallRow {key:string;kind:'tool.started'|'tool.completed'|'permission.requested';identity:CallIdentity;occurredAt?:string;historical:boolean|undefined}
export type SessionCallEvidenceModel={kind:'unknown'|'metadata';rows:[]}|{kind:'received';rows:SessionCallRow[];total:number;omitted:number;partial:boolean};
const validId=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Received snapshot order only; no pairing, elapsed time, latest call or execution inference. */
function receivedSessionCalls(sessionId:string,sessions:readonly Session[],events:readonly Observation[]):SessionCallEvidenceModel{
 const unknown:SessionCallEvidenceModel={kind:'unknown',rows:[]};
 if(!validId(sessionId,1000)||!Array.isArray(sessions)||!Array.isArray(events)||sessions.length>10000||events.length>10000)return unknown;
 const matches=sessions.filter(s=>s?.id===sessionId),session=matches.length===1?matches[0]:undefined;
 if(!session||!validId(session.projectId,200))return unknown;
 if(session.provider==='work')return {kind:'metadata',rows:[]};
 if(!['codex','claude'].includes(session.provider||''))return unknown;
 const rows:SessionCallRow[]=[],keys=new Set<string>();
 for(const event of events){
  if(event?.sessionId!==sessionId||event.projectId!==session.projectId||!isHistoryCallKind(event.kind))continue;
  const expected=event.kind==='permission.requested'?'hook':session.provider==='claude'?'claude':'rollout';
  if(event.kind==='permission.requested'&&session.provider!=='claude'||event.evidence?.source!==expected||!validId(event.key,2000)||keys.has(event.key))return unknown;
  keys.add(event.key);
  const id=historyCallIdentity(event.toolId);
  rows.push({key:event.key,kind:event.kind as SessionCallRow['kind'],identity:id?{kind:'value',value:id}:{kind:event.toolId===undefined?'missing':'invalid'},occurredAt:canonicalSessionTime(event.occurredAt),historical:typeof event.evidence.historical==='boolean'?event.evidence.historical:undefined});
 }
 return {kind:'received',rows,total:rows.length,omitted:0,partial:session.historyLimited===true};
}

export interface SessionCallGroup {id:string;requests:number;results:number;historical:boolean|undefined}
export type SessionCallGroups={kind:'unknown'|'metadata'}|{kind:'received';rows:SessionCallGroup[];total:number;matched:number|null;queryValid:boolean;queryActive:boolean;omitted:number|null;missingIds:number;invalidIds:number;permissionRecords:number;partial:boolean};
function displayedCalls(model:SessionCallEvidenceModel):SessionCallEvidenceModel{
 return model.kind==='received'?{...model,rows:model.rows.slice(0,SESSION_CALL_DISPLAY_LIMIT),omitted:Math.max(0,model.total-SESSION_CALL_DISPLAY_LIMIT)}:model;
}
function groupReceivedCalls(model:SessionCallEvidenceModel,query:unknown=''):SessionCallGroups{
 if(model.kind!=='received')return {kind:model.kind};
 const groups=new Map<string,SessionCallGroup>();let missingIds=0,invalidIds=0,permissionRecords=0;
 for(const row of model.rows){
  if(row.kind==='permission.requested'){permissionRecords++;continue;}
  if(row.identity.kind!=='value'){if(row.identity.kind==='missing')missingIds++;else invalidIds++;continue;}
  // Distinct restoration classifications never become one request/result pair.
  const key=JSON.stringify([row.identity.value,row.historical??null]);let group=groups.get(key);
  if(!group){group={id:row.identity.value,requests:0,results:0,historical:row.historical};groups.set(key,group);}
  if(row.kind==='tool.started')group.requests++;else group.results++;
 }
 const queryValid=typeof query==='string'&&(query===''||historyCallIdentity(query)!==null),queryActive=query!=='';
 const matching=queryValid?[...groups.values()].filter(row=>!queryActive||row.id===query):[];
 return {kind:'received',rows:matching.slice(0,SESSION_CALL_DISPLAY_LIMIT),total:groups.size,matched:queryValid?matching.length:null,queryValid,queryActive,omitted:queryValid?Math.max(0,matching.length-SESSION_CALL_DISPLAY_LIMIT):null,missingIds,invalidIds,permissionRecords,partial:model.partial};
}
export type SessionCallLookupModel={kind:'inactive'|'invalid'|'unknown'|'metadata';rows:[]}|{kind:'received';rows:SessionCallRow[];total:number;omitted:number;partial:boolean};
function lookupReceivedCalls(model:SessionCallEvidenceModel,query:unknown):SessionCallLookupModel{
 if(model.kind!=='received')return {kind:model.kind,rows:[]};
 if(query==='')return {kind:'inactive',rows:[]};
 if(historyCallIdentity(query)===null)return {kind:'invalid',rows:[]};
 const rows=model.rows.filter(row=>row.kind!=='permission.requested'&&row.identity.kind==='value'&&row.identity.value===query);
 return {kind:'received',rows:rows.slice(0,SESSION_CALL_DISPLAY_LIMIT),total:rows.length,omitted:Math.max(0,rows.length-SESSION_CALL_DISPLAY_LIMIT),partial:model.partial};
}
/** Original individual records stay capped and unpaired. */
export function sessionCallEvidence(sessionId:string,sessions:readonly Session[],events:readonly Observation[]):SessionCallEvidenceModel{
 return displayedCalls(receivedSessionCalls(sessionId,sessions,events));
}
/** Read-only counts by exact ID and restoration class; no canonical pairing or status. */
export function sessionCallOverview(sessionId:string,sessions:readonly Session[],events:readonly Observation[],query:unknown=''):{evidence:SessionCallEvidenceModel;groups:SessionCallGroups;lookup:SessionCallLookupModel}{
 const received=receivedSessionCalls(sessionId,sessions,events);return {evidence:displayedCalls(received),groups:groupReceivedCalls(received,query),lookup:lookupReceivedCalls(received,query)};
}