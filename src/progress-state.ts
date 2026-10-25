import type {Observation,Session} from '../shared/contracts.ts';
export type ProgressEvent=Observation&{seq?:number};
export function progressHistory(session:Session,events:ProgressEvent[]):ProgressEvent[]{
  if(session.provider==='work')return [];
  return events.filter(e=>e.sessionId===session.id&&e.kind==='agent.progress'&&e.progress?.text)
    .sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt)||(b.seq||0)-(a.seq||0)).slice(0,10);
}
export function progressTurn(session:Session,event:ProgressEvent):string{
  if(event.turnId&&session.turnId)return event.turnId===session.turnId?'현재 턴 기록':'이전 턴 기록';
  if(session.turnStartedAt)return Date.parse(event.occurredAt)>=Date.parse(session.turnStartedAt)?'현재 턴 기록':'이전 턴 기록';
  return '턴 연결 미확인';
}
