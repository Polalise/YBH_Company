// Regression cases reused from PR335 a65dbc051911e01cc956c01133ad56dd1787d3b9.
import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile} from 'node:fs/promises';import path from 'node:path';import {tmpdir} from 'node:os';import {DatabaseSync} from 'node:sqlite';import http from 'node:http';import {once} from 'node:events';import {Store} from '../server/store.ts';import {HistoryReader,HistoryChangedError} from '../server/history.ts';import {historyRevisionToken,prepareHistoryRevision} from '../server/history-revision.ts';import {createRequestHandler} from '../server/http.ts';import type {Observation,Session,OfficeConfig,Snapshot} from '../shared/contracts.ts';
const now=Date.parse('2026-11-11T12:00:00.000Z'),at=new Date(now-10000).toISOString(),config:OfficeConfig={workspaceRoot:'fixture',projects:[{id:'p',name:'fixture',root:'F:/synthetic',floor:1,enabled:true,color:'#333333'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:1000,maxSessionsPerProject:12,maxInitialBytes:1024}},session:Session={id:'s',provider:'codex',projectId:'p',checkout:'fixture',version:'fixture',phase:'active',activity:'editing',summary:'fixture',lastEventAt:at,lastObservedAt:at,activeTools:{},historyLimited:true};
const event=(i:number):Observation=>({key:'event-'+i,sessionId:'s',projectId:'p',occurredAt:at,observedAt:at,kind:'tool.completed',activity:'editing',tool:'read',toolId:'call-'+i,outcome:'succeeded',summary:'PRIVATE_BODY',evidence:{source:'rollout',file:'F:/PRIVATE/source.jsonl',lineOffset:i,historical:true}});
const params=()=>new URLSearchParams({projectId:'p',from:new Date(now-86400000).toISOString(),to:new Date(now).toISOString()}),next=(cursor:string)=>new URLSearchParams({cursor});
function fixture(t:any,file=':memory:'){const store=new Store(file);t.after(()=>store.close());for(let i=1;i<=70;i++)store.append(event(i),session);return {store,reader:new HistoryReader(store,config,()=>now)};}
const changed=(fn:()=>unknown)=>assert.throws(fn,(e:any)=>e instanceof HistoryChangedError&&e.status===409&&e.code==='history-changed');
test('ordinary appends and unchanged Store dedupe retain anchored pagination while metadata correction revokes it',t=>{const {store,reader}=fixture(t),first=reader.read(params()),token=historyRevisionToken(store.db);assert.ok(first.nextCursor);store.append(event(71),session);store.append(event(1),session);assert.equal(historyRevisionToken(store.db),token);const second=reader.read(next(first.nextCursor!));assert.equal(second.anchor,70);assert.equal(second.records.length,20);assert(second.records.every(e=>e.seq<=70));store.append({...event(1),outcome:'failed'},session);assert.notEqual(historyRevisionToken(store.db),token);changed(()=>reader.read(next(first.nextCursor!)));assert.equal(store.db.isTransaction,false);assert.equal(reader.read(params()).anchor,71);});
test('row UPDATE and DELETE at either end invalidate cursors; rollback restores the original receipt',t=>{const {store,reader}=fixture(t),first=reader.read(params()),token=historyRevisionToken(store.db);store.db.exec('BEGIN');store.db.prepare('DELETE FROM events WHERE seq=1').run();assert.notEqual(historyRevisionToken(store.db),token);store.db.exec('ROLLBACK');assert.equal(historyRevisionToken(store.db),token);assert.equal(reader.read(next(first.nextCursor!)).records.length,20);for(const seq of [1,70]){const page=reader.read(params());store.db.prepare('UPDATE events SET data=? WHERE seq=?').run(JSON.stringify({...event(seq),outcome:'failed'}),seq);changed(()=>reader.read(next(page.nextCursor!)));}const beforeDelete=reader.read(params());store.db.prepare('DELETE FROM events WHERE seq=70').run();changed(()=>reader.read(next(beforeDelete.nextCursor!)));assert.equal(reader.read(params()).anchor,69);});
test('backfill and replacement revoke while identical ignored insertion and no-op update preserve cursors',t=>{const {store,reader}=fixture(t),original=store.db.prepare('SELECT * FROM events WHERE seq=1').get() as any;store.db.exec('DELETE FROM events WHERE seq=1');let page=reader.read(params());store.db.prepare('INSERT INTO events(seq,event_key,session_id,data) VALUES(?,?,?,?)').run(original.seq,original.event_key,original.session_id,original.data);changed(()=>reader.read(next(page.nextCursor!)));page=reader.read(params());store.db.prepare('INSERT OR IGNORE INTO events(event_key,session_id,data) VALUES(?,?,?)').run(original.event_key,original.session_id,original.data);assert.equal(reader.read(next(page.nextCursor!)).records.length,20);store.db.prepare('UPDATE events SET data=data WHERE seq=1').run();assert.equal(reader.read(next(page.nextCursor!)).records.length,20);page=reader.read(params());store.db.prepare('INSERT OR REPLACE INTO events(event_key,session_id,data) VALUES(?,?,?)').run(original.event_key,original.session_id,original.data);changed(()=>reader.read(next(page.nextCursor!)));assert.equal(Number(store.db.prepare('SELECT count(*) AS n FROM events').get()?.n),70);});
test('old event rows survive metadata installation, token persists across reopen, and corrupt marker fails closed',async t=>{const root=await mkdtemp(path.join(tmpdir(),'office-history-revision-')),file=path.join(root,'fixture.sqlite');t.diagnostic(JSON.stringify({root,preserved:true,owned:true}));const old=new DatabaseSync(file);old.exec('CREATE TABLE events(seq INTEGER PRIMARY KEY AUTOINCREMENT,event_key TEXT UNIQUE NOT NULL,session_id TEXT NOT NULL,data TEXT NOT NULL); CREATE TABLE sessions(id TEXT PRIMARY KEY,data TEXT NOT NULL); PRAGMA user_version=7');old.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)').run('event-1','s',JSON.stringify(event(1)));old.prepare('INSERT INTO sessions(id,data) VALUES(?,?)').run('s',JSON.stringify(session));const before=old.prepare('SELECT data FROM events').get()?.data;old.close();let store=new Store(file);assert.equal(store.db.prepare('SELECT data FROM events').get()?.data,before);assert.equal(store.db.prepare('PRAGMA user_version').get()?.user_version,7);const token=historyRevisionToken(store.db);store.close();store=new Store(file);assert.equal(historyRevisionToken(store.db),token);const reader=new HistoryReader(store,config,()=>now);store.db.exec("UPDATE office_history_revision SET token='INVALID'");assert.throws(()=>reader.read(params()),(e:any)=>e.status===503&&!e.message.includes(file));assert.equal(store.db.isTransaction,false);assert.equal(store.db.prepare('SELECT data FROM events').get()?.data,before);store.close();await writeFile(path.join(root,'passed.json'),JSON.stringify({eventsPreserved:true,version:7,reopenTokenStable:true,corruptMarkerReadRefused:true}));});
test('one read snapshot includes marker, candidate rows and session labels despite a concurrent connection correction',async t=>{const root=await mkdtemp(path.join(tmpdir(),'office-history-snapshot-')),file=path.join(root,'fixture.sqlite'),store=new Store(file);t.diagnostic(JSON.stringify({root,preserved:true,owned:true}));for(let i=1;i<=70;i++)store.append(event(i),session);const writer=new DatabaseSync(file,{timeout:1000});let onceOnly=false;const reader=new HistoryReader(store,config,()=>{if(!onceOnly){onceOnly=true;writer.prepare('UPDATE events SET data=? WHERE seq=70').run(JSON.stringify({...event(70),outcome:'failed'}));}return now;});const first=reader.read(params());assert.equal(first.records[0].outcome,'succeeded');assert.equal(JSON.parse(store.db.prepare('SELECT data FROM events WHERE seq=70').get()?.data as string).outcome,'failed');changed(()=>reader.read(next(first.nextCursor!)));assert.equal(store.db.isTransaction,false);writer.close();store.close();await writeFile(path.join(root,'passed.json'),JSON.stringify({oldSnapshotCoherent:true,nextCursorRevoked:true,ownedWriterClosed:true}));});
test('history HTTP exposes only fixed409 discriminator, does not include revision token or raw row, HEAD remains read-free',async t=>{const {store,reader}=fixture(t),first=reader.read(params()),oldToken=historyRevisionToken(store.db);store.db.exec('DELETE FROM events WHERE seq=1');let handler:ReturnType<typeof createRequestHandler>,calls=0;const server=http.createServer((q,p)=>void handler(q,p));server.listen(0,'127.0.0.1');await once(server,'listening');const port=(server.address() as any).port,snapshot={workspaceRoot:'fixture',projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}} as Snapshot;handler=createRequestHandler({port,distRoot:'fixture',snapshot:()=>snapshot,after:()=>[],clients:new Set(),history:p=>{calls++;return reader.read(p);}});t.after(async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));});const url='http://127.0.0.1:'+port+'/api/history?'+next(first.nextCursor!);assert.equal((await fetch(url,{method:'HEAD'})).status,200);assert.equal(calls,0);const response=await fetch(url),body=await response.text();assert.equal(response.status,409);assert.equal(JSON.parse(body).code,'history-changed');for(const secret of [oldToken,'PRIVATE','SELECT'])assert.ok(!body.includes(secret));assert.equal(response.headers.get('cache-control'),'no-store');});


test('installed history metadata reopens under another writer without writes or token churn',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-history-installed-lock-')),file=path.join(root,'fixture.sqlite');let first:Store|undefined=new Store(file),second:Store|undefined,locker:DatabaseSync|undefined;
 const token=historyRevisionToken(first.db);first.close();first=undefined;
 try{locker=new DatabaseSync(file);locker.exec('BEGIN IMMEDIATE');second=new Store(file);assert.equal(historyRevisionToken(second.db),token);assert.equal(second.db.isTransaction,false);assert.deepEqual(second.sessions(),[]);}
 finally{second?.close();locker?.exec('ROLLBACK');locker?.close();}
 t.diagnostic(JSON.stringify({root,synthetic:true,preserved:true,installedReopenReadOnly:true}));
});

test('incomplete history trigger installation repairs instead of taking the read-only fast path',t=>{
 const {store}=fixture(t),before=historyRevisionToken(store.db);store.db.exec('DROP TRIGGER office_history_revision_delete');prepareHistoryRevision(store.db);
 assert.equal(historyRevisionToken(store.db),before);assert.equal(store.db.isTransaction,false);
 store.db.exec('DELETE FROM events WHERE seq=1');assert.notEqual(historyRevisionToken(store.db),before);
});

test('failed Store construction closes its owned connection and preserves the primary exception',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-history-open-failure-')),file=path.join(root,'fixture.sqlite'),primary=new Error('synthetic primary initialization failure');
 const originalExec=DatabaseSync.prototype.exec,originalClose=DatabaseSync.prototype.close;let opened:DatabaseSync|undefined,closes=0;
 const exec=t.mock.method(DatabaseSync.prototype,'exec',function(this:DatabaseSync,sql:string){if(sql.startsWith('PRAGMA journal_mode')){opened=this;throw primary;}return originalExec.call(this,sql);});
 const close=t.mock.method(DatabaseSync.prototype,'close',function(this:DatabaseSync){closes++;originalClose.call(this);throw new Error('synthetic secondary close failure');});
 try{assert.throws(()=>new Store(file),e=>e===primary);assert.equal(closes,1);assert.ok(opened);assert.throws(()=>opened!.prepare('SELECT 1'),/not open/);}
 finally{exec.mock.restore();close.mock.restore();}
 const later=new DatabaseSync(file);later.exec('CREATE TABLE reopened(id INTEGER)');later.close();
 t.diagnostic(JSON.stringify({root,synthetic:true,preserved:true,primaryErrorPreserved:true,failedConnectionClosed:true}));
});
for (const deleteBeforeAbort of [false,true]) {
 test('History read failure and HTTP cancellation across deletion, deleteBeforeAbort='+deleteBeforeAbort,{timeout:15000},async t=>{
  const {store,reader}=fixture(t);
  store.append({...event(71),outcome:'failed'},session);
  store.append({...event(72),kind:'turn.interrupted',outcome:undefined},session);
  const invariant={board:store.board(),sessions:store.sessions(),directory:store.directory()};
  const server=http.createServer();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const addr=server.address();assert(addr&&typeof addr==='object');
  const port=addr.port,url='http://127.0.0.1:'+port+'/api/history?';
  const pageUrl=url+params();
  const handler=createRequestHandler({port,distRoot:'fixture',snapshot:()=>{throw Error('unused');},clients:new Set(),after:()=>[],history:p=>reader.read(p)});
  // Hold one request before dispatch. The close signal proves HTTP transport cancellation,
  // without claiming that an already running synchronous SQLite query can be interrupted.
  let hold=false,arrived!:()=>void,disconnected!:()=>void;
  const pending=new Promise<void>(r=>{arrived=r;}),closed=new Promise<void>(r=>{disconnected=r;});
  server.on('request',(req,res)=>{
   if(hold){hold=false;res.once('close',disconnected);arrived();return;}
   void handler(req,res);
  });
  const first=await (await fetch(pageUrl)).json();
  assert(first.nextCursor);assert(first.records.some((r:Observation)=>r.key==='event-70'));
  const cursorUrl=url+next(first.nextCursor);
  const fault=t.mock.method(store,'historyVersion',()=>{throw Error('PRIVATE_STORAGE');},{times:1});
  const unavailable=await fetch(cursorUrl);
  assert.equal(unavailable.status,503);assert.doesNotMatch(await unavailable.text(),/PRIVATE/);
  fault.mock.restore();assert.equal(store.db.isTransaction,false);
  const controller=new AbortController();
  hold=true;
  const aborted=assert.rejects(fetch(cursorUrl,{signal:controller.signal}),{name:'AbortError'});
  await pending;
  const remove=()=>assert.equal(store.db.prepare('DELETE FROM events WHERE event_key=?').run('event-70').changes,1);
  if(deleteBeforeAbort)remove();
  controller.abort();await aborted;await closed;
  if(!deleteBeforeAbort)remove();
  const stale=await fetch(cursorUrl);
  assert.equal(stale.status,409);assert.equal((await stale.json()).code,'history-changed');
  const fresh=await (await fetch(pageUrl)).json();
  assert.notEqual(fresh.sourceVersion,first.sourceVersion);
  const remaining=await (await fetch(url+next(fresh.nextCursor))).json();
  const records:Observation[]=[...fresh.records,...remaining.records];
  assert.equal(records.length,71);assert.equal(new Set(records.map(r=>r.key)).size,71);
  assert(!records.some(r=>r.key==='event-70'));
  assert(records.some(r=>r.key==='event-71'&&r.outcome==='failed'));
  assert(records.some(r=>r.key==='event-72'&&r.kind==='turn.interrupted'));
  assert.deepEqual({board:store.board(),sessions:store.sessions(),directory:store.directory()},invariant);
 });
}
