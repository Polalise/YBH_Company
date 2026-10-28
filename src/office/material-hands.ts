import type {AssetBatch} from './assets.ts';
import type {Point} from './geometry.ts';
import type {Species} from './appearance.ts';
import {drawSprite} from './sprites.ts';
import {registeredSprite} from './design-furniture.ts';
import type {solveArm} from './arm-rig.ts';

export function part(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,key:string,at:Point,width:number,angle=0,pivot?:[number,number]){
 const loaded=batch?.sprites.get(key);if(!loaded)return false;
 const sprite=registeredSprite(loaded,pivot);ctx.save();ctx.translate(at.x,at.y);ctx.rotate(angle);drawSprite(ctx,sprite,{x:0,y:0},width*256/sprite.asset.bounds.width);ctx.restore();return true;
}
export function plushArm(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,arm:ReturnType<typeof solveArm>,unit:number){
 for(const [a,b]of [[arm.shoulder,arm.elbow],[arm.elbow,arm.hand]]){
  const angle=Math.atan2(b.y-a.y,b.x-a.x),length=Math.hypot(b.x-a.x,b.y-a.y);
  part(ctx,batch,'parts/sleeve-v1',{x:(a.x+b.x)/2,y:(a.y+b.y)/2},length+unit*.025,angle);
 }
}
export function paw(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,species:Species,at:Point,unit:number,angle:number,kind:'flat'|'grip'='flat'){
 return part(ctx,batch,`parts/${species}-${kind}-v1`,at,unit*(kind==='grip'?.13:.13),angle);
}
// The nib is the pivot of the generated marker, the paw sits .1u behind it.
export const markerGrip=(tip:Point,unit:number,dir=1)=>({x:tip.x-dir*unit*.075,y:tip.y+unit*.075});
export function marker(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,species:Species,tip:Point,unit:number,dir=1){
 ctx.save();ctx.translate(tip.x,tip.y);if(dir<0)ctx.scale(-1,1);part(ctx,batch,`parts/${species}-tool-v1`,{x:0,y:0},unit*.2,-Math.PI/4);ctx.restore();
}
