import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,open,unlink} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';
import {Store} from '../server/store.ts';import {Collector} from '../server/collector.ts';
import {HistoryReader} from '../server/history.ts';import {hookEnvelope,enqueueHook} from '../scripts/office-hook.mjs';
import {makeHandoff,emptyHandoffNotes} from '../shared/history.ts';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {AttentionLedger} from '../src/attention-state.ts';
import {lockHookRead} from './fixtures/hook-read-lock.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
const wire=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
for(const [provider,event] of [['claude','PermissionRequest'],['claude','SessionEnd'],['codex','SessionEnd']] as const)
 test('U009 actual owned Windows Hook ACK unlink refusal '+provider+' '+event,{skip:process.platform!=='win32'},async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'office-hook-ack-sharing-')),db=path.join(root,'fixture.sqlite'),codex=path.join(root,'codex'),claude=path.join(root,'claude'),inbox=path.join(root,'inbox'),checkout=path.join(root,'p'),now=Date.now(),at=(n:number)=>new Date(now-3600000+n*1000).toISOString();
  let store:Store|undefined,collector:Collector|undefined,lease:Awaited<ReturnType<typeof lockHookRead>>|undefined;const trace:any[]=[];
  t.diagnostic(JSON.stringify({root,provider,event,preserved:true,actualWindowsDeleteSharingRefusal:true,externalCalls:false}));
  try{
   for(const p of [path.join(codex,'sessions'),path.join(claude,'projects','fixture'),inbox,checkout])await mkdir(p,{recursive:true});
   const file=provider==='codex'?path.join(codex,'sessions','rollout-target.jsonl'):path.join(claude,'projects','fixture','target.jsonl'),row=(type:string,n:number,content:unknown)=>({type,cwd:checkout,sessionId:'target',timestamp:at(n),message:{content}}),rows=provider==='codex'?[{type:'session_meta',payload:{id:'target',cwd:checkout,timestamp:at(0)}},{type:'event_msg',timestamp:at(1),payload:{type:'task_started',turn_id:'turn'}},{type:'event_msg',timestamp:at(2),payload:{type:'item_started',turn_id:'turn',item:{type:'CommandExecution',id:'call',command:'Get-Content SAFE.md'}}}]:[row('user',1,'HOOK_ACK_PRIVATE_CANARY'),row('assistant',2,[{type:'tool_use',name:'Read',id:'call',input:{file_path:path.join(checkout,'SAFE.md')}}])];
   const source=rows.map(x=>JSON.stringify(x)).join('\n')+'\n';await writeFile(file,source,{flag:'wx'});
   const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'fixture',root:checkout,floor:1,enabled:true,color:'#123456'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:86400000,maxSessionsPerProject:12,maxInitialBytes:200000}},boot=()=>{collector=new Collector(config,store!,()=>{},codex,claude,inbox);collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});};
   store=new Store(db);store.saveBoard({revision:7,tasks:[],collaborations:[]});boot();await collector!.poll();
   const before=wire({sessions:store.sessions(),board:store.board(),directory:store.directory()}),initialSeq=store.seq,ledger=new AttentionLedger();assert.deepEqual(ledger.snapshot(collector!.snapshot(),false,now),[]);
   const packet=hookEnvelope({session_id:'target',hook_event_name:event,cwd:checkout,transcript_path:file,tool_name:'Read',tool_use_id:'call'},provider,new Date(now-120000))!,bytes=JSON.stringify({...packet,private:'HOOK_ACK_PRIVATE_CANARY'}),queued=path.join(inbox,packet.id+'.json');
   await writeFile(path.join(root,'packet-original.json'),bytes,{flag:'wx'});await writeFile(queued,bytes,{flag:'wx'});lease=await lockHookRead(root,queued,'delete-block');
   const h=await open(queued,'r');await h.close();assert.equal(await readFile(queued,'utf8'),bytes);
   let deleteProbe='';try{await unlink(queued);}catch(e){deleteProbe=(e as NodeJS.ErrnoException).code||'';}
   assert(['EPERM','EACCES','EBUSY'].includes(deleteProbe),'actual unlink must fail under owned sharing lease');
   trace.push({identity:lease.identity,deleteProbe});await collector!.poll();
   assert.equal(store.seq,initialSeq+1,'Hook is committed even though queue ACK is refused');
   assert.equal(collector!.snapshot().observer.hooks?.status,'error');assert.equal(collector!.snapshot().observer.hooks?.pending,1);assert.equal(collector!.snapshot().observer.hooks?.accepted,0);assert.equal(collector!.snapshot().observer.hooks?.rejected,0);
   assert.deepEqual(wire({sessions:store.sessions(),board:store.board(),directory:store.directory()}),before);assert.equal(await readFile(queued,'utf8'),bytes);
   const receipt=wire(store.after(0).find(e=>e.key==='hook:'+packet.id)!);assert(receipt);assert.equal(receipt.evidence.historical,true);assert.equal(receipt.kind,event==='PermissionRequest'?'permission.requested':'session.ended');
   const page=new HistoryReader(store,config,()=>now+1000).read(new URLSearchParams({projectId:'p',sessionId:provider==='codex'?'target':'claude:target',from:at(0),to:new Date(now+1000).toISOString()})),bundle=makeHandoff(page,page.records,page.records.map(e=>e.seq+':'+e.key),emptyHandoffNotes(),new Date(now).toISOString()),boundary=snapshotObservationBoundary(collector!.snapshot());
   assert.equal(page.records.filter(e=>e.source.kind==='hook').length,1);assert.doesNotMatch(JSON.stringify({page,bundle,boundary}),/HOOK_ACK_PRIVATE_CANARY/);assert.deepEqual(ledger.snapshot(collector!.snapshot(),false,now),[]);
   await writeFile(path.join(root,'committed-before-ack.json'),JSON.stringify({receipt,page,bundle,boundary,queueBytes:bytes.length},null,2),{flag:'wx'});trace.push({stage:'committed-before-ack',receipt,page,bundle,boundary});
   const seq=store.seq;await collector!.poll();assert.equal(store.seq,seq);assert.deepEqual(wire(store.after(0).find(e=>e.key==='hook:'+packet.id)),receipt);assert.equal(collector!.snapshot().observer.hooks?.pending,1);
   await collector!.stop();store.close();store=new Store(db);boot();await collector!.poll();
   assert.equal(store.seq,seq);assert.equal(collector!.snapshot().observer.hooks?.status,'error');assert.equal(collector!.snapshot().observer.hooks?.pending,1);assert.equal(collector!.snapshot().observer.hooks?.accepted,0);assert.equal(collector!.snapshot().observer.hooks?.rejected,0);assert.equal(await readFile(queued,'utf8'),bytes);assert.deepEqual(wire(store.after(0).find(e=>e.key==='hook:'+packet.id)),receipt);
   trace.push({stage:'reopen-before-ack',seq:store.seq,hooks:collector!.snapshot().observer.hooks});
   const closed=await lease.release();lease=undefined;trace.push({closed});await collector!.poll();
   assert.equal(store.seq,seq);assert.equal(collector!.snapshot().observer.hooks?.status,'watching');assert.equal(collector!.snapshot().observer.hooks?.pending,0);assert.equal(collector!.snapshot().observer.hooks?.accepted,1);assert.equal(collector!.snapshot().observer.hooks?.rejected,0);assert.deepEqual(await readdir(inbox),[]);
   await enqueueHook(inbox,packet);await collector!.poll();assert.equal(store.seq,seq);assert.deepEqual(wire(store.after(0).find(e=>e.key==='hook:'+packet.id)),receipt);assert.deepEqual(wire({sessions:store.sessions(),board:store.board(),directory:store.directory()}),before);assert.deepEqual(ledger.snapshot(collector!.snapshot(),false,now),[]);
   assert.equal(await readFile(path.join(root,'packet-original.json'),'utf8'),bytes);assert.equal(await readFile(file,'utf8'),source);trace.push({stage:'ack-recovered',seq:store.seq,hooks:collector!.snapshot().observer.hooks});
  }finally{try{if(lease)trace.push({closed:await lease.release()});await collector?.stop();}finally{store?.close();await writeFile(path.join(root,'trace.json'),JSON.stringify(trace,null,2),{flag:'wx'});}}
 });
