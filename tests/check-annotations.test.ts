import {TaskFileInspector} from '../server/task-file-evidence.ts';
import {GitHubObserver} from '../server/github.ts';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {normalizeCheckAnnotations} from '../server/check-annotations.ts';
import {fileCheckAnnotations,validCheckAnnotations,validFileCheckAnnotations} from '../shared/file-check-annotations.ts';
import {normalizePullRequest,GITHUB_QUERY} from '../server/github.ts';import {parsePullRequest} from '../shared/github.ts';
import {filePullRequestEvidence} from '../shared/file-pr-evidence.ts';
import {receiveTaskFileEvidence,taskFileScope} from '../src/task-file-evidence-state.ts';
import {FileCheckAnnotationsView} from '../src/FileCheckAnnotationsView.tsx';import {renderToStaticMarkup} from 'react-dom/server';import {createElement} from 'react';
import type {ArtifactFileEvidence} from '../shared/artifact-file-evidence.ts';import type {OfficeTask,OfficeBoard,OfficeConfig} from '../shared/contracts.ts';
const a='a'.repeat(40),b='b'.repeat(40),blob='c'.repeat(40),url='https://github.com/fixture/project/pull/1',at='2026-11-11T00:00:00.000Z';
const row=(path='src/result.ts',start=2,end=3)=>({path,annotationLevel:'FAILURE',location:{start:{line:start},end:{line:end}},message:'PRIVATE_MESSAGE_CANARY',title:'PRIVATE_TITLE_CANARY',rawDetails:'PRIVATE_RAW_CANARY',blobUrl:'https://private.invalid/SECRET'});
const node=(nodes:any[]=[row()])=>({__typename:'CheckRun',name:'build',status:'COMPLETED',conclusion:'FAILURE',checkSuite:{commit:{oid:a}},annotations:{nodes,totalCount:nodes.length,pageInfo:{hasNextPage:false}}});
const file=()=>({schema:'ybh-artifact-file-evidence/v1',basis:'explicit-local-inspection',inspectedAt:at,projectId:'p',checkout:'F:/fixture',commonGitDir:'F:/fixture/.git',canonicalPath:'F:/fixture/src/result.ts',relativePath:'src/result.ts',fileId:'1'.repeat(64),repositoryFileId:'2'.repeat(64),sha256:'3'.repeat(64),head:a,headFile:{state:'same-bytes',blob},requestedVersion:a,versionComparison:'same-head',bytes:20,lines:10,limitations:['not-pr-or-ci-verification']} as ArtifactFileEvidence);
function raw(nodes:any[]=[node()]):any{return {data:{repository:{nameWithOwner:'fixture/project',pullRequest:{number:1,url,state:'OPEN',merged:false,isDraft:false,headRefOid:a,baseRefOid:b,headRefName:'feature',baseRefName:'main',commits:{nodes:[{commit:{oid:a,statusCheckRollup:{contexts:{nodes,totalCount:nodes.length,pageInfo:{hasNextPage:false}}}}}]},potentialMergeCommit:null,reviewDecision:null,latestOpinionatedReviews:{nodes:[],totalCount:0,pageInfo:{hasPreviousPage:false}}}}}};}
function observation(nodes:any[]=[node()]){return {url,state:'ready',stale:false,checkedAt:at,data:normalizePullRequest(raw(nodes),parsePullRequest(url))};}
function paired(obs:any=observation()){const f=file(),pr=filePullRequestEvidence(f,url,'fixture/project',obs,Date.parse(at))!;return {f,pr,obs};}
test('fixed PR query adds only five annotation positions per run, no bodies or pagination follow-up',()=>{
 assert.match(GITHUB_QUERY,/checkSuite\{commit\{oid\}\}/);assert.match(GITHUB_QUERY,/annotations\(first:5\)/);assert.match(GITHUB_QUERY,/location\{start\{line\} end\{line\}\}/);assert.doesNotMatch(GITHUB_QUERY,/\b(message|rawDetails|blobUrl|after|title)\b/);
});
test('normalizer projects only exact suite commit and allowed annotation positions without mutating source',()=>{
 const n=node(),copy=structuredClone(n),value=normalizeCheckAnnotations(n,a)!;assert.deepEqual(value,{sha:a,total:1,limited:false,entries:[{path:'src/result.ts',startLine:2,endLine:3,level:'FAILURE'}]});assert(validCheckAnnotations(value));assert.deepEqual(n,copy);assert.doesNotMatch(JSON.stringify(value),/PRIVATE|SECRET|https/);
 n.checkSuite.commit.oid=b;assert.equal(normalizeCheckAnnotations(n,a),undefined);for(const length of [0,39,41,63,65])assert.equal(normalizeCheckAnnotations(node(),'a'.repeat(length)),undefined);
 const upper=node();upper.checkSuite.commit.oid=a.toUpperCase();assert.equal(normalizeCheckAnnotations(upper,a)?.sha,a);
});
test('invalid connections never become verified zero; invalid rows stay partial',()=>{
 for(const change of [{nodes:null},{totalCount:-1},{totalCount:0},{pageInfo:{}},{totalCount:1.5}]){const n=node();Object.assign(n.annotations,change);assert.equal(normalizeCheckAnnotations(n,a),undefined);}
 for(const bad of [row('../other.ts'),row('/absolute.ts'),row('src\\other.ts'),row('src/a\n.ts'),row('src/result.ts',0),row('src/result.ts',3,2),{...row(),annotationLevel:'SUCCESS'},{...row(),location:null}]){const v=normalizeCheckAnnotations(node([bad]),a)!;assert.equal(v.limited,true);assert.deepEqual(v.entries,[]);}
 assert.deepEqual(normalizeCheckAnnotations(node([]),a),{sha:a,total:0,limited:false,entries:[]});
});
test('per-run response is bounded five rows and total/hasNext remain partial',()=>{
 const n=node(Array.from({length:7},()=>row())),v=normalizeCheckAnnotations(n,a)!;assert.equal(v.entries.length,5);assert.equal(v.total,7);assert.equal(v.limited,true);assert(validCheckAnnotations(v));n.annotations.nodes=[row()];n.annotations.totalCount=10;n.annotations.pageInfo.hasNextPage=true;assert.equal(normalizeCheckAnnotations(n,a)?.limited,true);
});
test('normalized PR check aggregation remains separate from annotation completeness',()=>{
 const full=observation();assert.equal(full.data.checksState,'failed');assert.equal(full.data.checks[0].entries[0].annotations?.sha,a);
 const missing=node();delete (missing as any).annotations;assert.equal(observation([missing]).data.checksState,'failed');assert.equal(observation([missing]).data.checks[0].entries[0].annotations,undefined);
 const success=node();success.conclusion='SUCCESS';success.annotations.pageInfo.hasNextPage=true;assert.equal(observation([success]).data.checksState,'passed');
});
test('selected positions require exact path SHA verified head target and current receipt',()=>{
 const {f,pr,obs}=paired(observation([node([row(),row('other/result.ts'),row('src/Result.ts')])]));const value=fileCheckAnnotations(f,pr,obs);assert.equal(value.state,'ready');if(value.state!=='ready')return;assert.equal(value.entries.length,1);assert.equal(value.relativePath,'src/result.ts');assert.equal(value.limited,false);assert(validFileCheckAnnotations(value,f,pr));assert.doesNotMatch(JSON.stringify(value),/PRIVATE|other|Result.ts/);
 for(const changed of [{...pr,previous:true},{...pr,headComparison:'different'},{...pr,headCheckTarget:'unconfirmed'}])assert.deepEqual(fileCheckAnnotations(f,changed as any,obs),{state:'unavailable'});
 for(const state of ['different-bytes','not-in-head','unsupported-mode'])assert.deepEqual(fileCheckAnnotations({...f,headFile:{state:state as any,blob}},pr,obs),{state:'unavailable'});
 const bad=structuredClone(obs);bad.data.checks[0].sha=b;assert.equal(fileCheckAnnotations(f,pr,bad).state,'unavailable');bad.data.headSha=42 as any;assert.equal(fileCheckAnnotations(f,pr,bad).state,'unavailable');
});
test('old run SHA missing legacy metadata and out-of-file lines cannot appear as selected annotations',()=>{
 const missing=node();delete (missing as any).annotations;const old=node();old.checkSuite.commit.oid=b;const p=paired(observation([old,missing,node([row('src/result.ts',11,12)])]));const value=fileCheckAnnotations(p.f,p.pr,p.obs);assert.equal(value.state,'ready');if(value.state==='ready'){assert.equal(value.limited,true);assert.deepEqual(value.entries,[]);}
});
test('same-named annotations retain rows and result caps at twenty without silently claiming all',()=>{
 const nodes=Array.from({length:6},()=>node(Array.from({length:5},()=>row()))),p=paired(observation(nodes)),value=fileCheckAnnotations(p.f,p.pr,p.obs);assert.equal(value.state,'ready');if(value.state==='ready'){assert.equal(value.entries.length,20);assert.equal(value.limited,true);assert.equal(value.entries.filter(e=>e.check==='build').length,20);}
});
test('client accepts only explicit paired receipts bound to current selected file, not forged ranges versions or freshness',()=>{
 const p=paired(),annotations=fileCheckAnnotations(p.f,p.pr,p.obs),task={id:'t',projectId:'p',title:'Task',revision:2,source:'manual',artifact:{id:'a',name:'Artifact',version:a},pullRequestUrl:url} as OfficeTask,scope=taskFileScope('F:/workspace',4,task)!,selected={checkout:'F:/fixture',relative:'src/result.ts',comparePr:true},receipt={schema:'ybh-task-file-evidence/v1',binding:{includePr:true,...JSON.parse(scope),selectedCheckout:selected.checkout,selectedRelativePath:selected.relative},file:p.f,pr:p.pr,annotations};
 assert.equal(receiveTaskFileEvidence(receipt,scope,selected).annotations?.state,'ready');
 for(const change of [{head:b},{fileBlob:b},{relativePath:'other.ts'},{checkedAt:'2026-11-10T00:00:00.000Z'},{limited:'false'},{entries:[{check:'build',level:'FAILURE',startLine:1,endLine:11}]}]){const bad=structuredClone(receipt);Object.assign(bad.annotations,change);assert.throws(()=>receiveTaskFileEvidence(bad,scope,selected));}
 const stale=structuredClone(receipt);stale.pr.previous=true;assert.throws(()=>receiveTaskFileEvidence(stale,scope,selected));
});
test('real React rendering uses immutable line links and labels partial empty and unknown distinctly',()=>{
 const p=paired(),value=fileCheckAnnotations(p.f,p.pr,p.obs),markup=renderToStaticMarkup(createElement(FileCheckAnnotationsView,{value,repository:'fixture/project'}));
 assert.match(markup,new RegExp('https://github.com/fixture/project/blob/'+a+'/src/result.ts#L2-L3'));assert.match(markup,/noopener noreferrer/);assert.match(markup,/no-referrer/);assert.match(markup,/오류 주석/);assert.doesNotMatch(markup,/PRIVATE|SECRET/);
 if(value.state!=='ready')return;
 const empty=renderToStaticMarkup(createElement(FileCheckAnnotationsView,{value:{...value,limited:true,entries:[]},repository:'fixture/project'}));assert.match(empty,/일부 수신 또는 연결 미확인/);assert.match(empty,/전체 주석 부재 판정 아님/);
 const unknown=renderToStaticMarkup(createElement(FileCheckAnnotationsView,{value:{state:'unavailable'},repository:'fixture/project'}));assert.match(unknown,/연결 미확인/);assert.doesNotMatch(unknown,/href=/);
});

test('actual observer and task service bind annotations without extra queries or manual writes and withhold cached old head',async()=>{
 const task={id:'t',projectId:'p',title:'Task',revision:2,source:'manual',artifact:{id:'a',name:'Artifact',version:a},pullRequestUrl:url};
 const board={revision:4,tasks:[task],collaborations:[]} as unknown as OfficeBoard,before=structuredClone(board);
 const config={workspaceRoot:'F:/workspace',projects:[{id:'p',root:'F:/fixture',enabled:true}],observer:{}} as OfficeConfig;
 let queries=0,current=file(),inspections=0;const observer=new GitHubObserver(config,()=>board,{now:()=>Date.parse(at),repository:async()=>'fixture/project',read:async()=>{queries++;return raw();}});
 const inspector=new TaskFileInspector(config,()=>board,async()=>{inspections++;return structuredClone(current);},{github:observer,repository:async()=>'fixture/project',now:()=>Date.parse(at)});
 const input={taskId:'t',taskRevision:2,boardRevision:4,checkout:'F:/fixture',relativePath:'src/result.ts'};
 assert.equal((await inspector.read(input)).annotations,undefined);assert.equal(queries,0);
 const result=await inspector.read({...input,comparePr:true});assert.equal(result.annotations?.state,'ready');assert.equal(queries,1);assert.equal(inspections,3);assert.deepEqual(board,before);
 if(result.annotations?.state==='ready')assert.deepEqual(result.annotations.entries,[{check:'build',startLine:2,endLine:3,level:'FAILURE'}]);
 current={...file(),head:b,headFile:{state:'same-bytes',blob:b},versionComparison:'different-head'};
 assert.equal((await inspector.read({...input,comparePr:true})).annotations?.state,'unavailable');assert.equal(queries,1);assert.deepEqual(board,before);
 let n=0;const race=new TaskFileInspector(config,()=>board,async()=>({...file(),sha256:(++n===1?'1':'2').repeat(64)}),{github:observer,repository:async()=>'fixture/project',now:()=>Date.parse(at)});
 await assert.rejects(race.read({...input,comparePr:true}),(e:any)=>e.status===409);assert.equal(queries,1);assert.deepEqual(board,before);
});
