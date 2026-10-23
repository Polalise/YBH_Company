import type { Collaboration } from '../shared/contracts.ts';

// Only the fields the server reads for a link update. History stays on the server, so the request does not grow with every update.
export function linkUpdatePayload(link:Collaboration,state:string,note:string){
  const {id,taskId,kind,requesterSessionId,reviewerSessionId}=link;
  return {id,taskId,kind,requesterSessionId,reviewerSessionId,state,note};
}
