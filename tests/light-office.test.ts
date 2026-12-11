import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {lightOfficeModel} from '../src/light-office.ts';
import {readDisplayPreference,DEFAULT_DISPLAY} from '../src/display-preference.ts';
import {LightOffice} from '../src/LightOffice.tsx';
import type {Observation, Session} from '../shared/contracts.ts';
import {sessionActivities,sessionActivityEvidence} from '../src/office-state.ts';
import {SessionActivityStrip} from '../src/SessionActivityStrip.tsx';
const at=new Date().toISOString(),session=(id:string,extra:Partial<Session>={}):Session=>({id,provider:'codex',projectId:'p',checkout:'',phase:'active',activity:'editing',summary:'public summary',lastEventAt:at,lastObservedAt:at,activeTools:{edit:'editing'},version:'fixture',...extra});
const activityFor=(rows:Session[],observing=true)=>sessionActivities(rows,observing,Date.parse(at),new Map());
test('light model shares room identity, selection and unknown boundaries without changing source',()=>{
 const rows=[session('selected',{stage:{stage:'testing',source:'command',occurredAt:at}}),session('work',{provider:'work',stage:{stage:'integration',source:'manual',occurredAt:at}}),session('unknown',{activity:'neutral',activeTools:{}}),session('restored',{projectionRecovery:{source:'fixture',untilOffset:10,untilAt:at}}),session('duplicate'),session('duplicate')],before=JSON.stringify(rows),model=lightOfficeModel(rows,'all','selected',activityFor(rows));
 assert.equal(model.rooms.find(r=>r.id==='testing')!.count,1);assert.equal(model.rooms.find(r=>r.id==='testing')!.selected,true);assert.equal(model.rows.find(r=>r.id==='work')!.room,undefined);assert.equal(model.rows.find(r=>r.id==='restored')!.room,undefined);assert.equal(model.rows.find(r=>r.id==='unknown')!.room,undefined);assert.equal(model.ambiguous,2);assert.equal(JSON.stringify(rows),before);
 const narrowed=lightOfficeModel(rows,'testing','selected',activityFor(rows,false));assert(narrowed.rows.some(r=>r.id==='selected'));assert(narrowed.rows.some(r=>r.id==='work'));assert(narrowed.rows.every(r=>!r.room||r.room==='testing'));
});
test('bounded list keeps selected reference and widget cannot grow beyond five rows',()=>{
 const rows=Array.from({length:500},(_,i)=>session('s'+i));const activities=activityFor(rows),small=lightOfficeModel(rows,'all','s499',activities,5);assert.equal(small.rows.length,5);assert(small.rows.some(r=>r.id==='s499'));assert.equal(lightOfficeModel(rows,'all',null,activities,999999).rows.length,100);
});
test('display preferences contain only explicit browser presentation choices and reject damaged values',()=>{
 const valid={version:1,mode:'widget',powerSave:true};assert.deepEqual(readDisplayPreference(JSON.stringify(valid)),valid);for(const raw of [null,'bad','{}','{"version":1,"mode":"unknown","powerSave":true}','{"version":1,"mode":"full","powerSave":false,"autoStart":true}'])assert.deepEqual(readDisplayPreference(raw),DEFAULT_DISPLAY);
});
test('light SSR uses native selection and room controls with no image or canvas and escapes source labels',()=>{
 const sessions=[session('s',{title:'<unsafe>'})];
 const html=renderToStaticMarkup(createElement(LightOffice,{sessions,activities:activityFor(sessions,false),selected:'s',observing:false,onSelect:()=>{},onRoom:()=>{},widget:true}));assert(!/<canvas|<img/.test(html));assert(html.includes('&lt;unsafe&gt;'));assert(html.includes('aria-pressed="true"'));assert(html.includes('마지막 수신 기록'));assert(html.includes('작은 관제'));assert(html.includes('미니맵'));
});

test('light and widget rows use the same evidence-backed status as the activity strip',()=>{
 const sessions=[session('request',{activity:'executing',activeTools:{}})];
 const events:Observation[]=[{
  key:'outer',sessionId:'request',projectId:'p',kind:'tool.started',tool:'exec',toolId:'outer',
  activity:'executing',occurredAt:at,observedAt:at,summary:'Synthetic wrapper request',
  evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:0,historical:false},
 }];
 const activities=sessionActivities(sessions,true,Date.parse(at),sessionActivityEvidence(sessions,events));
 const props={sessions,activities,selected:'request',onSelect:()=>{}};
 const strip=renderToStaticMarkup(createElement(SessionActivityStrip,{...props,species:()=> 'cat' as const}));
 const status=/data-kind="requesting"[^>]*><span[^>]*>▸<\/span> 실행 요청/;
 assert.match(strip,status);
 for(const widget of [false,true]){
  const html=renderToStaticMarkup(createElement(LightOffice,{...props,observing:true,onRoom:()=>{},widget}));
  assert.match(html,status);
  assert.doesNotMatch(html,/최근 작업 중|요청 처리 중/);
 }
});
