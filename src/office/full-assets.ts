import type {Session} from '../../shared/contracts.ts';
import {roomId,roomsForView,type OfficeView} from '../rooms.ts';
import {recentActivity} from '../office-state.ts';
import {recordSpecies,type Species,type AppearanceRegistry} from './appearance.ts';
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
 if(connected&&roomsForView(view).some(r=>r.id==='production'))keys.push(...['developer-desk','monitor','keyboard-mouse','task-chair-se'].map(id=>'furniture/'+id+'-v1'));
 for(const r of roomsForView(view))if(!(connected&&r.id==='meeting'))keys.push(...(['reading','editing','executing'].includes(r.id)?furnitureKeys(r.id):[`rooms/${r.id}/assembly-v3`]));
 if(roomsForView(view).some(r=>r.id==='executing'))keys.push('furniture/server-rack-v1');
 const species=new Set(sessions.map(s=>recordSpecies(s.id,registry)));
 for(const s of species)keys.push(fullKey(s,'idle-front'),fullKey(s,'idle-back'));
 for(const session of sessions){const s=recordSpecies(session.id,registry),pose=seatedPose(session);if(pose==='sit')keys.push(fullKey(s,s==='fox'?'type-0':'sit'));else keys.push(fullKey(s,pose+'-0'),fullKey(s,pose+'-1'));}
 for(const s of moving.slice(0,2))for(const side of ['front','back'])for(let f=0;f<4;f++)keys.push(fullKey(s,`walk-${side}-${f}`));
 return [...new Set(keys)].sort();
}
