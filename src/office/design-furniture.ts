import type {AssetBatch,Sprite} from './assets.ts';
import {drawSprite,type FurnitureJob} from './sprites.ts';
import type {Point} from './geometry.ts';
import {studies} from '../../scripts/room-studies-v2-layout.ts';
import {keyboardTray} from './architecture.ts';
export const designFor=(id:string)=>studies.find(r=>r.id===id);
export function registeredSprite(sprite:Sprite,pivot?:[number,number]):Sprite{
 const factor=sprite.resolution==='1x'?4:2;
 return pivot?{...sprite,asset:{...sprite.asset,pivot},pivot:[pivot[0]/factor,pivot[1]/factor]}:sprite;
}
// The implementation and proposal consume exactly the same item transforms.
export function contactItems(room:string){
 const items=designFor(room)?.items??[];
 return items.map(item=>item.key==='furniture/keyboard-mouse-v1'&&items.some(owner=>owner.id===item.support&&owner.key==='furniture/developer-desk-v1')?{...item,dx:-1.3,dy:-.98}:item);
}
export function designFurniture(ctx:CanvasRenderingContext2D,batch:AssetBatch|null,p:(x:number,y:number)=>Point,room:{id:string;x:number;y:number},unit:number,contacts=false):FurnitureJob[]{
 const items=contacts?contactItems(room.id):designFor(room.id)?.items??[];
 return items.flatMap(item=>{
  const loaded=batch?.sprites.get(item.key);if(!loaded)return[];
  const sprite=registeredSprite(loaded,item.pivot),at=p(room.x+item.x,room.y+item.y);
  at.x+=(item.dx??0)*unit;at.y+=(item.dy??0)*unit;
  const tray=contacts&&item.key==='furniture/keyboard-mouse-v1'&&items.some(owner=>owner.id===item.support&&owner.key==='furniture/developer-desk-v1');
  return[{depth:room.x+room.y+(item.depth??item.x+item.y),draw:()=>{if(tray)keyboardTray(ctx,batch,p(room.x+item.x,room.y+item.y),unit);drawSprite(ctx,sprite,at,unit*(item.scale??1),item.flip);}}];
 });
}
