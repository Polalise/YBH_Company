import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observationSupport,sessionObservation} from '../shared/observation-support.ts';
import type {Session,Observation} from '../shared/contracts.ts';
const at='2026-10-28T10:00:00.000Z',later='2026-10-28T11:00:00.000Z';
const session:Session={id:'s',projectId:'p',provider:'claude',checkout:'F:/PRIVATE',version:'fixture',phase:'active',activity:'executing',summary:'SECRET',lastEventAt:at,lastObservedAt:later,activeTools:{tool:'executing'}};
const event=(kind:Observation['kind'],source:Observation['evidence']['source'],historical=true):Observation=>({
 key:'same',sessionId:'s',projectId:'p',kind,occurredAt:at,observedAt:later,activity:'neutral',summary:'SECRET',
 evidence:{source,file:'F:/PRIVATE/SECRET',lineOffset:0,historical},detail:{label:'SECRET',targets:[]},
});
test('support describes adapter paths independently of activation and provides isolated values',()=>{
 const rows=observationSupport();assert.equal(rows.length,25);
 assert.equal(rows.find(r=>r.provider==='codex'&&r.surface==='local-hook'&&r.signal==='permission-request')?.status,'unsupported');
 assert.equal(rows.find(r=>r.provider==='claude'&&r.surface==='local-hook'&&r.signal==='permission-request')?.status,'supported');
 assert(rows.filter(r=>r.provider==='work'&&r.signal!=='session-list').every(r=>r.status==='unsupported'));
 assert(rows.every(r=>r.verifiedAt===undefined&&r.runtimeVersion===undefined));
 rows[0].status='unknown';assert.equal(observationSupport()[0].status,'supported');
});
test('multiple sources and replay keep clocks separate without changing session or exposing bodies',()=>{
 const copy=structuredClone(session),events=[event('tool.started','claude'),event('permission.requested','hook')];
 const rows=sessionObservation(session,events);
 assert.equal(rows.length,2);assert(rows.every(r=>r.restoredOnly&&!r.lastLiveObservedAt&&r.coverage==='partial'));
 assert(rows.every(r=>r.lastOccurredAt===at&&r.lastObservedAt===later));
 assert.deepEqual(session,copy);assert(!/SECRET|PRIVATE|checkout|summary|targets/.test(JSON.stringify(rows)));
 assert.deepEqual(sessionObservation(session,[...events,...events]),rows);
 const live=sessionObservation(session,[...events,event('permission.requested','hook',false)]);
 assert.equal(live.find(r=>r.surface==='local-hook')?.lastLiveObservedAt,later);
 assert.equal(live.find(r=>r.surface==='local-log')?.lastLiveObservedAt,undefined);
});
test('foreign, malformed and unsupported signals do not manufacture evidence',()=>{
 const foreign={...event('tool.started','claude'),projectId:'other'};
 const malformed={...event('tool.started','claude'),observedAt:'invalid'};
 assert.deepEqual(sessionObservation(session,[foreign,malformed,event('tool.started','hook'),event('agent.progress','claude')]),[]);
 assert.deepEqual(sessionObservation({...session,provider:undefined},[event('tool.started','rollout')]),[]);
 assert.deepEqual(sessionObservation({...session,provider:'codex'},[event('permission.requested','hook')]),[]);
});
test('Work is catalog metadata and missing clocks never become now or zero',()=>{
 const rows=sessionObservation({...session,provider:'work',lastObservedAt:'invalid'},[]);
 assert.deepEqual(rows,[{surface:'desktop-catalog',signal:'session-list',basis:'metadata',coverage:'unknown',restoredOnly:false}]);
 assert.deepEqual(sessionObservation(session,[]),[]);
 const future={...event('tool.started','claude'),occurredAt:'2099-01-01T00:00:00.000Z'};
 assert.equal(sessionObservation(session,[future])[0].lastOccurredAt,future.occurredAt);
});
