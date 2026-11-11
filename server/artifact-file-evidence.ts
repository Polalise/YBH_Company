import path from 'node:path';
import {realpath,lstat} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import type {OfficeConfig} from '../shared/contracts.ts';
import type {ArtifactFileEvidence} from '../shared/artifact-file-evidence.ts';
import {commonGitDir} from './registry.ts';
import {parseGitHubRemote} from './github.ts';
import {meetingSource} from './meeting-source.ts';
const run=promisify(execFile),oid=/^([0-9a-f]{40}|[0-9a-f]{64})$/;
const identity=(value:string)=>process.platform==='win32'?value.toLowerCase():value;
const hash=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
async function git(root:string,args:string[],binary=false,emptyOnMissing=false):Promise<any>{
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_')));
 let result;try{result=await run('git',['--no-pager','--no-replace-objects','-c','protocol.allow=never','-C',root,...args],{encoding:binary?'buffer':'utf8',timeout:3000,maxBuffer:65536,windowsHide:true,env:{...env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1'}});}catch(error){if(emptyOnMissing&&(error as {code?:number}).code===1)return '';throw error;}
 return binary?result.stdout:String(result.stdout).trim();
}
const fail=()=>new Error('등록 프로젝트의 명시적 checkout·허용된 상대 파일 경로와 Git 상태를 확인해 주세요.');
export async function inspectArtifactFile(config:OfficeConfig,input:{projectId:unknown;checkout:unknown;relativePath:unknown;version?:unknown}):Promise<ArtifactFileEvidence>{
 try{
  if(typeof input.projectId!=='string'||typeof input.checkout!=='string'||!path.isAbsolute(input.checkout)||/[\r\n\0]/.test(input.checkout)||typeof input.relativePath!=='string'||/[\x00-\x1f\x7f]/.test(input.relativePath))throw fail();
  if(input.version!==undefined&&(typeof input.version!=='string'||!/^([0-9a-f]{40}|[0-9a-f]{64})$/i.test(input.version)))throw fail();
  const projects=config.projects.filter(p=>p.enabled&&p.id===input.projectId);if(projects.length!==1)throw fail();
  const checkout=await realpath(input.checkout),registered=await realpath(projects[0].root);
  if(/[\r\n\0]/.test(checkout))throw fail();
  // Old Git may ignore GIT_NO_LAZY_FETCH: reject promisor/partial clones before object reads.
  for(const root of [checkout,registered])if(await git(root,['config','--get-regexp','^(extensions[.]partialclone|remote[.].*[.]promisor)$'],false,true))throw fail();
  const [common,registeredCommon,gitRoot]=await Promise.all([commonGitDir(checkout),commonGitDir(registered),git(checkout,['rev-parse','--show-toplevel'])]);
  if(!common||common!==registeredCommon||identity(await realpath(gitRoot))!==identity(checkout))throw fail();
  // Reuse the bounded UTF-8 source policy; reject symlink components as file identities.
  const source=await meetingSource(checkout,input.relativePath),canonicalPath=await realpath(path.resolve(checkout,input.relativePath)),relativePath=path.relative(checkout,canonicalPath).split(path.sep).join('/');
  let component=checkout;for(const part of input.relativePath.split('/')){component=path.join(component,part);if((await lstat(component)).isSymbolicLink())throw fail();}
  if(identity(path.resolve(checkout,input.relativePath))!==identity(canonicalPath))throw fail();
  const head=await git(checkout,['rev-parse','--verify','HEAD^{commit}']);if(!oid.test(head))throw fail();
  const tree=await git(checkout,['ls-tree','-z',head,'--',':(literal)'+relativePath]);let headFile:ArtifactFileEvidence['headFile'];
  if(!tree)headFile={state:'not-in-head'};
  else {const rows=tree.split('\0').filter(Boolean);if(rows.length!==1)throw fail();const tab=rows[0].indexOf('\t'),parts=rows[0].slice(0,tab).split(' ');if(tab<0||rows[0].slice(tab+1)!==relativePath||parts[1]!=='blob'||!oid.test(parts[2]))throw fail();const [mode,,blob]=parts;
   if(!['100644','100755'].includes(mode))headFile={state:'unsupported-mode'};
   else {const size=Number(await git(checkout,['cat-file','-s',blob]));if(!Number.isSafeInteger(size)||size<0)throw fail();headFile={state:size>32768?'different-bytes':hash(await git(checkout,['cat-file','blob',blob],true))===source.hash?'same-bytes':'different-bytes',blob};}
  }
  const after=await meetingSource(checkout,input.relativePath);
  if(after.hash!==source.hash||identity(await realpath(path.resolve(checkout,input.relativePath)))!==identity(canonicalPath)||await git(checkout,['rev-parse','--verify','HEAD^{commit}'])!==head||await commonGitDir(checkout)!==common)throw fail();
  const requestedVersion=typeof input.version==='string'?input.version.toLowerCase():undefined;
  return {schema:'ybh-artifact-file-evidence/v1',basis:'explicit-local-inspection',inspectedAt:new Date().toISOString(),projectId:projects[0].id,checkout,commonGitDir:common,relativePath,canonicalPath,fileId:hash(canonicalPath),repositoryFileId:hash(JSON.stringify([common,relativePath])),sha256:source.hash,bytes:source.bytes,lines:source.lines,head,headFile,...(requestedVersion?{requestedVersion}:{}),versionComparison:requestedVersion?(requestedVersion===head?'same-head':'different-head'):'unprovided',limitations:['point-in-time-best-effort','not-atomic-filesystem-snapshot','not-event-time-file-identity','not-pr-or-ci-verification','not-task-completion','not-overlap-or-lock-ownership','not-complete-alias-detection']};
 }catch{throw fail();}
}

// Read origin through the same bounded, environment-isolated Git reader. No network command.
export async function artifactGitHubRepository(checkout:string):Promise<string|undefined>{
 return parseGitHubRemote(await git(checkout,['config','--get','remote.origin.url'],false,true));
}

// Internal fixed-argument reader shared by the bounded version diff service.
export {git as artifactGitRead};
