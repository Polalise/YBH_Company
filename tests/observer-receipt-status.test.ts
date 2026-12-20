import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {observerHealth} from '../shared/observer-health.mjs';
import {publicObserverHealth,snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {diagnose} from '../scripts/observer-doctor.mjs';
const at='2026-11-09T01:00:00.000Z',later='2026-11-09T01:00:01.000Z';
const row=(extra:any={})=>({seq:1,sessionId:'s',projectId:'p',observedAt:at,evidence:{source:'claude',historical:false},...extra});
const input=():any=>({lastSeq:5,projects:[],sessions:[{id:'s',projectId:'p',provider:'claude'}],events:[row()],observer:{status:'watching',files:1,parseErrors:0,unsupported:0}});
const local=(value:any)=>observerHealth(value).local;

test('available receipt and explicit no-eligible status retain prior timestamp semantics',()=>{
 const value=input();assert.equal(local(value).lastLiveReceiptStatus,'available');assert.equal(local(value).lastLiveEventObservedAt,at);
 for(const events of [[],[row({evidence:{source:'claude',historical:true}})],[row({evidence:{source:'claude'}})],[row({evidence:{source:'hook',historical:false}})],[row({projectId:'other'})]]){
  value.events=events;assert.equal(local(value).lastLiveReceiptStatus,'no-eligible-records');assert.equal(local(value).lastLiveEventObservedAt,undefined);
 }
 value.events=[row()];delete value.sessions[0].projectId;delete value.events[0].projectId;
 assert.equal(local(value).records,1);assert.equal(local(value).lastLiveReceiptStatus,'no-eligible-records');
});
test('snapshot and eligible record sequence failures have distinct fixed reasons',()=>{
 for(const lastSeq of [undefined,null,-1,1.5,'CANARY',Infinity]){const value=input();value.lastSeq=lastSeq;assert.equal(local(value).lastLiveReceiptStatus,'invalid-snapshot-sequence');assert.equal(local(value).lastLiveEventObservedAt,undefined);}
 for(const seq of [undefined,null,0,-1,1.5,6,'CANARY',Infinity]){const value=input();value.events=[row({seq})];assert.equal(local(value).lastLiveReceiptStatus,'invalid-record-sequence');assert.equal(local(value).lastLiveEventObservedAt,undefined);}
});
test('invalid UTC, duplicate sequence and reversed receipts explain exclusion without claiming skew',()=>{
 const value=input();
 for(const observedAt of [undefined,null,'CANARY','2026-11-09','2026-02-30T00:00:00Z','2026-11-09T01:00:00+00:00']){value.events=[row({observedAt})];assert.equal(local(value).lastLiveReceiptStatus,'invalid-receipt-time');}
 value.events=[row(),row({observedAt:later})];assert.equal(local(value).lastLiveReceiptStatus,'duplicate-record-sequence');
 value.events=[row({observedAt:later}),row({seq:2})];assert.equal(local(value).lastLiveReceiptStatus,'receipt-order-reversed');
 const before=structuredClone(value);value.events.reverse();assert.equal(local(value).lastLiveReceiptStatus,'receipt-order-reversed');value.events.reverse();assert.deepEqual(value,before);
 assert.equal(local(value).lastLiveEventObservedAt,undefined);assert.equal(local(value).state,'records-present');assert.deepEqual(local(value).issues,[]);
});
test('ambiguous ownership has priority without exposing identities or changing record rules',()=>{
 const value=input();value.sessions.push({id:'s',projectId:'CANARY',provider:'work'});value.events=[row({seq:-1,observedAt:'CANARY'})];const before=structuredClone(value),report=local(value);
 assert.equal(report.lastLiveReceiptStatus,'ambiguous-owner');assert.equal(report.records,0);assert.equal(report.lastLiveEventObservedAt,undefined);assert.deepEqual(value,before);assert.doesNotMatch(JSON.stringify(report),/CANARY/);
});
test('reason priority is deterministic across mixed malformed events and array order',()=>{
 const value=input();value.events=[row({observedAt:'CANARY'}),row({seq:0})];
 for(let i=0;i<2;i++){assert.equal(local(value).lastLiveReceiptStatus,'invalid-record-sequence');value.events.reverse();}
 value.events=[row({seq:1,observedAt:later}),row({seq:2}),row({seq:2})];
 assert.equal(local(value).lastLiveReceiptStatus,'duplicate-record-sequence');
});
test('forged diagnostic fields are recomputed in public reports and JSON without raw input',async()=>{
 const value=input();value.events=[row({seq:2}),row({observedAt:later})];value.observer.health=observerHealth(value);
 value.observer.health.local.lastLiveReceiptStatus='CANARY';value.observer.health.local.lastLiveEventObservedAt=later;value.observer.health.local.reason='CANARY';const before=structuredClone(value);
 for(const report of [publicObserverHealth(value),snapshotObservationBoundary(value).observer.health,await diagnose(['--stdin'],Readable.from([JSON.stringify(value)]))]){
  assert.equal(report.local.lastLiveReceiptStatus,'receipt-order-reversed');assert.equal(report.local.lastLiveEventObservedAt,undefined);assert.doesNotMatch(JSON.stringify(report),/CANARY/);
 }
 assert.deepEqual(value,before);
});
test('occurrence fallback and wall clocks do not participate in receipt validation',()=>{
 const value=input();const expected=local(value);
 for(const occurredAt of [undefined,'CANARY','2999-01-01T00:00:00Z']){value.events[0].occurredAt=occurredAt;assert.deepEqual(local(value),expected);}
});
