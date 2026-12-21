// Run with tsx after building and starting library-runtime-probe on a dedicated
// OFFICE_PORT. The operation port is forbidden; snapshots are synthetic only.
import {chromium} from '@playwright/test';
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {stationsFor} from '../src/office/layout.ts';
import {nativeLocalDirectory} from '../server/native-local-file.ts';

if (process.env.OFFICE_CAPTURE_DIR !== undefined) {
 throw Error('Direct artifact writes are disabled. Remove OFFICE_CAPTURE_DIR to use a fresh local capture directory.');
}
const base=process.env.OFFICE_VERIFY_URL||'http://127.0.0.1:4404';
assert(new URL(base).hostname==='127.0.0.1'&&new URL(base).port!=='4310','Isolated loopback fixture only');
const parent=fileURLToPath(new URL('../output/room-ergonomics',import.meta.url));
await nativeLocalDirectory(parent,true);
await mkdir(parent,{recursive:true});
await nativeLocalDirectory(parent);
const out=await mkdtemp(path.join(parent,'run-'));
console.log('Room ergonomics capture directory:',out);
await mkdir(out+'/rooms',{recursive:true});await mkdir(out+'/mobile',{recursive:true});await mkdir(out+'/species',{recursive:true});
const report={synthetic:true,base,capturedAt:new Date().toISOString(),rooms:[],mobile:[],species:[],errors:[]};
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:2});
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('devspace-office.appearances.v3',JSON.stringify({version:3,records:{'contact-0':'cat','contact-1':'rabbit','contact-2':'bear','contact-3':'dog','contact-4':'otter','contact-5':'penguin'}})));
 await page.goto(base);await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
 const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'});
 const rooms=await focus.locator('option').evaluateAll(els=>els.map(e=>({id:e.value,name:e.textContent})).filter(e=>e.id));
 const scenario=async(room,name='contact-room')=>{const response=await page.request.get(base+'/__probe/scenario?name='+name+'&room='+room);assert(response.ok());return response.json();};
 const ready=async()=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const actors=async()=>JSON.parse(await canvas.getAttribute('data-actors'));
 for(const room of rooms){
  await scenario(room.id);await focus.selectOption(room.id);await ready();
  await page.waitForFunction(count=>JSON.parse(document.querySelector('canvas.office-canvas').dataset.actors||'[]').length===count,room.id==='executing'?6:4);
  const actual=await actors(),stations=stationsFor(room.id),box=await canvas.boundingBox();
  assert.equal(actual.filter(a=>a.seated).length,stations.filter(s=>s.seat).length,room.id+' seat count');
  assert.equal(new Set(actual.map(a=>a.station)).size,actual.length,room.id+' duplicate station');
  for(const a of actual){
   const s=stations.find(s=>s.id===a.station);assert(s,room.id+'/'+a.station);
   if(a.seated&&['ne','nw'].includes(s.facing))assert.equal(a.pose,'sit-back');
   assert(a.rect.x>=0&&a.rect.y>=0&&a.rect.x+a.rect.width<=box.width&&a.rect.y+a.rect.height<=box.height,room.id+' clipped employee');
  }
  await canvas.screenshot({path:out+'/rooms/'+room.id+'.png'});
  report.rooms.push({...room,seated:actual.filter(a=>a.seated).length,actors:actual});
 }
 console.log('12 desktop rooms, chairs and directional poses checked');
 // Inspect all native species at two desk families and both sides of a table.
 const species=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
 for(const room of ['editing','reading','planning','quota']){
  await scenario(room);await focus.selectOption(room);await ready();
  const id=['planning','quota'].includes(room)?'contact-2':'contact-0';
  await page.locator('.session-row').filter({hasText:id.slice(-4)}).click();
  for(const speciesName of species){
   await page.getByRole('combobox',{name:'직원 외형'}).selectOption(speciesName);await ready();
   const a=(await actors()).find(a=>a.id===id);assert(a?.seated);assert.equal(a.pose,'sit-back');assert.equal(a.species,speciesName);
   const box=await canvas.boundingBox(),width=360,height=280,x=Math.max(box.x,Math.min(box.x+a.rect.x+a.rect.width/2-width/2,box.x+box.width-width)),y=Math.max(box.y,Math.min(box.y+a.rect.y+a.rect.height/2-height/2,box.y+box.height-height));
   await page.screenshot({path:out+'/species/'+room+'-'+speciesName+'.png',clip:{x,y,width,height}});
   report.species.push({room,species:speciesName,pose:a.pose,station:a.station});
  }
 }
 await scenario('editing');await focus.selectOption('editing');await ready();const before=await actors();
 await scenario('editing','contact-gap');await ready();
 for(const a of (await actors()).filter(a=>a.seated)){assert.equal(a.pose,'sit-back');assert.deepEqual(a.ground,before.find(b=>b.id===a.id).ground);}
 console.log('64 rear-seat species contacts and tool-gap stability checked');
 await page.setViewportSize({width:390,height:844});
 for(const room of rooms){
  await scenario(room.id);await page.locator('.mobile-office').waitFor();await page.locator('.mo-scene canvas[data-ready=true]').waitFor();
  await page.waitForFunction(room=>{const actors=JSON.parse(document.querySelector('.mo-scene canvas')?.dataset.actors||'[]');return actors.length>0&&actors.every(a=>a.room===room);},room.id);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow');
  await page.screenshot({path:out+'/mobile/'+room.id+'.png',fullPage:true});report.mobile.push({room:room.id,width:390,overflow:false});
 }
 assert.equal(report.errors.length,0,report.errors.join('\n'));
 const html='<!doctype html><html lang="ko"><meta charset="utf-8"><title>가구 배치 개선 검증</title><style>body{margin:24px;background:#eef2f6;color:#243243;font:16px/1.6 system-ui}main{max-width:1400px;margin:auto}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}figure{margin:0;background:white}img{width:100%;display:block}figcaption{padding:10px}section{margin:32px 0}</style><main><h1>12개 방 · 가구 배치 개선</h1><p>격리 서버에서 합성 직원으로 재현한 화면입니다. 실제 활동 기록이 아닙니다. 뒤쪽 착석은 새로 제작한 정적 포즈이며 뒤쪽 읽기·타이핑 애니메이션을 새로 구현한 것은 아닙니다.</p><div class="grid">'+report.rooms.map(r=>'<figure><a href="rooms/'+r.id+'.png"><img src="rooms/'+r.id+'.png"></a><figcaption>'+r.name+' · 착석 '+r.seated+'명</figcaption></figure>').join('')+'</div><h2>16종 외형 접점 · 4가지 작업석</h2>'+['editing','reading','planning','quota'].map(room=>'<section><h3>'+report.rooms.find(r=>r.id===room).name+'</h3><div class="grid">'+species.map(s=>'<figure><img loading="lazy" src="species/'+room+'-'+s+'.png"><figcaption>'+s+'</figcaption></figure>').join('')+'</div></section>').join('')+'</main></html>';
 await writeFile(out+'/index.html',html);console.log(JSON.stringify({rooms:report.rooms.length,mobile:report.mobile.length,contacts:report.species.length,errors:report.errors}));
}finally{await writeFile(out+'/verification.json',JSON.stringify(report,null,2),{flag:'wx'});await browser.close();}
