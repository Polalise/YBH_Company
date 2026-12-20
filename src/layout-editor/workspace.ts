import {layoutShape,LAYOUT_FILE_LIMIT} from './validation.ts';
import type {Study} from '../office/room-design.ts';

export const PRESET_LIMIT=5,WORKSPACE_LIMIT=2*1024*1024;
export interface LayoutPreset {id:string;name:string;designs:Study[]}
export interface LayoutWorkspace {version:1;source:string;revision:number;token:string;presets:LayoutPreset[]}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const object=(value:unknown):value is Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
export function presetName(value:unknown):string{
 if(typeof value!=='string'||!value.trim()||value.trim().length>60||/[\p{Cc}\p{Cf}]/u.test(value))throw Error('프리셋 이름은 제어 문자 없이 1~60자로 입력하세요.');
 return value.trim().normalize('NFC');
}
export function workspaceKey(source:string){if(!sha(source))throw Error('공통 원본의 SHA를 확인하지 못했습니다.');return 'devspace:layout-editor:v1:'+source;}
export function readWorkspace(raw:string|null,source:string):LayoutWorkspace{
 workspaceKey(source);
 if(raw===null)return {version:1,source,revision:0,token:'',presets:[]};
 if(new TextEncoder().encode(raw).length>WORKSPACE_LIMIT)throw Error('공유 편집 기록이 너무 큽니다. 현재 초안을 유지합니다.');
 let value:unknown;try{value=JSON.parse(raw);}catch{throw Error('공유 편집 기록이 손상됐습니다. 현재 초안을 유지합니다.');}
 if(!object(value)||Object.keys(value).some(k=>!['version','source','revision','token','presets'].includes(k))||value.version!==1||value.source!==source||!Number.isSafeInteger(value.revision)||Number(value.revision)<1||!uuid(value.token)||!Array.isArray(value.presets)||value.presets.length>PRESET_LIMIT)throw Error('공유 편집 기록의 버전·범위를 확인하지 못했습니다.');
 const ids=new Set<string>(),names=new Set<string>();
 for(const preset of value.presets){
  if(!object(preset)||Object.keys(preset).some(k=>!['id','name','designs'].includes(k))||!uuid(preset.id)||ids.has(preset.id)||presetName(preset.name)!==preset.name||names.has(preset.name as string)||layoutShape(preset.designs).length||new TextEncoder().encode(JSON.stringify(preset.designs)).length>LAYOUT_FILE_LIMIT)throw Error('저장 프리셋의 이름·배치 형식을 확인하지 못했습니다.');
  ids.add(preset.id);names.add(preset.name as string);
 }
 return value as unknown as LayoutWorkspace;
}
export function sameWorkspace(a:LayoutWorkspace,b:LayoutWorkspace){return JSON.stringify(a)===JSON.stringify(b);}
export function nextWorkspace(current:LayoutWorkspace,token:string,presets=current.presets):LayoutWorkspace{
 if(!uuid(token)||current.revision>=Number.MAX_SAFE_INTEGER)throw Error('공유 편집 버전을 갱신하지 못했습니다.');
 const value={...current,revision:current.revision+1,token,presets};
 return readWorkspace(JSON.stringify(value),current.source);
}
export function savePreset(current:LayoutWorkspace,name:unknown,designs:Study[],id:string):LayoutPreset[]{
 const title=presetName(name);if(layoutShape(designs).length)throw Error('잘못된 배치는 프리셋으로 저장하지 않습니다.');
 const prior=current.presets.find(p=>p.name===title);
 if(!prior&&current.presets.length>=PRESET_LIMIT)throw Error('프리셋은 최대 5개입니다. 기존 프리셋을 삭제한 뒤 저장하세요.');
 if(!uuid(id))throw Error('프리셋 식별자를 확인하지 못했습니다.');
 const preset={id:prior?.id??id,name:title,designs:structuredClone(designs)};
 return prior?current.presets.map(p=>p.id===prior.id?preset:p):[...current.presets,preset];
}

export interface LayoutChange {room:string;kind:'items'|'stations'|'obstacles';id:string;field:string;before:string;after:string}
const display=(v:unknown)=>v===undefined?'없음':typeof v==='number'&&!Number.isFinite(v)?'미확인':JSON.stringify(v);
export function layoutChanges(before:Study[],after:Study[],limit=80):{changes:LayoutChange[];total:number;omitted:number}{
 if(layoutShape(before).length||layoutShape(after).length||!Number.isInteger(limit)||limit<1||limit>500)throw Error('변경 비교의 배치 형식을 확인하지 못했습니다.');
 const changes:LayoutChange[]=[];let total=0;
 for(const room of before){const next=after.find(r=>r.id===room.id)!;
  for(const kind of ['items','stations','obstacles'] as const)for(const original of room[kind]){
   const row=next[kind].find(r=>r.id===original.id)!;
   for(const key of new Set([...Object.keys(original),...Object.keys(row)])){
    const a=display((original as unknown as Record<string,unknown>)[key]),b=display((row as unknown as Record<string,unknown>)[key]);
    if(a!==b){total++;if(changes.length<limit)changes.push({room:room.id,kind,id:original.id,field:key,before:a,after:b});}
   }
  }
 }
 return {changes,total,omitted:total-changes.length};
}
