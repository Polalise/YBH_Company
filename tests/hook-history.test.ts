import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {HookInbox} from '../server/hooks.ts';
import {HistoryReader} from '../server/history.ts';
import {reduce} from '../server/normalize.ts';
import {sessionObservation} from '../shared/observation-support.ts';
import {hookEnvelope,enqueueHook} from '../scripts/office-hook.mjs';
import {emptyHandoffNotes,makeHandoff,handoffText} from '../shared/history.ts';
import type {Observation,Session,OfficeConfig} from '../shared/contracts.ts';

const clock=Date.parse('2026-10-31T05:00:00.000Z'),at=new Date(clock-120000).toISOString();
const config:OfficeConfig={workspaceRoot:'F:/synthetic',projects:['p','q'].map(id=>({id,name:id,root:'F:/'+id,floor:1,enabled:true,color:'#123456'})),observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152}};
const params=(extra:Record<string,string>={})=>new URLSearchParams({projectId:'p',from:new Date(clock-86400000).toISOString(),to:new Date(clock).toISOString(),...extra});
const session=(cwd:string,provider:'claude'|'codex'='claude'):Session=>({id:provider==='claude'?'claude:s':'s',provider,projectId:'p',checkout:cwd,version:'fixture',phase:'active',activity:'executing',summary:'unchanged',lastEventAt:at,lastObservedAt:at,activeTools:{call:'executing'},lastOutcome:'failed'});
test('reversing and repeating Hook receipts preserves observation and chronological History across reopen',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-hook-order-')),db=path.join(root,'state.sqlite');
 let store=new Store(db);
 t.after(async()=>{store.close();await rm(root,{recursive:true,force:true});});
 const s={...session(root),turnId:'current'},before=structuredClone(s);
 const events:Observation[]=(['permission.requested','session.ended'] as const).map((kind,i)=>({
   key:'hook-'+i,kind,sessionId:s.id,projectId:s.projectId,turnId:s.turnId,
   occurredAt:new Date(Date.parse(at)+i*1000).toISOString(),observedAt:at,activity:'neutral',
   summary:'PRIVATE_CANARY',evidence:{source:'hook',file:'PRIVATE_CANARY/hook.json',lineOffset:0,historical:i===0},
 }));
 const original=structuredClone(events),reverse=[...events].reverse(),rows=sessionObservation(s,events);
 assert.deepEqual(rows.map(row=>row.signal),['permission-request','session-end']);
 assert.deepEqual(sessionObservation(s,reverse),rows);
 assert.deepEqual(sessionObservation(s,[...reverse,...events]),rows);
 assert.doesNotMatch(JSON.stringify(rows),/PRIVATE_CANARY/);
 for(const event of [...reverse,...events]){
   const current=reduce(s,event);
   assert.strictEqual(current,s);
   store.append(event,current);
 }
 assert.equal(store.seq,2);
 const durable=store.after(0);
 store.close();store=new Store(db);
 for(const event of events)store.append(event,reduce(s,event));
 assert.deepEqual(store.after(0),durable);assert.equal(store.seq,2);
 const page=new HistoryReader(store,config,()=>clock).read(params());
 assert.deepEqual(page.records.map(row=>[row.kind,row.seq]),[['session.ended',1],['permission.requested',2]]);
 const bundle=makeHandoff(page,page.records,page.records.map(row=>row.seq+':'+row.key),emptyHandoffNotes(),new Date(clock).toISOString());
 assert.equal(bundle.version,2);assert.equal(bundle.selectedCount,2);
 assert.match(handoffText(bundle),/승인·실행 여부 미확인/);assert.match(handoffText(bundle),/업무 완료와 별도/);
 assert.doesNotMatch(JSON.stringify(bundle),/PRIVATE_CANARY/);
 assert.deepEqual(events,original);assert.deepEqual(s,before);assert.deepEqual(store.sessions(),[before]);
});
test('both Hooks survive inbox, snapshot event window, restart, History and v2 handoff without state changes',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-hook-history-')),inbox=path.join(root,'inbox'),cwd=path.join(root,'project'),transcript=path.join(root,'private.jsonl'),db=path.join(root,'state.sqlite');
 await mkdir(cwd);let store=new Store(db);
 t.after(async()=>{store.close();assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 const s=session(cwd),before=structuredClone(s),reader=new HookInbox(inbox,()=>clock);
 const packets=['PermissionRequest','SessionEnd'].map(hook_event_name=>({...hookEnvelope({session_id:'s',hook_event_name,cwd,transcript_path:transcript,tool_name:'Bash',tool_input:{command:'SECRET_CANARY'},prompt:'SECRET_CANARY'},'claude')!,receivedAt:at}));
 for(const packet of packets){
   await enqueueHook(inbox,packet);
   // Simulate untrusted extra inbox fields; receiver must rebuild a whitelist.
   await writeFile(path.join(inbox,packet.id+'.json'),JSON.stringify({...packet,raw:'SECRET_CANARY',authorization:'SECRET_CANARY'}));
 }
 const receive=()=>reader.poll(packet=>HookInbox.matches(packet,s,transcript)?s:undefined,(event,current)=>store.append(event,current));
 await receive();assert.equal(reader.state.accepted,2);assert.equal(store.seq,2);
 for(const packet of packets)await enqueueHook(inbox,packet);
 await receive();assert.equal(store.seq,2);assert.deepEqual(store.sessions()[0],before);
 assert.equal(store.forSessions([s.id]).filter(event=>event.evidence.source==='hook').length,2);
 store.close();store=new Store(db);
 const history=new HistoryReader(store,config,()=>clock),page=history.read(params());
 assert.equal(page.records.length,2);assert.equal(page.coverage.skipped,0);
 assert.deepEqual(new Set(page.records.map(row=>row.kind)),new Set(['permission.requested','session.ended']));
 assert(page.records.every(row=>row.source.kind==='hook'&&row.source.historical&&row.source.byteOffset===0));
 assert.equal(history.read(params({failuresOnly:'true'})).records.length,0);
 assert.equal(history.read(params({projectId:'q'})).records.length,0);
 const bundle=makeHandoff(page,page.records,page.records.map(row=>row.seq+':'+row.key),emptyHandoffNotes(),new Date(clock).toISOString());
 assert.equal(bundle.version,2);
 const text=handoffText(bundle),json=JSON.stringify(bundle);
 assert.match(text,/승인·실행 여부 미확인/);assert.match(text,/업무 완료와 별도/);
 for(const excluded of ['SECRET_CANARY',root,transcript,'tool_input','authorization','raw'])assert(!json.includes(excluded));
 assert.deepEqual(store.sessions()[0],before);
});
test('Codex main SessionEnd is queryable while unsupported kind/source pairs remain rejected',async t=>{
 const store=new Store(':memory:');t.after(()=>store.close());const s=session('F:/fixture','codex');
 const event=(key:string,kind:Observation['kind'],source:Observation['evidence']['source']):Observation=>({key,kind,sessionId:s.id,projectId:'p',occurredAt:at,observedAt:at,activity:'neutral',summary:'fixture',evidence:{source,file:'fixture.json',lineOffset:0,historical:false}});
 store.append(event('valid','session.ended','hook'),s);
 store.append(event('bad-tool','tool.started','hook'),s);
 store.append(event('bad-lifecycle','permission.requested','rollout'),s);
 const page=new HistoryReader(store,config,()=>clock).read(params());
 assert.deepEqual(page.records.map(row=>row.key),['valid']);assert.equal(page.coverage.skipped,2);
});
test('Hook pagination retains its anchor and old v1 handoff text remains readable',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());const s=session('F:/fixture');
 const event=(i:number):Observation=>({key:'hook:'+i,kind:'session.ended',sessionId:s.id,projectId:'p',occurredAt:at,observedAt:at,activity:'neutral',summary:'fixture',evidence:{source:'hook',file:'fixture.json',lineOffset:0,historical:true}});
 for(let i=0;i<61;i++)store.append(event(i),s);
 const reader=new HistoryReader(store,config,()=>clock),first=reader.read(params());
 store.append(event(62),s);const second=reader.read(new URLSearchParams({cursor:first.nextCursor!}));
 assert.equal(first.records.length,50);assert.equal(second.records.length,11);assert.equal(second.anchor,first.anchor);
 assert.equal(new Set([...first.records,...second.records].map(row=>row.key)).size,61);
 const legacy={version:1 as const,generatedAt:at,filters:first.filters,anchor:0,loadedCount:0,selectedCount:0,evidence:[],manual:emptyHandoffNotes(),limitations:['old v1']};
 assert.match(handoffText(legacy),/old v1/);
 assert.match(handoffText(legacy),/형식 버전: 1/);
});
