import type {Session} from '../../shared/contracts.ts';
import {visibleSessions} from '../office-state.ts';
import {roomId,roomsForView,type OfficeView} from '../rooms.ts';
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
  const list=visibleSessions(sessions,selected,now).filter(s=>view==='all'||roomsForView(view).some(r=>r.id===roomId(s)));
  if(view!=='reading')return list;
  const sorted=[...list].sort((a,b)=>a.id.localeCompare(b.id)),shown=sorted.slice(0,4),chosen=sorted.find(s=>s.id===selected);
  if(chosen&&!shown.some(s=>s.id===chosen.id))shown[3]=chosen;
  return shown;
}
export const libraryStandingSlots=[{x:.55,y:3.2},{x:1.5,y:3.2},{x:2.45,y:3.2},{x:3.4,y:3.2}] as const;
