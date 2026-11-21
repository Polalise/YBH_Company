import type {Observation,Session} from '../shared/contracts.ts';
/** Ownership is literal retained scope, not provider authentication or current execution. */
export function eventOwnedBy(session:Session|undefined,event:Observation):boolean{
 if(!session||event.sessionId!==session.id||event.projectId!==session.projectId||!['claude','codex'].includes(session.provider||''))return false;
 return event.evidence?.source===((event.kind==='permission.requested'||event.kind==='session.ended')?'hook':session.provider==='claude'?'claude':'rollout');
}
export function ownedSessionEvents<E extends Observation>(sessions:readonly Session[],events:readonly E[]):E[]{
 const owners=new Map<string,Session|undefined>();for(const session of sessions)owners.set(session.id,owners.has(session.id)?undefined:session);
 return events.filter(event=>eventOwnedBy(owners.get(event.sessionId),event));
}
export function latestOwnedWork(sessions:readonly Session[],events:readonly Observation[]){
 const result=new Map<string,Observation>();
 for(const event of ownedSessionEvents(sessions,events)){const old=result.get(event.sessionId);if((event.kind==='tool.started'||event.kind==='tool.completed')&&event.detail&&(!old||Date.parse(event.occurredAt)>=Date.parse(old.occurredAt)))result.set(event.sessionId,event);}
 return result;
}
