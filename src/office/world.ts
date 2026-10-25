import type {Point,Rect} from './geometry.ts';
// Legacy fixed grid for the asset proof and compatibility navigation defaults.
// The live office uses view-specific geometry from layout.ts.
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
export const standingSlots=[.5,1.5,2.5,3.5].map(x=>({x,y:3.75}));
export const interactionSeat={x:1.5,y:1.75};
export function interactionSeatFor(room:string):Point{return room==='reading'||room==='editing'?{x:1.5,y:2.5}:interactionSeat;}
export function roomSlots(room:string):Point[]{return [interactionSeatFor(room),...occupiedSlots.slice(1)];}
export const occupiedSlots=[interactionSeat,...[.5,2.5,3.5].map(x=>({x,y:3.75}))];
export type Obstacle=Rect&{roomId:FloorRoomId};
export const obstacles:Obstacle[]=floorRoomIds.flatMap(roomId=>{
  const r=roomPosition(roomId);
  return [
    {roomId,x:r.x,y:r.y,width:4,height:.2},
    {roomId,x:r.x,y:r.y,width:.2,height:4},
    // Reserve the complete desk/prop envelope, not just the desk's centre.
    {roomId,x:r.x+1.85,y:r.y+.5,width:2.15,height:2.55},
    // Racks/bookcases sit further back than the old generic side cabinet.
    {roomId,x:r.x+.25,y:r.y+.5,width:.85,height:2.4},
  ];
});
export function walkable(p:Point,extra:Point[]=[]):boolean{
  const margin=.22;
  if(p.x<.5||p.x>floorBounds.width-.25||p.y<.5||p.y>floorBounds.height+.5)return false;
  if(obstacles.some(r=>p.x>r.x-margin&&p.x<r.x+r.width+margin&&p.y>r.y-margin&&p.y<r.y+r.height+margin))return false;
  // Rooms have closed rear/left walls; corridor entries use the open front/right edges.
  return !extra.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<.38);
}

// Validate continuous motion, including the short connector from an off-grid
// position after a destination change. Checking only grid endpoints cuts corners.
export function clearSegment(from:Point,to:Point,extra:Point[]=[]):boolean{
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/.025));
  for(let i=0;i<=steps;i++)if(!walkable({x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps},extra))return false;
  return true;
}
