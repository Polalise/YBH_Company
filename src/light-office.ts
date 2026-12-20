import type {Session} from '../shared/contracts.ts';
import {uniqueSceneSessions} from './scene-identity.ts';
import {roomsForView,type OfficeView} from './rooms.ts';
import {observedRoom,sessionLabel} from './mobile/state.ts';
import type {SessionActivities} from './office-state.ts';
import {isRoomView} from './office/world.ts';
import {attentionNavigation} from './attention-navigation.ts';
import type {AttentionIncident} from './attention-state.ts';

export function inputFirst(sessions: readonly Session[], activities: SessionActivities){
 const priority=(session:Session)=>Number(activities.get(session)?.kind==='input');
 return sessions.toSorted((a,b)=>priority(b)-priority(a));
}

type SessionListMarks={permission?:string;failure?:string};
export type SessionListEvidence=ReadonlyMap<string,SessionListMarks>;

export function sessionListEvidence(incidents:readonly AttentionIncident[],sessions:readonly Session[]):SessionListEvidence{
 const marks=new Map<string,SessionListMarks>();
 for(const item of attentionNavigation(incidents,sessions,'all',true).eligible){
  if(!item.sessionId||(item.kind!=='permission'&&item.kind!=='failure'))continue;
  const row=marks.get(item.sessionId)??{};
  const previous=row[item.kind];
  if(!previous||Date.parse(item.at)>Date.parse(previous))row[item.kind]=item.at;
  marks.set(item.sessionId,row);
 }
 return marks;
}

/** Same room metaphor and duplicate-ID boundary as the shared Office. No position/process inference. */
export function lightOfficeModel(sessions:readonly Session[],view:OfficeView,selected:string|null,activities:SessionActivities,limit=20){
 const unique=uniqueSceneSessions(sessions),rooms=roomsForView(view),known=new Set<string>(rooms.map(r=>r.id));
 const rows=inputFirst(unique,activities).map(s=>{const place=observedRoom(s);return {session:s,id:s.id,label:sessionLabel(s),room:isRoomView(place)?place:undefined,state:activities.get(s)!};}),filtered=rows.filter(r=>!r.room||known.has(r.room));
 const max=Math.max(1,Math.min(100,Number.isSafeInteger(limit)?limit:20)),shown=filtered.slice(0,max),chosen=filtered.find(r=>r.id===selected);if(chosen&&!shown.some(r=>r.id===selected))shown[shown.length?shown.length-1:0]=chosen;
 return {rooms:rooms.map(r=>({...r,count:rows.filter(s=>s.room===r.id&&s.session.provider!=='work').length,selected:chosen?.room===r.id})),rows:shown,total:filtered.length,ambiguous:sessions.length-unique.length};
}
