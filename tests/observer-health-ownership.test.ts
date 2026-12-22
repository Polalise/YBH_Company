import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observerHealth} from '../shared/observer-health.mjs';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
const at='2026-11-08T12:00:00.000Z',later='2026-11-08T13:00:00.000Z';
const snapshot=():any=>({lastSeq:3,projects:[],sessions:[{id:'s',projectId:'p',provider:'claude'}],events:[],observer:{status:'watching',files:1,parseErrors:0,unsupported:0}});
const event=(extra:any={})=>({seq:1,sessionId:'s',projectId:'p',observedAt:at,evidence:{source:'claude',historical:false},...extra});

test('ambiguous owner IDs fail closed independently of session order or provider',()=>{
 for(const duplicate of [{id:'s',projectId:'other',provider:'claude'},{id:'s',projectId:'p',provider:'codex'},{id:'s',projectId:'p',provider:'work'},{id:'s',projectId:'p',provider:'future'},{id:'s',projectId:'p',provider:'claude'}]){
  for(const reverse of [false,true]){
   const input=snapshot();input.sessions.push(duplicate);if(reverse)input.sessions.reverse();input.events=[event()];
   input.observer.health=observerHealth(input);
   const before=structuredClone(input),local=observerHealth(input).local;
   assert.equal(local.records,0);assert.equal(local.liveRecords,0);assert.equal(local.state,'metadata-only');
   assert.equal(local.lastEventObservedAt,undefined);assert.equal(local.lastLiveEventObservedAt,undefined);
   assert.equal(snapshotObservationBoundary(input).observer.health.local.records,0);
   assert.deepEqual(input,before);
  }
 }
});

test('ambiguous owners do not remove unrelated unique owner records',()=>{
 const input=snapshot();input.sessions.push({id:'s',projectId:'other',provider:'claude'},{id:'unique',projectId:'p',provider:'claude'});
 input.events=[event(),event({seq:2,sessionId:'unique'})];
 const local=observerHealth(input).local;assert.equal(local.records,1);assert.equal(local.lastEventObservedAt,at);
 assert.equal(local.lastLiveEventObservedAt,undefined);
});

test('foreign project or provider records cannot change local health counts, state or clocks',()=>{
 for(const extra of [{projectId:'other'},{evidence:{source:'rollout',historical:false}},{sessionId:'other'}]){
  const input=snapshot();input.events=[event({...extra,observedAt:later,prompt:'OWNERSHIP_CANARY',path:'F:/OWNERSHIP_CANARY'})];
  const before=structuredClone(input),local=observerHealth(input).local;
  assert.equal(local.state,'metadata-only');assert.equal(local.records,0);assert.equal(local.liveRecords,0);assert.equal(local.restoredRecords,0);
  assert.equal(local.lastEventObservedAt,undefined);assert.equal(local.lastLiveEventObservedAt,undefined);
  assert.deepEqual(input,before);assert.doesNotMatch(JSON.stringify(local),/OWNERSHIP_CANARY/);
 }
});
test('mixed sources retain only the selected owner records and their actual latest receipt',()=>{
 const input=snapshot();input.events=[event({evidence:{source:'claude',historical:true}}),event({seq:2,projectId:'other',observedAt:later}),event({seq:3,evidence:{source:'rollout',historical:false},observedAt:later})];
 const local=observerHealth(input).local;
 assert.equal(local.state,'restored-only');assert.equal(local.records,1);assert.equal(local.restoredRecords,1);assert.equal(local.liveRecords,0);assert.equal(local.lastEventObservedAt,at);
 input.events.push(event({seq:4}));input.lastSeq=4;
 const live=observerHealth(input).local;assert.equal(live.records,2);assert.equal(live.liveRecords,1);assert.equal(live.state,'records-present');assert.equal(live.lastLiveEventObservedAt,at);
});
test('Codex uses rollout; Work and unknown providers cannot supply local record evidence',()=>{
 for(const provider of ['codex','work',undefined,'future']){
  const input=snapshot();input.sessions[0].provider=provider;input.events=[event()];
  assert.equal(observerHealth(input).local.records,0);
 }
 const input=snapshot();input.sessions[0].provider='codex';input.events=[event({evidence:{source:'rollout',historical:false}})];
 assert.equal(observerHealth(input).local.records,1);assert.equal(observerHealth(input).local.liveRecords,1);
});
test('legacy snapshots with matching absent project IDs keep their bounded record counts',()=>{
 const input=snapshot();delete input.sessions[0].projectId;const record=event();delete record.projectId;input.events=[record];
 assert.equal(observerHealth(input).local.records,1);
 input.events=[event()];assert.equal(observerHealth(input).local.records,0);
});
test('public health rebuilding rejects foreign counts while preserving valid telemetry and allowlists',()=>{
 const input=snapshot();input.events=[event({projectId:'other',observedAt:later})];
 input.observer.health=observerHealth(input,{lastPollCompletedAt:at,lastCompletedPollDurationMs:5});
 input.observer.health.local.raw='OWNERSHIP_CANARY';
 const report=snapshotObservationBoundary(input).observer.health;
 assert.equal(report.local.records,0);assert.equal(report.local.state,'metadata-only');assert.equal(report.local.lastEventObservedAt,undefined);assert.equal(report.local.lastCompletedPollDurationMs,5);
 assert.doesNotMatch(JSON.stringify(report),/OWNERSHIP_CANARY/);
});

test('local session totals count confirmed Codex and Claude only; unclassified-only snapshots stay unknown',()=>{
 for(const provider of [undefined,null,'future',7]){
  const input=snapshot();input.sessions=[{id:'UNCLASSIFIED_CANARY',projectId:'p',provider}];
  const before=structuredClone(input),local=observerHealth(input).local;
  assert.equal(local.state,'unknown');assert.equal(local.sessions,0);assert.equal(local.records,0);
  assert.doesNotMatch(JSON.stringify(local),/UNCLASSIFIED_CANARY/);assert.deepEqual(input,before);
 }
 const mixed=snapshot();mixed.sessions.push({id:'c',provider:'codex'},{id:'w',provider:'work'},{id:'x',provider:'future'});
 assert.equal(observerHealth(mixed).local.sessions,2);assert.equal(observerHealth(mixed).local.state,'metadata-only');
 const work=snapshot();work.sessions=[{id:'w',provider:'work'}];
 assert.equal(observerHealth(work).local.state,'no-data');assert.equal(observerHealth(work).local.sessions,0);
 for(const [status,state] of [['error','error'],['starting','starting']]){const input=snapshot();input.sessions[0].provider='future';input.observer.status=status;assert.equal(observerHealth(input).local.state,state);}
});
test('the public v1 report keeps its fields: the unclassified count is not published',()=>{
 const input=snapshot();input.sessions=[{id:'x',provider:'future'}];input.observer.health=observerHealth(input);input.observer.health.local.unclassifiedSessions=99;
 const local=snapshotObservationBoundary(input).observer.health.local;
 assert.equal(local.state,'unknown');assert.equal(Object.hasOwn(local,'unclassifiedSessions'),false);
});
