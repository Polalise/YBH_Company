import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../server/normalize.ts';
import {normalizeClaude} from '../server/claude.ts';
import {wrapperActivity} from '../server/codex-wrapper.ts';
import {progressHistory} from '../src/progress-state.ts';
import {inputInvocationSummary} from '../shared/input-diagnostics.ts';
import {toolCorrespondence} from '../src/tool-correspondence-state.ts';
import {ToolCorrespondence} from '../src/ToolCorrespondence.tsx';
import {inspectRecordedToolPairs} from '../server/recorded-tool-pairs.ts';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {eventOwnedBy,ownedSessionEvents,latestOwnedWork} from '../src/session-events.ts';
import type {Session,Snapshot,Observation} from '../shared/contracts.ts';
const at='2026-11-22T00:00:00.000Z',s:Session={id:'s',projectId:'p',provider:'claude',checkout:'F:/fixture',version:'synthetic-unknown-runtime',phase:'active',activity:'neutral',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}};
const ctx={session:s,key:'k',file:'fixture.jsonl',offset:0,historical:false};
const assistant={type:'assistant',timestamp:at,message:{role:'assistant',content:[{type:'text',text:'PRIVATE_ROLE_CANARY'},{type:'tool_use',name:'Read',id:'call',input:{}}]}};
test('explicit contradictory Claude roles and meta/transcript copies supply no progress, request, result or return',()=>{
 for(const type of ['assistant','user'])for(const flags of [{isMeta:true},{isCompactSummary:true},{isVisibleInTranscriptOnly:true},{message:{...assistant.message,role:type==='assistant'?'user':'assistant'}}]){
  const raw={...assistant,type,...flags};assert.deepEqual(normalizeClaude(raw,ctx),[]);
  assert.deepEqual(normalizeClaude({...raw,message:{...raw.message,stop_reason:'end_turn',content:[{type:'tool_result',tool_use_id:'call',is_error:false}]}},ctx),[]);
 }
 for(const role of [undefined,'assistant'])assert.deepEqual(normalizeClaude({...assistant,message:{...assistant.message,role}},ctx).map(e=>e.kind),['agent.progress','tool.started']);
});
test('Codex reasoning accepts absent legacy or explicit assistant role, never contradictory role',()=>{
 for(const role of [undefined,'assistant','user','tool',null,{},['assistant']]){const row=normalize({type:'response_item',timestamp:at,payload:{type:'reasoning',role,summary:[{type:'summary_text',text:'PUBLIC_SYNTHETIC'}]}},{...ctx,session:{...s,provider:'codex'}});assert.equal(!!row,role===undefined||role==='assistant');}
});
test('Codex explicit call/result roles and meta copies cannot invent requests or resolve work',()=>{
 const context={...ctx,session:{...s,provider:'codex' as const}};
 for(const [type,role] of [['function_call','assistant'],['custom_tool_call','assistant'],['function_call_output','tool'],['custom_tool_call_output','tool']]){
  const payload={type,name:'read_file',call_id:'call',arguments:'{}',output:'PRIVATE_OUTPUT'};
  for(const actual of [undefined,role,'user',null,{},'contradictory'])assert.equal(!!normalize({type:'response_item',timestamp:at,payload:{...payload,role:actual}},context),actual===undefined||actual===role);
  for(const flag of ['isMeta','isCompactSummary','isVisibleInTranscriptOnly'])for(const onPayload of [false,true])assert.equal(normalize({type:'response_item',timestamp:at,...(!onPayload?{[flag]:true}:{}),payload:{...payload,...(onPayload?{[flag]:true}:{})}},context),undefined);
 }
});
test('damaged tool names remain explicit unknown requests without being repaired into known tools',()=>{
 for(const name of ['Re\nad','Sk\u200bill','read_\u0000file','x'.repeat(101),'']){
  const claude=normalizeClaude({...assistant,message:{content:[{type:'tool_use',name,id:'call',input:{}}]}},ctx);assert.equal(claude.at(-1)?.tool,'unknown');assert.equal(claude.at(-1)?.activity,'neutral');
  const codex=normalize({type:'response_item',timestamp:at,payload:{type:'function_call',name,call_id:'call',arguments:'{}'}},{...ctx,session:{...s,provider:'codex'}})!;assert.equal(codex.tool,'unknown');assert.equal(codex.activity,'neutral');assert.equal(codex.toolId,'call');
  const native=normalize({type:'event_msg',timestamp:at,payload:{type:'item_started',item:{type:'McpToolCall',server:'chrome_devtools',tool:name,id:'call',arguments:{}}}},{...ctx,session:{...s,provider:'codex'}})!;assert.equal(native.tool,'unknown');assert.equal(native.activity,'neutral');assert.equal(native.detail,undefined);
 }
});
test('wrapper conditional, shadowed, quoted and unreachable calls do not claim a purpose',()=>{
 for(const code of ['if(false){tools.read_file({})}','if(flag){tools.read_file({})}','flag && tools.read_file({})','flag ? tools.read_file({}) : null','for(;;){tools.read_file({})}','try{tools.read_file({})}catch{}','const tools={read_file(){}};tools.read_file({})','tools.read_file({});const tools=local','tools=local;tools.read_file({})','const {tools}=local;tools.read_file({})','throw Error();tools.read_file({})','"tools.read_file({})"','tools.read_file({'])assert.deepEqual(wrapperActivity(code,s.checkout),{activity:'executing'},code);
 assert.equal(wrapperActivity('await Promise.all([tools.read_file({}),tools.list_dir({})])',s.checkout).activity,'reading');
});
test('wrapper reassignment rejects destructuring targets before and after a syntactic tool request',()=>{
 const call='await tools.read_file({path:"fixture.ts"});';
 for(const target of ['({tools}=local);','[tools]=local;','({nested:{tools}}=local);','[first,...tools]=local;','({alias:tools}=local);','({value:tools=local}=other);','for(tools of local){}','for(tools in local){}','++tools;','tools--;','delete tools.read_file;'])for(const code of [target+call,call+target])assert.deepEqual(wrapperActivity(code,s.checkout),{activity:'executing'},code);
 assert.equal(wrapperActivity('({other}=local);'+call,s.checkout).activity,'reading');
 assert.equal(wrapperActivity('[other]=local;'+call,s.checkout).activity,'reading');
 assert.equal(wrapperActivity('result=await tools.read_file({path:"fixture.ts"});',s.checkout).activity,'reading');
});
test('progress body is scoped before display, including unsupported/foreign evidence',()=>{
 const e=normalizeClaude(assistant,ctx)[0];assert.equal(progressHistory(s,[e]).length,1);
 for(const patch of [{projectId:'q'},{sessionId:'other'},{evidence:{...e.evidence,source:'rollout' as const}},{progress:{kind:'reasoning-summary' as const,text:'PRIVATE'}}])assert.deepEqual(progressHistory(s,[{...e,...patch}]),[]);
 assert.deepEqual(progressHistory({...s,provider:undefined},[e]),[]);
});
test('structured request consumer separates explicit turns and excludes unknown reuse, duplicate evidence and damaged turns',()=>{
 const request=(turnId?:string,key='one')=>({...normalizeClaude({...assistant,message:{content:[{type:'tool_use',name:'Skill',id:'shared-call',input:{}}]}},{...ctx,key})[0],turnId});
 const summarize=(events:ReturnType<typeof request>[])=>inputInvocationSummary({sessions:[s],events} as Snapshot);
 assert.equal(summarize([request('a'),request('b','two')]).skillRequests,2);
 for(const events of [[request(),request(undefined,'two')],[request('a'),request('a','two')],[request('a'),request(undefined,'two')],[request('a'),request('b')],[request('a'),request('bad\nturn','two')]]){const out=summarize(events);assert.equal(out.skillRequests,null);assert.equal(out.excluded,2);}
 assert.equal(summarize([request()]).skillRequests,1);
});
test('received UI and retained CLI share all 324 bounded start/result/turn/order/outcome/restore combinations',()=>{
 let checked=0;
 for(const starts of [0,1,2])for(const ends of [0,1,2])for(const turn of ['same','missing','different'])for(const reversed of [false,true])for(const historical of [false,true])for(const outcome of ['succeeded','failed','unknown'] as const){
  const event=(kind:'tool.started'|'tool.completed',i:number):Observation=>({key:kind+i,sessionId:'s',projectId:'p',occurredAt:at,observedAt:at,kind,activity:'neutral',summary:'PRIVATE_SUMMARY_CANARY',tool:'Read',toolId:'PRIVATE_TOOL_ID',...(turn==='missing'?{}:{turnId:turn==='different'&&kind==='tool.completed'?'b':'a'}),outcome:kind==='tool.completed'?outcome:undefined,evidence:{source:'claude',file:'PRIVATE_FILE_CANARY',lineOffset:0,historical}});
  let events=[...Array.from({length:starts},(_,i)=>event('tool.started',i)),...Array.from({length:ends},(_,i)=>event('tool.completed',i))];if(reversed)events.reverse();const received=events.map((e,i)=>({...e,seq:i+1})),before=structuredClone(received),ui=toolCorrespondence(s,received);assert.equal(ui.kind,'received-window');if(ui.kind!=='received-window')continue;
  const ambiguous=starts>1||ends>1||turn==='different'&&starts>0&&ends>0;
  assert.equal(ui.requests,starts);assert.equal(ui.results,ends);assert.equal(ui.pairs,!ambiguous&&starts===1&&ends===1?1:0);assert.equal(ui.startOnly,!ambiguous&&starts===1&&ends===0?1:0);assert.equal(ui.resultOnly,!ambiguous&&ends===1&&starts===0?1:0);assert.equal(ui.ambiguousGroups,ambiguous?1:0);assert.equal(ui.resultBeforeStartPairs,ui.pairs&&reversed?1:0);assert.equal(ui.pairsWithMatchingRecordedTurnIds,ui.pairs&&turn==='same'?1:0);
  if(events.length){const cli=inspectRecordedToolPairs({projectId:'p',sessionId:'s',provider:'claude',fromSeq:1,throughSeq:events.length},received.map(e=>({seq:e.seq,event:e})));for(const key of ['pairs','startOnly','resultOnly','ambiguousGroups','ambiguousRows','resultBeforeStartPairs','pairsWithMatchingRecordedTurnIds','pairedResults'] as const)assert.deepEqual(ui[key],cli[key]);}
  assert.deepEqual(received,before);assert.doesNotMatch(JSON.stringify(ui),/PRIVATE/);checked++;
 }
 assert.equal(checked,324);
});
test('common detail scopes duplicates, recovery, missing sequence, mixed owners and process/connection claims',()=>{
 const e={...normalizeClaude({...assistant,message:{content:[{type:'tool_use',name:'Read',id:'call',input:{}}]}},ctx)[0],seq:1};
 assert.equal(toolCorrespondence(s,[e,{...e}]).kind,'unknown');assert.equal(toolCorrespondence(s,[{...e,seq:undefined}]).kind,'unknown');assert.equal(toolCorrespondence({...s,projectionRecovery:{source:'fixture',untilOffset:1,untilAt:at}},[e]).kind,'unknown');
 const scoped=toolCorrespondence(s,[e,{...e,projectId:'other'},{...e,evidence:{...e.evidence,source:'rollout'}}]);assert.equal(scoped.kind,'received-window');if(scoped.kind==='received-window')assert.equal(scoped.requests,1);
 for(const observing of [false,true]){const html=renderToStaticMarkup(createElement(ToolCorrespondence,{session:s,events:[e],observing}));assert.match(html,/공급자 프로세스 생존·실제 도구 실행은 미확인/);assert.match(html,/실제 검증 성공이나 업무 완료가 아닙니다/);assert.match(html,/일부 자료/);assert.doesNotMatch(html,/PRIVATE_ROLE_CANARY|fixture.jsonl|shared-call|aria-live/);}
});
test('PC/mobile latest work and activity consumers reject mixed owners before selecting an event',()=>{
 const base={...normalizeClaude({...assistant,message:{content:[{type:'tool_use',name:'Read',id:'call',input:{}}]}},ctx)[0],detail:{label:'OWN_DETAIL',targets:[]}},foreign={...base,key:'foreign',projectId:'q',detail:{label:'FOREIGN_DETAIL',targets:[]}},wrongProvider={...base,key:'provider',evidence:{...base.evidence,source:'rollout' as const}},progress={...base,key:'progress',kind:'agent.progress' as const,detail:{label:'PROGRESS_IS_NOT_WORK',targets:[]}};
 const events=[base,foreign,wrongProvider,progress],before=structuredClone(events);assert.equal(eventOwnedBy(s,foreign),false);assert.deepEqual(ownedSessionEvents([s],events),[base,progress]);assert.equal(latestOwnedWork([s],events).get(s.id)?.detail?.label,'OWN_DETAIL');assert.equal(latestOwnedWork([s,s],events).size,0);assert.equal(latestOwnedWork([{...s,provider:undefined}],events).size,0);assert.deepEqual(events,before);
 const hook={...base,kind:'session.ended' as const,evidence:{...base.evidence,source:'hook' as const}};assert(eventOwnedBy(s,hook));assert(!eventOwnedBy({...s,provider:'work'},hook));
});
