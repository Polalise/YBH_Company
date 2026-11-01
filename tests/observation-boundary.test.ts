import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicSupport,publicSessionObservation,snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {observationSupport} from '../shared/observation-support.ts';
const at='2026-10-31T00:00:00.000Z';
const row={surface:'local-hook',signal:'session-end',basis:'explicit',coverage:'partial',restoredOnly:false,lastOccurredAt:at,lastObservedAt:at,lastLiveObservedAt:at};
const privateFields={prompt:'CANARY_PROMPT',reasoning:'CANARY_PRIVATE_REASONING',token:'CANARY_AUTH',rawToolOutput:'CANARY_TOOL',config:{secret:'CANARY_CONFIG'},error:'CANARY_ERROR',file:'CANARY_PATH',runtimeVersion:'CANARY_VERSION',verifiedAt:at};
test('U001 boundary copies only fixed public metadata and never upgrades support verification',()=>{
 const support=observationSupport().map(r=>({...r,...privateFields}));
 assert.deepEqual(publicSupport(support),observationSupport());
 assert.equal(publicSupport([...support,...support]).length,25);
 assert.equal(publicSupport(Array.from({length:1000},()=>support[0])).length,1);
 const invalid={...support[0],status:'supported',reasonCode:'unverified-path'};
 assert.deepEqual(publicSupport([invalid]),[]);
 assert.deepEqual(publicSupport(null),[]);
});
test('session metadata excludes arbitrary data, invalid paths, clocks and unbounded duplicates',()=>{
 const clean=publicSessionObservation([{...row,...privateFields}], 'claude');
 assert.deepEqual(clean,[row]); assert.doesNotMatch(JSON.stringify(clean),/CANARY/);
 assert.equal(publicSessionObservation(Array(1000).fill(row),'claude').length,1);
 for(const patch of [{surface:'remote-hook'},{signal:'tool'},{basis:'complete'},{coverage:'complete'},{restoredOnly:'false'}])assert.deepEqual(publicSessionObservation([{...row,...patch}],'claude'),[]);
 assert.deepEqual(publicSessionObservation([row],'work'),[]);
 assert.equal(publicSessionObservation([{...row,lastObservedAt:'2026-02-30T00:00:00Z'}],'claude')[0].lastObservedAt,undefined);
 assert.equal(publicSessionObservation([{...row,restoredOnly:true}],'claude')[0].lastLiveObservedAt,undefined);
});
test('snapshot U001 projection is immutable, idempotent and compatible with absent legacy metadata',()=>{
 const snapshot={observer:{support:observationSupport().map(r=>({...r,...privateFields}))},sessions:[{provider:'claude',observation:[{...row,...privateFields}]}],lastSeq:4};
 const before=structuredClone(snapshot),clean=snapshotObservationBoundary(snapshot);
 assert.deepEqual(snapshot,before); assert.doesNotMatch(JSON.stringify(clean),/CANARY/);
 assert.deepEqual(snapshotObservationBoundary(clean),clean);
 const old={observer:{status:'watching'},sessions:[{id:'old'}],lastSeq:4};assert.deepEqual(snapshotObservationBoundary(old),old);
});
test('object coercion cannot leak metadata and incomplete clocks cannot invent live receipts',()=>{
 const forged={toString:()=> 'local-hook',toJSON:()=> 'CANARY_COERCION'};
 assert.deepEqual(publicSessionObservation([{...row,surface:forged}],'claude'),[]);
 assert.deepEqual(publicSupport([{...observationSupport()[0],provider:{toString:()=> 'codex',toJSON:()=> 'CANARY_COERCION'}}]),[]);
 for(const lastObservedAt of [undefined,'bad','2026-10-30T00:00:00Z'])assert.equal(publicSessionObservation([{...row,lastObservedAt}],'claude')[0].lastLiveObservedAt,undefined);
 const work=publicSessionObservation([{...row,surface:'desktop-catalog',signal:'session-list'}],'work')[0];
 assert.equal(work.basis,'metadata');assert.equal(work.coverage,'unknown');assert.equal(work.lastOccurredAt,undefined);assert.equal(work.lastLiveObservedAt,undefined);
});
test('malformed snapshot envelopes fail closed while valid legacy envelopes remain readable',()=>{
 for(const snapshot of [null,[],{}, {sessions:'CANARY',lastSeq:1},{sessions:[null],lastSeq:1},{sessions:[['CANARY']],lastSeq:1},{sessions:[],lastSeq:-1},{sessions:[],lastSeq:1.5},{sessions:[],lastSeq:1,observer:'CANARY'}])assert.throws(()=>snapshotObservationBoundary(snapshot),/Unsupported snapshot/);
 const legacy={sessions:[{id:'old'}],lastSeq:0};assert.deepEqual(snapshotObservationBoundary(legacy),legacy);
 const malformed={sessions:[{provider:'claude',observation:{secret:'CANARY'}}],lastSeq:1,observer:{support:'CANARY'}};
 assert.deepEqual(snapshotObservationBoundary(malformed),{sessions:[{provider:'claude',observation:[]}],lastSeq:1,observer:{support:[]}});
});
test('U004 public health is rebuilt, bounded and idempotent without raw values or invented counters',()=>{
 const raw={schema:'ybh-observer-health/v1',scope:'bounded-observation-metadata',local:{state:'completed',records:999999,issues:['storage-retry',...Array(1000).fill('HEALTH_SECRET')],lastSuccessfulCheckAt:'HEALTH_SECRET',error:'HEALTH_SECRET'},hooks:{prompt:'HEALTH_SECRET'},catalog:{config:{secret:'HEALTH_SECRET'}},raw:'HEALTH_SECRET'};
 const input:any={projects:[],sessions:[],events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:0,unsupported:0,health:raw}};
 const before=structuredClone(input),clean=snapshotObservationBoundary(input);
 assert.equal(clean.observer.health.local.state,'no-data');assert.equal(clean.observer.health.local.records,0);assert.deepEqual(clean.observer.health.local.issues,['storage-retry']);assert.equal(clean.observer.health.local.lastSuccessfulCheckAt,undefined);assert.equal(clean.observer.health.limitations.length,4);
 assert.doesNotMatch(JSON.stringify(clean),/HEALTH_SECRET|completed|999999/);assert.deepEqual(input,before);assert.deepEqual(snapshotObservationBoundary(clean),clean);
});
test('unknown or damaged health schemas are omitted and absent legacy health stays absent',()=>{
 const base:any={sessions:[],events:[],lastSeq:0,observer:{status:'watching'}};
 assert.equal(Object.hasOwn(snapshotObservationBoundary(base).observer,'health'),false);
 for(const health of [null,'HEALTH_SECRET',[],{schema:'v999',raw:'HEALTH_SECRET'},{schema:'ybh-observer-health/v1',scope:'bounded-observation-metadata',local:null,hooks:{},catalog:{}}]){
  const value=snapshotObservationBoundary({...base,observer:{...base.observer,health}});assert.equal(value.observer.health,undefined);assert.doesNotMatch(JSON.stringify(value),/HEALTH_SECRET|v999/);
 }
});
test('valid U004 clocks and status semantics survive transport while issue inspection stays bounded',async()=>{
 const {observerHealth}=await import('../shared/observer-health.mjs');
 const source:any={projects:[{enabled:true,workProjectIds:['fixture']}],sessions:[],events:[],lastSeq:0,observer:{status:'error',files:0,parseErrors:1,unsupported:2,hooks:{status:'error',accepted:1,rejected:2,pending:3,lastPollAt:at},work:{status:'unavailable',stale:true,sessions:1,lastSuccessAt:at}}};
 const health=observerHealth(source,{issues:['storage-retry'],lastPollAttemptAt:at,lastPollCompletedAt:at,lastSuccessfulCheckAt:'2026-10-30T00:00:00Z'});source.observer.health=health;
 assert.deepEqual(snapshotObservationBoundary(source).observer.health,health);
 const bounded:any={projects:[],sessions:[],events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:0,unsupported:0,health:{schema:'ybh-observer-health/v1',scope:'bounded-observation-metadata',local:{issues:[...Array(16).fill('ignored'),'storage-retry']},hooks:{},catalog:{}}}};
 assert.deepEqual(snapshotObservationBoundary(bounded).observer.health.local.issues,[]);
 const missingArrays={...bounded,events:undefined};assert.doesNotThrow(()=>snapshotObservationBoundary(missingArrays));assert.equal(snapshotObservationBoundary(missingArrays).observer.health,undefined);
});

 test('completed-poll diagnostics are whitelisted, coherent and idempotent at the public boundary',async()=>{
  const {observerHealth}=await import('../shared/observer-health.mjs');const input:any={projects:[],sessions:[],events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:4,unsupported:2}};
  input.observer.health=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollParseErrors:1,lastCompletedPollUnsupported:0});Object.assign(input.observer.health.local,{raw:'POLL_CANARY',config:{path:'POLL_CANARY'}});const before=structuredClone(input),clean=snapshotObservationBoundary(input);assert.equal(clean.observer.health.local.lastCompletedPollParseErrors,1);assert.equal(clean.observer.health.local.lastCompletedPollUnsupported,0);assert.doesNotMatch(JSON.stringify(clean),/POLL_CANARY/);assert.deepEqual(snapshotObservationBoundary(clean),clean);assert.deepEqual(input,before);
  input.observer.health.local.lastCompletedPollParseErrors='POLL_CANARY';assert.equal(snapshotObservationBoundary(input).observer.health.local.lastCompletedPollParseErrors,null);
 });

 test('duration numeric whitelist is idempotent and never infers a measurement for legacy data',async()=>{
  const {observerHealth}=await import('../shared/observer-health.mjs');const input:any={projects:[],sessions:[],events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:0,unsupported:0}};input.observer.health=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollDurationMs:12});input.observer.health.local.rawDuration='DURATION_CANARY';const before=structuredClone(input),clean=snapshotObservationBoundary(input);assert.equal(clean.observer.health.local.lastCompletedPollDurationMs,12);assert.deepEqual(snapshotObservationBoundary(clean),clean);assert.deepEqual(input,before);assert.doesNotMatch(JSON.stringify(clean),/DURATION_CANARY/);input.observer.health.local.lastCompletedPollDurationMs='DURATION_CANARY';assert.equal(snapshotObservationBoundary(input).observer.health.local.lastCompletedPollDurationMs,null);
 });

 test('public health derives live receipts instead of forwarding arbitrary health clocks',async()=>{
  const {observerHealth}=await import('../shared/observer-health.mjs');const input:any={projects:[],sessions:[{id:'s',projectId:'p',provider:'claude'}],events:[{sessionId:'s',projectId:'p',seq:1,observedAt:at,evidence:{source:'claude',historical:false}}],lastSeq:1,observer:{status:'watching',files:1,parseErrors:0,unsupported:0}};input.observer.health=observerHealth(input);input.observer.health.local.lastLiveEventObservedAt='LIVE_BOUNDARY_CANARY';const before=structuredClone(input),clean=snapshotObservationBoundary(input);assert.equal(clean.observer.health.local.lastLiveEventObservedAt,at);assert.doesNotMatch(JSON.stringify(clean.observer.health),/LIVE_BOUNDARY_CANARY/);assert.deepEqual(snapshotObservationBoundary(clean),clean);assert.deepEqual(input,before);input.events=[];assert.equal(snapshotObservationBoundary(input).observer.health.local.lastLiveEventObservedAt,undefined);
 });
