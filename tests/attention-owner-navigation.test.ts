import {chromium} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import react from '@vitejs/plugin-react';
import {build} from 'vite';
import {test} from 'node:test';import assert from 'node:assert/strict';import {AttentionLedger,type AttentionIncident} from '../src/attention-state.ts';import {canOpenAttention,attentionNavigation,selectedAttention} from '../src/attention-navigation.ts';
const incident=(patch:Partial<AttentionIncident>={}):AttentionIncident=>({id:'stored',kind:'input',at:'2026-11-09T00:00:00Z',projectId:'p',projectName:'fixture',sessionId:'s',past:true,acknowledged:false,evidence:{key:'k',seq:1,source:'rollout',file:'fixture',lineOffset:0,summary:'fixture'},...patch});
const owner=(provider:any='codex')=>({id:'s',projectId:'p',provider});
const selection={workspace:'A',id:'stored',kind:'input' as const,sessionId:'s',projectId:'p'};
test('switching workspaces detaches the open evidence even when all IDs are reused',()=>{
 const other=incident({projectName:'B'});
 assert.equal(selectedAttention(selection,'B',[],[owner()]),null);
 assert.equal(selectedAttention(selection,'B',[other],[owner()]),null);
 assert.equal(selectedAttention(null,'A',[incident()],[owner()]),null);
});
test('a fallback first session cannot inherit evidence from a different project or provider',()=>{
 const item=incident();
 for(const sessions of [[{...owner(),projectId:'other'}],[owner('claude')],[owner(),owner()]])
  assert.equal(selectedAttention(selection,'A',[item],sessions),null);
 assert.equal(selectedAttention(selection,'A',[],[owner()]),null);
 assert.equal(selectedAttention(selection,'A',[item,item],[owner()]),null);
 assert.equal(selectedAttention(selection,'A',[incident({kind:'failure'})],[owner()]),null);
});
test('same workspace uses the retained incident across refresh and acknowledgement',()=>{
 const ledger=new AttentionLedger();
 ledger.saved.incidents=[incident()];
 for(const acknowledged of [false,true,false]){
  ledger.acknowledge(selection.id,acknowledged);
  const current=selectedAttention(selection,'A',ledger.saved.incidents,[owner()]);
  assert.equal(current,ledger.saved.incidents[0]);
  assert.equal(current?.acknowledged,acknowledged);
 }
});
test('same retained ID/project cannot rebind to another or unknown current provider',()=>{for(const provider of ['claude','work',null,'unknown'])assert.equal(canOpenAttention(incident(),[owner(provider)]),false);assert.equal(canOpenAttention(incident(),[{id:'s',projectId:'p'}]),false);});
test('missing or mismatched provenance never makes an old record a current session navigation target',()=>{for(const source of ['hook','claude','unknown'])assert.equal(canOpenAttention(incident({evidence:{...incident().evidence!,source}}),[owner()]),false);assert.equal(canOpenAttention(incident({evidence:undefined}),[owner()]),false);});
test('permission navigation requires the retained Hook and current Claude pairing',()=>{const permission=incident({kind:'permission',evidence:{...incident().evidence!,source:'hook'}});assert.equal(canOpenAttention(permission,[owner()]),false);assert.equal(canOpenAttention(permission,[owner('claude')]),true);assert.equal(canOpenAttention(incident({kind:'permission'}),[owner('claude')]),false);});
test('paired local sources stay navigable without mutating retained selection or records',()=>{const item=incident(),input=[item],before=structuredClone(input);assert.equal(canOpenAttention(item,[owner()]),true);const claude=incident({evidence:{...item.evidence!,source:'claude'}});assert.equal(canOpenAttention(claude,[owner('claude')]),true);const rebound=attentionNavigation(input,[owner('claude')],'all',false,item.id);assert.equal(rebound.position,-1);assert.equal(rebound.next,undefined);assert.deepEqual(rebound.filtered,input);assert.deepEqual(input,before);});
test('malformed stored clock and duplicate current owners never become movement targets',()=>{assert.equal(canOpenAttention(incident({at:'2026-02-30T00:00:00Z'}),[owner()]),false);assert.equal(canOpenAttention(incident(),[owner(),owner('claude')]),false);});
test('invisible format characters cannot turn matching stored and current IDs into navigation evidence',()=>{for(const field of ['sessionId','projectId'] as const){const bad=incident({[field]:'id\u200bhidden'.replace('\\u200b','\u200b')});const current={...owner(),[field==='sessionId'?'id':'projectId']:bad[field]};assert.equal(canOpenAttention(bad,[current]),false);}});

// Build the current App once for both surfaces without reading or writing dist.
test('App isolates attention and lets users reselect a session after eviction',async t=>{
 const bundle=await build({
  root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,envFile:false,
  plugins:[react()],logLevel:'error',build:{write:false,minify:false},
 });
 assert('output' in bundle);
 const files=new Map(bundle.output.map(file=>['/'+file.fileName,file]));
 const browser=await chromium.launch({channel:'chrome'});
 t.after(()=>browser.close());
 for(const mobile of [false,true])await t.test(mobile?'mobile':'desktop',async t=>{
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1360,height:950},serviceWorkers:'block'});
  t.after(()=>page.close());
  const at=new Date().toISOString(),projectId='p';
  const sessions=['s','t'].map(id=>({id,projectId,provider:'codex',title:id,summary:id,checkout:'fixture',version:'fixture',phase:'active',activity:'reading',activeTools:{},lastEventAt:at,lastObservedAt:at}));
  const initial={workspaceRoot:'A',projects:[{id:projectId,name:'fixture',floor:1,root:'fixture',enabled:true,exists:true,color:'#336ab1',sessionCount:2}],sessions,events:[],lastSeq:0,
   observer:{mode:'rollout',status:'watching',lastPollAt:at,files:1,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
  await page.route('**/*',route=>{
   const {pathname}=new URL(route.request().url());
   if(pathname==='/api/snapshot')return route.fulfill({json:initial});
   const file=files.get(pathname==='/'?'/index.html':pathname);
   if(file?.type==='chunk')return route.fulfill({contentType:'text/javascript',body:file.code});
   if(file?.type==='asset'&&(pathname==='/'||pathname.endsWith('.css'))){
    return route.fulfill({contentType:pathname==='/'?'text/html':'text/css',body:typeof file.source==='string'?file.source:Buffer.from(file.source)});
   }
   return route.fulfill({status:404});
  });
  await page.addInitScript({content:`
   localStorage.setItem('devspace:attention:v1:a',JSON.stringify({version:1,preferences:{input:{browser:true}}}));
   window.EventSource=class extends EventTarget {
    constructor(){super();window.stream=this;}
    close(){window.stream=null;}
   };
   window.Notification=class {
    static permission='granted';
    constructor(){window.lastNotice=this;}
    close(){}
   };
  `});
  const send=(workspaceRoot:string,lastSeq:number,events:unknown[])=>page.evaluate(snapshot=>{
   const stream=(window as typeof window & {stream:EventTarget}).stream;
   stream.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(snapshot)}));
  },{...initial,workspaceRoot,lastSeq,events});
  await page.goto('http://127.0.0.1:45952/');
  await page.waitForFunction(()=>'stream' in window);
  await send('A',0,[]);
  const surface=page.locator(mobile?'.mobile-office':'.app'),panel=surface.locator('.attention-panel');
  const evidence=surface.locator('.attention-evidence'),detail=surface.locator('[data-quick-session-detail]');
  await panel.getByRole('button',{name:'사건 목록 열기'}).click();
  await panel.getByLabel('사건 종류').selectOption('input');
  const event={seq:1,key:'same',sessionId:'s',projectId,occurredAt:at,observedAt:at,kind:'tool.started',activity:'input',summary:'evidence A',
   evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:false}};
  await send('A',1,[event]);
  const row=panel.locator('li[data-incident-kind=input]'),open=row.getByRole('button',{name:'세션·근거 보기'});
  await open.click();
  await evidence.getByText('evidence A').waitFor();
  await panel.getByLabel('확인한 사건 포함').check();
  await row.getByRole('button',{name:'확인 처리'}).click();
  await send('A',1,[event]);
  await row.locator('[aria-pressed=true]').waitFor();
  assert.equal(await row.getAttribute('aria-current'),'true');
  assert.equal(await evidence.count(),1);

  await send('B',0,[]);
  await panel.locator('.attention-empty').waitFor();
  assert.equal(await evidence.count(),0);
  await send('B',1,[{...event,summary:'evidence B'}]);
  await open.waitFor();
  await page.evaluate(async()=>{
   (window as typeof window & {lastNotice:{onclick():void}}).lastNotice.onclick();
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  assert.equal(await row.getAttribute('aria-current'),null);
  assert.equal(await evidence.count(),0);
  await open.click();
  await evidence.getByText('evidence B').waitFor();

  const failures=Array.from({length:200},(_,i)=>({...event,key:'failure-'+i,seq:i+2,kind:'tool.completed',outcome:'failed',sessionId:'t'}));
  await send('B',200,failures.slice(0,199));
  await panel.locator('.attention-heading h2 span').filter({hasText:/^200$/}).waitFor();
  assert.equal(await evidence.count(),1);
  await send('B',201,failures.slice(-1));
  await panel.locator('.attention-empty').waitFor();
  assert.equal(await evidence.count(),0);
  const button=(id:string)=>surface.locator((mobile?'.mo-employee':'.session-activity-strip button')+'[data-session-id="'+id+'"]');
  for(const id of ['t','s']){
   await button(id).click();
   assert.equal(await button(id).getAttribute('aria-pressed'),'true',id+' must remain selectable');
   assert.equal(await detail.getAttribute('data-session-id'),id);
   assert.equal(await evidence.count(),0);
  }
 });
});