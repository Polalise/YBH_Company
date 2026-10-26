import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='docs/design/layout-phase1';await mkdir(out+'/rooms',{recursive:true});
const plan=JSON.parse(await readFile('docs/design/office-proposal/floor-plan.json','utf8'));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1200}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4398');
 const canvas=page.locator('canvas.office-canvas');
 const ready=async()=>{await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const scenario=name=>page.evaluate(name=>fetch('/__probe/scenario?name='+name).then(r=>r.json()),name);
 await scenario('empty');await ready();
 const roomData=JSON.parse(await canvas.getAttribute('data-rooms')),all=JSON.parse(await canvas.getAttribute('data-furniture'));
 assert.equal(roomData.length,12);
 for(const r of plan.rooms){
  const live=roomData.find(a=>a.id===r.id);assert.deepEqual({x:live.x,y:live.y,width:live.width,height:live.height},{x:r.origin.x,y:r.origin.y,width:r.size[0],height:r.size[1]});
  const expected=r.items.map(i=>({...i,room:r.id,x:i.x+r.origin.x,y:i.y+r.origin.y}));
  assert.deepEqual(all.filter(i=>i.room===r.id),expected);
 }
 await canvas.screenshot({path:out+'/overview-empty.png'});
 const cases=[];
 for(const r of plan.rooms){
  await page.getByRole('combobox',{name:'확대할 방'}).selectOption(r.id);await ready();
  const actual=JSON.parse(await canvas.getAttribute('data-furniture'));
  assert.deepEqual(actual,r.items.map(i=>({...i,room:r.id})));
  await writeFile(out+'/rooms/'+r.id+'.png',Buffer.from(await canvas.evaluate(c=>c.toDataURL('image/png').split(',')[1]),'base64')); cases.push({room:r.id,items:actual.length,allTransformsEqual:true});
 }
 await page.getByRole('button',{name:'전체',exact:true}).click();await scenario('connected-floor');await ready();
 await canvas.screenshot({path:out+'/overview-live.png'});await page.screenshot({path:out+'/desktop.png',fullPage:true});
 await page.getByRole('combobox',{name:'확대할 방'}).selectOption('editing');await scenario('development');await ready();await canvas.screenshot({path:out+'/development-live.png'});
 const verify=eval('('+await readFile('scripts/verify-verification-layout.js','utf8')+')');
 // Reuse the established integration checks on this isolated port.
 const source=verify.toString().replaceAll('4397','4398').replaceAll('output/playwright/verification-layout',out);
 const regression=await eval('('+source+')')(page);
 await page.screenshot({path:out+'/mobile.png',fullPage:true});
 assert.equal(errors.length,0);
 await writeFile(out+'/verification.json',JSON.stringify({rooms:12,cases,regression,browserErrors:errors,operatingServerTouched:false},null,2));
 console.log(JSON.stringify({rooms:12,transformMatches:cases.length,regression}));
}finally{await browser.close();}
