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

test('late results and termination from another turn leave the active turn unchanged',()=>{
  const active:Session={...session,phase:'active',turnId:'current',activity:'editing',activeTools:{currentTool:'editing'},stage:{stage:'implementation',source:'command',occurredAt:session.lastEventAt}};
  for(const payload of [
    {type:'task_complete',turn_id:'previous'},
    {type:'turn_aborted',turn_id:'previous'},
    {type:'item_completed',turn_id:'previous',item:{type:'CommandExecution',id:'previousTool',command:'yarn test',exit_code:1,status:'completed'}},
  ]){
    const event=normalize({type:'event_msg',timestamp:'2026-10-21T00:00:03Z',payload},{...context,session:active})!;
    for(const current of [active,{...active,activeTools:{},turnStartedAt:session.lastEventAt}])assert.deepEqual(reduce(current,event),current,payload.type);
    // Matching IDs and legacy records without a turn ID still resolve normally.
    for(const turnId of ['current',undefined]){
      const next=reduce(active,{...event,turnId});
      if(event.kind==='tool.completed')assert.equal(next.lastOutcome,'failed');
      else {assert.equal(next.phase,event.kind==='turn.returned'?'returned':'interrupted');assert.deepEqual(next.activeTools,{});}
    }
  }
  const started=normalize({type:'event_msg',timestamp:'2026-10-21T00:00:04Z',payload:{type:'task_started',turn_id:'next'}},{...context,session:active})!;
  assert.equal(reduce(active,started).turnId,'next');
});

test('collector preserves the current projection while retaining late foreign-turn evidence across restart',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-turn-isolation-'));
  let store:Store|undefined,collector:Collector|undefined;
  try{
    const home=path.join(root,'codex'),checkout=path.join(root,'project'),file=path.join(home,'sessions','rollout-isolation.jsonl');
    await mkdir(path.dirname(file),{recursive:true});await mkdir(checkout);
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1024*1024}};
    const row=(second:number,payload:unknown)=>JSON.stringify({type:'event_msg',timestamp:`2026-10-21T00:00:0${second}Z`,payload})+'\n';
    await writeFile(file,JSON.stringify({type:'session_meta',payload:{id:'codex',cwd:checkout,timestamp:'2026-10-21T00:00:00Z'}})+'\n'+row(1,{type:'task_started',turn_id:'current'})+row(2,{type:'item_started',turn_id:'current',item:{type:'FileChange',id:'currentTool',changes:[]}}));
    const db=path.join(root,'state.sqlite');store=new Store(db);collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();
    const active=collector.snapshot().sessions[0];
    await appendFile(file,row(3,{type:'item_completed',turn_id:'previous',item:{type:'CommandExecution',id:'oldTool',command:'yarn test',exit_code:1,status:'completed'}})+row(4,{type:'turn_aborted',turn_id:'previous'})+row(5,{type:'task_complete',turn_id:'previous'}));
    await collector.poll();assert.deepEqual(collector.snapshot().sessions[0],active);
    assert.equal(collector.snapshot().events.filter(e=>e.turnId==='previous').length,3);
    const seq=store.seq;await collector.stop();store.close();store=new Store(db);collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();
    assert.deepEqual(collector.snapshot().sessions[0],JSON.parse(JSON.stringify(active)));assert.equal(store.seq,seq);
    await appendFile(file,row(6,{type:'task_complete',turn_id:'current'}));await collector.poll();
    assert.equal(collector.snapshot().sessions[0].phase,'returned');assert.deepEqual(collector.snapshot().sessions[0].activeTools,{});
  }finally{await collector?.stop();store?.close();assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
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
