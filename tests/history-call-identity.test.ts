import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {HistoryCallIdentity,historyCallIdentity} from '../src/HistoryCallIdentity.tsx';
import {HistoryRecordList} from '../src/HistoryRecordList.tsx';
import type {HistoryEvidence,HistoryPage} from '../shared/history.ts';
const row=(seq:number,extra:Partial<HistoryEvidence>={}):HistoryEvidence=>({seq,key:'event-'+seq,projectId:'p',projectName:'Project',sessionId:'s',sessionName:'Session',occurredAt:'2026-11-08T10:00:00.000Z',observedAt:'2026-11-08T10:00:01.000Z',kind:'tool.started',activity:'editing',tool:'Edit',targets:[],source:{kind:'claude',file:'fixture.jsonl',byteOffset:seq,historical:true},partialSession:true,...extra});
const render=(records:HistoryEvidence[])=>{const page:HistoryPage={filters:{projectId:'p',sessionId:'',from:'2026-11-08T00:00:00.000Z',to:'2026-11-08T12:00:00.000Z',failuresOnly:false},records,anchor:100,fetchedAt:'2026-11-08T12:00:00.000Z',coverage:{days:30,pageSize:50,scanned:records.length,scanLimit:5000,periodClamped:false,partialSession:true,skipped:0,byteLimited:false}};return renderToStaticMarkup(createElement(HistoryRecordList,{page,selected:[],disabled:false,locked:false,onToggle:()=>{throw Error('render changed selection');}}));};
test('safe opaque IDs are preserved at the 1000-character boundary',()=>{for(const id of ['call-a','toolu_01Abc','call:1.2','x'.repeat(1000)])assert.equal(historyCallIdentity(id),id);});
test('unknown shapes and credential patterns never reach text or attributes',()=>{
 const bad:unknown[]=[null,42,{},[],{toString(){throw Error('must not coerce');}},'','x'.repeat(1001),'call\n','call\u202ePRIVATE_CANARY','https://private.invalid','password=PRIVATE_CANARY','token:PRIVATE_CANARY','api-key:PRIVATE_CANARY','sk-PRIVATE_CANARY','ghp_PRIVATE_CANARY','gho_PRIVATE_CANARY','github_pat_PRIVATE_CANARY','xoxb-PRIVATE_CANARY','AKIAABCDEFGHIJKLMNOP'];
 for(const value of bad){assert.equal(historyCallIdentity(value),null);const html=renderToStaticMarkup(createElement(HistoryCallIdentity,{value}));assert.match(html,/표시 형식을 확인하지 못해 원문 제외/);assert.doesNotMatch(html,/PRIVATE_CANARY|private.invalid|AKIAABCDEFGHIJKLMNOP|title=|href=/);}
});
test('missing ID is distinguished from a rejected value without inventing identity',()=>{const html=renderToStaticMarkup(createElement(HistoryCallIdentity,{value:undefined}));assert.match(html,/미제공 · 호출 대응 미확인/);assert.doesNotMatch(html,/undefined|null|<code/);});
test('same-name requests retain distinct IDs inside closed source details',()=>{
 const records=[row(2,{toolId:'call-b'}),row(1,{toolId:'call-a'})],before=structuredClone(records),html=render(records);
 assert.match(html,/<details><summary>근거 식별자와 출처<\/summary>[\s\S]*call-b/);assert.match(html,/call-a/);assert.equal((html.match(/도구 요청 관측 · 성공 미확인/g)||[]).length,2);assert.doesNotMatch(html,/<details open|aria-live|autofocus/);assert.match(html,/ID 일치만으로 승인·성공·업무 완료를 판단하지 않습니다/);assert.deepEqual(records,before);
});
test('Hook permission and completed calls show IDs without changing result semantics',()=>{
 const html=render([row(2,{kind:'permission.requested',toolId:'hook-call',source:{kind:'hook',file:'fixture.json',byteOffset:2,historical:false}}),row(1,{kind:'tool.completed',toolId:'call-result',outcome:'failed'})]);
 assert.match(html,/hook-call/);assert.match(html,/승인·실행 여부 미확인/);assert.match(html,/call-result/);assert.match(html,/도구 실패 기록/);assert.match(html,/세션 이력 일부/);
});
test('unrelated session-end metadata does not create a tool-call claim',()=>{const html=render([row(1,{kind:'session.ended',toolId:'not-a-call',source:{kind:'hook',file:'fixture.json',byteOffset:1,historical:false}})]);assert.doesNotMatch(html,/도구 호출 ID|not-a-call/);assert.match(html,/업무 완료와 별도/);});
test('long IDs wrap instead of creating links or additional actions',()=>{const html=renderToStaticMarkup(createElement(HistoryCallIdentity,{value:'x'.repeat(1000)}));assert.match(html,/overflow-wrap:anywhere;white-space:normal/);assert.doesNotMatch(html,/<a |<button|<input/);});
