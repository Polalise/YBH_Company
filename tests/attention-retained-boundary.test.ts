import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseAttention,type AttentionIncident} from '../src/attention-state.ts';import {summarizeAttention} from '../src/attention-summary.ts';
const row=(patch:Partial<AttentionIncident>={}):AttentionIncident=>({id:'stored',kind:'input',at:'2026-11-09T00:00:00Z',projectName:'fixture',past:true,acknowledged:false,...patch});
const restore=(value:unknown)=>parseAttention(JSON.stringify({version:1,incidents:[value],seen:[],preferences:{}}));
test('impossible calendar and ambiguous date strings do not become retained or counted clocks',()=>{
 for(const at of ['2026-02-30T00:00:00Z','2025-02-29T00:00:00Z','2026-11-09','11/09/2026','2026-11-09T24:00:00Z','0']){assert.equal(restore(row({at})).incidents.length,0);const count=summarizeAttention([row({at})]);assert.equal(count.total,0);assert.equal(count.excluded,1);}
});
test('empty, padded and control-marked opaque IDs are excluded consistently',()=>{
 for(const id of ['',' padded','padded ','a\nb','a\u200bb']){assert.equal(restore(row({id})).incidents.length,0);assert.equal(summarizeAttention([row({id})]).excluded,1);}
});
test('negative coordinates and null evidence do not survive browser storage validation',()=>{
 const evidence={key:'k',seq:1,source:'rollout',file:'fixture',lineOffset:0,summary:'fixture'};
 for(const invalid of [{...evidence,seq:-1},{...evidence,lineOffset:-1},null]){assert.equal(restore(row({evidence:invalid as any})).incidents.length,0);assert.equal(summarizeAttention([row({evidence:invalid as any})]).excluded,1);}
});
test('valid leap and offset clocks stay literal; readonly counts and confirmations preserve their meaning',()=>{
 for(const at of ['2024-02-29T23:59:59Z','2026-11-09T09:30:00+09:00','2099-01-01T00:00:00Z']){const input=row({at}),before=structuredClone(input),restored=restore(input);assert.equal(restored.incidents.length,1);assert.equal(restored.incidents[0].at,at);assert.equal(restored.incidents[0].past,true);assert.equal(summarizeAttention([input]).total,1);assert.deepEqual(input,before);}
 assert.equal(summarizeAttention([row({acknowledged:true})]).total,0);
});