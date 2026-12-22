import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Session} from '../shared/contracts.ts';
import {progressHistory,type ProgressEvent} from '../src/progress-state.ts';
import {ThoughtDetails} from '../src/ThoughtDetails.tsx';

const at='2026-11-09T09:00:00.000Z';
const session=(patch:Partial<Session>={}):Session=>({id:'s',projectId:'p',provider:'codex',checkout:'F:/synthetic',version:'fixture',phase:'active',activity:'neutral',summary:'unchanged',lastEventAt:at,lastObservedAt:at,activeTools:{},turnId:'turn',...patch});
// Retained JSON is not typed at runtime, so patches may carry damaged values.
const event=(patch:Record<string,unknown>={}):ProgressEvent=>({key:'e',seq:1,sessionId:'s',projectId:'p',kind:'agent.progress',occurredAt:at,observedAt:at,turnId:'turn',activity:'neutral',summary:'public',progress:{kind:'commentary',text:'허용된 공개 진행'},evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:10,historical:true},...patch}) as ProgressEvent;
const evidence=(patch:Record<string,unknown>)=>event({evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:10,historical:true,...patch}});
const render=(events:ProgressEvent[],subject=session())=>renderToStaticMarkup(createElement(ThoughtDetails,{session:subject,events,observing:true}));
const keys=(events:ProgressEvent[],subject=session())=>progressHistory(subject,events).map(e=>e.key);
const HELD=/표시 범위를 확인하지 못한 공개 요약 자료 1건을 제외했습니다/;

test('an unsupported Codex progress kind is held back without showing its text',()=>{
  for(const kind of ['private','reasoning','',null,undefined,['commentary']]){
    const rows=[event({progress:{kind,text:'UNSUPPORTED_KIND_CANARY'}})];
    assert.deepEqual(keys(rows),[]);
    const html=render(rows);assert.doesNotMatch(html,/UNSUPPORTED_KIND_CANARY/);assert.match(html,HELD);
    assert.doesNotMatch(html,/제공된 요약 없음/,'held-back rows are not the same as no summary');
  }
  for(const kind of ['commentary','reasoning-summary'])assert.deepEqual(keys([event({progress:{kind,text:'공개'}})]),['e']);
});

test('malformed or blank text and a malformed limited flag are held back without crashing',()=>{
  for(const progress of [{kind:'commentary',text:{}},{kind:'commentary',text:['가']},{kind:'commentary',text:7},{kind:'commentary',text:' \n'},{kind:'commentary',text:'LIMITED_CANARY',limited:'false'},{kind:'commentary',text:'LIMITED_CANARY',limited:null},'text',[]]){
    let html='';assert.doesNotThrow(()=>{html=render([event({progress})]);},JSON.stringify(progress));
    assert.doesNotMatch(html,/LIMITED_CANARY|thought-entry/);assert.match(html,HELD);
  }
  assert.match(render([event({progress:{kind:'commentary',text:'공개',limited:true}})]),/긴 내용의 앞부분만 표시합니다/);
});

test('text keeps the server bound of exactly 2,000 Unicode characters',()=>{
  const text='🐱'.repeat(2000);
  assert.deepEqual(keys([event({progress:{kind:'commentary',text,limited:true}})]),['e']);
  const over=[event({progress:{kind:'commentary',text:text+'가'}})];
  assert.deepEqual(keys(over),[]);assert.match(render(over),HELD);
});

test('an invalid occurrence time stays visible as unknown and is never repaired into another date',()=>{
  for(const occurredAt of ['invalid','2026-02-30T09:00:00Z','2026-11-09T24:00:00Z','2026-11-09',null,undefined,{},[at],0]){
    let html='';assert.doesNotThrow(()=>{html=render([event({occurredAt})]);},String(JSON.stringify(occurredAt)));
    assert.match(html,/허용된 공개 진행/);assert.match(html,/시각 미확인/);assert.doesNotMatch(html,/<time|Invalid Date/);
  }
  const valid=render([event()]);assert.match(valid,/<time dateTime="2026-11-09T09:00:00\.000Z"/i);assert.doesNotMatch(valid,/시각 미확인/);
});

test('valid times sort first by instant, then unknown times by a usable sequence, without mutating input',()=>{
  const rows=[
    event({key:'unknown-old',seq:98,occurredAt:'invalid'}),event({key:'unknown-new',seq:99,occurredAt:'2026-02-30T09:00:00Z'}),event({key:'unknown-seq',seq:{},occurredAt:null}),
    event({key:'early',seq:2}),event({key:'tie',seq:3}),event({key:'offset',seq:1,occurredAt:'2026-11-09T19:00:00+09:00'}),
  ],before=structuredClone(rows);
  rows.forEach(row=>Object.freeze(row));Object.freeze(rows);
  assert.deepEqual(keys(rows),['offset','tie','early','unknown-new','unknown-old','unknown-seq']);assert.deepEqual(rows,before);
  // Damaged rows must not push valid ones out of the ten that are shown.
  const flood=[...Array.from({length:12},(_,i)=>event({key:'bad'+i,seq:100+i,occurredAt:'invalid'})),event({key:'good'})];
  assert.equal(keys(flood)[0],'good');assert.equal(keys(flood).length,10);
});

test('damaged file, byte and restore evidence is shown as unknown without dropping the public text',()=>{
  for(const file of [{},'',null,'bad\nname','bad\u202ename','x'.repeat(4097)]){
    let html='';assert.doesNotThrow(()=>{html=render([evidence({file})]);});
    assert.match(html,/허용된 공개 진행/);assert.match(html,/근거 위치 미확인 · byte 10/);
  }
  for(const lineOffset of [{},-1,1.5,'10',null,Number.MAX_SAFE_INTEGER+1]){
    let html='';assert.doesNotThrow(()=>{html=render([evidence({lineOffset})]);});
    assert.match(html,/fixture\.jsonl · byte 미확인/);
  }
  assert.match(render([evidence({lineOffset:0})]),/fixture\.jsonl · byte 0/);
  for(const historical of [undefined,null,'false',1]){const html=render([evidence({historical})]);assert.match(html,/복원 여부 미확인/);assert.doesNotMatch(html,/기록 복원/);}
  assert.match(render([evidence({historical:true})]),/기록 복원/);assert.doesNotMatch(render([evidence({historical:false})]),/기록 복원|복원 여부 미확인/);
});

test('more than 10,000 received events or an unusable list is unknown rather than empty',()=>{
  const other=event({key:'other',sessionId:'other'}),rows=[event(),...Array<ProgressEvent>(9999).fill(other)];
  assert.deepEqual(keys(rows),['e']);
  const over=[...rows,other];assert.deepEqual(keys(over),[]);
  for(const events of [over,null,{}]){
    let html='';assert.doesNotThrow(()=>{html=render(events as ProgressEvent[]);});
    assert.match(html,/받은 목록 미확인/);assert.doesNotMatch(html,/제공된 요약 없음|허용된 공개 진행/);
  }
  assert.match(render([event()],session({provider:undefined})),/받은 목록 미확인/);
  assert.match(render([]),/제공된 요약 없음/);
});

test('null rows and foreign scope stay out of the list and out of the held-back count',()=>{
  const foreign=event({key:'foreign',projectId:'q',progress:{kind:'private',text:'FOREIGN_CANARY'}});
  const rows=[null as unknown as ProgressEvent,foreign,event()];
  assert.deepEqual(keys(rows),['e']);assert.doesNotMatch(render(rows),/FOREIGN_CANARY|제외했습니다/);
  assert.match(render([foreign],session({provider:'work'})),/Work 대화 목록에서는/);
});
