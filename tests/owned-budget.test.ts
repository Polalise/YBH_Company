import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../server/store.ts';
import {OwnedBudgetManager} from '../server/owned-budget.ts';
import {validOwnedBudgetPolicy,validOwnedBudgetReport,type OwnedBudgetPolicy} from '../shared/owned-budget.ts';
const policy:OwnedBudgetPolicy={dailyRuns:1,dailyMeetings:1,dailySeconds:360,runSeconds:120};
function transaction<T>(s:Store,work:()=>T){s.db.exec('BEGIN IMMEDIATE');try{const r=work();s.db.exec('COMMIT');return r;}catch(e){s.db.exec('ROLLBACK');throw e;}}
test('budget policy rejects ambiguous limits and reports only local reservation metadata',()=>{
 assert(validOwnedBudgetPolicy(policy));for(const p of [{...policy,extra:true},{...policy,dailyRuns:'1'},{...policy,runSeconds:121},{...policy,dailySeconds:NaN},{...policy,dailyMeetings:-1},null])assert(!validOwnedBudgetPolicy(p));
 const store=new Store(':memory:');try{const b=new OwnedBudgetManager(store,()=>undefined);const r=b.report();assert(validOwnedBudgetReport(r));assert.equal(r.configured,false);assert.equal(r.money,'not-enforced');assert(!validOwnedBudgetReport({...r,runConfirmations:{...r.runConfirmations,closed:1}}));}finally{store.close();}
});
test('preview is free, start reservation is idempotent and atomic rollback leaves no consumed budget',()=>{
 const store=new Store(':memory:');try{const b=new OwnedBudgetManager(store,()=>policy);b.assertAvailable('run');b.previewRun();assert.equal(b.report().reserved.seconds,0);
 assert.throws(()=>transaction(store,()=>{b.startRun('rollback','p');throw Error('rollback');}),/rollback/);assert.equal(b.report().reserved.runs,0);
 transaction(store,()=>b.startRun('first','p'));transaction(store,()=>b.startRun('first','p'));assert.deepEqual(b.report().reserved,{runs:1,meetings:0,seconds:120});assert.equal(b.report().runConfirmations.started,1);assert.throws(()=>transaction(store,()=>b.startRun('second','p')),/소진/);assert.equal(b.report().reserved.runs,1);
 }finally{store.close();}
});
test('durable UTC day windows survive other connections and restart; completion never refunds',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'office-budget-'));t.after(async()=>{assert(path.resolve(dir).startsWith(path.resolve(tmpdir())+path.sep));await rm(dir,{recursive:true,force:true});});const db=path.join(dir,'budget.sqlite');let at=Date.parse('2026-11-22T23:59:59Z');
 const s=new Store(db),b=new OwnedBudgetManager(s,()=>policy,()=>at);transaction(s,()=>b.startRun('first','p'));at+=500;b.confirmClosed('first');assert.equal(b.report().runConfirmations.closed,1);assert.equal(b.report().reserved.seconds,120);s.close();
 const other=new Store(db);try{const second=new OwnedBudgetManager(other,()=>policy,()=>at);assert.throws(()=>second.assertAvailable('run'),/소진/);at+=500;assert.equal(second.report().day,'2026-11-23');assert.equal(second.report().reserved.runs,0);transaction(other,()=>second.startRun('next-day','p'));assert.equal(second.report().reserved.runs,1);assert.equal((other.db.prepare('SELECT COUNT(*) AS n FROM office_budget_reservations').get() as {n:number}).n,2);}finally{other.close();}
});
test('meeting reserves two roles once, binds each run and refuses third or foreign role without double counting',()=>{
 const s=new Store(':memory:');try{const b=new OwnedBudgetManager(s,()=>({...policy,dailyRuns:0}));s.db.exec('CREATE TABLE office_meetings(id TEXT,state TEXT,data TEXT)');s.db.prepare('INSERT INTO office_meetings VALUES(?,?,?)').run('m','running',JSON.stringify({roles:[{runId:'a'},{runId:'b'}]}));transaction(s,()=>b.reserve('meeting','m','p'));b.previewRun('m');transaction(s,()=>b.startRun('a','p','m'));transaction(s,()=>b.startRun('b','p','m'));transaction(s,()=>b.startRun('a','p','m'));
 assert.deepEqual(b.report().reserved,{runs:0,meetings:1,seconds:240});assert.equal(b.report().runConfirmations.started,2);assert.throws(()=>transaction(s,()=>b.startRun('third','p','m')),/범위/);assert.throws(()=>transaction(s,()=>b.startRun('a','foreign','m')),/범위/);assert.throws(()=>b.assertAvailable('meeting'),/소진/);assert.throws(()=>b.assertAvailable('run'),/소진/);assert.equal(b.report().runConfirmations.unconfirmed,2);
 }finally{s.close();}
});
test('a tightened policy is checked at dispatch while existing meeting reservation retains its day and cannot widen runtime',()=>{
 const s=new Store(':memory:');let p={...policy},at=Date.parse('2026-11-22T23:59:59Z');try{const b=new OwnedBudgetManager(s,()=>p,()=>at);s.db.exec('CREATE TABLE office_meetings(id TEXT,state TEXT,data TEXT)');s.db.prepare('INSERT INTO office_meetings VALUES(?,?,?)').run('m','running',JSON.stringify({roles:[{runId:'a'},{runId:'b'}]}));transaction(s,()=>b.reserve('meeting','m','p'));at+=2000;p={...p,runSeconds:30,dailyMeetings:0};const runtime=transaction(s,()=>b.startRun('a','p','m'));assert.equal(runtime.maxRuntimeSeconds,30);assert.equal(b.report().reserved.meetings,0);assert.equal((s.db.prepare('SELECT day FROM office_budget_reservations').get() as {day:string}).day,'2026-11-22');
 }finally{s.close();}
});

test('optional budget schema rollback is retried, and non-busy storage failures are never deferred',()=>{
 const s=new Store(':memory:');try{s.db.exec('BEGIN');const transient=new OwnedBudgetManager(s,()=>policy);assert.equal(transient.report().reserved.runs,0);s.db.exec('ROLLBACK');assert.equal(s.db.prepare("SELECT 1 FROM sqlite_master WHERE name='office_budget_runs'").get(),undefined);assert.equal(transient.report().reserved.runs,0);s.db.exec('DROP TABLE office_budget_runs;DROP TABLE office_budget_reservations;');const original=s.db.exec.bind(s.db);s.db.exec=((sql:string)=>{if(sql.includes('CREATE TABLE IF NOT EXISTS office_budget_reservations'))throw Object.assign(Error('synthetic non-busy IO'),{errcode:10});return original(sql);}) as typeof s.db.exec;assert.throws(()=>new OwnedBudgetManager(s,()=>policy),/synthetic non-busy IO/);}finally{s.close();}
});
