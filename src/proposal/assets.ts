import {OfficeAssets,type Asset,type AssetBatch,type Sprite} from '../office/assets.ts';
import {rooms} from './layout.ts';
declare global{interface Window{__officeProposalFiles?:Record<string,string>}}
async function json(url:string){const value=window.__officeProposalFiles?.[url];if(value)return JSON.parse(value) as unknown;const response=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('가구 목록을 불러오지 못했습니다.');return response.json() as Promise<unknown>;}
function image(url:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>reject(Error('가구 이미지를 불러오는 시간이 초과됐습니다.')),10000);image.onload=()=>{clearTimeout(timer);image.decode().then(()=>resolve(image),()=>reject(Error('가구 이미지를 읽지 못했습니다.')));};image.onerror=()=>{clearTimeout(timer);reject(Error('가구 이미지를 불러오지 못했습니다. 다시 시도해 주세요.'));};image.src=window.__officeProposalFiles?.[url]??url;});}
export const proposalKeys=[...new Set([
 ...rooms.flatMap(r=>r.items.map(i=>i.key)).filter(k=>!k.startsWith('study/')),
 ...['cat','rabbit'].flatMap(s=>['idle-front','idle-back','sit','read-0','type-0'].map(p=>`characters/${s}/${p}-v3`)),
 ...['front','back'].flatMap(side=>[0,1,2,3].map(n=>`characters/cat/walk-${side}-${n}-v3`)),
 ...['oak-room-floor-v1','cream-corridor-tile-v1','wall-axis-ne-v1','wall-axis-nw-v1','doorway-axis-ne-v1','doorway-axis-nw-v1','outer-plinth-corner-v1','elevator-entry-v1'].map(k=>'floor/'+k),
])];
export async function loadProposalAssets():Promise<AssetBatch>{
 const batch=await new OfficeAssets({json,image},'/office-assets/full-v3').batch(proposalKeys,'2x');
 const data=await json('/office-assets/room-studies-v2/catalog.json') as {assets:(Asset&{file:string})[]};
 await Promise.all(data.assets.map(async asset=>{
  if(!/^public\/office-assets\/room-studies-v2\/[a-z-]+@2x\.png$/.test(asset.file))throw Error('잘못된 시안 에셋 경로');
  const loaded=await image('/'+asset.file.slice(7));
  if(loaded.naturalWidth!==asset.frame[0]/2||loaded.naturalHeight!==asset.frame[1]/2)throw Error('새 가구 이미지 크기가 올바르지 않습니다.');
  batch.sprites.set(asset.key,{asset,image:loaded,crop:{x:0,y:0,w:loaded.naturalWidth,h:loaded.naturalHeight},resolution:'2x',pivot:[asset.pivot[0]/2,asset.pivot[1]/2]});
 }));
 if(batch.errors.size)throw Error(`${batch.errors.size}개 에셋을 불러오지 못했습니다. 다시 시도해 주세요.`);
 return batch;
}
export function registered(sprite:Sprite,pivot?:[number,number]):Sprite{return pivot?{...sprite,asset:{...sprite.asset,pivot},pivot:[pivot[0]/2,pivot[1]/2]}:sprite;}
