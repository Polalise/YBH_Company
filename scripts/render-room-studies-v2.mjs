import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

const out='docs/design/room-studies-v2';await mkdir(out,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:4399,strictPort:true}});let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1600,height:1200},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/__room-studies-v2',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><meta charset="UTF-8"><title>Room study v2 fixture</title><body style="margin:0"><script type="module" src="/scripts/room-studies-v2-scene.ts"></script></body></html>'}));
 await page.goto('http://127.0.0.1:4399/__room-studies-v2');await page.waitForFunction(()=>typeof window.renderStudies==='function');await page.evaluate(()=>document.fonts.ready);
 const result=await page.evaluate(()=>window.renderStudies());
 if(errors.length)throw Error(errors.join('\n'));
 await writeFile(`${out}/render-check.json`,JSON.stringify({errors,reports:result.reports},null,2)+'\n');
 for(const [i,r]of result.studies.entries())for(const variant of ['furniture','people','plan']){
  const data=await page.locator(`canvas[data-room="${r.id}"][data-variant="${variant}"]`).evaluate(c=>c.toDataURL().split(',')[1]);
  await writeFile(`${out}/${String(i+1).padStart(2,'0')}-${r.id}${variant==='furniture'?'':'-'+variant}.png`,Buffer.from(data,'base64'));
 }
 const catalog=JSON.parse(await readFile('public/office-assets/full-v3/catalog.json','utf8')),index=JSON.parse(await readFile('public/office-assets/full-v3/atlas-index.json','utf8')),assets=[];
 for(const key of result.keys){
  const custom=result.custom.find(a=>a.key===key),a=custom??catalog.assets.find(a=>a.key===key),file=custom?.file??index.assets[key]['2x'].image;
  assets.push({key,file,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),source:a.source,sourceSha256:a.sourceSha256,pivot:a.pivot,bounds:a.bounds});
 }
 await writeFile(`${out}/layout.json`,JSON.stringify({version:2,date:'2026-10-26',notes:'Design proposal using independent PNG furniture, declared floor footprints and 0.25u actor-radius paths. Seated front-direction examples only; not live runtime integration or continuous animation certification.',studies:result.studies,assets},null,2)+'\n');
 await writeFile(`${out}/geometry-check.json`,JSON.stringify({actorRadius:.25,stationCount:result.geometry.reduce((n,r)=>n+r.paths.length,0),rooms:result.geometry},null,2)+'\n');
 const manifest=result.studies.flatMap((r,i)=>['furniture','people','plan'].map(v=>({index:i+1,title:r.name+' · '+({furniture:'가구 배치',people:'작업·착석',plan:'접근 경로'})[v],output:`${String(i+1).padStart(2,'0')}-${r.id}${v==='furniture'?'':'-'+v}.png`,caption:r.intent,prompt:r.notes})));
 await writeFile(`${out}/review-manifest.json`,JSON.stringify(manifest,null,2)+'\n');
 const tiles=await Promise.all(result.studies.map(async(r,i)=>({input:await sharp(`${out}/${String(i+1).padStart(2,'0')}-${r.id}-people.png`).resize(480,360).png().toBuffer(),left:(i%3)*480,top:Math.floor(i/3)*360})));
 await sharp({create:{width:1440,height:1440,channels:3,background:'#faf8f4'}}).composite(tiles).png().toFile(`${out}/overview.png`);
 console.log(JSON.stringify({rooms:12,images:36,assets:assets.length,stations:result.geometry.reduce((n,r)=>n+r.paths.length,0),clipped:result.reports.filter(r=>r.clipped.length).map(r=>({room:r.room,clipped:r.clipped})),errors}));
}finally{await browser?.close();await server.close();}
