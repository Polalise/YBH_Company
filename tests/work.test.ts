import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp,mkdir,rm,writeFile,appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readWorkCatalog } from '../server/work.ts';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';
import { recentActivity,visibleSessions,actorBob } from '../src/office-state.ts';
import type { OfficeConfig } from '../shared/contracts.ts';

test('Work catalog merges mapped Work conversations without activity, content or unrelated chats',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-work-'));let db:DatabaseSync|undefined;let store:Store|undefined;
  try{
    await mkdir(join(root,'sqlite'));await mkdir(join(root,'project'));
    db=new DatabaseSync(join(root,'sqlite','codex-dev.db'));
    db.exec(`CREATE TABLE local_thread_catalog(thread_id TEXT,display_title TEXT,source_updated_at REAL,project_id TEXT,source_kind TEXT,conversation_origin TEXT,missing_candidate INTEGER,body TEXT)`);
    const insert=db.prepare('INSERT INTO local_thread_catalog VALUES(?,?,?,?,?,?,?,?)');
    const now=Date.now()/1000;
    for(const [id,project,kind,origin,missing,at] of [
      ['older','mapped','chatgpt','tpp',0,now-1],['work','mapped','chatgpt','tpp',0,now],
      ['other','elsewhere','chatgpt','tpp',0,now+1],['regular','mapped','chatgpt',null,0,now+2],
      ['missing','mapped','chatgpt','tpp',1,now+3],['cli','mapped','cli','tpp',0,now+4],
    ] as const)insert.run(id,`Title ${id}`,at,project,kind,origin,missing,'PRIVATE BODY');
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:join(root,'project'),floor:1,color:'#000',enabled:true,workProjectIds:['mapped']}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:1,maxInitialBytes:200000}};
    store=new Store(':memory:');const collector=new Collector(config,store,()=>{},root,join(root,'claude'));
    await collector.poll();let snapshot=collector.snapshot();
    assert.equal(snapshot.sessions.length,1);const s=snapshot.sessions[0];assert.equal(s.id,'work:work');assert.equal(s.title,'Title work');assert.equal(s.provider,'work');
    assert.equal(s.checkout,'');assert.equal(s.phase,'unknown');assert.equal(snapshot.projects[0].sessionCount,1);assert.equal(snapshot.events.length,0);
    assert.equal(recentActivity(s),false);assert.deepEqual(visibleSessions([s],null),[]);assert.equal(actorBob(s,false,250,false),0);
    assert.ok(!JSON.stringify(snapshot).includes('PRIVATE BODY'));assert.ok(!JSON.stringify(store.sessions()).includes('PRIVATE BODY'));
    db.prepare('UPDATE local_thread_catalog SET display_title=? WHERE thread_id=?').run('Renamed','work');await collector.poll();assert.equal(collector.snapshot().sessions[0].title,'Renamed');
    db.prepare('UPDATE local_thread_catalog SET missing_candidate=1 WHERE thread_id=?').run('work');await collector.poll();snapshot=collector.snapshot();assert.equal(snapshot.sessions[0].id,'work:older');
    config.projects[0].enabled=false;await collector.discover();assert.equal(collector.snapshot().sessions.length,0);
  }finally{store?.close();db?.close();await rm(root,{recursive:true,force:true});}
});

test('missing or unsupported desktop catalog does not create files or break local collection',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-work-missing-'));let db:DatabaseSync|undefined;
  const config:OfficeConfig={workspaceRoot:root,projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:200000}};
  try{
    assert.equal((await readWorkCatalog(config,root)).state.status,'unavailable');
    await mkdir(join(root,'sqlite'));db=new DatabaseSync(join(root,'sqlite','codex-dev.db'));db.exec('CREATE TABLE unsupported(id TEXT)');
    assert.equal((await readWorkCatalog(config,root)).state.status,'error');
    const store=new Store(':memory:');try{const collector=new Collector(config,store,()=>{},root,join(root,'claude'));await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');assert.equal(collector.snapshot().observer.work?.status,'error');}finally{store.close();}
  }finally{db?.close();await rm(root,{recursive:true,force:true});}
});

const at='2026-10-20T00:00:00.000Z';
const row=(type:string,payload:unknown,time:string)=>JSON.stringify({type,timestamp:`2026-10-20T00:00:${time}.000Z`,payload});
// One Codex rollout plus a desktop catalog with one mapped Work conversation.
async function codexAndWork(root:string){
  const home=join(root,'codex'),checkout=join(root,'project'),file=join(home,'sessions','rollout-nest.jsonl');
  await mkdir(join(checkout,'.git'),{recursive:true});await mkdir(join(home,'sessions'),{recursive:true});await mkdir(join(home,'sqlite'));
  const db=new DatabaseSync(join(home,'sqlite','codex-dev.db'));
  try{
    db.exec(`CREATE TABLE local_thread_catalog(thread_id TEXT,display_title TEXT,source_updated_at REAL,project_id TEXT,source_kind TEXT,conversation_origin TEXT,missing_candidate INTEGER,body TEXT)`);
    db.prepare('INSERT INTO local_thread_catalog VALUES(?,?,?,?,?,?,?,?)').run('thread','Work 대화 제목',Date.now()/1000,'mapped','chatgpt','tpp',0,'PRIVATE BODY');
  }finally{db.close();}
  await writeFile(file,[JSON.stringify({type:'session_meta',payload:{id:'nest',cwd:checkout,cli_version:'fixture',timestamp:at}}),row('event_msg',{type:'task_started',turn_id:'t'},'01')].join('\n')+'\n');
  const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,color:'#000',enabled:true,workProjectIds:['mapped']}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
  return {home,file,config,catalog:join(home,'sqlite','codex-dev.db')};
}

test('stored Work rows from older builds are purged once at start and every other session row is kept',async t=>{
  const logged=t.mock.method(console,'log',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-work-purge-'));let store:Store|undefined;
  try{
    const {home,config}=await codexAndWork(root),file=join(root,'state.sqlite');
    store=new Store(file);
    const base={projectId:'office',checkout:'',version:'fixture',phase:'unknown' as const,activity:'neutral' as const,summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}};
    // Only the exact, case-sensitive "work:" prefix is removed.
    for(const id of ['work:old-thread','work:other','nest','WORK:upper','xwork:inner','work','workspace:1','work_1'])store.save({...base,id});
    store.close();store=new Store(file);
    const collector=new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.deepEqual(store.sessions().map(s=>s.id).sort(),['WORK:upper','nest','work','work_1','workspace:1','xwork:inner']);
    assert.ok(collector.sessions.has('nest'));assert.ok(![...collector.sessions.keys()].some(id=>id.startsWith('work:')));
    assert.deepEqual(logged.mock.calls.map(c=>c.arguments[0]),['[office] removed 2 stored Work session row(s); Work sessions are kept in memory only']);
    // Later starts find nothing to remove and stay quiet.
    new Collector(config,store,()=>{},home,join(root,'claude'));assert.equal(logged.mock.calls.length,1);assert.equal(store.sessions().length,6);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});

test('Work sessions appear in the snapshot from memory only and leave memory with the catalog',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-work-memory-'));let store:Store|undefined;
  try{
    const {home,config,catalog}=await codexAndWork(root);
    store=new Store(':memory:');const collector=new Collector(config,store,()=>{},home,join(root,'claude'));
    await collector.poll();
    assert.deepEqual(collector.snapshot().sessions.map(s=>s.id).sort(),['nest','work:thread']);
    assert.equal(collector.snapshot().sessions.find(s=>s.provider==='work')?.title,'Work 대화 제목');
    assert.deepEqual(store.sessions().map(s=>s.id),['nest']);assert.ok(!JSON.stringify(store.sessions()).includes('Work 대화 제목'));
    const db=new DatabaseSync(catalog);try{db.prepare('UPDATE local_thread_catalog SET missing_candidate=1').run();}finally{db.close();}
    await collector.discover();
    assert.deepEqual(collector.snapshot().sessions.map(s=>s.id),['nest']);assert.ok(!collector.sessions.has('work:thread'));
    assert.deepEqual(store.sessions().map(s=>s.id),['nest']);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});

test('a failing Work step affects only observer.work: discovery completes, tailers run and the Codex error stays clear',async t=>{
  const logged=t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-work-failure-'));let store:Store|undefined;
  try{
    const {home,file,config}=await codexAndWork(root);
    store=new Store(':memory:');const collector=new Collector(config,store,()=>{},home,join(root,'claude'));
    let calls=0;collector.workCatalog=async()=>{calls++;throw new Error('catalog exploded');};
    await collector.poll();let snapshot=collector.snapshot();
    assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.observer.error,undefined);
    assert.equal(snapshot.observer.work?.status,'error');assert.match(snapshot.observer.work?.error||'',/Work 대화 목록/);
    // The tailer created by this discovery already read the rollout in the same poll.
    assert.deepEqual(store.after(0).map(e=>e.kind),['turn.started']);assert.equal(snapshot.sessions.find(s=>s.id==='nest')?.phase,'active');
    assert.ok(!snapshot.sessions.some(s=>s.provider==='work'));
    // Discovery time was recorded, so the next poll only tails new records.
    await appendFile(file,row('event_msg',{type:'task_complete'},'02')+'\n');await collector.poll();snapshot=collector.snapshot();
    assert.equal(calls,1);assert.equal(snapshot.sessions.find(s=>s.id==='nest')?.phase,'returned');assert.equal(snapshot.observer.status,'watching');
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] work merge failed').length,1);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
