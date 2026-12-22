import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observerHealth} from '../shared/observer-health.mjs';
import {diagnose,INPUT_LIMIT} from '../scripts/observer-doctor.mjs';
import {Readable} from 'node:stream';
import {spawnSync} from 'node:child_process';
const at='2026-11-01T00:00:00.000Z';
const base=()=>({projects:[],sessions:[],events:[],observer:{status:'watching',files:0,parseErrors:0,unsupported:0,hooks:{status:'disabled',accepted:0,rejected:0,pending:0}}});
const row=(historical:unknown)=>({sessionId:'s',observedAt:at,evidence:{source:'claude',historical},prompt:'DOCTOR_CANARY',error:'DOCTOR_CANARY'});
test('no-data never invents activity, success clocks or latency; legacy absence remains unknown',()=>{
 const report=observerHealth(base());assert.equal(report.local.state,'no-data');assert.equal(report.local.lastSuccessfulCheckAt,undefined);assert.equal(report.local.lastEventObservedAt,undefined);assert(!JSON.stringify(report).includes('latency'));assert.equal(report.hooks.state,'disabled');assert.equal(report.catalog.state,'not-configured');
 const input=base();(input.observer as any).parseErrors='DOCTOR_CANARY';assert.equal(observerHealth(input).local.parseErrors,null);
});
test('metadata, restored and live receipts are distinct and raw fields never leave diagnostics',()=>{
 const input=base();(input.sessions as any[]).push({id:'s',provider:'claude',checkout:'DOCTOR_CANARY'});
 assert.equal(observerHealth(input).local.state,'metadata-only');
 (input.events as any[]).push(row(true));let health=observerHealth(input);assert.equal(health.local.state,'restored-only');assert.equal(health.local.restoredRecords,1);assert.equal(health.local.liveRecords,0);assert.equal(health.local.lastEventObservedAt,at);
 (input.events as any[]).push(row(false));health=observerHealth(input);assert.equal(health.local.state,'records-present');assert.equal(health.local.liveRecords,1);assert.doesNotMatch(JSON.stringify(health),/DOCTOR_CANARY/);
});
test('errors preserve actual clocks and only fixed issue codes survive',()=>{
 const input=base();input.observer.status='error';(input.observer as any).error='DOCTOR_CANARY';
 const report=observerHealth(input,{issues:['storage-retry','DOCTOR_CANARY'],lastPollAttemptAt:at,lastSuccessfulCheckAt:'2026-10-31T00:00:00Z',lastPollCompletedAt:'invalid'});
 assert.deepEqual(report.local.issues,['storage-retry']);assert.equal(report.local.state,'error');assert.equal(report.local.lastSuccessfulCheckAt,'2026-10-31T00:00:00.000Z');assert.equal(report.local.lastPollCompletedAt,undefined);assert.doesNotMatch(JSON.stringify(report),/DOCTOR_CANARY/);
});
test('optional hooks and stale Work retain uncertainty without implying full observation',()=>{
 const input:any=base();input.projects=[{enabled:true,workProjectIds:['p']}];input.observer.hooks={status:'error',error:'DOCTOR_CANARY',accepted:0,rejected:2,pending:1,lastPollAt:at};input.observer.work={status:'unavailable',stale:true,sessions:3,lastSuccessAt:at,error:'DOCTOR_CANARY'};
 const report=observerHealth(input);assert.equal(report.hooks.state,'error');assert.deepEqual(report.hooks.issues,['hook-inbox-failed','rejected-packets']);assert.equal(report.hooks.lastPollAttemptAt,at);assert.equal(report.catalog.state,'stale');assert.equal(report.catalog.lastSuccessfulCheckAt,at);assert.doesNotMatch(JSON.stringify(report),/DOCTOR_CANARY/);
});
test('read-only report is deterministic and keeps the snapshot untouched',()=>{
 const input:any=base();input.observer.parseErrors=1;input.observer.unsupported=2;const before=structuredClone(input);
 assert.deepEqual(observerHealth(input),observerHealth(input));assert.deepEqual(input,before);assert.deepEqual(observerHealth(input).local.issues,['parse-errors','unsupported-records']);
});
test('doctor accepts explicit bounded stdin without inspecting environment',async()=>{
 const report=await diagnose(['--stdin'],Readable.from([JSON.stringify(base())]));assert.equal(report.local.state,'no-data');
 await assert.rejects(diagnose(['--stdin'],Readable.from([Buffer.alloc(INPUT_LIMIT+1)])),/limit/);
 await assert.rejects(diagnose([],Readable.from([])),/explicit/);
});
test('doctor failures expose fixed JSON only, never raw input, file paths or exception strings',()=>{
 const run=spawnSync(process.execPath,['scripts/observer-doctor.mjs','--stdin'],{input:'DOCTOR_CANARY broken {',encoding:'utf8',timeout:5000});assert.equal(run.status,1);assert.equal(run.stdout,'');assert.equal(JSON.parse(run.stderr).error,'diagnostic-input-invalid');assert.doesNotMatch(run.stderr,/DOCTOR_CANARY|SyntaxError|file:\/\//);
});

 test('completed-poll deltas are optional, bounded and distinct from cumulative counters',()=>{
  const input:any=base();input.observer.parseErrors=7;input.observer.unsupported=9;
  const legacy=observerHealth(input);assert.equal(Object.hasOwn(legacy.local,'lastCompletedPollParseErrors'),false);
  const health=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollParseErrors:2,lastCompletedPollUnsupported:0});
  assert.equal(health.local.lastCompletedPollParseErrors,2);assert.equal(health.local.lastCompletedPollUnsupported,0);assert.equal(health.local.parseErrors,7);assert.equal(health.local.unsupported,9);assert.equal(health.local.state,legacy.local.state);assert.deepEqual(health.local.issues,legacy.local.issues);assert.equal(health.local.lastSuccessfulCheckAt,undefined);
  input.observer.health=health;assert.deepEqual(observerHealth(input),health);
 });
 test('invalid or unpaired completed-poll counts remain unknown rather than healthy zero',()=>{
  const input:any=base();input.observer.parseErrors=3;input.observer.unsupported=3;
  for(const value of [-1,0.5,4,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'DOCTOR_CANARY',{secret:'DOCTOR_CANARY'},null]){
   const h=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollParseErrors:value,lastCompletedPollUnsupported:value});assert.equal(h.local.lastCompletedPollParseErrors,null);assert.equal(h.local.lastCompletedPollUnsupported,null);assert.doesNotMatch(JSON.stringify(h),/DOCTOR_CANARY/);
  }
  assert.equal(observerHealth(input,{lastCompletedPollParseErrors:0}).local.lastCompletedPollParseErrors,null);
 });
 test('doctor preserves only valid completed-poll diagnostics and never mutates explicit input',async()=>{
  const input:any=base();input.observer.parseErrors=3;input.observer.health=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollParseErrors:1,lastCompletedPollUnsupported:0});input.observer.health.local.path='DOCTOR_CANARY';const before=structuredClone(input);
  const report=await diagnose(['--stdin'],Readable.from([JSON.stringify(input)]));assert.equal(report.local.lastCompletedPollParseErrors,1);assert.equal(report.local.lastCompletedPollUnsupported,0);assert.doesNotMatch(JSON.stringify(report),/DOCTOR_CANARY/);assert.deepEqual(input,before);
 });

 test('duration is optional and requires a valid completion clock without changing existing health semantics',()=>{
  const input:any=base(),before=observerHealth(input);assert.equal(Object.hasOwn(before.local,'lastCompletedPollDurationMs'),false);
  for(const value of [0,1,123,Number.MAX_SAFE_INTEGER]){const report=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollDurationMs:value});assert.equal(report.local.lastCompletedPollDurationMs,value);assert.equal(report.local.state,before.local.state);assert.deepEqual(report.local.issues,before.local.issues);assert.equal(report.local.lastSuccessfulCheckAt,undefined);}
  for(const value of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,null,'DURATION_CANARY',{error:'DURATION_CANARY'}]){const report=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollDurationMs:value});assert.equal(report.local.lastCompletedPollDurationMs,null);assert.doesNotMatch(JSON.stringify(report),/DURATION_CANARY/);}
  assert.equal(observerHealth(input,{lastCompletedPollDurationMs:0}).local.lastCompletedPollDurationMs,null);
 });
 test('explicit doctor round-trips duration without wall-clock inference or private data',async()=>{
  const input:any=base();input.observer.health=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollDurationMs:37});input.observer.health.local.durationSource='DURATION_CANARY';const before=structuredClone(input);const report=await diagnose(['--stdin'],Readable.from([JSON.stringify(input)]));assert.equal(report.local.lastCompletedPollDurationMs,37);assert.deepEqual(input,before);assert.doesNotMatch(JSON.stringify(report),/DURATION_CANARY/);
 });

const liveReceiptSnapshot=()=>({...base(),lastSeq:3,sessions:[{id:'s',provider:'claude',projectId:'p'}],events:[{sessionId:'s',projectId:'p',seq:1,observedAt:'2026-11-01T00:00:01Z',occurredAt:'2099-01-01T00:00:00Z',evidence:{source:'claude',historical:false}},{sessionId:'s',projectId:'p',seq:2,observedAt:'2026-11-01T00:00:02Z',evidence:{source:'claude',historical:false}},{sessionId:'s',projectId:'p',seq:3,observedAt:'2026-11-02T00:00:00Z',evidence:{source:'claude',historical:true}}]});
 test('bounded live receipt follows validated storage order and excludes later restored timestamps without using occurredAt',()=>{
  const input=liveReceiptSnapshot(),before=structuredClone(input),health=observerHealth(input);assert.equal(health.local.lastLiveEventObservedAt,'2026-11-01T00:00:02.000Z');assert.equal(health.local.lastEventObservedAt,'2026-11-02T00:00:00.000Z');assert.deepEqual(input,before);const withoutOrder=observerHealth({...input,lastSeq:undefined});const {lastLiveEventObservedAt,lastLiveReceiptStatus,...existing}=health.local;const {lastLiveReceiptStatus:missingOrderStatus,...withoutOrderFields}=withoutOrder.local;assert.equal(lastLiveReceiptStatus,'available');assert.equal(missingOrderStatus,'invalid-snapshot-sequence');assert.deepEqual(existing,withoutOrderFields);input.events.reverse();assert.equal(observerHealth(input).local.lastLiveEventObservedAt,health.local.lastLiveEventObservedAt);
 });
 test('historical ambiguity, foreign projects, Work, Hooks and unselected sessions never create a live receipt',()=>{
  for(const flag of [undefined,null,true,'false',0]){const input:any=liveReceiptSnapshot();input.events=[{...input.events[0],evidence:{source:'claude',historical:flag}}];assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);}
  for(const patch of [{sessionId:'other'},{projectId:'other'},{evidence:{source:'hook',historical:false}},{evidence:{source:'rollout',historical:false}}]){const input:any=liveReceiptSnapshot();input.events=[{...input.events[0],...patch}];assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);}
  for(const provider of ['work',undefined]){const input:any=liveReceiptSnapshot();input.sessions[0].provider=provider;assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);}
 });
 test('unknown ordering, damaged UTC and receipt clock reversal never become a fabricated recent timestamp',()=>{
  for(const seq of [undefined,0,-1,0.5,NaN,4,Number.MAX_SAFE_INTEGER+1]){const input:any=liveReceiptSnapshot();input.events=[{...input.events[0],seq}];assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);}
  for(const lastSeq of [undefined,-1,NaN,Number.MAX_SAFE_INTEGER+1]){const input:any=liveReceiptSnapshot();input.lastSeq=lastSeq;assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);}
  for(const value of [undefined,'LIVE_RECEIPT_CANARY','2026-02-30T00:00:00Z','2026-11-01T00:00:01+09:00']){const input:any=liveReceiptSnapshot();input.events[1].observedAt=value;assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);}
  const reversed:any=liveReceiptSnapshot();reversed.events[1].observedAt='2026-10-31T00:00:00Z';assert.equal(observerHealth(reversed).local.lastLiveEventObservedAt,undefined);const duplicate:any=liveReceiptSnapshot();duplicate.events[1].seq=1;assert.equal(observerHealth(duplicate).local.lastLiveEventObservedAt,undefined);const owners=liveReceiptSnapshot();owners.sessions.push({...owners.sessions[0]});assert.equal(observerHealth(owners).local.lastLiveEventObservedAt,undefined);
 });
 test('doctor derives receipt from bounded events and ignores a health-provided clock or private fields',async()=>{
  const input:any=liveReceiptSnapshot();input.observer.health={local:{lastLiveEventObservedAt:'2099-01-01T00:00:00Z',raw:'LIVE_RECEIPT_CANARY'}};const before=structuredClone(input),report=await diagnose(['--stdin'],Readable.from([JSON.stringify(input)]));assert.equal(report.local.lastLiveEventObservedAt,'2026-11-01T00:00:02.000Z');assert.doesNotMatch(JSON.stringify(report),/LIVE_RECEIPT_CANARY|2099/);assert.deepEqual(input,before);input.events=[];assert.equal(observerHealth(input).local.lastLiveEventObservedAt,undefined);
 });

test('doctor counts unclassified sessions apart from local sessions without copying their identifiers',async()=>{
 const run=async(sessions:unknown[],health?:unknown)=>{const input:any=base();input.sessions=sessions;if(health)input.observer.health=health;return diagnose(['--stdin'],Readable.from([JSON.stringify(input)]));};
 const only:any=await run([{id:'DOCTOR_CANARY',provider:'DOCTOR_CANARY'},{id:'b'}]);
 assert.equal(only.schema,'ybh-observer-health/v1');assert.equal(only.local.state,'unknown');assert.equal(only.local.sessions,0);assert.equal(only.local.unclassifiedSessions,2);assert.doesNotMatch(JSON.stringify(only),/DOCTOR_CANARY/);
 const mixed:any=await run([{id:'a',provider:'codex'},{id:'w',provider:'work'},{id:'x'},null],{local:{unclassifiedSessions:99}});
 assert.equal(mixed.local.sessions,1);assert.equal(mixed.local.unclassifiedSessions,1);assert.equal(mixed.local.state,'metadata-only');
 const none:any=await run([{id:'w',provider:'work'}]);assert.equal(none.local.state,'no-data');assert.equal(none.local.unclassifiedSessions,0);
});
