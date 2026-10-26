import type {Point,Rect} from './geometry.ts';
import {isRoomView,roomPosition,roomSlots,type FloorRoomId} from './world.ts';
import {overviewOrigins,floorRoomSize,wallFootprints,centralSeats,centralTableObstacle,floorEntrance} from './floor-plan.ts';

export type Station=Point&{id:string;label:string;pose:'type'|'inspect'|'sit';facing:'se'|'sw'|'ne'|'nw'};
export const serverStations:Station[]=[
  {id:'computer-1',label:'운영 컴퓨터 1',x:1.5,y:2.5,pose:'type',facing:'se'},
  {id:'computer-2',label:'운영 컴퓨터 2',x:4.5,y:2.5,pose:'type',facing:'se'},
  {id:'rack-1',label:'서버 랙 1',x:1.5,y:5,pose:'inspect',facing:'ne'},
  {id:'rack-2',label:'서버 랙 2',x:4,y:5,pose:'inspect',facing:'ne'},
  {id:'bench',label:'정비 작업대',x:6.25,y:6.25,pose:'inspect',facing:'ne'},
  {id:'console',label:'모니터링 콘솔',x:7,y:2.5,pose:'inspect',facing:'ne'},
];
export type PlacedRoom=Rect&{id:FloorRoomId};
export type SceneLayout={key:string;rooms:PlacedRoom[];bounds:Rect;obstacles:Rect[];entry:Point;outline:Point[]};

// Local geometry is shared by the overview, purpose view and room focus.
// A view moves the room, never scales its furniture or changes its stations.
export function stationsFor(room:string):Station[]{
  if(room==='meeting')return centralSeats.map((s,i)=>({...s,x:s.x+(i===2 ? .25 : i===3 ? -1.25 : 0),y:s.y+(i===3 ? .25 : i===2 ? -1.25 : 0),id:'place-'+i,label:i<2?'공동 테이블 '+(i+1):'자료 확인 '+(i-1),pose:i<2?'type':'inspect'}));
  return room==='executing'?serverStations:roomSlots(room).map((p,i)=>({...p,id:'place-'+i,label:i?'대기 자리':'작업석',pose:i?'sit':'type',facing:'se'}));
}
export function roomCapacity(room:string){return room==='executing'?serverStations.length:4;}
const sizeFor=floorRoomSize;
const makeRoom=(id:FloorRoomId,x:number,y:number):PlacedRoom=>({id,x,y,...sizeFor(id)});
export function localObstacles(room:PlacedRoom):Rect[]{
  if(room.id==='meeting')return [...wallFootprints(room),centralTableObstacle];
  if(['reading','editing','production','searching','input','lounge','quota'].includes(room.id))return[
    ...wallFootprints(room),{x:1.85,y:.5,width:2.15,height:2.55},{x:.25,y:.5,width:.85,height:2.4},
    ...(room.id==='reading'?[{x:3.95,y:.6,width:1,height:2.3}]:[]),
    ...(['editing','production'].includes(room.id)?[{x:4.55,y:.7,width:1.6,height:2.1}]:[]),
  ];
  const walls=[{x:0,y:0,width:room.width,height:.2},{x:0,y:0,width:.2,height:room.height}];
  return [...walls,...(room.id==='executing'?[
    {x:2,y:1,width:1.5,height:2}, {x:5,y:1,width:1.5,height:2},
    {x:.5,y:3.75,width:1.5,height:.65}, {x:3,y:3.75,width:1.5,height:.65},
    {x:6.75,y:3.75,width:1,height:1.75}, {x:7,y:.5,width:.75,height:1.25},
  ]:[{x:1.85,y:.5,width:2.15,height:2.55},{x:.25,y:.5,width:.85,height:2.4}])];
}
const cache=new Map<string,SceneLayout>();
export function layoutFor(view:string):SceneLayout{
  const cached=cache.get(view);if(cached)return cached;
  let rooms:PlacedRoom[];
  if(view==='verification')rooms=[makeRoom('executing',0,0),makeRoom('testing',10,0),makeRoom('review',10,6)];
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
  const bounds={x:0,y:0,width:width+1,height:height+1.5};
  const obstacles=rooms.flatMap(r=>localObstacles(r).map(o=>({...o,x:o.x+r.x,y:o.y+r.y})));
  if(view==='all')obstacles.push({x:.3,y:19.8,width:2.7,height:1});
  const entry=view==='all'?floorEntrance:{x:.5,y:rooms[0].height+.5};
  const outline=view==='verification'?[{x:0,y:0},{x:bounds.width,y:0},{x:bounds.width,y:bounds.height},{x:9,y:bounds.height},{x:9,y:8},{x:0,y:8}]:[{x:0,y:0},{x:bounds.width,y:0},{x:bounds.width,y:bounds.height},{x:0,y:bounds.height}];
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
  return p.x>=.5&&p.y>=.5&&p.x<=b.width&&p.y<=b.height&&onFloor(layout.outline,p)&&
    !layout.obstacles.some(r=>p.x>r.x-margin&&p.x<r.x+r.width+margin&&p.y>r.y-margin&&p.y<r.y+r.height+margin)&&
    !occupied.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<.38);
}
export function sceneClearSegment(layout:SceneLayout,from:Point,to:Point,occupied:Point[]=[]){
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/.025));
  for(let i=0;i<=steps;i++)if(!sceneWalkable(layout,{x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps},occupied))return false;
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
