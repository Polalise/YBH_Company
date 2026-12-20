import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {observerHealth} from '../shared/observer-health.mjs';
import {healthReceiptStatus,healthReportJson} from '../src/observer-health-view.ts';
import {ObserverHealthPanel} from '../src/ObserverHealthPanel.tsx';
const at='2026-11-09T01:00:00.000Z';
const snapshot=():any=>({lastSeq:3,projects:[],sessions:[{id:'s',projectId:'p',provider:'claude'}],events:[],observer:{status:'watching',files:1,parseErrors:0,unsupported:0}});
test('panel distinguishes no eligible receipt from zero latency or healthy liveness',()=>{
 const value=snapshot();value.observer.health=observerHealth(value);const before=structuredClone(value),html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:value}));
 assert.match(html,/대상 비복원 로그 기록 없음 · 현재 수신 여부 미확인/);assert.match(html,/순서 불일치만으로 기기 시계차/);assert.doesNotMatch(html,/<dd>0ms<\/dd>/);assert.deepEqual(value,before);
 assert.equal(JSON.parse(healthReportJson(value)!).local.lastLiveReceiptStatus,'no-eligible-records');
});
test('invalid receipt is rendered with the recomputed fixed reason, not forged raw text',()=>{
 const value=snapshot();value.events=[{seq:1,sessionId:'s',projectId:'p',observedAt:'CANARY',evidence:{source:'claude',historical:false}}];value.observer.health=observerHealth(value);value.observer.health.local.lastLiveReceiptStatus='CANARY';
 const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:value}));assert.match(html,/대상 기록의 수신 UTC 시각 형식 미확인/);assert.doesNotMatch(html,/CANARY/);
 value.events[0].observedAt=at;assert.match(renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:value})),/보관 범위의 수신 시각 확인/);
});
test('fixed labels reject unknown values without coercion; absent health stays absent',()=>{
 for(const value of [undefined,null,{},'constructor','CANARY',{toString(){throw Error('coercion');}}])assert.equal(healthReceiptStatus(value),'수신 시각 판단 정보 미제공');
 assert.equal(healthReportJson(snapshot()),undefined);assert.doesNotMatch(renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:snapshot()})),/비복원 수신 시각 판단/);
});
