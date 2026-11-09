import {test} from 'node:test';import assert from 'node:assert/strict';
import type {Observation,Session} from '../shared/contracts.ts';
import {scopedSessionObservations} from '../src/session-event-scope.ts';
const owner=(patch:Partial<Session>={}):Session=>({id:'s',provider:'codex',projectId:'p',checkout:'',version:'fixture',phase:'unknown',activity:'neutral',summary:'',lastEventAt:'2026-11-09T00:00:00Z',lastObservedAt:'2026-11-09T00:00:00Z',activeTools:{},...patch});
const event=(patch:Partial<Observation&{seq:number}>={}):Observation&{seq:number}=>({seq:1,key:'e',sessionId:'s',projectId:'p',kind:'tool.started',activity:'neutral',summary:'fixture',occurredAt:'2026-11-09T00:00:00Z',observedAt:'2026-11-09T00:00:00Z',evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:true},...patch});
test('timeline/search subset requires one explicit provider and exact current project/source',()=>{
 const good=event();for(const patch of [{projectId:'foreign'},{sessionId:'foreign'},{evidence:{source:'claude',file:'fixture',lineOffset:0,historical:true}}])assert.deepEqual(scopedSessionObservations([good,event({seq:2,key:'bad',...patch} as any)],[owner()]),[good]);
 for(const owners of [[],[owner({provider:undefined})],[owner({provider:'work'})],[owner(),owner({projectId:'other'})]])assert.deepEqual(scopedSessionObservations([good],owners),[]);
});
test('supported permission/end Hooks remain displayable and never become a tool source',()=>{
 const hook=event({kind:'permission.requested',evidence:{source:'hook',file:'fixture',lineOffset:0,historical:false}});
 assert.deepEqual(scopedSessionObservations([hook],[owner({provider:'claude'})]),[hook]);assert.deepEqual(scopedSessionObservations([hook],[owner()]),[]);
 const ended={...hook,kind:'session.ended' as const};assert.deepEqual(scopedSessionObservations([ended],[owner()]),[ended]);
 assert.deepEqual(scopedSessionObservations([{...hook,kind:'tool.completed'}],[owner({provider:'claude'})]),[]);
});
test('damaged clocks/body/evidence and unsafe target details are withheld without coercion',()=>{
 for(const patch of [{occurredAt:'2026-02-30T00:00:00Z'},{observedAt:{}},{summary:{private:'EVENT_SCOPE_CANARY'}},{summary:'x\ny'},{evidence:{source:'rollout',file:'fixture',lineOffset:0}},{detail:{label:'x',targets:[{kind:'web',name:'x',url:'javascript:alert(1)'}]}}])assert.deepEqual(scopedSessionObservations([event(patch as any)],[owner()]),[]);
});
test('duplicate keys or sequences remove both ambiguous rows while unrelated rows survive',()=>{
 const a=event(),b=event({seq:2,key:'b'});assert.deepEqual(scopedSessionObservations([a,{...a,seq:3},b],[owner()]),[b]);
 assert.deepEqual(scopedSessionObservations([a,{...a,key:'other'},b],[owner()]),[b]);
});
test('accepted records retain received order and references with restored/future/offset meaning unchanged',()=>{
 const a=event(),b=event({seq:2,key:'b',occurredAt:'2099-01-01T09:00:00+09:00'}),input=[b,a],before=structuredClone(input),result=scopedSessionObservations(input,[owner()]);
 assert.deepEqual(result,input);assert.equal(result[0],b);assert.deepEqual(input,before);assert.equal(result[0].evidence.historical,true);
});
test('bounded display refuses oversized snapshots without reading provider sources',()=>{
 assert.deepEqual(scopedSessionObservations(Array(10001).fill(event()),[owner()]),[]);assert.deepEqual(scopedSessionObservations([event()],Array(5001).fill(owner())),[]);
});