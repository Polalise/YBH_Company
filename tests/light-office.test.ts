import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import react from '@vitejs/plugin-react';
import {build} from 'vite';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {inputFirst,lightOfficeModel,sessionListEvidence} from '../src/light-office.ts';
import type {AttentionIncident} from '../src/attention-state.ts';
import {DEFAULT_DISPLAY,DISPLAY_MODE_KEYS,DISPLAY_POWER_SAVE_KEY,DISPLAY_PREFERENCE_KEY,readDisplayPreference,readDisplayPreferences} from '../src/display-preference.ts';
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

test('linked references strip title controls, preserve whole characters and expand matching emoji suffixes',()=>{
 const manualProfile={id:'employee',name:'검증 직원',role:'',source:'manual' as const};
 const prefix='가'.repeat(98)+'😀',title='\u0001'+prefix+'\u2067\n끝';
 const sessions=[session('one-😀12345',{manualProfile,title}),session('two-😀12345',{manualProfile,title:title+'글'})];
 for(const widget of [false,true]){
  const html=renderToStaticMarkup(createElement(LightOffice,{sessions,activities:activityFor(sessions),selected:null,observing:true,onSelect:()=>{},onRoom:()=>{},widget}));
  assert.ok(html.includes(prefix+'끝 · Codex · one-😀12345'));
  assert.ok(html.includes(prefix+'… · Codex · two-😀12345'));
  assert.doesNotMatch(html,/[\p{Cc}\p{Cf}\p{Cs}]/u);
 }
});

test('light and widget open the right detail for one employee with matching session titles and ID suffixes',async t=>{
 const linked=['first-654321','second-654321'].map(id=>session(id,{title:'같은 관측 제목',activity:'neutral',activeTools:{}}));
 linked.push(session('other-123456',{title:'abc\u202e',provider:'claude'}));
 const emojiIds=['four-😀12345','five-😁12345'];
 linked.push(...emojiIds.map(id=>session(id,{title:'가'.repeat(4096)})));
 const sessions=[...linked,session('s6')];
 const employee={id:'employee',name:'검증 직원',role:'검토',species:'cat',source:'manual',updatedAt:at};
 const links=linked.map(s=>({employeeId:employee.id,sessionId:s.id,projectId:s.projectId,provider:s.provider,source:'manual',updatedAt:at}));
 const snapshot={workspaceRoot:'fixture',sessions,events:[],lastSeq:0,
  directory:{generation:'fixture',revision:1,employees:[employee],links,notes:[]},
  projects:[{id:'p',name:'fixture',floor:1,root:'fixture',enabled:true,exists:true,color:'#336ab1',sessionCount:sessions.length}],
  observer:{mode:'rollout',status:'watching',lastPollAt:at,files:1,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
 const bundle=await build({configFile:false,envFile:false,plugins:[react()],logLevel:'error',build:{write:false,minify:false}});
 assert('output' in bundle);
 const files=new Map(bundle.output.map(file=>['/'+file.fileName,file]));
 const browser=await chromium.launch({channel:'chrome'});
 t.after(()=>browser.close());
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.addInitScript(key=>localStorage.setItem(key,'light'),DISPLAY_MODE_KEYS.desktop);
 await page.route('**/*',route=>{
  const {pathname}=new URL(route.request().url());
  if(pathname==='/api/snapshot')return route.fulfill({json:snapshot});
  const file=files.get(pathname==='/'?'/index.html':pathname);
  if(file?.type==='chunk')return route.fulfill({contentType:'text/javascript',body:file.code});
  if(file?.type==='asset')return route.fulfill({contentType:pathname==='/'?'text/html':'text/css',body:Buffer.from(file.source)});
  return route.fulfill({status:404});
 });
 await page.goto('http://127.0.0.1:45616/');
 const buttons=page.locator('.light-office li button');
 await buttons.first().waitFor();
 for(const mode of ['light','widget']){
  await page.getByLabel('사무실 표시',{exact:true}).selectOption(mode);
  assert.equal(await buttons.count(),mode==='widget'?5:6);
  await t.test(mode+' R1 keeps the provider and digits in order and limits the observed title',async t=>{
   const reference=buttons.nth(2).locator('small');
   const [first,last]=await reference.evaluate(element=>[1,6].map(digit=>{
    const text=element.firstChild!,offset=text.textContent!.indexOf(String(digit)),range=document.createRange();
    range.setStart(text,offset);range.setEnd(text,offset+1);
    return range.getBoundingClientRect().left;
   }));
   const long=buttons.nth(3).locator('small'),title=(await long.innerText()).split(' · ')[0];
   t.diagnostic('ID digit positions '+first+' / '+last+', title length '+title.length+', height '+(await long.boundingBox())!.height);
   assert.equal(title.length,100);
   assert.ok(title.endsWith('…'));
   assert.equal(await reference.innerText(),'abc · Claude Code · 123456');
   assert.ok(first<last);
  });
  await t.test(mode+' R2 keeps both emoji suffixes intact and opens each original ID',async()=>{
   for(const id of emojiIds){
    const button=buttons.filter({hasText:'Codex · '+id.split('-')[1]});
    assert.equal(await button.count(),1);
    await button.click();
    assert.equal(await page.locator('[data-quick-session-detail]').getAttribute('data-session-id'),id);
   }
  });
  for(const {id} of [linked[1],linked[0]]){
   const button=buttons.filter({hasText:'같은 관측 제목 · Codex · '+id});
   assert.equal(await button.count(),1);
   assert.match(await button.innerText(),/검증 직원 · 수동 프로필\s+설정 역할 · 검토/);
   await button.click();
   assert.equal(await page.locator('[data-quick-session-detail]').getAttribute('data-session-id'),id);
  }
 }
 for(const selector of ['.session-row','.mo-waiting-person','.mo-employee']){
  await t.test(selector+' distinguishes linked sessions before opening each detail',async()=>{
   if(selector==='.mo-waiting-person')await page.setViewportSize({width:390,height:844});
   for(const {id} of [linked[1],linked[0]]){
    if(selector==='.mo-waiting-person')await page.getByRole('button',{name:'오피스',exact:true}).click();
    if(selector==='.mo-employee')await page.getByRole('button',{name:'직원',exact:true}).click();
    const rows=page.locator(selector+':visible');
    await rows.first().waitFor();
    const button=rows.filter({hasText:'같은 관측 제목 · Codex · '+id});
    assert.equal(await button.count(),1);
    assert.match(await button.innerText(),/검증 직원 · 수동 프로필/);
    await button.click();
    assert.equal(await page.locator('[data-quick-session-detail]:visible').getAttribute('data-session-id'),id);
   }
  });
 }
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

test('activity and input-first lists show only populated manual roles, apart from observed status',()=>{
 const profile={id:'employee',name:'검증 직원',role:'',source:'manual' as const};
 const ordinary=session('ordinary',{title:'미연결 세션'});
 const render=(manualProfile?:Session['manualProfile'])=>{
  const sessions=[ordinary,session('input',{title:'관측 제목',activity:'input',activeTools:{ask:'input'},manualProfile})];
  const props={sessions,activities:activityFor(sessions),selected:null,onSelect:()=>{}};
  return [
   renderToStaticMarkup(createElement(SessionActivityStrip,{...props,species:()=> 'cat' as const})),
   ...[false,true].map(widget=>renderToStaticMarkup(createElement(LightOffice,{...props,observing:true,onRoom:()=>{},widget}))),
  ];
 };
 const unlinked=render();
 const empty=render(profile);
 assert.deepEqual(render({...profile,role:'  '}),empty);
 const assigned=render({...profile,role:'<검증 담당>'});
 const roleMarkup=/<span class="session-manual-role" title="설정 역할 · &lt;검증 담당&gt;">설정 역할 · &lt;검증 담당&gt;<\/span>/;
 for(const [index,html] of assigned.entries()){
  assert.doesNotMatch(unlinked[index],/설정 역할|검증 직원/);
  assert.match(unlinked[index],/관측 제목/);
  assert.doesNotMatch(empty[index],/설정 역할/);
  assert.match(html,/검증 직원 · 수동 프로필/);
  assert.match(html,roleMarkup);
  assert.match(html,/data-kind="input"/);
  assert.equal(html.replace(roleMarkup,''),empty[index]);
 }
 for(const html of assigned.slice(1)){
  assert.ok(html.indexOf('검증 직원')<html.indexOf('미연결 세션'));
 }
});
