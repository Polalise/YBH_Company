import type { Session } from '../shared/contracts.ts';

export function recentActivity(session:Session,now=Date.now()){
  if(session.provider==='work')return false;
  const age=now-Date.parse(session.lastEventAt);return age>=0&&age<120000;
}
// A live turn between tools is observable; its private reasoning is not.
export function processingState(session:Session,now=Date.now(),observing=true):'processing'|'unconfirmed'|undefined{
  if(session.provider==='work'||session.phase!=='active'||session.activity==='input'||Object.keys(session.activeTools).length)return;
  const age=now-Date.parse(session.lastEventAt);if(!Number.isFinite(age)||age<0)return;
  return observing&&recentActivity(session,now)?'processing':'unconfirmed';
}
export function processingMotion(session:Session,time:number,reduced:boolean,now=Date.now(),observing=true){
  const state=processingState(session,now,observing),animate=state==='processing'&&!reduced;
  return {state,tilt:animate?Math.sin(time/900)*.07:0,hand:animate?Math.sin(time/650)*.8:0,dots:[0,1,2].map(i=>animate?(Math.sin(time/320-i*.9)+1)/2:.5)};
}
export function visibleSessions(sessions:Session[],selected:string|null,now=Date.now()){
  return sessions.filter(s=>s.id===selected||(s.phase==='active'&&recentActivity(s,now)));
}
export function actorBob(session:Session,moving:boolean,time:number,reduced:boolean,now=Date.now()){
  if(reduced)return 0;
  if(moving)return Math.sin(time/100)*1.5;
  return session.phase==='active'&&recentActivity(session,now)?Math.sin(time/250)*1.2:0;
}
