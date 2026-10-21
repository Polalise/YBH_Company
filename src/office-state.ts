import type { Session } from '../shared/contracts.ts';

export function recentActivity(session:Session,now=Date.now()){
  if(session.provider==='work')return false;
  const age=now-Date.parse(session.lastEventAt);return age>=0&&age<120000;
}
export function visibleSessions(sessions:Session[],selected:string|null,now=Date.now()){
  return sessions.filter(s=>s.id===selected||(s.phase==='active'&&recentActivity(s,now)));
}
export function actorBob(session:Session,moving:boolean,time:number,reduced:boolean,now=Date.now()){
  if(reduced)return 0;
  if(moving)return Math.sin(time/100)*1.5;
  return session.phase==='active'&&recentActivity(session,now)?Math.sin(time/250)*1.2:0;
}
