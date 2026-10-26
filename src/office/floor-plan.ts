import type {Point,Rect} from './geometry.ts';
import type {FloorRoomId} from './world.ts';

import {rooms as proposedRooms,wallsFor,entrance,elevator} from '../proposal/layout.ts';
import {designFor} from './design-furniture.ts';
export function floorRoomSize(id:FloorRoomId){const [width,height]=designFor(id)!.size;return{width,height};}
export const overviewOrigins=Object.fromEntries(proposedRooms.map(r=>[r.id,r.origin])) as Record<FloorRoomId,Point>;
export const floorEntrance=entrance;
export const floorElevator=elevator;
export type WallSegment=Point&{axis:'x'|'y';length:number;height:number};
type RoomShape=Rect&{id:FloorRoomId};
export function roomWallSegments(room:RoomShape):WallSegment[]{return wallsFor(designFor(room.id)!);}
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
