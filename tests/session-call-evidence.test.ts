import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {sessionCallEvidence} from '../src/session-call-evidence.ts';
import {SessionCallEvidence} from '../src/SessionCallEvidence.tsx';
const at='2026-11-09T09:00:00.000Z';
const session=(patch:any={})=>({id:'s',projectId:'p',provider:'codex',...patch} as any);
const event=(patch:any={})=>({key:'k',sessionId:'s',projectId:'p',kind:'tool.started',occurredAt:at,observedAt:at,toolId:'call-1',evidence:{source:'rollout',historical:false,file:'PRIVATE_PATH',lineOffset:0},summary:'PRIVATE_SUMMARY',...patch} as any);
const model=(events=[event()],sessions=[session()])=>sessionCallEvidence('s',sessions,events);
const html=(events=[event()],sessions=[session()],observing=true)=>renderToStaticMarkup(createElement(SessionCallEvidence,{sessionId:'s',sessions,events,observing}));
test('received call kinds retain separate records and do not pair request/result IDs',()=>{
 const rows=[event(),event({key:'result',kind:'tool.completed'}),event({key:'permission',kind:'permission.requested',evidence:{source:'hook',historical:true}})];
 const m=model(rows,[session({provider:'claude'})]);assert.equal(m.kind,'unknown');
 rows[0].evidence.source='claude';rows[1].evidence.source='claude';
 const c=model(rows,[session({provider:'claude'})]);assert.equal(c.kind,'received');if(c.kind!=='received')return;assert.equal(c.total,3);assert.deepEqual(c.rows.map(r=>r.kind),['tool.started','tool.completed','permission.requested']);assert(c.rows.every(r=>r.identity.kind==='value'&&r.identity.value==='call-1'));
});
test('project/session/kind scope excludes foreign and non-call identities',()=>{
 const rows=[event({sessionId:'other',toolId:'FOREIGN_SESSION'}),event({projectId:'other',toolId:'FOREIGN_PROJECT'}),event({kind:'session.ended',toolId:'HIDDEN_ID'}),event()];
 const m=model(rows);assert.equal(m.kind,'received');if(m.kind==='received')assert.equal(m.total,1);assert.doesNotMatch(html(rows),/FOREIGN_|HIDDEN_ID|PRIVATE_/);
});
test('ambiguous subjects, unsupported providers, invalid source and duplicate keys fail closed',()=>{
 for(const sessions of [[],[session(),session()],[session({projectId:''})],[session({provider:undefined})]])assert.equal(model(undefined,sessions).kind,'unknown');
 assert.equal(model(undefined,[session({provider:'work'})]).kind,'metadata');
 for(const events of [[event(),event()],[event({key:''})],[event({evidence:{source:'hook'}})],[event({kind:'permission.requested',evidence:{source:'hook'}})]])assert.equal(model(events).kind,'unknown');
});
test('unsafe IDs are omitted without coercion and distinguish missing from invalid',()=>{
 for(const toolId of [undefined,null,{},'token:PRIVATE_SECRET','ghp_PRIVATE_SECRET','<script>PRIVATE_SECRET</script>','a'.repeat(1001),'id\n']){
  const m=model([event({toolId})]);assert.equal(m.kind,'received');if(m.kind==='received')assert.deepEqual(m.rows[0].identity,{kind:toolId===undefined?'missing':'invalid'});assert.doesNotMatch(html([event({toolId})]),/PRIVATE_SECRET|<script>/);
 }
});
test('display cap preserves received order and reports omitted records without mutating data',()=>{
 const rows=Array.from({length:12},(_,i)=>event({key:'k'+i,toolId:'call-'+i,occurredAt:new Date(Date.parse(at)+i*1000).toISOString()})),before=structuredClone(rows);rows.forEach(Object.freeze);Object.freeze(rows);
 const m=model(rows);assert.equal(m.kind,'received');if(m.kind!=='received')return;assert.equal(m.total,12);assert.equal(m.omitted,2);assert.deepEqual(m.rows.map(r=>r.key),rows.slice(0,10).map(r=>r.key));assert.deepEqual(rows,before);assert.match(html(rows),/표시하지 않은 호출 근거 2개/);assert.doesNotMatch(html(rows),/>call-10<|>call-11</);
 assert.equal(model([...rows,event({key:'k11'})]).kind,'unknown');
});
test('timestamps, restored/partial, disconnected and empty evidence remain qualified',()=>{
 const text=html([event({occurredAt:'2026-02-30T00:00:00Z',evidence:{source:'rollout',historical:true}})],[session({historyLimited:true})],false);
 assert.match(text,/기록 시각 미확인/);assert.match(text,/기록 복원/);assert.match(text,/연결 미확인/);assert.match(text,/세션 이력 일부/);assert.match(html([]),/호출이 없었다는 뜻은 아닙니다/);assert.doesNotMatch(text,/role="status"|aria-live|<button|href=|PRIVATE_/);
});
test('bounded input refuses oversized snapshots rather than showing truncated counts',()=>{
 assert.equal(sessionCallEvidence('s',[session()],Array(10001).fill(event())).kind,'unknown');
 assert.equal(sessionCallEvidence('s',Array(10001).fill(session()),[]).kind,'unknown');
});
