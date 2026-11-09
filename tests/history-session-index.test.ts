import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import type {Observation,OfficeConfig} from '../shared/contracts.ts';
const now=Date.parse('2026-11-08T12:00:00Z'),iso=(n:number)=>new Date(n).toISOString();
const config:OfficeConfig={workspaceRoot:'F:/synthetic',projects:['p','q'].map(id=>({id,name:id,root:'F:/synthetic/'+id,enabled:true,floor:1,color:'#123456'})),observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
const params=(projectId='p',failuresOnly=false)=>new URLSearchParams({projectId,sessionId:'selected',from:iso(now-3600000),to:iso(now),failuresOnly:String(failuresOnly)});
const event=(n:number,sessionId='selected',projectId='p'):Observation=>({key:sessionId+'-'+projectId+'-'+n,sessionId,projectId,kind:n%3===0?'permission.requested':n%3===1?'session.ended':'tool.completed',activity:'neutral',outcome:n%3===2?'failed':undefined,occurredAt:iso(now-(sessionId==='selected'?600000:60000)),observedAt:iso(now-1000),summary:'PRIVATE_SESSION_CANARY',evidence:{source:n%3===2?'rollout':'hook',file:'F:/PRIVATE_SESSION_CANARY/fixture.json',lineOffset:n,historical:true}});
function insert(store:Store,e:Observation){store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)').run(e.key,e.sessionId,JSON.stringify(e));}
for(const projectId of ['p','all'])for(const failuresOnly of [false,true])test(`selected session reaches Hooks behind 5001 same-project rows: ${projectId}/${failuresOnly}`,t=>{
 const store=new Store(':memory:');t.after(()=>store.close());store.db.exec('BEGIN');
 for(let n=0;n<125;n++)insert(store,event(n));
 for(let n=0;n<5001;n++)insert(store,event(n,'other'));
 store.db.exec('COMMIT');const reader=new HistoryReader(store,config,()=>now),first=reader.read(params(projectId,failuresOnly));
 assert.equal(first.records.length,failuresOnly?41:50,'other sessions must not exhaust the selected-session candidate window');
 assert.equal(first.coverage.scanned,failuresOnly?125:50);
 const rows=[...first.records];let page=first,pages=1;
 // A newly collected matching row must not enter this cursor chain.
 insert(store,event(126));
 while(page.nextCursor){assert(pages++<10);page=reader.read(new URLSearchParams({cursor:page.nextCursor}));assert.equal(page.anchor,first.anchor);assert(page.coverage.scanned<=5000&&page.records.length<=50);rows.push(...page.records);}
 assert.deepEqual(rows.map(r=>r.key),Array.from({length:125},(_,i)=>124-i).filter(n=>!failuresOnly||n%3===2).map(n=>event(n).key));
 assert(rows.every(r=>r.sessionId==='selected'&&r.partialSession));assert.doesNotMatch(JSON.stringify(rows),/PRIVATE_SESSION_CANARY/);
 assert.equal(store.seq,5127);assert.deepEqual(store.sessions(),[]);
 assert.throws(()=>reader.read(new URLSearchParams({cursor:first.nextCursor||'invalid',sessionId:'other'})));
});
test('project scope, exact session identity and malformed ownership remain enforced',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 insert(store,event(0));insert(store,event(1,'selected','q'));insert(store,event(2,'Selected'));insert(store,event(3,'selected','disabled'));
 const mismatch=event(4);store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)').run(mismatch.key,'selected',JSON.stringify({...mismatch,sessionId:'other'}));
 const reader=new HistoryReader(store,config,()=>now);
 assert.deepEqual(reader.read(params()).records.map(r=>r.key),[event(0).key]);
 assert.deepEqual(reader.read(params('all')).records.map(r=>r.key),[event(1,'selected','q').key,event(0).key]);
 assert.throws(()=>reader.read(params('disabled')));
 const all=reader.read(new URLSearchParams({...Object.fromEntries(params()),sessionId:''}));assert(all.records.some(r=>r.sessionId==='Selected'));
});
test('existing synthetic DB gains both seek indexes without changing rows and restart invalidates cursors',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'history-session-index-'));t.diagnostic('Preserved synthetic DB: '+root);
 let store=new Store(path.join(root,'fixture.sqlite'));t.after(()=>store.close());for(let n=0;n<60;n++)insert(store,event(n));
 const reader=new HistoryReader(store,config,()=>now),cursor=reader.read(params()).nextCursor!;
 const before=store.db.prepare('SELECT * FROM events').all();
 // Simulate the prior schema, then exercise the normal constructor upgrade.
 store.db.exec('DROP INDEX IF EXISTS events_history_session_time; DROP INDEX IF EXISTS events_history_project_session_time');store.close();store=new Store(path.join(root,'fixture.sqlite'));
 assert.deepEqual(store.db.prepare('SELECT * FROM events').all(),before);
 for(const project of [false,true]){
  const index=project?'events_history_project_session_time':'events_history_session_time';
  const plan=store.db.prepare(`EXPLAIN QUERY PLAN SELECT seq FROM events INDEXED BY ${index} WHERE ${project?"json_extract(data,'$.projectId')=? AND ":''}session_id=? AND json_extract(data,'$.occurredAt')>=? AND json_extract(data,'$.occurredAt')<=? AND (json_extract(data,'$.occurredAt'),seq)<(?,?) AND seq<=? ORDER BY json_extract(data,'$.occurredAt') DESC,seq DESC LIMIT ?`).all(...(project?['p']:[]),'selected',iso(now-3600000),iso(now),iso(now),Number.MAX_SAFE_INTEGER,store.seq,5001);
  assert.match(JSON.stringify(plan),/SEARCH events USING/);assert.match(JSON.stringify(plan),new RegExp(index));assert.doesNotMatch(JSON.stringify(plan),/TEMP B-TREE/);
 }
 assert.throws(()=>new HistoryReader(store,config,()=>now).read(new URLSearchParams({cursor})));
 assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check,'ok');
 store.close();store=new Store(path.join(root,'fixture.sqlite'));assert.deepEqual(store.db.prepare('SELECT * FROM events').all(),before);
});
