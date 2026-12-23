import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Store} from '../server/store.ts';
import {GITHUB_QUERY,GitHubObserver,hasMatchingSuiteCommit,normalizePullRequest} from '../server/github.ts';
import {TaskEvidenceManager} from '../server/task-evidence.ts';
import {parsePullRequest} from '../shared/github.ts';
import {isTaskEvidenceReport} from '../shared/task-evidence.ts';
import {annotationLineUrl,fileCheckAnnotations,validFileCheckAnnotations,verifiedHeadChecks} from '../shared/file-check-annotations.ts';
import {FileCheckAnnotationsView} from '../src/FileCheckAnnotationsView.tsx';
import type {OfficeConfig,OfficeTask,Session} from '../shared/contracts.ts';
import type {ExecutionView} from '../shared/execution.ts';

const a='a'.repeat(40),b='b'.repeat(40),url='https://github.com/fixture/project/pull/1',at='2026-12-23T00:00:00.000Z',name='src/result.ts';
const row=(file=name,start=2,end=3)=>({path:file,annotationLevel:'FAILURE',location:{start:{line:start},end:{line:end}},message:'PRIVATE_MESSAGE',title:'PRIVATE_TITLE',rawDetails:'PRIVATE_RAW'});
const node=(rows:any[]=[row()],suite:unknown=a,patch={}):any=>({__typename:'CheckRun',name:'build',status:'COMPLETED',conclusion:'SUCCESS',checkSuite:{commit:{oid:suite}},annotations:{nodes:rows,totalCount:rows.length,pageInfo:{hasNextPage:false}},...patch});
const raw=(nodes:any[]=[node()],head=a):any=>({data:{repository:{nameWithOwner:'fixture/project',pullRequest:{number:1,url,state:'OPEN',merged:false,isDraft:false,headRefOid:head,baseRefOid:b,headRefName:'feature',baseRefName:'main',commits:{nodes:[{commit:{oid:head,statusCheckRollup:{contexts:{nodes,totalCount:nodes.length,pageInfo:{hasNextPage:false}}}}}]},potentialMergeCommit:null,reviewDecision:null,latestOpinionatedReviews:{nodes:[],totalCount:0,pageInfo:{hasPreviousPage:false}}}}}});
const normalized=(nodes?:any[])=>normalizePullRequest(raw(nodes),parsePullRequest(url));
const linked=(nodes?:any[],lines=10)=>fileCheckAnnotations(name,lines,verifiedHeadChecks(normalized(nodes),a)!,hasMatchingSuiteCommit);

test('the fixed query adds only the suite commit; limits, bodies and pagination stay as they were',()=>{
 assert.equal(GITHUB_QUERY.match(/checkSuite/g)?.length,1);assert.match(GITHUB_QUERY,/detailsUrl checkSuite\{commit\{oid\}\} annotations\(first:20\)\{totalCount pageInfo\{hasNextPage\} nodes\{path annotationLevel location\{start\{line\} end\{line\}\}\}\}/);
 assert.match(GITHUB_QUERY,/contexts\(first:100\)/);assert.doesNotMatch(GITHUB_QUERY,/\b(message|rawDetails|blobUrl|after|title)\b/);
});
test('the suite commit stays inside the server and never changes the public observation or check verdict',()=>{
 const without=node();delete without.checkSuite;assert.deepEqual(normalized([node()]),normalized([without]));assert.deepEqual(normalized([node([row()],b)]),normalized([without]));
 assert.doesNotMatch(JSON.stringify(normalized([node([row()],b)]).checks),new RegExp('PRIVATE|checkSuite|suite|'+b));assert.equal(normalized([node([row()],b)]).checksState,'passed');
 const matches=(suite:unknown)=>hasMatchingSuiteCommit(normalized([node([row()],suite)]).checks[0].entries[0]);
 assert(matches(a));assert(matches(a.toUpperCase()));for(const suite of [b,null,7,'',a.slice(1),a+'a'])assert.equal(matches(suite),false);
 assert.equal(hasMatchingSuiteCommit(normalized([{__typename:'StatusContext',context:'legacy',state:'SUCCESS',checkSuite:{commit:{oid:a}}}]).checks[0].entries[0]),false);
});
test('only the exact path, suite commit and real lines are linked; everything unproven stays partial',()=>{
 assert.deepEqual(linked([node([row(),row('other/result.ts'),row('src/Result.ts')])]),{path:name,limited:false,entries:[{check:'build',startLine:2,endLine:3,level:'FAILURE'}]});
 assert.deepEqual(linked([node([])]),{path:name,limited:false,entries:[]});
 const missing=node();delete missing.annotations;for(const bad of [node([row()],b),missing,node([row(name,3,11)]),node([row(name,11,12)]),node([row('../x.ts')]),node([row(name,0)])])assert.deepEqual(linked([bad]),{path:name,limited:true,entries:[]});
 const more=node();more.annotations.pageInfo.hasNextPage=true;assert.deepEqual([linked([more]).limited,linked([more]).entries.length],[true,1]);
 assert.equal(linked([node([row(name,10,10)])]).entries.length,1);assert.equal(linked([node([row(name,10,10)])],9).entries.length,0);
 const many=linked([node(Array.from({length:20},()=>row())),node([row()])]);assert.deepEqual([many.entries.length,many.limited],[20,true]);
});
test('links need exactly one received head commit and a well-formed annotation connection',()=>{
 const from=(change:(commits:any[],pr:any)=>void)=>{const value=raw(),pr=value.data.repository.pullRequest;change(pr.commits.nodes,pr);const data=normalizePullRequest(value,parsePullRequest(url));return fileCheckAnnotations(name,10,verifiedHeadChecks(data,a)!,hasMatchingSuiteCommit);};
 assert.equal(from(()=>{}).entries.length,1);
 for(const change of [(nodes:any[])=>{nodes.push({commit:{oid:b}});},(nodes:any[])=>{nodes.push(structuredClone(nodes[0]));},(nodes:any[])=>{nodes.push(null);},(nodes:any[],pr:any)=>{pr.commits.nodes={0:nodes[0]};},(nodes:any[],pr:any)=>{pr.commits.nodes={0:nodes[0],length:1};}])assert.deepEqual(from(change),{path:name,limited:true,entries:[]});
 const connection=(patch:object)=>{const check=node();Object.assign(check.annotations,patch);return linked([check]);};
 for(const patch of [{totalCount:0},{totalCount:-1},{totalCount:1.5},{totalCount:'1'},{totalCount:undefined},{pageInfo:{}},{pageInfo:null},{pageInfo:{hasNextPage:'false'}},{nodes:null},{nodes:{0:row(),length:1}}])assert.deepEqual(connection(patch),{path:name,limited:true,entries:[]},JSON.stringify(patch));
 for(const patch of [{totalCount:7},{totalCount:7,pageInfo:{hasNextPage:true}},{pageInfo:{hasNextPage:true}}]){const partial=connection(patch);assert.deepEqual([partial.entries.length,partial.limited],[1,true]);}
});
test('ambiguous, unverified, malformed or other-head targets are never used',()=>{
 const data=normalized(),head=data.checks[0];assert(verifiedHeadChecks(data,a));assert.equal(verifiedHeadChecks(data,b),undefined);
 for(const bad of [null,[],{...data,headSha:b},{...data,headSha:42},{...data,checks:null},{...data,checks:[]},{...data,checks:[head,head]},{...data,checks:[{...head,kind:'merge'}]},...[{verified:false},{verified:'true'},{sha:b},{limited:'false'},{entries:null},{entries:Array(101).fill({})}].map(patch=>({...data,checks:[{...head,...patch}]}))])assert.equal(verifiedHeadChecks(bad,a),undefined);
 const all=()=>true;for(const check of [null,[],'x',{},{name:'',annotations:[],annotationsLimited:false},{name:'x\n',annotations:[],annotationsLimited:false},{name:'x',annotations:[],annotationsLimited:'no'},{name:'x',annotations:{length:0},annotationsLimited:false},{name:'x',annotations:[null],annotationsLimited:false}])assert.deepEqual(fileCheckAnnotations(name,10,{limited:false,entries:[check]},all),{path:name,limited:true,entries:[]});
});
test('the receiver rejects other files, repeated files, invented lines and extra fields; links need a fixed commit',()=>{
 const files=[{path:name,bytes:20,matchesCommit:true},{path:'dirty.ts',bytes:20,matchesCommit:false}],entry={check:'build',startLine:2,endLine:3,level:'FAILURE'},good={path:name,limited:false,entries:[entry]};
 assert(validFileCheckAnnotations([good],files));assert(validFileCheckAnnotations([],files));
 for(const bad of [null,{},{length:0},[null],[good,good],[{...good,path:'other.ts'}],[{...good,path:'dirty.ts'}],[{...good,limited:'false'}],[{...good,entries:null}],[{...good,entries:Array(21).fill(entry)}],[{...good,message:'PRIVATE'}],...[{check:''},{check:7},{startLine:0},{startLine:'2'},{startLine:1.5},{endLine:1},{endLine:21},{level:'SUCCESS'},{message:'PRIVATE'}].map(patch=>[{...good,entries:[{...entry,...patch}]}])])assert.equal(validFileCheckAnnotations(bad,files),false,JSON.stringify(bad));
 assert.equal(annotationLineUrl(url,a,'src/a #.ts',2,3),`https://github.com/fixture/project/blob/${a}/src/a%20%23.ts#L2-L3`);assert.equal(annotationLineUrl(url,a,name,2,2),`https://github.com/fixture/project/blob/${a}/src/result.ts#L2`);
 for(const args of [['https://evil.invalid/a/b/pull/1',a,name,1,1],[url,'main',name,1,1],[url,a,'../x',1,1],[url,a,'',1,1],[url,a,name,0,1],[url,a,name,3,2]] as [string,string,string,number,number][])assert.equal(annotationLineUrl(...args),undefined);
});
test('the view separates linked, empty, partial and unknown files and shows no body',()=>{
 const render=(annotations?:any)=>renderToStaticMarkup(createElement(FileCheckAnnotationsView,{annotations,files:[{path:name},{path:'dirty.ts'}],head:a,pullRequestUrl:url}));
 const shown=render([linked()]);assert.match(shown,new RegExp(`href="https://github.com/fixture/project/blob/${a}/src/result.ts#L2-L3"`));assert.match(shown,/noopener noreferrer/);assert.match(shown,/오류 주석/);assert.match(shown,/dirty\.ts<\/code> · 연결 미확인/);assert.doesNotMatch(shown,/PRIVATE|일부 수신/);
 const empty=render([{path:name,limited:true,entries:[]}]);assert.match(empty,/전체 주석 부재 판정 아님 · 일부 수신 또는 연결 미확인 포함/);assert.doesNotMatch(empty,/href=/);
 assert.match(render(),/연결 미확인/);assert.doesNotMatch(render(),/href=/);
});
async function fixture(t:TestContext,text='one\ntwo\nthree\n'){
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'office-check-lines-'))),repo=path.join(root,'repo'),file=path.join(repo,'src','result.ts');await mkdir(path.dirname(file),{recursive:true});
 const git=(...args:string[])=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();git('init','--quiet','--initial-branch=main');git('config','core.autocrlf','false');
 const commit=()=>{git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','fixture');return git('rev-parse','HEAD');};await writeFile(file,text);const head=commit(),store=new Store(':memory:');
 const task:OfficeTask={id:'task',projectId:'p',title:'검토',dependsOn:[],ownerSessionId:'s',stage:'review',state:'pending',acceptanceCriteria:['확인'],completionNote:'',artifact:{id:'a',name:'결과',version:'v1'},studioSeat:'document',updatedAt:at,source:'manual',revision:1,pullRequestUrl:url};
 const sessions:Session[]=[{id:'s',projectId:'p',provider:'codex',checkout:repo,version:'fixture',phase:'active',activity:'editing',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{}}];
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'P',root:repo,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1000}},execution:ExecutionView={enabled:false,reason:'fixture',model:'fixture',roots:[],runs:[],maxRuntimeSeconds:120};
 store.saveBoard({tasks:[task],collaborations:[],revision:1});let now=Date.parse(at),queries=0,answer=()=>raw([node([row(),row(name,3,4)],head)],head);
 const observer=new GitHubObserver(config,()=>store.board(),{now:()=>now,repository:async()=>'fixture/project',read:async()=>{queries++;return answer();}});
 const manager=new TaskEvidenceManager(store,config,{sessions:()=>sessions,execution:()=>execution,now:()=>now,github:(id,force)=>observer.read(id,force)});
 t.after(async()=>{store.close();assert(root.startsWith(await realpath(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 return {file,head,commit,store,manager,queries:()=>queries,answer:(next:()=>any)=>{answer=next;},tick:(ms:number)=>{now+=ms;},capture:(paths=[name])=>manager.mutate({type:'capture',taskId:'task',taskRevision:1,sessionId:'s',paths})};
}
test('a real capture links annotations through the existing single query and withholds them after drift',async t=>{
 const f=await fixture(t),board=JSON.stringify(f.store.board()),report=await f.capture();
 // Line 4 does not exist: the file has three lines and a final newline.
 assert.deepEqual(report.annotations,[{path:name,limited:true,entries:[{check:'build',startLine:2,endLine:3,level:'FAILURE'}]}]);assert(isTaskEvidenceReport(report,'task',1));assert.equal(f.queries(),1);assert.equal(JSON.stringify(f.store.board()),board);
 assert.doesNotMatch(JSON.stringify([report,f.store.db.prepare('SELECT data FROM office_task_evidence').all()]),/PRIVATE|three/);assert.doesNotMatch(JSON.stringify(f.store.db.prepare('SELECT data FROM office_task_evidence').all()),/annotations/);
 assert.equal('annotations' in await f.manager.report('task'),false);assert(!isTaskEvidenceReport({...report,fresh:false},'task',1));assert(!isTaskEvidenceReport({...report,annotations:[{...report.annotations![0],path:'other.ts'}]},'task',1));
 f.tick(59999);assert.equal((await f.manager.report('task',true)).annotations?.length,1);assert.equal(f.queries(),1);
 await writeFile(f.file,'one\ntwo\nthree\nfour\n');assert.equal((await f.manager.report('task',true)).annotations,undefined);assert.deepEqual((await f.capture()).annotations,[]);
 f.commit();assert.equal((await f.capture()).annotations,undefined);assert.equal(f.queries(),1);
});
test('a failed later reading, a repeated head or an untracked file never keeps earlier links',async t=>{
 const f=await fixture(t,'one\ntwo\nthree');assert.deepEqual((await f.capture()).annotations?.[0].entries.length,1);
 f.tick(60000);f.answer(()=>{throw Error('offline');});assert.equal((await f.manager.report('task',true)).annotations,undefined);assert.equal(f.queries(),2);
 f.tick(60000);f.answer(()=>raw([node([row()],b)],f.head));assert.deepEqual((await f.manager.report('task',true)).annotations,[{path:name,limited:true,entries:[]}]);
 f.tick(60000);f.answer(()=>raw([node([row('new.ts',1,1)],f.head)],f.head));await writeFile(path.join(path.dirname(path.dirname(f.file)),'new.ts'),'new\n');assert.deepEqual((await f.capture(['new.ts',name])).annotations?.map(v=>v.path),[name]);
});
