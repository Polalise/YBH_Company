import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic manual cards only: the real board runs in one owned headless page with every request aborted.
test('the real board moves focus to a direct dependency and back through its reference, and holds unsafe clicks',async t=>{
 const bundle=await build({bundle:true,write:false,outdir:'unused',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import {useRef,useState} from 'react';import {flushSync} from 'react-dom';import {createRoot} from 'react-dom/client';
  import {TaskBoard} from './src/TaskBoard.tsx';
  const task=(id,dependsOn=[])=>({id,projectId:'p',title:'카드 '+id,dependsOn,stage:'planning',state:'pending',acceptanceCriteria:[],completionNote:'',studioSeat:'document',updatedAt:'2026-11-09T00:00:00Z',source:'manual',revision:1});
  const cards=ids=>[task('root',ids),task('ok')];
  function App(){const [board,setBoard]=useState({revision:7,tasks:cards(['missing','ok']),collaborations:[]}),composing=useRef(false);window.composing=composing;window.next=(revision,ids)=>flushSync(()=>setBoard({revision,tasks:cards(ids),collaborations:[]}));
   return <TaskBoard workspaceScope="F:/fixture" navigationComposition={composing} board={board} projects={[{id:'p',name:'P'}]} sessions={[]} projectId="p" onChange={async()=>{}} onSelect={()=>{window.selected=true;}}/>;}
  createRoot(document.querySelector('.app')).render(<App/>);
 `}});
 const browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(8000);const failures:string[]=[],requests:string[]=[];page.on('pageerror',error=>failures.push(error.message));
 await page.route('**/*',route=>{const url=route.request().url();if(url==='http://board.test/')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main class="app"></main>'});if(route.request().method()!=='GET')requests.push(url);return route.abort();});
 await page.goto('http://board.test/');await page.addScriptTag({content:bundle.outputFiles.find(file=>file.path.endsWith('.js'))!.text});
 const card=(id:string)=>page.locator(`article[data-task-id="${id}"]`),focused=()=>page.evaluate(()=>(document.activeElement as HTMLElement).dataset.taskId);
 for(const id of ['root','ok'])await card(id).getByText('수동 선행 상태 설명').click();
 const forward=card('root').getByRole('button',{name:'선행 2 작업 카드로 초점 이동'}),back=card('ok').getByRole('button',{name:'직접 참조 1 작업 카드로 초점 이동'});
 // The missing dependency has no button; the unresolved relation does not block the declared reference.
 assert.equal(await card('root').getByRole('button',{name:/^선행 \d+ 작업 카드로/}).count(),1);
 await forward.click();assert.equal(await focused(),'ok');
 await back.focus();await page.keyboard.press('Enter');assert.equal(await focused(),'root');

 await forward.click({modifiers:['Shift']});assert.notEqual(await focused(),'ok');await card('root').getByText(/초점 이동을 보류했습니다/).waitFor();
 await page.evaluate(()=>{(window as any).composing.current=true;});await back.click();assert.notEqual(await focused(),'root');await card('ok').getByText(/초점 이동을 보류했습니다/).waitFor();
 await page.evaluate(()=>{(window as any).composing.current=false;});
 // A rendered source row that no longer matches the received card revision is held as well.
 await card('root').evaluate(e=>{(e as HTMLElement).dataset.taskRevision='9';});await forward.click();assert.notEqual(await focused(),'ok');await back.click();assert.notEqual(await focused(),'root');
 await card('root').evaluate(e=>{(e as HTMLElement).dataset.taskRevision='1';});await forward.click();assert.equal(await focused(),'ok');
 await page.evaluate(()=>(window as any).next(8,['missing']));assert.equal(await forward.count()+await back.count(),0);
 assert.equal(await page.evaluate(()=>(window as any).selected),undefined);assert.deepEqual([requests,failures],[[],[]]);
});
