import type {Session} from '../shared/contracts.ts';
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Reject ambiguous IDs for scene placement instead of drawing a character twice or choosing a copy. */
export function uniqueSceneSessions(sessions:readonly Session[]):Session[]{
 const counts=new Map<string,number>();for(const s of sessions)if(s&&id(s.id))counts.set(s.id,(counts.get(s.id)||0)+1);
 return sessions.filter(s=>s&&id(s.id)&&counts.get(s.id)===1);
}
