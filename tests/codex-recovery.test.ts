import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,appendFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { normalize,reduce } from '../server/normalize.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { visibleSessions } from '../src/office-state.ts';
import type { OfficeConfig,Session } from '../shared/contracts.ts';

const session:Session={id:'codex',provider:'codex',projectId:'office',checkout:'sample',version:'fixture',phase:'returned',turnId:'previous',activity:'neutral',summary:'',lastEventAt:'2026-10-21T00:00:01Z',lastObservedAt:'2026-10-21T00:00:01Z',activeTools:{},lastOutcome:'failed'};
const request={type:'response_item',timestamp:'2026-10-21T00:00:02Z',payload:{type:'custom_tool_call',name:'exec',call_id:'outer',input:'await tools.exec_command({cmd:"Get-Content README.md"})'}};
const context={session,key:'request',file:'fixture',offset:0,historical:false};

test('Codex request without task_started or turn_id revives returned and interrupted sessions',()=>{
  const e=normalize(request,context)!;
  for(const phase of ['returned','interrupted'] as const){
    const next=reduce({...session,phase},e);
    assert.equal(next.phase,'active');
    assert.equal(next.activity,'reading');
    assert.equal(next.turnId,undefined);
    assert.equal(next.lastOutcome,undefined);
    assert.equal(visibleSessions([next],null,Date.parse(e.occurredAt)).length,1);
  }
});

test('late results, known closed turns and non-newer requests cannot revive Codex',()=>{
  const e=normalize(request,context)!;
  for(const patch of [
    {kind:'tool.completed' as const},
    {turnId:'previous'},
    {occurredAt:session.lastEventAt},
    {occurredAt:'2026-10-21T00:00:00Z'},
  ])assert.equal(reduce(session,{...e,...patch}).phase,'returned');
});

test('collector recovers a truncated turn on restart and still returns on task_complete',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-codex-recovery-'));
  let store:Store|undefined;
  try{
    const home=path.join(root,'codex'),checkout=path.join(root,'project');
    await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(checkout);
    const file=path.join(home,'sessions','rollout-recovery.jsonl');
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1024}};
    const rows=[{type:'session_meta',payload:{id:'codex',cwd:checkout,timestamp:'2026-10-21T00:00:00Z'}},{type:'event_msg',timestamp:session.lastEventAt,payload:{type:'task_complete',turn_id:'previous'}}];
    await writeFile(file,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    store=new Store(path.join(root,'state.sqlite'));
    const first=new Collector(config,store,()=>{},home,path.join(root,'claude'));await first.poll();
    assert.equal(first.snapshot().sessions[0].phase,'returned');
    // The next turn's start lies outside the bounded initial tail on restart.
    await appendFile(file,JSON.stringify({type:'event_msg',timestamp:'2026-10-21T00:00:01.100Z',payload:{type:'task_started',turn_id:'next'}})+'\n'+JSON.stringify({padding:'x'.repeat(2048)})+'\n'+JSON.stringify(request)+'\n');
    store.close();store=new Store(path.join(root,'state.sqlite'));
    const restarted=new Collector(config,store,()=>{},home,path.join(root,'claude'));await restarted.poll();
    let snap=restarted.snapshot();assert.equal(snap.sessions[0].phase,'active');assert.equal(snap.sessions[0].activity,'reading');assert.equal(snap.observer.parseErrors,0);
    const seq=snap.lastSeq;
    await appendFile(file,JSON.stringify({type:'response_item',timestamp:'2026-10-21T00:00:03Z',payload:{type:'custom_tool_call_output',call_id:'outer',output:'private'}})+'\n');await restarted.poll();
    assert.equal(restarted.snapshot().lastSeq,seq);
    await appendFile(file,JSON.stringify({type:'event_msg',timestamp:'2026-10-21T00:00:04Z',payload:{type:'task_complete',turn_id:'next'}})+'\n');await restarted.poll();
    snap=restarted.snapshot();assert.equal(snap.sessions[0].phase,'returned');assert.equal(visibleSessions(snap.sessions,null,Date.parse('2026-10-21T00:00:04Z')).length,0);
    assert.ok(!JSON.stringify(snap).includes('private'));
  }finally{store?.close();assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});
