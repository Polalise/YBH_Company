import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';

// Synthetic evidence only: the real panel runs in one owned headless page and every other request is aborted.
test('the panel compares one matching file on request, links only real lines and drops results that no longer apply',async t=>{
 const bundle=await build({bundle:true,write:false,outdir:'unused',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
  import './src/style.css';import {useState} from 'react';import {flushSync} from 'react-dom';import {createRoot} from 'react-dom/client';import {TaskEvidencePanel} from './src/TaskEvidencePanel.tsx';
  const first={id:'t',projectId:'p',title:'카드',dependsOn:[],stage:'review',state:'pending',acceptanceCriteria:[],completionNote:'',studioSeat:'document',updatedAt:'2026-12-23T00:00:00.000Z',source:'manual',revision:1,artifact:{id:'a',name:'결과',version:'v1'},pullRequestUrl:'https://github.com/fixture/project/pull/1'};
  function App(){const [task,setTask]=useState(first);window.edit=patch=>flushSync(()=>setTask({...first,...patch}));return <TaskEvidencePanel task={task} board={{revision:1,tasks:[task],collaborations:[]}} sessions={[]}/>;}
  createRoot(document.querySelector('main')).render(<App/>);
 `}});
 const h=(c:string,n=64)=>c.repeat(n),head=h('b',40),base=h('c',40),at='2026-12-23T00:00:00.000Z',file=(path:string,matchesCommit:boolean)=>({path,sha256:h('1'),bytes:4,identity:h('2'),commitBlob:h('d',40),matchesCommit});
 const report=(revision:number)=>({version:1,taskId:'t',taskRevision:revision,boardRevision:1,checkedAt:at,fresh:true,blocks:[],eligible:false,gateEnabled:false,checks:{state:'unknown'},review:'unconfirmed',intervals:[],overlaps:[],observedOverlap:'unevaluated',observedFiles:{scope:'latest-2000-records',intervals:[],overlaps:[],unconfirmed:0,limited:false,comparisons:0,partial:true,actualEditing:'unverified'},capture:{version:1,id:'capture',taskId:'t',taskRevision:revision,projectId:'p',artifact:{id:'a',version:'v1'},checkoutSessionId:'s',checkoutIdentity:h('3'),head,files:[file('src/a #.ts',true),file('dirty.ts',false)],digest:h('4'),checkedAt:at,requireGate:false}});
 const lines=(diff:object,extra={})=>({version:1,taskId:'t',taskRevision:1,captureId:'capture',path:'src/a #.ts',diff,...extra});
 const ready={state:'ready',basis:'local-merge-base',observedBase:base,base,head,headBlob:h('d',40),baseBlob:h('e',40),oldLines:7,newLines:8,hunks:[{oldStart:2,oldLines:1,newStart:2,newLines:2},{oldStart:5,oldLines:0,newStart:7,newLines:1}]};
 let reply:{status?:number;body:unknown}={body:lines(ready)},hold:Promise<void>|undefined,delay=0,received=()=>{};const sent:any[]=[],failures:string[]=[];
 const browser=await chromium.launch({channel:'chrome'});t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:900}});page.setDefaultTimeout(8000);page.on('pageerror',error=>failures.push(error.message));
 await page.route('**/*',async route=>{const request=route.request();if(request.url()==='http://board.test/')return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});
  if(request.url()!=='http://board.test/api/task-evidence')return route.abort();const input=request.postDataJSON();sent.push(input);if(delay)await new Promise(resolve=>setTimeout(resolve,delay));if(input.type!=='file-lines')return route.fulfill({json:report(input.taskRevision)});const now=reply,wait=hold;received();await wait;return route.fulfill({status:now.status||200,json:now.body}).catch(()=>{});});
 // Numbers each comparison and records it once the panel has received that reply, so other replies cannot end the wait for a late one.
 await page.addInitScript('window.comparisons=0;window.handled=[];const send=window.fetch;window.fetch=async(...args)=>{const id=JSON.parse(args[1].body).type==="file-lines"?++window.comparisons:0,response=await send(...args),read=response.json.bind(response);response.json=async()=>{const value=await read();setTimeout(()=>{if(id)window.handled.push(id);});return value;};return response;};');
 await page.goto('http://board.test/');for(const output of bundle.outputFiles)if(output.path.endsWith('.css'))await page.addStyleTag({content:output.text});else await page.addScriptTag({content:output.text});
 await page.getByText('파일·검증 근거와 실행 미리보기').click();const refresh=page.getByRole('button',{name:'현재 파일·선행·검토·슬롯 다시 확인'}),compare=page.getByRole('button',{name:/변경 줄 확인$/}),result=page.getByRole('region',{name:'선택 파일 변경 줄'}),alert=page.getByRole('alert');
 await refresh.click();await compare.waitFor();assert.equal(await compare.count(),1);assert.equal(sent.length,1);
 await compare.click();await result.waitFor();assert.deepEqual(sent[1],{type:'file-lines',taskId:'t',taskRevision:1,captureId:'capture',path:'src/a #.ts'});
 assert.deepEqual(await result.locator('li').allInnerTexts(),['이전 2줄 → 이후 2–3줄','이전 해당 줄 없음 → 이후 7줄']);
 const root='https://github.com/fixture/project/blob/',name='/src/a%20%23.ts#';assert.deepEqual(await result.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[root+base+name+'L2',root+head+name+'L2-L3',root+head+name+'L7']);
 assert(await result.locator('a').evaluateAll(links=>links.every(a=>a.getBoundingClientRect().height>=44&&a.getAttribute('rel')==='noopener noreferrer')));assert(await compare.evaluate(e=>e.getBoundingClientRect().height>=44));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 reply={body:lines({state:'unavailable',reason:'local-history-unavailable'})};await compare.click();await result.getByText(/하나의 공통 조상을 확인하지 못했습니다/).waitFor();assert.equal(await result.locator('a').count(),0);
 await refresh.click();await result.waitFor({state:'detached'});
 // A reply for another file, or a refused comparison, removes the earlier evidence instead of showing it as current.
 for(const bad of [{body:lines(ready,{path:'dirty.ts'})},{status:409,body:{error:'SERVER_CANARY'}}]){reply=bad;await compare.click();await alert.waitFor();assert.equal(await result.count()+await compare.count(),0);await refresh.click();await compare.waitFor();}
 // A late reply for the earlier card version stays out of the new one.
 // The slow route covers a busy machine: every step waits for the request or reply it depends on.
 for(const [slow,revision] of [[0,2],[90,4]]){
  await page.evaluate(next=>(window as any).edit({revision:next}),revision-1);await refresh.click();await compare.waitFor();
  delay=slow;let release=()=>{};hold=new Promise(resolve=>{release=resolve;});reply={body:lines(ready,{taskRevision:revision-1})};const before:number=sent.length,arrived=new Promise<void>(resolve=>{received=resolve;});
  await compare.click();await compare.dispatchEvent('click');await arrived;const late=await page.evaluate(()=>(window as any).comparisons);await page.evaluate(next=>(window as any).edit({revision:next}),revision);hold=undefined;await refresh.click();await compare.waitFor();
  assert.equal(await page.evaluate(id=>(window as any).handled.includes(id),late),false);release();await page.waitForFunction(id=>(window as any).handled.includes(id),late);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await result.count(),0);assert.deepEqual(sent.slice(before).map(input=>input.type),['file-lines','refresh']);delay=0;
 }
 await page.evaluate(()=>(window as any).edit({pullRequestUrl:undefined}));await refresh.click();await page.getByLabel('선택 파일 해시').waitFor();assert.equal(await compare.count(),0);
 assert.doesNotMatch(await page.evaluate(()=>document.body.textContent!),/CANARY/);assert.deepEqual(failures,[]);
});
