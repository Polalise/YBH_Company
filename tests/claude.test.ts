import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,appendFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { normalizeClaude,claudeActivity,ClaudeSource } from '../server/claude.ts';
import { reduce } from '../server/normalize.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import type { Session,OfficeConfig } from '../shared/contracts.ts';

test('a complete Claude folder record at an aligned tail boundary is retained without message text',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-claude-window-'));
  try{
    const project=path.join(root,'projects','fixture');await mkdir(project,{recursive:true});const file=path.join(project,'s.jsonl');
    const row=(cwd:string,time:string)=>JSON.stringify({type:'user',cwd,sessionId:'s',timestamp:time,message:{content:'PRIVATE_CONTENT'}})+'\n';
    const suffix=row('/latest','2026-10-20T00:00:02Z')+JSON.stringify({type:'ignored'})+'\n';
    await writeFile(file,row('/old','2026-10-20T00:00:00Z')+JSON.stringify({ignored:'x'.repeat(2*1024*1024)})+'\n'+suffix);
    const source=new ClaudeSource(root,Buffer.byteLength(suffix)),candidates=await source.discover();
    assert.equal(candidates.length,1);assert.equal(candidates[0].meta.cwd,'/latest');assert.ok(!JSON.stringify(candidates).includes('PRIVATE_CONTENT'));
    assert.deepEqual(await source.discover(),candidates);
  }finally{assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});

test('Claude parallel tools, explicit failure and end_turn; private message content is discarded',()=>{
  let session:Session={id:'claude:s',provider:'claude',projectId:'office',checkout:'/project',version:'fixture',phase:'unknown',activity:'neutral',summary:'',lastEventAt:'2026-10-20T00:00:00Z',lastObservedAt:'2026-10-20T00:00:00Z',activeTools:{}};
  let n=0;const apply=(row:unknown)=>{const events=normalizeClaude(row,{session,key:String(n++),file:'s.jsonl',offset:0,historical:false});for(const e of events){assert.ok(!JSON.stringify(e).includes('PRIVATE'));session=reduce(session,e);}return events;};
  const row=(type:string,content:unknown,stop_reason?:string)=>({type,timestamp:'2026-10-20T01:00:00Z',message:{content,stop_reason}});
  apply(row('user','PRIVATE prompt'));assert.equal(session.phase,'active');
  const uses=apply(row('assistant',[{type:'thinking',thinking:'PRIVATE reasoning'},{type:'tool_use',name:'Read',id:'a',input:{file_path:'/project/README.md'}},{type:'tool_use',name:'Edit',id:'b',input:{file_path:'/project/app.ts',new_string:'PRIVATE source'}}],'tool_use'));
  assert.equal(uses.length,2);assert.deepEqual(Object.keys(session.activeTools),['a','b']);assert.equal(session.activity,'editing');
  apply(row('user',[{type:'tool_result',tool_use_id:'a',is_error:true,content:'PRIVATE failure'}]));assert.equal(session.lastOutcome,'failed');assert.equal(session.activity,'editing');assert.equal(session.phase,'active');
  for(const block of [{type:'text'},...[null,42,false,{},['PRIVATE']].map(text=>({type:'text',text}))]){
    assert.deepEqual(apply(row('user',[block])),[]);
    assert.deepEqual(session.activeTools,{b:'editing'});assert.equal(session.lastOutcome,'failed');
  }
  apply(row('user',[{type:'tool_result',tool_use_id:'b',content:'PRIVATE output'}]));assert.equal(session.lastOutcome,'unknown');
  apply(row('assistant',[{type:'text',text:'PRIVATE answer'}],'end_turn'));assert.equal(session.phase,'returned');
  assert.equal(apply({...row('user','PRIVATE summary'),isCompactSummary:true}).length,0);
  assert.equal(apply({type:'progress',timestamp:'2026-10-20T01:00:00Z',data:{message:'PRIVATE'}}).length,0);
  assert.equal(claudeActivity('Bash',{command:'cat README.md'}),'reading');
  assert.equal(claudeActivity('mcp__claude_in_chrome__computer',{}),'searching');
});

test('Claude interruption ends the turn, local command echoes are not requests, and their text is never kept',()=>{
  const fixture:Session={id:'claude:i',provider:'claude',projectId:'office',checkout:'/project',version:'fixture',phase:'returned',activity:'neutral',summary:'',lastEventAt:'2026-10-20T00:00:00Z',lastObservedAt:'2026-10-20T00:00:00Z',activeTools:{stale:'editing'}};
  const row=(content:unknown)=>({type:'user',timestamp:'2026-10-20T01:00:00Z',message:{role:'user',content}});
  let n=0;const run=(session:Session,record:unknown)=>{
    const events=normalizeClaude(record,{session,key:`k${n++}`,file:'i.jsonl',offset:0,historical:false});
    for(const e of events)assert.ok(!JSON.stringify(e).includes('PRIVATE'));
    return {events,session:events.reduce(reduce,session)};
  };
  // (a) Interruption, in string or text-block form, is an interruption rather than a new request.
  for(const content of ['[Request interrupted by user]',[{type:'text',text:'  [Request interrupted by user for tool use] PRIVATE'}]]){
    const {events,session}=run(fixture,row(content));
    assert.deepEqual(events.map(e=>[e.kind,e.activity,e.summary]),[['turn.interrupted','neutral','턴 중단 기록']]);
    assert.equal(session.phase,'interrupted');assert.deepEqual(session.activeTools,{});
  }
  // (b) Local slash-command and shell echoes create no events and leave a returned session alone.
  for(const content of ['<local-command-stdout>PRIVATE output</local-command-stdout>','<command-name>/model</command-name>\n<command-message>model</command-message>\n<command-args>PRIVATE</command-args>','\n <local-command-caveat>PRIVATE</local-command-caveat>',[{type:'text',text:'<bash-input>PRIVATE</bash-input>'}],[{type:'text',text:'<bash-stdout>PRIVATE</bash-stdout><bash-stderr></bash-stderr>'}]]){
    const {events,session}=run(fixture,row(content));
    assert.equal(events.length,0);assert.equal(session.phase,'returned');
  }
  // (c) A real prompt that merely mentions a tag mid-text still starts a turn.
  for(const content of ['PRIVATE explain <command-name>/model</command-name> please',[{type:'text',text:'PRIVATE look at <local-command-stdout>'}],[{type:'text',text:42},{type:'text',text:'PRIVATE prompt'}]]){
    const {events,session}=run(fixture,row(content));
    assert.deepEqual(events.map(e=>e.kind),['turn.started']);assert.equal(session.phase,'active');
  }
  // (d) Tool results and an interruption in one record report both, with unique keys.
  const active:Session={...fixture,phase:'active',activeTools:{a:'editing',b:'reading'}};
  const {events,session}=run(active,row([{type:'tool_result',tool_use_id:'a',is_error:true,content:'PRIVATE rejected'},{type:'text',text:'[Request interrupted by user for tool use]'}]));
  assert.deepEqual(events.map(e=>e.kind),['tool.completed','turn.interrupted']);
  assert.equal(new Set(events.map(e=>e.key)).size,2);assert.equal(events[0].outcome,'failed');
  assert.equal(session.phase,'interrupted');assert.deepEqual(session.activeTools,{});
});

test('Codex and Claude coexist with independent quotas, subagents, incremental failure and restart deduplication',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-claude-')),codex=path.join(root,'codex'),claude=path.join(root,'claude'),checkout=path.join(root,'project');let store:Store|undefined;
  try{
    await mkdir(checkout,{recursive:true});await mkdir(path.join(codex,'sessions'),{recursive:true});const project=path.join(claude,'projects','encoded');await mkdir(path.join(project,'same','subagents'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:2,maxInitialBytes:200000}};
    const base={cwd:checkout,sessionId:'same',version:'2.1.fixture'};
    const row=(type:string,content:unknown,time:string,stop_reason?:string)=>({...base,type,timestamp:`2026-10-20T00:00:${time}Z`,message:{content,stop_reason}});
    const file=path.join(project,'same.jsonl');const write=(file:string,rows:unknown[])=>writeFile(file,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    await write(path.join(codex,'sessions','rollout-same.jsonl'),[{type:'session_meta',payload:{id:'same',cwd:checkout,timestamp:'2026-10-20T00:00:00Z'}},{type:'event_msg',timestamp:'2026-10-20T00:00:01Z',payload:{type:'task_started'}}]);
    await write(file,[{type:'file-history-snapshot'},row('user','PRIVATE','00'),row('assistant',[{type:'tool_use',name:'Edit',id:'edit',input:{file_path:path.join(checkout,'app.ts'),new_string:'PRIVATE'}}],'01','tool_use')]);
    await write(path.join(project,'same','subagents','agent-child.jsonl'),[row('assistant',[{type:'tool_use',id:'read',name:'Read',input:{file_path:path.join(checkout,'README.md')}}],'02','tool_use')]);
    store=new Store(path.join(root,'state.sqlite'));let collector=new Collector(config,store,()=>{},codex,claude);await collector.poll();
    let snapshot=collector.snapshot();assert.equal(snapshot.sessions.length,3);assert.equal(snapshot.observer.parseErrors,0);
    assert.equal(snapshot.sessions.find(s=>s.id==='claude:same')?.activity,'editing');
    assert.equal(snapshot.sessions.find(s=>s.id==='claude:same:agent-child')?.parentSessionId,'claude:same');
    assert.equal(snapshot.sessions.find(s=>s.id==='same')?.provider,'codex');
    await appendFile(file,JSON.stringify(row('user',[{type:'tool_result',tool_use_id:'edit',is_error:true,content:'PRIVATE'}],'03'))+'\n');await collector.poll();
    snapshot=collector.snapshot();assert.equal(snapshot.sessions.find(s=>s.id==='claude:same')?.lastOutcome,'failed');assert.equal(snapshot.events.at(-1)?.evidence.historical,false);assert.ok(!JSON.stringify(snapshot).includes('PRIVATE'));
    await appendFile(file,JSON.stringify(row('assistant',[{type:'text',text:'PRIVATE'}],'04','end_turn'))+'\n');await collector.poll();const seq=collector.snapshot().lastSeq;
    store.close();store=new Store(path.join(root,'state.sqlite'));collector=new Collector(config,store,()=>{},codex,claude);await collector.poll();assert.equal(collector.snapshot().lastSeq,seq);assert.equal(collector.snapshot().sessions.find(s=>s.id==='claude:same')?.phase,'returned');
    // Missing Codex installation must not block the Claude reader.
    const only=new Collector(config,store,()=>{},path.join(root,'absent'),claude);await only.poll();assert.equal(only.snapshot().observer.status,'watching');assert.equal(only.snapshot().sessions.length,2);
  }finally{store?.close();const resolved=path.resolve(root);assert.ok(resolved.startsWith(path.resolve(tmpdir())+path.sep));await rm(resolved,{recursive:true,force:true});}
});
