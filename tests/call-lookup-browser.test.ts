import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {chromium,type Page} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic records only: the real panels and history hook run in one owned headless page with a stubbed history reply.
const at='2026-11-09T00:00:00.000Z',base='http://lookup.test/';
const records=(from:number,n:number)=>Array.from({length:n},(_,i)=>({seq:from-i,key:'k'+(from-i),projectId:from-i===75?'gone':'p',projectName:'P',sessionId:from-i===74?'   ':(from-i)%2?'odd':'even',sessionName:'S',
 occurredAt:at,observedAt:at,kind:(from-i)%2?'tool.completed':'tool.started',activity:'neutral',outcome:'unknown',toolId:from-i===71?'tail-call':from-i===73?'L'.repeat(1000):from-i>73&&from-i<77?'scope-call':(from-i)%2?'Shared':'shared',targets:[],
 source:{kind:'rollout',file:'fixture',byteOffset:i,historical:true},partialSession:false}));
const reply=(from:number,n:number,nextCursor?:string)=>({filters:{projectId:'all',sessionId:'',from:'2026-11-08T00:00:00.000Z',to:'2026-11-10T00:00:00.000Z',failuresOnly:false},
 anchor:200,fetchedAt:at,records:records(from,n),nextCursor,coverage:{days:30,pageSize:50,scanned:n,scanLimit:5000,skipped:0,periodClamped:false,partialSession:false,byteLimited:false}});
let bundled:Promise<string>|undefined;
const script=()=>bundled??=build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},
 stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {useState} from 'react';
  import {createRoot} from 'react-dom/client';
  import {flushSync} from 'react-dom';
  import {HistoryHandoff} from './src/HistoryHandoff.tsx';
  import {SessionCallLookup} from './src/SessionCallLookup.tsx';
  import {useHistoryHandoff} from './src/use-history-handoff.ts';
  function History(){const controller=useHistoryHandoff();window.controller=controller;return <HistoryHandoff controller={controller} projects={[{id:'p',name:'P'}]} sessions={[]} mobile/>;}
  function Session(){const [props,setProps]=useState(window.initial);window.update=next=>flushSync(()=>setProps(next));return <SessionCallLookup {...props} sessions={[props.session]} observing/>;}
  window.act=action=>flushSync(()=>action(window.controller));
  createRoot(document.querySelector('main')).render(window.initial?<Session/>:<History/>);
 `}}).then(result=>result.outputFiles.find(file=>file.path.endsWith('.js'))!.text);
async function open(t:TestContext,initial?:unknown){
 const content=await script(),browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(8000);
 const failures:string[]=[];page.on('pageerror',error=>failures.push(error.message));t.after(()=>assert.deepEqual(failures,[]));
 let requests=0;
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.href===base)return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});
  if(url.pathname!=='/api/history')return route.abort();
  const cursor=url.searchParams.get('cursor');requests++;
  return route.fulfill({json:cursor==='two'?reply(150,50,'three'):cursor==='three'?reply(100,30):reply(200,50,'two')});
 });
 await page.goto(base);
 await page.evaluate(initial=>{const w=window as any;w.initial=initial;w.asked=[];w.answer=true;window.confirm=message=>{w.asked.push(message);return w.answer;};},initial);
 await page.addScriptTag({content});
 return {page,requests:()=>requests};
}
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
const input=(page:Page)=>page.getByLabel('불러온 정확한 호출 ID');
const rows=(page:Page)=>page.locator('.history-call-lookup-results > li').count();
const count=(page:Page,text:string)=>page.locator('.history-call-lookup').getByText(text).waitFor();
const selected=(page:Page):Promise<string[]>=>page.evaluate(()=>(window as any).controller.selected);
const more='같은 호출 ID 근거 더 표시',fold='같은 호출 ID 처음 10건만 표시';
async function history(t:TestContext,pages=1){
 const opened=await open(t),{page}=opened;await button(page,'조회 적용').click();await page.getByText('불러온 50건 ·').first().waitFor();
 for(const total of [100,130].slice(0,pages-1)){await button(page,'다음 구간 조회').click();await page.locator('.history-scope').getByText(`불러온 ${total}건 ·`).waitFor();}
 return opened;
}

test('session lookup keeps the typed ID for new events and clears it for every scope change',async t=>{
 const event=(key:string,patch={})=>({key,kind:'tool.started',sessionId:'s',projectId:'p',toolId:'call-1',occurredAt:at,observedAt:at,evidence:{source:'rollout',historical:false},...patch});
 const props={workspace:'w',session:{id:'s',projectId:'p',provider:'codex'},events:[event('a')]};
 const {page,requests}=await open(t,props),field=page.getByLabel('받은 정확한 호출 ID'),update=(next:unknown)=>page.evaluate(next=>(window as any).update(next),next);
 await field.fill('call-1');await page.getByText('정확히 일치 1개').waitFor();
 await update({...props,session:{...props.session},events:[event('a'),event('b',{kind:'tool.completed'})]});
 assert.equal(await field.inputValue(),'call-1');await page.getByText('정확히 일치 2개').waitFor();assert.equal(await field.evaluate(node=>node===document.activeElement),true);
 assert.equal(await page.locator('.session-call-groups > li').innerText(),'수신 기록 · 요청 1개 · 결과 1개');assert.equal(await page.locator('.session-call-rows > li').count(),2);
 for(const next of [{...props,workspace:'other'},{...props,session:{...props.session,id:'s2'}},{...props,session:{...props.session,projectId:'q'}},{...props,session:{...props.session,provider:'claude'}}]){
  await update(props);await field.fill('call-1');await update(next);assert.equal(await field.inputValue(),'');assert.equal(await page.locator('.session-call-rows').count(),0);
 }
 assert.equal(requests(),0);
});

const insert=async(page:Page,field:ReturnType<Page['getByLabel']>,text:string)=>{await field.fill('');await field.focus();await page.keyboard.insertText(text);};
test('session lookup rejects inserted text with a line break or past 1000 characters instead of repairing it',async t=>{
 const long='L'.repeat(1000),event=(key:string,toolId:string)=>({key,kind:'tool.started',sessionId:'s',projectId:'p',toolId,occurredAt:at,observedAt:at,evidence:{source:'rollout',historical:false}});
 const {page}=await open(t,{workspace:'w',session:{id:'s',projectId:'p',provider:'codex'},events:[event('a','call-1'),event('b',long)]}),field=page.getByLabel('받은 정확한 호출 ID'),found=page.locator('.session-call-rows > li');
 for(const text of ['call-1\n','\ncall-1','call-1\r\n',long+'L',long+'\n']){
  await insert(page,field,text);await page.getByText('호출 ID 형식 미확인 ·').waitFor();assert.equal(await found.count(),0);assert.equal(await field.getAttribute('aria-invalid'),'true');
 }
 for(const text of ['call-1',long]){await insert(page,field,text);await page.getByText('정확히 일치 1개').waitFor();assert.equal(await found.count(),1);assert.notEqual(await field.getAttribute('aria-invalid'),'true');}
 await field.press('Enter');assert.equal(await field.inputValue(),long);assert.equal(await found.count(),1);
});

test('history lookup rejects the same inserted text and offers nothing to select',async t=>{
 const {page}=await history(t,3),long='L'.repeat(1000),add=page.locator('.history-call-lookup-results button');
 for(const text of ['shared\n','\nshared','shared\r\n',long+'L',long+'\n']){
  await insert(page,input(page),text);await count(page,'호출 ID 형식 미확인');assert.equal(await rows(page),0);assert.equal(await add.count(),0);assert.equal(await input(page).getAttribute('aria-invalid'),'true');
 }
 assert.deepEqual(await selected(page),[]);
 await insert(page,input(page),long);await count(page,'정확 일치 1건');assert.equal(await add.count(),1);
});

test('history lookup is exact, expands by ten and folds, and leaves the ordinary list alone',async t=>{
 const {page,requests}=await history(t),sent=requests();await page.getByLabel('불러온 근거 찾기').fill('even');
 await input(page).fill('shared');await count(page,'정확 일치 25건 · 요청 25건 · 결과 0건 · 권한 요청 0건');assert.equal(await rows(page),10);
 await input(page).press('Enter');assert.equal(await input(page).inputValue(),'shared');await button(page,more).click();assert.equal(await rows(page),20);await button(page,more).click();assert.equal(await rows(page),25);
 assert.equal(await button(page,more).getAttribute('aria-disabled'),'true');await button(page,fold).click();assert.equal(await rows(page),10);
 await input(page).fill('Shared');await count(page,'정확 일치 25건 · 요청 0건 · 결과 25건');
 await input(page).fill('shared ');await count(page,'호출 ID 형식 미확인');assert.equal(await rows(page),0);
 assert.equal(await page.getByLabel('불러온 근거 찾기').inputValue(),'even');assert.deepEqual(await selected(page),[]);assert.equal(requests(),sent);
});

test('a longer or replaced list keeps the ID but folds the expansion',async t=>{
 const {page}=await history(t);await input(page).fill('shared');await button(page,more).click();assert.equal(await rows(page),20);
 await button(page,'다음 구간 조회').click();await count(page,'불러온 100건 · 정확 일치 50건');assert.equal(await input(page).inputValue(),'shared');assert.equal(await rows(page),10);
 await button(page,more).click();assert.equal(await rows(page),20);await button(page,'조회 적용').click();await count(page,'불러온 50건 · 정확 일치 25건');assert.equal(await rows(page),10);
});

test('one distant match is added alone, asks before dropping an edited draft, and stops at 100',async t=>{
 const {page}=await history(t,3),add='원래 조회 위치 130 근거 추가 선택';
 await page.getByLabel('근거 200 선택',{exact:true}).check();await button(page,'선택 근거로 인계 초안 만들기').click();await page.getByLabel('수동 메모',{exact:true}).fill('메모');
 await input(page).fill('tail-call');await count(page,'정확 일치 1건');
 await page.evaluate(()=>{(window as any).answer=false;});await button(page,add).click();
 assert.deepEqual(await selected(page),['200:k200']);assert.equal(await page.getByLabel('수동 메모',{exact:true}).inputValue(),'메모');assert.equal(await page.evaluate(()=>(window as any).asked.length),1);
 await page.evaluate(()=>{(window as any).answer=true;});await button(page,add).click();const done=button(page,'원래 조회 위치 130 근거 이미 선택됨');await done.waitFor();
 assert.deepEqual(await selected(page),['200:k200','71:k71']);assert.equal(await done.evaluate(node=>node===document.activeElement),true);
 await done.click({force:true});assert.deepEqual(await selected(page),['200:k200','71:k71']);
 assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>c.clearSelection())),true);
 assert.equal(await page.evaluate(()=>(window as any).act((c:any)=>c.selectVisible(c.page,c.page.records.slice(0,100).map((e:any)=>e.seq+':'+e.key)))),true);
 await count(page,'이미 100건을 선택해 보류합니다');assert.equal(await button(page,add).getAttribute('aria-disabled'),'true');
 await button(page,add).click({force:true});assert.equal((await selected(page)).length,100);
});

test('a blank session ID or an unregistered project never matches and cannot be added',async t=>{
 const {page}=await history(t,3);await input(page).fill('scope-call');await page.locator('.history-call-lookup-results').waitFor();
 assert.equal(await rows(page),1);await count(page,'정확 일치 1건');await count(page,'세션 ID가 비었거나 등록되지 않은 프로젝트의 기록 2건 제외');
 const add=page.locator('.history-call-lookup-results button');assert.equal(await add.count(),1);await button(page,'원래 조회 위치 125 근거 추가 선택').click();
 await button(page,'원래 조회 위치 125 근거 이미 선택됨').waitFor();assert.deepEqual(await selected(page),['76:k76']);
});

test('changed query conditions lock the lookup, hide its rows and restore them with the applied conditions',async t=>{
 const {page}=await history(t);await input(page).fill('shared');assert.equal(await rows(page),10);
 await page.getByLabel('실패 기록만').check();await count(page,'찾기 결과를 숨겼습니다');assert.equal(await rows(page),0);assert.equal(await input(page).isDisabled(),true);
 await page.getByLabel('실패 기록만').uncheck();await count(page,'정확 일치 25건');assert.equal(await input(page).inputValue(),'shared');
});
