import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attentionProjectOptions,matchesAttentionProject,projectScope} from '../src/attention-project-filter.ts';
import {attentionNavigation} from '../src/attention-navigation.ts';
import {AttentionLedger,type AttentionIncident} from '../src/attention-state.ts';
const row=(id:string,projectId='p',patch:Partial<AttentionIncident>={}):AttentionIncident=>({id,projectId,projectName:'동일 이름',sessionId:projectId+'-session',kind:'input',at:'2026-11-08T00:00:00Z',evidence:{key:'fixture',seq:1,source:'rollout',file:'fixture',lineOffset:0,summary:'fixture'},past:true,acknowledged:false,...patch});
const sessions=[{id:'p-session',projectId:'p',provider:'codex' as const},{id:'q-session',projectId:'q',provider:'codex' as const}];
test('project options use exact identifiers, not duplicate display names or session availability',()=>{
 const items=[row('a','p'),row('b','q'),row('c','p'),row('d','all'),row('e','connection'),row('f','P')];
 assert.deepEqual(attentionProjectOptions(items).map(x=>x.label),['P','all','connection','p','q']);
 assert.equal(matchesAttentionProject(items[3],projectScope('all')),true);
 assert.equal(matchesAttentionProject(items[3],'connection'),false);
 assert.equal(matchesAttentionProject(items[0],projectScope('P')),false);
});
test('missing and malformed project identities remain in all scope without fabricated project options',()=>{
 for(const projectId of [undefined,'',' ','p\n','p\u200b','x'.repeat(501)]){
  const item=row('a','p',{projectId});assert.deepEqual(attentionProjectOptions([item]),[]);
  assert.equal(matchesAttentionProject(item,'all'),true);assert.equal(matchesAttentionProject(item,'project:'+projectId),false);
 }
});
test('connection events are a separate scope, even with a malformed attached project identity',()=>{
 for(const kind of ['disconnected','recovered'] as const){const item=row('c','p',{kind});assert.equal(matchesAttentionProject(item,'connection'),true);assert.equal(matchesAttentionProject(item,projectScope('p')),false);}
 assert.equal(matchesAttentionProject(row('a'),'connection'),false);
 assert.equal(matchesAttentionProject(row('a'),'unknown'),false);
});

test('connection-only project IDs never create empty project filter options',()=>{
 const items=[row('down','ghost',{kind:'disconnected'}),row('up','ghost',{kind:'recovered'}),row('real','p')];
 const before=structuredClone(items);
 assert.deepEqual(attentionProjectOptions(items),[{value:projectScope('p'),label:'p'}]);
 assert.deepEqual(attentionProjectOptions(items.slice(0,2)),[]);
 assert.deepEqual(attentionNavigation(items,sessions,'all',true,undefined,'connection').filtered.map(i=>i.id),['up','down']);
 assert.deepEqual(items,before);
});
test('project, kind and acknowledgement filters compose across all retained rows and cyclic navigation',()=>{
 const items=[row('q','q'),...Array.from({length:8},(_,i)=>row('p'+i,'p',{kind:i%2?'failure':'input',acknowledged:i===2}))];
 const model=attentionNavigation(items,sessions,'input',false,undefined,projectScope('p'));
 assert.deepEqual(model.filtered.map(x=>x.id),['p6','p4','p0']);assert.equal(model.next?.id,'p6');assert.equal(model.previous?.id,'p0');
 assert.equal(attentionNavigation(items,sessions,'all',true,'p0',projectScope('p')).next?.id,'p7');
 assert.equal(attentionNavigation(items,sessions,'input',true,undefined,projectScope('p')).filtered.length,4);
});
test('cross-project duplicate incident IDs are still excluded before project filtering',()=>{
 const model=attentionNavigation([row('duplicate','p'),row('duplicate','q'),row('good')],sessions,'all',false,undefined,projectScope('p'));
 assert.deepEqual(model.filtered.map(x=>x.id),['good','duplicate']);assert.deepEqual(model.eligible.map(x=>x.id),['good']);
});
test('evicted projects and missing sessions do not silently fall back to another project or selection',()=>{
 const items=[row('q','q')];const absent=attentionNavigation(items,sessions,'all',false,'old',projectScope('p'));
 assert.equal(absent.filtered.length,0);assert.equal(absent.position,-1);assert.equal(absent.next,undefined);
 const missing=attentionNavigation([row('p')],[],'all',false,'old',projectScope('p'));assert.equal(missing.filtered.length,1);assert.equal(missing.eligible.length,0);
});
test('filtering never changes acknowledgement, preferences, seen records, incident evidence or session state',()=>{
 const ledger=new AttentionLedger();ledger.saved.incidents=[row('p'),row('q','q')];const before=structuredClone(ledger.saved);
 for(const item of ledger.saved.incidents)Object.freeze(item);
 for(const scope of ['all','connection',projectScope('p'),projectScope('missing')]){attentionProjectOptions(ledger.saved.incidents);attentionNavigation(ledger.saved.incidents,sessions,'all',true,'p',scope);}
 assert.deepEqual(ledger.saved,before);assert.deepEqual(sessions,[{id:'p-session',projectId:'p',provider:'codex' as const},{id:'q-session',projectId:'q',provider:'codex' as const}]);
});
