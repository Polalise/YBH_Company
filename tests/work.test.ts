import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp,mkdir,rm,writeFile,appendFile,readFile,copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { readWorkCatalog,readCatalogRows } from '../server/work.ts';
import { Collector } from '../server/collector.ts';
import { Store,WORK_PURGE_VERSION } from '../server/store.ts';
import { recentActivity,visibleSessions,actorBob } from '../src/office-state.ts';
import type { Observation,OfficeConfig,Session } from '../shared/contracts.ts';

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

// A row as older builds stored it.
const stored=(id:string,extra:Partial<Session>={}):Session=>({id,projectId:'office',checkout:'',version:'fixture',phase:'unknown',activity:'neutral',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{},...extra});
// What an older build left behind: no maintenance version (it never set one), Work rows saved on every discovery.
function olderBuild(file:string){const store=new Store(file);store.db.exec('PRAGMA user_version=0');return store;}
const maintenance=(store:Store)=>Number((store.db.prepare('PRAGMA user_version').get() as {user_version:number}).user_version);
const cleanupLines=(logged:{mock:{calls:{arguments:unknown[]}[]}})=>logged.mock.calls.map(c=>String(c.arguments[0])).filter(line=>line.startsWith('[office] Work session cleanup'));

test('stored Work rows from older builds are purged once at start and every other session row is kept',async t=>{
  const logged=t.mock.method(console,'log',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-work-purge-'));let store:Store|undefined;
  try{
    const {home,config}=await codexAndWork(root),file=join(root,'state.sqlite');
    store=olderBuild(file);
    // Only the exact, case-sensitive "work:" prefix is removed.
    for(const id of ['work:old-thread','work:other','nest','WORK:upper','xwork:inner','work','workspace:1','work_1'])store.save(stored(id));
    store.close();store=new Store(file);
    const collector=new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.deepEqual(store.sessions().map(s=>s.id).sort(),['WORK:upper','nest','work','work_1','workspace:1','xwork:inner']);
    assert.ok(collector.sessions.has('nest'));assert.ok(![...collector.sessions.keys()].some(id=>id.startsWith('work:')));
    const lines=cleanupLines(logged);assert.equal(lines.length,2);
    assert.equal(lines[0],`[office] Work session cleanup started (database maintenance ${WORK_PURGE_VERSION})`);assert.match(lines[1],/^\[office\] Work session cleanup done: removed 2 row\(s\) in \d+ ms$/);
    assert.equal(maintenance(store),WORK_PURGE_VERSION);
    // Later starts skip the step entirely and stay quiet.
    new Collector(config,store,()=>{},home,join(root,'claude'));assert.equal(cleanupLines(logged).length,2);assert.equal(store.sessions().length,6);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});

test('the one-time cleanup leaves no Work title bytes in the database or its WAL, keeps other data and never reruns',async t=>{
  const logged=t.mock.method(console,'log',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-work-bytes-'));let store:Store|undefined;
  try{
    const {home,config}=await codexAndWork(root),file=join(root,'state.sqlite'),marker='WORK-TITLE-MARKER-1c9e';
    const count=async(target:string)=>{const bytes=await readFile(target).catch(()=>Buffer.alloc(0));let n=0;for(let i=bytes.indexOf(marker);i>=0;i=bytes.indexOf(marker,i+1))n++;return n;};
    const occurrences=async()=>await count(file)+await count(file+'-wal');
    // An older build re-saved the Work row on every discovery and was stopped without closing: the row sits in the database file
    // and every re-save is another copy in the WAL. The crash is reproduced by copying its files while it is still open.
    const source=join(root,'older.sqlite'),older=olderBuild(source);const nest=stored('nest',{provider:'codex'});
    const event:Observation={key:'k',sessionId:'nest',projectId:'office',occurredAt:at,observedAt:at,kind:'turn.started',activity:'neutral',summary:'요청 처리 시작',evidence:{source:'rollout',file:'f',lineOffset:0,historical:true}};
    try{
      older.append(event,nest);older.saveBoard({tasks:[],collaborations:[],revision:7});
      const save=(times:number)=>{for(let i=0;i<times;i++)older.save(stored('work:thread',{provider:'work',title:`${marker} 보고서`,lastObservedAt:new Date(Date.parse(at)+i*15000).toISOString()}));};
      save(5);older.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');save(20);
      await copyFile(source,file);await copyFile(source+'-wal',file+'-wal');
    }finally{older.close();}
    assert.ok(await count(file)>=1,'the database file holds the title');assert.ok(await count(file+'-wal')>1,'the WAL keeps stale copies');
    store=new Store(file);new Collector(config,store,()=>{},home,join(root,'claude'));
    // Checked while the database is open (WAL in use) and again after it is closed.
    assert.equal(await occurrences(),0);assert.equal(maintenance(store),WORK_PURGE_VERSION);
    assert.deepEqual(store.sessions(),[nest]);assert.deepEqual(store.after(0).map(({seq,...e})=>[seq,e]),[[1,event]]);assert.equal(store.board().revision,7);
    store.close();store=undefined;assert.equal(await occurrences(),0);
    store=new Store(file);new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.equal(cleanupLines(logged).length,2,'the cleanup ran exactly once');assert.equal(store.seq,1);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});

test('the one-time cleanup works on an in-memory database, is not needed by a new one and never lowers user_version',t=>{
  const logged=t.mock.method(console,'log',()=>{});const store=new Store(':memory:');
  try{
    assert.equal(maintenance(store),WORK_PURGE_VERSION);assert.equal(store.purgeWorkSessions(),undefined);assert.equal(cleanupLines(logged).length,0);
    store.db.exec('PRAGMA user_version=0');store.save(stored('work:thread'));store.save(stored('nest'));
    assert.equal(store.purgeWorkSessions(),1);assert.equal(maintenance(store),WORK_PURGE_VERSION);assert.deepEqual(store.sessions().map(s=>s.id),['nest']);
    assert.equal(store.purgeWorkSessions(),undefined);assert.equal(cleanupLines(logged).length,2);
    // A later maintenance level set by a newer step is left as it is.
    store.db.exec('PRAGMA user_version=5');store.save(stored('work:again'));assert.equal(store.purgeWorkSessions(),1);assert.equal(maintenance(store),5);
    assert.deepEqual(store.sessions().map(s=>s.id),['nest']);assert.equal(store.purgeWorkSessions(),undefined);
  }finally{store.close();}
});

test('locked legacy cleanup does not prevent startup, skips Work restoration and retries on next start',async t=>{
  t.mock.method(console,'log',()=>{});const logged=t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-maintenance-lock-'));let store:Store|undefined,locker:DatabaseSync|undefined;
  try{
    const {home,config}=await codexAndWork(root),file=join(root,'state.sqlite');
    store=olderBuild(file);store.save(stored('nest'));store.save(stored('work:legacy'));
    locker=new DatabaseSync(file);locker.exec('BEGIN IMMEDIATE');
    // Reopening the server store while another connection holds a write lock is also supported.
    store.close();store=undefined;store=new Store(file);
    const collector=new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.ok(collector.sessions.has('nest'));assert.ok(!collector.sessions.has('work:legacy'));
    assert.equal(maintenance(store),0);assert.ok(store.sessions().some(s=>s.id==='work:legacy'));
    assert.equal(logged.mock.calls.length,1);assert.match(String(logged.mock.calls[0].arguments[0]),/cleanup failed/);
    locker.exec('ROLLBACK');locker.close();locker=undefined;
    await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');
    new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.equal(maintenance(store),WORK_PURGE_VERSION);assert.ok(!store.sessions().some(s=>s.id.startsWith('work:')));
  }finally{locker?.close();store?.close();await rm(root,{recursive:true,force:true});}
});

test('failed VACUUM is nonfatal and leaves maintenance pending until a later successful startup',async t=>{
  t.mock.method(console,'log',()=>{});t.mock.method(console,'error',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-maintenance-full-'));let store:Store|undefined;
  try{
    const {home,config}=await codexAndWork(root);store=olderBuild(join(root,'state.sqlite'));
    store.save(stored('work:legacy'));store.save(stored('nest'));
    const exec=store.db.exec.bind(store.db);
    const failing=t.mock.method(store.db,'exec',(sql:string)=>{if(sql==='VACUUM')throw Object.assign(new Error('database or disk is full'),{errcode:13});return exec(sql);});
    const collector=new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.equal(maintenance(store),0);assert.deepEqual(store.sessions().map(s=>s.id),['nest']);
    await collector.poll();assert.equal(collector.snapshot().observer.status,'watching');
    failing.mock.restore();new Collector(config,store,()=>{},home,join(root,'claude'));
    assert.equal(maintenance(store),WORK_PURGE_VERSION);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});

test('a reader keeping old WAL frames alive leaves cleanup unmarked for the next start',async t=>{
  t.mock.method(console,'log',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-maintenance-reader-'));let store:Store|undefined,reader:DatabaseSync|undefined;
  try{
    const file=join(root,'state.sqlite');store=olderBuild(file);store.save(stored('work:legacy'));store.save(stored('nest'));
    reader=new DatabaseSync(file);reader.exec('BEGIN');reader.prepare('SELECT * FROM sessions').all();
    assert.equal(store.purgeWorkSessions(),1);assert.equal(maintenance(store),0);
    reader.exec('ROLLBACK');reader.close();reader=undefined;
    assert.equal(store.purgeWorkSessions(),0);assert.equal(maintenance(store),WORK_PURGE_VERSION);
  }finally{reader?.close();store?.close();await rm(root,{recursive:true,force:true});}
});

test('rollback cleanup retries byte removal after a busy checkpoint even when rows are gone and user_version is newer',async t=>{
  t.mock.method(console,'log',()=>{});
  const root=await mkdtemp(join(tmpdir(),'office-rollback-reader-'));let store:Store|undefined,reader:DatabaseSync|undefined;
  try{
    const file=join(root,'state.sqlite');store=new Store(file);store.db.exec('PRAGMA user_version=5');store.save(stored('work:rollback'));
    reader=new DatabaseSync(file);reader.exec('BEGIN');reader.prepare('SELECT * FROM sessions').all();
    assert.equal(store.purgeWorkSessions(),1);assert.equal(maintenance(store),5);assert.equal(store.sessions().length,0);
    reader.exec('ROLLBACK');reader.close();reader=undefined;store.close();store=new Store(file);
    assert.equal(store.purgeWorkSessions(),0,'pending byte cleanup survives reopening with no Work rows');
    assert.equal(maintenance(store),5);assert.equal(store.purgeWorkSessions(),undefined);
  }finally{reader?.close();store?.close();await rm(root,{recursive:true,force:true});}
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

test('Work errors retain the last successful list without refreshing its observation time; recovery and empty success replace it',async t=>{
  const logged=t.mock.method(console,'error',()=>{}),root=await mkdtemp(join(tmpdir(),'office-work-retain-'));let store:Store|undefined;
  try{
    const {home,file,config,catalog}=await codexAndWork(root);store=new Store(':memory:');
    const collector=new Collector(config,store,()=>{},home,join(root,'claude'));await collector.poll();
    const original=collector.snapshot(),work=original.sessions.find(s=>s.provider==='work')!,read=collector.workCatalog;
    assert.equal(original.observer.work?.stale,false);assert.ok(original.observer.work?.lastSuccessAt);
    collector.workCatalog=async()=>({sessions:[],state:{status:'error',sessions:0,error:'읽기 실패'}});
    await collector.discover();await collector.discover();
    await appendFile(file,row('event_msg',{type:'task_complete'},'02')+'\n');await collector.poll();
    let snapshot=collector.snapshot();
    assert.deepEqual(snapshot.sessions.find(s=>s.provider==='work'),work);assert.equal(snapshot.observer.work?.stale,true);
    assert.equal(snapshot.observer.work?.lastSuccessAt,original.observer.work?.lastSuccessAt);assert.equal(snapshot.observer.work?.sessions,1);
    assert.equal(snapshot.observer.status,'watching');assert.equal(snapshot.sessions.find(s=>s.id==='nest')?.phase,'returned');
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] work merge failed').length,1);
    // A thrown reader also retains the successful cache. Repeated identical failures log once.
    collector.workCatalog=async()=>{throw new Error('PRIVATE DATABASE BODY');};await collector.discover();await collector.discover();
    assert.deepEqual(collector.snapshot().sessions.find(s=>s.provider==='work'),work);assert.ok(!JSON.stringify(logged.mock.calls).includes('PRIVATE DATABASE BODY'));
    const update=(sql:string)=>{const db=new DatabaseSync(catalog);try{db.exec(sql);}finally{db.close();}};
    update("UPDATE local_thread_catalog SET display_title='새 제목'");collector.workCatalog=read;await collector.discover();snapshot=collector.snapshot();
    assert.equal(snapshot.observer.work?.stale,false);assert.equal(snapshot.observer.work?.status,'watching');assert.equal(snapshot.sessions.find(s=>s.provider==='work')?.title,'새 제목');
    collector.workCatalog=async()=>({sessions:[],state:{status:'error',sessions:0,error:'읽기 실패'}});await collector.discover();
    assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] work merge failed').length,3,'a new failure after recovery is logged again');
    update('UPDATE local_thread_catalog SET missing_candidate=1');collector.workCatalog=read;await collector.discover();snapshot=collector.snapshot();
    assert.equal(snapshot.observer.work?.stale,false);assert.equal(snapshot.observer.work?.sessions,0);assert.ok(!snapshot.sessions.some(s=>s.provider==='work'));assert.ok(!collector.sessions.has(work.id));
    assert.ok(!JSON.stringify(store.sessions()).includes('새 제목'));assert.equal(store.sessions().length,1);
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});

test('a real exclusive catalog lock retains Work rows and releases cleanly on the next discovery',async t=>{
  t.mock.method(console,'error',()=>{});const root=await mkdtemp(join(tmpdir(),'office-work-lock-'));let store:Store|undefined,locker:DatabaseSync|undefined;
  try{
    const {home,config,catalog}=await codexAndWork(root);store=new Store(':memory:');
    const collector=new Collector(config,store,()=>{},home,join(root,'claude'));await collector.poll();
    const work=collector.snapshot().sessions.find(s=>s.provider==='work');
    locker=new DatabaseSync(catalog);locker.exec('PRAGMA journal_mode=DELETE; BEGIN EXCLUSIVE');
    let ticks=0;const timer=setInterval(()=>ticks++,10);try{await collector.discover();}finally{clearInterval(timer);}assert.ok(ticks>=2,'catalog lock waits must not block the main event loop');
    assert.equal(collector.snapshot().observer.work?.status,'error');assert.equal(collector.snapshot().observer.work?.stale,true);
    assert.deepEqual(collector.snapshot().sessions.find(s=>s.provider==='work'),work);
    locker.exec('ROLLBACK');locker.close();locker=undefined;
    await collector.discover();assert.equal(collector.snapshot().observer.work?.status,'watching');assert.equal(collector.snapshot().observer.work?.stale,false);
  }finally{locker?.close();store?.close();await rm(root,{recursive:true,force:true});}
});

test('catalog views are rejected without evaluating their expensive query; reader processes have a hard deadline',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-catalog-budget-'));try{
    await mkdir(join(root,'sqlite'));const file=join(root,'sqlite','codex-dev.db'),db=new DatabaseSync(file);
    db.exec(`CREATE VIEW local_thread_catalog AS WITH RECURSIVE endless(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM endless) SELECT x AS thread_id,'title' AS display_title,x AS source_updated_at,'mapped' AS project_id,'chatgpt' AS source_kind,'tpp' AS conversation_origin,0 AS missing_candidate FROM endless`);db.close();
    const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root,floor:1,enabled:true,color:'#000',workProjectIds:['mapped']}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    assert.equal((await readWorkCatalog(config,root)).state.status,'error');
    const hanging=join(root,'hanging.mjs');await writeFile(hanging,"process.on('message',()=>{for(;;)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10000);});");
    const started=Date.now();let ticks=0;const timer=setInterval(()=>ticks++,10);
    try{await assert.rejects(readCatalogRows(file,config,{readerFile:pathToFileURL(hanging),timeoutMs:150}),/unavailable/);}finally{clearInterval(timer);}
    assert.ok(Date.now()-started<1500,'native-style stalls are terminated without waiting for a JS return');assert.ok(ticks>2);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('an unavailable catalog retains memory only for unchanged, enabled Work mappings and never across restart',async t=>{
  t.mock.method(console,'error',()=>{});const root=await mkdtemp(join(tmpdir(),'office-work-scope-'));let store:Store|undefined;
  try{
    const {home,config}=await codexAndWork(root);store=new Store(':memory:');
    let collector=new Collector(config,store,()=>{},home,join(root,'claude'));await collector.poll();const read=collector.workCatalog;
    const unavailable:typeof read=async()=>({sessions:[],state:{status:'unavailable',sessions:0}});
    collector.workCatalog=unavailable;await collector.discover();assert.equal(collector.snapshot().observer.work?.stale,true);
    config.projects[0].workProjectIds=['other-mapping'];await collector.discover();assert.ok(!collector.snapshot().sessions.some(s=>s.provider==='work'));
    config.projects[0].workProjectIds=['mapped'];collector.workCatalog=read;await collector.discover();assert.ok(collector.snapshot().sessions.some(s=>s.provider==='work'));
    config.projects[0].enabled=false;collector.workCatalog=unavailable;await collector.discover();assert.equal(collector.snapshot().sessions.length,0);
    config.projects[0].enabled=true;
    collector=new Collector(config,store,()=>{},home,join(root,'claude'));collector.workCatalog=unavailable;await collector.poll();
    assert.equal(collector.snapshot().observer.work?.stale,false);assert.ok(!collector.snapshot().sessions.some(s=>s.provider==='work'));
    assert.equal(collector.snapshot().observer.work?.lastSuccessAt,undefined);assert.ok(store.sessions().every(s=>s.provider!=='work'));
  }finally{store?.close();await rm(root,{recursive:true,force:true});}
});
