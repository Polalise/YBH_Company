import type {Session} from '../../shared/contracts.ts';
import {recentActivity} from '../office-state.ts';
import type {Species} from './appearance.ts';
import type {Station} from './layout.ts';
import type {Point} from './geometry.ts';

export function roundAttention(session:Session,room:string,observing=true){
 return observing&&['planning','meeting'].includes(room)&&recentActivity(session)&&session.phase==='active'&&Object.keys(session.activeTools).length>0;
}

// The prop at the reserved station determines the pose, not the room's name.
// A board, table or pen display must not acquire an invisible keyboard/book.
export function contactPose(session:Session,station:Station,observing=true):'read'|'type'|'draw'|'sit'{
 const active=observing&&recentActivity(session)&&session.phase==='active'&&session.activity!=='input'&&Object.keys(session.activeTools).length>0;
 return active&&(station.use==='read'||station.use==='type'||station.use==='draw')?station.use:'sit';
}
export function contactFrame(species:Species,pose:'read'|'type'|'draw'|'sit',time:number,animate:boolean,rear=false){
 // Desk art registers the pelvis, with hanging shins and extended forearms.
 if(rear)return pose==='sit'?'sit-back':'desk-back';
 if(pose==='draw')return species==='fox'?'type-0':'sit';
 // Fox currently has a relaxed open-hand seated frame but no separate sit PNG.
 return pose==='sit'?(species==='fox'?'type-0':'sit'):`${pose}-${animate?Math.floor(time/400)%2:0}`;
}
type Motion={value:Point;from:Point;target:Point;elapsed:number;key:string};
export class ContactMotion{
 private records=new Map<string,Motion>();
 offset(id:string){return this.records.get(id)?.value??{x:0,y:0};}
 retain(ids:Set<string>){for(const id of this.records.keys())if(!ids.has(id))this.records.delete(id);}
 sample(id:string,key:string,target:Point,seconds:number,snap=false){
  let state=this.records.get(id);
  if(!state||state.key!==key||snap){state={value:{...target},from:{...target},target:{...target},elapsed:.28,key};this.records.set(id,state);}
  if(state.target.x!==target.x||state.target.y!==target.y){state.from={...state.value};state.target={...target};state.elapsed=0;}
  state.elapsed=Math.min(.28,state.elapsed+Math.max(0,Math.min(seconds,.04)));
  const t=state.elapsed/.28,ease=t*t*(3-2*t);
  state.value={x:state.from.x+(state.target.x-state.from.x)*ease,y:state.from.y+(state.target.y-state.from.y)*ease};
  return{offset:state.value,moving:t<1};
 }
}
