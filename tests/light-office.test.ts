import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {inputFirst,lightOfficeModel,sessionListEvidence} from '../src/light-office.ts';
import type {AttentionIncident} from '../src/attention-state.ts';
import {DEFAULT_DISPLAY,DISPLAY_MODE_KEYS,DISPLAY_POWER_SAVE_KEY,DISPLAY_PREFERENCE_KEY,readDisplayPreference,readDisplayPreferences} from '../src/display-preference.ts';
import {LightOffice} from '../src/LightOffice.tsx';
import type {Observation, Session} from '../shared/contracts.ts';
import {sessionActivities,sessionActivityEvidence} from '../src/office-state.ts';
import {SessionActivityStrip} from '../src/SessionActivityStrip.tsx';
import {profileSessions} from '../src/directory-state.ts';
import type {Directory} from '../shared/directory.ts';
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

test('current input comes first stably within the room and the selected row still fits the cap',()=>{
 const rows=[session('ordinary'),session('chosen'),session('other-room',{activeTools:{ask:'input'},stage:{stage:'testing',source:'command',occurredAt:at}}),
  session('input-one',{activeTools:{ask:'input'}}),session('input-two',{activeTools:{ask:'input'}})];
 const activities=activityFor(rows);
 assert.deepEqual(inputFirst(rows,activities).map(s=>s.id),['other-room','input-one','input-two','ordinary','chosen']);
 assert.deepEqual(inputFirst(rows,activityFor(rows,false)),rows);
 const model=lightOfficeModel(rows,'editing','chosen',activities,3);
 assert.deepEqual(model.rows.map(row=>row.id),['input-one','input-two','chosen']);
 assert.equal(model.total,4);
});

test('list badges show the latest owned event time and scope, including retained history',()=>{
 const sessions=[session('claude',{provider:'claude'}),session('duplicate'),session('duplicate'),session('work',{provider:'work'})];
 const older='2026-12-01T00:00:00.000Z',newer='2026-12-02T00:00:00.000Z';
 const incident=(id:string,kind:AttentionIncident['kind'],time:string,extra:Partial<AttentionIncident>={}):AttentionIncident=>({
  id,kind,at:time,sessionId:'claude',projectId:'p',projectName:'Synthetic',past:true,acknowledged:true,
  evidence:{key:id,seq:1,source:kind==='permission'?'hook':'claude',file:'PRIVATE_PATH_CANARY',lineOffset:0,summary:'PRIVATE_SUMMARY_CANARY'},...extra
 });
 const marks=sessionListEvidence([
  incident('newer','failure',newer),incident('older','failure',older),
  incident('permission','permission',older),incident('foreign','permission',newer,{projectId:'other'}),
  incident('ambiguous','permission',newer,{sessionId:'duplicate'}),
  incident('work','permission',newer,{sessionId:'work'}),incident('corrupt','failure','invalid'),
 ],sessions);
 assert.deepEqual([...marks],[['claude',{permission:older,failure:newer}]]);
 const html=renderToStaticMarkup(createElement(LightOffice,{sessions,activities:activityFor(sessions),
  evidence:marks,selected:null,observing:true,onSelect:()=>{},onRoom:()=>{}}));
 assert.match(html,/권한 요청 관측.*<time dateTime="2026-12-01T00:00:00.000Z".*이 세션의 Hook 기록 · 승인 여부 미확인/);
 assert.match(html,/도구 실패 기록.*<time dateTime="2026-12-02T00:00:00.000Z".*이 세션의 도구 기록 · 복구 여부 미확인/);
 assert.doesNotMatch(html,/PRIVATE_.*_CANARY/);
});
test('display preferences read independent keys with the legacy setting as a fallback',()=>{
 const saved=new Map([[DISPLAY_PREFERENCE_KEY,JSON.stringify({version:1,mode:'widget',powerSave:true})]]);
 const read=()=>readDisplayPreferences(key=>saved.get(key)??null);
 assert.deepEqual(read(),{modes:{desktop:'widget',mobile:'widget'},powerSave:true});
 saved.set(DISPLAY_MODE_KEYS.desktop,'light');
 assert.deepEqual(read(),{modes:{desktop:'light',mobile:'widget'},powerSave:true});
 saved.set(DISPLAY_MODE_KEYS.mobile,'full');
 saved.set(DISPLAY_POWER_SAVE_KEY,'false');
 assert.deepEqual(read(),{modes:{desktop:'light',mobile:'full'},powerSave:false});
 saved.set(DISPLAY_MODE_KEYS.desktop,'unknown');
 assert.deepEqual(read(),{modes:{desktop:'widget',mobile:'full'},powerSave:false});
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

test('manual roles identify linked rows while selection and activity stay session-specific',()=>{
 const observed=[
  session('linked-first',{title:'First original'}),
  session('linked-input',{title:'Input original',activeTools:{ask:'input'}}),
  session('blank',{title:'Blank original'}),
  session('ambiguous',{title:'Ambiguous original'}),
  session('unlinked',{title:'Unlinked original'}),
 ];
 const directory:Directory={
  generation:'fixture',revision:1,notes:[],
  employees:[
   {id:'employee',name:'Fixture employee',role:'<reviewer>',species:'cat',source:'manual',updatedAt:at},
   {id:'blank-role',name:'Blank role employee',role:'   ',species:'cat',source:'manual',updatedAt:at},
  ],
  links:['linked-first','linked-input','blank','ambiguous','ambiguous'].map(sessionId=>({
   sessionId,employeeId:sessionId==='blank'?'blank-role':'employee',projectId:'p',provider:'codex',source:'manual',updatedAt:at,
  })),
 };
 const render=(dir:Directory)=>{
  const sessions=profileSessions(observed,dir);
  const props={sessions,activities:activityFor(sessions),selected:'linked-first',onSelect:()=>{}};
  return [
   renderToStaticMarkup(createElement(SessionActivityStrip,{...props,species:()=> 'cat' as const})),
   renderToStaticMarkup(createElement(LightOffice,{...props,observing:true,onRoom:()=>{}})),
   renderToStaticMarkup(createElement(LightOffice,{...props,observing:true,onRoom:()=>{},widget:true})),
  ];
 };
 const [strip,light,widget]=render(directory);
 for(const html of [strip,light,widget]){
  const buttons=html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g)??[];
  const first=buttons.find(button=>button.includes('First original'));
  const input=buttons.find(button=>button.includes('Input original'));
  assert.match(first??'',/aria-pressed="true".*Fixture employee.*&lt;reviewer&gt;/);
  assert.match(input??'',/aria-pressed="false".*Fixture employee.*&lt;reviewer&gt;.*data-kind="input"/);
  assert.equal((html.match(/class="session-list-role"/g)??[]).length,2);
  assert.match(html,/Blank role employee · 수동 프로필/);
  assert.match(html,/Ambiguous original/);
  assert.match(html,/Unlinked original/);
 }
 for(const html of [light,widget])assert(html.indexOf('Input original')<html.indexOf('First original'));
 for(const html of render({...directory,links:directory.links.filter(link=>link.sessionId!=='linked-first')})){
  assert.match(html,/<strong[^>]*>First original<\/strong>/);
  assert.equal((html.match(/class="session-list-role"/g)??[]).length,1);
 }
});
