import type {Observation,Session} from '../shared/contracts.ts';
export type ProgressEvent=Observation&{seq?:number};
export function progressHistory(session:Session,events:ProgressEvent[]):ProgressEvent[]{
  if(session.provider==='work')return [];
  return events.filter(e=>e.sessionId===session.id&&e.projectId===session.projectId&&e.evidence?.source===(session.provider==='codex'?'rollout':session.provider==='claude'?'claude':undefined)&&['codex','claude'].includes(session.provider||'')&&e.kind==='agent.progress'&&(session.provider!=='claude'||e.progress?.kind==='commentary')&&e.progress?.text)
    .sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt)||(b.seq||0)-(a.seq||0)).slice(0,10);
}
const validId=(value:unknown,max=200):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
/** Literal retained-ID correspondence only. Time, phase and outcomes are not turn membership evidence. */
export function progressTurn(session:Session,event:ProgressEvent,events:readonly ProgressEvent[]=[event]):string{
 const unknown='턴 ID 대응 미확인';
 if(!session||!event||!validId(session.id,1000)||!validId(session.projectId)||event.sessionId!==session.id||event.projectId!==session.projectId||!['codex','claude'].includes(session.provider||'')||event.evidence?.source!==(session.provider==='codex'?'rollout':'claude')||event.kind!=='agent.progress'||(session.provider==='claude'&&event.progress?.kind!=='commentary')||!['commentary','reasoning-summary'].includes(event.progress?.kind||'')||typeof event.progress?.text!=='string'||!event.progress.text.trim()||!validId(session.turnId)||!validId(event.turnId)||!validId(event.key,1000)||!Array.isArray(events)||events.length>5000)return unknown;
 const matches=events.filter(e=>e?.key===event.key);if(matches.length!==1||matches[0]!==event)return unknown;
 if(event.seq!==undefined&&(!Number.isSafeInteger(event.seq)||event.seq<1||events.filter(e=>e?.seq===event.seq).length!==1))return unknown;
 return event.turnId===session.turnId?'보관된 세션 턴 ID와 일치':'보관된 세션 턴 ID와 다름';
}
