import type {Observation,Session} from '../shared/contracts.ts';
import {canonicalObservationTime} from '../shared/observation-support.ts';
import {isDisplayWorkDetail} from './latest-session-work.ts';
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v===v.trim()&&!/[\p{Cc}\p{Cf}]/u.test(v);
const kinds=new Set(['usage.observed','quota.exceeded','agent.progress','session.observed','turn.started','turn.returned','turn.interrupted','tool.started','tool.completed']);
/** Display/search subset only; never mutate or replace the received snapshot or History. */
export function scopedSessionObservations<T extends Observation & {seq:number}>(events:readonly T[],sessions:readonly Session[]):T[]{
 if(!Array.isArray(events)||!Array.isArray(sessions)||events.length>10000||sessions.length>5000)return [];
 const owners=new Map<string,Session>(),ambiguous=new Set<string>();
 for(const s of sessions){if(!s||!text(s.id,512))continue;if(owners.has(s.id))ambiguous.add(s.id);else owners.set(s.id,s);}
 const candidates:T[]=[],keys=new Set<string>(),sequences=new Set<number>(),duplicateKeys=new Set<string>(),duplicateSequences=new Set<number>();
 for(const e of events){
  if(!e)continue;const owner=owners.get(e.sessionId);
  if(!owner||ambiguous.has(owner.id)||!text(owner.projectId,512)||e.projectId!==owner.projectId||!['codex','claude'].includes(owner.provider||''))continue;
  const hook=e.evidence?.source==='hook',supported=hook?(e.kind==='session.ended'||e.kind==='permission.requested'&&owner.provider==='claude'):kinds.has(e.kind)&&e.evidence?.source===(owner.provider==='codex'?'rollout':'claude');
  if(!supported||!text(e.key,1024)||!Number.isSafeInteger(e.seq)||e.seq<1)continue;
  if(keys.has(e.key))duplicateKeys.add(e.key);else keys.add(e.key);
  if(sequences.has(e.seq))duplicateSequences.add(e.seq);else sequences.add(e.seq);
  if(!canonicalObservationTime(e.occurredAt)||!canonicalObservationTime(e.observedAt)||typeof e.summary!=='string'||e.summary.length>2000||/[\p{Cc}\p{Cf}]/u.test(e.summary)||!text(e.evidence.file,4096)||!Number.isSafeInteger(e.evidence.lineOffset)||e.evidence.lineOffset<0||typeof e.evidence.historical!=='boolean')continue;
  if(e.detail!==undefined&&(!['tool.started','tool.completed'].includes(e.kind)||!isDisplayWorkDetail(e.detail)))continue;
  candidates.push(e);
 }
 return candidates.filter(e=>!duplicateKeys.has(e.key)&&!duplicateSequences.has(e.seq));
}