import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {Store} from '../server/store.ts';
import {TaskEvidenceManager} from '../server/task-evidence.ts';
import {createRequestHandler} from '../server/http.ts';
import {inspectTaskFileDiff,parseFileDiffHunks,type GitRead} from '../server/task-file-diff.ts';
import {fileDiffLineUrl,isTaskFileDiffReceipt} from '../shared/task-file-diff.ts';
import type {OfficeConfig,OfficeTask,Session,Snapshot} from '../shared/contracts.ts';
import type {ExecutionView} from '../shared/execution.ts';
import type {GitHubObservation} from '../shared/github.ts';

const at='2026-12-23T00:00:00.000Z',url='https://github.com/fixture/project/pull/1',initial='one\nPRIVATE_OLD_SOURCE\nthree\nfour\nfive\nsix\n';
const git=(root:string,...args:string[])=>execFileSync('git',['-C',root,...args],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();
const read:GitRead=async(root,args,maxBuffer=8192)=>(await promisify(execFile)('git',['--no-replace-objects','-C',root,...args],{windowsHide:true,timeout:5000,maxBuffer,encoding:'buffer'})).stdout;
const held=(reason:string)=>({state:'unavailable',reason});
async function fixture(t:TestContext,first:string|Buffer=initial){
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'office-file-lines-'))),repo=path.join(root,'repo'),file=path.join(repo,'result.ts');await mkdir(repo);
 git(repo,'init','--quiet','--initial-branch=main');git(repo,'config','core.autocrlf','false');
 const commit=()=>{git(repo,'add','.');git(repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','fixture');return git(repo,'rev-parse','HEAD');};
 await writeFile(file,first);const base=commit(),store=new Store(':memory:');let now=Date.parse(at),calls=0;
 const task:OfficeTask={id:'task',projectId:'p',title:'검토',dependsOn:[],ownerSessionId:'s',stage:'review',state:'pending',acceptanceCriteria:['확인'],completionNote:'',artifact:{id:'a',name:'결과',version:'v1'},studioSeat:'document',updatedAt:at,source:'manual',revision:1,pullRequestUrl:url};
 const sessions:Session[]=[{id:'s',projectId:'p',provider:'codex',checkout:repo,version:'fixture',phase:'active',activity:'editing',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}}];
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'P',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}};
 const execution:ExecutionView={enabled:false,reason:'fixture',model:'fixture',roots:[],runs:[],maxRuntimeSeconds:120};store.saveBoard({tasks:[task],collaborations:[],revision:1});
 const observation:GitHubObservation={url,state:'ready',stale:false,checkedAt:at,attemptedAt:at,refreshAfter:at,data:{url,number:1,repository:'fixture/project',headSha:base,baseSha:base,baseBranch:'main',headBranch:'one',state:'OPEN',draft:false,merged:false,checks:[],checksState:'none',review:{requested:0,limited:false,currentApprovals:0,previousApprovals:0,changesRequested:0,previousChangesRequested:0}} as unknown as GitHubObservation['data']};
 const manager=new TaskEvidenceManager(store,config,{sessions:()=>sessions,execution:()=>execution,now:()=>now,github:async()=>{calls++;return structuredClone(observation);}});
 const capture=async(paths=['result.ts'])=>{observation.data!.headSha=git(repo,'rev-parse','HEAD');observation.checkedAt=new Date(now).toISOString();return (await manager.mutate({type:'capture',taskId:'task',taskRevision:1,sessionId:'s',paths})).capture!;};
 const lines=(captureId:string,patch:Record<string,unknown>={})=>manager.fileLines({type:'file-lines',taskId:'task',taskRevision:1,captureId,path:'result.ts',...patch});
 const inspect=(observedBase:string|undefined=base,head=git(repo,'rev-parse','HEAD'))=>inspectTaskFileDiff(read,repo,{path:'result.ts',head,headBlob:git(repo,'rev-parse',head+':result.ts'),observedBase});
 t.after(async()=>{store.close();assert(root.startsWith(path.resolve(await realpath(tmpdir()))+path.sep));await rm(root,{recursive:true,force:true});});
 return {root,repo,file,base,store,manager,sessions,observation,commit,capture,lines,inspect,calls:()=>calls,tick:(ms:number)=>{now+=ms;}};
}
test('a captured file yields only bounded positions without another GitHub read, stored change or source text',async t=>{
 const f=await fixture(t);await writeFile(f.file,'one\nPRIVATE_NEW_SOURCE\nthree\nfour\nfive\nadded\nsix\n');const head=f.commit(),capture=await f.capture(),before=f.calls(),status=git(f.repo,'status','--porcelain');
 const stored=()=>JSON.stringify([f.store.board(),f.store.db.prepare('SELECT * FROM office_task_evidence').all()]),saved=stored(),receipt=await f.lines(capture.id);
 assert.equal(receipt.diff.state,'ready');if(receipt.diff.state!=='ready')return;
 assert.deepEqual(receipt.diff.hunks,[{oldStart:2,oldLines:1,newStart:2,newLines:1},{oldStart:5,oldLines:0,newStart:6,newLines:1}]);assert.deepEqual([receipt.diff.base,receipt.diff.head],[f.base,head]);
 assert(isTaskFileDiffReceipt(receipt,capture,capture.files[0],1));assert.doesNotMatch(JSON.stringify(receipt),/PRIVATE|added|office-file-lines/);
 assert.equal(f.calls(),before);assert.equal(stored(),saved);assert.equal(git(f.repo,'status','--porcelain'),status);
 assert.equal('diff' in await f.manager.report('task'),false);
});
test('comparison uses the merge base rather than later target branch bytes',async t=>{
 const f=await fixture(t);await writeFile(f.file,'feature\n');const head=f.commit();git(f.repo,'checkout','--quiet','--detach',f.base);await writeFile(f.file,'target branch change\n');const target=f.commit();git(f.repo,'checkout','--quiet','--detach',head);
 f.observation.data!.baseSha=target;const {diff}=await f.lines((await f.capture()).id);assert.equal(diff.state,'ready');if(diff.state==='ready')assert.deepEqual([diff.observedBase,diff.base,diff.oldLines],[target,f.base,7]);
});
test('an added file has no earlier lines and unchanged bytes return zero hunks',async t=>{
 const f=await fixture(t);git(f.repo,'mv','result.ts','other.ts');const base=f.commit();await writeFile(f.file,'new\n');const head=f.commit(),diff=await f.inspect(base);
 assert.equal(diff.state,'ready');if(diff.state==='ready'){assert.equal(diff.baseBlob,undefined);assert.equal(diff.oldLines,0);assert.deepEqual(diff.hunks,[{oldStart:0,oldLines:0,newStart:1,newLines:1}]);}
 const same=await f.inspect(head);assert.equal(same.state,'ready');if(same.state==='ready')assert.deepEqual(same.hunks,[]);
});
test('dirty, untracked, other head, missing base, expired or absent PR checks never yield ready lines',async t=>{
 const f=await fixture(t);let capture=await f.capture();assert.equal((await f.lines(capture.id)).diff.state,'ready');
 f.tick(59999);assert.equal((await f.lines(capture.id)).diff.state,'ready');f.tick(1);assert.deepEqual((await f.lines(capture.id)).diff,held('file-or-pr-unconfirmed'));
 for(const patch of [{stale:true},{state:'error'},{url:'https://github.com/fixture/other/pull/1'}]){const original=structuredClone(f.observation);Object.assign(f.observation,patch);capture=await f.capture();assert.deepEqual((await f.lines(capture.id)).diff,held('file-or-pr-unconfirmed'));Object.assign(f.observation,original);}
 for(const patch of [{baseSha:undefined},{baseSha:'bad'}]){const original=f.observation.data!.baseSha;Object.assign(f.observation.data!,patch);assert.deepEqual((await f.lines((await f.capture()).id)).diff,held('file-or-pr-unconfirmed'));f.observation.data!.baseSha=original;}
 capture=await f.capture();f.observation.state='error';await f.manager.report('task',true);assert.deepEqual((await f.lines(capture.id)).diff,held('file-or-pr-unconfirmed'));f.observation.state='ready';
 capture=await f.capture();f.observation.data!.headSha='a'.repeat(40);await f.manager.report('task',true);assert.deepEqual((await f.lines(capture.id)).diff,held('file-or-pr-unconfirmed'));
 f.observation.data!.baseSha='f'.repeat(40);assert.deepEqual((await f.lines((await f.capture()).id)).diff,held('local-history-unavailable'));f.observation.data!.baseSha=f.base;
 await writeFile(f.file,'dirty\n');assert.deepEqual((await f.lines((await f.capture()).id)).diff,held('file-or-pr-unconfirmed'));
 await writeFile(path.join(f.repo,'new.ts'),'untracked\n');assert.deepEqual((await f.lines((await f.capture(['new.ts'])).id,{path:'new.ts'})).diff,held('file-or-pr-unconfirmed'));
});
test('requests are strict and drift before or during the comparison is refused',async t=>{
 const f=await fixture(t);await writeFile(f.file,'new\n');f.commit();const capture=await f.capture();
 for(const patch of [{path:'other.ts'},{captureId:'old'},{taskRevision:2}])await assert.rejects(f.lines(capture.id,patch),(e:any)=>e.status===409);
 for(const patch of [{path:null},{path:['result.ts']},{captureId:undefined},{taskRevision:'1'},{taskRevision:undefined},{taskId:7},{type:'refresh'},{extra:true}])await assert.rejects(f.lines(capture.id,patch),(e:any)=>e.status===400);
 for(const input of [null,[],'x'])await assert.rejects(f.manager.fileLines(input),(e:any)=>e.status===400);
 const both=await Promise.allSettled([f.lines(capture.id),f.lines(capture.id)]);assert.deepEqual(both.map(r=>r.status),['fulfilled','rejected']);
 const board=f.store.board(),running=f.lines(capture.id);f.store.saveBoard({...board,revision:board.revision+1});await assert.rejects(running,(e:any)=>e.status===409);
 // Only the check after the comparison can notice an edit made once the first inspection has finished.
 let reads=0;const manager=f.manager as unknown as {checkout:(...args:unknown[])=>Promise<string>},original=manager.checkout.bind(manager);manager.checkout=async(...args)=>{if(++reads===2)await writeFile(f.file,'dirty during comparison\n');return original(...args);};
 await assert.rejects(f.lines(capture.id),(e:any)=>e.status===409);assert.equal(reads,2);
 await assert.rejects(f.lines(capture.id),(e:any)=>e.status===409);
});
test('partial, shallow and multiple-base history are withheld',async t=>{
 const f=await fixture(t),capture=await f.capture();
 git(f.repo,'config','remote.fixture.promisor','true');assert.deepEqual(await f.inspect(),held('local-history-unavailable'));await assert.rejects(f.lines(capture.id),/부분 clone/);git(f.repo,'config','--unset','remote.fixture.promisor');
 await writeFile(path.join(f.repo,'.git/shallow'),f.base+'\n');assert.deepEqual((await f.lines(capture.id)).diff,held('local-history-unavailable'));await rm(path.join(f.repo,'.git/shallow'));
 const tree=git(f.repo,'rev-parse','HEAD^{tree}'),make=(...parents:string[])=>git(f.repo,'-c','user.name=F','-c','user.email=f@example.invalid','commit-tree',tree,'-m',parents.join(),...parents.flatMap(p=>['-p',p]));
 const a=make(f.base),b=make(f.base,a),c=make(a),left=make(b,c),right=make(c,b);assert.equal(git(f.repo,'merge-base','--all',left,right).split('\n').length,2);assert.deepEqual(await f.inspect(left,right),held('local-history-unavailable'));
 assert.deepEqual(await f.inspect(make()),held('local-history-unavailable'));
});
test('external diff and textconv commands never run and replace refs cannot change fixed commit bytes',async t=>{
 const f=await fixture(t);await writeFile(f.file,'new\n');const head=f.commit(),capture=await f.capture();git(f.repo,'config','diff.external','MUST_NOT_EXECUTE');git(f.repo,'config','diff.fixture.textconv','MUST_NOT_EXECUTE');await writeFile(path.join(f.repo,'.git/info/attributes'),'*.ts diff=fixture\n');
 assert.equal((await f.lines(capture.id)).diff.state,'ready');git(f.repo,'replace',head,f.base);assert.equal((await f.lines(capture.id)).diff.state,'ready');
});
test('oversized, binary, emptied, over-long and over-fragmented versions remain unavailable',async t=>{
 const numbered=(count:number,edit=(i:number)=>'line '+i)=>Array.from({length:count},(_,i)=>edit(i)).join('\n')+'\n';
 for(const [first,next] of [['x'.repeat(32769),'now text\n'],[Buffer.from([0,255]),'now text\n'],[Buffer.from([0xc3,0x28]),'now text\n'],['text\n',''],['text\n','\n'.repeat(1500)],[numbered(120),numbered(120,i=>i%2?'line '+i:'changed '+i)]] as const){
  const f=await fixture(t,first as string);await writeFile(f.file,next);f.commit();assert.deepEqual(await f.inspect(),held('bounded-diff-unavailable'));
 }
});
test('hunk parser refuses truncated, invalid, overlapping, excessive and raw binary output',()=>{
 assert.deepEqual(parseFileDiffHunks('@@ -1 +1 @@ PRIVATE_FN\n-old\n+new\n',1,1),[{oldStart:1,oldLines:1,newStart:1,newLines:1}]);
 assert.deepEqual(parseFileDiffHunks('@@ -1 +1 @@\n-old\n\\ No newline at end of file\n+new\n',1,2),[{oldStart:1,oldLines:1,newStart:1,newLines:1}]);
 for(const patch of ['@@ -1 +1 @@\n-old\n','@@ -9 +9 @@\n-old\n+new\n','@@ -1 +1 @@\n-old\n+new\n@@ -1 +1 @@\n-old\n+new\n','@@ -1 +1 @@\n-old\n+new\n?\n','x'.repeat(65537),'\0'])assert.throws(()=>parseFileDiffHunks(patch,3,3));
});
test('the receiver rejects other scopes, invented ranges and extra fields; links need fixed commits and real lines',async t=>{
 const f=await fixture(t);await writeFile(f.file,'new\n');f.commit();const capture=await f.capture(),file=capture.files[0],receipt=await f.lines(capture.id),valid=(v:unknown,c=capture,x=file)=>isTaskFileDiffReceipt(v,c,x,1);assert(valid(receipt));assert.equal(receipt.diff.state,'ready');
 for(const value of [null,[],'x',{...receipt,source:'PRIVATE'},{...receipt,taskRevision:2},{...receipt,captureId:'x'},{...receipt,path:'other.ts'},{...receipt,diff:null},{...receipt,diff:held('invented')},{...receipt,diff:{...held('file-or-pr-unconfirmed'),detail:'x'}}])assert(!valid(value));
 const range={oldStart:1,oldLines:1,newStart:1,newLines:1};
 for(const patch of [{head:'f'.repeat(40)},{base:'bad'},{observedBase:undefined},{headBlob:'f'.repeat(40)},{baseBlob:'x'},{newLines:9999},{newLines:0},{oldLines:'7'},{patch:'PRIVATE'},{hunks:null},{hunks:{length:0}},{hunks:[null]},{hunks:[{...range,oldStart:999}]},{hunks:[{...range,newStart:'1'}]},{hunks:[{...range,newLines:1.5}]},{hunks:[{...range,text:'PRIVATE'}]},{hunks:[range,range]},{hunks:[{oldStart:1,oldLines:0,newStart:1,newLines:0}]},{hunks:Array(51).fill(range)}])assert(!valid({...receipt,diff:{...receipt.diff,...patch}}),JSON.stringify(patch));
 // No ranges means the same blob with the same line count, and only then.
 const empty=(patch:object)=>valid({...receipt,diff:{...receipt.diff,baseBlob:file.commitBlob,oldLines:2,newLines:2,hunks:[],...patch}});
 assert(empty({}));for(const patch of [{baseBlob:'e'.repeat(40),oldLines:10,newLines:3},{baseBlob:'e'.repeat(40)},{baseBlob:undefined},{oldLines:10,newLines:3},{hunks:[range]}])assert(!empty(patch),JSON.stringify(patch));
 assert(!valid(receipt,capture,{...file,matchesCommit:false}));
 const sha='a'.repeat(40);assert.equal(fileDiffLineUrl('fixture/project',sha,'src/a #?.ts',2,3),'https://github.com/fixture/project/blob/'+sha+'/src/a%20%23%3F.ts#L2-L4');assert.equal(fileDiffLineUrl('fixture/project',sha,'x.ts',2,1),'https://github.com/fixture/project/blob/'+sha+'/x.ts#L2');
 for(const [repository,commit,name,start,lines] of [['fixture/project',sha,'../x.ts',2,1],['fixture/project',sha,'x.ts',0,0],['fixture/project',sha,'x.ts',1500,2],['fixture/project','main','x.ts',1,1],['fixture','a','x.ts',1,1],['evil.invalid/a/b',sha,'x.ts',1,1],['fixture/project',sha,'',1,1]] as const)assert.equal(fileDiffLineUrl(repository,commit,name,start,lines),undefined);
});
test('the local endpoint serves lines only to a manual same-origin POST',async t=>{
 const f=await fixture(t),capture=await f.capture();let handler:ReturnType<typeof createRequestHandler>;const server=http.createServer((req,res)=>handler(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
 const port=(server.address() as AddressInfo).port,base=`http://127.0.0.1:${port}`,snapshot={workspaceRoot:f.root,projects:[],sessions:[],events:[],lastSeq:0} as unknown as Snapshot;handler=createRequestHandler({port,distRoot:f.root,snapshot:()=>snapshot,after:()=>[],clients:new Set(),taskEvidence:f.manager});
 const post=(headers:Record<string,string>,body:unknown={type:'file-lines',taskId:'task',taskRevision:1,captureId:capture.id,path:'result.ts'})=>fetch(base+'/api/task-evidence',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const manual={Origin:base,'X-Office-Intent':'manual'};assert.equal((await post({})).status,403);assert.equal((await post({Origin:base})).status,403);
 const response=await post(manual);assert.equal(response.status,200);assert.match(response.headers.get('cache-control')||'',/no-store/);assert(isTaskFileDiffReceipt(await response.json(),capture,capture.files[0],1));
 assert.equal((await post(manual,{type:'file-lines'})).status,400);assert.equal((await post(manual,null)).status,400);
});
