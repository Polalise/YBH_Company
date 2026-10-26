import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

const out=path.resolve('docs/design/room-studies');
await mkdir(out,{recursive:true});
// Static asset server only: no collector, HTTP API or SQLite is started.
const server=await createServer({server:{host:'127.0.0.1',port:4399,strictPort:true}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1600,height:1200},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/__room-studies',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><meta charset="UTF-8"><title>Room study render fixture</title><body style="margin:0"><script type="module" src="/scripts/room-studies-scene.ts"></script></body></html>'}));
 await page.goto('http://127.0.0.1:4399/__room-studies');
 await page.waitForFunction(()=>typeof window.renderStudies==='function');
 await page.evaluate(()=>document.fonts.ready);
 const result=await page.evaluate(()=>window.renderStudies());
 if(errors.length)throw Error(errors.join('\n'));
 if(result.reports.some(r=>r.clipped.length))throw Error('Clipped furniture: '+JSON.stringify(result.reports.filter(r=>r.clipped.length)));
 for(const [i,study]of result.studies.entries())for(const occupied of [false,true]){
  const name=`${String(i+1).padStart(2,'0')}-${study.id}${occupied?'-people':''}.png`;
  const data=await page.locator(`canvas[data-room="${study.id}"][data-occupied="${occupied}"]`).evaluate(c=>c.toDataURL().split(',')[1]);
  await writeFile(path.join(out,name),Buffer.from(data,'base64'));
 }
 const catalog=JSON.parse(await readFile('public/office-assets/full-v3/catalog.json','utf8'));
 const index=JSON.parse(await readFile('public/office-assets/full-v3/atlas-index.json','utf8'));
 const assets=[];
 for(const key of result.keys){
  const a=catalog.assets.find(a=>a.key===key),file=index.assets[key]['2x'].image;
  assets.push({key,file,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),source:a.source,sourceSha256:a.sourceSha256,pivot:a.pivot,bounds:a.bounds});
 }
 await writeFile(path.join(out,'layout.json'),JSON.stringify({version:1,date:'2026-10-26',projection:'30-degree isometric; 1u=unit pixels; floor anchors plus explicit screen offsets',notes:'Design proposal only. Composite assemblies remain atomic; actors are synthetic standing scale references. No runtime seats, paths, collisions or new behavior are registered.',studies:result.studies,assets},null,2)+'\n');
 await writeFile(path.join(out,'verification.json'),JSON.stringify({rooms:result.studies.length,images:result.studies.length*2,assetCount:result.keys.length,errors,reports:result.reports},null,2)+'\n');
 const manifest=result.studies.flatMap((s,i)=>[false,true].map(occupied=>({index:i+1,title:s.name+(occupied?' · 직원 크기 비교':' · 가구 배치'),output:`${String(i+1).padStart(2,'0')}-${s.id}${occupied?'-people':''}.png`,caption:s.intent,prompt:s.notes})));
 await writeFile(path.join(out,'review-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 const tiles=await Promise.all(result.studies.map(async(s,i)=>({input:await sharp(path.join(out,`${String(i+1).padStart(2,'0')}-${s.id}-people.png`)).resize(480,360).png().toBuffer(),left:(i%3)*480,top:Math.floor(i/3)*360})));
 await sharp({create:{width:1440,height:1440,channels:3,background:'#faf8f4'}}).composite(tiles).png().toFile(path.join(out,'overview.png'));
 console.log(JSON.stringify({rooms:result.studies.length,images:result.studies.length*2,assets:assets.length,errors}));
}finally{await browser?.close();await server.close();}
