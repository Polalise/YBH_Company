import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { OfficeAssets, publicAssetUrl } from '../src/office/assets.ts';
import { project, unproject, depthOrder } from '../src/office/geometry.ts';
import { hitActor } from '../src/office/renderer.ts';
import { sceneKeys } from '../src/office/layouts.ts';

const asset = { key: 'characters/rabbit/idle-se-v1', frame: [512, 512], pivot: [256, 448], bounds: {left:100,top:100,width:250,height:350}, kind:'character' };
function fixture(fail = false) {
  let imageCalls = 0, jsonCalls = 0, failing = fail;
  const second = { ...asset, key: 'characters/bear/idle-se-v1' };
  const frame = { frame:{x:2,y:2,w:256,h:256}, rotated:false, trimmed:false };
  const pages = {
    '/office-assets/v1/catalog.json': { assets:[asset,second] },
    '/office-assets/v1/atlas-index.json': { assets:Object.fromEntries([asset,second].map(a=>[a.key,{'2x':{page:'public/office-assets/v1/atlases/test.json',frame:a.key,pivot:[128,224]}}])) },
    '/office-assets/v1/atlases/test.json': { frames:{[asset.key]:frame,[second.key]:frame},meta:{image:'test.png'} },
  };
  const loader = new OfficeAssets({
    async json(url) { jsonCalls++; const data=pages[url as keyof typeof pages]; if(!data)throw Error('404');return data; },
    async image() { imageCalls++; await Promise.resolve(); if(failing)throw Error('image 404');return {naturalWidth:512,naturalHeight:512} as HTMLImageElement; },
  });
  return { loader, counts:()=>({imageCalls,jsonCalls}), recover:()=>{failing=false;},second };
}
test('30 degree world projection round trips positive/negative coordinates, scale and height',()=>{
  for(const unit of [48,64,128])for(const p of [{x:0,y:0,z:0},{x:3.2,y:-2.7,z:.9},{x:-8,y:12,z:-1}]){
    const result=unproject(project(p,unit),unit,p.z);
    assert.ok(Math.abs(result.x-p.x)<1e-10);assert.ok(Math.abs(result.y-p.y)<1e-10);
  }
  assert.ok(Math.abs(project({x:1,y:0}).y/project({x:1,y:0}).x-Math.tan(Math.PI/6))<1e-10);
});
test('shared atlas requests are deduplicated while concurrent actors retain distinct identity',async()=>{
  const f=fixture(),result=await f.loader.batch([asset.key,f.second.key,asset.key],'2x');
  assert.equal(result.sprites.size,2);assert.equal(result.errors.size,0);
  assert.deepEqual(f.counts(),{imageCalls:1,jsonCalls:3});
  assert.equal(result.sprites.get(f.second.key)?.asset.key,f.second.key);
});
test('a failed image is evicted so retry recovers without refetching healthy metadata',async()=>{
  const f=fixture(true);const failed=await f.loader.batch([asset.key],'2x');
  assert.equal(failed.errors.size,1);assert.equal(f.loader.loadedPages,0);
  f.recover();const recovered=await f.loader.batch([asset.key],'2x');
  assert.equal(recovered.sprites.size,1);assert.deepEqual(f.counts(),{imageCalls:2,jsonCalls:3});
});
test('unknown frame is explicit, independent of healthy sprites; repository paths cannot escape public assets',async()=>{
  const f=fixture();const result=await f.loader.batch([asset.key,'unknown'],'2x');
  assert.equal(result.sprites.size,1);assert.equal(result.errors.size,1);
  for(const path of ['../secret','public/office-assets/v1/../secret','https://other.test/a','assets/design-source/foo.png'])assert.throws(()=>publicAssetUrl(path));
  assert.equal(publicAssetUrl('public/office-assets/v1/atlases/test.png'),'/office-assets/v1/atlases/test.png');
});
test('depth ordering mixes actors and furniture; hit selection uses frontmost actor and CSS coordinates',()=>{
  const items=[{id:'actor',at:{x:3,y:2}},{id:'desk',at:{x:2,y:2}},{id:'chair',at:{x:1,y:1}}];
  assert.deepEqual(depthOrder(items).map(x=>x.id),['chair','desk','actor']);assert.equal(items[0].id,'actor');
  const hits=[{id:'rabbit' as const,rect:{x:10,y:10,width:44,height:60}},{id:'bear' as const,rect:{x:20,y:20,width:44,height:60}}];
  assert.equal(hitActor(hits,{x:30,y:30}),'bear');assert.equal(hitActor(hits,{x:11,y:11}),'rabbit');assert.equal(hitActor(hits,{x:200,y:200}),undefined);
});
test('all three small fixture cases reference selected assets with valid normalized bounds',async()=>{
  const catalog=JSON.parse(await fs.readFile('public/office-assets/v1/catalog.json','utf8'));
  const keys=new Set(catalog.assets.map((a:{key:string})=>a.key));
  for(const mode of ['character','space','usage'] as const)for(const room of ['library','development'] as const)for(const key of sceneKeys(mode,room,'idle','se'))assert.ok(keys.has(key),key);
  for(const a of catalog.assets){assert.ok(a.bounds.left>=0&&a.bounds.top>=0);assert.ok(a.bounds.left+a.bounds.width<=a.frame[0]);assert.ok(a.bounds.top+a.bounds.height<=a.frame[1]);}
});

test('disposed asset owner aborts pending IO and cannot repopulate caches with a late image',async()=>{
 let release!:(value:HTMLImageElement)=>void,signal:AbortSignal|undefined;const key='characters/cat/idle-front-v3',a={key,frame:[64,64],pivot:[32,32],bounds:{left:0,top:0,width:64,height:64},kind:'character'};
 const loader=new OfficeAssets({json:async url=>url.endsWith('catalog.json')?{assets:[a]}:{assets:{[key]:{'2x':{image:'public/office-assets/full-v3/cat.png',pivot:[16,16]}}}},image:async(_url,received)=>{signal=received;return new Promise<HTMLImageElement>(r=>{release=r;});}},'/office-assets/full-v3');
 const pending=loader.load(key,'2x');await new Promise(r=>setImmediate(r));assert.equal(loader.loadedPages,1);loader.dispose();assert(signal?.aborted);assert.equal(loader.loadedPages,0);release({naturalWidth:32,naturalHeight:32} as HTMLImageElement);await assert.rejects(pending,/수명/);assert.equal(loader.loadedPages,0);await assert.rejects(loader.load(key,'2x'),/수명/);
});
