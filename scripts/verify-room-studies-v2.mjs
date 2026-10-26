import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {chromium} from '@playwright/test';

const dir='docs/design/room-studies-v2',layout=JSON.parse(await readFile(`${dir}/layout.json`,'utf8')),render=JSON.parse(await readFile(`${dir}/render-check.json`,'utf8')),geometry=JSON.parse(await readFile(`${dir}/geometry-check.json`,'utf8'));
assert.equal(layout.studies.length,12);assert.equal(geometry.stationCount,38);assert.equal(render.reports.length,36);assert.deepEqual(render.errors,[]);
for(const asset of layout.assets){assert.equal(createHash('sha256').update(await readFile(asset.file)).digest('hex'),asset.sha256,asset.key);if(asset.sourceSha256)assert.equal(createHash('sha256').update(await readFile(asset.source)).digest('hex'),asset.sourceSha256,asset.source);}
const custom=JSON.parse(await readFile('public/office-assets/room-studies-v2/catalog.json','utf8'));
for(const a of custom.assets)for(const [file,hash]of [[a.promptFile,a.promptSha256],[a.editPromptFile,a.editPromptSha256],[a.referenceFile,a.referenceSha256]])if(file)assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),hash,file);
for(const report of render.reports){assert.deepEqual(report.clipped,[],report.room);for(const a of report.actors){assert.equal(a.flip,['se','ne'].includes(a.facing)!==['se','ne'].includes(a.nativeFacing??'se'));const b=a.rect;assert(b.x>35&&b.y>205&&b.x+b.width<1565&&b.y+b.height<1050,report.room+' actor clipped');}}
for(const [i,r]of layout.studies.entries())for(const variant of ['','-people','-plan']){const m=await sharp(`${dir}/${String(i+1).padStart(2,'0')}-${r.id}${variant}.png`).metadata();assert.equal(m.width,1600);assert.equal(m.height,1200);}
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(pathToFileURL(path.resolve(`${dir}/review-board.html`)).href);const checks=[];
 for(const width of [1440,390]){await page.setViewportSize({width,height:900});const result=await page.evaluate(async()=>{const imgs=[...document.images];await Promise.all(imgs.map(i=>i.decode()));return{count:imgs.length,broken:imgs.filter(i=>!i.naturalWidth).length,overflow:document.documentElement.scrollWidth>innerWidth};});assert.equal(result.count,36);assert.equal(result.broken,0);assert.equal(result.overflow,false);checks.push({width,...result});}
 assert.deepEqual(errors,[]);const result={rooms:12,images:36,sourceAndDeploymentHashes:layout.assets.length,workpoints:38,clippedActors:0,clippedFurniture:0,checks,errors};await writeFile(`${dir}/verification.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
