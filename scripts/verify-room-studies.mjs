import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {chromium} from '@playwright/test';

const dir='docs/design/room-studies';
const layout=JSON.parse(await readFile(`${dir}/layout.json`,'utf8'));
assert.equal(new Set(layout.studies.map(s=>s.id)).size,12);
for(const a of layout.assets)assert.equal(createHash('sha256').update(await readFile(a.file)).digest('hex'),a.sha256,a.key);
for(const [i,s]of layout.studies.entries()){
 for(const item of s.items){assert(layout.assets.some(a=>a.key===item.key));assert(item.x>=0&&item.x<=s.size[0]&&item.y>=0&&item.y<=s.size[1],s.id);}
 for(const people of [false,true]){
  const file=`${dir}/${String(i+1).padStart(2,'0')}-${s.id}${people?'-people':''}.png`,meta=await sharp(file).metadata();
  assert.equal(meta.width,1600);assert.equal(meta.height,1200);
 }
}
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(`${dir}/review-board.html`)).href);
 const checks=[];
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  const r=await page.evaluate(async()=>{
   const images=[...document.images];await Promise.all(images.map(i=>i.decode()));
   return{images:images.length,broken:images.filter(i=>!i.naturalWidth).length,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.equal(r.images,24);assert.equal(r.broken,0);assert.equal(r.overflow,false);checks.push({width,...r});
 }
 assert.deepEqual(errors,[]);
 const result={rooms:layout.studies.length,images:24,assetHashes:layout.assets.length,gallery:checks,errors};
 await writeFile(`${dir}/gallery-verification.json`,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
}finally{await browser.close();}
