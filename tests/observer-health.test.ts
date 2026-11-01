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
