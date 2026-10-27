import type {Point,Rect} from './geometry.ts';
import {isRoomView,roomPosition,roomSlots,type FloorRoomId} from './world.ts';
import {overviewOrigins,floorRoomSize,wallFootprints,floorEntrance} from './floor-plan.ts';

import {designFor} from './design-furniture.ts';
import {free,route} from '../../scripts/room-studies-v2-layout.ts';
import {floorBounds as proposedBounds,elevatorFootprint} from '../proposal/layout.ts';
export type Station=Point&{id:string;label:string;pose:'type'|'inspect'|'sit';facing:'se'|'sw'|'ne'|'nw';use?:'read'|'type'|'draw'|'sit'|'inspect';seat?:Point;dx?:number;dy?:number;depth?:number};
export type PlacedRoom=Rect&{id:FloorRoomId};
export type SceneLayout={key:string;rooms:PlacedRoom[];bounds:Rect;obstacles:Rect[];entry:Point;outline:Point[]};
const stationCache=new Map<string,Station[]>();
export function stationsFor(room:string):Station[]{
 const cached=stationCache.get(room);if(cached)return cached;
 const design=designFor(room);if(!design)return roomSlots(room).map((p,i)=>({...p,id:'place-'+i,label:'대기 자리',pose:'sit',facing:'se'}));
 // Native rear seated art lets every authored chair retain its real direction.
 const result:Station[]=design.stations.slice(0,room==='executing'?6:4).map((s,i)=>{
  const goal=s.owner?s.approach:s.at,desk=design.items.find(i=>i.id===s.id),owner=design.items.find(i=>i.id===s.owner);
  const seated=!!s.owner,rear=['ne','nw'].includes(s.facing),use=seated?(desk?.role.includes('제작')?'draw':s.pose==='read'?'read':s.pose==='type'?'type':'sit'):'inspect';
  const backless=owner?.key==='furniture/contact-meeting-stool-v1';
  return{...goal,id:s.id,label:s.label,pose:seated?'type':'inspect',use,facing:s.facing,seat:seated?s.at:undefined,dx:s.dx,dy:s.dy,depth:seated?(backless?s.at.x+s.at.y+.01:rear?(owner?.depth??s.at.x+s.at.y)-.01:Math.max(s.at.x+s.at.y,desk?.depth??0,owner?.depth??0)+.1):undefined};
 });
 // Preserve four reservations without inventing more furniture or workstations.
 for(let y=.8;result.length<(room==='executing'?6:4)&&y<design.size[1]-.5;y+=.75)for(let x=design.size[0]-.75;x>.5&&result.length<4;x-=.75){
  const at={x,y};if(!free(design,at)||Math.hypot(x-design.entry.x,y-design.entry.y)<1.5||result.some(s=>Math.hypot(s.x-x,s.y-y)<1.2||s.seat&&Math.hypot(s.seat.x-x,s.seat.y-y)<1.6))continue;
  try{route(design,at);}catch{continue;}
  result.push({...at,id:'standing-wait-'+result.length,label:'통로 밖 대기 자리',pose:'sit',use:'sit',facing:y<design.size[1]/2?'sw':'nw'});
 }
 stationCache.set(room,result);return result;
}
export const serverStations=stationsFor('executing');
export function roomCapacity(room:string){return room==='executing'?6:4;}
const sizeFor=floorRoomSize;
const makeRoom=(id:FloorRoomId,x:number,y:number):PlacedRoom=>({id,x,y,...sizeFor(id)});
export function localObstacles(room:PlacedRoom):Rect[]{
  return [...wallFootprints(room),...designFor(room.id)!.obstacles];
}

const cache=new Map<string,SceneLayout>();
export function layoutFor(view:string):SceneLayout{
  const cached=cache.get(view);if(cached)return cached;
  let rooms:PlacedRoom[];
  if(view==='verification')rooms=[makeRoom('executing',0,0),makeRoom('testing',10.5,0),makeRoom('review',10.5,9)];
  else if(isRoomView(view))rooms=[makeRoom(view,0,0)];
  else if(view==='all'){
    rooms=Object.entries(overviewOrigins).map(([id,p])=>makeRoom(id as FloorRoomId,p.x,p.y));
  }else{
    const ids:FloorRoomId[]=view==='collaboration'?['planning','meeting','input']:['reading','editing','planning','searching','production','lounge','quota'];
    const columnWidths=[0,1,2].map(c=>Math.max(0,...ids.filter((_,i)=>i%3===c).map(id=>sizeFor(id).width)));
    const rowHeights=[0,1,2].map(row=>Math.max(0,...ids.slice(row*3,row*3+3).map(id=>sizeFor(id).height)));
    rooms=ids.map((id,i)=>makeRoom(id,columnWidths.slice(0,i%3).reduce((n,w)=>n+w+2,0),rowHeights.slice(0,Math.floor(i/3)).reduce((n,h)=>n+h+2,0)));
  }
  const width=Math.max(...rooms.map(r=>r.x+r.width)),height=Math.max(...rooms.map(r=>r.y+r.height));
  const bounds=view==='all'?proposedBounds:{x:0,y:0,width:width+1,height:height+1.5};
  const obstacles=rooms.flatMap(r=>localObstacles(r).map(o=>({...o,x:o.x+r.x,y:o.y+r.y})));
  if(view==='all')obstacles.push(elevatorFootprint);
  const entry=view==='all'?floorEntrance:{x:.5,y:rooms[0].height+.5};
  const outline=view==='verification'?[{x:0,y:0},{x:bounds.width,y:0},{x:bounds.width,y:bounds.height},{x:9,y:bounds.height},{x:9,y:8},{x:0,y:8}]:[{x:bounds.x,y:bounds.y},{x:bounds.x+bounds.width,y:bounds.y},{x:bounds.x+bounds.width,y:bounds.y+bounds.height},{x:bounds.x,y:bounds.y+bounds.height}];
  const layout={key:view,rooms,bounds,obstacles,entry,outline};cache.set(view,layout);return layout;
}
function onFloor(outline:Point[],p:Point){
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const a=outline[i],b=outline[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
export function sceneWalkable(layout:SceneLayout,p:Point,occupied:Point[]=[]){
  const b=layout.bounds,margin=.22;
  return p.x>=b.x+.22&&p.y>=b.y+.22&&p.x<=b.x+b.width-.22&&p.y<=b.y+b.height-.22&&onFloor(layout.outline,p)&&
    !layout.obstacles.some(r=>p.x>r.x-margin&&p.x<r.x+r.width+margin&&p.y>r.y-margin&&p.y<r.y+r.height+margin)&&
    !occupied.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<.38);
}
export function sceneClearSegment(layout:SceneLayout,from:Point,to:Point,occupied:Point[]=[]){
  // Keep the same .025 samples and exact point predicates. A blocker outside
  // the segment's expanded bounds cannot affect any of those samples, so scan
  // the full scene once per segment rather than once per sample.
  const minX=Math.min(from.x,to.x),maxX=Math.max(from.x,to.x),minY=Math.min(from.y,to.y),maxY=Math.max(from.y,to.y);
  // Include boundary neighbours conservatively: interpolation and decimal
  // subtraction can differ by an ulp at tangent endpoints.
  const padding=1e-9;
  const nearby={...layout,obstacles:layout.obstacles.filter(r=>r.x-.22-padding<=maxX&&r.x+r.width+.22+padding>=minX&&r.y-.22-padding<=maxY&&r.y+r.height+.22+padding>=minY)};
  const actors=occupied.filter(p=>p.x+.38+padding>=minX&&p.x-.38-padding<=maxX&&p.y+.38+padding>=minY&&p.y-.38-padding<=maxY);
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/.025));
  for(let i=0;i<=steps;i++)if(!sceneWalkable(nearby,{x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps},actors))return false;
  return true;
}
export function sceneLanePenalty(layout:SceneLayout,from:Point,to:Point){
  const horizontal=layout.rooms.find(r=>to.x>=r.x&&to.x<=r.x+r.width&&to.y>r.y+r.height&&to.y<r.y+r.height+2);
  const vertical=layout.rooms.find(r=>to.y>=r.y&&to.y<=r.y+r.height&&to.x>r.x+r.width&&to.x<r.x+r.width+2);
  if(horizontal&&!vertical&&to.x!==from.x)return Math.abs(to.y-(horizontal.y+horizontal.height+(to.x>from.x?1.5:.5)))*8;
  if(vertical&&!horizontal&&to.y!==from.y)return Math.abs(to.x-(vertical.x+vertical.width+(to.y>from.y?.5:1.5)))*8;
  return 0;
}
export function placement(layout:SceneLayout|undefined,room:string){
  return layout?.rooms.find(r=>r.id===room)||(room==='neutral'?{x:4.5,y:4.5}:roomPosition(room));
}
