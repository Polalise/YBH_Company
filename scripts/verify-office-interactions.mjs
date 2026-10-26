import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='docs/design/interactions',root='http://127.0.0.1:4399';
await mkdir(out+'/rooms',{recursive:true});await mkdir(out+'/species',{recursive:true});
const species=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
const expected={reading:2,editing:2,input:1,planning:2,searching:1,executing:2,review:1,testing:2,meeting:2,production:1,lounge:2,quota:2};
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('devspace-office.appearances.v3',JSON.stringify({version:3,records:{'contact-0':'cat','contact-1':'rabbit','contact-2':'bear','contact-3':'dog'}})));
 await page.goto(root);const canvas=page.locator('canvas.office-canvas');
 const ready=async()=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const actors=async()=>JSON.parse(await canvas.getAttribute('data-actors'));
 const scenario=(name,room)=>page.evaluate(({name,room})=>fetch('/__probe/scenario?name='+name+(room?'&room='+room:'')).then(r=>r.json()),{name,room});
 const focus=page.getByRole('combobox',{name:'확대할 방'});
 await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
 const cases=[];
 for(const [room,count]of Object.entries(expected)){
  await scenario('contact-room',room);await focus.selectOption(room);await ready();
  const list=await actors();assert.equal(list.filter(a=>a.seated).length,count,room);assert(list.every(a=>a.rect.width>0&&a.rect.height>0));
  if(['planning','meeting','production','lounge','quota','input'].includes(room))assert(list.filter(a=>a.seated).every(a=>a.interaction==='sit'),room+' should not use imaginary props');
  await canvas.screenshot({path:out+'/rooms/'+room+'.png'});cases.push({room,seated:count,poses:list.map(a=>({species:a.species,station:a.station,interaction:a.interaction,pose:a.pose}))});
 }
 const contacts=[];
 for(const room of ['editing','reading','planning','lounge']){
  await scenario('contact-room',room);await focus.selectOption(room);await ready();
  await page.locator('.session-row').filter({hasText:'ct-0'}).click();
  for(const s of species){
   await page.getByRole('combobox',{name:'직원 외형'}).selectOption(s);await ready();
   const a=(await actors()).find(a=>a.id==='contact-0');assert.equal(a.species,s);assert(a.seated);assert.equal(a.pose.startsWith('idle'),false,'Standing fallback '+s+'/'+room);
   const box=await canvas.boundingBox(),cx=box.x+a.rect.x+a.rect.width/2,cy=box.y+a.rect.y+a.rect.height/2;
   const clip={x:Math.max(box.x,Math.min(cx-125,box.x+box.width-250)),y:Math.max(box.y,Math.min(cy-95,box.y+box.height-190)),width:250,height:190};
   await page.screenshot({path:out+'/species/'+room+'-'+s+'.png',clip});contacts.push({room,species:s,pose:a.pose,interaction:a.interaction,ground:a.ground});
  }
 }
 await scenario('contact-room','editing');await focus.selectOption('editing');await ready();const before=await actors();
 await scenario('contact-gap');await ready();const gaps=await actors();assert(gaps.filter(a=>a.seated).every(a=>a.interaction==='sit'));for(const a of gaps)assert.deepEqual(a.ground,before.find(b=>b.id===a.id).ground);
 await canvas.screenshot({path:out+'/tool-gap.png'});
 await page.getByRole('button',{name:'전체',exact:true}).click();await scenario('contact-room','editing');await ready();
 await page.getByRole('checkbox',{name:'움직임 줄이기'}).uncheck();
 await page.evaluate(()=>{window.__contactSamples=[];let count=0;const tick=()=>{const c=document.querySelector('canvas.office-canvas'),a=JSON.parse(c.dataset.actors||'[]').find(a=>a.id==='contact-0');if(a)window.__contactSamples.push({t:performance.now(),...a});if(++count<2400)requestAnimationFrame(tick);};requestAnimationFrame(tick);});
 await scenario('contact-move');
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas.office-canvas').dataset.actors).some(a=>a.id==='contact-0'&&a.interaction==='접점 이동'));
 await page.waitForFunction(()=>{const a=JSON.parse(document.querySelector('canvas.office-canvas').dataset.actors).find(a=>a.id==='contact-0');return a?.station==='read-1'&&a.seated;},null,{timeout:45000});
 const samples=await page.evaluate(()=>window.__contactSamples);
 let maxStep=0,worst=null;for(let i=1;i<samples.length;i++){const distance=Math.hypot(samples[i].ground.x-samples[i-1].ground.x,samples[i].ground.y-samples[i-1].ground.y);if(distance>maxStep){maxStep=distance;worst={distance,elapsed:samples[i].t-samples[i-1].t,from:samples[i-1],to:samples[i]};}}await writeFile(out+'/transition-worst.json',JSON.stringify(worst,null,2));assert(maxStep<.3,'Contact position jumped '+maxStep);
 assert(samples.some(a=>a.interaction==='접점 이동'));assert(samples.some(a=>a.interaction==='walking'));assert(samples.some(a=>a.interaction==='read'));
 await writeFile(out+'/transition.json',JSON.stringify({samples:samples.length,maxGroundStep:maxStep,stages:[...new Set(samples.map(a=>a.interaction))],start:samples[0],end:samples.at(-1)},null,2));
 await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await scenario('contact-room','editing');await focus.selectOption('editing');await ready();await canvas.screenshot({path:out+'/desktop-room.png'});await page.screenshot({path:out+'/desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});await ready();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const mobile=await canvas.boundingBox();for(const a of await actors())assert(a.rect.x>=0&&a.rect.y>=0&&a.rect.x+a.rect.width<=mobile.width&&a.rect.y+a.rect.height<=mobile.height);
 await canvas.screenshot({path:out+'/mobile-room.png'});await page.screenshot({path:out+'/mobile.png',fullPage:true});
 assert.equal(errors.length,0);
 const html='<!doctype html><meta charset="utf-8"><title>Production contact QA</title><style>body{margin:24px;background:#eef2f6;color:#243243;font:14px sans-serif}main{display:grid;grid-template-columns:repeat(4,250px);gap:12px}figure{margin:0;background:white}img{display:block;width:250px;height:190px}figcaption{padding:8px}</style><h1>16 species × 4 contact families</h1><p>Isolated observation UI · actual native PNGs · no image edits</p><main>'+species.flatMap(s=>['editing','reading','planning','lounge'].map(room=>'<figure><img src="species/'+room+'-'+s+'.png"><figcaption>'+s+' / '+room+'</figcaption></figure>')).join('')+'</main>';
 await writeFile(out+'/contacts.html',html);await writeFile(out+'/verification.json',JSON.stringify({cases,contacts,transition:{samples:samples.length,maxGroundStep:maxStep},mobileOverflow:false,browserErrors:errors},null,2));
 const gallery=await browser.newPage({viewport:{width:1100,height:1100}});await gallery.goto(new URL('../'+out+'/contacts.html',import.meta.url).href);await gallery.locator('img').last().waitFor();
 for(let group=0;group<4;group++){await gallery.evaluate(group=>document.querySelectorAll('figure').forEach((f,i)=>f.style.display=Math.floor(i/16)===group?'block':'none'),group);await gallery.screenshot({path:out+'/species-group-'+(group+1)+'.png',fullPage:true});}
 for(const file of await readdir(out,{recursive:true}))if(file.endsWith('.png'))await writeFile(out+'/'+file+'.json',JSON.stringify({prompt:'Origin: browser screenshot of isolated production Office Canvas on localhost:4399 using scripts/verify-office-interactions.mjs. Existing PNG assets, synthetic fixture records, no generated or edited imagery.',source:'src/Office.tsx',captureScript:'scripts/verify-office-interactions.mjs'},null,2));
 console.log(JSON.stringify({rooms:cases.length,contactCases:contacts.length,maxGroundStep:maxStep,browserErrors:errors}));
}finally{await browser.close();}
