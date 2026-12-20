import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import {HistoryWorkbench} from '../server/history-workbench.ts';
import {analyzeRecordedSession} from '../server/history-analysis.ts';
import {inspectRecordedToolPairs as inspect} from '../server/recorded-tool-pairs.ts';
import {toolPairCommand} from '../scripts/inspect-tool-pairs.ts';
import {publicObservation,snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {readAnalysisReport} from '../src/history-workbench-state.ts';
import type {Observation,OfficeConfig,Session} from '../shared/contracts.ts';

const a='a'.repeat(64),b='b'.repeat(64),stamp=(n:number)=>new Date(Date.UTC(2026,10,11,1,0,n)).toISOString();
const scope={provider:'codex' as const,projectId:'p',sessionId:'s',fromSeq:1,throughSeq:100};
const session:Session={id:'s',projectId:'p',provider:'codex',checkout:'fixture',version:'fixture',phase:'active',activity:'reading',summary:'',lastEventAt:stamp(0),lastObservedAt:stamp(0),activeTools:{}};
const config=(root:string):OfficeConfig=>({workspaceRoot:root,projects:[{id:'p',name:'test',root,enabled:true,floor:1,color:'#000'}],
 observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:4,maxInitialBytes:100000}});
function row(seq:number,kind:'tool.started'|'tool.completed',sourceStreamId:unknown,toolId='PRIVATE_CALL'){
 return {seq,event:{key:'PRIVATE_KEY_'+seq,projectId:'p',sessionId:'s',kind,activity:'reading',tool:'read',toolId,turnId:'PRIVATE_TURN',
  sourceStreamId,occurredAt:stamp(seq),observedAt:stamp(seq),summary:'PRIVATE_BODY',outcome:kind==='tool.completed'?'succeeded':undefined,
  evidence:{source:'rollout',historical:false,file:'fixture.jsonl',lineOffset:seq}}};
}
const pair=(left:unknown,right:unknown)=>[row(1,'tool.started',left),row(2,'tool.completed',right)];

test('a recorded call cannot span contradictory generations, including reuse of the same ID',()=>{
 for(const rows of [pair(a,b),[...pair(a,a),row(3,'tool.started',b),row(4,'tool.completed',b)]]){
  const before=structuredClone(rows),report=inspect(scope,rows);
  assert.equal(report.pairs,0);assert.equal(report.conflictingStreamGroups,1);
  assert.equal(report.ambiguousGroups,1);assert.equal(report.ambiguousRows,rows.length);
  assert.equal(report.pairedResults.succeeded,0);assert.deepEqual(rows,before);
 }
});
test('legacy tool IDs remain literal matches, while stream confirmation requires both live sides',()=>{
 for(const [left,right,missing] of [[a,a,0],[undefined,a,1],[a,undefined,1],[undefined,undefined,2]] as const){
  const report=inspect(scope,pair(left,right));
  assert.equal(report.version,2);
  assert.equal(report.pairs,1);assert.equal(report.unconfirmedStreamRows,missing);assert.equal(report.invalidStreamRows,0);
  assert.equal(report.pairsWithMatchingRecordedStreamIds,missing?0:1);assert.equal(report.forwardPairsWithMatchingRecordedStreamIds,missing?0:1);
 }
 const reversed=inspect(scope,[row(1,'tool.completed',a),row(2,'tool.started',a)]);
 assert.equal(reversed.pairsWithMatchingRecordedStreamIds,1);assert.equal(reversed.forwardPairsWithMatchingRecordedStreamIds,0);
});
test('malformed or restored stream claims are ambiguous, including on a single side',()=>{
 const historical=pair(a,a);historical[1].event.evidence.historical=true;
 const year=pair(a,a);year[1].event.occurredAt='+010000-01-01T00:00:00.000Z';
 for(const rows of [historical,year,[row(1,'tool.started',false)],...[null,1,{},[],a.toUpperCase(),a+'\n','PRIVATE_BAD',new String(a)].map(v=>pair(a,v))]){
  const report=inspect(scope,rows);
  assert.equal(report.ambiguousGroups,1);assert.equal(report.invalidStreamRows,1);assert.equal(report.invalidStreamGroups,1);
  assert.equal(report.unconfirmedStreamRows,1);assert.equal(report.pairs+report.startOnly+report.resultOnly,0);
 }
 assert.equal(inspect(scope,year).sourceWindow.maxOccurredAt,year[1].event.occurredAt);
});
test('digest distinguishes known, missing and invalid streams without hashing unknown payloads or exposing IDs',()=>{
 const inputs=[pair(a,a),pair(b,b),pair(a,b),pair(a,undefined),pair(a,null)];
 assert.equal(new Set(inputs.map(rows=>inspect(scope,rows).inputDigest)).size,inputs.length);
 assert.equal(inspect(scope,pair(a,null)).inputDigest,inspect(scope,pair(a,{private:'ignored'})).inputDigest);
 for(const rows of inputs){
  const report=inspect(scope,rows);rows[0].event.summary='different';
  assert.equal(inspect(scope,rows).inputDigest,report.inputDigest);
  assert.doesNotMatch(JSON.stringify(report),new RegExp('PRIVATE_|sourceStreamId|'+a+'|'+b));
 }
});
test('the first stored stream, including absence, survives reclassification and the read-only CLI',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'stream-cli-')),file=path.join(root,'fixture.sqlite');
 t.after(()=>rm(root,{recursive:true,force:true}));
 const store=new Store(file);
 try{
  for(const r of [...pair(a,b),row(3,'tool.started',undefined)])store.append(r.event as Observation,session);
  for(const seq of [1,3])store.append({...row(seq,'tool.started',b).event as Observation,activity:'editing'},session,true);
  const events=store.after(0);assert.equal(events[0].activity,'editing');assert.equal(events[0].sourceStreamId,a);
  assert.equal(events[1].sourceStreamId,b);assert.equal(Object.hasOwn(events[2],'sourceStreamId'),false);
 }finally{store.close();}
 const before=await readFile(file);
 const report=toolPairCommand(['--db',file,'--project','p','--session','s','--provider','codex','--from-seq','1','--through-seq','2']);
 assert.equal(report.pairs,0);assert.equal(report.conflictingStreamGroups,1);
 assert.doesNotMatch(JSON.stringify(report),new RegExp('PRIVATE_|sourceStreamId|'+a+'|'+b));
 assert.deepEqual(await readFile(file),before);
});
for(const [reason,stream] of [['null',null],['conflicting',b]] as const)test('withheld success preserves the same-turn followup of another call: '+reason,()=>{
 const failure=row(3,'tool.completed',a,'A');failure.event.outcome='failed';
 const next=row(5,'tool.started',a,'C');next.event.tool='write';
 const rows=[row(1,'tool.started',a,'B'),row(2,'tool.started',a,'A'),failure,
  row(4,'tool.completed',stream,'B'),next,row(6,'tool.completed',a,'C')];
 const {followups,outcomes}=analyzeRecordedSession(scope,rows);
 assert.deepEqual(outcomes.successFraction,{numerator:1,denominator:2});
 assert.deepEqual(followups,{basis:'same-recorded-turn',eligibleFailures:1,unattributedFailures:0,outOfOrderRequests:0,
  newRequests:1,sameTool:0,changedTool:1,unknownTool:0,reusedCallId:0,unmatchedFailures:0});
});

test('a withheld next request still prevents skipping ahead to a later call',()=>{
 const failure=row(2,'tool.completed',a,'A');failure.event.outcome='failed';
 const {followups}=analyzeRecordedSession(scope,[row(1,'tool.started',a,'A'),failure,
  row(3,'tool.started',a,'B'),row(4,'tool.completed',b,'B'),row(5,'tool.started',a,'C')]);
 assert.equal(followups.newRequests,0);assert.equal(followups.unmatchedFailures,1);
});

test('manual compare and its strict denominator withhold conflicting calls but still count observed results',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());
 const input={action:'compare',projectId:'p',sessionId:'s',otherSessionId:'t',provider:'codex',otherProvider:'codex',from:stamp(1),to:stamp(3)};
 for(const id of ['s','t']){
  for(const {event} of pair(a,id==='s'?b:a)){
   const outcome=id==='s'&&event.kind==='tool.completed'?'failed':event.outcome;
   store.append({...event,key:id+event.key,sessionId:id,outcome} as Observation,{...session,id});
  }
 }
 const workbench=new HistoryWorkbench(store,config('fixture'),'fixture',()=>{},()=>Date.parse(stamp(4)));
 const compare=()=>{
  const request={...input,expectedVersion:store.historyVersion()};
  return readAnalysisReport(workbench.replay(request),request).sessions;
 };
 const [conflict,valid]=compare();
 assert.equal(conflict.ambiguous,1);assert.equal(conflict.pairs,0);assert.equal(conflict.results,1);
 assert.equal(conflict.diagnostics?.outcomes.successFraction.denominator,0);assert.equal(conflict.diagnostics?.outcomes.excludedPairs,0);
 assert.equal(conflict.diagnostics?.density.bins[0].results,1);assert.equal(valid.diagnostics?.outcomes.successFraction.denominator,1);
 assert.doesNotMatch(JSON.stringify([conflict,valid]),new RegExp('PRIVATE_|sourceStreamId|'+a+'|'+b));
 store.append(row(3,'tool.completed',a).event as Observation,session);
 assert.equal(compare()[0].failureThenSuccessMarkers,0);
});

for(const provider of ['codex','claude'] as const)test('live stream stays private, rotates on reset and restart, and is never backfilled: '+provider,async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'stream-source-')),codex=path.join(root,'codex'),claude=path.join(root,'claude'),project=path.join(root,'project');
 const file=provider==='codex'?path.join(codex,'sessions','rollout-test.jsonl'):path.join(claude,'projects','fixture','test.jsonl');
 const settings=config(project),sessionId=provider==='codex'?'s':'claude:s';
 await mkdir(path.dirname(file),{recursive:true});await mkdir(project);
 const store=new Store(':memory:');
 const boot=()=>{
  const reader=new Collector(settings,store,()=>{},codex,claude,path.join(root,'inbox'));
  reader.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});return reader;
 };
 let reader=boot();
 t.after(async()=>{await reader.stop();store.close();await rm(root,{recursive:true,force:true});});
 const line=(v:unknown)=>JSON.stringify(v)+'\n';
 const header=line(provider==='codex'?{type:'session_meta',payload:{id:'s',cwd:project,timestamp:stamp(0)}}:
  {type:'user',sessionId:'s',cwd:project,timestamp:stamp(0),message:{content:'test'}});
 const tool=(id:string,n:number,result=false)=>line(provider==='codex'?{type:'response_item',timestamp:stamp(n),payload:result?
  {type:'function_call_output',call_id:id,output:'ok'}:{type:'function_call',name:'read_file',call_id:id,arguments:'{}'}}:
  {type:result?'user':'assistant',sessionId:'s',cwd:project,timestamp:stamp(n),message:{content:[result?
   {type:'tool_result',tool_use_id:id,content:'ok'}:{type:'tool_use',name:'Read',id,input:{}}]}});
 const events=()=>store.after(0).filter(e=>e.kind.startsWith('tool.'));
 await writeFile(file,header+tool('old',1));await reader.poll();
 assert.equal(events().length,1);assert.equal(events()[0].sourceStreamId,undefined);
 await appendFile(file,tool('live',2));await reader.poll();
 await appendFile(file,tool('live',3,true));await reader.poll();
 const first=events()[1].sourceStreamId;assert.ok(first&&/^[a-f0-9]{64}$/.test(first));assert.equal(events()[2].sourceStreamId,first);
 const page=new HistoryReader(store,settings,()=>Date.parse(stamp(10))).read(new URLSearchParams({projectId:'p',sessionId,from:stamp(0),to:stamp(10)}));
 assert.ok(page.records.some(r=>r.kind==='tool.completed'));
 const publicData={page,snapshot:snapshotObservationBoundary(reader.snapshot()),replay:store.after(0).map(publicObservation)};
 assert.doesNotMatch(JSON.stringify(publicData),new RegExp('sourceStreamId|'+first));
 await writeFile(file,header);await reader.poll();
 await appendFile(file,tool('reset',4));await reader.poll();
 const second=events().at(-1)!.sourceStreamId;assert.ok(second);assert.notEqual(second,first);
 await reader.stop();reader=boot();await reader.poll();
 await appendFile(file,tool('restart',5));await reader.poll();
 const third=events().at(-1)!.sourceStreamId;assert.ok(third);assert.notEqual(third,second);
 assert.deepEqual(events().map(e=>e.sourceStreamId),[undefined,first,first,second,third]);
 assert.ok(store.after(0).every(e=>e.kind.startsWith('tool.')||!Object.hasOwn(e,'sourceStreamId')));
});
