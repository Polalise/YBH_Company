import type {Sprite,AssetBatch} from './assets.ts';
import type {Point,Rect} from './geometry.ts';
import {COS30,project} from './geometry.ts';
import {interactionSeat} from './world.ts';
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
// Production-safe standing layout. No unapproved seating mask is used here.
export function drawLibraryRoom(ctx:CanvasRenderingContext2D,batch:AssetBatch,origin:Point,unit:number):boolean{
  const jobs=rasterRoom(ctx,batch,origin,unit,'reading',0);if(!jobs)return false;
  jobs.sort((a,b)=>a.depth-b.depth).forEach(job=>job.draw());return true;
}
export function rasterRoom(ctx:CanvasRenderingContext2D,batch:AssetBatch,origin:Point,unit:number,room:string,depthOffset:number):FurnitureJob[]|null{
  const keys=['architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2'];
  if(keys.some(k=>!batch.sprites.has(k)))return null;
  tight(ctx,batch.sprites.get(keys[0])!,{x:origin.x-4*COS30*unit,y:origin.y,width:8*COS30*unit,height:4*unit});
  for(const [i,x]of [[1,origin.x-4*COS30*unit],[2,origin.x]])tight(ctx,batch.sprites.get(keys[i])!,{x,y:origin.y-.9*unit,width:4*COS30*unit,height:2.9*unit});
  const p=(x:number,y:number)=>{const q=project({x,y},unit);return{x:origin.x+q.x,y:origin.y+q.y};};
  if(room!=='reading'&&room!=='editing'){
    const assembly=batch.sprites.get(`rooms/${room}/assembly-v3`);if(!assembly)return null;
    const at=p(interactionSeat.x,interactionSeat.y),plane=at.y+((assembly.asset.occlusionY??1024)-assembly.asset.pivot[1])*unit/256;
    drawSprite(ctx,assembly,at,unit);
    return [{depth:depthOffset+3.6,draw:()=>{ctx.save();ctx.beginPath();ctx.rect(-10000,plane,20000,20000);ctx.clip();drawSprite(ctx,assembly,at,unit);ctx.restore();}}];
  }
  const jobs:FurnitureJob[]=[];
  const draw=(name:string,at:Point,depth:number)=>{const sprite=batch.sprites.get('furniture/'+name+'-v1');if(sprite)jobs.push({depth:depthOffset+depth,draw:()=>{drawSprite(ctx,sprite,at,unit);}});};
  draw(room==='reading'?'low-bookcase':'low-cabinet',p(.7,2.8),3.5);draw('plant',p(3.6,.8),4.4);
  const desk=p(3,2.2),k=unit/64;
  draw(room==='reading'?'reading-chair-se':'task-chair-se',{x:desk.x-48*k,y:desk.y-53*k},3);
  // Each desk/prop assembly is one depth item: the monitor never sorts behind its own table.
  const start=jobs.length;
  draw(room==='reading'?'reading-desk':'developer-desk',desk,5.2);
  draw(room==='reading'?'desk-lamp':'monitor',{x:desk.x+20*k,y:desk.y-88*k},5.2);
  draw(room==='reading'?'open-book':'keyboard-mouse',{x:desk.x-25*k,y:desk.y-70*k},5.2);
  const table=jobs.splice(start);
  jobs.push({depth:depthOffset+.5,draw:()=>table.forEach(j=>j.draw())});
  jobs.push({depth:depthOffset+3.6,draw:()=>{ctx.save();ctx.beginPath();ctx.rect(-10000,desk.y-80*k,20000,20000);ctx.clip();table.forEach(j=>j.draw());ctx.restore();}});
  return jobs;
}
