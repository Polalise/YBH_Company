import type {Session} from '../shared/contracts.ts';
import {uniqueSceneSessions} from './scene-identity.ts';
import {roomsForView,type OfficeView} from './rooms.ts';
import {observedRoom,sessionLabel} from './mobile/state.ts';
import type {SessionActivities} from './office-state.ts';
import {isRoomView} from './office/world.ts';
/** Same room metaphor and duplicate-ID boundary as the shared Office. No position/process inference. */
export function lightOfficeModel(sessions:readonly Session[],view:OfficeView,selected:string|null,activities:SessionActivities,limit=20){
 const unique=uniqueSceneSessions(sessions),rooms=roomsForView(view),known=new Set<string>(rooms.map(r=>r.id));
 const rows=unique.map(s=>{const place=observedRoom(s);return {session:s,id:s.id,label:sessionLabel(s),room:isRoomView(place)?place:undefined,state:activities.get(s)!};}),filtered=rows.filter(r=>!r.room||known.has(r.room));
 const max=Math.max(1,Math.min(100,Number.isSafeInteger(limit)?limit:20)),shown=filtered.slice(0,max),chosen=filtered.find(r=>r.id===selected);if(chosen&&!shown.some(r=>r.id===selected))shown[shown.length?shown.length-1:0]=chosen;
 return {rooms:rooms.map(r=>({...r,count:rows.filter(s=>s.room===r.id&&s.session.provider!=='work').length,selected:chosen?.room===r.id})),rows:shown,total:filtered.length,ambiguous:sessions.length-unique.length};
}
