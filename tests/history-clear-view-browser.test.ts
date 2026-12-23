import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium,type Page} from '@playwright/test';
import {build} from 'esbuild';
import {HistoryScopeGuard} from '../src/history-workspace-scope.ts';

// Synthetic records only: the real hook and panel run in one owned headless page. Each history reply is settled by the test and ignores abort.
const at='2026-11-09T00:00:00.000Z',base='http://history.test/',V1='a'.repeat(64),V2='b'.repeat(64);
const reply=(from:number,n:number,nextCursor?:string)=>({filters:{projectId:'all',sessionId:'',from:'2026-11-08T00:00:00.000Z',to:'2026-11-10T00:00:00.000Z',failuresOnly:false},
 anchor:120,fetchedAt:at,sourceVersion:V1,nextCursor,records:Array.from({length:n},(_,i)=>({seq:from-i,key:'k'+(from-i),projectId:'p',projectName:'P',sessionId:'s',sessionName:'S',
  occurredAt:at,observedAt:at,kind:'tool.completed',activity:'neutral',outcome:'unknown',tool:'Read',targets:[],source:{kind:'rollout',file:'fixture',byteOffset:i,historical:true},partialSession:false})),
 coverage:{days:30,pageSize:50,scanned:n,scanLimit:5000,skipped:0,periodClamped:false,partialSession:false,byteLimited:false}});
const changed={error:'changed',code:'history-changed'};
let bundled:Promise<string>|undefined;
const script=()=>bundled??=build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},
 stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {createRoot} from 'react-dom/client';
  import {flushSync} from 'react-dom';
  import {HistoryHandoff} from './src/HistoryHandoff.tsx';
  import {useHistoryHandoff} from './src/use-history-handoff.ts';
  function App(){const controller=useHistoryHandoff({requireWorkspaceScope:true});window.controller=controller;return <HistoryHandoff controller={controller} projects={[]} sessions={[]} mobile/>;}
  window.act=action=>flushSync(()=>action(window.controller));
  window.asked=[];window.answer=true;window.confirm=message=>{window.asked.push(message);window.during?.();return window.answer;};
  window.sent=[];window.fetch=(url,options)=>new Promise((resolve,reject)=>window.sent.push({url:String(url),signal:options?.signal,
   settle:(status,body)=>resolve(new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}})),fail:()=>reject(new TypeError('late network failure'))}));
  createRoot(document.querySelector('main')).render(<App/>);
 `}}).then(result=>result.outputFiles.find(file=>file.path.endsWith('.js'))!.text);

async function open(t:TestContext){
 const content=await script(),browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block',acceptDownloads:true});page.setDefaultTimeout(8000);
 const failures:string[]=[];page.on('pageerror',error=>failures.push(error.message));t.after(()=>assert.deepEqual(failures,[]));
 await page.route('**/*',route=>route.request().url()===base?route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'}):route.abort());
 await page.goto(base);await page.addScriptTag({content});await page.waitForFunction(()=>(window as any).controller);
 await act(page,`c=>c.receiveScope('F:/A','${V1}')`);
 return page;
}
// Source strings keep the transpiler's name helper out of the page.
const act=(page:Page,source:string):Promise<any>=>page.evaluate(`window.act(${source})`);
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
const box=(page:Page,seq:number)=>page.getByLabel(`근거 ${seq} 선택`,{exact:true});
const state=(page:Page)=>page.evaluate(()=>{const c=(window as any).controller;return structuredClone({page:c.page,pages:c.pages,selected:c.selected,draft:c.draft,review:c.review,form:c.form,busy:c.busy,error:c.error,reviewError:c.reviewError,feedback:c.feedback,text:c.text});});
const sent=(page:Page):Promise<number>=>page.evaluate(()=>(window as any).sent.length);
const asked=(page:Page):Promise<number>=>page.evaluate(()=>(window as any).asked.length);
const answer=(page:Page,value:boolean)=>page.evaluate(value=>{(window as any).answer=value;},value);
/** Settles one reply and waits long enough for its handlers to run. */
const settle=(page:Page,index:number,status:number,body:unknown)=>page.evaluate(async([index,status,body])=>{const reply=(window as any).sent[index as number];if(status)reply.settle(status,body);else reply.fail();await new Promise(resolve=>setTimeout(resolve,50));},[index,status,body] as const);
const query=async(page:Page,from=120)=>{const index=await sent(page);await button(page,'조회 적용').click();await page.waitForFunction(n=>(window as any).sent.length>n,index);await settle(page,index,200,reply(from,50,'two'));await box(page,from).waitFor();};
const prepare=async(page:Page)=>{
 await query(page);await box(page,120).check();await box(page,118).check();await button(page,'선택 근거로 인계 초안 만들기').click();await page.getByLabel('수동 메모',{exact:true}).fill('작성한 메모');
 await button(page,'선택 근거 검토 시작').click();await page.getByLabel('현재 검토 근거').waitFor();
};
const clearName='화면 이력 자료 비우기',clear=(page:Page)=>button(page,clearName);
const EMPTY={page:null,pages:0,selected:[],draft:null,review:null,busy:false,error:'',reviewError:'',text:''};

test('a late 409 from a cancelled query cannot discard newer evidence',async t=>{
 const page=await open(t);await prepare(page);const before=await state(page);
 // The next page is requested and cancelled; its 409 arrives after the wait ended.
 await answer(page,true);await button(page,'다음 구간 조회').click();await button(page,'조회 대기 취소').click();const waiting=await state(page);
 await settle(page,1,409,changed);assert.deepEqual(await state(page),waiting);assert.deepEqual(waiting.page,before.page);assert.deepEqual(waiting.selected,before.selected);
 // It also cannot end a newer query that is still waiting.
 await button(page,'다음 구간 조회').click();await button(page,'조회 대기 취소').click();await button(page,'다음 구간 조회').click();
 await settle(page,2,409,changed);assert.equal((await state(page)).busy,true);assert.equal((await state(page)).error,'');
 await settle(page,3,200,reply(70,20));assert.equal((await state(page)).page.records.length,70);
});

test('a current 409 still discards the old evidence and keeps the notes',async t=>{
 const page=await open(t);await prepare(page);await button(page,'다음 구간 조회').click();await settle(page,1,409,changed);
 const after=await state(page);assert.equal(after.page,null);assert.deepEqual(after.selected,[]);assert.equal(after.busy,false);assert.match(after.error,/새 조회를 적용/);assert.equal(after.draft.manual.notes,'작성한 메모');
});

test('cancelling keeps everything, including a waiting query; accepting clears only this view',async t=>{
 const page=await open(t);await page.getByLabel('조회 세션 ID').fill('s');await prepare(page);const ready=await state(page);
 await answer(page,false);await clear(page).click();assert.equal(await asked(page),1);assert.deepEqual(await state(page),ready);
 await button(page,'다음 구간 조회').click();const waiting=await state(page);assert.equal(waiting.busy,true);
 await clear(page).click();assert.equal(await asked(page),2);assert.deepEqual(await state(page),waiting);assert.equal(await page.evaluate(()=>(window as any).sent[1].signal.aborted),false);
 await answer(page,true);await clear(page).click();
 const {feedback,...after}=await state(page);assert.deepEqual(after,{...EMPTY,form:ready.form});assert.match(feedback,/비웠습니다/);assert.match(feedback,/서버 처리의 중단 여부는 미확인/);
 assert.equal(await page.evaluate(()=>(window as any).sent[1].signal.aborted),true);assert.equal(await sent(page),2);
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent),clearName);assert.equal(await clear(page).getAttribute('aria-disabled'),'true');
 const count=await asked(page);await clear(page).click({force:true});assert.equal(await asked(page),count);
 // The observed workspace stays usable without a new snapshot.
 await query(page,60);assert.equal((await state(page)).page.records[0].seq,60);
});

test('late success, conflict and failure replies cannot refill or disturb the cleared view',async t=>{
 const page=await open(t);
 for(const [status,body]of [[200,reply(120,5)],[409,changed],[500,{error:'late'}],[0,null]] as const){
  const index=await sent(page);await button(page,'조회 적용').click();await clear(page).click();const cleared=await state(page);assert.equal(cleared.page,null);assert.equal(cleared.busy,false);
  await settle(page,index,status,body);assert.deepEqual(await state(page),cleared,String(status));
  // Nor may it end the wait or replace the result of a query started after clearing.
  await button(page,'조회 적용').click();const next=await sent(page)-1;await clear(page).click();await button(page,'조회 적용').click();const waiting=await state(page);
  await settle(page,next,status,body);assert.deepEqual(await state(page),waiting,String(status));
  await settle(page,next+1,200,reply(90,5));assert.equal((await state(page)).page.records[0].seq,90);await clear(page).click();
 }
 assert.equal(await asked(page),0);
});

test('callbacks kept from before clearing have no effect on the cleared or a newer view',async t=>{
 const page=await open(t);await prepare(page);
 await page.evaluate("{const w=window;w.old=w.controller;w.page=w.old.page;w.clicked=0;HTMLAnchorElement.prototype.click=()=>{w.clicked++;};Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{w.clicked++;}}});}");
 const stale=`()=>{const c=window.old;return [c.clearView(),c.restoreApplied(),c.cancelLoad(),c.toggle('119:k119'),c.selectVisible(window.page,['119:k119']),c.clearSelection(),c.startReview(),c.stopReview(),c.createDraft(),c.edit('notes','옛 메모'),c.download('text'),c.download('markdown'),void c.copy(),void c.load(true),void c.load()];}`;
 const check=async(label:string)=>{const before=await state(page),requests=await sent(page),count=await asked(page);await act(page,stale);await page.waitForTimeout(50);
  assert.deepEqual(await state(page),before,label);assert.equal(await sent(page),requests,label);assert.equal(await asked(page),count,label);assert.equal(await page.evaluate(()=>(window as any).clicked),0,label);};
 // Same tick, before React renders the cleared view.
 const requests=await sent(page);await act(page,`c=>{c.clearView();(${stale})();}`);await page.waitForTimeout(50);
 const {feedback,form,...cleared}=await state(page);assert.deepEqual(cleared,EMPTY);assert.match(feedback,/비웠습니다/);assert.equal(await sent(page),requests);
 await check('cleared');
 await button(page,'조회 적용').click();await check('newer query waiting');await settle(page,await sent(page)-1,200,reply(120,50,'two'));
 await box(page,120).check();await button(page,'선택 근거로 인계 초안 만들기').click();await page.getByLabel('수동 메모',{exact:true}).fill('새 메모');await button(page,'선택 근거 검토 시작').click();await page.getByLabel('현재 검토 근거').waitFor();
 await check('newer evidence');
});

test('an earlier restore of applied conditions cannot change the inputs kept by clearing',async t=>{
 const page=await open(t);await query(page);await page.getByLabel('조회 세션 ID').fill('바꾼 입력');await page.evaluate('window.old=window.controller');
 await clear(page).click();const cleared=await state(page);assert.equal(cleared.form.sessionId,'바꾼 입력');
 assert.equal(await act(page,'()=>window.old.restoreApplied()'),false);assert.deepEqual(await state(page),cleared);
});

test('an input change or session preparation kept from before clearing cannot touch a newer review',async t=>{
 const page=await open(t);await prepare(page);await page.evaluate('window.old=window.controller');await clear(page).click();
 await query(page);await box(page,120).check();await button(page,'선택 근거 검토 시작').click();await page.getByLabel('현재 검토 근거').waitFor();
 const snapshot=async()=>({...await state(page),reveal:await page.evaluate(()=>(window as any).controller.historyReveal)}),before=await snapshot();assert(before.review);
 assert.equal(await act(page,"()=>window.old.prepareSessionScope({provider:'codex',projectId:'p',sessionId:'옛 세션'})"),null);assert.deepEqual(await snapshot(),before);
 await act(page,"()=>window.old.setForm(form=>({...form,sessionId:'옛 세션'}))");assert.deepEqual(await snapshot(),before);
 // The current render still edits its own inputs.
 await act(page,"c=>c.stopReview()");assert.equal((await act(page,"c=>c.prepareSessionScope({provider:'codex',projectId:'p',sessionId:'새 세션'})")).sessionId,'새 세션');
 assert.equal((await snapshot()).reveal,before.reveal+1);
});

test('a note, review, scope or version change during confirmation refuses clearing',async t=>{
 const page=await open(t);await prepare(page);
 for(const [label,during]of [['note',"c.edit('notes','확인 중 메모')"],['review','(c.stopReview(),c.startReview())'],['scope',"c.receiveScope('F:/B','"+V1+"')"],['version',"c.receiveScope('F:/B','"+V2+"')"]] as const){
  const result=await act(page,`c=>{window.during=()=>{window.during=undefined;${during};};return c.clearView();}`),after=await state(page);
  assert.equal(result,false,label);assert.equal(after.draft.manual.notes,'확인 중 메모',label);assert.doesNotMatch(after.feedback,/비웠습니다\. 조회 입력/,label);
  if(label!=='version')assert.deepEqual(after.selected,['120:k120','118:k118'],label);
 }
});

test('an error alone and evidence from a changed workspace can be cleared; an empty view asks nothing',async t=>{
 const page=await open(t);assert.equal(await clear(page).getAttribute('aria-disabled'),'true');assert.equal(await act(page,'c=>c.clearView()'),false);
 await button(page,'조회 적용').click();await settle(page,0,500,{error:'합성 오류'});assert.equal((await state(page)).error,'합성 오류');
 await clear(page).click();assert.equal((await state(page)).error,'');assert.equal(await asked(page),0);
 await query(page);await box(page,120).check();await act(page,`c=>c.receiveScope('F:/B','${V1}')`);assert.equal((await state(page)).selected.length,1);
 await clear(page).click();const after=await state(page);assert.equal(after.page,null);assert.deepEqual(after.selected,[]);
 // Nothing is left to hold back, so a later scope change has nothing to announce as kept.
 await act(page,`c=>c.receiveScope('F:/A','${V1}')`);assert.doesNotMatch((await state(page)).feedback,/보존합니다/);
});

test('a clipboard reply that arrives after clearing cannot replace the notice',async t=>{
 const page=await open(t);await prepare(page);await page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise(resolve=>{window.copied=resolve;})}})");
 await button(page,'인계 복사').click();await page.waitForFunction(()=>(window as any).copied);await clear(page).click();const cleared=await state(page);
 await page.evaluate(async()=>{(window as any).copied();await new Promise(resolve=>setTimeout(resolve,50));});assert.deepEqual(await state(page),cleared);
});

test('Markdown download holds the shown preview and stops once the source version changes',async t=>{
 const page=await open(t);await prepare(page);await page.getByLabel('수동 메모',{exact:true}).fill('```\n<b>메모</b> 😀');
 const shown=(await state(page)).text,[file]=await Promise.all([page.waitForEvent('download'),button(page,'Markdown 내보내기').click()]);
 assert.match(file.suggestedFilename(),/^devspace-handoff-\d{4}-\d{2}-\d{2}\.md$/);const saved=await readFile(await file.path(),'utf8');
 assert.match(saved,/\n````text\n/);assert(saved.endsWith(shown+'\n````\n'));assert(shown.includes('<b>메모</b> 😀'));
 await act(page,`c=>c.receiveScope('F:/A','${V2}')`);assert(await button(page,'Markdown 내보내기').isDisabled());
});

test('clearing fences every earlier receipt while the observed workspace is kept',()=>{
 const guard=new HistoryScopeGuard();guard.invalidateReceipts();assert.equal(guard.capture(),undefined);guard.receive('F:/A');const old=[];
 for(let i=0;i<3;i++){old.push(guard.capture());guard.invalidateReceipts();for(const receipt of old)assert.equal(guard.matches(receipt),false);assert.equal(guard.capture()?.workspace,'workspace:F:/A');assert(guard.matches(guard.capture()));}
 assert.equal(guard.receive('F:/A'),false);
});
