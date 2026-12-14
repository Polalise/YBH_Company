import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import type {OfficeConfig,OfficeTask} from '../shared/contracts.ts';
import type {DriverFactory} from '../server/codex-driver.ts';
import type {ReviewMeeting} from '../shared/meetings.ts';
import {Store} from '../server/store.ts';
import {ExecutionManager} from '../server/execution.ts';
import {MeetingManager,parseSpeech} from '../server/meetings.ts';
import {meetingSource} from '../server/meeting-source.ts';
import {createRequestHandler} from '../server/http.ts';
const exec=promisify(execFile);
async function waitFor(check:()=>boolean){for(let i=0;i<400;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}assert.ok(check(),'state deadline');}
async function fixture(t:TestContext,options:{auto?:boolean;badSecond?:boolean;disagree?:boolean;close?:boolean;changeOnClose?:boolean;tool?:boolean}={}){
 const dir=await mkdtemp(path.join(tmpdir(),'office-meeting-')),repo=path.join(dir,'repo'),work=path.join(dir,'work');await mkdir(repo);await exec('git',['init','--initial-branch=main',repo]);await writeFile(path.join(repo,'README.md'),'fixture\n');await exec('git',['-C',repo,'add','.']);await exec('git',['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixture']);await exec('git',['-C',repo,'worktree','add','-b','review-fixture',work]);
 await writeFile(path.join(work,'review.md'),'SECRET_SOURCE_SENTINEL\nTwo review roles.\n');
 const config:OfficeConfig={workspaceRoot:dir,projects:[{id:'p',name:'P',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
 const store=new Store(':memory:'),task:OfficeTask={id:'task',projectId:'p',title:'버전 검토',artifact:{id:'artifact',name:'검토 문서',version:'v1'},dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['같은 파일 버전을 검토한다.'],completionNote:'',studioSeat:'document',updatedAt:new Date().toISOString(),source:'manual',revision:1};store.saveBoard({tasks:[task],collaborations:[],revision:1});
 const calls:{method:string;params:any;role:number}[]=[],events:((m:any)=>void)[]=[];let count=0;
 const factory:DriverFactory=(_bin,cwd,event)=>{const role=count++,threadId='owned-thread-'+role,turnId='owned-turn-'+role;events.push(event);return {pid:process.pid,ready:Promise.resolve(),notify(){},async request(method,params:any){calls.push({method,params,role});
  if(method==='config/read')return {config:{mcp_servers:{},hooks:{}}};
  if(method==='thread/start')return {thread:{id:threadId},model:'fixture',cwd,sandbox:{type:'readOnly',networkAccess:false},approvalPolicy:'never'};
  if(method==='mcpServerStatus/list')return {data:[],nextCursor:null};
  if(method==='turn/start'){queueMicrotask(()=>{event({method:'turn/started',params:{threadId,turn:{id:turnId}}});if(options.auto!==false){
   if(options.tool)event({method:'item/completed',params:{threadId,turnId,item:{id:'cmd',type:'commandExecution',exitCode:0}}});
   const text=options.badSecond&&role===1?'invalid json':JSON.stringify({position:role?'needs_changes':'no_blocker_found',peerResponse:role?options.disagree?'disagrees':'agrees':'not_applicable',findings:[{line:1,note:'PRIVATE_REVIEW_SENTINEL'}]});
   event({method:'item/completed',params:{threadId,turnId,item:{id:'answer',type:'agentMessage',text}}});event({method:'turn/completed',params:{threadId,turn:{id:turnId,status:'completed'}}});}});return {turn:{id:turnId}};}
  return {};
 },async close(){if(options.changeOnClose&&role===0)await writeFile(path.join(work,'review.md'),'changed\n');return options.close!==false;}};};
 const settings:import('../server/execution-config.ts').ExecutionSettings={enabled:true,meetingsEnabled:true,reason:'fixture',bin:'fixture.exe',roots:[{id:'root',projectId:'p',path:await realpath(work)}]};const execution=new ExecutionManager(store,config,settings,()=>{},factory),meetings=new MeetingManager(store,config,execution);
 t.after(async()=>{await meetings.stop();await execution.stop();store.close();await rm(dir,{recursive:true,force:true});});
 const prepare=(requestKey='request')=>meetings.mutate({type:'prepare',requestKey,taskId:'task',taskRevision:1,rootId:'root',relativePath:'review.md'});
 const start=(m:ReviewMeeting)=>meetings.mutate({type:'start',meetingId:m.id,confirmHash:m.hash});
 const get=(id:string)=>meetings.view().meetings.find(m=>m.id===id)!;
 return {dir,repo,work,store,task,config,settings,calls,events,execution,meetings,prepare,start,get};
}
test('meeting preparation and preview make no model call, bind hash/version, and require separate opt-in',async t=>{
 const f=await fixture(t),m=await f.prepare();assert.equal(f.calls.length,0);assert.equal((await f.prepare()).id,m.id);assert.match((await f.meetings.preview(m.id)).text,/SECRET_SOURCE/);
 await assert.rejects(f.meetings.mutate({type:'start',meetingId:m.id,confirmHash:'wrong'}),/확인값/);
 f.settings.meetingsEnabled=false;await assert.rejects(f.start(m),/꺼져/);assert.equal(f.calls.length,0);
});
test('two sequential owned roles stop after two turns, preserve disagreement, manual conclusion and task remain separate',async t=>{
 const f=await fixture(t,{disagree:true});f.settings.reportStyleEnabled=true;
 const m=await f.prepare();await Promise.all([f.start(m),f.start(m)]);await waitFor(()=>f.get(m.id).state==='returned');
 assert.equal(f.calls.filter(c=>c.method==='turn/start').length,2);const turns=f.calls.filter(c=>c.method==='turn/start');assert.ok(turns.every(c=>c.params.outputSchema));assert.match(turns[1].params.input[0].text,/PRIVATE_REVIEW_SENTINEL/);
 assert.doesNotMatch(JSON.stringify(turns),/보고 작성 지침|간결한 존댓말로 보고합니다/);
 const complete=f.get(m.id);assert.equal(complete.roles[1].peerResponse,'disagrees');assert.equal(complete.conclusion,undefined);assert.equal(f.store.board().tasks[0].state,'pending');assert.deepEqual(f.store.board().collaborations,[]);
 const saved=await f.meetings.mutate({type:'conclude',meetingId:m.id,revision:complete.revision,decision:'hold',note:'원문 추가 확인 필요'});assert.equal(saved.conclusion?.source,'manual');
 await assert.rejects(f.meetings.mutate({type:'conclude',meetingId:m.id,revision:complete.revision,decision:'accept',note:'stale'}),/바뀌었습니다/);
 const persisted=String((f.store.db.prepare('SELECT data FROM office_meetings').get() as any).data)+JSON.stringify(f.store.db.prepare('SELECT data FROM office_runs').all());assert.ok(!persisted.includes('SECRET_SOURCE_SENTINEL'));assert.ok(!persisted.includes('PRIVATE_REVIEW_SENTINEL'));
 await f.start(m);assert.equal(f.calls.filter(c=>c.method==='turn/start').length,2);
});
test('source/card changes block start, second speech and later acceptance',async t=>{
 const f=await fixture(t,{changeOnClose:true}),m=await f.prepare();await f.start(m);await waitFor(()=>f.get(m.id).state==='stale');assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);assert.equal(f.get(m.id).roles[0].state,'returned');
 await assert.rejects(f.meetings.mutate({type:'conclude',meetingId:m.id,revision:f.get(m.id).revision,decision:'accept',note:'no'}),/정상 반환/);
 const next=await f.prepare('new');f.store.saveBoard({tasks:[{...f.task,revision:2,artifact:{...f.task.artifact!,version:'v2'}}],collaborations:[],revision:2});await assert.rejects(f.start(next),/바뀌었습니다/);assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);
});
test('invalid second response is partial, keeps first speech, never synthesizes a third',async t=>{
 const f=await fixture(t,{badSecond:true}),m=await f.prepare();await f.start(m);await waitFor(()=>f.get(m.id).state==='partial');assert.equal(f.meetings.result(m.id).responses.length,1);assert.equal(f.calls.filter(c=>c.method==='turn/start').length,2);assert.equal(f.get(m.id).roles[1].state,'failed');
});
test('unexpected command use invalidates review rather than certifying a result',async t=>{
 const f=await fixture(t,{tool:true}),m=await f.prepare();await f.start(m);await waitFor(()=>f.get(m.id).state==='partial');assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);assert.equal(f.get(m.id).roles[0].position,undefined);
});
test('global reservation blocks ordinary executions and another meeting manager, cancel ack is not completion',async t=>{
 const f=await fixture(t,{auto:false}),m=await f.prepare();await f.start(m);await waitFor(()=>f.calls.some(c=>c.method==='turn/start'));
 const ordinary=await f.execution.mutate({type:'prepare',requestKey:'ordinary',taskId:'task',taskRevision:1,rootId:'root'});await assert.rejects(f.execution.mutate({type:'start',runId:ordinary.id}),/슬롯/);assert.equal(f.execution.view().blockedByMeeting,true);
 const second=new MeetingManager(f.store,f.config,f.execution);const draft=await second.mutate({type:'prepare',requestKey:'other',taskId:'task',taskRevision:1,rootId:'root',relativePath:'review.md'});await assert.rejects(second.mutate({type:'start',meetingId:draft.id,confirmHash:draft.hash}),/종료 확인/);await assert.rejects(second.mutate({type:'cancel',meetingId:m.id}),/현재 연결/);await second.stop();
 await f.meetings.mutate({type:'cancel',meetingId:m.id});assert.equal(f.get(m.id).state,'cancelling');await waitFor(()=>f.get(m.id).state==='cancelled');assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);assert.equal(f.get(m.id).conclusion,undefined);
});
test('unconfirmed process cleanup retains both reservation and ordinary run slot',async t=>{
 const f=await fixture(t,{close:false}),m=await f.prepare();await f.start(m);await waitFor(()=>f.get(m.id).state==='unconfirmed');assert.equal(f.meetings.view().busy,true);assert.equal(f.calls.filter(c=>c.method==='turn/start').length,1);
});
test('an existing ordinary execution blocks a meeting before either review role starts',async t=>{
 const f=await fixture(t,{auto:false}),m=await f.prepare(),ordinary=await f.execution.mutate({type:'prepare',requestKey:'first-ordinary',taskId:'task',taskRevision:1,rootId:'root'});
 await f.execution.mutate({type:'start',runId:ordinary.id});await waitFor(()=>f.calls.some(c=>c.method==='turn/start'));await assert.rejects(f.start(m),/종료 확인/);await f.execution.stop();
});
test('cancellation during review startup is rechecked inside the execution reservation transaction',async t=>{
 const f=await fixture(t),m=await f.prepare(),original=f.execution.startReview.bind(f.execution);
 f.execution.startReview=async(...args)=>{await f.meetings.mutate({type:'cancel',meetingId:m.id});return original(...args);};
 await f.start(m);await waitFor(()=>f.get(m.id).state==='cancelled');assert.equal(f.calls.filter(c=>c.method==='turn/start').length,0);assert.equal(f.execution.view().runs[0].state,'prepared');
});
test('restart never replays roles; returned responses disappear and abandoned reservations release only without active worker',async t=>{
 const f=await fixture(t),m=await f.prepare();await f.start(m);await waitFor(()=>f.get(m.id).state==='returned');const second=new MeetingManager(f.store,f.config,f.execution);assert.throws(()=>second.result(m.id),/메모리에 없습니다/);assert.equal(second.view().meetings[0].responsesAvailable,false);
 const abandoned={...m,id:'abandoned',requestKey:'abandoned',owner:'old',ownerPid:undefined,state:'running',roles:m.roles};f.store.db.prepare('INSERT INTO office_meetings VALUES(?,?,?,?)').run(abandoned.id,abandoned.requestKey,abandoned.state,JSON.stringify(abandoned));const restarted=new MeetingManager(f.store,f.config,f.execution);assert.equal(restarted.view().meetings.find(v=>v.id==='abandoned')?.state,'partial');assert.equal(f.calls.filter(c=>c.method==='turn/start').length,2);await second.stop();await restarted.stop();
});
test('literal source reader rejects escapes, secrets, binary/oversize and symlink escape',async t=>{
 const f=await fixture(t);for(const file of ['../repo/README.md','.git','config/key.txt','nested\\file.md'])await assert.rejects(meetingSource(f.work,file));
 await writeFile(path.join(f.work,'big.txt'),'a'.repeat(32769));await assert.rejects(meetingSource(f.work,'big.txt'),/32 KiB/);await writeFile(path.join(f.work,'binary.txt'),Buffer.from([65,0,66]));await assert.rejects(meetingSource(f.work,'binary.txt'),/형식/);await writeFile(path.join(f.work,'invalid.txt'),Buffer.from([255]));await assert.rejects(meetingSource(f.work,'invalid.txt'),/UTF-8/);
 await symlink(f.repo,path.join(f.work,'outside'),'junction');await assert.rejects(meetingSource(f.work,'outside/README.md'),/worktree 밖/);
 assert.throws(()=>parseSpeech(JSON.stringify({position:'no_blocker_found',peerResponse:'agrees',findings:[]}),0,1));assert.throws(()=>parseSpeech(JSON.stringify({position:'needs_changes',peerResponse:'not_applicable',findings:[{line:2,note:'out of range'}]}),0,1));
});
test('meeting API enforces host/origin/manual JSON boundary and body budget',async t=>{
 const f=await fixture(t);let port=0;const server=http.createServer((req,res)=>createRequestHandler({port,distRoot:f.work,snapshot:()=>({} as any),after:()=>[],clients:new Set(),meetings:f.meetings})(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));port=(server.address() as AddressInfo).port;t.after(()=>{server.close();server.closeAllConnections();});const url=`http://127.0.0.1:${port}/api/meetings`;
 assert.equal((await fetch(url)).status,200);assert.equal((await fetch(url,{method:'POST',body:'{}'})).status,403);assert.equal((await fetch(url,{headers:{Origin:'https://bad.invalid'}})).status,403);assert.equal(await new Promise<number>(resolve=>http.get(url,{headers:{Host:'bad.invalid'}},res=>{res.resume();resolve(res.statusCode!);})),403);
 const headers={'Content-Type':'application/json','X-Office-Intent':'manual',Origin:`http://127.0.0.1:${port}`};assert.equal((await fetch(url,{method:'POST',headers,body:'bad json'})).status,400);assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({large:'x'.repeat(17000)})})).status,413);assert.equal(f.calls.length,0);
});

test('meeting budget reserves two roles once even when standalone runs are disallowed',async t=>{
 const f=await fixture(t);f.settings.budget={dailyRuns:0,dailyMeetings:1,dailySeconds:240,runSeconds:120};const m=await f.prepare();assert.equal(f.execution.view().budget!.reserved.seconds,0);await Promise.all([f.start(m),f.start(m)]);await waitFor(()=>f.get(m.id).state==='returned');assert.equal(f.calls.filter(c=>c.method==='turn/start').length,2);assert.deepEqual(f.execution.view().budget!.reserved,{runs:0,meetings:1,seconds:240});assert.equal(f.execution.view().budget!.runConfirmations.started,2);await assert.rejects(f.prepare('exhausted'),/예산/);
 const run=f.execution.view().runs[0];await assert.rejects(f.execution.mutate({type:'start',runId:run.id}),/회의용/);assert.equal(f.execution.view().budget!.reserved.meetings,1);
});

test('ordinary and internal meeting prepares racing on one request key never adopt each other after INSERT contention',async t=>{
 const f=await fixture(t),m=await f.prepare();f.store.db.prepare('UPDATE office_meetings SET state=?,data=? WHERE id=?').run('running',JSON.stringify({...m,state:'running'}),m.id);f.store.db.exec('BEGIN IMMEDIATE');f.execution.budget.reserve('meeting',m.id,'p');f.store.db.exec('COMMIT');
 let arrived=0,release!:()=>void;const gate=new Promise<void>(r=>{release=r;});f.execution.setReadinessGuard(async()=>{arrived++;if(arrived===2)release();await gate;});const input={type:'prepare',requestKey:'ordinary-internal-race',taskId:'task',taskRevision:1,rootId:'root'};
 const results=await Promise.allSettled([f.execution.mutate(input),f.execution.prepareReview(input,m.id)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);for(const [index,result] of results.entries())if(result.status==='fulfilled')assert.equal(result.value.meetingId,index===1?m.id:undefined);
 assert.equal(f.events.length,0);assert.equal(f.calls.length,0);assert.equal(f.execution.view().runs.length,1);assert.equal(f.execution.view().budget!.runConfirmations.started,0);
});

test('disabling meetings while the start evidence guard awaits prevents the owned worker and model dispatch',async t=>{
 const f=await fixture(t),m=await f.prepare();let startGuard=false;f.execution.setReadinessGuard(async(_task,_revision,_root,meetingId)=>{assert.equal(meetingId,m.id);if(f.execution.view().runs.some(r=>r.state==='prepared')){startGuard=true;await new Promise<void>(resolve=>setImmediate(resolve));f.settings.meetingsEnabled=false;}});
 await f.start(m);await waitFor(()=>['partial','stale'].includes(f.get(m.id).state));assert(startGuard);assert.equal(f.events.length,0,'factory cannot create a worker after the setting changed');assert.equal(f.calls.length,0);assert.equal(f.execution.view().runs[0].state,'prepared');assert.equal(f.execution.view().budget!.runConfirmations.started,0);assert.equal(f.execution.view().budget!.reserved.meetings,1,'failed start does not refund the existing meeting reservation');
});
