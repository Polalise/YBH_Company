import type {Session} from '../../shared/contracts.ts';
import {roomId,roomsForView,type OfficeView} from '../rooms.ts';
import {recentActivity} from '../office-state.ts';
import {recordSpecies,type Species,type AppearanceRegistry} from './appearance.ts';
import {designFor} from './design-furniture.ts';
import {stationsFor} from './layout.ts';
import {contactPose,contactFrame} from './interactions.ts';
import {connectedKeysForRooms} from './architecture.ts';
export const fullKey=(species:Species,pose:string)=>`characters/${species}/${pose}-v3`;
export const architectureKeys=['architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2'];
export const furnitureKeys=(room:string)=>['plant',...(room==='reading'?['reading-desk','reading-chair-se','low-bookcase','desk-lamp','open-book']:['developer-desk','task-chair-se','low-cabinet','monitor','keyboard-mouse'])].map(n=>`furniture/${n}-v1`);
export function seatedPose(session:Session):'read'|'type'|'sit'{
 if(!recentActivity(session)||session.phase!=='active'||!Object.keys(session.activeTools).length)return 'sit';
 if(['lounge','quota'].includes(roomId(session)))return 'sit';
 return ['reading','review','planning','meeting'].includes(roomId(session))?'read':roomId(session)==='input'?'sit':'type';
}
export function fullAssetKeys(sessions:Session[],view:OfficeView,registry:AppearanceRegistry|null,moving:Species[],connected=false):string[]{
 const keys=[...(connected?connectedKeysForRooms(roomsForView(view).map(r=>r.id),view==='all'):architectureKeys)];
 for(const r of roomsForView(view))keys.push(...(connected?designFor(r.id)!.items.map(i=>i.key):['reading','editing','executing'].includes(r.id)?furnitureKeys(r.id):[`rooms/${r.id}/assembly-v3`]));
 if(connected)keys.push('parts/sleeve-v1','parts/closed-book-v1','parts/cup-v1','floor/doorway-axis-ne-v1','floor/doorway-axis-nw-v1');
 const species=new Set(sessions.map(s=>recordSpecies(s.id,registry)));
 for(const s of species){keys.push(fullKey(s,'idle-front'),fullKey(s,'idle-back'));if(connected)keys.push(`parts/${s}-flat-v1`);}
 for(const session of sessions){
  const s=recordSpecies(session.id,registry);
  if(connected){
   const stations=stationsFor(roomId(session));
   if(stations.some(st=>st.id==='board-check'||st.use==='draw'))keys.push(`parts/${s}-tool-v1`);
   if(stations.some(st=>st.id==='coffee'))keys.push(`parts/${s}-grip-v1`);
   keys.push(fullKey(s,'reach-back'));
   if(stationsFor(roomId(session)).some(station=>station.use==='inspect'))keys.push(fullKey(s,'work-body'));
   if(stationsFor(roomId(session)).some(station=>station.id==='shelf'))keys.push('furniture/open-book-v1');
   for(const station of stationsFor(roomId(session)).filter(station=>station.seat)){
    const rear=['ne','nw'].includes(station.facing),pose=contactPose(session,station);
    const desk=rear&&['read','type','draw'].includes(station.use??'');
    keys.push(fullKey(s,contactFrame(s,'sit',0,false,rear)),fullKey(s,desk?'desk-body':contactFrame(s,pose,0,false,rear)));
    if(!rear&&pose!=='sit')keys.push(fullKey(s,contactFrame(s,pose,400,true)));
   }
  }else{
   const pose=seatedPose(session);keys.push(fullKey(s,contactFrame(s,pose,0,false)));if(pose!=='sit')keys.push(fullKey(s,contactFrame(s,pose,400,true)));
  }
 }

 for(const s of moving.slice(0,2))for(const side of ['front','back'])for(let f=0;f<4;f++)keys.push(fullKey(s,`walk-${side}-${f}`));
 return [...new Set(keys)].sort();
}
