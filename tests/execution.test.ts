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
import {createBoardEditor,projectStages} from '../server/board.ts';
import {mutateDirectory,searchEmployeeMemory} from '../server/directory.ts';
import {ExecutionManager,RUN_TIMEOUT_MS,runInstruction} from '../server/execution.ts';
import {createMemoryHttp} from '../server/memory-http.ts';
import {applySnapshotDelta,readBaseline} from '../shared/snapshot-delta.ts';
import {validateRunRoot,loadExecutionSettings} from '../server/execution-config.ts';
import type {OfficeConfig,OfficeTask,Session} from '../shared/contracts.ts';
import type {DriverFactory} from '../server/codex-driver.ts';
import {DatabaseSync} from 'node:sqlite';
import {seedDeletionObservation} from './fixtures/deletion-observation.ts';
const exec=promisify(execFile),tick=()=>new Promise<void>(r=>setImmediate(r));
test('optional task evidence guard rechecks both prepare and start before any runtime dispatch',async t=>{
 const f=await fixture(t);let denied=true,calls=0;f.manager.setReadinessGuard(async(id,revision,root)=>{calls++;assert.equal(id,'task');assert.equal(revision,1);assert.equal(root,f.allowed.path);if(denied)throw Error('evidence not ready');});
 await assert.rejects(f.prepare(),/evidence not ready/);assert.equal(f.manager.view().runs.length,0);denied=false;const run=await f.prepare();denied=true;await assert.rejects(f.manager.mutate({type:'start',runId:run.id}),/evidence not ready/);assert.equal(calls,3);assert.equal(f.calls.length,0);assert.equal(f.manager.view().runs[0].state,'prepared');
});
async function waitFor(test:()=>boolean){for(let i=0;i<100;i++){if(test())return;await new Promise(r=>setTimeout(r,5));}assert.ok(test(),'state deadline');}
async function fixture(t:TestContext,options:{auto?:boolean;badPolicy?:boolean;close?:boolean;disk?:boolean;beforeInventory?:()=>Promise<void>;ready?:Promise<void>;request?:(method:string,cwd:string)=>Promise<unknown>}={}){
 const root=await mkdtemp(path.join(tmpdir(),'office-run-')),repo=path.join(root,'repo'),work=path.join(root,'work');await mkdir(repo);await exec('git',['init','--initial-branch=main',repo]);await writeFile(path.join(repo,'README.md'),'fixture\n');await exec('git',['-C',repo,'add','README.md']);await exec('git',['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixture']);await exec('git',['-C',repo,'worktree','add','-b','fixture-run',work]);
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'P',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
 const allowed={id:'root',projectId:'p',path:await realpath(work)},db=options.disk?path.join(root,'run.sqlite'):':memory:';
 let store=new Store(db);
 const task:OfficeTask={id:'task',projectId:'p',title:'구조 확인',dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['README 존재 확인'],completionNote:'',studioSeat:'document',updatedAt:new Date().toISOString(),source:'manual',revision:1};store.saveBoard({tasks:[task],collaborations:[],revision:1});
 const calls:{method:string;params:any}[]=[];let emit:(m:any)=>void=()=>{},gone:()=>void=()=>{},closes=0;
 const factory:DriverFactory=(_bin,cwd,event,onGone)=>{emit=event;gone=onGone;return {pid:process.pid,ready:options.ready??Promise.resolve(),notify(){},async request(method,params:any){calls.push({method,params});
  if(options.request){const reply=await options.request(method,cwd);if(reply!==undefined)return reply;}
  if(method==='config/read')return {config:{mcp_servers:{fixture:{enabled:true}},hooks:{Stop:[{matcher:'*'}]}}};
  if(method==='thread/start')return {thread:{id:'thread-owned'},model:'fixture-model',cwd,sandbox:{type:options.badPolicy?'dangerFullAccess':'readOnly',networkAccess:false},approvalPolicy:'never'};
  if(method==='mcpServerStatus/list'){await options.beforeInventory?.();return {data:[{runtimeStatus:'disabled',tools:{}}],nextCursor:null};}
  if(method==='turn/start'){queueMicrotask(()=>{emit({method:'turn/started',params:{threadId:'thread-owned',turn:{id:'turn-owned'}}});if(options.auto){emit({method:'item/completed',params:{threadId:'thread-owned',turnId:'turn-owned',item:{id:'answer',type:'agentMessage',text:'확인한 사실: README가 있습니다.'}}});emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'completed'}}});}});return {turn:{id:'turn-owned'}};}
  return {};
 },async close(){closes++;return options.close!==false;}};};
 const settings:import('../server/execution-config.ts').ExecutionSettings={enabled:true,reason:'fixture',bin:'fixture.exe',roots:[allowed]};const manager=new ExecutionManager(store,config,settings,()=>{},factory);
 t.after(async()=>{await manager.stop();store.close();await rm(root,{recursive:true,force:true});});
 const prepare=(key='request')=>manager.mutate({type:'prepare',taskId:'task',taskRevision:1,rootId:'root',requestKey:key});
 const reopen=()=>{store.close();store=new Store(db);return store;};
 return {root,repo,work,config,store,task,allowed,calls,manager,prepare,reopen,emit:(v:any)=>emit(v),gone:()=>gone(),closes:()=>closes,settings,factory};
}
const reportText='보고 작성 지침\n간결한 존댓말로 보고합니다.\n결론에 앞서 확인 가능한 근거를 제시합니다.';
const profileFields={name:'PERSONA_EMPLOYEE_FIXTURE',role:'PERSONA_ROLE_FIXTURE',species:'cat',profileBasis:'fictional',
 principles:'PERSONA_PRINCIPLES_FIXTURE', commitments:'PERSONA_COMMITMENTS_FIXTURE',experience:'PERSONA_EXPERIENCE_FIXTURE',provenance:'PERSONA_PROVENANCE_FIXTURE',
 personality:'PERSONA_PERSONALITY_FIXTURE',speakingStyle:'PERSONA_STYLE_FIXTURE'};

async function reportFixture(t:TestContext,options?:Parameters<typeof fixture>[1]){
 const f=await fixture(t,options);
 const save=(data:Record<string,unknown>)=>{
  const {generation,revision}=f.store.directory();
  return mutateDirectory(f.store,f.config,[],{type:'employee.save',generation,revision,data});
 };
 const employee=save(profileFields).employees[0];
 f.settings.budget={dailyRuns:5,dailyMeetings:2,dailySeconds:600,runSeconds:60};
 const input={type:'prepare',taskId:'task',taskRevision:1,rootId:'root',requestKey:'report',reportStyle:{employeeId:employee.id,optionIds:['evidence-first','polite']}};
 const prepare=(patch:Record<string,unknown>={})=>f.manager.mutate({...input,...patch});
 const unchanged=()=>{
  assert.equal(f.calls.length,0);
  assert.equal(f.manager.view().budget!.reserved.runs,0);
  assert.equal(f.manager.view().budget!.reserved.seconds,0);
  assert.ok(f.manager.view().runs.every(run=>run.state==='prepared'));
 };
 return {...f,employee,save,input,prepare,unchanged};
}

test('report style is opt-in, selection is an allowlist and the start is bound to the exact preview',async t=>{
 const f=await reportFixture(t);
 assert.equal(f.manager.view().reportStyle,undefined);
 await assert.rejects(f.prepare(),/꺼져/);
 f.settings.reportStyleEnabled=true;
 for(const optionIds of [[],['polite','polite'],['polite','PERSONA_RAW_FIXTURE']]){
  await assert.rejects(f.prepare({reportStyle:{employeeId:f.employee.id,optionIds}}),/선택/);
 }
 await assert.rejects(f.prepare({reportStyle:{...f.input.reportStyle,rawText:'PERSONA_RAW_FIXTURE'}}),/선택/);
 await assert.rejects(f.prepare({reportStyle:{...f.input.reportStyle,employeeId:'absent'}}),/직원/);
 const run=await f.prepare(),preview=run.reportPreview!;
 assert.equal(preview.instruction,reportText);
 assert.deepEqual(preview.employee,{id:f.employee.id,name:f.employee.name,profileVersion:1});
 assert.deepEqual((await f.manager.preview(run.id)).reportPreview,preview);
 assert.equal((await f.prepare({reportStyle:{...f.input.reportStyle,optionIds:['polite','evidence-first']}})).reportPreview?.confirmation,preview.confirmation);
 await assert.rejects(f.prepare({reportStyle:{...f.input.reportStyle,optionIds:['polite']}}),/요청 키/);
 await assert.rejects(f.prepare({reportStyle:undefined}),/요청 키/);
 const other=await f.prepare({requestKey:'other-report'});
 for(const confirmation of [undefined,'forged',other.reportPreview!.confirmation]){
  await assert.rejects(f.manager.mutate({type:'start',runId:run.id,confirmation}),/확인값/);
 }
 assert.doesNotMatch(JSON.stringify(f.manager.view().runs),/보고 작성 지침|confirmation|digest|nonce|PERSONA_/);
 f.unchanged();
});

test('local execution configuration requires an explicit true flag for report style', {skip:process.platform!=='win32'}, async t=>{
 const f=await fixture(t),configDir=path.join(f.root,'config'),codexBin=path.join(f.root,'fixture.exe');
 await mkdir(configDir);
 await writeFile(codexBin,'synthetic file for settings validation only');
 const file=path.join(configDir,'execution.local.json');
 const local={enabled:true,roots:[{projectId:'p',path:f.allowed.path}],codexBin};
 for(const reportStyleEnabled of [undefined,false,'true',true]){
  await writeFile(file,JSON.stringify({...local,reportStyleEnabled}));
  const settings=await loadExecutionSettings(f.root,f.config);
  assert.equal(settings.enabled,true);
  assert.equal(settings.reportStyleEnabled,reportStyleEnabled===true);
 }
 await writeFile(file,JSON.stringify({...local,enabled:false,reportStyleEnabled:true}));
 const disabled=await loadExecutionSettings(f.root,f.config);
 assert.equal(disabled.enabled,false);
 assert.equal(disabled.reportStyleEnabled,undefined);
});

test('experiment freezes the preview at reservation and duplicate starts use one read-only mocked turn',async t=>{
 let inventory!:()=>void;
 const blocked=new Promise<void>(resolve=>{inventory=resolve;});
 let closeOther=async()=>{};
 t.after(()=>closeOther());
 const f=await reportFixture(t,{auto:true,disk:true,beforeInventory:()=>blocked});
 f.settings.reportStyleEnabled=true;
 const observed:Session={id:'observed-fixture',projectId:'p',provider:'codex',checkout:f.work,version:'fixture',phase:'active',activity:'reading',summary:'PERSONA_OBSERVED_FIXTURE',activeTools:{},lastEventAt:'2026-01-01',lastObservedAt:'2026-01-01'};
 const edit=(type:string,data:unknown)=>{const {generation,revision}=f.store.directory();return mutateDirectory(f.store,f.config,[observed],{type,generation,revision,data});};
 edit('session.link',{sessionId:observed.id,employeeId:f.employee.id,projectId:observed.projectId,provider:observed.provider});
 edit('note.save',{projectId:'p',employeeId:f.employee.id,title:'fixture memory',text:'PERSONA_MEMORY_FIXTURE',provenance:'fixture',policy:{visibility:'private'}});
 const readMemory=()=>searchEmployeeMemory(f.store,f.config,observed,{projectId:'p',employeeId:f.employee.id,query:'',includeOld:true});
 const memory=readMemory();assert.equal(memory.total,1);
 const board=f.store.board(),seq=f.store.seq;
 const run=await f.prepare();
 const start={type:'start',runId:run.id,confirmation:run.reportPreview!.confirmation};
 const otherStore=new Store(path.join(f.root,'run.sqlite'));
 const otherManager=new ExecutionManager(otherStore,f.config,f.settings,()=>{},f.factory);
 closeOther=async()=>{await otherManager.stop();otherStore.close();};
 const starts=await Promise.all([f.manager.mutate(start),otherManager.mutate(start)]);
 assert.ok(starts.every(value=>value.reportPreview===undefined));
 const owner=f.manager.view().runs[0].controllable?f.manager:otherManager;
 f.save({...profileFields,id:f.employee.id,speakingStyle:'PERSONA_LATE_CHANGE_FIXTURE'});
 inventory();
 await waitFor(()=>f.manager.view().runs[0].state==='completed');
 const turns=f.calls.filter(call=>call.method==='turn/start');
 assert.equal(turns.length,1);
 assert.equal(f.calls.filter(call=>call.method==='thread/start').length,1);
 assert.equal(f.calls.find(call=>call.method==='thread/start')?.params.ephemeral,true);
 assert.deepEqual(turns[0].params.sandboxPolicy,{type:'readOnly',networkAccess:false});
 assert.equal(turns[0].params.approvalPolicy,'never');
 assert.equal(turns[0].params.input[0].text,`${runInstruction(run)}\n\n${reportText}`);
 assert.doesNotMatch(JSON.stringify(f.calls),new RegExp(`PERSONA_|${f.employee.id}`));
 assert.equal(f.manager.view().budget!.reserved.runs,1);
 assert.deepEqual(owner.result(run.id),{text:'확인한 사실: README가 있습니다.',label:'생성된 보고',
  reportAttribution:{employeeId:f.employee.id,profileVersion:run.reportPreview!.employee.profileVersion}});
 assert.deepEqual(f.store.board(),board);
 assert.equal(f.store.seq,seq);
 assert.deepEqual(readMemory(),memory);
 assert.doesNotMatch(JSON.stringify(memory),/보고 작성 지침|생성된 보고|reportPreview/);
 const persisted=JSON.stringify(f.store.db.prepare('SELECT data FROM office_runs').get());
 assert.doesNotMatch(persisted,/README가 있습니다|보고 작성 지침|PERSONA_/);
 await f.manager.mutate(start);
 assert.equal(f.calls.filter(call=>call.method==='turn/start').length,1);
});

test('experiment rechecks profile, card, worktree, model and expiry inside the start transaction',async t=>{
 const f=await reportFixture(t);
 f.settings.reportStyleEnabled=true;
 for(const change of ['model','root','card','expiry','digest','profile','deleted'] as const){
  f.manager.setReadinessGuard(async()=>{});
  const run=await f.prepare({requestKey:`report-${change}`});
  f.manager.setReadinessGuard(async()=>{
   if(change==='model')f.settings.model='changed-model';
   if(change==='root')f.settings.roots=[];
   if(change==='card')f.store.saveBoard({tasks:[{...f.task,revision:2}],collaborations:[],revision:2});
   if(change==='profile')f.save({...profileFields,id:f.employee.id,speakingStyle:'PERSONA_CHANGED_FIXTURE'});
   if(change==='deleted'){
    const {generation,revision}=f.store.directory();
    mutateDirectory(f.store,f.config,[],{type:'employee.delete',generation,revision,data:{id:f.employee.id}});
   }
   assert.equal(f.store.db.isTransaction,false);
   if(change==='expiry'||change==='digest'){
    const row=f.store.db.prepare('SELECT data FROM office_runs WHERE id=?').get(run.id) as {data:string};
    const stored=JSON.parse(row.data);
    if(change==='expiry')stored.createdAt=new Date(Date.now()-15*60*1000).toISOString();
    else stored.reportStyle.optionIds=['unverified-separate'];
    f.store.db.prepare('UPDATE office_runs SET data=? WHERE id=?').run(JSON.stringify(stored),run.id);
   }
  });
  await assert.rejects(f.manager.mutate({type:'start',runId:run.id,confirmation:run.reportPreview!.confirmation}),/바뀌었습니다|만료/);
  await assert.rejects(f.manager.preview(run.id),/바뀌었습니다|만료/);
  f.settings.model=undefined;
  f.settings.roots=[f.allowed];
  if(change==='card')f.store.saveBoard({tasks:[f.task],collaborations:[],revision:3});
  f.unchanged();
 }
});

for(const timing of ['before Start','during the evidence guard'] as const){
 test(`a re-registered checkout at the same path invalidates the report preview ${timing}`,async t=>{
  const f=await reportFixture(t,{auto:true});
  f.settings.reportStyleEnabled=true;
  const run=await f.prepare();
  const replace=async()=>{
   assert.equal(path.resolve(f.work),path.join(f.root,'work'));
   await exec('git',['-C',f.repo,'worktree','remove',f.work]);
   const checkout=timing==='before Start'?['-b','replacement',f.work]:[f.work,'fixture-run'];
   // Reusing the branch and basename in the guard also reuses the registration path.
   await exec('git',['-C',f.repo,'worktree','add',...checkout]);
   assert.equal(await validateRunRoot(f.allowed,f.config),run.cwd);
  };
  if(timing==='before Start')await replace();
  else f.manager.setReadinessGuard(replace);
  await assert.rejects(f.manager.mutate({type:'start',runId:run.id,confirmation:run.reportPreview!.confirmation}),/worktree 연결이 바뀌었습니다/);
  await assert.rejects(f.manager.preview(run.id),/worktree 연결이 바뀌었습니다/);
  await assert.rejects(f.prepare(),/worktree 연결이 바뀌었습니다/);
  f.unchanged();
  assert.equal(f.manager.view().runs.find(value=>value.id===run.id)?.budget,undefined);
  f.manager.setReadinessGuard(async()=>{});
  const fresh=await f.prepare({requestKey:'replacement'});
  await writeFile(path.join(f.work,'ordinary-edit.txt'),'synthetic worktree edit');
  await f.manager.mutate({type:'start',runId:fresh.id,confirmation:fresh.reportPreview!.confirmation});
  await waitFor(()=>f.manager.view().runs.find(value=>value.id===fresh.id)?.state==='completed');
  assert.equal(f.manager.view().budget!.reserved.runs,1);
  assert.equal(f.calls.filter(value=>value.method==='turn/start').length,1);
 });
}

test('experimental preparation can be re-previewed after restart without replaying a report',async t=>{
 const f=await reportFixture(t,{disk:true,auto:true});
 f.settings.reportStyleEnabled=true;
 const prepared=await f.prepare();
 await f.manager.stop();
 const store=f.reopen(),manager=new ExecutionManager(store,f.config,f.settings,()=>{},f.factory);
 assert.deepEqual((await manager.preview(prepared.id)).reportPreview,prepared.reportPreview);
 assert.equal(f.calls.length,0);
 await manager.mutate({type:'start',runId:prepared.id,confirmation:prepared.reportPreview!.confirmation});
 await waitFor(()=>manager.view().runs[0].state==='completed');
 const expected={employeeId:f.employee.id,profileVersion:prepared.reportPreview!.employee.profileVersion};
 const expectedResult={text:'확인한 사실: README가 있습니다.',label:'생성된 보고',reportAttribution:expected};
 assert.deepEqual(manager.view().runs[0].reportAttribution,expected);
 assert.deepEqual(manager.result(prepared.id),expectedResult);
 const initial=store.directory();
 const updated=mutateDirectory(store,f.config,[],{type:'employee.save',generation:initial.generation,revision:initial.revision,data:{...profileFields,id:f.employee.id,name:'UPDATED_EMPLOYEE_FIXTURE'}});
 assert.equal(store.reportStyleEmployees(f.employee.id)[0].profileVersion,expected.profileVersion+1);
 assert.deepEqual(manager.view().runs[0].reportAttribution,expected);
 assert.deepEqual(manager.result(prepared.id),expectedResult);
 const deleted=mutateDirectory(store,f.config,[],{type:'employee.delete',generation:updated.generation,revision:updated.revision,data:{id:f.employee.id}});
 assert.equal(deleted.employees.length,0);
 assert.deepEqual(manager.view().runs[0].reportAttribution,expected);
 await manager.stop();
 const recovered=new ExecutionManager(f.reopen(),f.config,{...f.settings,reportStyleEnabled:false},()=>{},f.factory);
 assert.equal(recovered.view().runs[0].state,'completed');
 assert.equal(recovered.view().runs[0].resultAvailable,false);
 assert.deepEqual(recovered.view().runs[0].reportAttribution,expected);
 assert.throws(()=>recovered.result(prepared.id),/메모리에 없습니다/);
 await assert.rejects(recovered.preview(prepared.id),/찾을 수 없습니다/);
 await recovered.mutate({type:'start',runId:prepared.id,confirmation:prepared.reportPreview!.confirmation});
 assert.equal(f.calls.filter(call=>call.method==='turn/start').length,1);
 await recovered.stop();
});

test('preparation is model-free, idempotent and rejects main, mismatched worktrees and stale task cards',async t=>{
 const f=await fixture(t);const run=await f.prepare();assert.equal(f.calls.length,0);assert.equal((await f.prepare()).id,run.id);assert.equal(f.manager.view().runs.length,1);
 await assert.rejects(f.manager.mutate({type:'prepare',taskId:'task',taskRevision:2,rootId:'root',requestKey:'request'}),/요청 키/);
 await assert.rejects(validateRunRoot({...f.allowed,path:await realpath(f.repo)},f.config),/별도 linked/);
 await assert.rejects(validateRunRoot({...f.allowed,projectId:'unknown'},f.config),/등록된/);
 f.store.saveBoard({tasks:[{...f.task,revision:2}],collaborations:[],revision:2});await assert.rejects(f.manager.mutate({type:'start',runId:run.id}),/바뀌었습니다/);assert.equal(f.calls.length,0);
});
test('saving fictional profile text starts no task and explicit execution receives only its task input',async t=>{
 const f=await fixture(t),directory=f.store.directory();
 f.settings.reportStyleEnabled=true;
 const saved=mutateDirectory(f.store,f.config,[],{type:'employee.save',generation:directory.generation,revision:directory.revision,
  data:{name:'fixture employee',species:'cat',personality:'PROFILE_PERSONALITY_FIXTURE',speakingStyle:'PROFILE_STYLE_FIXTURE'}});
 assert.equal(saved.employees[0].profile?.personality,'PROFILE_PERSONALITY_FIXTURE');
 assert.equal(f.calls.length,0);
 assert.deepEqual(f.manager.view().runs,[]);
 const run=await f.prepare();
 await f.manager.mutate({type:'start',runId:run.id});
 await waitFor(()=>f.calls.some(call=>call.method==='turn/start'));
 assert.doesNotMatch(JSON.stringify(f.calls),/PROFILE_PERSONALITY_FIXTURE|PROFILE_STYLE_FIXTURE|보고 작성 지침/);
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
 const result=f.manager.view().runs[0];assert.deepEqual(f.manager.result(run.id),{text:'확인한 사실: README가 있습니다.'});assert.equal(Object.hasOwn(result,'reportAttribution'),false);assert.match(result.resultHash!,/^[a-f0-9]{64}$/);assert.equal(f.store.board().tasks[0].state,'pending');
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
 test(`P3-1 deleting the card of a previously cancelling run survives ${fault}`, async t => {
  const f = await fixture(t, {disk: true});
  const checkObservation = seedDeletionObservation(f.store, f.config);
  const [observed] = f.store.sessions();
  const initial = f.store.board();
  f.store.saveBoard({...initial, revision: initial.revision + 1,
    tasks: [{...f.task, ownerSessionId: observed.id, state: 'blocked', stage: 'testing'}],
  }, initial.revision);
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
  const edit = createBoardEditor(store, f.config, () => store.sessions(), () => boardNotifications++);
  const before = store.board();
  assert.equal(before.tasks[0].ownerSessionId, observed.id);
  assert.equal(before.tasks[0].state, 'blocked');
  assert.equal(projectStages([observed], before)[0].stage?.taskId, cancelling.taskId);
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
  assert.deepEqual(checkObservation(store).board, expectedAfterFault);
  assert.equal(projectStages(store.sessions(), store.board())[0].stage?.taskId, committed ? undefined : cancelling.taskId);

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
  assert.deepEqual(checkObservation(store).board, expectedAfterFault);

  const resumedEdit = createBoardEditor(store, f.config, () => store.sessions(), () => boardNotifications++);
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
  assert.deepEqual(checkObservation(store).board, deleted);
  assert.deepEqual(projectStages(store.sessions(), store.board()), [observed]);
 });
}

test('failed command evidence stays separate from turn completion and never stores command/output bodies',async t=>{
 const f=await fixture(t),run=await f.prepare();await f.manager.mutate({type:'start',runId:run.id});await waitFor(()=>f.manager.view().runs[0].state==='running');
 const event={method:'item/completed',params:{threadId:'thread-owned',turnId:'turn-owned',item:{id:'command',type:'commandExecution',exitCode:1,command:'secret command',aggregatedOutput:'secret output'}}};f.emit(event);f.emit(event);
 for(let i=0;i<21;i++)f.emit({...event,params:{...event.params,item:{...event.params.item,id:'extra-'+i,exitCode:0}}});
 f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'completed'}}});await waitFor(()=>f.manager.view().runs[0].state==='completed');
 assert.deepEqual(f.manager.view().runs[0].commandResults[0],{id:'command',exitCode:1});assert.equal(f.manager.view().runs[0].commandResults.length,20);assert.equal(f.manager.view().runs[0].commandResultsLimited,true);assert.equal(JSON.stringify(f.manager.view()).includes('secret'),false);assert.equal(f.store.board().tasks[0].state,'pending');
});
for(const reply of ['different','blank','missing','match'] as const)for(const earlyEnd of [true,false])
test(`U009 start ID ${reply}, completion ${earlyEnd?'before':'after'} reply`,async t=>{
 let resolveStart!:(value:unknown)=>void;
 const held=new Promise<unknown>(resolve=>{resolveStart=resolve;});
 const f=await fixture(t,{request:async method=>method==='turn/start'?held:undefined});
 const run=await f.prepare(),start={type:'start',runId:run.id},threadId='thread-owned',turnId='A';
 const started=()=>f.emit({method:'turn/started',params:{threadId,turn:{id:turnId}}});
 const items=()=>{
  f.emit({method:'item/completed',params:{threadId,turnId,item:{type:'commandExecution',id:'cmd',exitCode:1}}});
  f.emit({method:'item/completed',params:{threadId,turnId,item:{type:'agentMessage',text:'ANSWER_A'}}});
 };
 const end=()=>f.emit({method:'turn/completed',params:{threadId,turn:{id:turnId,status:'completed'}}});
 await f.manager.mutate(start);await tick();
 const replyFirst=reply==='match'&&!earlyEnd;
 if(!replyFirst){started();items();}
 if(earlyEnd)end();
 await tick();
 const pending=f.manager.view().runs[0],pendingCloses=f.closes();
 assert.throws(()=>f.manager.result(run.id),/메모리에 없습니다/);
 resolveStart({turn:reply==='missing'?{}:{id:reply==='different'?'B':reply==='blank'?'  ':turnId}});
 await tick();
 if(replyFirst){started();items();end();await tick();}
 const result=f.manager.view().runs[0];
 if(reply==='match'){
  assert.equal(result.state,'completed');assert.equal(result.turnStatus,'completed');
  assert.deepEqual(result.commandResults,[{id:'cmd',exitCode:1}]);
  assert.equal(f.manager.result(run.id).text,'ANSWER_A');assert.match(result.resultHash!,/^[a-f0-9]{64}$/);
 }else{
  assert.deepEqual([result.state,result.turnStatus,result.resultAvailable,!!result.resultHash],['failed',undefined,false,false]);
  assert.equal(result.turnId,undefined);assert.deepEqual(result.commandResults,[]);assert.throws(()=>f.manager.result(run.id),/메모리에 없습니다/);
  assert.doesNotMatch(JSON.stringify(f.store.db.prepare('SELECT data FROM office_runs').all()),/ANSWER_A|resultHash|turnStatus/);
  end();await tick();assert.deepEqual(f.manager.view().runs[0],result);
 }
 assert.equal(pendingCloses,0);assert.equal(pending.turnStatus,undefined);
 assert.deepEqual(pending.commandResults,[]);assert.equal(pending.resultAvailable,false);assert.equal(pending.resultHash,undefined);
 await f.manager.mutate(start);assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);assert.equal(f.closes(),1);
 assert.equal(f.store.board().tasks[0].state,'pending');
});

test('U009 delayed start ignores events before dispatch and unbound results before the turn ID',async t=>{
 const f=await fixture(t,{beforeInventory:async()=>{
  f.emit({method:'turn/started',params:{threadId:'thread-owned',turn:{id:'stale'}}});
  f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'stale',status:'completed'}}});
 },request:async method=>{
  if(method!=='turn/start')return;
  f.emit({method:'item/completed',params:{threadId:'thread-owned',item:{type:'agentMessage',text:'UNBOUND'}}});
  f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{status:'completed'}}});
  for(const turnId of ['', ' \t ']){
   f.emit({method:'turn/started',params:{threadId:'thread-owned',turn:{id:turnId}}});
   f.emit({method:'item/completed',params:{threadId:'thread-owned',turnId,item:{type:'agentMessage',text:'BLANK_ID'}}});
   f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:turnId,status:'failed'}}});
  }
 }});
 const run=await f.prepare();
 await f.manager.mutate({type:'start',runId:run.id});await tick();
 assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);
 assert.equal(f.manager.view().runs[0].state,'running');
 assert.equal(f.manager.view().runs[0].turnId,'turn-owned');
 f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'failed'}}});
 await tick();
 const result=f.manager.view().runs[0];
 assert.equal(result.state,'failed');assert.equal(result.turnStatus,'failed');
 assert.equal(result.resultAvailable,false);assert.equal(result.resultHash,undefined);
 assert.equal(f.closes(),1);
});

for(const fault of ['ready timeout','blank thread ID','blank turn ID','turn/start rejection','turn/start response loss'] as const)
test('U009 no replay after '+fault,async t=>{
 let ready!:()=>void;
 const f=await fixture(t,{ready:fault==='ready timeout'?new Promise<void>(resolve=>{ready=resolve;}):undefined,
  request:async (method,cwd)=>{
   if(method==='thread/start'&&fault==='blank thread ID')return {thread:{id:' '},cwd,sandbox:{type:'readOnly',networkAccess:false},approvalPolicy:'never'};
   if(method!=='turn/start')return;
   if(fault==='blank turn ID')return {turn:{id:' '}};
   if(fault==='turn/start response loss'){
    f.emit({method:'turn/started',params:{threadId:'thread-owned',turn:{id:'turn-owned'}}});
    f.emit({method:'item/completed',params:{threadId:'thread-owned',turnId:'turn-owned',item:{type:'agentMessage',text:'UNCONFIRMED'}}});
    f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'completed'}}});
    await new Promise(resolve=>setTimeout(resolve,15000));
   }
   throw Error('SYNTHETIC_RPC_ERROR');
  }});
 const run=await f.prepare(),start={type:'start',runId:run.id};
 t.mock.timers.enable({apis:['setTimeout']});
 await f.manager.mutate(start);await tick();
 if(fault==='ready timeout'||fault==='turn/start response loss'){
  t.mock.timers.tick(14999);await tick();
  assert.equal(f.manager.view().runs[0].state,fault==='ready timeout'?'starting':'running');
  assert.equal(f.closes(),0);
  t.mock.timers.tick(1);await tick();
 }
 const result=f.manager.view().runs[0];
 assert.equal(result.state,'failed');assert.equal(result.turnStatus,undefined);
 assert.equal(result.turnId,fault==='turn/start response loss'?'turn-owned':undefined);
 assert.equal(result.resultAvailable,false);assert.equal(result.resultHash,undefined);
 assert.doesNotMatch(result.note,/SYNTHETIC_RPC_ERROR/);
 if(fault==='ready timeout')ready();
 f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status:'completed'}}});
 await f.manager.mutate(start);t.mock.timers.tick(RUN_TIMEOUT_MS);await tick();
 assert.deepEqual(f.manager.view().runs[0],result);
 assert.equal(f.calls.filter(c=>c.method==='turn/start').length,fault==='ready timeout'||fault==='blank thread ID'?0:1);
 assert.equal(f.calls.filter(c=>c.method==='turn/interrupt').length,0);
 assert.equal(f.closes(),1);assert.equal(f.store.board().tasks[0].state,'pending');
});

for(const terminal of ['failed','interrupted','completed',undefined] as const)
test('U009 lost interrupt acknowledgement at deadline with '+(terminal??'no terminal event'),async t=>{
 const f=await fixture(t,{request:async method=>{if(method==='turn/interrupt')throw Error('lost reply');}});
 const run=await f.prepare(),start={type:'start',runId:run.id};
 t.mock.timers.enable({apis:['setTimeout']});
 await f.manager.mutate(start);await tick();
 t.mock.timers.tick(RUN_TIMEOUT_MS-1);
 assert.equal(f.manager.view().runs[0].state,'running');
 t.mock.timers.tick(1);await tick();
 await f.manager.mutate({type:'cancel',runId:run.id});
 t.mock.timers.tick(999);await tick();
 assert.equal(f.manager.view().runs[0].state,'cancelling');
 const finish=(status:string)=>f.emit({method:'turn/completed',params:{threadId:'thread-owned',turn:{id:'turn-owned',status}}});
 if(terminal)finish(terminal);
 t.mock.timers.tick(1);await tick();
 const result=f.manager.view().runs[0];
 assert.equal(result.state,terminal??'stopped');assert.equal(result.turnStatus,terminal);
 assert.ok(result.cancelRequestedAt);assert.equal(result.controllable,false);
 finish('failed');finish('completed');await f.manager.mutate(start);await tick();
 assert.deepEqual(f.manager.view().runs[0],result);
 assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);
 assert.deepEqual(f.calls.filter(c=>c.method==='turn/interrupt').map(c=>c.params),[{threadId:'thread-owned',turnId:'turn-owned'}]);
 assert.equal(f.closes(),1);assert.equal(f.store.board().tasks[0].state,'pending');
});

test('runtime deadline requests interruption once and process-only termination is not reported as native interruption',async t=>{
 const f=await fixture(t),run=await f.prepare();t.mock.timers.enable({apis:['setTimeout']});await f.manager.mutate({type:'start',runId:run.id});for(let i=0;i<20&&f.manager.view().runs[0].state!=='running';i++)await tick();
 assert.equal(f.manager.view().runs[0].state,'running');t.mock.timers.tick(RUN_TIMEOUT_MS);await tick();assert.equal(f.manager.view().runs[0].state,'cancelling');assert.equal(f.calls.filter(v=>v.method==='turn/interrupt').length,1);t.mock.timers.tick(1000);await tick();assert.equal(f.manager.view().runs[0].state,'stopped');assert.equal(f.manager.view().runs[0].turnStatus,undefined);t.mock.timers.reset();
});
test('execution HTTP boundary requires loopback origin, explicit intent, bounded JSON and never accepts observed IDs',async t=>{
 let allowTurn!:()=>void;
 const holdTurn=new Promise<void>(resolve=>{allowTurn=resolve;});
 const f=await reportFixture(t,{auto:true,beforeInventory:()=>holdTurn});f.settings.reportStyleEnabled=true;
 let router:ReturnType<typeof createMemoryHttp>,parseErrors=0;
 const server=http.createServer((req,res)=>void router.handle(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const port=(server.address() as AddressInfo).port,base=`http://127.0.0.1:${port}`,control=new AbortController();
 router=createMemoryHttp({port,distRoot:f.root,execution:f.manager,after:()=>[],snapshot:()=>({workspaceRoot:f.root,projects:[],sessions:[],events:[],lastSeq:f.store.seq,board:f.store.board(),directory:f.store.directory(),observer:{mode:'rollout',status:'watching',files:0,parseErrors,unsupported:0,codexHome:'fixture',scope:'fixture'}})});
 t.after(()=>{allowTurn();control.abort();router.closeClients();server.closeAllConnections();server.close();});
 const frameReader=async(query:string,headers:HeadersInit)=>{
  const response=await fetch(base+'/api/events'+query,{headers,signal:AbortSignal.any([control.signal,AbortSignal.timeout(30000)])});
  assert.equal(response.status,200);
  const reader=response.body!.getReader(), decoder=new TextDecoder();let pending='';
  return async()=>{
   while(!pending.includes('\n\n')){const chunk=await reader.read();assert.equal(chunk.done,false);pending+=decoder.decode(chunk.value,{stream:true});}
   const end=pending.indexOf('\n\n'),frame=pending.slice(0,end);pending=pending.slice(end+2);return frame;
  };
 };
 const [local,remote]=await Promise.all([frameReader('?delta=1',{'Sec-Fetch-Site':'same-origin'}),frameReader('',{})]);
 const data=(frame:string)=>frame.split('\n').find(line=>line.startsWith('data: '))!.slice(6);
 const initial=await local();assert.match(initial,/event: baseline/);
 let baseline=readBaseline(data(initial));assert.match(await remote(),/event: snapshot/);
 const headers={'Content-Type':'application/json','X-Office-Intent':'manual',Origin:base};
 assert.equal((await fetch(base+'/api/execution')).status,200);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers:{...headers,Origin:'http://other.invalid'},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers,body:'x'.repeat(16385)})).status,413);
 assert.equal((await fetch(base+'/api/execution',{method:'POST',headers,body:JSON.stringify({type:'cancel',runId:'observed-session'})})).status,404);
 const post=(body:unknown)=>fetch(base+'/api/execution',{method:'POST',headers,body:JSON.stringify(body)});
 const prepared=await post(f.input);assert.equal(prepared.status,200);assert.equal(prepared.headers.get('cache-control'),'no-store');
 const run=await prepared.json(),preview=await fetch(base+'/api/execution?preview='+run.id);
 assert.equal(preview.headers.get('cache-control'),'no-store');assert.deepEqual((await preview.json()).reportPreview,run.reportPreview);
 const assertStreams=async()=>{
  parseErrors++;router.broadcast(true);
  const delta=await local(),snapshot=await remote();
  assert.match(delta,/event: delta/);assert.match(snapshot,/event: snapshot/);
  baseline=applySnapshotDelta(baseline,data(delta));
  assert.equal(baseline.snapshot.observer.parseErrors,parseErrors);
  assert.equal(JSON.parse(data(snapshot)).observer.parseErrors,parseErrors);
  for(const frame of [delta,snapshot,JSON.stringify(baseline.snapshot)]){
   assert.doesNotMatch(frame,/보고 작성 지침|간결한 존댓말로 보고합니다|생성된 보고|README가 있습니다|reportPreview|checkoutDigest|reportAttribution/);
   assert.equal(frame.includes(run.reportPreview.confirmation),false);
  }
  assert.equal(baseline.snapshot.lastSeq,0);
  assert.equal(baseline.snapshot.board?.tasks[0].state,'pending');
 };
 await assertStreams();
 const hostile=await fetch(base+'/api/execution?preview='+run.id,{headers:{Origin:'http://other.invalid'}});assert.equal(hostile.status,403);
 assert.equal((await post({type:'start',runId:run.id})).status,409);
 f.unchanged();
 assert.equal((await post({type:'start',runId:run.id,confirmation:run.reportPreview.confirmation})).status,200);
 await waitFor(()=>f.calls.some(call=>call.method==='mcpServerStatus/list'));
 await assertStreams();
 allowTurn();
 await waitFor(()=>f.manager.view().runs[0].state==='completed');
 const expected={employeeId:f.employee.id,profileVersion:run.reportPreview.employee.profileVersion};
 const listing=await fetch(base+'/api/execution');
 assert.equal(listing.headers.get('cache-control'),'no-store');
 assert.deepEqual((await listing.json()).runs[0].reportAttribution,expected);
 const result=await fetch(base+'/api/execution?result='+run.id);
 assert.equal(result.headers.get('cache-control'),'no-store');
 assert.deepEqual(await result.json(),{text:'확인한 사실: README가 있습니다.',label:'생성된 보고',reportAttribution:expected});
 await assertStreams();
 const snapshot=await fetch(base+'/api/snapshot');assert.doesNotMatch(await snapshot.text(),/보고 작성 지침|생성된 보고|reportPreview|reportAttribution|PERSONA_PERSONALITY_FIXTURE|PERSONA_STYLE_FIXTURE/);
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
