import { test,type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,appendFile,utimes,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import { Collector,RECORD_FAILURE_LIMIT } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { normalize } from '../server/normalize.ts';
import type { OfficeConfig,Session } from '../shared/contracts.ts';

async function stabilityFixture(t:TestContext){
  const root=await mkdtemp(path.join(tmpdir(),'office-stability-')),home=path.join(root,'codex'),checkout=path.join(root,'project');
  await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(checkout);
  const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
  const file=path.join(home,'sessions','rollout-stability.jsonl'),store=new Store(':memory:');
  t.after(async()=>{store.close();await rm(root,{recursive:true,force:true});});
  const row=(type:string,second:number)=>JSON.stringify({type:'event_msg',timestamp:new Date(Date.UTC(2026,9,20,0,0,second)).toISOString(),payload:{type}})+'\n';
  const meta=JSON.stringify({type:'session_meta',payload:{id:'s',cwd:checkout,timestamp:'2026-10-20T00:00:00Z'}})+'\n';
  await writeFile(file,meta+row('task_started',1));
  const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  await collector.poll();assert.equal(store.seq,1);
  return {root,home,checkout,file,store,collector,config,row,meta};
}

test('a header invalidated after discovery cannot deliver a zero-offset work record to the cached owner',async t=>{
  const {root,home,file,row,meta,config,store,collector:previous}=await stabilityFixture(t);await previous.stop();const original=store.after(0),collector=new Collector(config,store,()=>{},home,path.join(root,'claude')),discover=collector.discover.bind(collector);let replace=true;
  t.mock.method(collector,'discover',async()=>{await discover();if(replace){replace=false;await writeFile(file,row('task_started',2));}});
  try{await collector.poll();assert.deepEqual(store.after(0),original);assert.equal(collector.snapshot().observer.status,'error');await collector.poll();assert.deepEqual(collector.snapshot().sessions,[]);assert.deepEqual(store.after(0),original);
    await writeFile(file,meta.replace('"id":"s"','"id":"new"')+row('task_started',3));await collector.discover();await collector.poll();assert.equal(collector.snapshot().sessions[0].id,'new');assert.equal(collector.snapshot().sessions[0].phase,'active');assert.equal(store.after(0).length,2);assert.equal(store.after(0)[1].sessionId,'new');
  }finally{await collector.stop();}
});

for(const header of ['numeric-id','missing-id','event-only'])for(const recoveryId of ['s','new'])test(`an unowned replacement header cannot write work to the previous session (${header}, restore=${recoveryId})`,async t=>{
  const {collector,store,file,row,meta,checkout}=await stabilityFixture(t);const original=store.after(0);
  try{const invalid=header==='event-only'?row('task_started',2):JSON.stringify({type:'session_meta',payload:{id:header==='numeric-id'?123:undefined,cwd:checkout,timestamp:'2026-10-20T00:00:00Z'}})+'\n';
    await writeFile(file,invalid+row('task_started',3));await collector.poll();assert.deepEqual(store.after(0),original);assert.equal(collector.snapshot().observer.status,'error');assert.match(collector.snapshot().observer.error!,/세션 연결/);assert.equal(collector.sessions.get('s')?.phase,'unknown');await collector.poll();assert.deepEqual(store.after(0),original);assert.deepEqual(collector.snapshot().sessions,[]);
    await writeFile(file,meta.replace('"id":"s"',`"id":"${recoveryId}"`)+row('task_started',4));await collector.discover();await collector.poll();assert.deepEqual(collector.snapshot().sessions.map(s=>s.id),[recoveryId]);assert.equal(collector.sessions.get(recoveryId)?.phase,'active');assert.equal(collector.sessions.get(recoveryId)?.lastEventAt,'2026-10-20T00:00:04.000Z');assert.equal(store.after(0).length,2);assert.deepEqual(store.after(0)[0],original[0]);assert.equal(store.after(0)[1].sessionId,recoveryId);
  }finally{await collector.stop();}
});

for(const grows of [false,true])for(const sameEvent of [false,true])for(const discoverFirst of [false,true])test(`replacement session identity rebinds an existing source (grows=${grows}, identical event=${sameEvent}, discover first=${discoverFirst})`,async t=>{
  const {root,home,checkout,file,config,collector:previous,row}=await stabilityFixture(t);await previous.stop();const store=new Store(':memory:');
  const content=(id:string,second:number)=>JSON.stringify({type:'session_meta',payload:{id,cwd:checkout,timestamp:'2026-10-20T00:00:00Z',fixturePadding:'x'.repeat(400)}})+'\n'+row('task_started',second);
  await writeFile(file,content('old',1));let collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  try{await collector.poll();const old=store.after(0)[0];await writeFile(file,content('new',sameEvent?1:2)+(grows?JSON.stringify({type:'fixture_padding',payload:'x'.repeat(200)})+'\n':''));if(discoverFirst)await collector.discover();await collector.poll();
    if(!discoverFirst){assert.deepEqual(store.after(0),[old]);assert.equal(collector.snapshot().observer.status,'error');assert.match(collector.snapshot().observer.error!,/세션 연결/);await collector.poll();}
    const snapshot=collector.snapshot();assert.deepEqual(snapshot.sessions.map(s=>s.id),['new']);assert.equal(snapshot.sessions[0].phase,'active');assert.equal(snapshot.sessions[0].lastEventAt,`2026-10-20T00:00:0${sameEvent?1:2}.000Z`);assert.equal(store.after(0).length,2);assert.deepEqual(store.after(0).find(e=>e.sessionId==='old'),old);assert.equal(store.after(0).find(e=>e.sessionId==='new')?.kind,'turn.started');assert.equal(collector.observer.parseErrors,0);
    const evidence=store.after(0);await collector.stop();collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();assert.equal(collector.snapshot().sessions[0].phase,'active');assert.deepEqual(store.after(0),evidence);
  }finally{await collector.stop();store.close();}
});

test('root metadata time and malformed payload times cannot hide valid work or break snapshots',async t=>{
  const {root,home,checkout,store,config,collector:previous,row}=await stabilityFixture(t);await previous.stop();const folder=path.join(home,'sessions');
  const values=[undefined,null,123,'INVALID_TIME',{synthetic:true}];
  for(const [i,timestamp]of values.entries()){const meta={type:'session_meta',timestamp:'2026-10-20T00:00:00Z',payload:{id:`clock-${i}`,cwd:checkout,timestamp}};
    await writeFile(path.join(folder,`rollout-clock-${i}.jsonl`),JSON.stringify(meta)+'\n'+row('task_started',1)+row('task_complete',2));}
  await writeFile(path.join(folder,'rollout-meta-only.jsonl'),JSON.stringify({type:'session_meta',timestamp:'2026-10-20T00:00:00Z',payload:{id:'meta-only',cwd:checkout,timestamp:{synthetic:true}}})+'\n');
  const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));try{await collector.poll();
    for(let i=0;i<values.length;i++){const s=collector.sessions.get(`clock-${i}`)!;assert.equal(s.phase,'returned',`payload time ${i}`);assert.equal(s.lastEventAt,'2026-10-20T00:00:02.000Z');assert.equal(s.projectionRecovery,undefined);}
    const snapshot=collector.snapshot();assert.ok(snapshot.sessions.every(s=>typeof s.lastEventAt==='string'&&Number.isFinite(Date.parse(s.lastEventAt))));assert.equal(collector.sessions.get('meta-only')?.lastEventAt,'2026-10-20T00:00:00.000Z');assert.equal(collector.sessions.get('meta-only')?.phase,'unknown');
  }finally{await collector.stop();}
});

test('invalid restored metadata clocks become unknown without fabricated tools or events',async t=>{
  const {root,home,checkout,store,config,collector:previous}=await stabilityFixture(t);await previous.stop();const healthy=store.sessions()[0],count=store.after(0).length;
  const invalidTimes=[{synthetic:true},undefined,null,123,'INVALID_TIME'];
  for(const [i,lastEventAt]of invalidTimes.entries()){const id=`invalid-cache-${i}`;
    store.save({...healthy,id,phase:'active',lastEventAt:lastEventAt as unknown as string,activeTools:{stale:'editing'},turnId:'stale',turnStartedAt:healthy.lastEventAt});
    await writeFile(path.join(home,'sessions',`rollout-cache-${i}.jsonl`),JSON.stringify({type:'session_meta',timestamp:'2026-10-20T00:00:00Z',payload:{id,cwd:checkout,timestamp:'INVALID_TIME'}})+'\n');
  }
  const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));try{await collector.poll();for(const [i]of invalidTimes.entries()){const repaired=collector.snapshot().sessions.find(s=>s.id===`invalid-cache-${i}`)!;
    assert.equal(repaired.phase,'unknown');assert.deepEqual(repaired.activeTools,{});assert.equal(repaired.turnId,undefined);assert.equal(repaired.lastEventAt,'2026-10-20T00:00:00.000Z');assert.equal(store.after(0).length,count);assert.notEqual(repaired.lastEventAt,'1970-01-01T00:00:00.000Z');
  }}finally{await collector.stop();}
});

test('metadata-only cached projections rebuild across bounded reads and restart without changing event provenance',async t=>{
  const {root,home,checkout,file,config,collector:previous,row}=await stabilityFixture(t);await previous.stop();config.observer.maxInitialBytes=8*1024*1024;
  const meta=JSON.stringify({type:'session_meta',payload:{id:'s',cwd:checkout}})+'\n',padding=JSON.stringify({type:'fixture_padding',payload:'x'.repeat(2100000)})+'\n';await writeFile(file,meta+row('task_started',1)+padding+padding+row('task_complete',2));
  const db=path.join(root,'clock.sqlite');let store=new Store(db),collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  try{await collector.poll();assert.ok(store.sessions()[0].projectionRecovery);assert.notEqual(store.sessions()[0].lastEventAt,'1970-01-01T00:00:00.000Z');await collector.poll();assert.equal(collector.sessions.get('s')?.phase,'returned');const evidence=store.after(0);
    store.save({...store.sessions()[0],phase:'unknown',activity:'neutral',activeTools:{},lastOutcome:undefined,turnId:undefined,turnStartedAt:undefined,lastEventAt:new Date().toISOString()});await collector.stop();store.close();store=new Store(db);collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
    await collector.poll();assert.ok(store.sessions()[0].projectionRecovery);await collector.stop();store.close();store=new Store(db);collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();await collector.poll();
    assert.equal(collector.sessions.get('s')?.phase,'returned');assert.equal(store.sessions()[0].projectionRecovery,undefined);assert.equal(store.sessions()[0].lastEventAt,'2026-10-20T00:00:02.000Z');assert.deepEqual(store.after(0),evidence);
  }finally{await collector.stop();store.close();}
});

test('metadata recovery combines duplicate resumed sources without regressing a newer clock',async t=>{
  const {root,home,checkout,store,config,collector:previous,row}=await stabilityFixture(t);await previous.stop();const folder=path.join(home,'sessions');
  for(const [id,start,end]of [['multi-returned',1,2],['multi-newer',3,2]] as const){const meta=JSON.stringify({type:'session_meta',payload:{id,cwd:checkout}})+'\n',a=path.join(folder,`rollout-${id}-a.jsonl`),b=path.join(folder,`rollout-${id}-b.jsonl`);await writeFile(a,meta+row('task_started',start));await writeFile(b,meta+row('task_complete',end));await utimes(a,new Date('2026-10-21'),new Date('2026-10-21'));await utimes(b,new Date('2026-10-22'),new Date('2026-10-22'));}
  let collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));try{await collector.poll();const evidence=store.after(0);for(const id of ['multi-returned','multi-newer'])store.save({...store.sessions().find(s=>s.id===id)!,phase:'unknown',activity:'neutral',activeTools:{},lastOutcome:undefined,turnId:undefined,turnStartedAt:undefined,lastEventAt:new Date().toISOString()});await collector.stop();collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();
    assert.equal(collector.sessions.get('multi-returned')?.phase,'returned');assert.equal(collector.sessions.get('multi-newer')?.phase,'active');assert.equal(collector.sessions.get('multi-newer')?.lastEventAt,'2026-10-20T00:00:03.000Z');assert.ok(store.sessions().every(s=>!s.projectionRecovery));assert.deepEqual(store.after(0),evidence);
  }finally{await collector.stop();}
});

test('a metadata recovery completion write retries without dropping its durable marker',async t=>{
  t.mock.method(console,'error',()=>{});const {root,home,checkout,store,config,collector:previous,row}=await stabilityFixture(t);await previous.stop();await writeFile(path.join(home,'sessions','rollout-clear.jsonl'),JSON.stringify({type:'session_meta',payload:{id:'clear-clock',cwd:checkout}})+'\n'+row('task_started',1)+row('task_complete',2));
  const save=store.save.bind(store);let fails=true;t.mock.method(store,'save',(...args:Parameters<Store['save']>)=>{if(args[0].id==='clear-clock'&&args[0].phase==='returned'&&!args[0].projectionRecovery&&fails){fails=false;throw Object.assign(new Error('temporary lock'),{errcode:5});}return save(...args);});
  const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));try{await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.ok(collector.sessions.get('clear-clock')?.projectionRecovery);const seq=store.seq;await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.sessions.get('clear-clock')?.projectionRecovery,undefined);assert.equal(collector.sessions.get('clear-clock')?.phase,'returned');assert.equal(store.seq,seq);
  }finally{await collector.stop();}
});

test('an in-place transcript rewrite with the same metadata header rebuilds state without duplicating its saved prefix',async t=>{
  const {root,home,checkout,file,config,collector:previous,row}=await stabilityFixture(t);await previous.stop();const store=new Store(':memory:');
  const meta=JSON.stringify({type:'session_meta',payload:{id:'rewrite',cwd:checkout,timestamp:'2026-10-20T00:00:00Z',fixturePadding:'x'.repeat(400)}})+'\n';
  const command=(type:string,second:number)=>JSON.stringify({type:'event_msg',timestamp:new Date(Date.UTC(2026,9,20,0,0,second)).toISOString(),payload:{type,item:{type:'CommandExecution',id:'new-tool',command:'yarn test',exit_code:type==='item_completed'?0:undefined}}})+'\n';
  await writeFile(file,meta+row('task_started',1)+row('task_complete',2));const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  try{await collector.poll();assert.equal(collector.sessions.get('rewrite')?.phase,'returned');const prefix=store.after(0)[0];assert.equal(store.seq,2);
    await writeFile(file,meta+row('task_started',1)+row('task_started',3)+command('item_started',4));await collector.poll();
    const active=collector.sessions.get('rewrite')!;assert.equal(active.phase,'active');assert.deepEqual(active.activeTools,{'new-tool':'executing'});assert.equal(active.projectionRecovery,undefined);assert.equal(active.lastEventAt,'2026-10-20T00:00:04.000Z');assert.equal(store.after(0).length,4);assert.deepEqual(store.after(0).find(e=>e.key===prefix.key),prefix);assert.equal(collector.observer.parseErrors,0);
    await appendFile(file,command('item_completed',5));await collector.poll();assert.deepEqual(collector.sessions.get('rewrite')?.activeTools,{});assert.equal(collector.sessions.get('rewrite')?.lastOutcome,'succeeded');assert.equal(store.after(0).length,5);
  }finally{await collector.stop();store.close();}
});

test('a discovery failure clears the previous poll retry error and recovery consumes the pending record',async t=>{
  t.mock.method(console,'error',()=>{});const {collector,store,file,row,config}=await stabilityFixture(t);
  const failing=t.mock.method(store,'append',()=>{throw new Error('temporary failure');});
  await appendFile(file,row('task_complete',2));await collector.poll();assert.match(collector.snapshot().observer.error!,/일부 기록을 저장/);
  failing.mock.restore();config.observer.discoveryMs=-1;
  const discover=t.mock.method(collector,'discover',async()=>{throw new Error('discovery failed');});
  await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.doesNotMatch(collector.snapshot().observer.error!,/일부 기록을 저장/);
  discover.mock.restore();await collector.poll();assert.equal(collector.snapshot().observer.error,undefined);assert.equal(collector.snapshot().sessions[0].phase,'returned');assert.equal(store.seq,2);
});

test('an aligned bounded tail restores its first complete event into a fresh snapshot and survives restart',async t=>{
  const {collector,config,file,row,root,home}=await stabilityFixture(t);
  const returned=row('task_complete',2);await appendFile(file,returned);config.observer.maxInitialBytes=Buffer.byteLength(returned);
  const db=path.join(root,'bounded.sqlite');let store=new Store(db);
  try{
    const restored=new Collector(config,store,()=>{},home,path.join(root,'claude'));await restored.poll();
    const snapshot=restored.snapshot();assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.observer.parseErrors,0);
    assert.equal(snapshot.sessions[0].phase,'returned');assert.equal(snapshot.events.length,1);assert.equal(snapshot.events[0].kind,'turn.returned');assert.equal(snapshot.events[0].evidence.historical,true);
    const seq=store.seq;await restored.stop();store.close();store=new Store(db);
    const restarted=new Collector(config,store,()=>{},home,path.join(root,'claude'));await restarted.poll();
    assert.equal(restarted.snapshot().sessions[0].phase,'returned');assert.equal(store.seq,seq);await restarted.stop();
  }finally{await collector.stop();store.close();}
});

test('a complete folder change at the tail boundary maps a large Codex transcript to the latest project',async t=>{
  const {root,home,checkout,file,config}=await stabilityFixture(t);
  const current=path.join(root,'current');await mkdir(current);config.projects.push({id:'current',name:'Current',root:current,floor:2,color:'#000',enabled:true});
  for(const type of ['turn_context','thread_settings_applied']){
    const payload=type==='turn_context'?{cwd:current}:{type,thread_settings:{cwd:current}};
    const suffix=JSON.stringify({type:type==='turn_context'?type:'event_msg',timestamp:'2026-10-20T00:00:02Z',payload})+'\n'+JSON.stringify({type:'event_msg',timestamp:'2026-10-20T00:00:03Z',payload:{type:'task_started'}})+'\n';
    const meta=JSON.stringify({type:'session_meta',payload:{id:'s',cwd:checkout,timestamp:'2026-10-20T00:00:00Z'}})+'\n';
    await writeFile(file,meta+JSON.stringify({ignored:'x'.repeat(2*1024*1024)})+'\n'+suffix);config.observer.maxInitialBytes=Buffer.byteLength(suffix);
    const store=new Store(':memory:');try{
      const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();const snap=collector.snapshot();
      assert.equal(snap.sessions[0].projectId,'current',type);assert.equal(snap.sessions[0].checkout,current);assert.equal(snap.observer.parseErrors,0);await collector.stop();
    }finally{store.close();}
  }
});

test('a persistent row constraint is skipped after bounded retries, later records continue and logs exclude record content',async t=>{
  const logged=t.mock.method(console,'error',()=>{}),{collector,store,file,row}=await stabilityFixture(t);
  // A real SQLite trigger produces extended SQLITE_CONSTRAINT_TRIGGER, rather than an exception message heuristic.
  store.db.exec(`CREATE TRIGGER reject_one BEFORE INSERT ON events WHEN json_extract(NEW.data,'$.kind')='turn.interrupted' BEGIN SELECT RAISE(ABORT,'PRIVATE RECORD BODY'); END`);
  await appendFile(file,row('turn_aborted',2)+row('task_complete',3));
  for(let i=1;i<RECORD_FAILURE_LIMIT;i++){await collector.poll();assert.equal(store.seq,1);assert.equal(collector.snapshot().observer.status,'error');}
  await collector.poll();const snapshot=collector.snapshot();
  assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.observer.parseErrors,1);assert.equal(snapshot.sessions[0].phase,'returned');
  assert.deepEqual(store.after(0).map(e=>e.kind),['turn.started','turn.returned']);
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] record retry').length,1);
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] record rejected').length,1);
  assert.ok(!JSON.stringify(logged.mock.calls).includes('PRIVATE RECORD BODY'));
});

test('disk, I/O, lock and unknown failures are never skipped, even after the row failure limit',async t=>{
  t.mock.method(console,'error',()=>{});const {collector,store,file,row}=await stabilityFixture(t);
  let code:number|undefined;
  const failing=t.mock.method(store,'append',()=>{throw Object.assign(new Error('PRIVATE'),{errcode:code});});
  await appendFile(file,row('task_complete',2));
  for(code of [5,6,8,10,13,undefined])for(let i=0;i<=RECORD_FAILURE_LIMIT;i++)await collector.poll();
  assert.equal(store.seq,1);assert.equal(collector.snapshot().observer.parseErrors,0);assert.equal(collector.snapshot().observer.status,'error');
  failing.mock.restore();await collector.poll();assert.equal(store.seq,2);assert.equal(collector.snapshot().sessions[0].phase,'returned');
});

test('a failing event after a saved prefix in a Claude record still reaches the retry limit without losing subsequent records',async t=>{
  t.mock.method(console,'error',()=>{});const {root,checkout,collector,store}=await stabilityFixture(t);
  const dir=path.join(root,'claude','projects','fixture');await mkdir(dir,{recursive:true});
  const row=(type:string,content:unknown,second:number,stop_reason?:string)=>JSON.stringify({cwd:checkout,sessionId:'multi',type,timestamp:new Date(Date.UTC(2026,9,20,0,0,second)).toISOString(),message:{content,stop_reason}})+'\n';
  await writeFile(path.join(dir,'multi.jsonl'),row('user','PRIVATE',1)+row('assistant',[{type:'tool_use',name:'Read',id:'a',input:{file_path:path.join(checkout,'a.ts')}},{type:'tool_use',name:'Read',id:'b',input:{file_path:path.join(checkout,'b.ts')}}],2,'tool_use')+row('assistant',[{type:'text',text:'PRIVATE'}],3,'end_turn'));
  store.db.exec(`CREATE TRIGGER reject_second BEFORE INSERT ON events WHEN json_extract(NEW.data,'$.toolId')='b' BEGIN SELECT RAISE(ABORT,'constraint'); END`);
  await collector.discover();
  for(let i=1;i<RECORD_FAILURE_LIMIT;i++){await collector.poll();assert.equal(collector.snapshot().observer.status,'error');}
  await collector.poll();const snapshot=collector.snapshot();assert.equal(snapshot.observer.parseErrors,1);assert.equal(snapshot.observer.status,'watching');
  assert.equal(snapshot.sessions.find(s=>s.id==='claude:multi')?.phase,'returned');
  assert.deepEqual(store.after(0).filter(e=>e.sessionId==='claude:multi').map(e=>[e.kind,e.toolId]),[['turn.started',undefined],['tool.started','a'],['turn.returned',undefined]]);
});

test('a failed reset save leaves memory and durable state unchanged and the next poll retries replacement',async t=>{
  t.mock.method(console,'error',()=>{});const {collector,store,file,row,meta}=await stabilityFixture(t);
  const previous=collector.sessions.get('s')!;
  const failing=t.mock.method(store,'save',()=>{throw new Error('write failed');});
  // Shorter contents and a different head both indicate replacement.
  await writeFile(file,meta+row('task_complete',2));
  await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.deepEqual(collector.sessions.get('s'),previous);
  assert.deepEqual(store.sessions()[0],JSON.parse(JSON.stringify(previous)));assert.equal(store.seq,1);
  failing.mock.restore();await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');
  assert.equal(collector.sessions.get('s')?.phase,'returned');assert.equal(store.sessions()[0].phase,'returned');assert.equal(store.seq,2);
});

test('a truncated transcript rebuilds projection from duplicate events without adding observations',async t=>{
  const {collector,store,file,row,meta}=await stabilityFixture(t);
  await appendFile(file,row('task_complete',2));await collector.poll();assert.equal(collector.snapshot().sessions[0].phase,'returned');const seq=store.seq;
  await writeFile(file,meta);await collector.poll();assert.equal(collector.snapshot().sessions[0].phase,'unknown');
  await appendFile(file,row('task_started',1));await collector.poll();assert.equal(collector.snapshot().sessions[0].phase,'active');
  await appendFile(file,row('task_complete',2));await collector.poll();
  assert.equal(collector.snapshot().sessions[0].phase,'returned');assert.equal(store.sessions()[0].phase,'returned');assert.equal(store.seq,seq);assert.equal(store.after(0).length,2);
});

test('projection reconstruction survives restarts before and during duplicate catch-up',async t=>{
  const {collector:original,root,home,file,row,meta,config}=await stabilityFixture(t);await original.stop();
  await appendFile(file,row('task_complete',2));const db=path.join(root,'reconstruction.sqlite');let store=new Store(db),collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  const restart=async()=>{await collector.stop();store.close();store=new Store(db);collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));};
  try{
    await collector.poll();const seq=store.seq;await writeFile(file,meta);await collector.poll();assert.equal(collector.sessions.get('s')?.phase,'unknown');
    await restart();await appendFile(file,row('task_started',1));await collector.poll();assert.equal(collector.sessions.get('s')?.phase,'active');
    await restart();await appendFile(file,row('task_complete',2));await collector.poll();assert.equal(collector.sessions.get('s')?.phase,'returned');assert.equal(store.seq,seq);
    await restart();await collector.poll();assert.equal(collector.sessions.get('s')?.phase,'returned');assert.equal(store.seq,seq);
  }finally{await collector.stop();store.close();}
});

test('same-time records keep the recovery marker until their original byte checkpoint is restored',async t=>{
  const {collector:original,root,home,file,row,meta,config}=await stabilityFixture(t);await original.stop();
  const tool=(type:string,id:string)=>'  '+JSON.stringify({type:'event_msg',timestamp:'2026-10-20T00:00:02Z',payload:{type,item:{type:'CommandExecution',id,command:'yarn test',exit_code:type==='item_completed'?0:undefined}}})+'\r\n';
  const prefix=row('task_started',1)+tool('item_started','a'),suffix=tool('item_started','b')+tool('item_completed','a');await writeFile(file,meta+prefix+suffix);
  const db=path.join(root,'same-time.sqlite');let store=new Store(db),collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  try{
    await collector.poll();const seq=store.seq;assert.deepEqual(collector.sessions.get('s')?.activeTools,{b:'executing'});
    await writeFile(file,meta);await collector.poll();await appendFile(file,prefix);await collector.poll();assert.ok(store.sessions()[0].projectionRecovery);
    await collector.stop();store.close();store=new Store(db);collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));await collector.poll();
    assert.deepEqual(collector.sessions.get('s')?.activeTools,{a:'executing'});await appendFile(file,suffix);await collector.poll();
    assert.deepEqual(collector.sessions.get('s')?.activeTools,{b:'executing'});assert.equal(store.sessions()[0].projectionRecovery,undefined);assert.equal(store.seq,seq);
  }finally{await collector.stop();store.close();}
});

test('a metadata-only source reset never persists the transient replay clock',async t=>{
  const {root,home,file,meta,config}=await stabilityFixture(t);await writeFile(file,meta);const store=new Store(':memory:');
  const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
  try{
    await collector.poll();const originalTime=collector.sessions.get('s')!.lastEventAt;
    await writeFile(file,'');await collector.poll();await appendFile(file,meta);await collector.poll();
    assert.equal(collector.sessions.get('s')?.phase,'unknown');assert.equal(collector.sessions.get('s')?.lastEventAt,originalTime);assert.equal(store.sessions()[0].lastEventAt,originalTime);assert.equal(store.seq,0);
  }finally{await collector.stop();store.close();}
});

test('projection replay retries storage failure and restores all concurrent tools before a result',async t=>{
  t.mock.method(console,'error',()=>{});const {collector,store,file,meta,row}=await stabilityFixture(t);
  const tool=(type:string,id:string,time:number)=>JSON.stringify({type:'event_msg',timestamp:`2026-10-20T00:00:0${time}Z`,payload:{type,item:{type:'CommandExecution',id,command:id==='a'?'yarn test':'Get-Content README.md',exit_code:type==='item_completed'?0:undefined}}})+'\n';
  const original=row('task_started',1)+tool('item_started','a',2)+tool('item_started','b',3)+tool('item_completed','b',4);
  await writeFile(file,meta+original);await collector.poll();assert.deepEqual(collector.sessions.get('s')?.activeTools,{a:'executing'});const seq=store.seq;
  await writeFile(file,meta);await collector.poll();await appendFile(file,original);
  const append=store.append.bind(store);let fails=1;
  const mocked=t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{if(args[0].toolId==='b'&&fails-->0)throw Object.assign(new Error('temporary storage error'),{errcode:5});return append(...args);});
  await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.deepEqual(collector.sessions.get('s')?.activeTools,{a:'executing'});
  await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.deepEqual(collector.sessions.get('s')?.activeTools,{a:'executing'});assert.equal(collector.sessions.get('s')?.activity,'executing');assert.equal(store.seq,seq);
  mocked.mock.restore();
});

test('an older resumed segment cannot erase or regress the other source during projection retry',async t=>{
  t.mock.method(console,'error',()=>{});const {collector,store,file,meta,row,config}=await stabilityFixture(t);
  await appendFile(file,row('task_complete',2));await collector.poll();
  const resumed=path.join(path.dirname(file),'rollout-resumed.jsonl');await writeFile(resumed,meta+row('task_started',10));config.observer.discoveryMs=-1;await collector.poll();
  assert.equal(collector.sessions.get('s')?.phase,'active');assert.equal(collector.sessions.get('s')?.lastEventAt,'2026-10-20T00:00:10.000Z');
  await writeFile(file,meta);await collector.poll();assert.equal(collector.sessions.get('s')?.phase,'active');
  await appendFile(file,row('task_started',1)+row('task_complete',2));await appendFile(resumed,row('task_complete',11));
  const append=store.append.bind(store);let failures=1;
  t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{if(args[0].occurredAt==='2026-10-20T00:00:01.000Z'&&failures-->0)throw Object.assign(new Error('temporary lock'),{errcode:5});return append(...args);});
  await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.equal(collector.sessions.get('s')?.lastEventAt,'2026-10-20T00:00:11.000Z');
  const seq=store.seq;await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.sessions.get('s')?.phase,'returned');assert.equal(collector.sessions.get('s')?.lastEventAt,'2026-10-20T00:00:11.000Z');assert.equal(store.seq,seq);
});

test('Claude multi-event projection replay skips its saved prefix when a later event retries',async t=>{
  t.mock.method(console,'error',()=>{});const {root,checkout,collector,store,config}=await stabilityFixture(t);
  const dir=path.join(root,'claude','projects','fixture');await mkdir(dir,{recursive:true});const file=path.join(dir,'replay.jsonl');
  const row=(type:string,content:unknown,time:number)=>JSON.stringify({cwd:checkout,sessionId:'replay',type,timestamp:`2026-10-20T00:00:0${time}Z`,message:{content,stop_reason:type==='assistant'?'tool_use':undefined}})+'\n';
  const user=row('user','PRIVATE_PROMPT',1),assistant=row('assistant',[{type:'text',text:'公開進行説明'},{type:'tool_use',name:'Read',id:'a',input:{file_path:path.join(checkout,'a.ts')}},{type:'tool_use',name:'Edit',id:'b',input:{file_path:path.join(checkout,'b.ts'),new_string:'PRIVATE_SOURCE'}}],2);
  await writeFile(file,user+assistant);config.observer.discoveryMs=-1;await collector.poll();const seq=store.seq;
  assert.deepEqual(collector.sessions.get('claude:replay')?.activeTools,{a:'reading',b:'editing'});
  await writeFile(file,user);await collector.poll();await appendFile(file,assistant);
  const append=store.append.bind(store);let failures=1;
  const mocked=t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{if(args[0].toolId==='b'&&failures-->0)throw Object.assign(new Error('temporary lock'),{errcode:5});return append(...args);});
  await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.deepEqual(collector.sessions.get('claude:replay')?.activeTools,{a:'reading'});
  await collector.poll();assert.deepEqual(collector.sessions.get('claude:replay')?.activeTools,{a:'reading',b:'editing'});assert.equal(store.seq,seq);assert.equal(collector.sessions.get('claude:replay')?.projectionRecovery,undefined);
  assert.equal(mocked.mock.calls.filter(c=>c.arguments[0].toolId==='a').length,1);assert.equal(mocked.mock.calls.filter(c=>c.arguments[0].toolId==='b').length,2);
  assert.ok(!JSON.stringify(collector.snapshot()).includes('PRIVATE_'));
});

test('a multi-event Claude record yields committed progress and I/O while stop waits for its whole record',async t=>{
  const {root,checkout,collector:previous,store,config,home}=await stabilityFixture(t);await previous.stop();
  const dir=path.join(root,'claude','projects','fixture');await mkdir(dir,{recursive:true});
  const common={cwd:checkout,sessionId:'batch',timestamp:'2026-10-20T00:00:02Z'};
  await writeFile(path.join(dir,'batch.jsonl'),JSON.stringify({...common,type:'user',message:{content:'Synthetic request'}})+'\n'+JSON.stringify({...common,type:'assistant',message:{stop_reason:'tool_use',content:Array.from({length:80},(_,i)=>({type:'tool_use',name:'Read',id:`tool-${i}`,input:{file_path:'README.md'}}))}})+'\n');
  const append=store.append.bind(store);let writes=0,ioAt=0,inTransaction=true,stopped=false,stopping:Promise<void>|undefined;
  t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{const seq=append(...args);if(args[0].sessionId==='claude:batch'&&args[0].kind==='tool.started'){writes++;if(writes===1)setImmediate(()=>{ioAt=writes;inTransaction=store.db.isTransaction;});const until=performance.now()+16;while(performance.now()<until){/* Bounded per-write cost after its transaction has committed. */}}return seq;});
  const frames:{tools:number;clock?:string;force?:boolean}[]=[];let collector:Collector;
  collector=new Collector(config,store,force=>{const snapshot=collector.snapshot(),tools=Object.keys(snapshot.sessions.find(s=>s.id==='claude:batch')?.activeTools||{}).length;frames.push({tools,clock:snapshot.observer.lastPollAt,force});if(tools>0&&tools<80&&!stopping)stopping=collector.stop().then(()=>{stopped=true;});},home,path.join(root,'claude'));
  try{await collector.poll();await new Promise<void>(resolve=>setImmediate(resolve));
    assert.ok(ioAt>0&&ioAt<80,`Queued I/O ran only after ${ioAt} of 80 writes`);assert.equal(inTransaction,false);
    const partial=frames.filter(f=>f.tools>0&&f.tools<80);assert.ok(partial.length>0);assert.ok(partial.every(f=>f.clock===undefined));
    assert.equal(frames.at(-1)?.tools,80);assert.ok(frames.at(-1)?.clock);assert.equal(frames.at(-1)?.force,true);
    await stopping;assert.equal(stopped,true);assert.equal(writes,80);assert.equal(store.seq,82);assert.equal(collector.snapshot().observer.parseErrors,0);
  }finally{await collector.stop();}
});

test('storage failure after yielding inside a Claude record retries its committed prefix without duplicate events',async t=>{
  t.mock.method(console,'error',()=>{});const {root,checkout,collector,store,config}=await stabilityFixture(t);const dir=path.join(root,'claude','projects','fixture');await mkdir(dir,{recursive:true});
  const common={cwd:checkout,sessionId:'yield-retry',timestamp:'2026-10-20T00:00:02Z'};
  await writeFile(path.join(dir,'retry.jsonl'),JSON.stringify({...common,type:'user',message:{content:'Synthetic request'}})+'\n'+JSON.stringify({...common,type:'assistant',message:{stop_reason:'tool_use',content:Array.from({length:20},(_,i)=>({type:'tool_use',name:'Read',id:`tool-${i}`,input:{file_path:'README.md'}}))}})+'\n');config.observer.discoveryMs=-1;
  const append=store.append.bind(store);let fail=true,yielded=false,yieldedBeforeFailure=false;
  t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{if(args[0].sessionId==='claude:yield-retry'&&args[0].kind==='tool.started'){
    if(args[0].toolId==='tool-0'&&!yielded)setImmediate(()=>{yielded=true;});if(args[0].toolId==='tool-10'&&fail){fail=false;yieldedBeforeFailure=yielded;throw Object.assign(new Error('temporary lock'),{errcode:5});}
    const seq=append(...args),until=performance.now()+2;while(performance.now()<until){/* Committed per-event fixture cost. */}return seq;}return append(...args);});
  await collector.poll();assert.equal(yieldedBeforeFailure,true);assert.equal(collector.snapshot().observer.status,'error');assert.equal(collector.snapshot().observer.parseErrors,0);assert.equal(Object.keys(collector.sessions.get('claude:yield-retry')!.activeTools).length,10);const failedSeq=store.seq;
  await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(Object.keys(collector.sessions.get('claude:yield-retry')!.activeTools).length,20);
  // INSERT OR IGNORE can consume AUTOINCREMENT numbers without adding rows.
  // Assert unique evidence, rather than treating sequence gaps as duplicates.
  const rows=store.after(0),tools=rows.filter(e=>e.sessionId==='claude:yield-retry'&&e.kind==='tool.started');assert.equal(rows.length,22);assert.equal(tools.length,20);assert.equal(new Set(tools.map(e=>e.key)).size,20);assert.ok(store.seq>failedSeq);
});

test('a failed replay completion keeps its durable marker and retries without reducing saved events again',async t=>{
  t.mock.method(console,'error',()=>{});const {collector,store,file,row,meta}=await stabilityFixture(t);
  await appendFile(file,row('task_complete',2));await collector.poll();const seq=store.seq;
  await writeFile(file,meta);await collector.poll();await appendFile(file,row('task_started',1)+row('task_complete',2));
  const save=store.save.bind(store);let failures=1;
  t.mock.method(store,'save',(...args:Parameters<Store['save']>)=>{if(args[0].phase==='returned'&&!args[0].projectionRecovery&&failures-->0)throw Object.assign(new Error('temporary lock'),{errcode:5});return save(...args);});
  const appended=t.mock.method(store,'append');await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.ok(store.sessions()[0].projectionRecovery);
  await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(store.sessions()[0].projectionRecovery,undefined);assert.equal(store.sessions()[0].phase,'returned');assert.equal(store.seq,seq);
  assert.equal(appended.mock.calls.filter(c=>c.arguments[0].kind==='turn.returned').length,1);
});
test('same observer connects Nest then Loop, receives new activity and restarts without duplicates or phantom projects',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-integration-'));const home=path.join(root,'codex');const dir=path.join(home,'sessions','2026','10','20');let store:Store|undefined;
  try{await mkdir(dir,{recursive:true});const config:OfficeConfig={workspaceRoot:root,projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    for(const [i,id]of ['nest','loop'].entries()){const checkout=path.join(root,id);await mkdir(path.join(checkout,'.git'),{recursive:true});config.projects.push({id,name:id,root:checkout,floor:i+1,color:'#000',enabled:true});const rows=[{type:'session_meta',payload:{id,cwd:checkout,cli_version:'fixture',timestamp:'2026-10-20T00:00:00.000Z'}},{type:'event_msg',timestamp:'2026-10-20T00:00:01.000Z',payload:{type:'task_started',turn_id:'turn-'+id}},{type:'event_msg',timestamp:'2026-10-20T00:00:02.000Z',payload:{type:'item_completed',item:{type:'CommandExecution',id:'tool-'+id,command:'rg harmless',exit_code:0}}}];await writeFile(path.join(dir,`rollout-${id}.jsonl`),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');}
    store=new Store(path.join(root,'state.sqlite'));const first=new Collector(config,store,()=>{},home,path.join(root,'claude'));await first.poll();let snapshot=first.snapshot();assert.deepEqual(snapshot.projects.map(p=>p.sessionCount),[1,1]);assert.equal(snapshot.observer.parseErrors,0);assert.ok(snapshot.events.every(e=>e.evidence.historical));const initialSeq=snapshot.lastSeq;
    await appendFile(path.join(dir,'rollout-nest.jsonl'),JSON.stringify({type:'event_msg',timestamp:'2026-10-20T00:00:03.000Z',payload:{type:'task_complete'}})+'\n');await first.poll();snapshot=first.snapshot();assert.equal(snapshot.sessions.find(s=>s.id==='nest')?.phase,'returned');assert.equal(snapshot.events.at(-1)?.evidence.historical,false);assert.equal(snapshot.lastSeq,initialSeq+1);
    store.close();store=new Store(path.join(root,'state.sqlite'));const second=new Collector(config,store,()=>{},home,path.join(root,'claude'));await second.poll();assert.equal(second.snapshot().lastSeq,initialSeq+1);assert.equal(second.snapshot().sessions.find(s=>s.id==='nest')?.phase,'returned');assert.ok(second.snapshot().events.some(e=>e.projectId==='loop'));assert.ok(second.snapshot().events.some(e=>e.projectId==='nest'));
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('a failed event write is retried on the next poll without loss, duplicates, parse errors or a lingering error',async t=>{
  const logged=t.mock.method(console,'error',()=>{}),retries=()=>logged.mock.calls.filter(c=>c.arguments[0]==='[office] record retry');
  const root=await mkdtemp(path.join(tmpdir(),'office-retry-')),home=path.join(root,'codex'),dir=path.join(home,'sessions');let store:Store|undefined;
  try{
    const checkout=path.join(root,'nest');await mkdir(dir,{recursive:true});await mkdir(path.join(checkout,'.git'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'nest',name:'Nest',root:checkout,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    const file=path.join(dir,'rollout-nest.jsonl');
    const meta=JSON.stringify({type:'session_meta',payload:{id:'nest',cwd:checkout,cli_version:'fixture',timestamp:'2026-10-20T00:00:00.000Z'}})+'\n';
    await writeFile(file,meta+[{type:'event_msg',timestamp:'2026-10-20T00:00:01.000Z',payload:{type:'task_started',turn_id:'t'}},{type:'event_msg',timestamp:'2026-10-20T00:00:02.000Z',payload:{type:'item_completed',item:{type:'CommandExecution',id:'c',command:'rg harmless',exit_code:0}}}].map(r=>JSON.stringify(r)).join('\n')+'\n');
    store=new Store(path.join(root,'state.sqlite'));
    const append=store.append.bind(store);let failures=2;
    store.append=(event,session)=>{if(failures-->0)throw new Error('database is locked');return append(event,session);};
    const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'));
    await collector.poll();let snapshot=collector.snapshot();
    assert.equal(snapshot.observer.status,'error');assert.equal(snapshot.observer.error,'일부 기록을 저장하지 못했습니다. 다음 확인에서 다시 시도합니다.');
    assert.equal(snapshot.observer.parseErrors,0);assert.equal(snapshot.lastSeq,0);assert.equal(store.after(0).length,0);assert.equal(collector.tailers.size,1);
    // A line stuck across polls logs its cause once, not on every poll.
    await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.equal(retries().length,1);
    assert.match(String(retries()[0].arguments[1]),/^[a-f0-9]{12}$/);assert.equal(retries()[0].arguments[2],Buffer.byteLength(meta));assert.equal((retries()[0].arguments[3] as {name:string}).name,'Error');assert(!JSON.stringify(retries()[0].arguments).includes(file));
    await collector.poll();snapshot=collector.snapshot();
    assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.observer.error,undefined);assert.equal(snapshot.observer.parseErrors,0);
    assert.deepEqual(store.after(0).map(e=>[e.kind,e.evidence.historical]),[['turn.started',true],['tool.completed',true]]);
    assert.equal(snapshot.sessions[0].phase,'active');const seq=snapshot.lastSeq;
    await collector.poll();assert.equal(collector.snapshot().lastSeq,seq);
    // A failure part-way through new records keeps the stored prefix and retries only what is missing.
    await appendFile(file,[{type:'event_msg',timestamp:'2026-10-20T00:00:03.000Z',payload:{type:'turn_aborted'}},{type:'event_msg',timestamp:'2026-10-20T00:00:04.000Z',payload:{type:'task_started',turn_id:'u'}}].map(r=>JSON.stringify(r)).join('\n')+'\n');
    let calls=0;store.append=(event,session)=>{if(++calls===2)throw new Error('disk I/O error');return append(event,session);};
    await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.equal(collector.snapshot().lastSeq,seq+1);assert.equal(collector.snapshot().sessions[0].phase,'interrupted');
    await collector.poll();snapshot=collector.snapshot();
    assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.lastSeq,seq+2);assert.equal(snapshot.sessions[0].phase,'active');
    assert.deepEqual(store.after(seq).map(e=>[e.kind,e.evidence.historical]),[['turn.interrupted',false],['turn.started',false]]);
    assert.equal(snapshot.observer.parseErrors,0);assert.equal(retries().length,2);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('a record with several events retries only the unsaved ones and does not reduce stored ones twice',async t=>{
  t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(path.join(tmpdir(),'office-retry-claude-')),claude=path.join(root,'claude'),checkout=path.join(root,'office');let store:Store|undefined;
  try{
    const project=path.join(claude,'projects','encoded');await mkdir(project,{recursive:true});await mkdir(checkout,{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:2,maxInitialBytes:200000}};
    const row=(type:string,content:unknown,time:string,stop_reason?:string)=>({cwd:checkout,sessionId:'s',version:'fixture',type,timestamp:`2026-10-20T00:00:${time}Z`,message:{content,stop_reason}});
    await writeFile(path.join(project,'s.jsonl'),[row('user','PRIVATE','00'),row('assistant',[{type:'tool_use',name:'Read',id:'a',input:{file_path:path.join(checkout,'a.ts')}},{type:'tool_use',name:'Edit',id:'b',input:{file_path:path.join(checkout,'b.ts')}}],'01','tool_use')].map(r=>JSON.stringify(r)).join('\n')+'\n');
    store=new Store(path.join(root,'state.sqlite'));const append=store.append.bind(store);let calls=0;
    store.append=(event,session)=>{if(++calls===3)throw new Error('database is locked');return append(event,session);};
    const collector=new Collector(config,store,()=>{},path.join(root,'absent'),claude);
    await collector.poll();assert.equal(collector.snapshot().observer.status,'error');assert.equal(store.after(0).length,2);assert.deepEqual(Object.keys(collector.snapshot().sessions[0].activeTools),['a']);
    await collector.poll();const snapshot=collector.snapshot();
    assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.observer.parseErrors,0);
    const rows=store.after(0);assert.deepEqual(rows.map(e=>e.kind),['turn.started','tool.started','tool.started']);assert.equal(new Set(rows.map(e=>e.key)).size,3);
    assert.deepEqual(Object.keys(snapshot.sessions[0].activeTools),['a','b']);assert.equal(snapshot.sessions[0].activity,'editing');
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('a Codex record the normalizer rejects is a parse error and never blocks the records after it, even after restart',async t=>{
  const logged=t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(path.join(tmpdir(),'office-normalize-fault-')),home=path.join(root,'codex'),dir=path.join(home,'sessions');let store:Store|undefined,collector:Collector|undefined;
  t.diagnostic(JSON.stringify({root,syntheticNormalizerFault:true,preserved:true}));
  try{
    const checkout=path.join(root,'nest');await mkdir(dir,{recursive:true});await mkdir(path.join(checkout,'.git'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'nest',name:'Nest',root:checkout,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    // The old fixture depended on the repaired non-string timestamp bug. Inject
    // a projection failure at this test-owned literal operand instead, without
    // sacrificing the collector's normalize-error/continuation/restart checks.
    const poison=path.join(checkout,'synthetic-normalization-fault.ts'),relative=path.relative;
    const fault=t.mock.method(path,'relative',(from:string,to:string)=>{if(to===poison)throw new TypeError('synthetic normalization detail fault');return relative(from,to);});
    const rejectedStart={type:'event_msg',timestamp:'2026-10-20T00:00:02.000Z',payload:{type:'item_started',item:{type:'CommandExecution',id:'x',command:"Get-Content '"+poison+"'"}}};
    const rejectedResult={type:'event_msg',timestamp:'2026-10-20T00:00:04.000Z',payload:{type:'item_completed',item:{type:'CommandExecution',id:'y',command:"Get-Content '"+poison+"'",exit_code:0}}};
    const probe:Session={id:'nest',projectId:'nest',checkout,version:'fixture',phase:'active',activity:'neutral',summary:'',lastEventAt:'2026-10-20T00:00:00.000Z',lastObservedAt:'2026-10-20T00:00:00.000Z',activeTools:{}};
    for(const record of [rejectedStart,rejectedResult])assert.throws(()=>normalize(record,{session:probe,key:'k',file:'f',offset:0,historical:false}),TypeError);
    const file=path.join(dir,'rollout-nest.jsonl'),lines=(rows:unknown[])=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n';
    await writeFile(file,lines([{type:'session_meta',payload:{id:'nest',cwd:checkout,timestamp:'2026-10-20T00:00:00.000Z'}},{type:'event_msg',timestamp:'2026-10-20T00:00:01.000Z',payload:{type:'task_started'}},rejectedStart,{type:'event_msg',timestamp:'2026-10-20T00:00:03.000Z',payload:{type:'task_complete'}}]));
    store=new Store(path.join(root,'state.sqlite'));
    const boot=()=>{collector=new Collector(config,store!,()=>{},home,path.join(root,'claude'),path.join(root,'inbox'));collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});};boot();
    await collector!.poll();let snapshot=collector!.snapshot();
    assert.equal(snapshot.observer.parseErrors,1);assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.observer.error,undefined);
    assert.equal(snapshot.sessions[0].phase,'returned');assert.deepEqual(store.after(0).map(e=>e.kind),['turn.started','turn.returned']);
    await appendFile(file,lines([rejectedResult,{type:'event_msg',timestamp:'2026-10-20T00:00:05.000Z',payload:{type:'task_started'}}]));
    await collector!.poll();snapshot=collector!.snapshot();
    assert.equal(snapshot.observer.parseErrors,2);assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.sessions[0].phase,'active');const seq=snapshot.lastSeq;
    await collector!.stop();boot();await collector!.poll();snapshot=collector!.snapshot();
    assert.equal(snapshot.observer.parseErrors,2);assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.lastSeq,seq);assert.equal(snapshot.sessions[0].phase,'active');
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] record retry').length,0);
    assert.equal(fault.mock.calls.filter(c=>c.arguments[1]===poison).length,6,'two direct probes, two first deliveries and two restart skips');
    await writeFile(path.join(root,'passed.json'),JSON.stringify({syntheticNormalizerFault:true,parseErrors:2,normalizerFaults:6,recordRetries:0,seq,events:store.after(0)},null,2),{flag:'wx'});
  }catch(error){await writeFile(path.join(root,'failure.json'),JSON.stringify({error:String(error)},null,2),{flag:'wx'});throw error;}
  finally{const errors:string[]=[];await collector?.stop().catch(e=>errors.push(String(e)));try{store?.close();}catch(e){errors.push(String(e));}await writeFile(path.join(root,'cleanup.json'),JSON.stringify({errors,preserved:true,noServersOrWorkers:true},null,2),{flag:'wx'});assert.deepEqual(errors,[]);}
});

test('Claude records whose normalizing or reducing throws are skipped as parse errors rather than retried',async t=>{
  const logged=t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(path.join(tmpdir(),'office-poison-claude-')),claude=path.join(root,'claude'),checkout=path.join(root,'office');let store:Store|undefined;
  try{
    const project=path.join(claude,'projects','encoded');await mkdir(project,{recursive:true});await mkdir(checkout,{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:2,maxInitialBytes:200000}};
    const row=(type:string,content:unknown,time:string,stop_reason?:string)=>({cwd:checkout,sessionId:'s',version:'fixture',type,timestamp:`2026-10-20T00:00:${time}Z`,message:{content,stop_reason}});
    const file=path.join(project,'s.jsonl'),lines=(rows:unknown[])=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n';
    await writeFile(file,lines([row('user','PRIVATE','00')]));
    store=new Store(path.join(root,'state.sqlite'));const collector=new Collector(config,store,()=>{},path.join(root,'absent'),claude);
    await collector.poll();assert.equal(collector.snapshot().sessions[0].phase,'active');const id='claude:s',healthy=collector.sessions.get(id)!;
    // normalizeClaude: no natural record makes it throw, so a corrupt in-memory checkout makes its file-target path.relative call throw a TypeError.
    collector.sessions.set(id,{...healthy,checkout:undefined as unknown as string});
    await appendFile(file,lines([row('assistant',[{type:'tool_use',name:'Read',id:'a',input:{file_path:path.join(checkout,'a.ts')}}],'01','tool_use'),row('assistant',[{type:'text',text:'PRIVATE'}],'02','end_turn')]));
    await collector.poll();let snapshot=collector.snapshot();
    assert.equal(snapshot.observer.parseErrors,1);assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.sessions[0].phase,'returned');
    assert.deepEqual(store.after(0).map(e=>e.kind),['turn.started','turn.returned']);
    collector.sessions.set(id,{...collector.sessions.get(id)!,checkout:healthy.checkout});
    // reduce: the first state read throws once, so only that event is skipped and the next event of the same record still applies.
    let thrown=false;const session=collector.sessions.get(id)!;
    collector.sessions.set(id,new Proxy(session,{get(target,key,receiver){if(key==='lastEventAt'&&!thrown){thrown=true;throw new Error('unreadable state');}return Reflect.get(target,key,receiver);}}));
    await appendFile(file,lines([row('assistant',[{type:'tool_use',name:'TodoWrite',id:'c',input:{todos:[]}},{type:'tool_use',name:'TodoWrite',id:'d',input:{todos:[]}}],'03','tool_use')]));
    await collector.poll();snapshot=collector.snapshot();
    assert.ok(thrown);assert.equal(snapshot.observer.parseErrors,2);assert.equal(snapshot.observer.status,'watching');
    assert.deepEqual(store.after(0).map(e=>[e.kind,e.toolId]),[['turn.started',undefined],['turn.returned',undefined],['tool.started','d']]);
    assert.deepEqual(Object.keys(snapshot.sessions[0].activeTools),['d']);
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] record retry').length,0);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('long polls publish throttled committed progress without advancing the completion clock or losing records to a listener failure',async t=>{
  const logged=t.mock.method(console,'error',()=>{}),{root,home,file,meta,row,config}=await stabilityFixture(t);
  await writeFile(file,meta+Array.from({length:50},(_,i)=>row('task_started',i+1)).join(''));
  const store=new Store(':memory:');let collector:Collector,failed=false,stopDone=false,stopping:Promise<void>|undefined;
  const append=store.append.bind(store);
  t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{const seq=append(...args);const until=performance.now()+24;while(performance.now()<until){/* Bounded per-record work to exercise I/O slices. */}return seq;});
  const frames:{seq:number;completedAt?:string;status:string;at:number;force?:boolean}[]=[];
  collector=new Collector(config,store,force=>{const at=performance.now(),snap=collector.snapshot();assert.equal(stopDone,false);frames.push({seq:snap.lastSeq,completedAt:snap.observer.lastPollAt,status:snap.observer.status,at,force});if(snap.lastSeq>0&&snap.lastSeq<50&&!failed){failed=true;stopping=collector.stop().then(()=>{stopDone=true;});throw new Error('listener failure');}},home,path.join(root,'claude'));
  try{
    await collector.poll();const progress=frames.filter(f=>f.seq>0&&f.seq<50);assert.ok(progress.length>0,'No committed progress was published before the final record');
    assert.ok(progress.every(f=>f.completedAt===undefined));for(let i=1;i<progress.length;i++)assert.ok(progress[i].at-progress[i-1].at>=1000);
    assert.equal(frames.at(-1)?.seq,50);assert.ok(frames.at(-1)?.completedAt);assert.equal(frames.at(-1)?.status,'watching');assert.equal(frames.at(-1)?.force,true);assert.equal(store.seq,50);assert.equal(collector.snapshot().observer.parseErrors,0);
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] change listener failed').length,1);
    await stopping;assert.equal(stopDone,true);const count=frames.length;await collector.poll();assert.equal(frames.length,count,'stopped collectors cannot publish another poll');
  }finally{await collector.stop();store.close();}
});

test('a known source storage failure is included in partial frames from later sources',async t=>{
  t.mock.method(console,'error',()=>{});const {root,home,file,row,config,store}=await stabilityFixture(t);
  await appendFile(file,row('task_complete',2));const other=path.join(path.dirname(file),'rollout-other.jsonl');
  const otherMeta=JSON.stringify({type:'session_meta',payload:{id:'other',cwd:config.projects[0].root,timestamp:'2026-10-20T00:00:00Z'}})+'\n';
  await writeFile(other,otherMeta+Array.from({length:50},(_,i)=>row('task_started',i+1)).join(''));config.observer.discoveryMs=-1;
  // Discovery orders session groups by mtime. Exercise failure before progress
  // deterministically, independently of filesystem timestamp resolution.
  await utimes(file,new Date('2026-10-27T00:00:00Z'),new Date('2026-10-27T00:00:00Z'));
  await utimes(other,new Date('2026-10-26T00:00:00Z'),new Date('2026-10-26T00:00:00Z'));
  const append=store.append.bind(store);let locked=true;
  t.mock.method(store,'append',(...args:Parameters<Store['append']>)=>{if(args[0].sessionId==='s'&&args[0].kind==='turn.returned'&&locked)throw Object.assign(new Error('temporary lock'),{errcode:5});const seq=append(...args);if(args[0].sessionId==='other'){const until=performance.now()+24;while(performance.now()<until){/* Exercise a long second source. */}}return seq;});
  const frames:{seq:number;status:string;error?:string}[]=[];let collector:Collector;
  collector=new Collector(config,store,()=>{const snap=collector.snapshot();frames.push({seq:snap.lastSeq,status:snap.observer.status,error:snap.observer.error});},home,path.join(root,'claude'));
  try{
    await collector.poll();const partial=frames.filter(f=>f.seq>1&&f.seq<51);assert.ok(partial.length>0);assert.ok(partial.every(f=>f.status==='error'&&f.error?.includes('일부 기록을 저장')));
    assert.equal(collector.snapshot().observer.status,'error');locked=false;await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.sessions.get('s')?.phase,'returned');
  }finally{await collector.stop();}
});

test('a throwing change listener never rejects a poll, and stop waits for the in-flight poll before the store may close',async t=>{
  const logged=t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(path.join(tmpdir(),'office-lifecycle-')),home=path.join(root,'codex'),dir=path.join(home,'sessions');let store:Store|undefined;
  try{
    const checkout=path.join(root,'nest');await mkdir(dir,{recursive:true});await mkdir(path.join(checkout,'.git'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'nest',name:'Nest',root:checkout,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    await writeFile(path.join(dir,'rollout-nest.jsonl'),[{type:'session_meta',payload:{id:'nest',cwd:checkout,timestamp:'2026-10-20T00:00:00.000Z'}},{type:'event_msg',timestamp:'2026-10-20T00:00:01.000Z',payload:{type:'task_started'}}].map(r=>JSON.stringify(r)).join('\n')+'\n');
    store=new Store(path.join(root,'state.sqlite'));let changes=0;
    const collector=new Collector(config,store,()=>{changes++;throw new Error('broadcast failed');},home,path.join(root,'claude'));
    await assert.doesNotReject(collector.poll());assert.equal(changes,1);assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.snapshot().lastSeq,1);
    await assert.doesNotReject(collector.poll());assert.equal(changes,2);
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] change listener failed').length,2);
    // stop() must not resolve while a poll is still reading files and writing the store.
    await appendFile(path.join(dir,'rollout-nest.jsonl'),JSON.stringify({type:'event_msg',timestamp:'2026-10-20T00:00:02.000Z',payload:{type:'task_complete'}})+'\n');
    const polling=collector.poll();await collector.stop();
    assert.equal(changes,3);assert.equal(collector.snapshot().lastSeq,2);await polling;
    // After stop nothing polls again, so closing the store is safe.
    await collector.poll();assert.equal(changes,3);
    store.close();store=undefined;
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

test('U004 health preserves last success through failure and does not mutate stored state on inspection',async t=>{
 t.mock.method(console,'error',()=>{});
 const {collector,config,store}=await stabilityFixture(t);config.observer.discoveryMs=0;
 const success=collector.snapshot().observer.health!;assert.ok(success.local.lastSuccessfulCheckAt);assert.ok(success.local.lastPollCompletedAt);assert.equal(success.local.lastPollAttemptAt!==undefined,true);
 const rows=store.after(0),sessions=store.sessions(),seq=store.seq;const original=collector.discover.bind(collector);let fail=true;
 t.mock.method(collector,'discover',async()=>{if(fail)throw Error('PRIVATE_RAW_CANARY');await original();});
 (collector as unknown as {discovery:number}).discovery=0;
 try{await collector.poll();const failed=collector.snapshot().observer.health!;assert.equal(failed.local.state,'error');assert.deepEqual(failed.local.issues,['poll-failed']);assert.equal(failed.local.lastSuccessfulCheckAt,success.local.lastSuccessfulCheckAt);assert.equal(failed.local.lastPollCompletedAt,success.local.lastPollCompletedAt);assert.doesNotMatch(JSON.stringify(failed),/PRIVATE_RAW_CANARY/);
   assert.deepEqual(store.after(0),rows);assert.deepEqual(store.sessions(),sessions);assert.equal(store.seq,seq);
   fail=false;(collector as unknown as {discovery:number}).discovery=0;await collector.poll();assert.notEqual(collector.snapshot().observer.health!.local.state,'error');assert.deepEqual(collector.snapshot().observer.health!.local.issues,[]);
 }finally{await collector.stop();}
});

 test('completed poll error increments publish atomically, ignore overlapping polls and retain unknown after restart/reset',async t=>{
  const {collector,config,store,home,root}=await stabilityFixture(t);const internal=collector as any;let release:(()=>void)|undefined,entered:(()=>void)|undefined;let calls=0,mode='increase',abort=false;
  const tailer=[...internal.tailers.values()][0];assert(tailer);const wait=new Promise<void>(resolve=>{entered=resolve;});
  t.mock.method(tailer,'poll',async()=>{calls++;if(mode==='increase'){collector.observer.parseErrors+=2;collector.observer.unsupported+=3;entered!();await new Promise<void>(resolve=>{release=resolve;});}else if(mode==='reset'){collector.observer.parseErrors=0;collector.observer.unsupported=0;}else if(mode==='abort'){collector.observer.parseErrors++;}});
  t.mock.method(internal.hooks,'poll',async()=>{if(abort)throw Error('POLL_DELTA_CANARY');});
  const before=collector.snapshot().observer.health!,events=store.after(0),sessions=store.sessions();assert.equal(before.local.lastCompletedPollParseErrors,0);
  try{const running=collector.poll();await wait;const partial=collector.snapshot().observer.health!;assert.equal(partial.local.lastCompletedPollParseErrors,0);assert.equal(partial.local.lastPollCompletedAt,before.local.lastPollCompletedAt);await collector.poll();assert.equal(calls,1);release!();await running;
   const done=collector.snapshot().observer.health!;assert.equal(done.local.lastCompletedPollParseErrors,2);assert.equal(done.local.lastCompletedPollUnsupported,3);assert.equal(done.local.lastSuccessfulCheckAt,before.local.lastSuccessfulCheckAt);
   mode='abort';abort=true;await collector.poll();const failed=collector.snapshot().observer.health!;assert.equal(failed.local.lastCompletedPollParseErrors,2);assert.equal(failed.local.lastCompletedPollUnsupported,3);assert.equal(failed.local.lastPollCompletedAt,done.local.lastPollCompletedAt);assert.doesNotMatch(JSON.stringify(failed),/POLL_DELTA_CANARY/);
   mode='clean';abort=false;await collector.poll();const clean=collector.snapshot().observer.health!;assert.equal(clean.local.lastCompletedPollParseErrors,0);assert.equal(clean.local.parseErrors,3);assert.equal(clean.local.unsupported,3);
   mode='reset';await collector.poll();const reset=collector.snapshot().observer.health!;assert.equal(reset.local.lastCompletedPollParseErrors,null);assert.equal(reset.local.lastCompletedPollUnsupported,null);
   assert.deepEqual(store.after(0),events);assert.deepEqual(store.sessions(),sessions);await collector.stop();const restarted=new Collector(config,store,()=>{},home,path.join(root,'claude'));try{assert.equal(restarted.snapshot().observer.health!.local.lastCompletedPollParseErrors,undefined);assert.equal(restarted.snapshot().observer.health!.local.lastCompletedPollUnsupported,undefined);}finally{await restarted.stop();}
  }finally{release?.();await collector.stop();}
 });

 test('completed poll duration uses monotonic elapsed time despite wall-clock jumps and preserves previous measurements on partial or aborted polls',async t=>{
  const {collector,config,store,home,root}=await stabilityFixture(t);const internal=collector as any;let mono=100,wall=Date.now(),finish=125.25,calls=0,hold=true,abort=false,release:(()=>void)|undefined,entered:(()=>void)|undefined;
  const ready=new Promise<void>(resolve=>{entered=resolve;});config.observer.discoveryMs=Number.MAX_SAFE_INTEGER;internal.discovery=wall;
  t.mock.method(performance,'now',()=>mono);t.mock.method(Date,'now',()=>wall);const tailer=[...internal.tailers.values()][0];assert(tailer);
  t.mock.method(tailer,'poll',async()=>{calls++;if(hold){entered!();await new Promise<void>(resolve=>{release=resolve;});}mono=finish;});
  t.mock.method(internal.hooks,'poll',async()=>{if(abort)throw Error('DURATION_CANARY');});
  const before=collector.snapshot().observer.health!,events=store.after(0),sessions=store.sessions();
  try{const run=collector.poll();await ready;assert.equal(collector.snapshot().observer.health!.local.lastCompletedPollDurationMs,before.local.lastCompletedPollDurationMs);await collector.poll();assert.equal(calls,1);wall+=86400000;release!();await run;hold=false;
   const done=collector.snapshot().observer.health!;assert.equal(done.local.lastCompletedPollDurationMs,26);const completedAt=done.local.lastPollCompletedAt;
   mono=200;finish=210;wall-=2*86400000;await collector.poll();assert.equal(collector.snapshot().observer.health!.local.lastCompletedPollDurationMs,10);
   abort=true;mono=300;finish=900;const last=collector.snapshot().observer.health!.local;await collector.poll();const failed=collector.snapshot().observer.health!.local;assert.equal(failed.lastCompletedPollDurationMs,10);assert.equal(failed.lastPollCompletedAt,last.lastPollCompletedAt);assert.doesNotMatch(JSON.stringify(failed),/DURATION_CANARY/);abort=false;
   for(const [start,end,expected]of [[0,0,0],[100,100.1,1],[20,10,null],[-1,10,null],[NaN,30,null],[100,Infinity,null],[Number.MAX_SAFE_INTEGER+1,Number.MAX_SAFE_INTEGER+2,null]] as const){mono=start;finish=end;await collector.poll();assert.equal(collector.snapshot().observer.health!.local.lastCompletedPollDurationMs,expected);}
   assert.ok(completedAt);assert.deepEqual(store.after(0),events);assert.deepEqual(store.sessions(),sessions);await collector.stop();const fresh=new Collector(config,store,()=>{},home,path.join(root,'claude'));try{assert.equal(fresh.snapshot().observer.health!.local.lastCompletedPollDurationMs,undefined);}finally{await fresh.stop();}
  }finally{release?.();await collector.stop();}
 });

 test('bounded live receipt survives duplicate polls and disk-backed restart without mutating original evidence',async t=>{
  const {collector:previous,root,home,config,file,row}=await stabilityFixture(t);await previous.stop();let store:Store|undefined,current:Collector|undefined;
  try{const database=path.join(root,'live-receipt.sqlite');store=new Store(database);current=new Collector(config,store,()=>{},home,path.join(root,'claude'));await current.poll();assert.equal(current.snapshot().observer.health!.local.lastLiveEventObservedAt,undefined);await appendFile(file,row('task_complete',2));await current.poll();const report=current.snapshot().observer.health!,events=store.after(0),sessions=store.sessions();const live=events.filter(e=>e.evidence.historical===false);assert.equal(live.length,1);assert.equal(report.local.lastLiveEventObservedAt,live[0].observedAt);const seq=store.seq;await current.poll();assert.equal(current.snapshot().observer.health!.local.lastLiveEventObservedAt,live[0].observedAt);assert.deepEqual(store.after(0),events);assert.deepEqual(store.sessions(),sessions);await current.stop();store.close();store=new Store(database);current=new Collector(config,store,()=>{},home,path.join(root,'claude'));await current.poll();assert.equal(current.snapshot().observer.health!.local.lastLiveEventObservedAt,live[0].observedAt);assert.equal(store.seq,seq);assert.deepEqual(store.after(0),events);
  }finally{await current?.stop();store?.close();}
 });
test('최상위 세션은 최근 갱신된 서브에이전트가 한도를 채워도 선택 범위에서 밀려나지 않는다 (Codex·Claude)',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-subagent-quota-')),codex=path.join(root,'codex'),claude=path.join(root,'claude'),checkout=path.join(root,'project');let store:Store|undefined;
  try{
    await mkdir(checkout,{recursive:true});await mkdir(path.join(codex,'sessions'),{recursive:true});const project=path.join(claude,'projects','encoded');await mkdir(path.join(project,'parent','subagents'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:2,maxInitialBytes:200000}};
    const lines=(rows:unknown[])=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n',base=Date.now()-3600_000,touch=(file:string,n:number)=>utimes(file,new Date(base+n*1000),new Date(base+n*1000));
    const codexMeta=(id:string,parent?:string)=>({type:'session_meta',payload:{id,cwd:checkout,timestamp:'2026-10-20T00:00:00Z',...(parent?{source:{subagent:{thread_spawn:{parent_thread_id:parent}}}}:{})}});
    const claudeRow=(sessionId:string)=>({cwd:checkout,sessionId,version:'fixture',type:'user',timestamp:'2026-10-20T00:00:00Z',message:{content:'hi'}});
    // 부모는 가장 오래된 mtime, 자식 10개는 모두 더 최근.
    const codexParent=path.join(codex,'sessions','rollout-parent.jsonl');await writeFile(codexParent,lines([codexMeta('cparent')]));await touch(codexParent,0);
    const claudeParent=path.join(project,'parent.jsonl');await writeFile(claudeParent,lines([claudeRow('parent')]));await touch(claudeParent,0);
    for(let i=1;i<=10;i++){
      const cf=path.join(codex,'sessions',`rollout-child-${i}.jsonl`);await writeFile(cf,lines([codexMeta(`cchild-${i}`,'cparent')]));await touch(cf,i);
      const lf=path.join(project,'parent','subagents',`agent-${i}.jsonl`);await writeFile(lf,lines([claudeRow('parent')]));await touch(lf,i);
    }
    store=new Store(path.join(root,'state.sqlite'));const collector=new Collector(config,store,()=>{},codex,claude);await collector.poll();
    const ids=collector.snapshot().sessions.map(s=>s.id);
    assert.ok(ids.includes('cparent'),'Codex 부모가 선택 범위에 남아야 한다');
    assert.ok(ids.includes('claude:parent'),'Claude 부모가 선택 범위에 남아야 한다');
    // 자식은 별도 기본 한도(8)까지만 공급자별로 선택된다.
    assert.equal(ids.filter(id=>id.startsWith('cchild-')).length,8);
    assert.equal(ids.filter(id=>id.startsWith('claude:parent:agent-')).length,8);
    // 한도를 넘은 자식은 가장 오래된 쪽이 빠진다.
    assert.ok(!ids.includes('cchild-1')&&!ids.includes('cchild-2')&&ids.includes('cchild-10'));
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('서브에이전트 한도는 observer.maxSubagentSessionsPerProject로 조정되고 최상위 한도와 독립이다',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-subagent-limit-')),codex=path.join(root,'codex'),checkout=path.join(root,'project');let store:Store|undefined;
  try{
    await mkdir(checkout,{recursive:true});await mkdir(path.join(codex,'sessions'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:1,maxSubagentSessionsPerProject:2,maxInitialBytes:200000}};
    const base=Date.now()-3600_000,meta=(id:string,parent?:string)=>JSON.stringify({type:'session_meta',payload:{id,cwd:checkout,timestamp:'2026-10-20T00:00:00Z',...(parent?{parent_thread_id:parent}:{})}})+'\n';
    const put=async(id:string,n:number,parent?:string)=>{const f=path.join(codex,'sessions',`rollout-${id}.jsonl`);await writeFile(f,meta(id,parent));await utimes(f,new Date(base+n*1000),new Date(base+n*1000));};
    await put('old-top',0);await put('new-top',1);for(let i=1;i<=4;i++)await put(`kid-${i}`,10+i,'old-top');
    store=new Store(path.join(root,'state.sqlite'));const collector=new Collector(config,store,()=>{},codex,path.join(root,'absent'));await collector.poll();
    assert.deepEqual(collector.snapshot().sessions.map(s=>s.id).sort(),['kid-3','kid-4','new-top']);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
test('maxSubagentSessionsPerProject=0이면 서브에이전트는 0개이고 부모는 유지된다',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-subagent-zero-')),codex=path.join(root,'codex'),claude=path.join(root,'claude'),checkout=path.join(root,'project');let store:Store|undefined;
  try{
    await mkdir(checkout,{recursive:true});await mkdir(path.join(codex,'sessions'),{recursive:true});const project=path.join(claude,'projects','encoded');await mkdir(path.join(project,'parent','subagents'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,enabled:true,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:1,maxSubagentSessionsPerProject:0,maxInitialBytes:200000}};
    const base=Date.now()-3600_000,touch=(f:string,n:number)=>utimes(f,new Date(base+n*1000),new Date(base+n*1000)),lines=(r:unknown)=>JSON.stringify(r)+'\n';
    const claudeRow=(sessionId:string)=>({cwd:checkout,sessionId,version:'fixture',type:'user',timestamp:'2026-10-20T00:00:00Z',message:{content:'hi'}});
    const put=async(f:string,body:unknown,n:number)=>{await writeFile(f,lines(body));await touch(f,n);};
    await put(path.join(codex,'sessions','rollout-p.jsonl'),{type:'session_meta',payload:{id:'cp',cwd:checkout,timestamp:'2026-10-20T00:00:00Z'}},0);
    await put(path.join(codex,'sessions','rollout-k.jsonl'),{type:'session_meta',payload:{id:'ck',cwd:checkout,timestamp:'2026-10-20T00:00:00Z',parent_thread_id:'cp'}},5);
    await put(path.join(project,'parent.jsonl'),claudeRow('parent'),0);
    await put(path.join(project,'parent','subagents','agent-1.jsonl'),claudeRow('parent'),5);
    store=new Store(path.join(root,'state.sqlite'));const collector=new Collector(config,store,()=>{},codex,claude);await collector.poll();
    assert.deepEqual(collector.snapshot().sessions.map(s=>s.id).sort(),['claude:parent','cp']);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
