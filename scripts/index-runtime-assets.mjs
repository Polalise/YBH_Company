import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
const root='public/office-assets/runtime-v1',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const catalog=JSON.parse(await fs.readFile(root+'/catalog.json','utf8'));
const pilotIndex=JSON.parse(await fs.readFile('public/office-assets/v1/atlas-index.json','utf8'));
const keys=catalog.assets.filter(a=>!['cat','dog'].includes(a.species)).map(a=>a.key);
if(new Set(keys).size!==keys.length||keys.some(key=>!pilotIndex.assets[key]))throw Error('Invalid pilot runtime keys');
const index={version:catalog.version,maxPagePx:2048,padding:2,trim:false,rotation:false,pages:[],assets:Object.fromEntries(keys.map(k=>[k,pilotIndex.assets[k]]))};
for(const name of (await fs.readdir(root+'/atlases')).filter(n=>n.endsWith('.json'))){
  const file=root+'/atlases/'+name,page=JSON.parse(await fs.readFile(file,'utf8')),resolution=name.includes('2x')?'2x':'1x';
  if(typeof page.meta?.image!=='string'||!/^[-a-zA-Z0-9_.]+\.png$/.test(page.meta.image))throw Error('Invalid runtime atlas image identity');
  const image=root+'/atlases/'+page.meta.image;
  index.pages.push({file,image,resolution,width:page.meta.size.w,height:page.meta.size.h,sha256:hash(await fs.readFile(image))});
  for(const frame of Object.keys(page.frames)){const key=frame.replace(/\.png$/,'').replaceAll('--','/');index.assets[key]??={};index.assets[key][resolution]={page:file,frame,pivot:catalog.assets.find(a=>a.key===key).files[resolution==='2x'?1:0].pivot};}
}
const oldPages=new Set(keys.flatMap(k=>Object.values(index.assets[k]).map(e=>e.page)));
index.pages.push(...pilotIndex.pages.filter(p=>oldPages.has(p.file)));
await fs.writeFile(root+'/atlas-index.json',JSON.stringify(index,null,2)+'\n');
console.log(JSON.stringify({runtime:catalog.assets.length,pages:index.pages.length}));
