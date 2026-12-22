import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {chromium,type Page} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic records only: the real hook and panel run in one owned headless page with a stubbed history reply.
const at='2026-11-09T00:00:00.000Z',base='http://history.test/';
const records=(from:number,n:number)=>Array.from({length:n},(_,i)=>({seq:from-i,key:'k'+(from-i),projectId:'p',projectName:'P',sessionId:'s',sessionName:'S',
 occurredAt:at,observedAt:at,kind:'tool.completed',activity:'neutral',outcome:'unknown',tool:(from-i)%2?'Odd':'Even',targets:[],
 source:{kind:'rollout',file:'fixture',byteOffset:i,historical:true},partialSession:false}));
const reply=(from:number,n:number,nextCursor?:string)=>({filters:{projectId:'all',sessionId:'',from:'2026-11-08T00:00:00.000Z',to:'2026-11-10T00:00:00.000Z',failuresOnly:false},
 anchor:120,fetchedAt:at,records:records(from,n),nextCursor,coverage:{days:30,pageSize:50,scanned:n,scanLimit:5000,skipped:0,periodClamped:false,partialSession:false,byteLimited:false}});
let bundled:Promise<string>|undefined;
const script=()=>bundled??=build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},
 stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {createRoot} from 'react-dom/client';
  import {flushSync} from 'react-dom';
  import {HistoryHandoff} from './src/HistoryHandoff.tsx';
  import {useHistoryHandoff} from './src/use-history-handoff.ts';
  function App(){const controller=useHistoryHandoff();window.controller=controller;return <HistoryHandoff controller={controller} projects={[]} sessions={[]} mobile/>;}
  // Direct controller calls run outside React events; flushing makes their render visible to the next read.
  window.act=action=>flushSync(()=>action(window.controller));
  createRoot(document.querySelector('main')).render(<App/>);
 `}}).then(result=>result.outputFiles.find(file=>file.path.endsWith('.js'))!.text);

async function open(t:TestContext){
 const content=await script(),browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(8000);
 const failures:string[]=[];page.on('pageerror',error=>failures.push(error.message));t.after(()=>assert.deepEqual(failures,[]));
 let requests=0;
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.href===base)return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});
  if(url.pathname!=='/api/history')return route.abort();
  const cursor=url.searchParams.get('cursor');requests++;
  return route.fulfill({json:cursor==='two'?reply(70,50,'three'):cursor==='three'?reply(20,20):reply(120,50,'two')});
 });
 await page.goto(base);
 // Dialogs are answered by a recorded stub, so no native dialog can block the page.
 await page.evaluate(()=>{const w=window as any;w.asked=[];w.answer=true;window.confirm=message=>{w.asked.push(message);w.during?.();return w.answer;};});
 await page.addScriptTag({content});
 await page.getByRole('button',{name:'조회 적용'}).click();await box(page,120).waitFor();
 return {page,requests:()=>requests};
}
const box=(page:Page,seq:number)=>page.getByLabel(`근거 ${seq} 선택`,{exact:true});
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
const onlySelected=(page:Page)=>page.getByLabel('선택한 근거만 표시');
const selected=(page:Page):Promise<string[]>=>page.evaluate(()=>(window as any).controller.selected);
const rows=(page:Page)=>page.locator('.history-records > li').count();
const focused=(page:Page)=>page.evaluate(()=>document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent||'');
const state=(page:Page)=>page.evaluate(()=>{const c=(window as any).controller;return structuredClone({page:c.page,selected:c.selected,draft:c.draft,review:c.review,reviewIndex:c.reviewIndex,form:c.form,text:c.text});});
const answer=(page:Page,value:boolean)=>page.evaluate(value=>{(window as any).answer=value;},value);
const asked=(page:Page):Promise<string[]>=>page.evaluate(()=>(window as any).asked);
const clear='선택 근거 모두 해제',selectAll='현재 표시된 근거 모두 선택',compose='선택 근거로 인계 초안 만들기';
const pick=async(page:Page,...seqs:number[])=>{for(const seq of seqs)await box(page,seq).check();};
const review=async(page:Page)=>{await button(page,'선택 근거 검토 시작').click();await page.getByLabel('현재 검토 근거').waitFor();};
const edit=async(page:Page)=>{await button(page,compose).click();await page.getByLabel('수동 메모',{exact:true}).fill('작성한 메모');};

test('selected-only view leaves the query, selection, draft and frozen review unchanged',async t=>{
 const {page,requests}=await open(t);await pick(page,120,118,113);await edit(page);await review(page);
 const before=await state(page),sent=requests();assert(before.review);
 await onlySelected(page).check();assert.equal(await rows(page),3);assert.deepEqual(await state(page),before);
 assert.deepEqual(await page.locator('.history-records > li').evaluateAll(items=>items.map(item=>(item as HTMLLIElement).value)),[1,3,8]);
 await page.getByLabel('불러온 근거 찾기').fill('odd');assert.equal(await rows(page),1);assert.match(await page.locator('.history-record-window').innerText(),/표시 밖 선택 2건/);
 await page.getByLabel('불러온 근거 찾기').fill('');await onlySelected(page).uncheck();
 assert.equal(await rows(page),10);assert.deepEqual(await state(page),before);assert.equal(requests(),sent);assert.deepEqual(await asked(page),[]);
});

test('cancelling a deselection keeps the row and its focus; confirming moves focus to the view filter',async t=>{
 const {page}=await open(t);await pick(page,120,119);await edit(page);await onlySelected(page).check();
 const before=await state(page);await answer(page,false);await box(page,119).focus();await page.keyboard.press('Space');
 assert.equal((await asked(page)).length,1);assert.deepEqual(await state(page),before);assert(await box(page,119).isChecked());assert.equal(await focused(page),'근거 119 선택');
 await answer(page,true);await page.keyboard.press('Space');await box(page,119).waitFor({state:'detached'});
 assert.deepEqual(await selected(page),['120:k120']);assert.equal((await state(page)).draft,null);assert.equal(await focused(page),'선택한 근거만 표시');
});

test('a row removed while focus is elsewhere does not take that focus',async t=>{
 const {page}=await open(t);await pick(page,120,119);await onlySelected(page).check();
 await page.getByLabel('불러온 근거 찾기').focus();await page.evaluate(()=>(window as any).act((c:any)=>c.toggle('119:k119')));
 await box(page,119).waitFor({state:'detached'});assert.equal(await focused(page),'불러온 근거 찾기');
});

test('bulk selection appends only displayed rows and a cancelled confirmation changes nothing',async t=>{
 const {page}=await open(t);await button(page,'불러온 근거 더 표시').click();await pick(page,105,119);
 await button(page,'처음 10건만 표시').click();await edit(page);await review(page);
 const before=await state(page);await answer(page,false);await button(page,selectAll).click();
 assert.equal((await asked(page)).length,1);assert.deepEqual(await state(page),before);
 await answer(page,true);await button(page,selectAll).click();
 assert.deepEqual(await selected(page),['105:k105','119:k119',...[120,118,117,116,115,114,113,112,111].map(n=>`${n}:k${n}`)]);
 const after=await state(page);assert.equal(after.draft,null);assert.equal(after.review,null);assert.equal(await focused(page),selectAll);
 await edit(page);const kept=await state(page),count=(await asked(page)).length;
 await button(page,selectAll).click({force:true});assert.deepEqual(await state(page),kept);assert.equal((await asked(page)).length,count);
});

test('bulk selection past 100 is refused whole, and foreign or replaced-page IDs are refused',async t=>{
 const {page}=await open(t);
 await button(page,'다음 구간 조회').click();await page.getByText('2/10페이지').waitFor();await button(page,'다음 구간 조회').click();await page.getByText('불러온 120건 ·').waitFor();
 const call=(from:number,to:number)=>page.evaluate(([from,to])=>(window as any).act((c:any)=>c.selectVisible(c.page,c.page.records.slice(from,to).map((e:any)=>e.seq+':'+e.key))),[from,to]);
 assert.equal(await call(20,115),true);assert.equal((await selected(page)).length,95);
 await edit(page);const before=await state(page);
 await button(page,selectAll).click({force:true});assert.equal(await call(0,6),false);
 assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>c.selectVisible(c.page,['999:k999']))),false);
 assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>c.selectVisible(structuredClone(c.page),['120:k120']))),false);
 assert.deepEqual(await state(page),before);assert.deepEqual(await asked(page),[]);
 assert.match(await page.locator('.history-record-window').innerText(),/합계 105건으로 선택 상한 100건을 넘어 보류/);
 assert.equal(await call(0,5),true);assert.equal((await selected(page)).length,100);
});

test('clearing removes selection, draft and review after confirmation but keeps the page and view conditions',async t=>{
 const {page,requests}=await open(t);await page.getByLabel('불러온 근거 찾기').fill('even');await page.getByLabel('불러온 근거 표시 종류').selectOption('tool.completed');
 await pick(page,120,118);await edit(page);await review(page);await onlySelected(page).check();
 const before=await state(page),sent=requests();await answer(page,false);await button(page,clear).click();
 assert.equal((await asked(page)).length,1);assert.deepEqual(await state(page),before);assert.equal(await focused(page),clear);
 await answer(page,true);await button(page,clear).click();
 const after=await state(page);assert.deepEqual(after,{...before,selected:[],draft:null,review:null,reviewIndex:0,text:''});
 assert.equal(await focused(page),clear);assert.equal(requests(),sent);
 assert.equal(await page.getByLabel('불러온 근거 찾기').inputValue(),'even');assert.equal(await page.getByLabel('불러온 근거 표시 종류').inputValue(),'tool.completed');assert(await onlySelected(page).isChecked());assert.equal(await rows(page),0);
 const count=(await asked(page)).length;await button(page,clear).click({force:true});assert.equal((await asked(page)).length,count);
 await onlySelected(page).uncheck();await pick(page,116);assert.deepEqual(await selected(page),['116:k116']);
 await button(page,clear).click();assert.deepEqual(await selected(page),[]);assert.equal((await asked(page)).length,count);
});

test('an open review alone also asks before clearing',async t=>{
 const {page}=await open(t);await pick(page,120);await review(page);const before=await state(page);
 await answer(page,false);await button(page,clear).click();assert.equal((await asked(page)).length,1);assert.deepEqual(await state(page),before);
});

test('a scope change during confirmation or a stale render cannot edit the selection',async t=>{
 const {page}=await open(t);await pick(page,120,119);
 const stale=await page.evaluateHandle(()=>(window as any).controller);await pick(page,118);
 const current=await state(page);
 assert.deepEqual(await stale.evaluate((c:any)=>(window as any).act(()=>[c.clearSelection(),c.selectVisible(c.page,['117:k117']),c.toggle('117:k117')])),[false,false,false]);
 assert.deepEqual(await state(page),current);
 await edit(page);
 for(const action of ['clear','visible','toggle']){
  const before=await selected(page);
  const result=await page.evaluate(action=>{const w=window as any;return w.act((c:any)=>{w.during=()=>{w.during=undefined;c.receiveScope('workspace-'+action);};
   return action==='clear'?c.clearSelection():action==='visible'?c.selectVisible(c.page,['117:k117']):c.toggle('117:k117');});},action);
  assert.equal(result,false,action);assert.deepEqual(await selected(page),before);assert.equal((await state(page)).draft.manual.notes,'작성한 메모');
  if(action==='toggle')break;
  await answer(page,true);await button(page,'조회 적용').click();await page.waitForFunction(()=>!(window as any).controller.draft&&!(window as any).controller.busy);await pick(page,120,119);await edit(page);
 }
});

test('a call kept from before a review started cannot delete that review',async t=>{
 const {page}=await open(t);await pick(page,120,119);
 const stale=await page.evaluateHandle(()=>(window as any).controller);await review(page);const before=await state(page);
 assert.deepEqual(await stale.evaluate((c:any)=>(window as any).act(()=>[c.clearSelection(),c.selectVisible(c.page,['117:k117']),c.toggle('117:k117')])),[false,false,false]);
 assert.deepEqual(await state(page),before);assert.deepEqual(await asked(page),[]);
 assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>c.clearSelection())),true);assert.equal((await asked(page)).length,1);assert.deepEqual(await selected(page),[]);
 // The same holds before React renders the new review.
 await pick(page,120);assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>{c.startReview();return c.clearSelection();})),false);
 assert((await state(page)).review);assert.deepEqual(await selected(page),['120:k120']);
});

test('a note or review added during confirmation refuses the selection edit and is kept',async t=>{
 const {page}=await open(t);await pick(page,120,119);await edit(page);
 for(const change of ['note','review'])for(const action of ['clear','visible','toggle']){
  const count=(await asked(page)).length,note=change+' '+action;
  const result=await page.evaluate(([change,action,note])=>{const w=window as any;return w.act((c:any)=>{w.during=()=>{w.during=undefined;if(change==='note')c.edit('notes',note);else c.startReview();};
   return action==='clear'?c.clearSelection():action==='visible'?c.selectVisible(c.page,['117:k117']):c.toggle('117:k117');});},[change,action,note]);
  const after=await state(page);assert.equal(result,false,note);assert.equal((await asked(page)).length,count+1);
  assert.deepEqual(after.selected,['120:k120','119:k119'],note);assert.equal(after.draft.manual.notes,change==='note'?note:'note toggle');
  assert.equal(!!after.review,change==='review',note);
  if(change==='review')await page.evaluate(()=>(window as any).act((c:any)=>c.stopReview()));
 }
 await button(page,clear).click();assert.deepEqual(await selected(page),[]);assert.equal((await state(page)).draft,null);
});

test('a note typed just before a selection edit is kept, and an edit without a draft does not lock selection',async t=>{
 const {page}=await open(t);await pick(page,120);await button(page,compose).click();await page.getByLabel('수동 메모',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>{c.edit('notes','방금 쓴 메모');return c.clearSelection();})),false);
 assert.equal((await state(page)).draft.manual.notes,'방금 쓴 메모');assert.deepEqual(await selected(page),['120:k120']);
 await button(page,clear).click();assert.deepEqual(await selected(page),[]);
 await page.evaluate(()=>(window as any).act((c:any)=>c.edit('notes','초안 없음')));await pick(page,119);assert.deepEqual(await selected(page),['119:k119']);
});

test('a clipboard reply that arrives after clearing cannot replace the clearing notice',async t=>{
 const {page}=await open(t);
 // A string keeps the transpiler's name helper out of the page.
 await page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise((resolve,reject)=>{window.settle={resolve,reject};})}})");
 for(const outcome of ['resolve','reject']){
  await pick(page,120);await button(page,compose).click();await button(page,'인계 복사').click();await page.waitForFunction(()=>(window as any).settle);
  await button(page,clear).click();const notice=page.getByText('선택 근거 1건을 모두 해제했습니다.');await notice.waitFor();
  await page.evaluate(async outcome=>{const w=window as any;w.settle[outcome]();w.settle=undefined;await new Promise(resolve=>setTimeout(resolve,50));},outcome);
  assert(await notice.isVisible());assert.deepEqual(await selected(page),[]);
 }
 await pick(page,119);await button(page,compose).click();await button(page,'인계 복사').click();await page.evaluate(()=>(window as any).settle.resolve());
 await page.getByText('인계 묶음을 복사했습니다.').waitFor();
});
