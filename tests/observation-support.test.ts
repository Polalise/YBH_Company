import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observationSupport,sessionObservation} from '../shared/observation-support.ts';
import type {Session,Observation} from '../shared/contracts.ts';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ObservationEvidence} from '../src/ObservationEvidence.tsx';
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
 assert.deepEqual(rows,[]);
 assert.deepEqual(sessionObservation(session,[]),[]);
 const future={...event('tool.started','claude'),occurredAt:'2099-01-01T00:00:00.000Z'};
 assert.equal(sessionObservation(session,[future])[0].lastOccurredAt,future.occurredAt);
});

test('unknown event kinds and ambiguous timestamps cannot break snapshot projection or create signals',()=>{
 const malformedKinds=[undefined,null,{},'tool.future','turn.future','__proto__'];
 for(const kind of malformedKinds){
   const malformed={...event('tool.started','claude'),kind} as unknown as Observation;
   assert.doesNotThrow(()=>sessionObservation(session,[malformed]));
   assert.deepEqual(sessionObservation(session,[malformed]),[]);
 }
 for(const occurredAt of ['2026-10-28','123','yesterday']){
   assert.deepEqual(sessionObservation(session,[{...event('tool.started','claude'),occurredAt}]),[]);
 }
});
test('missing or malformed historical flags do not establish a live receipt',()=>{
 for(const historical of [undefined,null,'false',0]){
   const unknown={...event('tool.started','claude'),evidence:{...event('tool.started','claude').evidence,historical}} as unknown as Observation;
   const rows=sessionObservation(session,[unknown]);
   assert.equal(rows.length,1);assert.equal(rows[0].lastLiveObservedAt,undefined);
   assert.equal(rows[0].restoredOnly,false);
 }
 const work=sessionObservation({...session,provider:'work'},[]);
 assert.equal(work[0].basis,'metadata');assert.equal(work[0].lastObservedAt,later);
 assert.equal(work[0].lastOccurredAt,undefined);assert.equal(work[0].lastLiveObservedAt,undefined);
});
test('late foreign-turn evidence cannot change current session metadata; legacy IDs still work',()=>{
 const current={...session,turnId:'current'};
 const active={...event('tool.started','claude'),turnId:'current'};
 const previous={...event('tool.completed','claude',false),turnId:'previous',occurredAt:later};
 const evidence=[active,previous],before=structuredClone(evidence);
 assert.deepEqual(sessionObservation(current,evidence),sessionObservation(current,[active]));
 assert.deepEqual(evidence,before);
 const legacy={...previous,turnId:undefined};
 assert(sessionObservation(current,[legacy])[0].lastLiveObservedAt);
});

const renderEvidence=(value:Session)=>renderToStaticMarkup(createElement(ObservationEvidence,{session:value}));
test('evidence inspector distinguishes restored and live sources without claiming current execution',()=>{
 const value={...session,observation:sessionObservation(session,[event('tool.started','claude'),event('permission.requested','hook',false)])};
 const before=structuredClone(value),html=renderEvidence(value);
 assert.match(html,/수신 유형: 과거 복원만 확인/);
 assert.match(html,/수신 유형: 새 신호 수신 근거 있음/);
 assert.match(html,/현재 실행 중이거나 연결이 정상임을 보장하지 않습니다/);
 assert.deepEqual(value,before);
 assert.doesNotMatch(html,/SECRET|PRIVATE/);
});
test('evidence inspector does not turn an unknown restoration flag into a live receipt',()=>{
 const unknown={...event('tool.started','claude'),evidence:{...event('tool.started','claude').evidence,historical:undefined}} as unknown as Observation;
 const html=renderEvidence({...session,observation:sessionObservation(session,[unknown])});
 assert.match(html,/수신 유형: 새 신호 수신 여부 미확인/);
 assert.doesNotMatch(html,/수신 유형: 새 신호 수신 근거 있음|수신 유형: 과거 복원만 확인/);
 assert.match(html,/새 신호 수신 미확인/);
});
test('evidence inspector keeps catalog receipts separate from execution signals',()=>{
 const work={...session,provider:'work' as const};
 const html=renderEvidence({...work,observation:sessionObservation(work,[])});
 assert.match(html,/수신 유형: 목록 메타데이터 수신/);
 assert.doesNotMatch(html,/수신 유형: 새 신호 수신 근거 있음|수신 유형: 과거 복원만 확인/);
 assert.match(html,/새 신호 수신 미확인/);
});
test('evidence inspector fails closed for absent, invalid or contradictory live receipt clocks',()=>{
 const row=sessionObservation(session,[event('tool.started','claude',false)])[0];
 for(const patch of [{lastLiveObservedAt:undefined},{lastLiveObservedAt:'invalid'},{lastLiveObservedAt:'123'},{lastObservedAt:undefined},{lastObservedAt:at}]){
   const html=renderEvidence({...session,observation:[{...row,...patch}]});
   assert.match(html,/수신 유형: 새 신호 수신 여부 미확인/);
   assert.doesNotMatch(html,/수신 유형: 새 신호 수신 근거 있음/);
   assert.match(html,/새 신호 수신 미확인/);
 }
 const restored=renderEvidence({...session,observation:[{...row,restoredOnly:true,lastLiveObservedAt:undefined}]});
 assert.match(restored,/수신 유형: 과거 복원만 확인/);
 assert.match(restored,/새 신호 수신 미확인/);
 for(const lastLiveObservedAt of [later,'invalid','123','',null,0]){
   const observation=[{...row,restoredOnly:true,lastLiveObservedAt}] as unknown as Session['observation'];
   const html=renderEvidence({...session,observation});
   assert.match(html,/수신 유형: 새 신호 수신 여부 미확인/);
   assert.doesNotMatch(html,/수신 유형: 새 신호 수신 근거 있음|수신 유형: 과거 복원만 확인/);
   assert.match(html,/새 신호 수신 미확인/);
 }
 for(const restoredOnly of [undefined,null,'false',0]){
   const observation=[{...row,restoredOnly}] as unknown as Session['observation'];
   const html=renderEvidence({...session,observation});
   assert.match(html,/수신 유형: 새 신호 수신 여부 미확인/);
   assert.doesNotMatch(html,/수신 유형: 새 신호 수신 근거 있음|수신 유형: 과거 복원만 확인/);
 }
});
test('legacy evidence inspector retains absence and support uncertainty messages',()=>{
 const html=renderEvidence(session);
 assert.match(html,/지원 메타데이터 미제공/);
 assert.match(html,/관측 메타데이터 없음/);
 assert.doesNotMatch(html,/수신 유형: /);
});
test('evidence inspector compares receipt clock instants rather than offset strings',()=>{
 const row=sessionObservation(session,[event('tool.started','claude',false)])[0];
 const html=renderEvidence({...session,observation:[{...row,lastLiveObservedAt:'2026-10-28T12:00:00+01:00'}]});
 assert.match(html,/수신 유형: 새 신호 수신 근거 있음/);
 assert.doesNotMatch(html,/새 신호 수신 미확인/);
});
const impossibleClocks=['2026-02-30T10:00:00Z','2025-02-29T10:00:00Z','2026-04-31T10:00:00Z','2026-01-01T24:00:00Z','2026-02-30T11:00:00+01:00','2026-10-28T10:00:00+24:00','2026-10-28T10:00:00.1234Z'];
test('impossible calendar clocks never normalize into session, Work or version evidence',()=>{
 for(const value of impossibleClocks){
  for(const field of ['occurredAt','observedAt'])assert.deepEqual(sessionObservation(session,[{...event('tool.started','claude',false),[field]:value}]),[],field+' '+value);
  assert.deepEqual(sessionObservation({...session,provider:'work',lastObservedAt:value},[]),[],value);
  const row=observationSupport([{...session,version:'1.2.3',lastObservedAt:value}]).find(r=>r.provider==='claude'&&r.surface==='local-log');
  assert.equal(row?.versionEvidence?.status,'unknown',value);
 }
});
test('inspector keeps impossible and nonstring clocks unknown without coercion',()=>{
 const row=sessionObservation(session,[event('tool.started','claude',false)])[0];
 for(const value of [...impossibleClocks,{},null]){
  const html=renderEvidence({...session,observation:[{...row,lastLiveObservedAt:value,lastObservedAt:value,lastOccurredAt:value}] as any});
  assert.match(html,/수신 유형: 새 신호 수신 여부 미확인/);assert.match(html,/사건 시각 미확인 · 수신 시각 미확인/);
 }
});
test('real leap dates, explicit offsets and future clocks survive strict projection',()=>{
 for(const [value,expected] of [['2024-02-29T10:00:00Z','2024-02-29T10:00:00.000Z'],['2026-10-28T12:00:00+01:00',later],['2026-10-28T05:30:00-05:30',later],['2026-10-28T11:00:00.1Z','2026-10-28T11:00:00.100Z'],['2999-01-01T00:00:00Z','2999-01-01T00:00:00.000Z']]){
  const source={...event('tool.started','claude',false),occurredAt:value,observedAt:value},before=structuredClone(source),row=sessionObservation(session,[source])[0];
  assert.deepEqual([row.lastOccurredAt,row.lastObservedAt,row.lastLiveObservedAt],[expected,expected,expected]);assert.deepEqual(source,before);
 }
});
