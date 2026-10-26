import type {AssetBatch} from '../office/assets.ts';
import {project} from '../office/geometry.ts';
import {connectedFloorBase,roomArchitecture} from '../office/architecture.ts';
import {drawSprite,type FurnitureJob} from '../office/sprites.ts';
import type {FloorRoomId} from '../office/world.ts';
import {rooms,floorBounds,elevator,wallsFor,tripTo,tripPosition,type Trip} from './layout.ts';
import {registered} from './assets.ts';
export type View={focus:string;target:string;people:boolean;paths:boolean;zoom:number;pan:{x:number;y:number};trip:Trip|null;distance:number;time:number};
export function paintProposal(ctx:CanvasRenderingContext2D,width:number,height:number,batch:AssetBatch,view:View){
 ctx.clearRect(0,0,width,height);ctx.fillStyle='#e8edf2';ctx.fillRect(0,0,width,height);
 const visible=view.focus==='all'?rooms:rooms.filter(r=>r.id===view.focus),selected=rooms.find(r=>r.id===view.target)!;
 const b=view.focus==='all'?floorBounds:{x:visible[0].origin.x-.65,y:visible[0].origin.y-.65,width:visible[0].size[0]+1.3,height:visible[0].size[1]+1.5};
 const corners=[project({x:b.x,y:b.y,z:2.2},1),project({x:b.x+b.width,y:b.y},1),project({x:b.x,y:b.y+b.height},1),project({x:b.x+b.width,y:b.y+b.height,z:-.2},1)];
 const minX=Math.min(...corners.map(p=>p.x)),maxX=Math.max(...corners.map(p=>p.x)),minY=Math.min(...corners.map(p=>p.y)),maxY=Math.max(...corners.map(p=>p.y));
 const padding=width<500?26:52,unit=Math.min((width-padding*2)/(maxX-minX),(height-padding*2)/(maxY-minY))*view.zoom;
 const origin={x:width/2-(maxX+minX)*unit/2+view.pan.x,y:height/2-(maxY+minY)*unit/2+view.pan.y};
 const p=(x:number,y:number,z=0)=>{const q=project({x,y,z},unit);return{x:origin.x+q.x,y:origin.y+q.y};};
 connectedFloorBase(ctx,batch,p,floorBounds,false);
 const jobs:FurnitureJob[]=[],actors:{room:string;station:string;pose:string;x:number;y:number;seated:boolean}[]=[];
 const renderedRooms=[];
 for(const r of visible){
  jobs.push(...roomArchitecture(ctx,batch,p,{id:r.id as FloorRoomId,x:r.origin.x,y:r.origin.y,width:r.size[0],height:r.size[1]},wallsFor(r)));
  if(r.id===view.target){
   const {x,y}=r.origin;ctx.beginPath();[p(x,y),p(x+r.size[0],y),p(x+r.size[0],y+r.size[1]),p(x,y+r.size[1])].forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.strokeStyle='#336ab1';ctx.lineWidth=2;ctx.stroke();
  }
  renderedRooms.push({id:r.id,origin:r.origin,size:r.size,items:r.items.map(i=>({id:i.id,x:i.x+r.origin.x,y:i.y+r.origin.y}))});
  for(const item of r.items){
   const sprite=registered(batch.sprites.get(item.key)!,item.pivot),at=p(r.origin.x+item.x,r.origin.y+item.y);at.x+=(item.dx??0)*unit;at.y+=(item.dy??0)*unit;
   jobs.push({depth:r.origin.x+r.origin.y+(item.depth??item.x+item.y),draw:()=>{drawSprite(ctx,sprite,at,unit*(item.scale??1),item.flip);}});
  }
  if(view.people)for(const [i,s]of r.stations.slice(0,2).entries()){
   const travelling=i===0&&view.trip?.room===r.id&&view.distance<view.trip.length;
   if(travelling)continue;
   const species=i?'rabbit':'cat',rear=s.facing==='ne'||s.facing==='nw',pose=s.pose==='stand'?'idle-'+(rear?'back':'front'):s.pose==='sit'?'sit':s.pose+'-0',sprite=batch.sprites.get(`characters/${species}/${pose}-v3`)!;
   const desk=r.items.find(item=>item.id===s.id),owner=r.items.find(item=>item.id===s.owner),seated=s.pose!=='stand';
   const depth=r.origin.x+r.origin.y+(seated?Math.max(s.at.x+s.at.y,desk?.depth??0,owner?.depth??0)+.1:s.at.x+s.at.y);
   jobs.push({depth,draw:()=>{const at=p(r.origin.x+s.at.x,r.origin.y+s.at.y);at.x+=(s.dx??0)*unit;at.y+=(s.dy??0)*unit;const flip=['se','ne'].includes(s.facing)!==['se','ne'].includes(sprite.asset.nativeFacing??'se');drawSprite(ctx,sprite,at,unit,flip);actors.push({room:r.id,station:s.id,pose,x:r.origin.x+s.at.x,y:r.origin.y+s.at.y,seated});}});
  }
 }
 if(view.focus==='all'){
  const sprite=batch.sprites.get('floor/elevator-entry-v1')!;jobs.push({depth:elevator.x+elevator.y,draw:()=>{drawSprite(ctx,sprite,p(elevator.x,elevator.y),unit);}});
 }
 const trip=view.trip??tripTo(selected.id);
 if(view.paths){
  ctx.beginPath();trip.path.forEach((q,i)=>{const a=p(q.x,q.y);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y);});ctx.strokeStyle='#336ab1';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.stroke();ctx.setLineDash([]);
  const last=trip.path.at(-1)!,at=p(last.x,last.y);ctx.fillStyle='#336ab1';ctx.beginPath();ctx.arc(at.x,at.y,4,0,Math.PI*2);ctx.fill();
 }
 if(view.people&&view.trip&&view.distance<view.trip.length){
  const at=tripPosition(view.trip,view.distance),rear=at.facing==='ne'||at.facing==='nw',pose=`walk-${rear?'back':'front'}-${Math.floor(view.time/115)%4}`,sprite=batch.sprites.get(`characters/cat/${pose}-v3`)!;
  jobs.push({depth:at.x+at.y,draw:()=>{drawSprite(ctx,sprite,p(at.x,at.y),unit,['se','ne'].includes(at.facing)!==['se','ne'].includes(sprite.asset.nativeFacing??'se'));actors.push({room:view.trip!.room,station:'moving',pose,x:at.x,y:at.y,seated:false});}});
 }
 jobs.sort((a,b)=>a.depth-b.depth).forEach(j=>j.draw());
 const labels=[];
 for(const r of visible){
  const at=p(r.origin.x+r.size[0]/2,r.origin.y+r.size[1]+.45),index=rooms.indexOf(r)+1,text=view.focus==='all'&&width<700?String(index):r.name;
  ctx.font=`600 ${view.focus==='all'?12:14}px "Malgun Gothic",sans-serif`;const tw=ctx.measureText(text).width,box={x:at.x-tw/2-8,y:at.y-11,width:tw+16,height:24};
  if(box.x+box.width<0||box.x>width||box.y+24<0||box.y>height)continue;
  ctx.fillStyle=r.id===view.target?'#e4edf8':'#ffffffee';ctx.beginPath();ctx.roundRect(box.x,box.y,box.width,24,4);ctx.fill();ctx.fillStyle=r.id===view.target?'#285d9d':'#243243';ctx.textAlign='center';ctx.fillText(text,at.x,at.y+5);ctx.textAlign='left';labels.push({id:r.id,...box});
 }
 return{rooms:renderedRooms,actors,labels,camera:{unit,origin,zoom:view.zoom},target:view.target,focus:view.focus,assetErrors:batch.errors.size,trip:{room:trip.room,length:trip.length,distance:view.distance,arrived:view.trip?view.distance>=trip.length:false},doors:visible.map(r=>({room:r.id,x:r.origin.x+1.2,y:r.origin.y+r.size[1],width:1.6}))};
}
