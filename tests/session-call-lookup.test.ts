import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {sessionCallLookup} from '../src/session-call-lookup.ts';
import {SessionCallLookup} from '../src/SessionCallLookup.tsx';
const session=(patch:any={})=>({id:'s',projectId:'p',provider:'codex',...patch}) as any;
const event=(key:string,patch:any={})=>({key,kind:'tool.started',sessionId:'s',projectId:'p',toolId:'call-1',occurredAt:'2026-11-09T00:00:00Z',evidence:{source:'rollout',historical:false,file:'PRIVATE_PATH'},summary:'PRIVATE_BODY',outcome:'succeeded',...patch}) as any;
const find=(events:any,query:unknown='call-1',subject=session(),sessions:any=[subject])=>sessionCallLookup(subject,sessions,events,query);
const searched=(...args:Parameters<typeof find>)=>{const model=find(...args);assert(model.kind==='searched',model.kind);return model;};
const evidence=(historical?:unknown,source='rollout')=>({evidence:{source,historical}});

test('an ID received only after the first ten records is found, in received rather than time order',()=>{
 const others=Array.from({length:11},(_,i)=>event('other-'+i,{toolId:'other-'+i}));
 const model=searched([...others,event('result',{kind:'tool.completed',occurredAt:'2026-11-09T09:00:00+09:00'}),event('request',{occurredAt:'2026-11-08T00:00:00Z'})]);
 assert.equal(model.toolRecords,13);assert.equal(model.matched,2);assert.deepEqual(model.rows.map(row=>row.key),['result','request']);
 assert.deepEqual(model.groups,[{historical:false,requests:1,results:1}]);assert.doesNotMatch(JSON.stringify(model),/PRIVATE|succeeded/);
});

test('case, prefix and whitespace differences never match and are never normalised',()=>{
 for(const query of ['call','CALL-1','call-10']){const model=searched([event('a')],query);assert.equal(model.matched,0);assert.deepEqual(model.rows,[]);}
 for(const query of [' call-1','call-1 ','call-1\n','ｃａｌｌ-1','token:PRIVATE','x'.repeat(1001),null,{},[],42,{toString(){throw Error('coercion');}}])assert.deepEqual(find([event('a')],query),{kind:'invalid-query'});
 assert.deepEqual(find([event('a')],''),{kind:'idle'});
});

test('restored, received and unclassified records of one ID stay in separate groups',()=>{
 const model=searched([event('live'),event('past',{kind:'tool.completed',...evidence(true)}),event('unknown',{kind:'tool.completed',...evidence()}),event('text',{...evidence('false')}),event('live-result',{kind:'tool.completed'})]);
 assert.deepEqual(model.groups,[{historical:false,requests:1,results:1},{historical:true,requests:0,results:1},{historical:undefined,requests:1,results:1}]);
 assert.deepEqual(model.rows.map(row=>row.historical),[false,true,undefined,undefined,false]);
});

test('permission requests with the same ID are counted apart and never join groups or rows',()=>{
 const claude=session({provider:'claude'}),model=searched([event('tool',evidence(false,'claude')),event('permission',{kind:'permission.requested',...evidence(false,'hook')}),event('other',{kind:'permission.requested',toolId:'call-2',...evidence(false,'hook')})],'call-1',claude);
 assert.equal(model.permissions,1);assert.equal(model.toolRecords,1);assert.deepEqual(model.rows.map(row=>row.key),['tool']);assert.deepEqual(model.groups,[{historical:false,requests:1,results:0}]);
});

test('rows stop at ten while groups count every match; input is not changed',()=>{
 const events=Array.from({length:12},(_,i)=>event('e'+i,{kind:i%2?'tool.completed':'tool.started'})),before=structuredClone(events);events.forEach(Object.freeze);Object.freeze(events);
 const model=searched(events,'call-1',session({historyLimited:true}));
 assert.equal(model.rows.length,10);assert.equal(model.omitted,2);assert.equal(model.partial,true);assert.deepEqual(model.groups,[{historical:false,requests:6,results:6}]);assert.deepEqual(events,before);
});

test('other sessions, projects and event kinds do not take part; missing and unsafe IDs are only counted',()=>{
 const model=searched([event('a'),event('b',{sessionId:'other'}),event('c',{projectId:'q'}),event('d',{kind:'session.ended'}),event('e',{toolId:undefined}),event('f',{toolId:'token:PRIVATE'}),event('g',{toolId:{}})]);
 assert.equal(model.toolRecords,4);assert.equal(model.matched,1);assert.equal(model.missingIds,1);assert.equal(model.invalidIds,2);
});

test('ambiguous scope or records withhold the search instead of returning part of it',()=>{
 const one=session(),events=[event('a')];
 for(const sessions of [[],[one,session()],null])assert.equal(find(events,'call-1',one,sessions).kind,'unknown');
 for(const patch of [{provider:undefined},{projectId:''},{projectionRecovery:{}}])assert.equal(find(events,'call-1',session(patch)).kind,'unknown');
 for(const rows of [null,Array(10001).fill(event('a')),[...Array.from({length:12},(_,i)=>event('e'+i)),event('e11')],[event('')],[event('a',evidence(false,'hook'))],[event('a',{evidence:undefined})]])assert.equal(find(rows).kind,'unknown');
 assert.equal(find(events,'call-1',session({provider:'work'})).kind,'metadata');
});

test('impossible record times are shown as unknown',()=>{
 for(const occurredAt of ['2026-02-30T00:00:00Z',undefined,{}])assert.equal(searched([event('a',{occurredAt})]).rows[0].occurredAt,undefined);
});

test('the lookup works on the existing public snapshot and needs no additional field',()=>{
 const snapshot=snapshotObservationBoundary({sessions:[session()],events:[{...event('a'),sourceStreamId:'PRIVATE_STREAM',fileWork:{}}],lastSeq:1}) as any;
 assert.deepEqual(Object.keys(snapshot.events[0]).sort(),Object.keys(event('a')).sort());assert.equal(searched(snapshot.events,'call-1',snapshot.sessions[0]).matched,1);
});

test('the initial panel shows no received ID, record or private text and Work has no input',()=>{
 const render=(subject:any,observing=true)=>renderToStaticMarkup(createElement(SessionCallLookup,{session:subject,sessions:[subject],events:[event('a')],observing,workspace:'w'}));
 const html=render(session(),false);assert.match(html,/받은 정확한 호출 ID/);assert.match(html,/연결 미확인/);assert.doesNotMatch(html,/PRIVATE|call-1|<li|<button|aria-live/);
 assert.doesNotMatch(render(session({provider:'work'})),/<input|<textarea/);
});
