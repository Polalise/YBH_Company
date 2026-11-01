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
