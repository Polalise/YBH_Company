import type {Session} from '../../shared/contracts.ts';
import {uniqueSceneSessions} from '../scene-identity.ts';
import {visibleSessions} from '../office-state.ts';
import {roomId,roomsForView,type OfficeView} from '../rooms.ts';
import {isRoomView,standingSlots} from './world.ts';
import {roomCapacity} from './layout.ts';
import type {Rect} from './geometry.ts';
import {anchoredOverlay} from './overlays.ts';
export const runtimeSpecies=['cat','dog','bear','rabbit'] as const;
export type RuntimeSpecies=typeof runtimeSpecies[number];
export const speciesNames:Record<RuntimeSpecies,string>={cat:'고양이',dog:'강아지',bear:'곰',rabbit:'토끼'};
// Versioned deterministic identity: never use list index, tool, provider or room.
export function speciesForSession(id:string):RuntimeSpecies{
  let hash=2166136261;for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
  return runtimeSpecies[(hash>>>0)%runtimeSpecies.length];
}
export const runtimeCharacterKey=(id:string)=>`characters/${speciesForSession(id)}/idle-se-v1`;
export const libraryAssetKeys=['architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2',...['plant','reading-desk','reading-chair-se','low-bookcase','desk-lamp','open-book'].map(n=>`furniture/${n}-v1`)];
export const runtimeAssetKeys=[...runtimeSpecies.map(s=>`characters/${s}/idle-se-v1`),...libraryAssetKeys];
export function sceneSessions(sessions:Session[],selected:string|null,view:OfficeView,now=Date.now()):Session[]{
  return scenePlacement(sessions,selected,view,now).visible;
}
export function scenePlacement(sessions:Session[],selected:string|null,view:OfficeView,now=Date.now()){
  const list=visibleSessions(uniqueSceneSessions(sessions),selected,now).filter(s=>view==='all'||roomsForView(view).some(r=>r.id===roomId(s)));
  const sorted=[...list].sort((a,b)=>a.id.localeCompare(b.id)),counts=new Map<string,number>(),shown:Session[]=[];
  for(const s of sorted){const room=roomId(s),count=counts.get(room)||0;if(count<roomCapacity(room)){shown.push(s);counts.set(room,count+1);}}
  const chosen=sorted.find(s=>s.id===selected);
  if(chosen&&!shown.some(s=>s.id===chosen.id)){const replace=shown.findLastIndex(s=>roomId(s)===roomId(chosen));if(replace>=0)shown[replace]=chosen;}
  const serverOverflow=Math.max(0,list.filter(s=>roomId(s)==='executing').length-roomCapacity('executing'));
  if(isRoomView(view))return {visible:shown,serverOverflow};
  const limited=shown.slice(0,24);if(chosen&&shown.includes(chosen)&&!limited.includes(chosen))limited[23]=chosen;
  return {visible:limited,serverOverflow};
}
export const libraryStandingSlots=standingSlots;

export function sceneCaption(actor: Rect, width: number, height: number, blocked: Rect[], bounds: Rect) {
  const x = actor.x + actor.width / 2;
  const gap = 5;
  return anchoredOverlay({x, y: actor.y + actor.height + gap + height / 2}, width, height, blocked, bounds)
    ?? anchoredOverlay({x, y: actor.y - gap - height / 2}, width, height, blocked, bounds);
}
