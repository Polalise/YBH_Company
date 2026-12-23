import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic manual cards only: the real board runs in one owned headless page with every request aborted.
test('the real board lists direct references and explains an unknown path only while opened, without edits or requests',async t=>{
 const bundle=await build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {useState} from 'react';import {flushSync} from 'react-dom';import {createRoot} from 'react-dom/client';
  import {TaskBoard} from './src/TaskBoard.tsx';
  const task=(id,dependsOn=[],patch={})=>({id,projectId:'p',title:'카드 '+id,dependsOn,stage:'planning',state:'pending',acceptanceCriteria:[],completionNote:'',studioSeat:'document',updatedAt:'2026-11-09T00:00:00Z',source:'manual',revision:1,...patch});
  const cards=(last,patch)=>[task('root',['ok','a']),task('ok'),task('a',['b'],patch),task('b',last),task('foreign',['ok'],{projectId:'q',title:'FOREIGN_CANARY'})];
  function App(){const [board,setBoard]=useState({revision:7,tasks:cards(['MISSING_CANARY']),collaborations:[]});window.next=(revision,last,patch)=>flushSync(()=>setBoard({revision,tasks:cards(last,patch),collaborations:[]}));
   return <TaskBoard board={board} projects={[{id:'p',name:'P'}]} sessions={[]} projectId="p" onChange={async()=>{}} onSelect={()=>{window.selected=true;}}/>;}
  createRoot(document.querySelector('main')).render(<App/>);
 `}});
 const browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(8000);const failures:string[]=[],writes:string[]=[];page.on('pageerror',error=>failures.push(error.message));
 await page.route('**/*',route=>{const request=route.request();if(request.url()==='http://board.test/')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});if(request.method()!=='GET')writes.push(request.url());return route.abort();});
 await page.goto('http://board.test/');await page.addScriptTag({content:bundle.outputFiles.find(file=>file.path.endsWith('.js'))!.text});
 const card=(id:string)=>page.locator(`article[data-task-id="${id}"]`),next=(revision:number,last:string[],patch={})=>page.evaluate(([r,l,p])=>(window as any).next(r,l,p),[revision,last,patch] as const);
 await card('ok').getByText('수동 선행 상태 설명').click();const references=card('ok').getByRole('region',{name:'이 카드를 선행으로 적은 수동 카드'});
 assert.match(await references.innerText(),/다른 카드 3행 · 확인된 직접 참조 1건/);
 // Only the named focus button is set aside: any extra row or text in the list still fails.
 assert.deepEqual(await references.locator('ol').evaluateAll(lists=>lists.map(list=>{const copy=list.cloneNode(true) as HTMLElement,buttons=copy.querySelectorAll('li > button[aria-label="직접 참조 1 작업 카드로 초점 이동"]');buttons.forEach(button=>button.remove());return {rows:copy.children.length,buttons:buttons.length,text:copy.textContent};})),[{rows:1,buttons:1,text:'카드 root · 예정 · 수동 · 카드 revision 1'}]);

 await card('root').getByText('수동 선행 상태 설명').click();const trace=card('root').locator('.task-dependency-trace');
 assert.equal(await trace.count(),1);assert.doesNotMatch(await trace.evaluate(e=>e.textContent!),/카드 a|첫 미확인 사유/);
 await trace.locator('summary').click();await trace.getByText(/첫 미확인 사유: 선행 연결 누락/).waitFor();
 assert.deepEqual(await trace.locator('li').allInnerTexts(),['기준 카드의 선행 2 · 카드 a · 예정 · 수동 · 카드 revision 1','앞 카드의 선행 1 · 카드 b · 예정 · 수동 · 카드 revision 1']);
 // An open explanation follows the received board instead of keeping the earlier path, and closing removes it.
 await next(8,['a'],{title:'바뀐 이름',revision:2});assert.match(await trace.innerText(),/보드 revision 8[\s\S]*바뀐 이름[\s\S]*순환 연결/);assert.doesNotMatch(await trace.innerText(),/카드 a/);
 await trace.locator('summary').click();await page.waitForFunction(()=>!document.querySelector('.task-dependency-trace li'));
 await trace.locator('summary').click();await trace.locator('li').first().waitFor();await next(9,[]);assert.equal(await trace.count(),0);
 assert.doesNotMatch(await page.evaluate(()=>document.body.textContent!),/CANARY/);assert.equal(await page.evaluate(()=>(window as any).selected),undefined);
 assert.deepEqual([writes,failures],[[],[]]);
});
