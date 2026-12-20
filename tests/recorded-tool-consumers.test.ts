import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {BoardError} from '../server/board.ts';
import {HistoryWorkbench} from '../server/history-workbench.ts';
import {Store} from '../server/store.ts';
import {readAnalysisReport} from '../src/history-workbench-state.ts';
import type {OfficeConfig} from '../shared/contracts.ts';

const stamp=(second:number)=>new Date(Date.UTC(2026,10,11,0,0,second)).toISOString();
const stream='a'.repeat(64),other='b'.repeat(64);
const config:OfficeConfig={workspaceRoot:'fixture',projects:[{id:'p',name:'fixture',root:'fixture',enabled:true,floor:1,color:'#000'}],
 observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:4,maxInitialBytes:100000}};

function fixture(t:TestContext){
 const store=new Store(':memory:');t.after(()=>store.close());
 const bench=new HistoryWorkbench(store,config,'fixture',()=>{},()=>Date.parse(stamp(10)));
 const insert=store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)');
 let seq=0;
 function add(sessionId:string,second:number,kind:string,extra:Record<string,unknown>={},bytes?:number){
  const key='PRIVATE_KEY_'+(++seq);
  const event={key,sessionId,projectId:'p',kind,occurredAt:stamp(second),observedAt:stamp(second),activity:'reading',
   toolId:'PRIVATE_CALL',turnId:'PRIVATE_TURN',tool:'read',sourceStreamId:stream,
   outcome:kind==='tool.completed'?'succeeded':undefined,summary:'비공개',evidence:{source:'rollout',historical:false},...extra};
  if(bytes)event.summary+='x'.repeat(bytes-Buffer.byteLength(JSON.stringify(event)));
  insert.run(key,sessionId,JSON.stringify(event));
 }
 const input=()=>({action:'compare',projectId:'p',sessionId:'left',provider:'codex',otherSessionId:'right',otherProvider:'codex',
  from:stamp(2),to:stamp(4),expectedVersion:store.historyVersion()});
 function compare(period:Partial<{from:string;to:string}>={}){
  const request={...input(),...period},raw=bench.replay(request);
  assert.doesNotMatch(JSON.stringify(raw),new RegExp('PRIVATE_|sourceStreamId|비공개|'+stream+'|'+other));
  return readAnalysisReport(raw,request).sessions;
 }
 function pair(id:string){
  add(id,2,'tool.started');add(id,4,'tool.completed');
 }
 pair('right');
 return {add,pair,compare,store,replay:()=>bench.replay({...input(),action:'replay'})};
}

for(const side of ['before','after'])test('same-ID reuse '+side+' the inclusive period invalidates only that session and both digests',t=>{
 const f=fixture(t);f.pair('left');
 const [before,right]=f.compare();
 assert.equal(before.pairs,1);assert.equal(before.diagnostics?.outcomes.successFraction.denominator,1);
 f.add('left',side==='before'?1:5,side==='before'?'tool.started':'tool.completed',
  {sourceStreamId:side==='before'?stream:other,detail:{targets:[{kind:'file',name:'PRIVATE_OUTSIDE'}]}});
 const [after,unchanged]=f.compare();
 assert.equal(after.pairs,0);assert.equal(after.ambiguous,1);assert.equal(after.unpaired,0);
 assert.deepEqual([after.recordCount,after.requests,after.results,after.succeeded],[2,1,1,0]);
 assert.deepEqual(after.diagnostics?.outcomes.successFraction,{numerator:0,denominator:0});
 assert.equal(after.diagnostics?.outcomes.excludedPairs,0);
 assert.notEqual(after.inputDigest,before.inputDigest);assert.notEqual(after.diagnostics?.inputDigest,before.diagnostics?.inputDigest);
 assert.deepEqual(after.diagnostics?.density,before.diagnostics?.density);assert.deepEqual(unchanged,right);
});

test('only the affected call is withheld, leaving legacy matches and unrelated metadata unchanged',t=>{
 const f=fixture(t);f.pair('left');
 f.add('left',2,'tool.started',{toolId:'legacy',sourceStreamId:undefined});
 f.add('left',4,'tool.completed',{toolId:'legacy',sourceStreamId:undefined,outcome:'failed'});
 const [before]=f.compare();
 f.add('left',0,'tool.completed',{toolId:'unrelated',sourceStreamId:null});
 f.add('left',5,'tool.started',{projectId:'another'});f.add('third',6,'tool.completed');
 assert.deepEqual(f.compare()[0],before);
 f.add('left',5,'tool.completed',{sourceStreamId:null});
 const [after]=f.compare();
 assert.deepEqual([after.ambiguous,after.pairs,after.failed,after.succeeded],[1,1,1,0]);
 assert.deepEqual(after.diagnostics?.outcomes.successFraction,{numerator:0,denominator:1});
});

test('outside counterparts never complete selected requests and contradictory turns or generations still withhold them',t=>{
 const f=fixture(t);
 for(const toolId of ['clean','turn','generation','damaged']){
  f.add('left',2,'tool.started',{toolId});
  f.add('left',5,'tool.completed',{toolId,turnId:toolId==='turn'?'different':'PRIVATE_TURN',
   sourceStreamId:toolId==='generation'?other:toolId==='damaged'?null:stream});
 }
 const [left,right]=f.compare({to:stamp(2)});
 assert.deepEqual([left.recordCount,left.pairs,left.unpaired,left.ambiguous,left.results],[4,0,1,3,0]);
 assert.equal(right.unpaired,1);assert.equal(right.results,0);
});

test('outside reuse suppresses affected failure markers without changing factual result density',t=>{
 const f=fixture(t);
 f.add('left',2,'tool.started');f.add('left',3,'tool.completed',{outcome:'failed'});
 f.add('left',3,'tool.completed');f.add('left',4,'tool.started',{toolId:'next'});
 const [before]=f.compare();assert.equal(before.failureThenSuccessMarkers,1);assert.equal(before.diagnostics?.followups.newRequests,1);
 f.add('left',6,'tool.started',{sourceStreamId:other});
 const [after]=f.compare();assert.equal(after.failureThenSuccessMarkers,0);assert.equal(after.diagnostics?.followups.newRequests,0);
 assert.equal(after.diagnostics?.followups.unattributedFailures,1);assert.deepEqual(after.diagnostics?.density,before.diagnostics?.density);
});

test('malformed mandatory data outside the period rejects comparison atomically, without widening replay',t=>{
 const f=fixture(t);f.add('left',2,'turn.started');f.pair('left');
 for(const patch of [{occurredAt:'PRIVATE_INVALID'},{outcome:'PRIVATE_INVALID'},{sessionId:'other'},{evidence:{source:'claude',historical:false}}]){
  const replay=f.replay();
  f.add('left',6,'tool.completed',patch);
  assert.throws(()=>f.compare(),e=>e instanceof BoardError&&!e.message.includes('PRIVATE'));
  assert.equal(f.store.db.isTransaction,false);assert.deepEqual(f.replay(),replay);
  f.store.db.exec('DELETE FROM events WHERE seq=(SELECT max(seq) FROM events)');
 }
});

test('context is bounded per session including non-tool rows and cannot silently truncate',t=>{
 const f=fixture(t);f.pair('left');
 for(let i=0;i<998;i++)f.add('right',0,'agent.progress');
 assert.equal(f.compare()[1].recordCount,2);
 f.add('right',5,'tool.started');assert.throws(()=>f.compare(),BoardError);assert.equal(f.store.db.isTransaction,false);
});

test('64 KiB per row and 4 MiB per session include context even when the selected period is small',t=>{
 const f=fixture(t);f.add('left',2,'tool.started',{},65536);
 for(let i=0;i<63;i++)f.add('left',1,'agent.progress',{},65536);
 assert.equal(f.compare()[0].recordCount,1);
 f.add('left',1,'agent.progress');assert.throws(()=>f.compare(),BoardError);
 f.store.db.exec("DELETE FROM events WHERE session_id='left' AND json_extract(data,'$.kind')='agent.progress'");
 f.add('left',5,'agent.progress',{},65537);assert.throws(()=>f.compare(),BoardError);
});
