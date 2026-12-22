import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,appendFile,rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { classify,normalize,reduce } from '../server/normalize.ts';
import { wrapperActivity,WRAPPER_CALL_LIMIT,WRAPPER_CODE_LIMIT } from '../server/codex-wrapper.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { visibleSessions } from '../src/office-state.ts';
import type { Observation,Session,OfficeConfig } from '../shared/contracts.ts';

const session:Session={id:'codex',provider:'codex',projectId:'office',checkout:'F:/DevSpace/YBH_Company',version:'fixture',phase:'active',turnId:'t',activity:'neutral',summary:'',lastEventAt:'2026-10-21T00:00:00Z',lastObservedAt:'2026-10-21T00:00:00Z',activeTools:{}};
const context={session,key:'wrapper',file:'rollout-fixture.jsonl',offset:0,historical:false};
test('Codex wrapper requests identify literal tools before completion without executing or storing scripts',()=>{
  const cases:[string,string][]=[['await tools.exec_command({cmd:"Get-Content README.md"})','reading'],['await tools.apply_patch("*** Begin Patch\\n*** Update File: src/App.tsx\\nPRIVATE source\\n*** End Patch")','editing'],['await tools.exec_command({cmd:"yarn test"})','executing'],['await tools.mcp__chrome_devtools__take_snapshot({})','searching']];
  for(const [input,activity]of cases){const event=normalize({type:'response_item',timestamp:'2026-10-21T00:00:01Z',payload:{type:'custom_tool_call',name:'exec',call_id:'outer',input}},context)!;
    assert.equal(event.activity,activity);assert.equal(event.kind,'tool.started');assert.ok(!JSON.stringify(event).includes('PRIVATE'));assert.ok(!JSON.stringify(event).includes('await tools'));const next=reduce(session,event);assert.equal(next.activity,activity);assert.deepEqual(next.activeTools,{});
  }
  assert.equal(wrapperActivity('function dormant(){tools.apply_patch("PRIVATE")}; await tools.exec_command({cmd:"yarn test"})',session.checkout).activity,'executing');
  assert.equal(wrapperActivity('await tools.exec_command({cmd:`Get-Content ${secret}`})',session.checkout).detail,undefined);
  assert.equal(wrapperActivity('throw new Error("DO NOT EXECUTE")',session.checkout).activity,'executing');
});

test('wrapper commands with uncertain overrides supply no file or stage evidence',()=>{
  for(const args of [
    'cmd:"Get-Content A.md", ...{cmd:"yarn test"}',
    'cmd:"yarn test", ...options',
    'cmd:"Get-Content A.md", ["cmd"]:"yarn test"',
    'command:"yarn build", [key]:value',
    'cmd:"Get-Content A.md", cmd',
    'cmd:"yarn test", get cmd(){throw Error("never run")}',
    'cmd:"Get-Content A.md", cmd:resolveCommand()',
    'command:"Get-Content A.md", cmd:resolveCommand()',
    '...options, command:"yarn test"',
  ]){
    const result=wrapperActivity(`await tools.exec_command({${args}})`,session.checkout);
    assert.equal(result.activity,'executing',args);
    assert.equal(result.detail,undefined,args);
  }
});

test('wrapper commands keep a definitive final literal and ignore unrelated dynamic fields',()=>{
  for(const args of ['cmd:"Get-Content A.md", workdir:dir','command:"Get-Content A.md"','...options, cmd:"Get-Content A.md"']){
    const read=wrapperActivity(`await tools.exec_command({${args}})`,session.checkout);
    assert.equal(read.activity,'reading',args);
    assert.equal(read.detail?.targets[0]?.name,'A.md',args);
  }
  const testRun=wrapperActivity('await tools.exec_command({cmd:"Get-Content A.md", cmd:"yarn test"})',session.checkout);
  assert.equal(testRun.detail?.stage,'testing');
  assert.deepEqual(testRun.detail.targets,[]);
});

test('a hostile, very long tool identifier cannot stall wrapper parsing or classification',()=>{
  const identifier='web'.repeat(60000);
  const start=performance.now();const result=wrapperActivity(`await tools.${identifier}({})`,session.checkout);const wrapperMs=performance.now()-start;
  assert.equal(result.activity,'executing');assert.ok(wrapperMs<500,`wrapper parsing took ${wrapperMs.toFixed(0)}ms`);
  const classified=performance.now();classify(identifier);const classifyMs=performance.now()-classified;assert.ok(classifyMs<200,`classify took ${classifyMs.toFixed(0)}ms`);
});

test('wrapper work stays bounded by bytes, call count and nesting, without inventing activity beyond its budget',()=>{
  const checkout=session.checkout;
  assert.equal(wrapperActivity(' '.repeat(WRAPPER_CODE_LIMIT)+'tools.apply_patch("x")',checkout).activity,'executing');
  assert.equal(wrapperActivity('/*'+'가'.repeat(WRAPPER_CODE_LIMIT/3)+'*/tools.apply_patch("x")',checkout).activity,'executing');
  const neutral='tools.unknown({});';
  assert.equal(wrapperActivity(neutral.repeat(WRAPPER_CALL_LIMIT)+'tools.apply_patch("x")',checkout).activity,'executing');
  assert.equal(wrapperActivity(neutral.repeat(10)+'tools.apply_patch("x")',checkout).activity,'editing');
  const deeplyNested='['.repeat(300)+'0'+']'.repeat(300);assert.doesNotThrow(()=>wrapperActivity(`tools.unknown({a:${deeplyNested}})`,checkout));
  assert.equal(wrapperActivity('('.repeat(10000)+'0'+')'.repeat(10000),checkout).activity,'executing');
  const longNamespace='n'.repeat(100),longTool='x'.repeat(91)+'read_file';
  assert.equal(classify(`${longNamespace}__${longTool}`),'reading','the final tool suffix is not lost at 200 characters');
});

test('a turn closed after a revival without a turn id stays closed when its late tool completion arrives',()=>{
  const ev=(kind:Observation['kind'],at:string,extra:Partial<Observation>={}):Observation=>({key:`${kind}-${at}`,sessionId:'codex',projectId:'office',occurredAt:at,observedAt:at,kind,activity:'neutral',summary:'',evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:false},...extra});
  let s:Session={...session,phase:'returned',turnId:'A',lastEventAt:'2026-10-21T00:00:00Z'};
  s=reduce(s,ev('tool.started','2026-10-21T00:00:01Z',{tool:'exec',toolId:'outer',activity:'executing'}));assert.equal(s.phase,'active');
  s=reduce(s,ev('turn.interrupted','2026-10-21T00:00:02Z',{turnId:'B'}));assert.equal(s.phase,'interrupted');assert.equal(s.turnId,'B');
  s=reduce(s,ev('tool.completed','2026-10-21T00:00:03Z',{turnId:'B',tool:'command',toolId:'late',outcome:'failed'}));
  assert.equal(s.phase,'interrupted');
});

test('new Codex turn with missing start is visible, old turn cannot revive and inner completion is authoritative',()=>{
  const returned={...session,phase:'returned' as const};
  const event=normalize({type:'event_msg',timestamp:'2026-10-21T00:00:02Z',payload:{type:'item_completed',turn_id:'next',item:{type:'CommandExecution',id:'native',command:'Get-Content README.md',exit_code:0}}},{...context,session:returned})!;
  const active=reduce(returned,event);assert.equal(active.phase,'active');assert.equal(active.activity,'reading');assert.equal(visibleSessions([active],null,Date.parse(event.occurredAt)).length,1);
  assert.equal(reduce(returned,{...event,turnId:'t'}).phase,'returned');
  assert.equal(reduce(returned,{...event,occurredAt:'2026-10-20T00:00:00Z'}).phase,'returned');
  const started=normalize({type:'response_item',timestamp:'2026-10-21T00:00:01Z',payload:{type:'custom_tool_call',name:'exec',call_id:'outer',input:'await tools.exec_command({cmd:"yarn test"})'}},context)!;
  assert.equal(reduce(reduce(session,started),event).activity,'reading');
  assert.equal(normalize({type:'response_item',timestamp:'2026-10-21T00:00:01Z',payload:{type:'function_call',namespace:'mcp__cua_repl',name:'js',call_id:'browser',arguments:'{}'}},context)?.activity,'searching');
});

test('a live Codex append changes room before native completion; wrapper output cannot overwrite a failure',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-codex-wrapper-')),home=path.join(root,'codex'),checkout=path.join(root,'project');let store:Store|undefined;
  try{
    await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(checkout);
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    const file=path.join(home,'sessions','rollout-local.jsonl');
    await writeFile(file,JSON.stringify({type:'session_meta',payload:{id:'codex',cwd:checkout,timestamp:'2026-10-21T00:00:00Z'}})+'\n');
    store=new Store(':memory:');const collector=new Collector(config,store,()=>{},home,path.join(root,'missing-claude'));await collector.poll();
    const append=async(row:unknown)=>{await appendFile(file,JSON.stringify(row)+'\n');await collector.poll();return collector.snapshot();};
    let snap=await append({type:'event_msg',timestamp:'2026-10-21T00:00:01Z',payload:{type:'task_started',turn_id:'t'}});
    snap=await append({type:'response_item',timestamp:'2026-10-21T00:00:02Z',payload:{type:'custom_tool_call',name:'exec',call_id:'outer',input:'await tools.exec_command({cmd:"Get-Content README.md"})'}});
    assert.equal(snap.sessions[0].activity,'reading');assert.equal(snap.events.at(-1)?.evidence.historical,false);
    snap=await append({type:'event_msg',timestamp:'2026-10-21T00:00:03Z',payload:{type:'item_completed',turn_id:'t',item:{id:'inner',type:'CommandExecution',command:'yarn test',exit_code:7}}});
    assert.equal(snap.sessions[0].activity,'executing');assert.equal(snap.sessions[0].lastOutcome,'failed');const seq=snap.lastSeq;
    snap=await append({type:'response_item',timestamp:'2026-10-21T00:00:04Z',payload:{type:'custom_tool_call_output',call_id:'outer',output:'PRIVATE'}});
    assert.equal(snap.lastSeq,seq);assert.equal(snap.sessions[0].lastOutcome,'failed');
  }finally{store?.close();assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});
