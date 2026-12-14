import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {Store} from '../server/store.ts';
import {createBoardEditor} from '../server/board.ts';
import {mutateDirectory} from '../server/directory.ts';
import {ExecutionManager,RUN_TIMEOUT_MS} from '../server/execution.ts';
import {createRequestHandler} from '../server/http.ts';
import {validateRunRoot,loadExecutionSettings} from '../server/execution-config.ts';
import type {OfficeConfig,OfficeTask} from '../shared/contracts.ts';
import type {DriverFactory} from '../server/codex-driver.ts';
import {DatabaseSync} from 'node:sqlite';
const exec=promisify(execFile),tick=()=>new Promise<void>(r=>setImmediate(r));
test('optional task evidence guard rechecks both prepare and start before any runtime dispatch',async t=>{
 const f=await fixture(t);let denied=true,calls=0;f.manager.setReadinessGuard(async(id,revision,root)=>{calls++;assert.equal(id,'task');assert.equal(revision,1);assert.equal(root,f.allowed.path);if(denied)throw Error('evidence not ready');});
 await assert.rejects(f.prepare(),/evidence not ready/);assert.equal(f.manager.view().runs.length,0);denied=false;const run=await f.prepare();denied=true;await assert.rejects(f.manager.mutate({type:'start',runId:run.id}),/evidence not ready/);assert.equal(calls,3);assert.equal(f.calls.length,0);assert.equal(f.manager.view().runs[0].state,'prepared');
});
async function waitFor(test:()=>boolean){for(let i=0;i<100;i++){if(test())return;await new Promise(r=>setTimeout(r,5));}assert.ok(test(),'state deadline');}
async function fixture(t:TestContext,options:{auto?:boolean;badPolicy?:boolean;close?:boolean;disk?:boolean}={}){
 const root=await mkdtemp(path.join(tmpdir(),'office-run-')),repo=path.join(root,'repo'),work=path.join(root,'work');await mkdir(repo);await exec('git',['init','--initial-branch=main',repo]);await writeFile(path.join(repo,'README.md'),'fixture\n');await exec('git',['-C',repo,'add','README.md']);await exec('git',['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixture']);await exec('git',['-C',repo,'worktree','add','-b','fixture-run',work]);
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'P',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
 const allowed={id:'root',projectId:'p',path:await realpath(work)},db=options.disk?path.join(root,'run.sqlite'):':memory:';
 let store=new Store(db);
 const task:OfficeTask={id:'task',projectId:'p',title:'구조 확인',dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['README 존재 확인'],completionNote:'',studioSeat:'document',updatedAt:new Date().toISOString(),source:'manual',revision:1};store.saveBoard({tasks:[task],collaborations:[],revision:1});
 const calls:{method:string;params:any}[]=[];let emit:(m:any)=>void=()=>{},gone:()=>void=()=>{},closes=0;
 const factory:DriverFactory=(_bin,cwd,event,onGone)=>{emit=event;gone=onGone;return {pid:process.pid,ready:Promise.resolve(),notify(){},async request(method,params:any){calls.push({method,params});
  if(method==='config/read')return {config:{mcp_servers:{fixture:{enabled:true}},hooks:{Stop:[{matcher:'*'}]}}};
  if(method==='thread/start')return {thread:{id:'thread-owned'},model:'fixture-model',cwd,sandbox:{type:options.badPolicy?'dangerFullAccess':'readOnly',networkAccess:false},approvalPolicy:'never'};
  if(method==='mcpServerStatus/list')return {data:[{runtimeStatus:'disabled',tools:{}}],nextCursor:null};
  if(method==='turn/start'){queueMicrotask(()=>{emit({method:'turn/started',params:{threadId:'thread-owned',turn:{id:'turn-owned'}}});if(options.auto){emit({method:'item/completed',params:{threadId:'thread-owned',turnId:'turn-owned',item:{id:'answer',type:'agentMessage',text:'확인한 사실: README가 있습니다.'}}});emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'completed'}}});}});return {turn:{id:'turn-owned'}};}
  return {};
 },async close(){closes++;return options.close!==false;}};};
 const settings:import('../server/execution-config.ts').ExecutionSettings={enabled:true,reason:'fixture',bin:'fixture.exe',roots:[allowed]};const manager=new ExecutionManager(store,config,settings,()=>{},factory);
 t.after(async()=>{await manager.stop();store.close();await rm(root,{recursive:true,force:true});});
 const prepare=(key='request')=>manager.mutate({type:'prepare',taskId:'task',taskRevision:1,rootId:'root',requestKey:key});
 const reopen=()=>{store.close();store=new Store(db);return store;};
 return {root,repo,work,config,store,task,allowed,calls,manager,prepare,reopen,emit:(v:any)=>emit(v),gone:()=>gone(),closes:()=>closes,settings,factory};
}
test('preparation is model-free, idempotent and rejects main, mismatched worktrees and stale task cards',async t=>{
 const f=await fixture(t);const run=await f.prepare();assert.equal(f.calls.length,0);assert.equal((await f.prepare()).id,run.id);assert.equal(f.manager.view().runs.length,1);
 await assert.rejects(f.manager.mutate({type:'prepare',taskId:'task',taskRevision:2,rootId:'root',requestKey:'request'}),/요청 키/);
 await assert.rejects(validateRunRoot({...f.allowed,path:await realpath(f.repo)},f.config),/별도 linked/);
 await assert.rejects(validateRunRoot({...f.allowed,projectId:'unknown'},f.config),/등록된/);
 f.store.saveBoard({tasks:[{...f.task,revision:2}],collaborations:[],revision:2});await assert.rejects(f.manager.mutate({type:'start',runId:run.id}),/바뀌었습니다/);assert.equal(f.calls.length,0);
});
test('saving fictional profile text starts no task and explicit execution receives only its task input',async t=>{
 const f=await fixture(t),directory=f.store.directory();
 const saved=mutateDirectory(f.store,f.config,[],{type:'employee.save',generation:directory.generation,revision:directory.revision,
  data:{name:'fixture employee',species:'cat',personality:'PROFILE_PERSONALITY_FIXTURE',speakingStyle:'PROFILE_STYLE_FIXTURE'}});
 assert.equal(saved.employees[0].profile?.personality,'PROFILE_PERSONALITY_FIXTURE');
 assert.equal(f.calls.length,0);
 assert.deepEqual(f.manager.view().runs,[]);
 const run=await f.prepare();
 await f.manager.mutate({type:'start',runId:run.id});
 await waitFor(()=>f.calls.some(call=>call.method==='turn/start'));
 assert.doesNotMatch(JSON.stringify(f.calls),/PROFILE_PERSONALITY_FIXTURE|PROFILE_STYLE_FIXTURE/);
});
test('double start dispatches exactly one owned thread/turn and global slot rejects another run',async t=>{
 const f=await fixture(t),a=await f.prepare(),b=await f.prepare('second');await Promise.all([f.manager.mutate({type:'start',runId:a.id}),f.manager.mutate({type:'start',runId:a.id})]);await waitFor(()=>f.manager.view().runs.find(r=>r.id===a.id)?.state==='running');
 assert.equal(f.calls.filter(v=>v.method==='turn/start').length,1);await assert.rejects(f.manager.mutate({type:'start',runId:b.id}),/1개/);
 const second=new ExecutionManager(f.store,f.config,f.settings,()=>{},f.factory);assert.equal(second.view().runs.find(r=>r.id===a.id)?.state,'unconfirmed');await assert.rejects(second.mutate({type:'start',runId:b.id}),/1개/);assert.equal(f.manager.view().runs.find(r=>r.id===a.id)?.state,'running');await second.stop();
 const owned=f.manager.view().runs.find(r=>r.id===a.id)!;assert.equal(owned.threadId,'thread-owned');assert.equal(owned.turnId,'turn-owned');
 assert.deepEqual(f.calls.find(v=>v.method==='turn/start')!.params.sandboxPolicy,{type:'readOnly',networkAccess:false});assert.deepEqual(f.calls.find(v=>v.method==='thread/start')!.params.config.mcp_servers,{fixture:{enabled:false}});
 for(let i=0;i<31;i++){const r={...b,id:'draft-'+i,requestKey:'draft-key-'+i};f.store.db.prepare('INSERT INTO office_runs(id,request_key,state,data) VALUES(?,?,?,?)').run(r.id,r.requestKey,r.state,JSON.stringify(r));}assert.equal(f.manager.view().runs.length,30);assert.equal(f.manager.view().totalRuns,33);assert.ok(f.manager.view().runs.some(r=>r.id===a.id));
});
test('RPC cancellation acknowledgement is not final, foreign events cannot finish it and interrupt is not repeated',async t=>{
 const f=await fixture(t),run=await f.prepare();await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='running');
 const pending=await f.manager.mutate({type:'cancel',runId:run.id});assert.equal(pending.state,'cancelling');await f.manager.mutate({type:'cancel',runId:run.id});await tick();assert.equal(f.calls.filter(v=>v.method==='turn/interrupt').length,1);assert.equal(f.manager.view().runs[0].state,'cancelling');
 f.emit({method:'turn/completed',params:{threadId:'foreign',turn:{id:'turn-owned',status:'completed'}}});assert.equal(f.manager.view().runs[0].state,'cancelling');
 f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'interrupted'}}});await waitFor(()=>f.manager.view().runs[0].state==='interrupted');assert.equal(f.closes(),1);
});
test('completion retains metadata and memory answer, does not complete the manual card or persist response/tool bodies',async t=>{
 const f=await fixture(t,{auto:true}),run=await f.prepare();await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='completed');
 const result=f.manager.view().runs[0];assert.equal(f.manager.result(run.id).text,'확인한 사실: README가 있습니다.');assert.match(result.resultHash!,/^[a-f0-9]{64}$/);assert.equal(f.store.board().tasks[0].state,'pending');
 const raw=JSON.stringify(f.store.db.prepare('SELECT data FROM office_runs').all());assert.equal(raw.includes('README가 있습니다'),false);assert.equal(raw.includes('읽기 전용 작업입니다'),false);
 const recovered=new ExecutionManager(f.store,f.config,f.settings,()=>{},f.factory);assert.equal(recovered.view().runs[0].state,'completed');assert.throws(()=>recovered.result(run.id),/메모리에 없습니다/);assert.equal(f.calls.filter(v=>v.method==='turn/start').length,1);await recovered.stop();
});
test('unexpected disconnect and failed close do not become success and quarantine blocks new runs',async t=>{
 const f=await fixture(t,{close:false}),a=await f.prepare(),b=await f.prepare('second');await f.manager.mutate({type:'start',runId:a.id});await waitFor(()=>f.manager.view().runs.find(v=>v.id===a.id)?.state==='running');f.gone();await waitFor(()=>f.manager.view().runs.find(v=>v.id===a.id)?.state==='unconfirmed');
 await assert.rejects(f.manager.mutate({type:'start',runId:b.id}),/1개/);assert.equal(f.manager.view().runs.find(v=>v.id===a.id)?.turnStatus,undefined);
});
test('unsafe runtime permissions stop before turn dispatch, unknown and observed session IDs are never controlled',async t=>{
 const f=await fixture(t,{badPolicy:true}),run=await f.prepare();await assert.rejects(f.manager.mutate({type:'cancel',runId:'observed-session'}),/찾을 수 없습니다/);await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='failed');assert.equal(f.calls.some(v=>v.method==='turn/start'),false);
 assert.equal((await loadExecutionSettings(f.root,f.config)).enabled,false);
});
test('restart never replays work or kills a recorded PID; only absent owned process can release quarantine',async t=>{
 const f=await fixture(t),run=await f.prepare();run.state='running';run.owner='previous-instance';run.ownerPid=2147483646;run.workerPid=process.pid;run.threadId='old';run.turnId='old-turn';f.store.db.prepare('UPDATE office_runs SET state=?,data=? WHERE id=?').run(run.state,JSON.stringify(run),run.id);
 const recovered=new ExecutionManager(f.store,f.config,f.settings,()=>{},f.factory);assert.equal(recovered.view().runs[0].state,'unconfirmed');assert.equal(recovered.view().runs[0].controllable,false);assert.equal(f.calls.length,0);
 run.workerPid=2147483646;f.store.db.prepare('UPDATE office_runs SET data=? WHERE id=?').run(JSON.stringify(run),run.id);assert.equal(recovered.view().runs[0].state,'stopped');assert.equal(f.calls.length,0);await recovered.stop();
});

for (const fault of ['before-write', 'after-commit-before-reply'] as const) {
 test(`deleting the card of a previously cancelling run survives ${fault}`, async t => {
  const f = await fixture(t, {disk: true});
  const prepared = await f.prepare();
  // Only the test PID is probed for liveness. The persisted run has no local driver.
  const cancelling = {
   ...prepared,
   state: 'cancelling',
   owner: 'previous-instance',
   ownerPid: process.pid,
   workerPid: process.pid,
   cancelRequestedAt: prepared.updatedAt,
   threadId: 'previous-thread',
   turnId: 'previous-turn',
  };
  const data = JSON.stringify(cancelling);
  f.store.db.prepare('UPDATE office_runs SET state=?, data=? WHERE id=?').run(cancelling.state, data, cancelling.id);
  await f.manager.stop();

  let store = f.store;
  let boardNotifications = 0;
  let driverCreations = 0;
  const edit = createBoardEditor(store, f.config, () => [], () => boardNotifications++);
  const before = store.board();
  const request = {type: 'task.delete', revision: before.revision, data: {id: cancelling.taskId}};
  const deleted = {...before, tasks: [], revision: before.revision + 1};
  const committed = fault === 'after-commit-before-reply';
  const injected = new Error(`Injected board failure: ${fault}`);
  const save = store.saveBoard;
  let saveAttempts = 0;
  store.saveBoard = (candidate, expectedRevision) => {
   saveAttempts++;
   assert.equal(expectedRevision, request.revision);
   if (committed) save.call(store, candidate, expectedRevision);
   throw injected;
  };
  try {
   assert.throws(() => edit(request), error => error === injected);
  } finally {
   store.saveBoard = save;
  }
  assert.equal(saveAttempts, 1);
  assert.equal(boardNotifications, 0);
  const expectedAfterFault = committed ? deleted : before;
  assert.deepEqual(store.board(), expectedAfterFault);

  const reopen = () => {
   store = f.reopen();
   const manager = new ExecutionManager(store, f.config, f.settings, () => {}, () => {
    driverCreations++;
    throw new Error('Recovery must not create a runtime');
   });
   t.after(() => manager.stop());
   return manager;
  };
  const assertNoResult = (manager: ExecutionManager, runId: string) => {
   assert.equal(manager['results'].size, 0);
   const run = manager.view().runs.find(record => record.id === runId);
   assert.ok(run);
   assert.equal(run.resultAvailable, false);
   assert.throws(() => manager.result(runId), {status: 404});
  };
  const assertCancellationUnconfirmed = async (manager: ExecutionManager) => {
   const {runs, totalRuns} = manager.view();
   assert.equal(totalRuns, 1);
   const [run] = runs;
   assert.equal(run.id, cancelling.id);
   assert.equal(run.state, 'unconfirmed');
   assert.equal(run.controllable, false);
   assert.equal(run.cancelRequestedAt, cancelling.cancelRequestedAt);
   assert.equal(run.turnStatus, undefined);
   assert.equal(run.resultAvailable, false);
   assert.equal(run.resultHash, undefined);
   assert.deepEqual(run.commandResults, []);
   assert.throws(() => manager.result(run.id), {status: 404});
   await assert.rejects(manager.mutate({type: 'cancel', runId: run.id}), {status: 409});
   assertNoResult(manager, run.id);
   await manager.mutate({type: 'start', runId: run.id});
   assertNoResult(manager, run.id);
   assert.deepEqual(
    {...store.db.prepare('SELECT state, data FROM office_runs WHERE id=?').get(run.id)},
    {state: 'cancelling', data},
   );
   assert.equal(driverCreations, 0);
  };
  const recovered = reopen();
  assert.deepEqual(store.board(), expectedAfterFault);
  await assertCancellationUnconfirmed(recovered);

  const resumedEdit = createBoardEditor(store, f.config, () => [], () => boardNotifications++);
  if (!committed) assert.deepEqual(resumedEdit(request), deleted);
  const staleSave = t.mock.method(store, 'saveBoard');
  try {
   assert.throws(() => resumedEdit(request), {status: 409});
   assert.equal(staleSave.mock.callCount(), 0);
  } finally {
   staleSave.mock.restore();
  }
  assert.equal(boardNotifications, committed ? 0 : 1);
  await recovered.stop();
  const restarted = reopen();
  assert.deepEqual(store.board(), deleted);
  await assertCancellationUnconfirmed(restarted);
 });
}

test('failed command evidence stays separate from turn completion and never stores command/output bodies',async t=>{
 const f=await fixture(t),run=await f.prepare();await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='running');
 const event={method:'item/completed',params:{threadId:'thread-owned',turnId:'turn-owned',item:{id:'command',type:'commandExecution',exitCode:1,command:'secret command',aggregatedOutput:'secret output'}}};f.emit(event);f.emit(event);
 for(let i=0;i<21;i++)f.emit({...event,params:{...event.params,item:{...event.params.item,id:'extra-'+i,exitCode:0}}});
 f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'completed'}}});await waitFor(()=>f.manager.view().runs[0].state==='completed');
 assert.deepEqual(f.manager.view().runs[0].commandResults[0],{id:'command',exitCode:1});assert.equal(f.manager.view().runs[0].commandResults.length,20);assert.equal(f.manager.view().runs[0].commandResultsLimited,true);assert.equal(JSON.stringify(f.manager.view()).includes('secret'),false);assert.equal(f.store.board().tasks[0].state,'pending');
});
test('runtime deadline requests interruption once and process-only termination is not reported as native interruption',async t=>{
 const f=await fixture(t),run=await f.prepare();t.mock.timers.enable({apis:['setTimeout']});await f.manager.mutate({type:'start',runId:run.id});for(let i=0;i<20&&f.manager.view().runs[0].state!=='running';i++)await tick();
 assert.equal(f.manager.view().runs[0].state,'running');t.mock.timers.tick(RUN_TIMEOUT_MS);await tick();assert.equal(f.manager.view().runs[0].state,'cancelling');assert.equal(f.calls.filter(v=>v.method==='turn/interrupt').length,1);t.mock.timers.tick(1000);await tick();assert.equal(f.manager.view().runs[0].state,'stopped');assert.equal(f.manager.view().runs[0].turnStatus,undefined);t.mock.timers.reset();
});
test('execution HTTP boundary requires loopback origin, explicit intent, bounded JSON and never accepts observed IDs',async t=>{
 const f=await fixture(t);let port=0;
 const handler=()=>createRequestHandler({port,distRoot:f.root,clients:new Set(),execution:f.manager,after:()=>[],snapshot:()=>({workspaceRoot:f.root,projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}})});
 const server=http.createServer((req,res)=>void handler()(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));port=(server.address() as AddressInfo).port;t.after(()=>{server.closeAllConnections();server.close();});const base=`http://127.0.0.1:${port}`;
 const headers={'Content-Type':'application/json','X-Office-Intent':'manual',Origin:base};
 assert.equal((await fetch(base+'/api/execution')).status,200);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers:{...headers,Origin:'http://other.invalid'},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers,body:'x'.repeat(16385)})).status,413);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers,body:JSON.stringify({type:'cancel',runId:'observed-session'})})).status,404);
 assert.equal(f.calls.length,0);
});
test('ownership persistence failure closes its worker before any model dispatch',async t=>{
 const f=await fixture(t),run=await f.prepare(),prepare=f.store.db.prepare.bind(f.store.db);let rejected=false;
 t.mock.method(f.store.db,'prepare',(sql:string)=>{const statement=prepare(sql);if(!sql.startsWith('UPDATE office_runs SET state'))return statement;return new Proxy(statement,{get(target,key){if(key==='run')return (...args:any[])=>{if(!rejected&&JSON.parse(args[1]).workerPid){rejected=true;throw Error('synthetic write failure');}return target.run(...args);};const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;}});});
 await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='failed');assert.equal(f.closes(),1);assert.equal(f.calls.some(v=>v.method==='turn/start'),false);
});

test('daily budget is free at prepare, rechecked after evidence awaits and duplicate starts consume once',async t=>{
 const f=await fixture(t,{auto:true});f.settings.budget={dailyRuns:1,dailyMeetings:0,dailySeconds:120,runSeconds:120};const a=await f.prepare(),b=await f.prepare('next');assert.equal(f.manager.view().budget!.reserved.runs,0);
 let awaiting=0,release!:()=>void;const barrier=new Promise<void>(r=>{release=r;});f.manager.setReadinessGuard(async()=>{awaiting++;if(awaiting===2)release();await barrier;});
 const results=await Promise.allSettled([f.manager.mutate({type:'start',runId:a.id}),f.manager.mutate({type:'start',runId:b.id})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);await waitFor(()=>f.manager.view().runs.some(r=>r.state==='completed'));assert.equal(f.calls.filter(r=>r.method==='turn/start').length,1);assert.equal(f.manager.view().budget!.reserved.runs,1);assert.equal(f.manager.view().budget!.reserved.seconds,120);
 const winner=results.find(r=>r.status==='fulfilled')!;await f.manager.mutate({type:'start',runId:winner.status==='fulfilled'?winner.value.id:a.id});assert.equal(f.manager.view().budget!.reserved.runs,1);assert.equal(f.manager.view().budget!.runConfirmations.closed,1);
});

test('policy changes during the async start guard cannot dispatch or charge an unavailable budget',async t=>{
 const f=await fixture(t);f.settings.budget={dailyRuns:1,dailyMeetings:0,dailySeconds:120,runSeconds:120};const run=await f.prepare();f.manager.setReadinessGuard(async()=>{f.settings.budget={...f.settings.budget!,dailyRuns:0};});await assert.rejects(f.manager.mutate({type:'start',runId:run.id}),/예산/);assert.equal(f.calls.length,0);assert.equal(f.manager.view().budget!.reserved.runs,0);assert.equal(f.manager.view().runs[0].state,'prepared');
});

test('configured per-run time requests cancellation at its own deadline without claiming provider cost enforcement',async t=>{
 const f=await fixture(t);f.settings.budget={dailyRuns:1,dailyMeetings:0,dailySeconds:1,runSeconds:1};const run=await f.prepare();t.mock.timers.enable({apis:['setTimeout']});await f.manager.mutate({type:'start',runId:run.id});for(let i=0;i<20&&f.manager.view().runs[0].state!=='running';i++)await tick();assert.equal(f.manager.view().runs[0].state,'running');assert.equal(f.manager.view().runs[0].budget!.maxRuntimeSeconds,1);t.mock.timers.tick(1000);await tick();assert.equal(f.manager.view().runs[0].state,'cancelling');assert.equal(f.manager.view().budget!.reserved.seconds,1);assert.equal(f.manager.view().budget!.money,'not-enforced');assert.equal(f.manager.view().budget!.runConfirmations.closed,0);t.mock.timers.tick(1000);await tick();assert.equal(f.manager.view().runs[0].state,'stopped');assert.equal(f.manager.view().budget!.runConfirmations.closed,1);t.mock.timers.reset();
});

test('missing legacy budget tables under a real writer lock block both prepare and start before dispatch, then recover after unlock',async t=>{
 const f=await fixture(t,{disk:true,auto:true});f.settings.budget={dailyRuns:1,dailyMeetings:0,dailySeconds:120,runSeconds:120};const run=await f.prepare();f.store.db.exec('DROP TABLE office_budget_runs;DROP TABLE office_budget_reservations;');const writer=new DatabaseSync(path.join(f.root,'run.sqlite'));writer.exec('BEGIN IMMEDIATE');
 try{const view=f.manager.view();assert.equal(view.enabled,false);assert.equal(view.budget,undefined);assert.equal(view.budgetUnavailable,true);await assert.rejects(f.prepare('blocked-prepare'),/예산.*미확인/);await assert.rejects(f.manager.mutate({type:'start',runId:run.id}),/예산.*미확인/);assert.equal(f.calls.length,0);assert.equal(f.closes(),0);assert.equal(f.manager.view().runs[0].state,'prepared');assert.equal(f.store.seq,0);}finally{if(writer.isTransaction)writer.exec('ROLLBACK');writer.close();}
 await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='completed');assert.equal(f.manager.view().budget!.reserved.runs,1);assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);assert.equal(f.store.seq,0);
});
