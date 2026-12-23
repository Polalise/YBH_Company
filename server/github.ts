import {execFile} from 'node:child_process';
import type {OfficeBoard,OfficeConfig} from '../shared/contracts.ts';
import {parsePullRequest,type CheckState,type CheckTarget,type GitHubCheck,type GitHubAnnotation,type GitHubObservation,type PullRequestEvidence,type PullRequestRef} from '../shared/github.ts';
import {BoardError} from './board.ts';
import {isolatedGitReadEnvironment} from './git-read-environment.ts';

const fragment=`fragment Checks on Commit { oid statusCheckRollup { contexts(first:100) { totalCount pageInfo { hasNextPage } nodes { __typename ... on CheckRun { name status conclusion detailsUrl checkSuite{commit{oid}} annotations(first:20){totalCount pageInfo{hasNextPage} nodes{path annotationLevel location{start{line} end{line}}}} } ... on StatusContext { context state targetUrl } } } } }`;
export const GITHUB_QUERY=`query OfficePullRequest($owner:String!,$name:String!,$number:Int!){ repository(owner:$owner,name:$name){ nameWithOwner pullRequest(number:$number){ number url state isDraft merged mergedAt mergeCommit{oid} headRefOid baseRefOid headRefName baseRefName commits(last:1){nodes{commit{...Checks}}} potentialMergeCommit{...Checks parents(first:2){nodes{oid}}} reviewDecision reviewRequests(first:1){totalCount} latestOpinionatedReviews(last:100){totalCount pageInfo{hasPreviousPage} nodes{state commit{oid}}} } } } ${fragment}`;
export class GitHubReadError extends Error{constructor(public code:string,message:string){super(message);}}
const errorFor=(code:string)=>new GitHubReadError(code,({auth:'GitHub 인증·읽기 권한을 확인해 주세요. 서버의 gh 인증을 사용합니다.',rate_limit:'GitHub 조회 한도로 잠시 대기합니다.',timeout:'GitHub 조회 시간이 초과되었습니다.',unavailable:'GitHub PR을 읽을 수 없습니다. URL·저장소 접근 권한을 확인해 주세요.',shape:'GitHub 응답을 확인하지 못했습니다. 이전 조회와 구분해 표시합니다.',cli:'서버에서 GitHub CLI를 실행할 수 없습니다.',busy:'다른 PR을 조회 중입니다. 잠시 뒤 다시 조회해 주세요.'} as Record<string,string>)[code]||'GitHub 조회에 실패했습니다. 마지막 확인 결과를 유지합니다.');
export function classifyGitHubError(error:unknown,stderr=''){
  const e=error as NodeJS.ErrnoException&{killed?:boolean},message=stderr.toLowerCase();
  return errorFor(e?.code==='ENOENT'?'cli':e?.killed?'timeout':/rate.limit|http 429|secondary rate/.test(message)?'rate_limit':/http 401|not logged|authentication|resource not accessible|http 403|insufficient.scopes|required scopes|forbidden|not authorized/.test(message)?'auth':/http 404|could not resolve/.test(message)?'unavailable':'read');
}
// Fixed read-only query; neither a token nor raw CLI errors enter the browser.
export function readGitHub(ref:PullRequestRef):Promise<unknown>{
  return new Promise((resolve,reject)=>{
    const child=execFile('gh',['api','graphql','--hostname','github.com','--input','-'],{timeout:10000,maxBuffer:1024*1024,windowsHide:true,env:{...process.env,GH_PROMPT_DISABLED:'1'}},(error,stdout,stderr)=>{
      if(error){reject(classifyGitHubError(error,stderr));return;}
      try{const response=JSON.parse(stdout);if(response.errors?.length){reject(classifyGitHubError(undefined,JSON.stringify(response.errors)));return;}resolve(response);}catch{reject(errorFor('shape'));}
    });
    child.stdin?.on('error',()=>{});child.stdin?.end(JSON.stringify({query:GITHUB_QUERY,variables:{owner:ref.owner,name:ref.repository,number:ref.number}}));
  });
}
export function parseGitHubRemote(remote:string):string|undefined{
  const ssh=/^git@github\.com:([a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+?)(?:\.git)?$/.exec(remote.trim());if(ssh)return ssh[1].toLowerCase();
  try{const u=new URL(remote.trim());if(!['https:','ssh:'].includes(u.protocol)||u.hostname!=='github.com'||u.port||u.password||u.search||u.hash||(u.protocol==='https:'&&u.username)||(u.protocol==='ssh:'&&u.username!=='git'))return;
    const m=/^\/([a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+?)(?:\.git)?\/?$/.exec(u.pathname);return m?.[1].toLowerCase();}catch{return;}
}
export function registeredGitHubRepository(root:string):Promise<string|undefined>{return new Promise(resolve=>{
  execFile('git',['--no-optional-locks','--no-replace-objects','-c','protocol.allow=never','-C',root,'config','--local','--get','remote.origin.url'],{timeout:3000,maxBuffer:8192,windowsHide:true,env:isolatedGitReadEnvironment()},(error,stdout)=>resolve(error?undefined:parseGitHubRemote(stdout)));
});}
type RepositoryReader=(root:string)=>Promise<string|undefined>;
export async function validateProjectPullRequest(config:OfficeConfig,projectId:unknown,url:unknown,repository:RepositoryReader=registeredGitHubRepository){
  const project=config.projects.find(p=>p.enabled&&p.id===projectId);if(!project)throw new BoardError('등록된 프로젝트를 선택해 주세요.');
  let ref:PullRequestRef;try{ref=parsePullRequest(url);}catch(e){throw new BoardError((e as Error).message);}
  const registered=await repository(project.root);
  if(!registered)throw new BoardError('이 프로젝트의 origin에서 GitHub 저장소를 확인할 수 없습니다.');
  if(registered!==`${ref.owner}/${ref.repository}`.toLowerCase())throw new BoardError('PR의 대상 저장소가 등록 프로젝트의 origin과 다릅니다.');
  return ref;
}
export function validateGitHubBoardInput(config:OfficeConfig,repository:RepositoryReader=registeredGitHubRepository){return async(input:unknown)=>{
  const request=input as {type?:string;data?:{projectId?:string;pullRequestUrl?:unknown}}|null;
  if(request?.type==='task.save'&&request.data?.pullRequestUrl)await validateProjectPullRequest(config,request.data.projectId,request.data.pullRequestUrl,repository);
};}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{40,64}$/i.test(value);
const text=(value:unknown,max=300)=>typeof value==='string'?value.replace(/\p{Cf}|\p{Cc}/gu,'').slice(0,max):'';
const safeLink=(value:unknown)=>{try{const u=new URL(String(value));return u.protocol==='https:'&&!u.username&&!u.password?(u.search='',u.hash='',u.href):undefined;}catch{return;}};
function checkState(status:string,conclusion?:string):CheckState{
  if(['FAILURE','ERROR','TIMED_OUT','CANCELLED','ACTION_REQUIRED','STARTUP_FAILURE','STALE'].includes(conclusion||status))return 'failed';
  if(['QUEUED','IN_PROGRESS','PENDING','EXPECTED','WAITING','REQUESTED','PENDING_DEPLOYMENT'].includes(status))return 'pending';
  if((status==='COMPLETED'&&conclusion==='SUCCESS')||status==='SUCCESS')return 'passed';
  if(status==='COMPLETED'&&['SKIPPED','NEUTRAL'].includes(conclusion||''))return 'not-run';return 'unknown';
}
export function aggregateChecks(targets:CheckTarget[]):CheckState{
  const entries=targets.flatMap(t=>t.entries);
  if(targets.some(t=>!t.verified||t.limited))return 'unknown';
  if(entries.some(e=>e.state==='failed'))return 'failed';
  if(entries.some(e=>e.state==='unknown'))return 'unknown';
  if(entries.some(e=>e.state==='pending'))return 'pending';if(!entries.length)return 'none';
  if(entries.some(e=>e.state==='not-run'))return 'not-run';return 'passed';
}
// Server-internal only: the suite commit never enters the observation sent to browsers.
// A check qualifies only from a single received commit with a well-formed annotation connection.
const suiteMatched=new WeakSet<object>();
export const hasMatchingSuiteCommit=(check:object)=>suiteMatched.has(check);
const sameCommit=(suite:unknown,commit:unknown)=>[suite,commit].every(v=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/i.test(v))&&String(suite).toLowerCase()===String(commit).toLowerCase();
const annotationConnection=(v:any)=>Array.isArray(v?.nodes)&&Number.isSafeInteger(v.totalCount)&&v.totalCount>=v.nodes.length&&typeof v.pageInfo?.hasNextPage==='boolean';
function checkTarget(commit:any,kind:CheckTarget['kind'],verified:boolean,ref:PullRequestRef,single=false):CheckTarget{
  const connection=commit?.statusCheckRollup?.contexts;
  const nodes=Array.isArray(connection?.nodes)?connection.nodes:[];
  const entries:GitHubCheck[]=nodes.slice(0,100).map((node:any)=>{const run=node?.__typename==='CheckRun',status=text(run?node.status:node?.state,60),conclusion=run?text(node.conclusion,60)||undefined:undefined;
    let annotationFields:Pick<GitHubCheck,'annotations'|'annotationsLimited'>={};
    if(run&&node.annotations!==undefined){const input=node.annotations,nodes=Array.isArray(input?.nodes)?input.nodes:[],annotations:GitHubAnnotation[]=[];
      for(const a of nodes.slice(0,20)){const file=a?.path,start=a?.location?.start?.line,end=a?.location?.end?.line,level=a?.annotationLevel;
        if(typeof file!=='string'||!file||file.length>1000||/[\p{Cc}\p{Cf}\\]/u.test(file)||file.startsWith('/')||file.split('/').some((s:string)=>!s||s==='.'||s==='..')||!Number.isSafeInteger(start)||start<1||!Number.isSafeInteger(end)||end<start||end>10000000||!['NOTICE','WARNING','FAILURE'].includes(level)||!sha(commit?.oid))continue;
        annotations.push({path:file,startLine:start,endLine:end,level,sourceUrl:`https://github.com/${ref.owner}/${ref.repository}/blob/${commit.oid}/${file.split('/').map(encodeURIComponent).join('/')}#L${start}${end===start?'':'-L'+end}`});}
      annotationFields={annotations,annotationsLimited:!Array.isArray(input?.nodes)||!Number.isSafeInteger(input?.totalCount)||input.totalCount!==nodes.length||input?.pageInfo?.hasNextPage!==false||annotations.length!==nodes.length||nodes.length>20};
    }
    const entry:GitHubCheck={name:text(run?node.name:node?.context)||'검사 이름 미확인',status,conclusion,url:safeLink(run?node.detailsUrl:node?.targetUrl),state:['CheckRun','StatusContext'].includes(node?.__typename)?checkState(status,conclusion):'unknown',...annotationFields};
    if(single&&run&&annotationConnection(node.annotations)&&sameCommit(node.checkSuite?.commit?.oid,commit?.oid))suiteMatched.add(entry);return entry;});
  return {kind,sha:sha(commit?.oid)?commit.oid:'',verified,entries,limited:commit?.statusCheckRollup===null?false:!connection||!Array.isArray(connection.nodes)||!Number.isSafeInteger(connection.totalCount)||connection.totalCount!==nodes.length||typeof connection.pageInfo?.hasNextPage!=='boolean'||connection.pageInfo.hasNextPage||nodes.length>100};
}
export function normalizePullRequest(raw:any,ref:PullRequestRef):PullRequestEvidence{
  const repo=raw?.data?.repository,pr=repo?.pullRequest;
  if(raw?.errors?.length||!pr||pr.number!==ref.number||repo.nameWithOwner?.toLowerCase()!==`${ref.owner}/${ref.repository}`.toLowerCase()||!sha(pr.headRefOid)||!sha(pr.baseRefOid)||!['OPEN','CLOSED','MERGED'].includes(pr.state)||typeof pr.merged!=='boolean'||typeof pr.isDraft!=='boolean')throw errorFor('shape');
  if(pr.merged!==(pr.state==='MERGED'))throw errorFor('shape');
  const head=pr.commits?.nodes?.[0]?.commit,checks=[checkTarget(head,'head',head?.oid===pr.headRefOid,ref,Array.isArray(pr.commits?.nodes)&&pr.commits.nodes.length===1)];
  if(pr.potentialMergeCommit){const merge=pr.potentialMergeCommit,parents=merge.parents?.nodes?.map((n:any)=>n?.oid)||[];checks.push(checkTarget(merge,'merge',parents.includes(pr.headRefOid)&&parents.includes(pr.baseRefOid),ref));}
  const reviews=pr.latestOpinionatedReviews,nodes=Array.isArray(reviews?.nodes)?reviews.nodes.slice(0,100):[];
  const current=nodes.filter((r:any)=>r?.commit?.oid===pr.headRefOid),previous=nodes.filter((r:any)=>sha(r?.commit?.oid)&&r.commit.oid!==pr.headRefOid);
  const count=(list:any[],state:string)=>list.filter(r=>r?.state===state).length;
  const decision=['APPROVED','CHANGES_REQUESTED','REVIEW_REQUIRED'].includes(pr.reviewDecision)?pr.reviewDecision:null;
  const reviewLimited=!reviews||!Array.isArray(reviews.nodes)||!Number.isSafeInteger(reviews.totalCount)||reviews.totalCount!==nodes.length||reviews.pageInfo?.hasPreviousPage!==false||nodes.some((r:any)=>!['APPROVED','CHANGES_REQUESTED','DISMISSED','COMMENTED','PENDING'].includes(r?.state)||!sha(r?.commit?.oid));
  return {url:ref.url,number:ref.number,repository:repo.nameWithOwner,headSha:pr.headRefOid,baseSha:pr.baseRefOid,headBranch:text(pr.headRefName),baseBranch:text(pr.baseRefName),state:pr.state,draft:pr.isDraft,merged:pr.merged,mergedAt:pr.mergedAt&&Number.isFinite(Date.parse(pr.mergedAt))?pr.mergedAt:undefined,mergeSha:sha(pr.mergeCommit?.oid)?pr.mergeCommit.oid:undefined,checks,checksState:aggregateChecks(checks),review:{decision,requested:Number.isSafeInteger(pr.reviewRequests?.totalCount)?pr.reviewRequests.totalCount:null,limited:reviewLimited,currentApprovals:count(current,'APPROVED'),previousApprovals:count(previous,'APPROVED'),changesRequested:count(current,'CHANGES_REQUESTED'),previousChangesRequested:count(previous,'CHANGES_REQUESTED')}};
}
type Cache={attempt:number;checkedAt?:string;data?:PullRequestEvidence;error?:GitHubObservation['error'];retryAt:number};
export class GitHubObserver{
  private cache=new Map<string,Cache>();private pending=new Map<string,Promise<void>>();private nextQuery=0;
  constructor(private config:OfficeConfig,private board:()=>OfficeBoard,private options:{repository?:RepositoryReader;read?:(ref:PullRequestRef)=>Promise<unknown>;now?:()=>number}={}){}
  async read(taskId:string,force=false):Promise<GitHubObservation>{
    const now=this.options.now||Date.now,task=this.board().tasks.find(t=>t.id===taskId);
    if(!task?.pullRequestUrl)throw new BoardError('이 작업에 연결된 PR이 없습니다.',404);
    const url=task.pullRequestUrl;
    const current=()=>{const latest=this.board().tasks.find(t=>t.id===taskId);if(latest?.pullRequestUrl!==url||latest.projectId!==task.projectId)throw new BoardError('PR 연결이 변경되었습니다. 작업 목록을 갱신해 주세요.',409);};
    let ref:PullRequestRef;
    try{ref=await validateProjectPullRequest(this.config,task.projectId,url,this.options.repository);}catch(e){this.cache.delete(url);throw e;}current();
    let entry=this.cache.get(url);const at=now();
    const reply=(value:Cache):GitHubObservation=>({url,state:value.error?'error':'ready',stale:!!value.error||now()-value.attempt>=60000,checkedAt:value.checkedAt,attemptedAt:new Date(value.attempt).toISOString(),refreshAfter:new Date(value.retryAt).toISOString(),data:value.data,error:value.error});
    if(this.pending.has(url)){await this.pending.get(url);current();return reply(this.cache.get(url)!);}
    if(entry&&at<entry.retryAt&&(entry.error?.code==='rate_limit'||!force||at-entry.attempt<10000))return reply(entry);
    if(this.pending.size>=2||at<this.nextQuery){const error=errorFor('busy');return {...reply(entry||{attempt:at,retryAt:Math.max(this.nextQuery,at+2000)}),state:'error',stale:true,error:{code:error.code,message:error.message},refreshAfter:new Date(Math.max(this.nextQuery,at+2000)).toISOString()};}
    this.nextQuery=at+2000;entry={...entry,attempt:at,retryAt:at+60000};this.cache.set(url,entry);
    const target=entry;
    const operation=(async()=>{try{const raw=await (this.options.read||readGitHub)(ref);target.data=normalizePullRequest(raw,ref);target.checkedAt=new Date(now()).toISOString();target.error=undefined;}
      catch(error){const e=error instanceof GitHubReadError?error:errorFor('read');target.error={code:e.code,message:e.message};if(e.code==='rate_limit'){target.retryAt=now()+300000;this.nextQuery=target.retryAt;}}
    })();this.pending.set(url,operation);try{await operation;}finally{this.pending.delete(url);}
    while(this.cache.size>100){const oldest=[...this.cache.keys()].find(key=>!this.pending.has(key)&&key!==url);if(!oldest)break;this.cache.delete(oldest);}current();return reply(target);
  }
}
