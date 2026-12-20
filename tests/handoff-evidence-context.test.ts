import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyCallIdentity,isHistoryCallKind} from '../shared/history-call-identity.ts';
import {emptyHandoffNotes,handoffText,makeHandoff,type HistoryEvidence,type HistoryPage,type HandoffBundleV1} from '../shared/history.ts';

const at='2026-11-08T10:00:00.000Z';
const record=(seq:number,extra:Partial<HistoryEvidence>={}):HistoryEvidence=>({
  seq,key:`event-${seq}`,projectId:'p',projectName:'Project',sessionId:'s',sessionName:'Session',
  occurredAt:at,observedAt:at,kind:'tool.started',activity:'editing',tool:'Edit',targets:[],
  source:{kind:'rollout',file:'fixture.jsonl',byteOffset:seq,historical:false},partialSession:false,...extra,
});
const page=(records:HistoryEvidence[]):HistoryPage=>({
  filters:{projectId:'p',sessionId:'',from:'2026-11-08T00:00:00.000Z',to:'2026-11-08T12:00:00.000Z',failuresOnly:false},
  records,anchor:100,fetchedAt:at,
  coverage:{days:30,pageSize:50,scanned:records.length,scanLimit:5000,periodClamped:false,partialSession:records.some(e=>e.partialSession),skipped:0,byteLimited:false},
});
const bundle=(records:HistoryEvidence[])=>makeHandoff(page(records),records,records.map(e=>`${e.seq}:${e.key}`),emptyHandoffNotes(),at);

test('shared call scope and TXT keep non-call IDs out without removing JSON metadata',()=>{
  for(const kind of ['session.observed','session.ended','turn.started','turn.returned','turn.interrupted','future.kind']){
    const value=bundle([record(1,{kind:kind as HistoryEvidence['kind'],toolId:'NONCALL_CANARY',partialSession:true})]);
    const before=structuredClone(value),text=handoffText(value);
    assert.equal(isHistoryCallKind(kind),false);
    assert.doesNotMatch(text,/NONCALL_CANARY/);
    assert.equal(value.evidence[0].toolId,'NONCALL_CANARY');
    assert.deepEqual(value,before);
  }
  for(const kind of ['tool.started','tool.completed','permission.requested']){
    assert.equal(isHistoryCallKind(kind),true);
    assert.match(handoffText(bundle([record(1,{kind:kind as HistoryEvidence['kind'],toolId:'call-valid'})])),/call-valid/);
  }
});

test('shared identifier validator keeps exact safe IDs and rejects out-of-bound values',()=>{
  for(const id of ['call-a','toolu_01Abc','call:1.2','x'.repeat(1000)])assert.equal(historyCallIdentity(id),id);
  for(const id of [undefined,null,42,{},'','x'.repeat(1001),'call\n','call\u202e','token:CANARY'])assert.equal(historyCallIdentity(id),null);
});

test('text identifies the partial evidence in a mixed-session handoff without asserting complete history',()=>{
  const value=bundle([record(1,{partialSession:true}),record(2,{sessionId:'other'})]),before=structuredClone(value),text=handoffText(value);
  const first=text.slice(text.indexOf('[1:event-1]'),text.indexOf('[2:event-2]'));
  const second=text.slice(text.indexOf('[2:event-2]'),text.indexOf('범위와 한계'));
  assert.match(first,/세션 이력: 일부 수집 · 이 근거 밖의 기록은 미확인/);
  assert.doesNotMatch(second,/세션 이력:/);
  assert.match(text,/초기 수집이 일부인 세션의 근거가 포함/);
  assert.deepEqual(value,before);
});

test('text preserves distinct IDs for same-name tool calls without inferring a result',()=>{
  const text=handoffText(bundle([record(1,{toolId:'call-a'}),record(2,{toolId:'call-b'})]));
  assert.match(text,/도구 호출 ID: call-a · 호출 식별자이며 승인·성공 여부와 별도/);
  assert.match(text,/도구 호출 ID: call-b · 호출 식별자이며 승인·성공 여부와 별도/);
  assert.equal(text.match(/도구 요청 관측 · 성공 미확인/g)?.length,2);
});

test('Hook request and end keep their observation boundaries with per-record context',()=>{
  const text=handoffText(bundle([
    record(1,{kind:'permission.requested',toolId:'hook-call',partialSession:true,source:{kind:'hook',file:'fixture.json',byteOffset:0,historical:true}}),
    record(2,{kind:'session.ended',tool:undefined,source:{kind:'hook',file:'fixture.json',byteOffset:1,historical:false}}),
  ]));
  assert.match(text,/권한 요청 hook 관측 · 승인·실행 여부 미확인/);
  assert.match(text,/세션 종료 hook 관측 · 업무 완료와 별도/);
  assert.match(text,/도구 호출 ID: hook-call/);
  assert.match(text,/복원 기록/);
  assert.match(text,/수신 기록/);
});

test('missing tool IDs do not invent IDs or a completeness claim',()=>{
  const text=handoffText(bundle([record(1)]));
  assert.match(text,/도구 호출 ID: 미제공 · 호출 대응 미확인/);
  assert.doesNotMatch(text,/세션 이력:|undefined|null/);
  assert.match(text,/원본 전체 이력은 아닙니다/);
});

test('legacy v1 text rendering retains optional call and partial context',()=>{
  const value:HandoffBundleV1={...bundle([record(1)]),version:1,evidence:[]};
  value.evidence=[{...record(1),kind:'tool.completed',outcome:'succeeded',toolId:'legacy-call',partialSession:true,source:{kind:'claude',file:'legacy.jsonl',byteOffset:0,historical:true}}];
  value.loadedCount=1;value.selectedCount=1;
  const text=handoffText(value);
  assert.match(text,/형식 버전: 1/);
  assert.match(text,/도구 호출 ID: legacy-call/);
  assert.match(text,/세션 이력: 일부 수집/);
  assert.match(text,/해당 도구 성공 기록 · 전체 업무 완료와 별도/);
});

test('only selected evidence contributes call and partial context',()=>{
  const records=[record(1,{toolId:'selected-call'}),record(2,{toolId:'unselected-call',partialSession:true})];
  const text=handoffText(makeHandoff(page(records),records,['1:event-1'],emptyHandoffNotes(),at));
  assert.match(text,/도구 호출 ID: selected-call/);
  assert.doesNotMatch(text,/unselected-call|세션 이력:/);
});

test('direct legacy and v2 rendering omit unsafe raw call IDs without coercion',()=>{
  const unsafe:unknown[]=[null,42,{},['call'],{toString(){throw Error('must not coerce');}},
    '', 'x'.repeat(1001), 'call\n', 'call\nPRIVATE_RAW_CANARY', 'call\u202ePRIVATE_RAW_CANARY',
    'https://private.invalid/token', 'token:PRIVATE_RAW_CANARY', 'password=PRIVATE_RAW_CANARY',
    'sk-PRIVATE_RAW_CANARY', 'ghp_PRIVATE_RAW_CANARY', 'github_pat_PRIVATE_RAW_CANARY',
    'xoxb-PRIVATE-RAW-CANARY', 'AKIAABCDEFGHIJKLMNOP'];
  for(const version of [1,2] as const)for(const toolId of unsafe){
    const value=bundle([record(1)]);
    (value.evidence[0] as unknown as {toolId:unknown}).toolId=toolId;
    const text=handoffText({...value,version} as HandoffBundleV1|typeof value);
    assert.match(text,/도구 호출 ID: 미확인 · 표시 형식을 확인하지 못해 원문 제외/);
    assert.doesNotMatch(text,/PRIVATE_RAW_CANARY|PRIVATE-RAW-CANARY|private.invalid|AKIAABCDEFGHIJKLMNOP/);
  }
});

test('existing TXT evidence fields and target order remain unchanged around additive context',()=>{
  const text=handoffText(bundle([record(1,{toolId:'call-a',partialSession:true,targets:[{kind:'file',name:'fixture.ts'}]})]));
  const markers=['작업 인계 묶음','형식 버전: 2','생성 시각:','조회 프로젝트:',
    '적용 기간(UTC):','실패만:','불러온 1건 중 선택 1건','사용자 작성 · 관측 사실과 별도',
    '작업 목적:','수동 메모:','미확인 사항:','다음 확인 항목:','선택한 관측 근거',
    '[1:event-1]','프로젝트: Project (p)','발생:','유형: tool.started','출처: rollout',
    '도구 호출 ID: call-a','세션 이력: 일부 수집','작업 대상: file · fixture.ts','범위와 한계'];
  let previous=-1;
  for(const marker of markers){const index=text.indexOf(marker);assert.ok(index>previous,marker);previous=index;}
});
