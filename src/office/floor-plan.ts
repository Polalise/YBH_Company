import type {Point,Rect} from './geometry.ts';
import type {FloorRoomId} from './world.ts';

// Local dimensions survive view changes. Server/review/testing keep #47's
// registered interiors; only their overview origin is changed here.
const dimensions:Partial<Record<FloorRoomId,[number,number]>>={
 reading:[5.5,4],editing:[6.5,4],input:[6,4],meeting:[7.5,7],
 production:[6.5,4],lounge:[4.5,4],quota:[4.5,4],executing:[8,6.5],
};
export function floorRoomSize(id:FloorRoomId){const [width,height]=dimensions[id]??[4,4];return{width,height};}
export const overviewOrigins:Record<FloorRoomId,Point>={
 planning:{x:0,y:2.5},review:{x:5,y:2.5},testing:{x:10,y:2.5},executing:{x:15,y:0},
 searching:{x:0,y:8},reading:{x:0,y:13.5},editing:{x:16.5,y:8},production:{x:16.5,y:13.5},
 meeting:{x:7,y:8.25},input:{x:4,y:19.5},lounge:{x:12,y:19.5},quota:{x:18.5,y:19.5},
};
export const floorEntrance={x:1.7,y:21.5};
export type WallSegment=Point&{axis:'x'|'y';length:number;height:number};
type RoomShape=Rect&{id:FloorRoomId};
export function roomWallSegments(room:RoomShape):WallSegment[]{
 const {id,width:w,height:h}=room;
 if(id==='meeting')return[{x:.4,y:0,axis:'x',length:2,height:.45},{x:0,y:.4,axis:'y',length:1.8,height:.45}];
 // #47 owns the intact server interior and the verification room envelopes.
 if(['executing','review','testing','planning'].includes(id))return[{x:0,y:0,axis:'x',length:w,height:.85},{x:0,y:0,axis:'y',length:h,height:.85}];
 const walls:WallSegment[]=[];
 const add=(axis:'x'|'y',x:number,y:number,length:number,height=.75)=>{if(length>.01)walls.push({axis,x,y,length,height});};
 const gap=(axis:'x'|'y',x:number,y:number,length:number,centre:number,height:number)=>{
  const start=Math.max(0,centre-.8),end=Math.min(length,centre+.8);
  add(axis,x,y,start,height);add(axis,x+(axis==='x'?end:0),y+(axis==='y'?end:0),length-end,height);
 };
 if(['editing','production'].includes(id)){
  add('x',0,0,w);gap('y',0,0,h,3.1,.75);add('y',w+.1,0,h);add('x',0,h+.1,w,.4);
 }else if(['input','lounge','quota'].includes(id)){
  gap('x',0,0,w,1.5,.7);add('y',0,0,h);add('y',w+.1,0,h,.4);
 }else{
  add('x',0,0,w);add('y',0,0,h);gap('y',w+.1,0,h,3.1,.5);add('x',0,h+.1,w,.4);
 }
 return walls;
}
export function wallFootprints(room:RoomShape):Rect[]{
 return roomWallSegments(room).map(s=>({x:s.x-.05,y:s.y-.05,width:s.axis==='x'?s.length+.1:.1,height:s.axis==='y'?s.length+.1:.1}));
}
export const centralSeats=[
 {x:3.5,y:1.75,facing:'sw' as const},{x:1.75,y:3.5,facing:'se' as const},
 {x:4.25,y:3.5,facing:'nw' as const},{x:3.5,y:4.25,facing:'ne' as const},
];
export const centralTable={x:3.5,y:3.5};
export const centralTableObstacle={x:2.55,y:2.55,width:1.9,height:1.9};
// Registration against the visible wood surface, shared across live views.
export const readingDeskAnchor={x:2.4,y:2.8};
