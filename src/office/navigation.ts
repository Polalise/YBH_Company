import type {Point} from './geometry.ts';
import {floorBounds,roomPosition,standingSlots,roomSlots,walkable as legacyWalkable,clearSegment,clearSegment as legacyClearSegment,ROOM_PITCH,ROOM_SIZE} from './world.ts';
import {placement,stationsFor,sceneWalkable,sceneClearSegment,sceneLanePenalty,type SceneLayout} from './layout.ts';
const STEP=.25;
export const MAX_ANIMATED_MOVES=2;
const cell=(p:Point)=>({x:Math.round(p.x/STEP),y:Math.round(p.y/STEP)});
const key=(p:Point)=>`${p.x},${p.y}`;
const point=(p:Point)=>({x:p.x*STEP,y:p.y*STEP});
type FrontierEntry={point:Point;score:number;priority:number};
// Immutable queued scores allow stale entries to be skipped after a better
// route is found. Tie ordering matches the former sorted frontier exactly.
class FrontierQueue{
  private entries:FrontierEntry[]=[];
  get size(){return this.entries.length;}
  private compare(a:FrontierEntry,b:FrontierEntry){return a.priority-b.priority||a.point.y-b.point.y||a.point.x-b.point.x;}
  push(entry:FrontierEntry){
    let index=this.entries.length;this.entries.push(entry);
    while(index>0){const parent=(index-1)>>1;if(this.compare(this.entries[parent],entry)<=0)break;this.entries[index]=this.entries[parent];index=parent;}
    this.entries[index]=entry;
  }
  pop(){
    const first=this.entries[0],last=this.entries.pop();
    if(this.entries.length&&last){let index=0;
      while(index*2+1<this.entries.length){let child=index*2+1;if(child+1<this.entries.length&&this.compare(this.entries[child+1],this.entries[child])<0)child++;
        if(this.compare(last,this.entries[child])<=0)break;this.entries[index]=this.entries[child];index=child;}
      this.entries[index]=last;
    }
    return first;
  }
}
// Right-hand traffic: the opposite direction uses the other half of each
// two-unit corridor. Intersections and short entry crossings stay shared.
export function lanePenalty(from:Point,to:Point){
 const local=(n:number)=>((n%ROOM_PITCH)+ROOM_PITCH)%ROOM_PITCH;
 const x=local(to.x),y=local(to.y),horizontal=y>ROOM_SIZE&&y<ROOM_PITCH,vertical=x>ROOM_SIZE&&x<ROOM_PITCH;
 if(horizontal&&!vertical&&to.x!==from.x)return Math.abs(y-(to.x>from.x?ROOM_SIZE+1.5:ROOM_SIZE+.5))*8;
 if(vertical&&!horizontal&&to.y!==from.y)return Math.abs(x-(to.y>from.y?ROOM_SIZE+.5:ROOM_SIZE+1.5))*8;
 return 0;
}
// Bounded grid A*: four directions prevent diagonal corner cutting through furniture.
export function findPath(from:Point,to:Point,occupied:Point[]=[],layout?:SceneLayout):Point[]|null{
  const walkable=(p:Point,extra:Point[])=>layout?sceneWalkable(layout,p,extra):legacyWalkable(p,extra);
  const clearSegment=(a:Point,b:Point,extra:Point[])=>layout?sceneClearSegment(layout,a,b,extra):legacyClearSegment(a,b,extra);
  if(!walkable(from,occupied)||!walkable(to,occupied))return null;
  const start=cell(from),goal=cell(to),target=key(goal),open=new FrontierQueue(),scores=new Map([[key(start),0]]),parents=new Map<string,string>(),nodes=new Map([[key(start),start]]),closed=new Set<string>();
  const heuristic=(p:Point)=>Math.abs(p.x-goal.x)+Math.abs(p.y-goal.y);
  const bounds=layout?.bounds||floorBounds;
  const maxNodes=Math.ceil((bounds.width/STEP+1)*(bounds.height/STEP+3));
  open.push({point:start,score:0,priority:heuristic(start)});
  while(open.size&&closed.size<maxNodes){
    const entry=open.pop()!,current=entry.point,id=key(current);if(closed.has(id)||entry.score!==scores.get(id))continue;
    // Authored room origins and approach anchors need not land on the .25 grid.
    // Finish at the exact goal through a checked connector, never stop at its
    // rounded cell (which leaves the actor permanently marked as moving).
    if((id===target||layout&&Math.hypot(point(current).x-to.x,point(current).y-to.y)<STEP*1.5)&&clearSegment(id===key(start)?from:point(current),to,occupied)){
      const route:Point[]=[];let cursor=id;while(cursor!==key(start)){route.push(point(nodes.get(cursor)!));cursor=parents.get(cursor)!;}
      route.reverse();if(Math.hypot((route.at(-1)||from).x-to.x,(route.at(-1)||from).y-to.y)>.001)route.push(to);return route;
    }
    closed.add(id);
    for(const d of [{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}]){
      const next={x:current.x+d.x,y:current.y+d.y},nextKey=key(next),cost=scores.get(id)!+1+(layout?sceneLanePenalty(layout,point(current),point(next)):lanePenalty(point(current),point(next)));
      if(closed.has(nextKey)||!clearSegment(id===key(start)?from:point(current),point(next),occupied)||cost>=(scores.get(nextKey)??Infinity))continue;
      scores.set(nextKey,cost);parents.set(nextKey,id);nodes.set(nextKey,next);open.push({point:next,score:cost,priority:cost+heuristic(next)});
    }
  }
  return null;
}
export type Destination={id:string;room:string};
export type Facing='se'|'sw'|'ne'|'nw';
export type Agent=Point&{id:string;room:string;slot:number;route:Point[];blocked:boolean;goal:Point;retryAfter:number;via:Point[];facing:Facing};
export class OfficeNavigation{
  agents=new Map<string,Agent>();
  private clock=0;
  constructor(private layout?:SceneLayout){}
  setLayout(layout:SceneLayout){
    if(this.layout?.key===layout.key)return;
    this.layout=layout;
    // A view change is a new projection, not an observed trip between rooms.
    for(const a of this.agents.values()){
      const r=placement(layout,a.room),local=stationsFor(a.room)[a.slot];
      if(!local)continue;
      a.goal={x:r.x+local.x,y:r.y+local.y};a.x=a.goal.x;a.y=a.goal.y;a.route=[];a.via=[];a.blocked=false;
    }
  }
  sync(destinations:Destination[]){
    const present=new Set(destinations.map(d=>d.id));for(const id of this.agents.keys())if(!present.has(id))this.agents.delete(id);
    // Keep reservations when data order changes. Release a changed room before reallocating.
    const retained=new Map<string,Set<number>>();
    for(const d of destinations){const a=this.agents.get(d.id);if(a?.room===d.room){const used=retained.get(d.room)||new Set();used.add(a.slot);retained.set(d.room,used);}}
    const reroute:Agent[]=[];
    for(const d of [...destinations].sort((a,b)=>a.id.localeCompare(b.id))){
      let a=this.agents.get(d.id);if(a?.room===d.room)continue;
      const used=retained.get(d.room)||new Set<number>(),places=this.layout?stationsFor(d.room):standingSlots,slot=places.findIndex((_,i)=>!used.has(i));if(slot<0){this.agents.delete(d.id);continue;}used.add(slot);retained.set(d.room,used);
      const r=placement(this.layout,d.room),local=this.layout?stationsFor(d.room)[slot]:roomSlots(d.room)[slot],goal=d.room==='neutral'?{x:r.x,y:r.y+slot*.5}:{x:r.x+local.x,y:r.y+local.y};
      if(!a){a={...goal,id:d.id,room:d.room,slot,goal,route:[],blocked:false,retryAfter:0,via:[],facing:'se'};this.agents.set(d.id,a);}
      else{const exit=a.room==='neutral'?[]:[{x:Math.round(a.x/STEP)*STEP,y:roomPosition(a.room).y+4.25}];a.room=d.room;a.slot=slot;a.goal=goal;a.via=this.layout?[]:[...exit,...(d.room==='neutral'?[]:[{x:goal.x,y:r.y+3.75}])];a.route=[];a.blocked=false;a.retryAfter=0;reroute.push(a);}
    }
    // Crowded cooperative walking is not approved. Large observation updates use
    // direct final placement instead of enabling the unpassed crowd simulation.
    if([...this.agents.values()].filter(a=>Math.hypot(a.x-a.goal.x,a.y-a.goal.y)>.001).length>MAX_ANIMATED_MOVES){
      for(const a of this.agents.values()){a.x=a.goal.x;a.y=a.goal.y;a.route=[];a.via=[];a.blocked=false;}
      return;
    }
    // Plan only trips that will actually animate. Large batches have already
    // reached their final placement, so constructing their routes is wasted work.
    for(const a of reroute){a.route=findPath(a,a.via[0]||a.goal,[],this.layout)||[];a.blocked=!a.route.length;}
  }
  step(seconds:number,reduced=false,contactHolds:ReadonlySet<string>=new Set()){
    this.clock+=Math.max(0,Math.min(seconds,.04));let replanned=false;
    let moving=false;
    for(const a of [...this.agents.values()].sort((a,b)=>a.id.localeCompare(b.id))){
      if(reduced){a.x=a.goal.x;a.y=a.goal.y;a.route=[];a.via=[];a.blocked=false;continue;}
      // Leave the chair through its registered connector before starting the
      // corridor route. The collision/path model stays at the clear approach.
      if(contactHolds.has(a.id)){moving=true;continue;}
      if(Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001){a.route=[];a.via=[];a.blocked=false;continue;}
      if(a.via.length&&Math.hypot(a.x-a.via[0].x,a.y-a.via[0].y)<.001){a.via.shift();a.route=[];a.blocked=false;}
      // Deterministic yielding breaks symmetric head-on replanning oscillation.
      const target=a.via[0]||a.goal;
      const shouldYield=[...this.agents.values()].some(b=>{
        const other=b.via[0]||b.goal;
        return b.id.localeCompare(a.id)<0&&Math.hypot(b.x-b.goal.x,b.y-b.goal.y)>.001&&Math.hypot(b.x-a.x,b.y-a.y)<.9&&Math.hypot(a.x-other.x,a.y-other.y)>.5&&((target.x-a.x)*(other.x-b.x)+(target.y-a.y)*(other.y-b.y)<0);
      });
      if(shouldYield){a.blocked=true;moving=true;continue;}
      const occupied=[...this.agents.values()].filter(b=>b!==a).map(b=>({x:b.x,y:b.y}));
      if(!a.route.length||a.blocked){if(replanned||a.retryAfter>this.clock){moving=true;continue;}a.route=findPath(a,a.via[0]||a.goal,occupied,this.layout)||[];a.blocked=!a.route.length;a.retryAfter=this.clock+.3;replanned=true;}
      const next=a.route[0];if(!next){moving=true;continue;}
      const dx=next.x-a.x,dy=next.y-a.y,d=Math.hypot(dx,dy),distance=Math.min(d,Math.max(0,Math.min(seconds,.04))*2.5),p=d?{x:a.x+dx/d*distance,y:a.y+dy/d*distance}:next;
      if(!(this.layout?sceneClearSegment(this.layout,a,p,occupied):clearSegment(a,p,occupied))){a.blocked=true;moving=true;continue;}
      if(distance>0)a.facing=Math.abs(dx)>Math.abs(dy)?dx>0?'se':'nw':dy>0?'sw':'ne';
      a.x=p.x;a.y=p.y;a.blocked=false;if(distance>=d)a.route.shift();moving=true;
    }
    return moving;
  }
}
