import {test} from 'node:test';import assert from 'node:assert/strict';
import {workingSetFiles} from '../scripts/working-set-plan.mjs';
import {readFile} from 'node:fs/promises';
import {OfficeAssets,publicAssetUrl} from '../src/office/assets.ts';
const normal={key:'floor/tile',kind:'floor-module',frame:[512,512] as [number,number],pivot:[256,448] as [number,number],bounds:{left:0,top:0,width:512,height:512},files:[{file:'public/office-assets/full-v3/tile@1x.png',width:128,height:128},{file:'public/office-assets/full-v3/tile@2x.png',width:256,height:256}]};
const study={key:'study/mobile-board',kind:'furniture',frame:[1536,1536] as [number,number],pivot:[768,1152] as [number,number],bounds:{left:0,top:0,width:1536,height:1536},file:'public/office-assets/room-studies-v2/mobile-board@2x.png'};
const catalog={assets:[normal]},studies={assets:[study]},index={assets:{[normal.key]:{'1x':{image:normal.files[0].file,pivot:[64,112]},'2x':{image:normal.files[1].file,pivot:[128,224]}}}};
test('working-set demand agrees with real OfficeAssets including fixed2x study files at both requested resolutions',async()=>{
 for(const resolution of ['1x','2x'] as const){const plan=workingSetFiles([normal.key,study.key,study.key],catalog,index,studies,resolution),loaded:string[]=[],dimensions=new Map(plan.map(p=>[publicAssetUrl(p.file),p]));
  const loader=new OfficeAssets({json:async url=>url.endsWith('atlas-index.json')?index:url.includes('room-studies-v2')?studies:catalog,image:async url=>{loaded.push(url);const p=dimensions.get(url);assert(p);return {naturalWidth:p.width,naturalHeight:p.height} as HTMLImageElement;}},'/office-assets/full-v3');
  try{const sprites=await loader.batch([normal.key,study.key,study.key],resolution);assert.equal(sprites.errors.size,0);assert.deepEqual([...loaded].sort(),plan.map(p=>publicAssetUrl(p.file)).sort());assert.equal(plan.length,2);assert.equal(plan.find(p=>p.source==='room-studies-v2')?.resolution,'2x');assert.equal(plan.find(p=>p.source==='room-studies-v2')?.width,768);assert.equal(sprites.sprites.get(study.key)?.resolution,'2x');}finally{loader.dispose();}
 }
});
test('unknown keys, unsupported packed layout, inconsistent dimensions and private/outside paths fail rather than disappearing from demand',()=>{
 assert.throws(()=>workingSetFiles(['study/missing'],catalog,index,studies,'1x'));assert.throws(()=>workingSetFiles(['missing'],catalog,index,studies,'2x'));
 assert.throws(()=>workingSetFiles([normal.key],catalog,{assets:{[normal.key]:{'2x':{page:'atlas.json',frame:'tile'}}}},studies,'2x'));
 assert.throws(()=>workingSetFiles([study.key],catalog,index,{assets:[{...study,frame:[1535,1536]}]},'1x'));
 for(const file of ['../secret.png','public/office-assets/full-v3/private-work.json']){const c={assets:[{...normal,files:[normal.files[0],{file,width:256,height:256}]}]},i={assets:{[normal.key]:{'2x':{image:file}}}};assert.throws(()=>workingSetFiles([normal.key],c,i,studies,'2x'));}
});

test('current full catalogue reuses v1 images and separate studies without dropping selected demand',async()=>{
 const read=async(p:string)=>JSON.parse(await readFile(p,'utf8'));const [c,i,s]=await Promise.all([read('public/office-assets/full-v3/catalog.json'),read('public/office-assets/full-v3/atlas-index.json'),read('public/office-assets/room-studies-v2/catalog.json')]);
 for(const r of ['1x','2x'] as const){const keys=[...c.assets,...s.assets].map(a=>a.key);const files=workingSetFiles(keys,c,i,s,r);assert(files.some(f=>f.file.startsWith('public/office-assets/v1/')));assert(files.some(f=>f.source==='room-studies-v2'));assert.equal(new Set(files.flatMap(f=>f.keys)).size,new Set(keys).size);}
});
