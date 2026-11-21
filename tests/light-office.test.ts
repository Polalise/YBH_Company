import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {lightOfficeModel} from '../src/light-office.ts';
import {readDisplayPreference,DEFAULT_DISPLAY} from '../src/display-preference.ts';
import {LightOffice} from '../src/LightOffice.tsx';
import type {Session} from '../shared/contracts.ts';
const at=new Date().toISOString(),session=(id:string,extra:Partial<Session>={}):Session=>({id,provider:'codex',projectId:'p',checkout:'',phase:'active',activity:'editing',summary:'public summary',lastEventAt:at,lastObservedAt:at,activeTools:{edit:'editing'},version:'fixture',...extra});
test('light model shares room identity, selection and unknown boundaries without changing source',()=>{
 const rows=[session('selected',{stage:{stage:'testing',source:'command',occurredAt:at}}),session('work',{provider:'work',stage:{stage:'integration',source:'manual',occurredAt:at}}),session('unknown',{activity:'neutral',activeTools:{}}),session('restored',{projectionRecovery:{source:'fixture',untilOffset:10,untilAt:at}}),session('duplicate'),session('duplicate')],before=JSON.stringify(rows),model=lightOfficeModel(rows,'all','selected',true,Date.now());
 assert.equal(model.rooms.find(r=>r.id==='testing')!.count,1);assert.equal(model.rooms.find(r=>r.id==='testing')!.selected,true);assert.equal(model.rows.find(r=>r.id==='work')!.room,undefined);assert.equal(model.rows.find(r=>r.id==='restored')!.room,undefined);assert.equal(model.rows.find(r=>r.id==='unknown')!.room,undefined);assert.equal(model.ambiguous,2);assert.equal(JSON.stringify(rows),before);
 const narrowed=lightOfficeModel(rows,'testing','selected',false,Date.now());assert(narrowed.rows.some(r=>r.id==='selected'));assert(narrowed.rows.some(r=>r.id==='work'));assert(narrowed.rows.every(r=>!r.room||r.room==='testing'));
});
test('bounded list keeps selected reference and widget cannot grow beyond five rows',()=>{
 const rows=Array.from({length:500},(_,i)=>session('s'+i));const small=lightOfficeModel(rows,'all','s499',true,Date.now(),5);assert.equal(small.rows.length,5);assert(small.rows.some(r=>r.id==='s499'));assert.equal(lightOfficeModel(rows,'all',null,true,Date.now(),999999).rows.length,100);
});
test('display preferences contain only explicit browser presentation choices and reject damaged values',()=>{
 const valid={version:1,mode:'widget',powerSave:true};assert.deepEqual(readDisplayPreference(JSON.stringify(valid)),valid);for(const raw of [null,'bad','{}','{"version":1,"mode":"unknown","powerSave":true}','{"version":1,"mode":"full","powerSave":false,"autoStart":true}'])assert.deepEqual(readDisplayPreference(raw),DEFAULT_DISPLAY);
});
test('light SSR uses native selection and room controls with no image or canvas and escapes source labels',()=>{
 const html=renderToStaticMarkup(createElement(LightOffice,{sessions:[session('s',{title:'<unsafe>'})],selected:'s',observing:false,onSelect:()=>{},onRoom:()=>{},widget:true}));assert(!/<canvas|<img/.test(html));assert(html.includes('&lt;unsafe&gt;'));assert(html.includes('aria-pressed="true"'));assert(html.includes('마지막 수신 기록'));assert(html.includes('작은 관제'));assert(html.includes('미니맵'));
});
