import type {Point,Rect} from './geometry.ts';
// Stable floor coordinates shared by overview, filtered views, navigation and focus.
export const floorRoomIds=['reading','editing','input','planning','searching','executing','review','testing','meeting','production','lounge','quota'] as const;
export type FloorRoomId=typeof floorRoomIds[number];
export const ROOM_SIZE=4,CORRIDOR_WIDTH=2,ROOM_PITCH=ROOM_SIZE+CORRIDOR_WIDTH;
export const floorBounds={width:ROOM_PITCH*2+ROOM_SIZE,height:ROOM_PITCH*3+ROOM_SIZE};
export function roomPosition(id:string):Point{
  const index=floorRoomIds.indexOf(id as FloorRoomId);
  if(index<0)throw Error('Unknown room: '+id);
  return {x:index%3*ROOM_PITCH,y:Math.floor(index/3)*ROOM_PITCH};
}
export function isRoomView(view:string):view is FloorRoomId{return floorRoomIds.includes(view as FloorRoomId);}
export const standingSlots=[.5,1.5,2.5,3.5].map(x=>({x,y:3.25}));
export const interactionSeat={x:1.5,y:1.75};
export const occupiedSlots=[interactionSeat,...[.5,2.5,3.5].map(x=>({x,y:3.75}))];
export type Obstacle=Rect&{roomId:FloorRoomId};
export const obstacles:Obstacle[]=floorRoomIds.flatMap(roomId=>{
  const r=roomPosition(roomId);
  return [
    {roomId,x:r.x+.15,y:r.y+.15,width:3.7,height:.2},
    {roomId,x:r.x+.15,y:r.y+.15,width:.2,height:2.8},
    {roomId,x:r.x+1.75,y:r.y+.65,width:2,height:2.15},
    {roomId,x:r.x+.35,y:r.y+1.4,width:.65,height:1.55},
  ];
});
export function walkable(p:Point,extra:Point[]=[]):boolean{
  const margin=.12;
  if(p.x<.5||p.x>floorBounds.width-.25||p.y<.5||p.y>floorBounds.height+.5)return false;
  if(obstacles.some(r=>p.x>r.x-margin&&p.x<r.x+r.width+margin&&p.y>r.y-margin&&p.y<r.y+r.height+margin))return false;
  // Rooms have closed rear/left walls; corridor entries use the open front/right edges.
  return !extra.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<.38);
}
