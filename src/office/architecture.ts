import type {AssetBatch,Sprite} from './assets.ts';
import {project,type Point,type Rect} from './geometry.ts';
import {drawSprite,type FurnitureJob} from './sprites.ts';
import {roomWallSegments,floorElevator,centralSeats,centralTable,type WallSegment} from './floor-plan.ts';
import type {FloorRoomId} from './world.ts';

type Projection=(x:number,y:number,z?:number)=>Point;
export const floorKey=(id:string)=>'floor/'+id;
export const connectedAssetKeys=[
 'wall-axis-ne-v1','wall-axis-nw-v1','doorway-axis-ne-v1','doorway-axis-nw-v1','corner-wall-v1',
 'cream-corridor-tile-v1','oak-room-floor-v1','outer-plinth-corner-v1','elevator-entry-v1',
 'central-round-table-v3','meeting-chair-front-v1','meeting-chair-back-v1','long-workbench-v1',
].map(floorKey);
export function connectedKeysForRooms(rooms:string[],overview:boolean){
 const ids=['wall-axis-ne-v1','wall-axis-nw-v1','cream-corridor-tile-v1','oak-room-floor-v1'];
 if(overview)ids.push('outer-plinth-corner-v1','elevator-entry-v1');
 if(rooms.some(id=>['reading','editing','production','searching','input','lounge','quota'].includes(id)))ids.push('doorway-axis-ne-v1','doorway-axis-nw-v1');
 if(rooms.includes('meeting'))ids.push('central-round-table-v3','meeting-chair-front-v1','meeting-chair-back-v1');
 if(rooms.includes('reading'))ids.push('long-workbench-v1');
 return ids.map(floorKey);
}
function polygon(ctx:CanvasRenderingContext2D,points:Point[],fill:string){
 ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function imageBox(s:Sprite){const d=s.resolution==='1x'?4:2,b=s.asset.bounds;return{x:b.left/d,y:b.top/d,width:b.width/d,height:b.height/d};}
// Map an authored material onto an exact architectural plane. The clip is the
// mathematical wall/floor surface, not a fabricated silhouette of a character.
function mapped(ctx:CanvasRenderingContext2D,s:Sprite,source:[Point,Point,Point],dest:[Point,Point,Point],clip:Point[]){
 const [u,v,w]=source,[p,q,r]=dest,ux=v.x-u.x,uy=v.y-u.y,vx=w.x-u.x,vy=w.y-u.y,det=ux*vy-uy*vx;
 if(Math.abs(det)<.001)return;
 const a=((q.x-p.x)*vy-(r.x-p.x)*uy)/det,c=((r.x-p.x)*ux-(q.x-p.x)*vx)/det;
 const b=((q.y-p.y)*vy-(r.y-p.y)*uy)/det,d=((r.y-p.y)*ux-(q.y-p.y)*vx)/det;
 ctx.save();ctx.beginPath();clip.forEach((pt,i)=>i?ctx.lineTo(pt.x,pt.y):ctx.moveTo(pt.x,pt.y));ctx.closePath();ctx.clip();
 ctx.transform(a,b,c,d,p.x-a*u.x-c*u.y,p.y-b*u.x-d*u.y);
 // The clipped plane uses only this source parallelogram. Restrict sampling
 // to its bounds instead of repeatedly transforming the entire source raster.
 // An integer border keeps filtering neighbours available along the clip edge.
 const fourth={x:v.x+w.x-u.x,y:v.y+w.y-u.y};
 const left=Math.max(0,Math.floor(Math.min(u.x,v.x,w.x,fourth.x))-2),top=Math.max(0,Math.floor(Math.min(u.y,v.y,w.y,fourth.y))-2);
 const right=Math.min(s.crop.w,Math.ceil(Math.max(u.x,v.x,w.x,fourth.x))+2),bottom=Math.min(s.crop.h,Math.ceil(Math.max(u.y,v.y,w.y,fourth.y))+2);
 if(right>left&&bottom>top)ctx.drawImage(s.image,s.crop.x+left,s.crop.y+top,right-left,bottom-top,left,top,right-left,bottom-top);ctx.restore();
}
function materialPatch(ctx:CanvasRenderingContext2D,s:Sprite|undefined,points:[Point,Point,Point,Point],base:string,wood=false){
 polygon(ctx,points,base);if(!s)return;
 const b=imageBox(s),x=b.x+b.width*(wood ? .43 : .46),y=b.y+b.height*(wood ? .37 : .45),w=b.width*.07,h=b.height*.07;
 mapped(ctx,s,[{x,y},{x:x+w,y},{x,y:y+h}],[points[0],points[1],points[3]],points);
}
// A measured furniture extension needs exact planar dimensions. Reuse the
// authored desk's wood pixels, as walls/floors reuse authored material planes.
// The keyboard remains its original independent PNG; no character is stretched.
export function keyboardTray(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,desk:Point,unit:number){
 const c={x:desk.x-1.3*unit,y:desk.y-1.28*unit},a={x:.55*.8660254*unit,y:.55*.5*unit},b={x:-.28*.8660254*unit,y:.28*.5*unit};
 const q=(u:number,v:number)=>({x:c.x+a.x*u+b.x*v,y:c.y+a.y*u+b.y*v});
 const points:[Point,Point,Point,Point]=[q(-1,-1),q(1,-1),q(1,1),q(-1,1)],low=(p:Point)=>({x:p.x,y:p.y+.055*unit});
 ctx.save();ctx.strokeStyle='#59616a';ctx.lineWidth=.065*unit;
 for(const v of [-.7,.7]){const at=q(.7,v);ctx.beginPath();ctx.moveTo(at.x,at.y);ctx.lineTo(at.x+.6*unit,at.y-.1*unit);ctx.stroke();}
 materialPatch(ctx,batch?.sprites.get('furniture/developer-desk-v1'),[points[3],points[2],low(points[2]),low(points[3])],'#bd8e5d',true);
 materialPatch(ctx,batch?.sprites.get('furniture/developer-desk-v1'),[points[1],points[2],low(points[2]),low(points[1])],'#bd8e5d',true);
 materialPatch(ctx,batch?.sprites.get('furniture/developer-desk-v1'),points,'#e3bb87',true);ctx.restore();
}
export function texturedFloor(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,p:Projection,rect:Rect,oak:boolean){
 const {x,y,width:w,height:h}=rect,pts=[p(x,y),p(x+w,y),p(x+w,y+h),p(x,y+h)];
 polygon(ctx,pts,oak?'#e6c698':'#f0e6d6');
 const s=batch?.sprites.get(floorKey(oak?'oak-room-floor-v1':'cream-corridor-tile-v1'));if(!s)return;
 const b=imageBox(s),src:[Point,Point,Point]=[{x:b.x+b.width/2,y:b.y+b.height*.015},{x:b.x+b.width*.985,y:b.y+b.height*.475},{x:b.x+b.width*.015,y:b.y+b.height*.475}];
 mapped(ctx,s,src,[pts[0],pts[1],pts[3]],pts);
}
export function connectedFloorBase(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,p:Projection,bounds:Rect,overview:boolean){
 const {x,y,width:w,height:h}=bounds;
 const wood=batch?.sprites.get(floorKey('outer-plinth-corner-v1'));
 const low=(x:number,y:number)=>p(x,y,-.18);
 materialPatch(ctx,wood,[p(x,y+h),p(x+w,y+h),low(x+w,y+h),low(x,y+h)],'#bd8d57',true);
 materialPatch(ctx,wood,[p(x+w,y+h),p(x+w,y),low(x+w,y),low(x+w,y+h)],'#c99d68',true);
 // Use short repeatable surfaces, not a stretched image of an entire office.
 for(let yy=y;yy<y+h;yy+=4)for(let xx=x;xx<x+w;xx+=4)texturedFloor(ctx,batch,p,{x:xx,y:yy,width:Math.min(4,x+w-xx),height:Math.min(4,y+h-yy)},false);
 if(overview){
  // Entrance remains architectural scenery, with no invented receptionist actor.
  const s=batch?.sprites.get(floorKey('elevator-entry-v1'));
  if(s)drawSprite(ctx,s,p(floorElevator.x,floorElevator.y),Math.hypot(p(1,0).x-p(0,0).x,p(1,0).y-p(0,0).y));
 }
}
export function roomArchitecture(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,p:Projection,room:Rect&{id:FloorRoomId},wallOverride?:WallSegment[]):FurnitureJob[]{
 texturedFloor(ctx,batch,p,room,true);
 const jobs:FurnitureJob[]=[];
 const walls=wallOverride??roomWallSegments(room);
 for(const wall of walls){
  const count=Math.ceil(wall.length/.4);
  for(let i=0;i<count;i++){
   const start=wall.length*i/count,end=wall.length*(i+1)/count;
   const x=room.x+wall.x+(wall.axis==='x'?start:0),y=room.y+wall.y+(wall.axis==='y'?start:0);
   const xx=room.x+wall.x+(wall.axis==='x'?end:0),yy=room.y+wall.y+(wall.axis==='y'?end:0),z=wall.height;
   jobs.push({depth:(x+y+xx+yy)/2,draw:()=>{
    const axis=wall.axis==='x'?'wall-axis-nw-v1':'wall-axis-ne-v1',s=batch?.sprites.get(floorKey(axis));
    materialPatch(ctx,s,[p(x,y),p(xx,yy),p(xx,yy,z),p(x,y,z)],wall.axis==='x'?'#eee4d4':'#f6eddd');
    materialPatch(ctx,batch?.sprites.get(floorKey('oak-room-floor-v1')),[p(x,y),p(xx,yy),p(xx,yy,.1),p(x,y,.1)],'#c79c66',true);
    const dx=wall.axis==='y'?.1:0,dy=wall.axis==='x'?.1:0;
    polygon(ctx,[p(x,y,z),p(xx,yy,z),p(xx+dx,yy+dy,z),p(x+dx,y+dy,z)],'#fff7e8');
   }});
  }
 }
 // Jambs are derived from the same gaps as physical walls, rather than placed
 // as a picture of a door through which the pathfinder could walk arbitrarily.
 for(const wall of walls){
  const siblings=walls.filter(s=>s!==wall&&s.axis===wall.axis&&(s.axis==='x'?s.y===wall.y:s.x===wall.x));
  if(!siblings.length)continue;
  const coordinate=wall.axis==='x'?wall.x:wall.y;
  const hasLater=siblings.some(s=>(s.axis==='x'?s.x:s.y)>coordinate);
  const hasEarlier=siblings.some(s=>(s.axis==='x'?s.x:s.y)<coordinate);
  const at=hasLater?wall.length:hasEarlier?0:null;if(at===null)continue;
  const x=room.x+wall.x+(wall.axis==='x'?at:0),y=room.y+wall.y+(wall.axis==='y'?at:0);
  jobs.push({depth:x+y,draw:()=>{
   const s=batch?.sprites.get(floorKey(wall.axis==='x'?'doorway-axis-nw-v1':'doorway-axis-ne-v1'));
   materialPatch(ctx,s,[p(x-.07,y-.07),p(x+.07,y-.07),p(x+.07,y-.07,.85),p(x-.07,y-.07,.85)],'#be905d',true);
   materialPatch(ctx,s,[p(x+.07,y-.07),p(x+.07,y+.07),p(x+.07,y+.07,.85),p(x+.07,y-.07,.85)],'#b38553',true);
   polygon(ctx,[p(x-.07,y-.07,.85),p(x+.07,y-.07,.85),p(x+.07,y+.07,.85),p(x-.07,y+.07,.85)],'#d6ae7b');
  }});
 }
 return jobs;
}
export function extraFloorFurniture(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,origin:Point,unit:number,room:string,depthOffset:number):FurnitureJob[]{
 const jobs:FurnitureJob[]=[],p=(x:number,y:number)=>{const q=project({x,y},unit);return{x:origin.x+q.x,y:origin.y+q.y};};
 const sprite=(id:string,x:number,y:number,depth=x+y,flip=false)=>{const s=batch?.sprites.get(floorKey(id));if(s)jobs.push({depth:depthOffset+depth,draw:()=>{drawSprite(ctx,s,p(x,y),unit,flip);}});};
 if(room==='meeting'){
  for(const [i,seat]of centralSeats.entries())sprite(i<2?'meeting-chair-front-v1':'meeting-chair-back-v1',seat.x,seat.y,seat.x+seat.y-.02,i===0||i===3);
  const table=batch?.sprites.get(floorKey('central-round-table-v3'));
  if(table)jobs.push({depth:depthOffset+centralTable.x+centralTable.y,draw:()=>{
   const at=p(centralTable.x,centralTable.y);ctx.save();ctx.translate(at.x,at.y);ctx.scale(1,.8);
   // The new short-legged table is registered to the existing chair height.
   // Floor contact stays fixed; the source PNG is unchanged.
   drawSprite(ctx,table,{x:0,y:0},unit);ctx.restore();
  }});
 }else if(room==='reading')sprite('long-workbench-v1',4.45,1.85);
 else if(['editing','production'].includes(room)){
  const desk=p(5.2,2.2),k=unit/64;
  const pieces=[['developer-desk',desk],['monitor',{x:desk.x+20*k,y:desk.y-88*k}],['keyboard-mouse',{x:desk.x-25*k,y:desk.y-70*k}]] as const;
  jobs.push({depth:depthOffset+7.4,draw:()=>{for(const [id,at]of pieces){const s=batch?.sprites.get('furniture/'+id+'-v1');if(s)drawSprite(ctx,s,at,unit);}}});
  // Match the primary desk at (3, 2.2) and its chair at (1.5, 2.5):
  // the same artwork needs the same local offset for the auxiliary desk.
  const chair=batch?.sprites.get('furniture/task-chair-se-v1');if(chair)jobs.push({depth:depthOffset+6.19,draw:()=>{drawSprite(ctx,chair,p(3.7,2.5),unit);}});
 }
 return jobs;
}
