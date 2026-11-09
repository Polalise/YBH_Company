import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {handoffText,emptyHandoffNotes,makeHandoff,type HistoryEvidence,type HistoryPage} from '../shared/history.ts';
import {isHistoryCallKind,historyCallIdentity} from '../shared/history-call-identity.ts';
import {HistoryRecordList} from '../src/HistoryRecordList.tsx';
const at='2026-11-08T10:00:00.000Z';
function surfaces(kind:unknown,toolId:unknown,partialSession=false){
 const record:HistoryEvidence={seq:1,key:'e',projectId:'p',projectName:'P',sessionId:'s',sessionName:'S',occurredAt:at,observedAt:at,kind:kind as HistoryEvidence['kind'],activity:'editing',toolId:toolId as string,targets:[],source:{kind:'hook',file:'fixture',byteOffset:0,historical:false},partialSession};
 const page:HistoryPage={filters:{projectId:'p',sessionId:'',from:at,to:at,failuresOnly:false},records:[record],anchor:1,fetchedAt:at,coverage:{days:30,pageSize:50,scanned:1,scanLimit:5000,periodClamped:false,partialSession,skipped:0,byteLimited:false}};
 const bundle=makeHandoff(page,[record],['1:e'],emptyHandoffNotes(),at),before=structuredClone(bundle);
 const txt=handoffText(bundle),html=renderToStaticMarkup(createElement(HistoryRecordList,{page,selected:[],disabled:false,locked:false,onToggle:()=>{throw Error('unexpected mutation');}}));
 assert.deepEqual(bundle,before);assert.equal(bundle.evidence[0].toolId,toolId);
 return {txt,html};
}
test('known call kinds share safe, missing and invalid identity presentation',()=>{
 for(const kind of ['tool.started','tool.completed','permission.requested'])for(const id of ['call-a',undefined,'token:CANARY',null,'x'.repeat(1001)]){
  const {txt,html}=surfaces(kind,id);assert.equal(isHistoryCallKind(kind),true);
  const expected=id===undefined?'미제공 · 호출 대응 미확인':historyCallIdentity(id)===null?'미확인 · 표시 형식을 확인하지 못해 원문 제외':'call-a';
  assert.ok(txt.includes(expected));assert.ok(html.includes(expected));assert.doesNotMatch(txt+html,/CANARY/);
 }
});
test('non-call and unknown kinds never display optional identity on either surface',()=>{
 for(const kind of ['session.ended','session.observed','turn.started','turn.returned','turn.interrupted','future.kind']){
  const {txt,html}=surfaces(kind,'SCOPE_CANARY');assert.equal(isHistoryCallKind(kind),false);
  assert.doesNotMatch(txt+html,/SCOPE_CANARY|도구 호출 ID:/);
 }
});
test('partial collection warning survives hidden session-end identity and no completion claim is added',()=>{
 const {txt,html}=surfaces('session.ended','HIDDEN_CANARY',true);
 assert.match(txt,/세션 이력: 일부 수집/);assert.match(html,/세션 이력 일부/);
 assert.match(txt,/업무 완료와 별도/);assert.match(html,/업무 완료와 별도/);
 assert.doesNotMatch(txt+html,/HIDDEN_CANARY/);
});
test('shared identifier boundary rejects controls and known credential forms without coercion',()=>{
 for(const value of [undefined,{}, {toString(){throw Error('coercion');}},'call\n','call\u202e','ghp_CANARY','https://private.invalid'])assert.equal(historyCallIdentity(value),null);
 assert.equal(historyCallIdentity('x'.repeat(1000)),'x'.repeat(1000));
});
