import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic records only: the real hook and panel run in one owned headless page with a stubbed history reply.
const at='2026-11-09T00:00:00.000Z',base='http://history.test/',ids=['a','b','a','c','b','a'];
const reply={filters:{projectId:'all',sessionId:'',from:'2026-11-08T00:00:00.000Z',to:'2026-11-10T00:00:00.000Z',failuresOnly:false},anchor:120,fetchedAt:at,
 records:ids.map((sessionId,i)=>({seq:120-i,key:'k'+(120-i),projectId:'p',projectName:'P',sessionId,sessionName:'S',occurredAt:at,observedAt:at,kind:'tool.completed',activity:'neutral',outcome:'unknown',tool:'Read',targets:[],source:{kind:'rollout',file:'fixture',byteOffset:i,historical:true},partialSession:false})),
 coverage:{days:30,pageSize:50,scanned:6,scanLimit:5000,skipped:0,periodClamped:false,partialSession:false,byteLimited:false}};

test('same-session movement and the two-session choice change only the review display, and a new copy resets the choice',async t=>{
 const bundle=await build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {createRoot} from 'react-dom/client';
  import {HistoryHandoff} from './src/HistoryHandoff.tsx';
  import {useHistoryHandoff} from './src/use-history-handoff.ts';
  function App(){const controller=useHistoryHandoff();window.controller=controller;return <HistoryHandoff controller={controller} projects={[]} sessions={[]} mobile/>;}
  createRoot(document.querySelector('main')).render(<App/>);
 `}});
 const browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(8000);const failures:string[]=[];page.on('pageerror',error=>failures.push(error.message));let requests=0;
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.href===base)return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});if(url.pathname!=='/api/history')return route.abort();requests++;return route.fulfill({json:reply});});
 await page.goto(base);await page.addScriptTag({content:bundle.outputFiles.find(file=>file.path.endsWith('.js'))!.text});
 const button=(name:string)=>page.getByRole('button',{name,exact:true}),choice=(slot:string)=>page.getByLabel(`비교할 ${slot} 세션 ID`,{exact:true});
 const kept=()=>page.evaluate(()=>{const c=(window as any).controller;return structuredClone({page:c.page,selected:c.selected,draft:c.draft,review:c.review,form:c.form});});
 const index=()=>page.evaluate(()=>(window as any).controller.reviewIndex),groups=()=>page.locator('.history-session-groups h5 code').allInnerTexts();
 await button('조회 적용').click();await button('현재 표시된 근거 모두 선택').click();await button('선택 근거로 인계 초안 만들기').click();await page.getByLabel('수동 메모',{exact:true}).fill('작성한 메모');
 await button('선택 근거 검토 시작').click();await page.getByLabel('현재 검토 근거').waitFor();const before=await kept();

 const next=button('다음 같은 세션 ID 근거'),previous=button('이전 같은 세션 ID 근거');
 assert.equal(await previous.getAttribute('aria-disabled'),'true');await next.click();assert.equal(await index(),2);await next.click();assert.equal(await index(),5);
 assert.equal(await next.getAttribute('aria-disabled'),'true');await next.click({force:true});assert.equal(await index(),5);assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'다음 같은 세션 ID 근거');
 await previous.click();assert.equal(await index(),2);

 assert.deepEqual(await groups(),[]);await choice('첫째').selectOption('c');assert.deepEqual(await groups(),[]);
 assert.equal(await choice('둘째').locator('option[value=c]').evaluate(o=>(o as HTMLOptionElement).disabled),true);await choice('둘째').selectOption('a');assert.deepEqual(await groups(),['c','a']);
 assert.deepEqual(await kept(),before);assert.equal(await index(),2);assert.equal(requests,1);

 await page.evaluate(()=>{const w=window as any;w.oldStep=w.controller.stepReview;});
 // Starting again freezes a new copy of the same rows; the earlier choice must not carry over.
 await button('선택 근거 검토 시작').click();await page.waitForFunction(()=>(window as any).controller.reviewIndex===0);
 assert.equal(await choice('첫째').inputValue(),'');assert.equal(await choice('둘째').inputValue(),'');assert.deepEqual(await groups(),[]);
 // A callback kept from the earlier copy cannot move the new one.
 await page.evaluate(()=>(window as any).oldStep({position:3}));assert.equal(await index(),0);
 await choice('첫째').selectOption('b');
 // An unapplied filter closes the copy with its choice, and the kept callback stays inert.
 await page.evaluate(()=>{const c=(window as any).controller;c.setForm({...c.form,failuresOnly:!c.form.failuresOnly});});await page.waitForFunction(()=>(window as any).controller.changed);
 assert.equal(await choice('첫째').count(),0);await page.evaluate(()=>(window as any).oldStep({position:3}));assert.equal(await index(),0);
 assert.equal(requests,1);
 assert.deepEqual(failures,[]);
});
