import {test} from 'node:test';import assert from 'node:assert/strict';
import {observerHealth} from '../shared/observer-health.mjs';
import {diagnose} from '../scripts/observer-doctor.mjs';
import {Readable} from 'node:stream';
import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {ObserverHealthPanel} from '../src/ObserverHealthPanel.tsx';
const snapshot=(sessions:unknown[])=>({projects:[],sessions,events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:0,unsupported:0,health:{local:{}}}});
test('unknown-only sessions never establish local provider metadata',()=>{
 for(const provider of [undefined,null,'CODEX','future-provider',{},['codex']]){
 const report=observerHealth(snapshot([{id:'unknown',provider,private:'HEALTH_IDENTITY_CANARY'}]));
 assert.equal(report.local.state,'unknown');assert.equal(report.local.sessions,0);assert.equal(report.local.unclassifiedSessions,1);
 assert.equal(report.local.lastSuccessfulCheckAt,undefined);assert.doesNotMatch(JSON.stringify(report),/HEALTH_IDENTITY_CANARY|future-provider/);
 }
});
test('known local, Work and unclassified counts stay separate without inferring source',()=>{
 const input=snapshot([{id:'c',provider:'codex'},{id:'a',provider:'claude'},{id:'w',provider:'work'},{id:'u'},null,[]]);
 const before=structuredClone(input),report=observerHealth(input);
 assert.equal(report.local.state,'metadata-only');assert.equal(report.local.sessions,2);assert.equal(report.local.unclassifiedSessions,1);assert.deepEqual(input,before);
 assert.equal(observerHealth(snapshot([{id:'w',provider:'work'}])).local.state,'no-data');
 assert.equal(observerHealth(snapshot([])).local.unclassifiedSessions,0);
});
test('poll error and starting remain explicit despite unclassified records',()=>{
 for(const state of ['starting','error']){const input=snapshot([{id:'u'}]);input.observer.status=state;assert.equal(observerHealth(input).local.state,state);}
});
test('doctor and shared panel retain an explicit unclassified count without raw values',async()=>{
 const input=snapshot([{id:'u',provider:'HEALTH_IDENTITY_CANARY'}]),report=await diagnose(['--stdin'],Readable.from([JSON.stringify(input)]));
 assert.equal(report.local.unclassifiedSessions,1);assert.equal(report.local.state,'unknown');
 const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input as any}));
 assert.match(html,/공급자 미확인 세션/);assert.doesNotMatch(html,/HEALTH_IDENTITY_CANARY/);
 assert.deepEqual(observerHealth({...input,observer:{...input.observer,health:report}}),report);
});