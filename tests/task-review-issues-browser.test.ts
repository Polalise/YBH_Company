import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic manual records only: the real board runs in one owned headless page with every request aborted.
test('review windows expand locally, keep one board version, reset on another, and focus only a current issue card',async t=>{
 const bundle=await build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {useState} from 'react';import {flushSync} from 'react-dom';import {createRoot} from 'react-dom/client';
  import {TaskBoard} from './src/TaskBoard.tsx';
  const at='2026-11-09T00:00:00Z',task=i=>({id:'t'+i,projectId:'p',title:'카드 '+i,dependsOn:[],stage:'review',state:'pending',acceptanceCriteria:[],completionNote:'',studioSeat:'document',updatedAt:at,source:'manual',revision:1,artifact:{id:'doc',name:'문서',version:'v2'}});
  const link=(id,taskId,artifactVersion)=>({id,taskId,projectId:'p',artifactId:'doc',artifactVersion,kind:'review-handoff',state:'closed',source:'manual',revision:1,requesterSessionId:'a',reviewerSessionId:'b',note:'',history:[],updatedAt:at});
  // Card 0 has 45 links and every third one matches; cards 1-11 have one different link each.
  const make=(revision,fixed)=>({revision,tasks:Array.from({length:13},(_,i)=>task(i)),collaborations:[...Array.from({length:45},(_,i)=>link('m'+i,'t0',i%3?'v1':'v2')),...Array.from({length:11},(_,i)=>link('l'+i,'t'+(i+1),fixed===i+1?'v2':'v1'))]});
  function App(){const [state,setState]=useState({board:make(7),projectId:'all'});window.receive=(revision,fixed)=>flushSync(()=>setState(s=>({...s,board:make(revision,fixed)})));window.view=projectId=>flushSync(()=>setState(s=>({...s,projectId})));
   return <div className="app"><TaskBoard board={state.board} projects={[{id:'p',name:'P'}]} sessions={[]} projectId={state.projectId} onChange={async()=>{}} onSelect={()=>{window.selected=true;}}/></div>;}
  createRoot(document.querySelector('main')).render(<App/>);
 `}});
 const browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(8000);const failures:string[]=[],writes:string[]=[];page.on('pageerror',error=>failures.push(error.message));
 await page.route('**/*',route=>{const request=route.request();if(request.url()==='http://board.test/')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});if(request.method()!=='GET')writes.push(request.url());return route.abort();});
 await page.goto('http://board.test/');await page.addScriptTag({content:bundle.outputFiles.find(file=>file.path.endsWith('.js'))!.text});
 const receive=(revision:number,fixed?:number)=>page.evaluate(([r,f])=>(window as any).receive(r,f),[revision,fixed] as const),view=(id:string)=>page.evaluate(p=>(window as any).view(p),id);
 await page.getByRole('button',{name:'작업 추가',exact:true}).click();const draft=page.getByLabel('작업 제목',{exact:true});await draft.fill('작성 중 제목');

 const links=page.locator('article[data-task-id="t0"] .task-review-links-summary'),rows=links.locator('.task-review-link-items li'),more=links.getByRole('button',{name:'검토 연결 더 표시'}),fold=links.getByRole('button',{name:'처음 20건 연결만 표시'});
 await links.locator('summary').click();assert.match(await links.innerText(),/받은 연결 45건 · 산출물 표기 같음 15건 · 다름 30건 · 미확인 0건/);
 assert.equal(await rows.count(),20);await more.click();assert.equal(await rows.count(),40);await receive(7);assert.equal(await rows.count(),40);
 await more.click();assert.equal(await rows.count(),45);assert.equal(await more.getAttribute('aria-disabled'),'true');await more.click({force:true});assert.equal(await rows.count(),45);
 await receive(8);assert.equal(await rows.count(),20);await more.click();await fold.click();assert.equal(await rows.count(),20);await more.click();
 await links.getByLabel('검토 연결 표시 범위').selectOption('issues');assert.equal(await rows.count(),20);assert.deepEqual(await rows.evaluateAll(all=>all.slice(0,3).map(e=>(e as HTMLLIElement).value)),[2,3,5]);
 assert.match(await links.innerText(),/받은 연결 45건 · 산출물 표기 같음 15건 · 다름 30건/);

 const issues=page.locator('.task-review-issue-cards'),cards=issues.locator('ol>li'),next=issues.getByRole('button',{name:'검토 표기 카드 더 표시'});
 await issues.locator('summary').click();assert.match(await issues.locator('summary').innerText(),/12개 · 10개 표시/);await next.click();assert.equal(await cards.count(),12);
 await receive(8);assert.equal(await cards.count(),12);await view('p');assert.equal(await cards.count(),10);await next.click();await receive(9);assert.equal(await cards.count(),10);
 const go=(id:number)=>issues.getByRole('button',{name:new RegExp(`\\. 카드 ${id} · 검토 표기 카드로 초점 이동$`)}),focused=()=>page.evaluate(()=>(document.activeElement as HTMLElement)?.dataset.taskId);
 await go(3).click();assert.equal(await focused(),'t3');await go(4).click({modifiers:['Shift']});assert.notEqual(await focused(),'t4');await issues.getByText('초점 이동을 보류했습니다').waitFor();
 // A resolved card leaves the list, and the remaining rows still reach their own cards.
 await receive(10,3);assert.equal(await go(3).count(),0);await go(4).click();assert.equal(await focused(),'t4');
 assert.equal(await draft.inputValue(),'작성 중 제목');assert.equal(await page.evaluate(()=>(window as any).selected),undefined);assert.deepEqual([writes,failures],[[],[]]);
});
