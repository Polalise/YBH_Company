import {studies,free,clear,inspectStudy,route,type Study,type Point} from '../office/room-design.ts';
import {authoredStations,completeStations} from '../office/station-model.ts';
import {contactBinding,propContact} from '../office/contact-rig.ts';
import {deskWorkPose} from '../office/desk-drawing.ts';
import {standingWorkPose} from '../office/action-drawing.ts';
import {workFrame} from '../office/action-cycle.ts';
import type {Asset,AssetBatch,Sprite} from '../office/assets.ts';
import {requiredFootprint,footprintId} from './transforms.ts';
export const LAYOUT_FILE_LIMIT=256*1024;
export type LayoutIssue={room:string;target:string;message:string};
export type Validation={issues:LayoutIssue[];paths:{room:string;station:string;points:Point[]}[];contacts:number;samples:number};
const finite=(n:unknown,min=-100,max=100):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const point=(v:unknown)=>object(v)&&Object.keys(v).every(k=>['x','y'].includes(k))&&finite(v.x)&&finite(v.y);
const same=(a:any,b:any):boolean=>a===b||Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>same(v,b[i]))||object(a)&&object(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
export function layoutShape(value:unknown):LayoutIssue[]{
 const issues:LayoutIssue[]=[],bad=(room:string,target:string,message:string)=>issues.push({room:room.slice(0,80),target:target.slice(0,80),message});
 if(!Array.isArray(value)||value.length!==studies.length)return [{room:'전체',target:'파일',message:'기존 12개 방의 Study 배열을 지정하세요.'}];
 const seen=new Set<string>();
 for(const raw of value){
  if(!object(raw)||typeof raw.id!=='string'){bad('전체','파일','방 형식을 확인하세요.');continue;}
  const base=studies.find(r=>r.id===raw.id),room=raw.id;if(!base||seen.has(room)){bad(room,'방','알 수 없거나 중복된 방입니다.');continue;}seen.add(room);
  if(Object.keys(raw).some(k=>!['id','name','intent','size','items','obstacles','stations','entry','notes'].includes(k)))bad(room,'방','지원하지 않는 방 필드입니다.');
  for(const k of ['name','intent','size','entry','notes'] as const)if(!same(raw[k],base[k]))bad(room,k,'방 크기·출입구·설명은 첫 편집 범위에서 고정입니다.');
  for(const kind of ['items','obstacles','stations'] as const){
   if(!Array.isArray(raw[kind])||raw[kind].length!==base[kind].length){bad(room,kind,'기존 항목 수와 식별자를 유지하세요.');continue;}
   const ids=new Set<string>();
   for(const entry of raw[kind]){
    if(!object(entry)||typeof entry.id!=='string'){bad(room,kind,'항목 형식을 확인하세요.');continue;}const original=(base[kind] as {id:string}[]).find(e=>e.id===entry.id) as Record<string,any>|undefined;
    if(!original||ids.has(entry.id)){bad(room,entry.id,'알 수 없거나 중복된 항목입니다.');continue;}ids.add(entry.id);
    if(kind==='items'){
     if(Object.keys(entry).some(k=>!['id','key','role','x','y','dx','dy','scale','flip','depth','support','pivot'].includes(k)))bad(room,entry.id,'지원하지 않는 가구 필드입니다.');
     if((entry.scale??1)!==(original.scale??1))bad(room,entry.id,'에셋 등록 배율은 고정입니다.');
     for(const k of ['key','role','support','pivot'])if(!same(entry[k],original[k]))bad(room,entry.id,'에셋·역할·지지대·원본 pivot은 고정입니다.');
     if(!finite(entry.x,0,base.size[0])||!finite(entry.y,0,base.size[1])||['dx','dy'].some(k=>entry[k]!==undefined&&!finite(entry[k],-4,4))||entry.scale!==undefined&&!finite(entry.scale,.1,2)||entry.depth!==undefined&&!finite(entry.depth,-20,40)||entry.flip!==undefined&&typeof entry.flip!=='boolean')bad(room,entry.id,'가구 위치·배율·오프셋·방향 값을 확인하세요.');
    }else if(kind==='obstacles'){
     if(Object.keys(entry).some(k=>!['id','x','y','width','height'].includes(k))||!finite(entry.x,0,base.size[0])||!finite(entry.y,0,base.size[1])||!finite(entry.width,.05,base.size[0])||!finite(entry.height,.05,base.size[1]))bad(room,entry.id,'점유 영역의 위치·크기를 확인하세요.');
    }else{
     if(Object.keys(entry).some(k=>!['id','label','at','approach','owner','pose','facing','dx','dy'].includes(k))||entry.label!==original.label||entry.pose!==original.pose||!point(entry.at)||!point(entry.approach)||!['type','read','sit','stand'].includes(entry.pose)||!['ne','nw','se','sw'].includes(entry.facing)||entry.owner!==undefined&&typeof entry.owner!=='string'||['dx','dy'].some(k=>entry[k]!==undefined&&!finite(entry[k],-4,4)))bad(room,entry.id,'자리·접근점·소유자·자세·방향을 확인하세요.');
    }
   }
  }
 }
 return issues;
}
export function validateLayout(value:unknown,assets:Asset[]):Validation{
 const result:Validation={issues:layoutShape(value),paths:[],contacts:0,samples:0};if(result.issues.length)return result;
 const designs=value as Study[],batch:AssetBatch={sprites:new Map(assets.map(asset=>[asset.key,{asset} as Sprite])),errors:new Map()},add=(r:Study,target:string,message:string)=>result.issues.push({room:r.id,target,message});
 const deskBodies=[...batch.sprites.values()].filter(s=>/\/desk-body-v3$/.test(s.asset.key)),standingBodies=[...batch.sprites.values()].filter(s=>/\/work-body-v3$/.test(s.asset.key));
 if(deskBodies.length!==16||standingBodies.length!==16){result.issues.push({room:'전체',target:'카탈로그',message:'16종 접점 메타데이터가 준비되지 않았습니다.'});return result;}
 const p=(x:number,y:number)=>({x:(x-y)*Math.sqrt(3)/2,y:(x+y)/2});
 const seatKeys=new Set(studies.flatMap(r=>r.stations.filter(s=>s.owner).map(s=>r.items.find(i=>i.id===s.owner)!.key)));
 for(const r of designs){
  let geometryOK=true;const fail=(target:string,message:string)=>{geometryOK=false;add(r,target,message);};
  if(!free(r,r.entry))fail('entry','입구가 점유 영역에 막혔습니다.');
  for(const item of r.items){const required=requiredFootprint(r,item);if(!required)continue;const box=r.obstacles.find(o=>o.id===footprintId(item))!,original=studies.find(b=>b.id===r.id)!.items.find(i=>i.id===item.id)!;
   if(!box||box.x>required.x+1e-6||box.y>required.y+1e-6||box.x+box.width<required.x+required.width-1e-6||box.y+box.height<required.y+required.height-1e-6)fail(item.id,'점유 영역이 이동·반전·배율을 적용한 가구 영역을 포함해야 합니다.');
   const depth=(original.depth??original.x+original.y)+item.x+item.y-original.x-original.y;if(Math.abs((item.depth??item.x+item.y)-depth)>1e-6)fail(item.id,'바닥 가구의 깊이는 원본 등록과 이동량을 유지해야 합니다.');
   if((item.dx??0)!==(original.dx??0)||(item.dy??0)!==(original.dy??0))fail(item.id,'바닥 가구의 화면 등록 오프셋은 고정입니다. 위치는 x/y로 조정하세요.');
  }
  const owners=new Set<string>();
  for(const s of r.stations){
   if(s.owner){const owner=r.items.find(i=>i.id===s.owner);if(!owner||!seatKeys.has(owner.key)||!r.obstacles.some(o=>o.id===s.owner)||owners.has(s.owner)||s.pose==='stand'){fail(s.id,'유효하고 독립적인 좌석 소유자를 지정하세요.');continue;}owners.add(s.owner);
    if(Math.hypot(owner.x-s.at.x,owner.y-s.at.y)>.001)fail(s.id,'좌석과 의자 원점이 떨어졌습니다.');
    if((['sw','ne'].includes(s.facing))!==!!owner.flip)fail(s.id,'자리 방향과 의자 반전이 맞지 않습니다.');
   }else if(s.pose!=='stand')fail(s.id,'서 있는 기물 자리는 stand 자세를 사용하세요.');
   if([s.at,s.approach].some(q=>q.x<.27||q.y<.27||q.x>r.size[0]-.27||q.y>r.size[1]-.27))fail(s.id,'벽과 자리·접근점 사이의 여유가 부족합니다.');
  }
  for(const item of r.items.filter(i=>i.support)){const support=r.items.find(i=>i.id===item.support)!;if(Math.hypot(item.x-support.x,item.y-support.y)>.001)fail(item.id,'소품이 지지 가구의 원점에서 떨어졌습니다.');}
  try{const inspected=inspectStudy(r);for(const path of inspected.paths)result.paths.push({room:r.id,station:path.id,points:[...path.approach,...path.seatConnector]});}catch(error){fail('동선',error instanceof Error?error.message:'점유 영역·접근 경로를 확인하세요.');}
  const portal={x:1.2,y:r.size[1]-.3};if(!free(r,portal))fail('출입문','실제 출입문 안쪽이 막혔습니다.');
  if(geometryOK)for(const s of r.stations)try{route({...r,entry:portal},s.approach);}catch{fail(s.id,'출입문에서 접근점까지 도달할 수 없습니다.');break;}
  if(geometryOK){const reservations=completeStations(r);if(reservations.length!==(r.id==='executing'?6:4))fail('예약 정원','통로 밖 대기 자리를 포함한 기존 표시 정원을 확보할 수 없습니다.');}
  if(!geometryOK)continue;
  for(const st of authoredStations(r)){
   const binding=contactBinding(r.id,st);if(!binding)continue;const contact=propContact({id:r.id,x:0,y:0},st,batch,p,1,r);
   if(!contact){add(r,st.id,'소품의 접점 메타데이터를 찾을 수 없습니다.');continue;}
   const seated=!!st.seat&&['read','type','draw'].includes(st.use||'')&&['ne','nw'].includes(st.facing);
   if(st.seat&&!seated){if(['type','read','draw'].includes(st.use||''))add(r,st.id,'작업석은 기존 뒤쪽 착석 방향을 사용하세요.');continue;}
   const bodies=seated?deskBodies:standingBodies;
   const ground=p(st.seat?.x??st.x,st.seat?.y??st.y),at={x:ground.x+(st.seat?st.dx??0:0),y:ground.y+(st.seat?st.dy??0:0)};
   let reachable=true;
   for(const body of bodies){const flip=['se','ne'].includes(st.facing)!==['se','ne'].includes(body.asset.nativeFacing||'sw');for(let i=0;i<=64;i++){
    const seconds=i*12/64,frame=workFrame(contact.action,contact.action==='monitor'?'view':'operate',seconds),pose=seated?deskWorkPose(body,at,1.25,flip,frame,contact.target):standingWorkPose(body,at,1,flip,frame,contact.target,seconds);result.samples++;
    if(pose.arm.clamped||pose.arm.folded||pose.farArm.clamped||pose.farArm.folded){reachable=false;break;}
   }if(!reachable)break;}
   result.contacts++;if(!reachable)add(r,st.id,'16종 고정 길이 팔이 접점에 닿지 않습니다. 자리·오프셋·소품 방향을 조정하세요.');
  }
 }
 return result;
}
export function parseLayoutFile(text:string,assets:Asset[]){
 if(new TextEncoder().encode(text).length>LAYOUT_FILE_LIMIT)throw Error('배치 파일은 256 KiB 이내여야 합니다.');
 let value:unknown;try{value=JSON.parse(text);}catch{throw Error('JSON 파일을 확인하세요. 기존 초안·미리보기는 유지됩니다.');}
 const report=validateLayout(value,assets);if(report.issues.length)throw Error(report.issues.slice(0,4).map(i=>i.room+'/'+i.target+': '+i.message).join('\n'));return {designs:value as Study[],report};
}
