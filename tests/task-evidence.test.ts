import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,realpath,link,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {Store} from '../server/store.ts';
import {TaskEvidenceManager} from '../server/task-evidence.ts';
import {FileWorkReader} from '../server/file-work.ts';
import {normalize} from '../server/normalize.ts';
import {createRequestHandler} from '../server/http.ts';
import {isTaskEvidenceReport} from '../shared/task-evidence.ts';
import type {OfficeConfig,OfficeTask,Session,Collaboration,Snapshot} from '../shared/contracts.ts';
import type {ExecutionView} from '../shared/execution.ts';
import type {GitHubObservation} from '../shared/github.ts';
const exec=promisify(execFile),at='2026-11-22T00:00:00.000Z';
async function fixture(t:TestContext){
 const root=await mkdtemp(path.join(tmpdir(),'office-evidence-')),repo=path.join(root,'repo'),work=path.join(root,'work'),work2=path.join(root,'work2');await mkdir(repo);await exec('git',['init','--initial-branch=main',repo]);await exec('git',['-C',repo,'config','core.autocrlf','false']);await writeFile(path.join(repo,'README.md'),'fixture\n');await exec('git',['-C',repo,'add','README.md']);await exec('git',['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixture']);await exec('git',['-C',repo,'worktree','add','-b','one',work]);await exec('git',['-C',repo,'worktree','add','-b','two',work2]);
 const head=(await exec('git',['-C',repo,'rev-parse','HEAD'])).stdout.trim(),store=new Store(':memory:');
 const task:OfficeTask={id:'task',projectId:'p',title:'검토',dependsOn:[],ownerSessionId:'s',stage:'review',state:'pending',acceptanceCriteria:['검사 확인'],completionNote:'',artifact:{id:'artifact',name:'결과',version:head},studioSeat:'document',updatedAt:at,source:'manual',revision:1};
 const sessions:Session[]=[{id:'s',projectId:'p',provider:'codex',checkout:await realpath(work),version:'fixture',phase:'active',activity:'editing',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}},{id:'s2',projectId:'p',provider:'codex',checkout:await realpath(work2),version:'fixture',phase:'active',activity:'editing',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}}];
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'P',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
 store.saveBoard({tasks:[task],collaborations:[],revision:1});
 const execution:ExecutionView={enabled:true,reason:'fixture',model:'fixture',roots:[{id:'one',projectId:'p',path:sessions[0].checkout},{id:'two',projectId:'p',path:sessions[1].checkout}],runs:[],maxRuntimeSeconds:120};
 let now=Date.parse(at),calls=0;
 const observation:GitHubObservation={url:'https://github.com/example/repo/pull/1',state:'ready',stale:false,checkedAt:at,attemptedAt:at,refreshAfter:at,data:{url:'https://github.com/example/repo/pull/1',number:1,repository:'example/repo',headSha:head,baseSha:head,baseBranch:'main',headBranch:'one',state:'OPEN',draft:false,merged:false,checks:[{kind:'head',sha:head,verified:true,limited:false,entries:[{name:'test',state:'passed',status:'COMPLETED',conclusion:'SUCCESS'}]}],checksState:'passed',review:{decision:'APPROVED',requested:0,limited:false,currentApprovals:1,previousApprovals:0,changesRequested:0,previousChangesRequested:0}}};
 const manager=new TaskEvidenceManager(store,config,{sessions:()=>sessions,execution:()=>execution,now:()=>now,github:async()=>{calls++;return structuredClone(observation);}});
 const capture=(id='task',sessionId='s',paths=['README.md'])=>manager.mutate({type:'capture',taskId:id,taskRevision:store.board().tasks.find(t=>t.id===id)!.revision,sessionId,paths});
 const change=(patch:Partial<OfficeTask>,collaborations:Collaboration[]=store.board().collaborations)=>{const board=store.board();store.saveBoard({...board,tasks:board.tasks.map(v=>v.id==='task'?{...v,...patch}:v),collaborations,revision:board.revision+1});};
 const reviewLink=():Collaboration=>({id:'review',projectId:'p',taskId:'task',kind:'review-handoff',requesterSessionId:'s',reviewerSessionId:'s2',artifactId:task.artifact!.id,artifactVersion:head,state:'incorporated',note:'검토 결과를 확인하고 반영함',source:'manual',updatedAt:at,revision:1,history:[{state:'returned',note:'검토 반환',occurredAt:at},{state:'incorporated',note:'반영',occurredAt:at}]});
 t.after(async()=>{store.close();assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 return {root,repo,work,work2,task,sessions,config,store,manager,capture,head,execution,observation,change,reviewLink,tick:(n=1000)=>{now+=n;},calls:()=>calls};
}
test('explicit files bind actual bytes, physical identity, checkout, Git commit and manual artifact without exposing source text',async t=>{
 const f=await fixture(t),before=JSON.stringify(f.store.board()),report=await f.capture();assert(isTaskEvidenceReport(report,'task',1));assert(report.fresh);assert(report.capture);assert.equal(report.capture.files[0].sha256,createHash('sha256').update('fixture\n').digest('hex'));assert.equal(report.capture.head,f.head);assert.equal(report.capture.files[0].matchesCommit,true);assert.equal(report.capture.files[0].commitBlob?.length,40);assert(report.blocks.includes('review-unconfirmed'));assert(report.blocks.includes('checks-unconfirmed'));assert.equal(report.eligible,false);assert.equal(JSON.stringify(f.store.board()),before);assert(!JSON.stringify(report).includes(f.root));assert(!JSON.stringify(report).includes('fixture\n'));
 const second=await f.capture();assert.notEqual(second.capture!.id,report.capture.id);assert.equal(second.capture!.digest,report.capture.digest);
});
test('paths reject traversal, absolute paths, ADS, Git internals, aliases, malformed containers and oversized files without replacing previous evidence',async t=>{
 const f=await fixture(t),first=await f.capture();
 for(const paths of [[],['../README.md'],['/README.md'],['C:/README.md'],['README.md:secret'],['.git/config'],['dir/./file'],['README.md','README.md'],['CON'],['file.'],['dir\\file'],[{}],['x\nsecret']])await assert.rejects(f.capture('task','s',paths as string[]));
 await writeFile(path.join(f.work,'large.txt'),Buffer.alloc(1024*1024+1));await assert.rejects(f.capture('task','s',['large.txt']));assert.equal((await f.manager.report('task')).capture!.id,first.capture!.id);
});
test('scope and card version changes cannot silently migrate the capture',async t=>{
 const f=await fixture(t),report=await f.capture();await assert.rejects(f.capture('task','s2'),/지정 세션/);await assert.rejects(f.manager.mutate({type:'capture',taskId:'task',taskRevision:0,sessionId:'s',paths:['README.md']}),/바뀌었습니다/);
 f.change({artifact:{id:'artifact',name:'결과',version:'new'},revision:2});const changed=await f.manager.report('task',true);assert(changed.blocks.includes('task-changed'));assert(changed.blocks.includes('artifact-changed'));assert.equal(changed.capture!.id,report.capture!.id);assert.equal(changed.eligible,false);
});
test('working file changes, HEAD changes and missing files invalidate earlier proof without normalizing a match',async t=>{
 const f=await fixture(t);await f.capture();await writeFile(path.join(f.work,'README.md'),'changed\n');let report=await f.manager.report('task',true);assert(report.blocks.includes('files-changed'));assert(!report.fresh);report=await f.capture();assert(report.fresh);assert(!report.capture!.files[0].matchesCommit);
 await exec('git',['-C',f.work,'add','README.md']);await exec('git',['-C',f.work,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','change']);assert((await f.manager.report('task',true)).blocks.includes('files-changed'));
 await rm(path.join(f.work,'README.md'));assert((await f.manager.report('task',true)).blocks.includes('files-changed'));
});
test('only the same file digest plus same manual review version and current head checks satisfy opt-in dry-run',async t=>{
 const f=await fixture(t);f.change({pullRequestUrl:f.observation.url},[f.reviewLink()]);let report=await f.capture();assert.equal(report.checks.state,'passed');assert.equal(report.review,'unconfirmed');
 report=await f.manager.mutate({type:'review',taskId:'task',taskRevision:1,captureId:report.capture!.id,collaborationId:'review'});assert.equal(report.review,'confirmed-manual');assert.equal(report.eligible,true);assert.equal(report.gateEnabled,false);
 report=await f.manager.mutate({type:'gate',taskId:'task',taskRevision:1,captureId:report.capture!.id,enabled:true});assert(report.gateEnabled);await f.manager.assertExecution('task',1,f.sessions[0].checkout);
 await writeFile(path.join(f.work,'README.md'),'new\n');await assert.rejects(f.manager.assertExecution('task',1,f.sessions[0].checkout),/파일/);await assert.rejects(f.manager.assertExecution('task',1,f.sessions[1].checkout),/checkout/);
});
test('a new task, artifact, review revision or stale/merge/partial/missing checks cannot inherit old success',async t=>{
 const f=await fixture(t);f.change({pullRequestUrl:f.observation.url},[f.reviewLink()]);const capture=await f.capture();await f.manager.mutate({type:'review',taskId:'task',taskRevision:1,captureId:capture.capture!.id,collaborationId:'review'});assert((await f.manager.report('task',true)).eligible);
 for(const patch of [{stale:true},{checkedAt:'invalid'},{checkedAt:'2026-11-22T00:00:01.000Z'},{state:'error'}]){const original=structuredClone(f.observation);Object.assign(f.observation,patch);assert.equal((await f.manager.report('task',true)).checks.state,'unknown');Object.assign(f.observation,original);}
 const head=f.observation.data!.checks[0];for(const patch of [{kind:'merge'},{sha:'a'.repeat(40)},{verified:false},{limited:true},{entries:[]},{entries:[{name:'skipped',state:'not-run',status:'COMPLETED'}]}]){const original=structuredClone(head);Object.assign(head,patch);assert.equal((await f.manager.report('task',true)).checks.state,'unknown');Object.assign(head,original);}
 f.change({},[{...f.reviewLink(),revision:2}]);assert.equal((await f.manager.report('task',true)).review,'unconfirmed');
});
test('dry-run separates unfinished/missing dependencies, execution settings, criteria and shared slot',async t=>{
 const f=await fixture(t);let report=await f.capture();f.change({dependsOn:['missing']});report=await f.manager.report('task',true);assert(report.blocks.includes('dependency-unknown'));
 const board=f.store.board();f.store.saveBoard({...board,tasks:[...board.tasks,{...f.task,id:'dependency',ownerSessionId:undefined,state:'pending'}],revision:board.revision+1});f.change({dependsOn:['dependency']});f.execution.enabled=false;f.execution.blockedByMeeting=true;f.change({acceptanceCriteria:[],state:'completed'});report=await f.manager.report('task',true);for(const reason of ['dependency-unfinished','execution-disabled','slot-busy','criteria-empty','task-completed'])assert(report.blocks.includes(reason as any));assert(!report.eligible);
});
test('same names in different worktrees remain distinct while hardlinks share physical identity only as explicit declarations',async t=>{
 const f=await fixture(t),board=f.store.board();f.store.saveBoard({...board,tasks:[...board.tasks,{...f.task,id:'task2',ownerSessionId:'s2'}],revision:board.revision+1});const first=await f.capture(),second=await f.capture('task2','s2');assert.notEqual(first.capture!.files[0].identity,second.capture!.files[0].identity);
 await f.manager.mutate({type:'interval-start',taskId:'task',taskRevision:1,captureId:first.capture!.id});await f.manager.mutate({type:'interval-start',taskId:'task2',taskRevision:1,captureId:second.capture!.id});assert.equal((await f.manager.report('task',true)).overlaps.length,0);
 const old=(await f.manager.report('task2')).intervals[0];await f.manager.mutate({type:'interval-end',taskId:'task2',taskRevision:1,intervalId:old.id});await link(path.join(f.work,'README.md'),path.join(f.work2,'linked.md'));const linked=await f.capture('task2','s2',['linked.md']);assert.equal(linked.capture!.files[0].identity,first.capture!.files[0].identity);assert(!linked.capture!.files[0].matchesCommit);await f.manager.mutate({type:'interval-start',taskId:'task2',taskRevision:1,captureId:linked.capture!.id});const report=await f.manager.report('task',true);assert.equal(report.overlaps.length,1);assert.equal(report.overlaps[0].source,'manual-declaration');assert.equal(report.observedOverlap,'unevaluated');
});
test('stale gate can be disabled and recorded intervals closed after a card edit; explicit forget leaves files and board intact',async t=>{
 const f=await fixture(t),capture=await f.capture();await f.manager.mutate({type:'gate',taskId:'task',taskRevision:1,captureId:capture.capture!.id,enabled:true});let report=await f.manager.mutate({type:'interval-start',taskId:'task',taskRevision:1,captureId:capture.capture!.id});const interval=report.intervals[0];f.change({revision:2});await assert.rejects(f.manager.assertExecution('task',2,f.sessions[0].checkout));await f.manager.mutate({type:'gate',taskId:'task',taskRevision:2,captureId:capture.capture!.id,enabled:false});await f.manager.assertExecution('task',2,f.sessions[0].checkout);report=await f.manager.mutate({type:'interval-end',taskId:'task',taskRevision:2,intervalId:interval.id});assert(report.intervals[0].endedAt);
 const newer=await f.capture();const before=JSON.stringify(f.store.board());report=await f.manager.mutate({type:'forget',taskId:'task',taskRevision:2,captureId:newer.capture!.id});assert(!report.capture);assert.equal(report.intervals.length,0);assert.equal(await readFile(path.join(f.work,'README.md'),'utf8'),'fixture\n');assert.equal(JSON.stringify(f.store.board()),before);
});
test('GET reads only stored metadata and forged or cross-origin POST requests cannot inspect files',async t=>{
 const f=await fixture(t);f.change({pullRequestUrl:f.observation.url});await f.capture();const count=f.calls();await f.manager.report('task',false);assert.equal(f.calls(),count);
 let handler:ReturnType<typeof createRequestHandler>;const server=http.createServer((req,res)=>handler(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const port=(server.address() as AddressInfo).port,base=`http://127.0.0.1:${port}`;
 const snapshot:Snapshot={workspaceRoot:f.root,projects:[],sessions:f.sessions,events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'',scope:''}};handler=createRequestHandler({port,distRoot:f.root,snapshot:()=>snapshot,after:()=>[],clients:new Set(),taskEvidence:f.manager});t.after(()=>{server.closeAllConnections();server.close();});
 const rejectedHeaders:Record<string,string>[]=[{},{Origin:'https://foreign.invalid','X-Office-Intent':'manual','Content-Type':'application/json'},{Origin:base,'Content-Type':'application/json'}];for(const headers of rejectedHeaders){const response=await fetch(base+'/api/task-evidence',{method:'POST',headers,body:JSON.stringify({type:'refresh',taskId:'task',taskRevision:1})});assert.equal(response.status,403);}
 const request=await fetch(base+'/api/task-evidence?taskId=task');assert.equal(request.status,200);const report=await request.json();assert.equal(report.fresh,false);assert(!JSON.stringify(report).includes(f.root));
 const fresh=await fetch(base+'/api/task-evidence',{method:'POST',headers:{Origin:base,'X-Office-Intent':'manual','Content-Type':'application/json'},body:JSON.stringify({type:'refresh',taskId:'task',taskRevision:1})});assert.equal(fresh.status,200);assert((await fresh.json()).fresh);
});
test('client report receiver rejects arbitrary URLs, paths, malformed scope, overlimit lists and invented automatic overlaps',async t=>{
 const f=await fixture(t),r=await f.capture();assert(isTaskEvidenceReport(r,'task',1));for(const edit of [(v:any)=>{v.taskId='other';},(v:any)=>{v.taskRevision=2;},(v:any)=>{v.capture.files[0].path='../secret';},(v:any)=>{v.capture.files[0].sha256='bad';},(v:any)=>{v.checks.url='https://evil.invalid';},(v:any)=>{v.observedOverlap='none';},(v:any)=>{v.capture.files=Array(21).fill(v.capture.files[0]);}]){const v=structuredClone(r);edit(v);assert(!isTaskEvidenceReport(v,'task',1));}
});
test('Git environment cannot redirect inspection and configured promisor reads fail closed without lazy fetch',async t=>{
 const f=await fixture(t),previousDir=process.env.GIT_DIR,previousTree=process.env.GIT_WORK_TREE;
 try{process.env.GIT_DIR=path.join(f.root,'missing.git');process.env.GIT_WORK_TREE=path.join(f.root,'missing-work');const result=await f.capture();assert.equal(result.capture!.head,f.head);assert.equal(result.capture!.files[0].matchesCommit,true);}finally{if(previousDir===undefined)delete process.env.GIT_DIR;else process.env.GIT_DIR=previousDir;if(previousTree===undefined)delete process.env.GIT_WORK_TREE;else process.env.GIT_WORK_TREE=previousTree;}
 await exec('git',['-C',f.repo,'config','remote.fixture.promisor','true']);await assert.rejects(f.capture(),/부분 clone/);
});
test('optional ingest resolves only the registered actual linked checkout and preserves unmodified events when disabled',async t=>{
 const f=await fixture(t),timestamp=new Date().toISOString(),record={type:'event_msg',timestamp,payload:{type:'item_started',item:{type:'FileChange',id:'file-call',changes:{[path.join(f.work,'README.md')]:{type:'update'}}}}},context={session:f.sessions[0],key:'file-ingest',file:'fixture.jsonl',offset:0,historical:false},event=normalize(record,context)!;
 const off=new FileWorkReader({enabled:false});assert.equal((await off.read(record,[event],f.sessions[0],f.config))[0],event);
 const reader=new FileWorkReader({enabled:true});const events=await reader.read(record,[event],f.sessions[0],f.config);assert(events[0].fileWork);assert.equal(event.fileWork,undefined);assert.equal(events[0].fileWork?.physicalIdentities.length,1);
 const wrong={...f.config,projects:f.config.projects.map(p=>({...p,root:path.join(f.root,'unregistered')}))};assert.equal((await reader.read(record,[event],f.sessions[0],wrong))[0],event);
});

test('evidence dry-run blocks exhausted ordinary budgets and exempts only its exact reserved running meeting',async t=>{
 const f=await fixture(t);f.change({pullRequestUrl:f.observation.url},[f.reviewLink()]);const capture=await f.capture();await f.manager.mutate({type:'review',taskId:'task',taskRevision:1,captureId:capture.capture!.id,collaborationId:'review'});await f.manager.mutate({type:'gate',taskId:'task',taskRevision:1,captureId:capture.capture!.id,enabled:true});
 const {OwnedBudgetManager}=await import('../server/owned-budget.ts'),budget=new OwnedBudgetManager(f.store,()=>({dailyRuns:0,dailyMeetings:1,dailySeconds:240,runSeconds:120}));f.store.db.exec('CREATE TABLE office_meetings(id TEXT,state TEXT,data TEXT)');f.store.db.prepare('INSERT INTO office_meetings VALUES(?,?,?)').run('m','running',JSON.stringify({taskId:'task',taskRevision:1,projectId:'p'}));f.store.db.exec('BEGIN IMMEDIATE');budget.reserve('meeting','m','p');f.store.db.exec('COMMIT');f.execution.budget=budget.report();f.execution.blockedByMeeting=true;
 const ordinary=await f.manager.report('task',true);assert(ordinary.blocks.includes('budget-unavailable'));assert(ordinary.blocks.includes('slot-busy'));assert.equal((await f.manager.report('task',true,'m')).eligible,true);await f.manager.assertExecution('task',1,f.sessions[0].checkout,'m');await assert.rejects(f.manager.report('task',true,'foreign'),/회의/);
 f.store.db.prepare("UPDATE office_meetings SET state='cancelling' WHERE id='m'").run();await assert.rejects(f.manager.assertExecution('task',1,f.sessions[0].checkout,'m'),/회의/);
});
