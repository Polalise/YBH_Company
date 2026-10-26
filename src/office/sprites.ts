import type {Sprite,AssetBatch} from './assets.ts';
import type {Point,Rect} from './geometry.ts';
import {COS30,project} from './geometry.ts';
import {interactionSeat,interactionSeatFor} from './world.ts';
import {readingDeskAnchor} from './floor-plan.ts';
// Heights measured against the visible seat surfaces, in world units.
export function seatedOffset(room:string):Point {
  return room==='reading'?{x:.04,y:-.12}:room==='editing'?{x:.06,y:-.25}:room==='lounge'?{x:-.08,y:-.23}:{x:0,y:0};
}
export type FurnitureJob={depth:number;draw:()=>void};
export function drawSprite(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number,flip=false):Rect{
  const factor=unit/(s.resolution==='1x'?64:128),r=s.crop,b=s.asset.bounds,p=s.asset.pivot;
  ctx.save();ctx.translate(at.x,at.y);if(flip)ctx.scale(-1,1);ctx.drawImage(s.image,r.x,r.y,r.w,r.h,-s.pivot[0]*factor,-s.pivot[1]*factor,r.w*factor,r.h*factor);ctx.restore();
  return {x:at.x+(flip?p[0]-b.left-b.width:b.left-p[0])*unit/256,y:at.y+(b.top-p[1])*unit/256,width:b.width*unit/256,height:b.height*unit/256};
}
function tight(ctx:CanvasRenderingContext2D,s:Sprite,rect:Rect){
  const d=s.resolution==='1x'?4:2,b=s.asset.bounds;
  ctx.drawImage(s.image,s.crop.x+b.left/d,s.crop.y+b.top/d,b.width/d,b.height/d,rect.x,rect.y,rect.width,rect.height);
}
// Measured contacts in the normalized 1536x1024 search-room assembly.
// These follow its pivot/scale, rather than adding a detached room-wide shadow.
const searchContacts=[
  {x:330,y:618,rx:132,ry:18,angle:-.45}, // kiosk plinth
  {x:509,y:620,rx:17,ry:8,angle:0}, // chair foot
  {x:605,y:370,rx:35,ry:10,angle:0}, // rear floor planter
  {x:805,y:382,rx:23,ry:9,angle:0},
  {x:1050,y:470,rx:65,ry:13,angle:.4},
  {x:1308,y:561,rx:27,ry:10,angle:0}, // shelf base
  {x:649,y:787,rx:23,ry:10,angle:0},
  {x:860,y:892,rx:24,ry:10,angle:0},
  {x:1253,y:747,rx:22,ry:9,angle:0}, // desk feet
];
function searchGrounding(ctx:CanvasRenderingContext2D,s:Sprite,at:Point,unit:number){
  ctx.save();ctx.translate(at.x,at.y);ctx.scale(unit/256,unit/256);
  for(const contact of searchContacts){
    ctx.save();ctx.translate(contact.x-s.asset.pivot[0],contact.y-s.asset.pivot[1]);ctx.rotate(contact.angle);ctx.scale(contact.rx,contact.ry);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#8b64384d');shade.addColorStop(.45,'#8b64382b');shade.addColorStop(1,'#8b643800');
    ctx.fillStyle=shade;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  ctx.restore();
}
// Production-safe standing layout. No unapproved seating mask is used here.
export function drawLibraryRoom(ctx:CanvasRenderingContext2D,batch:AssetBatch,origin:Point,unit:number):boolean{
  const jobs=rasterRoom(ctx,batch,origin,unit,'reading',0);if(!jobs)return false;
  jobs.sort((a,b)=>a.depth-b.depth).forEach(job=>job.draw());return true;
}
export function rasterRoom(ctx:CanvasRenderingContext2D,batch:AssetBatch,origin:Point,unit:number,room:string,depthOffset:number,architecture=true):FurnitureJob[]|null{
  const keys=['architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2'];
  if(architecture&&keys.some(k=>!batch.sprites.has(k)))return null;
  const jobs:FurnitureJob[]=[];
  if(architecture){
  tight(ctx,batch.sprites.get(keys[0])!,{x:origin.x-4*COS30*unit,y:origin.y,width:8*COS30*unit,height:4*unit});
  // Split each wall into narrow vertical slices: each slice has its own floor
  // depth. The original alpha silhouette is preserved, including rounded ends.
  for(const [i,x]of [[1,origin.x-4*COS30*unit],[2,origin.x]]){
    const rect={x,y:origin.y-.9*unit,width:4*COS30*unit,height:2.9*unit};
    for(let n=0;n<32;n++){
      const dpr=ctx.getTransform().a,left=Math.round((rect.x+rect.width*n/32)*dpr)/dpr,right=Math.round((rect.x+rect.width*(n+1)/32)*dpr)/dpr,w=right-left;
      jobs.push({depth:depthOffset+(i===1?4-(n+.5)/8:(n+.5)/8),draw:()=>{
        const sprite=batch.sprites.get(keys[i])!,d=sprite.resolution==='1x'?4:2,b=sprite.asset.bounds,f=(left-rect.x)/rect.width;
        ctx.drawImage(sprite.image,sprite.crop.x+(b.left+b.width*f)/d,sprite.crop.y+b.top/d,b.width*w/rect.width/d,b.height/d,left,rect.y,w,rect.height);
      }});
    }
  }
  }
  const p=(x:number,y:number)=>{const q=project({x,y},unit);return{x:origin.x+q.x,y:origin.y+q.y};};
  if(room!=='reading'&&room!=='editing'){
    const assembly=batch.sprites.get(`rooms/${room}/assembly-v3`);if(!assembly)return null;
    const at=p(interactionSeat.x,interactionSeat.y);
    // Ground contacts belong on the floor, before furniture and actor depth jobs.
    if(room==='searching')searchGrounding(ctx,assembly,at,unit);
    // Sort the intact transparent assembly before its occupant and after actors
    // in the rear corridor. Never repaint a strip through a seated body.
    jobs.push({depth:depthOffset+interactionSeat.x+interactionSeat.y-.01,draw:()=>{drawSprite(ctx,assembly,at,unit);}});
    return jobs;
  }
  const draw=(name:string,at:Point,depth:number)=>{const sprite=batch.sprites.get('furniture/'+name+'-v1');if(sprite)jobs.push({depth:depthOffset+depth,draw:()=>{drawSprite(ctx,sprite,at,unit);}});};
  draw(room==='reading'?'low-bookcase':'low-cabinet',p(.7,2.8),3.5);draw('plant',p(3.6,.8),4.4);
  const registeredReading=room==='reading'&&!architecture;
  const desk=registeredReading?p(readingDeskAnchor.x,readingDeskAnchor.y):p(3,2.2),k=unit/64;
  draw(room==='reading'?'reading-chair-se':'task-chair-se',p(interactionSeatFor(room).x,interactionSeatFor(room).y),3.99);
  // Each desk/prop assembly is one depth item: the monitor never sorts behind its own table.
  const start=jobs.length;
  draw(room==='reading'?'reading-desk':'developer-desk',desk,5.2);
  draw(room==='reading'?'desk-lamp':'monitor',{x:desk.x+20*k,y:desk.y-(registeredReading?72:88)*k},5.2);
  draw(room==='reading'?'open-book':'keyboard-mouse',{x:desk.x-25*k,y:desk.y-(registeredReading?56:70)*k},5.2);
  const table=jobs.splice(start);
  const tableDepth=registeredReading?interactionSeatFor(room).x+interactionSeatFor(room).y-.005:5.2;
  jobs.push({depth:depthOffset+tableDepth,draw:()=>{
    if(registeredReading){ctx.save();ctx.fillStyle='#8b64382b';ctx.beginPath();ctx.ellipse(desk.x,desk.y-unit*.12,unit*.65,unit*.15,0,0,Math.PI*2);ctx.fill();ctx.restore();}
    table.forEach(j=>j.draw());
  }});
  return jobs;
}
