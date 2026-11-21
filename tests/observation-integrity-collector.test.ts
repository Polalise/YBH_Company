import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,appendFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import {makeHandoff,emptyHandoffNotes} from '../shared/history.ts';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import type {OfficeConfig} from '../shared/contracts.ts';
const wire=<T>(v:T):T=>JSON.parse(JSON.stringify(v)),raw=(v:unknown)=>JSON.stringify(v)+'\n',PRIVATE='ROLE_BOUNDARY_PRIVATE_CANARY';
for(const provider of ['claude','codex'] as const)test('U020 explicit role/meta boundaries survive actual collection, partial UTF8, restart and History '+provider,async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-u020-role-')),codex=path.join(root,'codex'),claude=path.join(root,'claude'),p=path.join(root,'p'),q=path.join(root,'q'),db=path.join(root,'fixture.sqlite'),now=Date.now(),at=(i:number)=>new Date(now-60000+i*1000).toISOString();
 t.diagnostic(JSON.stringify({root,synthetic:true,runtimeVersion:'unknown',preserved:true,externalCalls:false}));
 await Promise.all([mkdir(path.join(codex,'sessions'),{recursive:true}),mkdir(path.join(claude,'projects','fixture'),{recursive:true}),mkdir(p),mkdir(q)]);
 const config:OfficeConfig={workspaceRoot:root,projects:[p,q].map((dir,i)=>({id:i?'q':'p',root:dir,name:'fixture',floor:1,color:'#123456',enabled:true})),observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:100000}};
 const file=provider==='claude'?path.join(claude,'projects','fixture','fixture.jsonl'):path.join(codex,'sessions','rollout-fixture.jsonl'),sessionId=provider==='claude'?'claude:fixture':'fixture';
 const cl=(type:string,i:number,content:unknown,extras:Record<string,unknown>={})=>({type,sessionId:'fixture',cwd:p,timestamp:at(i),message:{content},...extras});
 const cx=(type:string,i:number,payload:unknown)=>({type,timestamp:at(i),payload});
 const initial=provider==='claude'?[cl('user',0,PRIVATE),cl('assistant',1,[{type:'tool_use',name:'Read',id:'call',input:{file_path:path.join(p,'safe.ts'),private:PRIVATE}}])]:[{type:'session_meta',payload:{id:'fixture',cwd:p,timestamp:at(0),cli_version:'synthetic-unknown'}},cx('event_msg',0,{type:'task_started',turn_id:'t'}),cx('response_item',1,{type:'function_call',name:'read_file',call_id:'call',turn_id:'t',arguments:'{}'})];
 await writeFile(file,initial.map(raw).join(''),{flag:'wx'});
 let store:Store|undefined,collector:Collector|undefined;const trace:unknown[]=[];
 const boot=()=>{store=new Store(db);collector=new Collector(config,store,()=>{},codex,claude);collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});};
 const close=async()=>{await collector?.stop();collector=undefined;store?.close();store=undefined;};
 try{
  boot();await collector!.poll();const initialSeq=store!.seq,before=wire(collector!.snapshot().sessions.find(s=>s.id===sessionId)),board=store!.board(),directory=store!.directory();assert(before);assert.equal(before.projectId,'p');assert.equal(before.phase,'active');assert.equal(Object.keys(before.activeTools).length,1);
  const bad=provider==='claude'?[
   cl('assistant',2,[],{cwd:q,message:{role:'user',content:[{type:'text',text:PRIVATE},{type:'tool_use',name:'Skill',id:'fake',input:{}}]}}),
   ...['isMeta','isCompactSummary','isVisibleInTranscriptOnly'].map((flag,i)=>cl('assistant',3+i,[],{cwd:q,[flag]:true,message:{role:'assistant',stop_reason:'end_turn',content:[{type:'text',text:PRIVATE}]}})),
   cl('user',6,[],{cwd:q,message:{role:'assistant',content:[{type:'tool_result',tool_use_id:'call',is_error:false,content:PRIVATE}]}})
  ]:[cx('response_item',2,{type:'reasoning',role:'user',summary:[{type:'summary_text',text:PRIVATE}]}),cx('response_item',3,{type:'function_call',role:'user',name:'read_file',call_id:'fake',arguments:'{}'}),cx('response_item',4,{type:'function_call_output',role:'assistant',call_id:'call',output:PRIVATE}),{...cx('event_msg',5,{type:'task_complete',turn_id:'t'}),isMeta:true},{...cx('turn_context',6,{cwd:q,model:PRIVATE}),isMeta:true},cx('event_msg',6,{type:'thread_settings_applied',isCompactSummary:true,thread_settings:{cwd:q}})];
  const partial=Buffer.from(raw(provider==='claude'?cl('assistant',7,[],{cwd:q,message:{role:'user',content:[{type:'text',text:PRIVATE+'한글🐱'}]}}):cx('response_item',7,{type:'reasoning',role:'user',summary:[{type:'summary_text',text:PRIVATE+'한글🐱'}]}))),split=partial.indexOf(Buffer.from('한'))+1;
  await appendFile(file,Buffer.concat([Buffer.from(bad.map(raw).join('')),partial.subarray(0,split)]));await collector!.poll();assert.equal(store!.seq,initialSeq);assert.deepEqual(wire(collector!.snapshot().sessions.find(s=>s.id===sessionId)),before);assert.deepEqual(store!.board(),board);assert.deepEqual(store!.directory(),directory);
  await close();boot();await collector!.poll();assert.equal(store!.seq,initialSeq);assert.deepEqual(wire(collector!.snapshot().sessions.find(s=>s.id===sessionId)),before);
  const valid=provider==='claude'?[cl('user',8,[{type:'tool_result',tool_use_id:'call',is_error:false,content:PRIVATE}]),cl('assistant',9,[],{message:{stop_reason:'end_turn',content:[{type:'text',text:PRIVATE}]}})]:[cx('response_item',8,{type:'function_call_output',call_id:'call',turn_id:'t',output:PRIVATE}),cx('event_msg',9,{type:'task_complete',turn_id:'t',private:PRIVATE})];
  await appendFile(file,Buffer.concat([partial.subarray(split),Buffer.from(valid.map(raw).join(''))]));await collector!.poll();assert.equal(store!.seq,initialSeq+2);const final=wire(collector!.snapshot().sessions.find(s=>s.id===sessionId)!);assert.equal(final.projectId,'p');assert.equal(final.phase,'returned');assert.deepEqual(final.activeTools,{});
  const page=new HistoryReader(store!,config,()=>now+1000).read(new URLSearchParams({projectId:'p',sessionId,from:new Date(now-120000).toISOString(),to:new Date(now+1000).toISOString()})),handoff=makeHandoff(page,page.records,page.records.map(e=>e.seq+':'+e.key),emptyHandoffNotes(),new Date(now).toISOString()),boundary=snapshotObservationBoundary(collector!.snapshot()),source=await readFile(file),seq=store!.seq;
  assert.doesNotMatch(JSON.stringify({events:store!.after(0),page,handoff,boundary}),new RegExp(PRIVATE));assert.equal(store!.after(0).filter(e=>e.kind==='agent.progress').length,0);trace.push({before,final,page,handoff,boundary,seq});
  await close();boot();await collector!.poll();assert.equal(store!.seq,seq);assert.deepEqual(wire(collector!.snapshot().sessions.find(s=>s.id===sessionId)),final);assert.deepEqual(await readFile(file),source);assert.deepEqual(store!.board(),board);assert.deepEqual(store!.directory(),directory);
 }finally{await close();await writeFile(path.join(root,'trace.json'),JSON.stringify(trace,null,2),{flag:'wx'});}
});
