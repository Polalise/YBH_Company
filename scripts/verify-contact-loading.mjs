import {chromium} from '@playwright/test';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.goto('http://127.0.0.1:4399');
 const scenario=name=>page.evaluate(name=>fetch('/__probe/scenario?name='+name+(name==='contact-room'?'&room=editing':'')).then(r=>r.json()),name);
 const canvas=page.locator('canvas.office-canvas');
 const ready=async()=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();await scenario('contact-room');await page.getByRole('combobox',{name:'확대할 방'}).selectOption('editing');await ready();
 await scenario('contact-gap');await ready();
 await page.route(/\/characters\/[^/]+\/type-[01]@(?:1x|2x)\.png$/,async route=>{await new Promise(r=>setTimeout(r,700));await route.continue();});
 await scenario('contact-room');
 await page.locator('.office-renderer[data-asset-status=loading]').waitFor();
 const samples=await page.evaluate(async()=>{const out=[];for(let i=0;i<30;i++){await new Promise(r=>requestAnimationFrame(r));const canvas=document.querySelector('canvas.office-canvas');out.push({status:document.querySelector('.office-renderer').dataset.assetStatus,actors:JSON.parse(canvas.dataset.actors)});}return out;});
 assert(samples.some(s=>s.status==='loading'));assert(samples.every(s=>s.actors.length===4&&s.actors.filter(a=>a.seated).length===2));
 assert(samples.flatMap(s=>s.actors.filter(a=>a.seated)).every(a=>a.pose==='sit'||a.pose.startsWith('type-')),'A seated actor briefly stood up during decoding');await ready();
 await page.unrouteAll({behavior:'wait'});
 const out='output/contact-regression';await mkdir(out,{recursive:true});
 const fn=eval('('+(await readFile('scripts/verify-verification-layout.js','utf8')).replaceAll('4397','4399').replaceAll('output/playwright/verification-layout',out)+')');
 const regression=await fn(page);await writeFile('docs/design/interactions/regression.json',JSON.stringify(regression,null,2));
 const result={sampleFrames:samples.length,loadingFrames:samples.filter(s=>s.status==='loading').length,seatCountStable:2,standingFallback:false,regression};
 await writeFile('docs/design/interactions/loading.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
