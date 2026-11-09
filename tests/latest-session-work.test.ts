import {test} from 'node:test';import assert from 'node:assert/strict';
import type {Observation,Session} from '../shared/contracts.ts';
import {latestWork} from '../src/mobile/state.ts';
const session=(patch:Partial<Session>={}):Session=>({id:'s',projectId:'p',provider:'codex',checkout:'F:/fixture',version:'fixture',phase:'unknown',activity:'neutral',summary:'',lastEventAt:'2026-11-09T00:00:00Z',lastObservedAt:'2026-11-09T00:00:00Z',activeTools:{},...patch});
const event=(patch:Partial<Observation>={}):Observation=>({key:'a',sessionId:'s',projectId:'p',kind:'tool.started',activity:'reading',summary:'',occurredAt:'2026-11-09T00:00:00Z',observedAt:'2026-11-09T00:00:00Z',detail:{label:'SAFE_WORK',targets:[{kind:'file',name:'fixture.ts'}]},evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:true},...patch});
test('latest target summary excludes foreign project and provider-source records',()=>{
 const valid=event();for(const patch of [{projectId:'foreign'},{evidence:{source:'claude' as const,file:'fixture',lineOffset:1,historical:true}},{kind:'agent.progress' as const}]){
 const foreign=event({...patch,key:'foreign',occurredAt:'2099-01-01T00:00:00Z',detail:{label:'FOREIGN_WORK_CANARY',targets:[]}});
 assert.equal(latestWork([valid,foreign],[session()]).get('s'),valid);
 }
});
test('missing, unknown, Work and duplicate owners never establish a target summary',()=>{
 for(const owners of [[],[session({provider:undefined})],[session({provider:'work'})],[session(),session({projectId:'foreign'})]])assert.equal(latestWork([event()],owners).size,0);
});
import {latestSessionWork} from '../src/latest-session-work.ts';
test('ordering compares valid instants rather than lexical offset strings and preserves original references',()=>{
 const earlier=event({key:'earlier',occurredAt:'2026-11-09T09:30:00+09:00'}),later=event({key:'later',occurredAt:'2026-11-09T01:00:00Z'}),input=[later,earlier],before=structuredClone(input);
 assert.equal(latestSessionWork(input,[session()]).get('s'),later);assert.deepEqual(input,before);
 assert.equal(latestWork(input,[session()]).get('s'),later);
});
test('damaged scoped target metadata, duplicate keys or clocks withhold the summary instead of choosing an older candidate',()=>{
 const good=event();for(const patch of [{key:'a'},{occurredAt:'2026-02-30T00:00:00Z'},{occurredAt:'invalid'},{detail:{label:{private:'BAD_WORK_CANARY'},targets:[]}},{detail:{label:'x',targets:[{kind:'web',name:'x',url:'javascript:alert(1)'}]}},{detail:{label:'x',targets:[{kind:'web',name:'x',url:'https://example.test/?secret=BAD_WORK_CANARY'}]}}]){
 const bad=event({key:'b',...patch} as any);assert.equal(latestSessionWork([good,bad],[session()]).size,0);
 }
});
test('valid supported display metadata stays literal and equal-time ties follow received order',()=>{
 const a=event(),b=event({key:'b',detail:{label:'WEB_ALLOWED',targets:[{kind:'web',name:'Example',url:'https://example.test/page'}],limited:true,stage:'research'}});
 assert.equal(latestSessionWork([a,b],[session()]).get('s'),b);
 assert.equal(latestSessionWork([b,a],[session()]).get('s'),a);
 const claude=event({evidence:{source:'claude',file:'fixture',lineOffset:0,historical:false}});assert.equal(latestSessionWork([claude],[session({provider:'claude'})]).get('s'),claude);
});
test('oversized input fails closed and an unrelated damaged owner does not suppress a known session',()=>{
 assert.equal(latestSessionWork(Array(10001).fill(event()),[session()]).size,0);
 assert.equal(latestSessionWork([event()],Array(5001).fill(session())).size,0);
 assert.equal(latestSessionWork([event()],[session(),session({id:'other',provider:'work'}),session({id:'other'})]).get('s')?.key,'a');
});