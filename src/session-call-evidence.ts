import type {Observation,Session} from '../shared/contracts.ts';
import {historyCallIdentity,isHistoryCallKind} from '../shared/history-call-identity.ts';
import {canonicalSessionTime} from './session-times.ts';
export const SESSION_CALL_DISPLAY_LIMIT=10;
export type CallIdentity={kind:'value';value:string}|{kind:'missing'|'invalid'};
export interface SessionCallRow {key:string;kind:'tool.started'|'tool.completed'|'permission.requested';identity:CallIdentity;occurredAt?:string;historical:boolean|undefined}
export type SessionCallEvidenceModel={kind:'unknown'|'metadata';rows:[]}|{kind:'received';rows:SessionCallRow[];total:number;omitted:number;partial:boolean};
const validId=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Received snapshot order only; no pairing, elapsed time, latest call or execution inference. */
export function sessionCallEvidence(sessionId:string,sessions:readonly Session[],events:readonly Observation[]):SessionCallEvidenceModel{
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
 return {kind:'received',rows:rows.slice(0,SESSION_CALL_DISPLAY_LIMIT),total:rows.length,omitted:Math.max(0,rows.length-SESSION_CALL_DISPLAY_LIMIT),partial:session.historyLimited===true};
}
