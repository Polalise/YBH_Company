import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import type {Snapshot} from '../shared/contracts.ts';
import {ObserverHealthPanel} from '../src/ObserverHealthPanel.tsx';
import {healthForDisplay,healthReportJson} from '../src/observer-health-view.ts';
const snapshot=()=>({projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,health:{local:{issues:['storage-retry','DISPLAY_CANARY'],lastSuccessfulCheckAt:'DISPLAY_CANARY'},prompt:'DISPLAY_CANARY'}}} as unknown as Snapshot);
test('public report export rebuilds health and excludes injected fields without changing input',()=>{
 const input=snapshot(),before=structuredClone(input),text=healthReportJson(input)!;
 assert.doesNotMatch(text,/DISPLAY_CANARY/);assert.equal(JSON.parse(text).local.state,'no-data');assert.equal(JSON.parse(text).local.lastSuccessfulCheckAt,undefined);assert.deepEqual(input,before);
});
test('legacy null or missing health never renders fabricated healthy clocks or an export action',()=>{
 for(const input of [null,undefined,{...snapshot(),observer:{...snapshot().observer,health:undefined}}]){
  assert.equal(healthForDisplay(input),undefined);assert.equal(healthReportJson(input),undefined);
  const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));assert.match(html,/진단 정보 미제공/);assert.doesNotMatch(html,/건강도 보고서 JSON 저장|0ms/);
 }
});

 test('shared health panel and JSON distinguish completed increments from missing legacy measurements',()=>{
  const input=snapshot();Object.assign(input.observer,{parseErrors:7,unsupported:4});Object.assign(input.observer.health!.local,{lastPollCompletedAt:'2026-11-01T00:00:00Z',lastCompletedPollParseErrors:2,lastCompletedPollUnsupported:0});
  const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));assert.match(html,/마지막 완료 확인의 추가 형식 오류/);assert.match(html,/2.*0/);const report=JSON.parse(healthReportJson(input)!);assert.equal(report.local.parseErrors,7);assert.equal(report.local.lastCompletedPollParseErrors,2);assert.equal(report.local.lastCompletedPollUnsupported,0);
  delete input.observer.health!.local.lastCompletedPollParseErrors;delete input.observer.health!.local.lastCompletedPollUnsupported;const legacy=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));assert.match(legacy,/미확인.*미확인/);assert.equal(JSON.parse(healthReportJson(input)!).local.lastCompletedPollParseErrors,undefined);
 });

 test('shared duration display and exported report keep unknown distinct from measured zero',async()=>{
  const {healthDuration}=await import('../src/observer-health-view.ts');for(const v of [undefined,null,-1,0.5,'DURATION_CANARY'])assert.equal(healthDuration(v),'미확인');assert.equal(healthDuration(0),'0ms');assert.equal(healthDuration(26),'26ms');
  const input=snapshot();Object.assign(input.observer.health!.local,{lastPollCompletedAt:'2026-11-01T00:00:00Z',lastCompletedPollDurationMs:26});const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));assert.match(html,/26ms/);assert.match(html,/사건 수신 지연·시계차가 아닙니다/);assert.equal(JSON.parse(healthReportJson(input)!).local.lastCompletedPollDurationMs,26);
  delete input.observer.health!.local.lastCompletedPollDurationMs;assert.equal(JSON.parse(healthReportJson(input)!).local.lastCompletedPollDurationMs,undefined);
 });

 test('live receipt panel/export names only the retained non-restored scope and leaves missing evidence unknown',()=>{
  const input:any=snapshot();input.lastSeq=1;input.sessions=[{id:'s',projectId:'p',provider:'codex'}];input.events=[{sessionId:'s',projectId:'p',seq:1,observedAt:'2026-11-01T00:00:00Z',evidence:{source:'rollout',historical:false}}];const text=healthReportJson(input)!;assert.equal(JSON.parse(text).local.lastLiveEventObservedAt,'2026-11-01T00:00:00.000Z');const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));assert.match(html,/비복원 기록 수신 · 보관 범위/);assert.match(html,/현재 활동·프로세스 생존·전체 이력의 최종 수신을 뜻하지 않습니다/);input.events[0].evidence.historical=true;assert.equal(JSON.parse(healthReportJson(input)!).local.lastLiveEventObservedAt,undefined);
 });

test('panel and exported report separate unclassified sessions and accept earlier v1 snapshots',()=>{
 const input:any=snapshot();input.sessions=[{id:'DISPLAY_CANARY',provider:'DISPLAY_CANARY'},{id:'w',provider:'work'}];
 const before=structuredClone(input),report=JSON.parse(healthReportJson(input)!),html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));
 assert.equal(report.local.state,'unknown');assert.equal(report.local.sessions,0);assert.equal(report.local.unclassifiedSessions,1);
 assert.match(html,/로컬 기록 · 미확인/);assert.match(html,/공급자 미확인 세션<\/dt><dd>1<\/dd>/);assert.doesNotMatch(html+JSON.stringify(report),/DISPLAY_CANARY/);assert.deepEqual(input,before);
 input.sessions=[{id:'a',provider:'claude'}];
 const known=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));assert.match(known,/공급자 미확인 세션<\/dt><dd>0<\/dd>/);assert.match(known,/로컬 기록 · 목록 정보만 확인/);
});
