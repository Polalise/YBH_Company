import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {OfficeBoard,OfficeConfig,OfficeTask} from '../shared/contracts.ts';
import {parsePullRequest} from '../shared/github.ts';
import {GitHubObserver,GitHubReadError,normalizePullRequest,parseGitHubRemote,validateGitHubBoardInput,validateProjectPullRequest,classifyGitHubError} from '../server/github.ts';
import {Store} from '../server/store.ts';
import {mutateBoard} from '../server/board.ts';

const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40),d='d'.repeat(40),url='https://github.com/example/project/pull/12',ref=parsePullRequest(url);
const config:OfficeConfig={workspaceRoot:'F:/fixture',projects:[{id:'p',name:'fixture',root:'F:/fixture',floor:1,enabled:true,color:'#336ab1'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:1024}};
const task:OfficeTask={id:'t',projectId:'p',title:'fixture',state:'completed',stage:'review',dependsOn:[],acceptanceCriteria:['manual'],completionNote:'user completion evidence',pullRequestUrl:url,studioSeat:'document',source:'manual',updatedAt:'2026-10-28T00:00:00Z',revision:1};
const board=():OfficeBoard=>({tasks:[structuredClone(task)],collaborations:[],revision:1});
const run=(conclusion='SUCCESS',status='COMPLETED')=>({__typename:'CheckRun',name:'build',status,conclusion,detailsUrl:'https://github.com/example/project/actions/runs/1?secret=x#logs'});
const rollup=(nodes:any[],more=false)=>({contexts:{nodes,totalCount:nodes.length+(more?1:0),pageInfo:{hasNextPage:more}}});
test('check annotations bind bounded safe source positions to their check commit and omit raw messages',()=>{
 const node={...run(),annotations:{totalCount:2,pageInfo:{hasNextPage:false},nodes:[{path:'src/file.ts',annotationLevel:'WARNING',location:{start:{line:2},end:{line:4}},message:'PRIVATE_MESSAGE',rawDetails:'PRIVATE_RAW',blobUrl:'https://evil.invalid'},{path:'../outside',annotationLevel:'FAILURE',location:{start:{line:1},end:{line:1}}}]}};
 const result=normalizePullRequest(raw([node]),ref),entry=result.checks[0].entries[0];assert.equal(entry.annotations?.length,1);assert.equal(entry.annotationsLimited,true);assert.equal(entry.annotations![0].sourceUrl,`https://github.com/example/project/blob/${a}/src/file.ts#L2-L4`);assert.doesNotMatch(JSON.stringify(result),/PRIVATE_|evil\.invalid|outside/);assert.equal(result.checksState,'passed');
});
function raw(nodes:any[]=[]):any{return {data:{repository:{nameWithOwner:'example/project',pullRequest:{number:12,url,state:'OPEN',merged:false,isDraft:false,headRefOid:a,baseRefOid:b,headRefName:'feature',baseRefName:'main',commits:{nodes:[{commit:{oid:a,statusCheckRollup:rollup(nodes)}}]},potentialMergeCommit:null,reviewDecision:null,latestOpinionatedReviews:{nodes:[],totalCount:0,pageInfo:{hasPreviousPage:false}}}}}};}
const pr=(value:any)=>value.data.repository.pullRequest;
function harness(read:(ref:any)=>Promise<unknown>=async()=>raw([run()])){let now=100000;const records=board();let calls=0;let repository='example/project';const observer=new GitHubObserver(config,()=>records,{now:()=>now,repository:async()=>repository,read:async ref=>{calls++;return read(ref);}});return {observer,records,calls:()=>calls,advance:(n=60001)=>{now+=n;},setRepository:(value:string)=>{repository=value;}};}

test('PR URLs are explicit and canonical; credential, host, path and number variants cannot select arbitrary resources',()=>{
  assert.equal(parsePullRequest(url+'/?tab=checks#secret').url,url);
  for(const bad of ['http://github.com/example/project/pull/12','https://github.com.evil/example/project/pull/12','https://user:secret@github.com/example/project/pull/12','https://github.com/example/project/issues/12','https://github.com/example/project/pull/0','https://github.com/example/project/pull/12/files','https://github.com/example/project%2fother/pull/12','javascript:alert(1)'])assert.throws(()=>parsePullRequest(bad),bad);
});
test('supported origin formats identify the base repository, not a fork head or a matching branch name',async()=>{
  for(const value of ['https://github.com/Example/Project.git','git@github.com:Example/Project.git','ssh://git@github.com/Example/Project.git'])assert.equal(parseGitHubRemote(value),'example/project');
  for(const value of ['https://token@github.com/example/project.git','https://github.com.evil/example/project.git','git@gitlab.com:example/project.git'])assert.equal(parseGitHubRemote(value),undefined);
  await validateProjectPullRequest(config,'p',url,async()=> 'example/project');
  await assert.rejects(validateProjectPullRequest(config,'p',url,async()=> 'example/other'),/origin과 다릅니다/);
  await assert.rejects(validateProjectPullRequest(config,'missing',url,async()=> 'example/project'),/등록된 프로젝트/);
  await assert.rejects(validateProjectPullRequest(config,'p',url,async()=>undefined),/origin/);
});
test('empty checks, successful checks and skipped/neutral checks remain different',()=>{
  assert.equal(normalizePullRequest(raw(),ref).checksState,'none');assert.equal(normalizePullRequest(raw([run()]),ref).checksState,'passed');
  for(const value of ['SKIPPED','NEUTRAL'])assert.equal(normalizePullRequest(raw([run(),run(value)]),ref).checksState,'not-run');
  assert.equal(normalizePullRequest(raw([run(undefined,'IN_PROGRESS')]),ref).checksState,'pending');
  for(const value of ['FAILURE','CANCELLED','TIMED_OUT','ACTION_REQUIRED'])assert.equal(normalizePullRequest(raw([run(value)]),ref).checksState,'failed');
});
test('legacy status contexts and unknown conclusions do not masquerade as passing',()=>{
  assert.equal(normalizePullRequest(raw([{__typename:'StatusContext',context:'legacy',state:'PENDING'}]),ref).checksState,'pending');
  assert.equal(normalizePullRequest(raw([run('NEW_VALUE')]),ref).checksState,'unknown');
  assert.equal(normalizePullRequest(raw([{__typename:'NewNode',state:'SUCCESS'}]),ref).checksState,'unknown');
});
test('new head invalidates old results, including failure; a related virtual merge commit remains eligible',()=>{
  const next=raw([run()]);pr(next).headRefOid=c;assert.equal(normalizePullRequest(next,ref).checksState,'unknown');
  pr(next).commits.nodes[0].commit.statusCheckRollup=rollup([run('FAILURE')]);assert.equal(normalizePullRequest(next,ref).checksState,'unknown');
  const merge=raw();pr(merge).potentialMergeCommit={oid:d,statusCheckRollup:rollup([run()]),parents:{nodes:[{oid:a},{oid:b}]}};
  const linked=normalizePullRequest(merge,ref);assert.equal(linked.checksState,'passed');assert.equal(linked.checks[1].sha,d);assert.equal(linked.checks[1].kind,'merge');
  pr(merge).potentialMergeCommit.parents.nodes=[{oid:c},{oid:b}];assert.equal(normalizePullRequest(merge,ref).checksState,'unknown');
});
test('partial, missing or oversized check responses cannot assert full success',()=>{
  const next=raw([run()]);pr(next).commits.nodes[0].commit.statusCheckRollup=rollup([run()],true);assert.equal(normalizePullRequest(next,ref).checksState,'unknown');
  delete pr(next).commits.nodes[0].commit.statusCheckRollup;assert.equal(normalizePullRequest(next,ref).checksState,'unknown');
  const unknown=raw([run()]);pr(unknown).commits.nodes=[];assert.equal(normalizePullRequest(unknown,ref).checksState,'unknown');
});
test('review decision and the reviewed commit are separate; re-approval replaces change request counts',()=>{
  const next=raw();pr(next).reviewDecision='CHANGES_REQUESTED';pr(next).latestOpinionatedReviews={totalCount:1,nodes:[{state:'CHANGES_REQUESTED',commit:{oid:a}}],pageInfo:{hasPreviousPage:false}};
  assert.equal(normalizePullRequest(next,ref).review.changesRequested,1);
  pr(next).reviewDecision='APPROVED';pr(next).latestOpinionatedReviews.nodes=[{state:'APPROVED',commit:{oid:a}}];
  assert.equal(normalizePullRequest(next,ref).review.changesRequested,0);assert.equal(normalizePullRequest(next,ref).review.currentApprovals,1);
  pr(next).headRefOid=c;const result=normalizePullRequest(next,ref);assert.equal(result.review.decision,'APPROVED');assert.equal(result.review.currentApprovals,0);assert.equal(result.review.previousApprovals,1);
  pr(next).latestOpinionatedReviews.pageInfo.hasPreviousPage=true;assert.equal(normalizePullRequest(next,ref).review.limited,true);
});
test('closed without merge, merged, draft and deployment remain distinct facts',()=>{
  const next=raw();pr(next).state='CLOSED';let result=normalizePullRequest(next,ref);assert.equal(result.merged,false);assert.equal(result.state,'CLOSED');
  pr(next).state='MERGED';pr(next).merged=true;pr(next).mergedAt='2026-10-28T00:00:00Z';pr(next).mergeCommit={oid:d};result=normalizePullRequest(next,ref);assert.equal(result.mergeSha,d);assert.equal('deployed' in result,false);
  pr(next).merged=false;assert.throws(()=>normalizePullRequest(next,ref));
});
test('unsafe URLs and raw response fields are not copied to the browser',()=>{
  const next=raw([run()]);pr(next).token='TOP_SECRET';const result=normalizePullRequest(next,ref);assert.ok(!JSON.stringify(result).includes('TOP_SECRET'));assert.ok(!JSON.stringify(result).includes('secret=x'));
  pr(next).commits.nodes[0].commit.statusCheckRollup.contexts.nodes[0].detailsUrl='javascript:alert(1)';assert.equal(normalizePullRequest(next,ref).checks[0].entries[0].url,undefined);
  next.errors=[{message:'raw secret'}];assert.throws(()=>normalizePullRequest(next,ref),error=>!(error as Error).message.includes('secret'));
});
test('cache suppresses duplicate requests, limits force refresh and never mutates manual completion or revision',async()=>{
  const h=harness(),before=structuredClone(h.records);await h.observer.read('t');await h.observer.read('t');await h.observer.read('t',true);assert.equal(h.calls(),1);
  h.advance(10001);await h.observer.read('t',true);assert.equal(h.calls(),2);assert.deepEqual(h.records,before);
});
test('a new successful observation replaces the previous head and check results',async()=>{
  let next=raw([run()]);const h=harness(async()=>next);assert.equal((await h.observer.read('t')).data?.checksState,'passed');
  next=raw();pr(next).headRefOid=c;pr(next).commits.nodes[0].commit.oid=c;h.advance();const result=await h.observer.read('t');assert.equal(result.data?.headSha,c);assert.equal(result.data?.checksState,'none');
});
test('failed reads preserve last verified timestamp and mark all old data stale, then recover',async()=>{
  let fail=false;const h=harness(async()=>{if(fail)throw new GitHubReadError('auth','인증 확인');return raw([run()]);});
  const first=await h.observer.read('t');fail=true;h.advance();const error=await h.observer.read('t');assert.equal(error.state,'error');assert.equal(error.stale,true);assert.equal(error.checkedAt,first.checkedAt);assert.equal(error.data?.headSha,a);
  fail=false;h.advance();const restored=await h.observer.read('t');assert.equal(restored.stale,false);assert.notEqual(restored.checkedAt,first.checkedAt);
});
test('rate-limit backoff cannot be bypassed by a force refresh or another PR',async()=>{
  const h=harness(async()=>{throw new GitHubReadError('rate_limit','잠시 대기');});await h.observer.read('t');h.advance(10001);await h.observer.read('t',true);assert.equal(h.calls(),1);
  h.records.tasks.push({...task,id:'other',pullRequestUrl:url.replace('/12','/13')});await h.observer.read('other',true);assert.equal(h.calls(),1);
});
test('coalesced concurrent readers share one query and changing the link rejects a late result',async()=>{
  let release!:(value:unknown)=>void;const h=harness(()=>new Promise(resolve=>{release=resolve;}));
  const one=h.observer.read('t'),two=h.observer.read('t');await new Promise(resolve=>setImmediate(resolve));assert.equal(h.calls(),1);
  h.records.tasks[0].pullRequestUrl=url.replace('/12','/13');release(raw());await assert.rejects(one,/연결이 변경/);await assert.rejects(two,/연결이 변경/);
});
test('changing or losing the registered repository suppresses even cached observations',async()=>{
  const h=harness();await h.observer.read('t');h.setRepository('example/wrong');await assert.rejects(h.observer.read('t'),/origin과 다릅니다/);assert.equal(h.calls(),1);
  h.records.tasks=[];await assert.rejects(h.observer.read('t'),/연결된 PR이 없습니다/);
});
test('board URL persistence is canonical and compatible with older clients; validation happens before save',async()=>{
  const store=new Store(':memory:');try{const input={type:'task.save',revision:0,data:{...task,id:undefined,pullRequestUrl:url+'?secret=removed#tab'}};await validateGitHubBoardInput(config,async()=> 'example/project')(input);
    const saved=mutateBoard(store,config,[],input),id=saved.tasks[0].id;assert.equal(saved.tasks[0].pullRequestUrl,url);
    const data={...saved.tasks[0]};delete data.pullRequestUrl;const oldClient=mutateBoard(store,config,[],{type:'task.save',revision:saved.revision,data});assert.equal(oldClient.tasks[0].pullRequestUrl,url);
    const cleared=mutateBoard(store,config,[],{type:'task.save',revision:oldClient.revision,data:{...oldClient.tasks[0],pullRequestUrl:''}});assert.equal(cleared.tasks[0].pullRequestUrl,undefined);
    await assert.rejects(validateGitHubBoardInput(config,async()=> 'example/wrong')({type:'task.save',data:{projectId:'p',pullRequestUrl:url}}),/origin과 다릅니다/);assert.equal(store.board().tasks[0].id,id);
  }finally{store.close();}
});
test('CLI errors are classified without sending process output, paths or credentials',()=>{
  assert.equal(classifyGitHubError({code:'ENOENT'}).code,'cli');assert.equal(classifyGitHubError({killed:true}).code,'timeout');
  const limited=classifyGitHubError({},'HTTP 429 rate limit TOP_SECRET');assert.equal(limited.code,'rate_limit');assert.ok(!limited.message.includes('TOP_SECRET'));
  assert.equal(classifyGitHubError({},'HTTP 403 resource not accessible').code,'auth');assert.equal(classifyGitHubError({},'INSUFFICIENT_SCOPES: required scopes').code,'auth');
});
