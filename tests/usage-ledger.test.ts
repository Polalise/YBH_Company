import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {UsageLedger} from '../server/usage-ledger.ts';
import {parseUsageLedgerQuery,summarizeUsageLedger,usageCounterDelta,type UsageLedgerRow} from '../shared/usage-ledger.ts';
import {Store} from '../server/store.ts';
import type {Observation,Session} from '../shared/contracts.ts';
const from='2026-11-01T00:00:00.000Z',until='2026-11-02T00:00:00.000Z',query={from,until};
const time=(n:number)=>new Date(Date.parse(from)+n*1000).toISOString();
const session:Session={id:'s',provider:'codex',projectId:'p',checkout:'fixture',version:'fixture',phase:'unknown',activity:'neutral',activeTools:{},summary:'fixture',lastEventAt:from,lastObservedAt:from,context:{schema:'ybh-session-context/v1',coverage:'bounded-log-metadata',model:{value:'fixture-model',source:'turn_context.model',occurredAt:from}}};
const source={pathKey:'a'.repeat(64),generation:'fixture-physical-id'};
function event(n:number,input=n*100,extra:Partial<Observation>={}):Observation{return {key:'key'+n,sessionId:'s',projectId:'p',kind:'usage.observed',activity:'neutral',summary:'metadata',occurredAt:time(n),observedAt:time(n),evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:n,historical:true},usage:{occurredAt:time(n),observedAt:time(n),source:'codex-rollout',file:'fixture.jsonl',lineOffset:n,status:'reported',accountScope:'unknown',modelScope:'unknown',tokens:{input,cachedInput:input/2,output:input/5,reasoningOutput:input/10,total:input*1.2}},...extra};}
const row=(n:number,extra:Partial<UsageLedgerRow>={}):UsageLedgerRow=>({id:''+n,stream:'stream',sessionId:'s',projectId:'p',provider:'codex',occurredAt:time(n),observedAt:time(n),offset:n,tokens:{input:n*100,cachedInput:n*50,output:n*20,reasoningOutput:n*10,total:n*120},contextModel:'fixture-model',...extra});
test('ledger requires bounded explicit UTC range and versioned complete manual rates',()=>{
 assert.deepEqual(parseUsageLedgerQuery(query),query);
 for(const bad of [{...query,from:'2026-02-30T00:00:00.000Z'},{...query,from:until},{...query,extra:1},{...query,budget:10},{...query,until:'2028-11-02T00:00:00.000Z'}])assert.throws(()=>parseUsageLedgerQuery(bad));
 const rate={version:'fixture-v1',currency:'USD',source:'manual fixture, not a provider price',model:'fixture-model',from,until,inputPerMillion:2,cachedInputPerMillion:1,outputPerMillion:4};
 assert.equal(parseUsageLedgerQuery({...query,rate,budget:0}).rate?.version,'fixture-v1');
 for(const bad of [{...rate,inputPerMillion:Infinity},{...rate,source:''},{...rate,model:''},{...rate,currency:'usd'}])assert.throws(()=>parseUsageLedgerQuery({...query,rate:bad}));
});
test('adjacent counter deltas never add cumulative or last-request samples and reject resets/partial inversions',()=>{
 assert.deepEqual(usageCounterDelta({row:row(2),previous:row(1)},query),{input:100,cachedInput:50,output:20,reasoningOutput:10,total:120});
 for(const pair of [{row:row(1)},{row:row(1),previous:row(2)},{row:row(2),previous:row(1,{stream:'other'})},{row:row(2),previous:row(1,{occurredAt:'2026-10-31T23:59:59.000Z'})},{row:row(2,{tokens:{input:150,cachedInput:150}}),previous:row(1)},{row:row(2,{tokens:{input:99}}),previous:row(1)}])assert.equal(usageCounterDelta(pair,query),undefined);
 assert.equal(usageCounterDelta({row:row(2,{tokens:{input:200,cachedInput:250}}),previous:row(1,{tokens:{input:100,cachedInput:200}})},query),undefined,'invalid endpoint subsets cannot become a plausible priced delta');
});
test('zero remains reported, first baseline unallocated, input/cache and output/reasoning priced once',()=>{
 const rate={version:'fixture',currency:'USD',source:'test fixture',model:'fixture-model',from,until,inputPerMillion:2,cachedInputPerMillion:1,outputPerMillion:4};
 const report=summarizeUsageLedger([{row:row(1)},{row:row(2),previous:row(1)},{row:row(3,{tokens:row(2).tokens}),previous:row(2)}],{...query,rate,budget:0});
 assert.equal(report.groups[0].unallocated,1);assert.equal(report.groups[0].intervals,2);assert.equal(report.groups[0].tokens.total,120);assert.equal(report.estimate,(50*2+50*1+20*4)/1e6);assert.equal(report.budgetExceeded,true);
 const unpriced=summarizeUsageLedger([{row:row(2,{contextModel:undefined}),previous:row(1)}],{...query,rate});assert.equal(unpriced.estimate,undefined);assert.equal(unpriced.groups[0].unpriced,1);
 const multiple=summarizeUsageLedger([{row:row(2),previous:row(1)},{row:row(2,{sessionId:'child',parentSessionId:'s'}),previous:row(1,{sessionId:'child'})}],{...query,rate});assert.equal(multiple.estimate,undefined,'unknown parent-inclusive counters cannot create whole-session sum');
});
test('partially missing token fields retain independent coverage instead of silently reporting whole-period totals',()=>{
 const report=summarizeUsageLedger([{row:row(2),previous:row(1)},{row:row(3,{tokens:{output:60}}),previous:row(2)}],query),group=report.groups[0];
 assert.equal(group.intervals,2);assert.equal(group.tokens.input,100);assert.equal(group.tokens.output,40);assert.equal(group.covered.input,1);assert.equal(group.covered.output,2);
});
test('durable store atomically preserves metadata, deduplicates/reorders and never changes activity seq',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());store.append(event(2),session,false,source);store.append(event(1),session,false,source);store.append(event(2),session,false,source);
 assert.equal(store.seq,0);assert.equal(store.recent().length,0);assert.equal(store.sessions()[0].phase,'unknown');
 const report=store.usageLedger.read(query,['p']);assert.equal(report.rows,2);assert.equal(report.groups[0].tokens.input,100);assert.equal(report.groups[0].unallocated,1);
 assert.throws(()=>store.usageLedger.read({...query,projectId:'other'},['p']));assert.equal(store.usageLedger.read(query,[]).rows,0);
});
test('source epoch reset and physical replacement create unallocated baselines without duplicate replay',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const ledger=new UsageLedger(db);ledger.record(event(1),session,source);ledger.record(event(2),session,source);
 ledger.resetSource(source.pathKey);ledger.record(event(1),session,source);ledger.record(event(3),session,source);ledger.record(event(4),session,source);
 ledger.record(event(5),session,{...source,generation:'new-file'});
 const report=ledger.read(query,['p']);assert.equal(report.rows,5);assert.equal(report.groups[0].tokens.input,200);assert.equal(report.groups[0].unallocated,3);
 db.exec("WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<9999) INSERT INTO usage_source_epochs SELECT printf('%064x',x),0 FROM n");
 ledger.resetSource('c'.repeat(64));ledger.record(event(6),session,source);assert.equal(ledger.read(query,['p']).rows,5,'unknown epoch cap cannot continue a possibly reset stream');assert.equal(ledger.read(query,['p']).storageLimited,true);
});
test('copied source counter ranges and conflicting offsets remain unallocated instead of counting twice',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const ledger=new UsageLedger(db);
 for(const n of [1,2,3])ledger.record(event(n),session,source);
 const copy={...source,pathKey:'b'.repeat(64)};for(const n of [1,2,3])ledger.record(event(n,n*100,{key:'copy'+n}),session,copy);
 let report=ledger.read(query,['p']);assert.equal(report.groups[0].tokens.input,undefined);assert.equal(report.groups[0].unallocated,6);
 ledger.record(event(3,500,{key:'offset-conflict'}),session,source);report=ledger.read(query,['p']);assert.equal(report.groups[0].tokens.input,undefined);
});
test('storage failure rolls both ledger insertion and latest projection back for tailer retry',t=>{
 const store=new Store(':memory:');t.after(()=>store.close());store.db.exec("CREATE TRIGGER fail_session BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT,'fixture-failure');END");
 assert.throws(()=>store.append(event(1),session,false,source),/fixture-failure/);assert.equal(store.usageLedger.read(query,['p']).rows,0);assert.equal(store.seq,0);
 store.db.exec('DROP TRIGGER fail_session');store.append(event(1),session,false,source);assert.equal(store.usageLedger.read(query,['p']).rows,1);
});
test('optional schema installation rolled back with a record is retried instead of caching readiness',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const ledger=new UsageLedger(db);
 db.exec('DROP TABLE usage_samples;BEGIN');ledger.record(event(1),session,source);db.exec('ROLLBACK');
 ledger.record(event(1),session,source);assert.equal(ledger.read(query,['p']).rows,1);
});
test('query and retention caps stop allocation and expose uncollected ranges',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());const ledger=new UsageLedger(db),data=JSON.stringify(row(1));
 db.prepare('INSERT INTO usage_streams(stream) VALUES(?)').run('stream');
 db.prepare(`WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<100000) INSERT INTO usage_samples SELECT 'cap-'||x,'stream',x,?,'p','s',? FROM n`).run(time(1),data);
 const report=ledger.read(query,['p']);assert.equal(report.rows,10000);assert.equal(report.limited,true);
 ledger.record(event(8),session,source);assert.equal(db.prepare('SELECT count(*) AS n FROM usage_samples').get()!.n,100000);assert.equal(ledger.read(query,['p']).storageLimited,true);
});
