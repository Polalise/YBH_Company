import {test} from 'node:test';import assert from 'node:assert/strict';import {AttentionLedger,type AttentionIncident} from '../src/attention-state.ts';import {canOpenAttention,attentionNavigation,selectedAttention} from '../src/attention-navigation.ts';
const incident=(patch:Partial<AttentionIncident>={}):AttentionIncident=>({id:'stored',kind:'input',at:'2026-11-09T00:00:00Z',projectId:'p',projectName:'fixture',sessionId:'s',past:true,acknowledged:false,evidence:{key:'k',seq:1,source:'rollout',file:'fixture',lineOffset:0,summary:'fixture'},...patch});
const owner=(provider:any='codex')=>({id:'s',projectId:'p',provider});
const selection={workspace:'A',id:'stored',kind:'input' as const,sessionId:'s',projectId:'p'};
test('switching workspaces detaches the open evidence even when all IDs are reused',()=>{
 const other=incident({projectName:'B'});
 assert.equal(selectedAttention(selection,'B',[],[owner()]),null);
 assert.equal(selectedAttention(selection,'B',[other],[owner()]),null);
 assert.equal(selectedAttention(null,'A',[incident()],[owner()]),null);
});
test('a fallback first session cannot inherit evidence from a different project or provider',()=>{
 const item=incident();
 for(const sessions of [[{...owner(),projectId:'other'}],[owner('claude')],[owner(),owner()]])
  assert.equal(selectedAttention(selection,'A',[item],sessions),null);
 assert.equal(selectedAttention(selection,'A',[],[owner()]),null);
 assert.equal(selectedAttention(selection,'A',[item,item],[owner()]),null);
 assert.equal(selectedAttention(selection,'A',[incident({kind:'failure'})],[owner()]),null);
});
test('same workspace uses the retained incident across refresh and acknowledgement',()=>{
 const ledger=new AttentionLedger();
 ledger.saved.incidents=[incident()];
 for(const acknowledged of [false,true,false]){
  ledger.acknowledge(selection.id,acknowledged);
  const current=selectedAttention(selection,'A',ledger.saved.incidents,[owner()]);
  assert.equal(current,ledger.saved.incidents[0]);
  assert.equal(current?.acknowledged,acknowledged);
 }
});
test('same retained ID/project cannot rebind to another or unknown current provider',()=>{for(const provider of ['claude','work',null,'unknown'])assert.equal(canOpenAttention(incident(),[owner(provider)]),false);assert.equal(canOpenAttention(incident(),[{id:'s',projectId:'p'}]),false);});
test('missing or mismatched provenance never makes an old record a current session navigation target',()=>{for(const source of ['hook','claude','unknown'])assert.equal(canOpenAttention(incident({evidence:{...incident().evidence!,source}}),[owner()]),false);assert.equal(canOpenAttention(incident({evidence:undefined}),[owner()]),false);});
test('permission navigation requires the retained Hook and current Claude pairing',()=>{const permission=incident({kind:'permission',evidence:{...incident().evidence!,source:'hook'}});assert.equal(canOpenAttention(permission,[owner()]),false);assert.equal(canOpenAttention(permission,[owner('claude')]),true);assert.equal(canOpenAttention(incident({kind:'permission'}),[owner('claude')]),false);});
test('paired local sources stay navigable without mutating retained selection or records',()=>{const item=incident(),input=[item],before=structuredClone(input);assert.equal(canOpenAttention(item,[owner()]),true);const claude=incident({evidence:{...item.evidence!,source:'claude'}});assert.equal(canOpenAttention(claude,[owner('claude')]),true);const rebound=attentionNavigation(input,[owner('claude')],'all',false,item.id);assert.equal(rebound.position,-1);assert.equal(rebound.next,undefined);assert.deepEqual(rebound.filtered,input);assert.deepEqual(input,before);});
test('malformed stored clock and duplicate current owners never become movement targets',()=>{assert.equal(canOpenAttention(incident({at:'2026-02-30T00:00:00Z'}),[owner()]),false);assert.equal(canOpenAttention(incident(),[owner(),owner('claude')]),false);});
test('invisible format characters cannot turn matching stored and current IDs into navigation evidence',()=>{for(const field of ['sessionId','projectId'] as const){const bad=incident({[field]:'id\u200bhidden'.replace('\\u200b','\u200b')});const current={...owner(),[field==='sessionId'?'id':'projectId']:bad[field]};assert.equal(canOpenAttention(bad,[current]),false);}});