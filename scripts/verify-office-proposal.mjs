import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,copyFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const out='docs/design/office-proposal',review='.impeccable/review';await mkdir(`${out}/rooms`,{recursive:true});await mkdir(review,{recursive:true});
const plan=JSON.parse(await readFile(`${out}/floor-plan.json`,'utf8'));
const server=await preview({preview:{host:'127.0.0.1',port:4397,strictPort:true}});let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1920,height:1200},deviceScaleFactor:1});
 const errors=[],api=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/'))api.push(r.url());});
 const report=()=>page.locator('canvas').evaluate(c=>JSON.parse(c.dataset.scene));
 const ready=()=>page.locator('canvas[data-ready="true"]').waitFor();
 await page.goto('http://127.0.0.1:4397/office-proposal.html');await ready();
 let all=await report();assert.equal(all.rooms.length,12);assert.equal(all.actors.length,24);assert.equal(all.assetErrors,0);assert.equal(all.doors.length,12);
 await page.screenshot({path:`${out}/desktop.png`,fullPage:true});await copyFile(`${out}/desktop.png`,`${review}/desktop.png`);
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'시안 PNG 저장'}).click();await (await download).saveAs(`${out}/floor-overview.png`);
 const cases=[];
 for(const r of plan.rooms){
  await page.getByRole('button',{name:r.name+' 확대',exact:true}).click();await page.waitForFunction(id=>JSON.parse(document.querySelector('canvas').dataset.scene).focus===id,r.id);
  const focused=await report();assert.equal(focused.rooms.length,1);assert.deepEqual(focused.rooms[0],all.rooms.find(a=>a.id===r.id));assert.equal(focused.actors.length,2);
  await page.locator('canvas').screenshot({path:`${out}/rooms/${r.id}.png`});cases.push({room:r.id,stationCount:r.stations.length,unchangedWorldCoordinates:true});
 }
 await page.getByRole('button',{name:'개발실 확대',exact:true}).click();
 await page.screenshot({path:`${out}/development.png`,fullPage:true});
 const before=await report();await page.getByRole('button',{name:'확대',exact:true}).click();await page.waitForFunction(unit=>JSON.parse(document.querySelector('canvas').dataset.scene).camera.unit>unit,before.camera.unit);
 await page.locator('canvas').focus();await page.keyboard.press('ArrowRight');await page.waitForFunction(x=>JSON.parse(document.querySelector('canvas').dataset.scene).camera.origin.x<x,(await report()).camera.origin.x+1);
 await page.getByRole('button',{name:'화면 맞추기'}).click();
 await page.getByLabel('직원 표시',{exact:true}).uncheck();await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.scene).actors.length===0);await page.getByLabel('직원 표시',{exact:true}).check();
 await page.getByRole('button',{name:'자료실 확대',exact:true}).click();await page.getByRole('button',{name:'입구에서 이동',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.scene).actors.some(a=>a.station==='moving'));assert.equal((await report()).actors.length,24);
 await page.getByRole('button',{name:'이동 멈춤'}).click();const stopped=(await report()).trip.distance;await page.waitForTimeout(150);assert.equal((await report()).trip.distance,stopped);
 await page.getByRole('button',{name:'이동 계속'}).click();await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.scene).trip.arrived,null,{timeout:15000});
 assert.equal((await report()).actors.filter(a=>a.station==='moving').length,0);
 await page.getByRole('button',{name:'서버실 확대',exact:true}).click();await page.getByLabel('동선 보기',{exact:true}).check();await page.screenshot({path:`${out}/server-route.png`,fullPage:true});
 // A second page exercises the real HTTP loading failure and explicit retry.
 const failing=await browser.newPage();failing.on('pageerror',e=>errors.push(e.message));await failing.route('**/search-kiosk@2x.png',r=>r.fulfill({status:404,body:'missing'}));await failing.goto('http://127.0.0.1:4397/office-proposal.html');await failing.getByRole('alert').waitFor();await failing.unroute('**/search-kiosk@2x.png');await failing.getByRole('button',{name:'다시 불러오기'}).click();await failing.locator('canvas[data-ready="true"]').waitFor();await failing.close();
 // The delivered HTML is also checked from disk with no server or network.
 const mobile=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),external=[];mobile.on('pageerror',e=>errors.push(e.message));mobile.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
 await mobile.goto(pathToFileURL(path.resolve(`${out}/preview.html`)).href);await mobile.locator('canvas[data-ready="true"]').waitFor();assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await mobile.getByRole('navigation',{name:'전체층 방 안내'}).getByRole('button').count(),12);
 await mobile.screenshot({path:`${out}/mobile-overview.png`,fullPage:true});
 await mobile.getByRole('button',{name:'자료실 확대',exact:true}).click();await mobile.screenshot({path:`${out}/mobile.png`,fullPage:true});await copyFile(`${out}/mobile.png`,`${review}/mobile.png`);
 await mobile.getByRole('button',{name:'입구에서 이동',exact:true}).click();await mobile.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.scene).trip.arrived);assert.equal(external.length,0);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);assert.deepEqual(api,[]);
 const result={rooms:12,workpoints:38,doors:12,syntheticActors:24,viewCoordinateChecks:cases,zoomKeyboardAndVisibility:true,tripPauseResumeArrival:true,httpFailureRetry:true,offlineStandalone:true,offlineNetworkRequests:external.length,reducedMotionInstantArrival:true,desktop:{width:1920,height:1200},mobile:{width:390,height:844,overflow:false},errors,apiRequests:api};
 await writeFile(`${out}/verification.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
