import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,appendFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import type { OfficeConfig } from '../shared/contracts.ts';
test('same observer connects Nest then Loop, receives new activity and restarts without duplicates or phantom projects',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-integration-'));const home=path.join(root,'codex');const dir=path.join(home,'sessions','2026','10','20');let store:Store|undefined;
  try{await mkdir(dir,{recursive:true});const config:OfficeConfig={workspaceRoot:root,projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    for(const [i,id]of ['nest','loop'].entries()){const checkout=path.join(root,id);await mkdir(path.join(checkout,'.git'),{recursive:true});config.projects.push({id,name:id,root:checkout,floor:i+1,color:'#000',enabled:true});const rows=[{type:'session_meta',payload:{id,cwd:checkout,cli_version:'fixture',timestamp:'2026-10-20T00:00:00.000Z'}},{type:'event_msg',timestamp:'2026-10-20T00:00:01.000Z',payload:{type:'task_started',turn_id:'turn-'+id}},{type:'event_msg',timestamp:'2026-10-20T00:00:02.000Z',payload:{type:'item_completed',item:{type:'CommandExecution',id:'tool-'+id,command:'rg harmless',exit_code:0}}}];await writeFile(path.join(dir,`rollout-${id}.jsonl`),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');}
    store=new Store(path.join(root,'state.sqlite'));const first=new Collector(config,store,()=>{},home,path.join(root,'claude'));await first.poll();let snapshot=first.snapshot();assert.deepEqual(snapshot.projects.map(p=>p.sessionCount),[1,1]);assert.equal(snapshot.observer.parseErrors,0);assert.ok(snapshot.events.every(e=>e.evidence.historical));const initialSeq=snapshot.lastSeq;
    await appendFile(path.join(dir,'rollout-nest.jsonl'),JSON.stringify({type:'event_msg',timestamp:'2026-10-20T00:00:03.000Z',payload:{type:'task_complete'}})+'\n');await first.poll();snapshot=first.snapshot();assert.equal(snapshot.sessions.find(s=>s.id==='nest')?.phase,'returned');assert.equal(snapshot.events.at(-1)?.evidence.historical,false);assert.equal(snapshot.lastSeq,initialSeq+1);
    store.close();store=new Store(path.join(root,'state.sqlite'));const second=new Collector(config,store,()=>{},home,path.join(root,'claude'));await second.poll();assert.equal(second.snapshot().lastSeq,initialSeq+1);assert.equal(second.snapshot().sessions.find(s=>s.id==='nest')?.phase,'returned');assert.ok(second.snapshot().events.some(e=>e.projectId==='loop'));assert.ok(second.snapshot().events.some(e=>e.projectId==='nest'));
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('latest explicit folder maps resumed segments once and settings changes do not create activity',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-moved-')),home=path.join(root,'codex'),dir=path.join(home,'sessions');let store:Store|undefined;
  try{
    await mkdir(dir,{recursive:true});const checkout=path.join(root,'loop');await mkdir(checkout);
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'loop',name:'Loop',root:checkout,floor:2,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:1,maxInitialBytes:200000}};
    const meta=(id:string)=>({type:'session_meta',payload:{id,cwd:path.join(root,'new-chat'),timestamp:'2026-10-20T00:00:00Z'}});
    const write=async(name:string,rows:unknown[])=>writeFile(path.join(dir,name),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    await write('rollout-original.jsonl',[meta('moved')]);
    const padding={type:'fixture_padding',payload:'x'.repeat(2100000)};
    await write('rollout-resumed.jsonl',[meta('moved'),padding,{type:'turn_context',timestamp:'2026-10-20T01:00:00Z',payload:{cwd:checkout}},{type:'event_msg',timestamp:'2026-10-20T01:01:00Z',payload:{type:'task_complete'}}]);
    store=new Store(path.join(root,'state.sqlite'));const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();
    let snapshot=collector.snapshot();assert.equal(snapshot.sessions.length,1);assert.equal(snapshot.sessions[0].checkout,checkout);assert.equal(snapshot.sessions[0].phase,'returned');const seq=snapshot.lastSeq,lastEventAt=snapshot.sessions[0].lastEventAt;
    // Cached folder metadata survives appends that push its record outside the recent window.
    await appendFile(path.join(dir,'rollout-resumed.jsonl'),JSON.stringify({type:'fixture_padding',payload:'x'.repeat(210000)})+'\n');
    await collector.discover();assert.equal(collector.snapshot().sessions[0].checkout,checkout);
    // Touching the older segment with a recent setting must not resurrect old work.
    await appendFile(path.join(dir,'rollout-original.jsonl'),JSON.stringify({type:'event_msg',timestamp:'2026-10-21T04:00:00Z',payload:{type:'thread_settings_applied',thread_settings:{cwd:checkout}}})+'\n');
    await collector.discover();await collector.poll();snapshot=collector.snapshot();assert.equal(snapshot.sessions.length,1);assert.equal(snapshot.lastSeq,seq);assert.equal(snapshot.sessions[0].lastEventAt,lastEventAt);assert.equal(snapshot.sessions[0].phase,'returned');
    await write('rollout-next.jsonl',[meta('next'),{type:'turn_context',timestamp:'2026-10-21T05:00:00Z',payload:{cwd:checkout}}]);
    await collector.discover();assert.equal(collector.snapshot().sessions.length,1);assert.equal(collector.snapshot().sessions[0].id,'next');
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
