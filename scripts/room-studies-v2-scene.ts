import {roomStudySet} from './room-study-set.ts';
import {OfficeAssets,type Asset,type Sprite,type AssetBatch} from '../src/office/assets.ts';
import {drawSprite,type FurnitureJob} from '../src/office/sprites.ts';
import {roomArchitecture} from '../src/office/architecture.ts';
import {project} from '../src/office/geometry.ts';
import {studies,inspectStudy,type Point,type Item,type Station} from './room-studies-v2-layout.ts';

type CustomAsset=Asset&{file:string;source:string;sourceSha256:string;sha256:string};
async function customSprites(batch:AssetBatch){
 const data=await fetch('/office-assets/room-studies-v2/catalog.json').then(r=>r.json()) as {assets:CustomAsset[]};
 for(const asset of data.assets){
  const image=new Image();image.src='/'+asset.file.replace(/^public\//,'');await image.decode();
  batch.sprites.set(asset.key,{asset,image,crop:{x:0,y:0,w:image.naturalWidth,h:image.naturalHeight},resolution:'2x',pivot:[asset.pivot[0]/2,asset.pivot[1]/2]});
 }
 return data.assets;
}
function registered(sprite:Sprite,pivot?:[number,number]):Sprite{return pivot?{...sprite,asset:{...sprite.asset,pivot},pivot:[pivot[0]/2,pivot[1]/2]}:sprite;}
function polygon(ctx:CanvasRenderingContext2D,points:Point[],fill:string,stroke?:string){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
export async function renderStudies(studySet=studies){
 const selectedStudies=roomStudySet('v2',studySet);
 const geometry=selectedStudies.map(inspectStudy);
 const existing=[...new Set(selectedStudies.flatMap(r=>r.items.map(p=>p.key)).filter(k=>!k.startsWith('study/')))];
 const characterKeys=['cat','rabbit'].flatMap(species=>['idle-front','idle-back','sit','sit-back','read-0','type-0'].map(p=>`characters/${species}/${p}-v3`));
 const keys=[...existing,...characterKeys,'floor/oak-room-floor-v1','floor/wall-axis-ne-v1','floor/wall-axis-nw-v1'];
 const batch=await new OfficeAssets(undefined,'/office-assets/full-v3').batch(keys,'2x');
 if(batch.errors.size)throw Error(JSON.stringify([...batch.errors]));
 const custom=await customSprites(batch);const reports=[];
 for(const [index,r]of selectedStudies.entries())for(const variant of ['furniture','people','plan']){
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1200;canvas.dataset.room=r.id;canvas.dataset.variant=variant;document.body.append(canvas);
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#faf8f4';ctx.fillRect(0,0,1600,1200);
  ctx.fillStyle='#85745e';ctx.font='500 18px sans-serif';ctx.fillText(`YBH WORKS / ROOM STUDY V2 / ${String(index+1).padStart(2,'0')}`,75,64);
  ctx.fillStyle='#302f2a';ctx.font='600 44px sans-serif';ctx.fillText(r.name,75,127);
  ctx.fillStyle='#716e66';ctx.font='22px sans-serif';ctx.fillText(r.intent,75,170);
  const [width,height]=r.size,unit=Math.min(112,1240/((width+height)*Math.cos(Math.PI/6)),710/((width+height)/2));
  const origin={x:800-(width-height)*Math.cos(Math.PI/6)*unit/2,y:325};
  const p=(x:number,y:number,z=0)=>{const q=project({x,y,z},unit);return{x:origin.x+q.x,y:origin.y+q.y};};
  const jobs:FurnitureJob[]=roomArchitecture(ctx,batch,p,{id:'planning',x:0,y:0,width,height});
  if(variant==='plan'){
   for(const b of r.obstacles){polygon(ctx,[p(b.x,b.y),p(b.x+b.width,b.y),p(b.x+b.width,b.y+b.height),p(b.x,b.y+b.height)],'#8d6f4a20','#8d6f4a77');}
   const g=geometry[index];for(const route of g.paths){const path=[...route.approach,...route.seatConnector];ctx.beginPath();path.forEach((q,i)=>{const a=p(q.x,q.y);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y);});ctx.strokeStyle='#54826b';ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.stroke();ctx.setLineDash([]);}
  }
  const itemBounds:{id:string;key:string;x:number;y:number;width:number;height:number}[]=[];
  function drawItem(item:Item){
   const sprite=registered(batch.sprites.get(item.key)!,item.pivot),at=p(item.x,item.y);at.x+=(item.dx??0)*unit;at.y+=(item.dy??0)*unit;
   const b=drawSprite(ctx,sprite,at,unit*(item.scale??1),item.flip);itemBounds.push({id:item.id,key:item.key,...b});
  }
  for(const item of r.items)jobs.push({depth:item.depth??item.x+item.y,draw:()=>drawItem(item)});
  const actors:{station:string;pose:string;facing:string;nativeFacing:string|undefined;flip:boolean;rect:{x:number;y:number;width:number;height:number}}[]=[];
  if(variant==='people')for(const [i,station]of r.stations.slice(0,2).entries()){
   const species=i?'rabbit':'cat',rear=station.facing==='ne'||station.facing==='nw',pose=station.pose==='stand'?'idle-'+(rear?'back':'front'):rear?'sit-back':station.pose==='sit'?'sit':station.pose+'-0';
   const key=`characters/${species}/${pose}-v3`,sprite=batch.sprites.get(key)!;
   // Seated actors are deliberately after their own tabletop/chair, matching
   // the live renderer. Rear-facing seated poses are not invented from fronts.
   const owner=r.items.find(item=>item.id===station.owner),desk=r.items.find(item=>item.id===station.id);
   const depth=station.pose==='stand'?station.at.x+station.at.y:rear?(owner?.depth??station.at.x+station.at.y)-.01:Math.max(station.at.x+station.at.y,desk?.depth??0,(owner?.depth??0))+.1;
   jobs.push({depth,draw:()=>{
    const at=p(station.at.x,station.at.y);at.x+=(station.dx??0)*unit;at.y+=(station.dy??0)*unit;
    const flip=['se','ne'].includes(station.facing)!==['se','ne'].includes(sprite.asset.nativeFacing??'se');const rect=drawSprite(ctx,sprite,at,unit,flip);actors.push({station:station.id,pose,facing:station.facing,nativeFacing:sprite.asset.nativeFacing,flip,rect});
   }});
  }
  jobs.sort((a,b)=>a.depth-b.depth).forEach(j=>j.draw());
  if(variant==='plan'){
   const entry=p(r.entry.x,r.entry.y);ctx.fillStyle='#35634d';ctx.font='600 20px sans-serif';ctx.fillText('ENTRY',entry.x-20,entry.y+30);
   for(const [i,s]of r.stations.entries()){
    const at=p(s.at.x,s.at.y);ctx.fillStyle='#35634d';ctx.beginPath();ctx.arc(at.x,at.y,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='600 16px sans-serif';ctx.textAlign='center';ctx.fillText(String(i+1),at.x,at.y+6);ctx.textAlign='left';
   }
   ctx.font='18px sans-serif';ctx.fillStyle='#35634d';ctx.fillText(r.stations.map((s,i)=>`${i+1} ${s.label}`).join('  /  '),75,1055);
  }
  ctx.strokeStyle='#ded9cf';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(75,1080);ctx.lineTo(1525,1080);ctx.stroke();
  ctx.fillStyle='#4c5044';ctx.font='500 23px sans-serif';ctx.fillText(r.notes,75,1125);
  ctx.fillStyle='#878278';ctx.font='18px sans-serif';ctx.fillText(variant==='people'?'가상 직원의 작업·착석 접점 예시 · 실제 세션 아님':variant==='plan'?'초록 선: 접근 경로 · 번호: 작업점 · 갈색 면: 제안 충돌 영역':'실제 PNG 합성 · 수정 배치안',75,1160);
  ctx.textAlign='right';ctx.fillText(`${width} × ${height} u / 30°`,1525,1160);ctx.textAlign='left';
  const clipped=itemBounds.filter(b=>b.x<35||b.x+b.width>1565||b.y<205||b.y+b.height>1050);
  reports.push({room:r.id,variant,itemBounds,actors,clipped});
 }
 return{keys:[...new Set([...keys,...custom.map(a=>a.key)])],studies:selectedStudies,geometry,reports,custom};
}
Object.assign(window,{renderStudies});
