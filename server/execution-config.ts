import {readFile,realpath,stat,lstat} from 'node:fs/promises';
import {lstatSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {isUtf8} from 'node:buffer';
import path from 'node:path';
import {createHash} from 'node:crypto';
import type {OfficeConfig} from '../shared/contracts.ts';
import type {RunRoot} from '../shared/execution.ts';
import {commonGitDir,localGitPathSyntax,readLocalGitMetadata,verifiedLocalGitDirectory} from './registry.ts';
import {validOwnedBudgetPolicy,type OwnedBudgetPolicy} from '../shared/owned-budget.ts';
import {isolatedGitReadEnvironment} from './git-read-environment.ts';
const execGit=promisify(execFile);
function checkoutIdentity(root:string,gitDir:string,common:string){
 const entries=[{name:root,directory:true},{name:path.join(root,'.git'),directory:false},
  {name:gitDir,directory:true},{name:path.join(gitDir,'gitdir'),directory:false},{name:common,directory:true}];
 const read=()=>createHash('sha256').update(JSON.stringify(entries.map(({name,directory})=>{
  const info=lstatSync(name,{bigint:true});
  if(info.isSymbolicLink()||!(directory?info.isDirectory():info.isFile()))throw Error('worktree 식별 정보를 확인할 수 없습니다.');
  const identity=[name,String(info.dev),String(info.ino),String(info.birthtimeNs)];
  // Ordinary file or branch activity leaves the checkout binding intact.
  if(!directory)identity.push(String(info.size),String(info.mtimeNs),String(info.ctimeNs));
  return identity;
 }))).digest('hex');
 const digest=read();
 return {digest,isCurrent:()=>{try{return read()===digest;}catch{return false;}}};
}
async function linkedCheckout(root:string,common:string){
 const fail=()=>{throw Error('별도 linked worktree 연결을 확인할 수 없습니다.');};
 const checked=async(value:string)=>{if(!localGitPathSyntax(value))return fail();return await verifiedLocalGitDirectory(value)??fail();};
 // Read the selected backlink before invoking Git; an unsafe pointer is not a probe request.
 const pointer=await readLocalGitMetadata(path.join(root,'.git'));if(!pointer?.startsWith('gitdir: '))return fail();const target=pointer.slice(8).trim();if(!localGitPathSyntax(target,false))return fail();const declared=await checked(path.resolve(root,target));
 const checkout=checkoutIdentity(root,declared,common);
 const backlink=(await readLocalGitMetadata(path.join(declared,'gitdir')))?.trim();if(!localGitPathSyntax(backlink)||!samePath(backlink,path.join(root,'.git')))return fail();
 const git=async(args:string[])=>{const {stdout}=await execGit('git',['--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.allow=never','-C',root,...args],{encoding:'buffer',env:{...isolatedGitReadEnvironment(),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'},timeout:3000,maxBuffer:131072,windowsHide:true});if(!isUtf8(stdout))return fail();return stdout.toString('utf8');};
 const paths=(await git(['rev-parse','--path-format=absolute','--absolute-git-dir','--git-common-dir','--show-toplevel'])).trimEnd().split(/\r?\n/);
 if(paths.length!==3||paths.some(value=>!localGitPathSyntax(value)))return fail();
 const [gitDir,actualCommon,top]=await Promise.all(paths.map(checked));
 if(!samePath(gitDir,declared))return fail();
 if(!samePath(top,root)||samePath(gitDir,actualCommon)||!samePath(common,actualCommon))throw Error('별도 linked worktree 등록을 확인할 수 없습니다.');
 const entries=(await git(['worktree','list','--porcelain','-z'])).split('\0');
 if(!entries.some(entry=>entry.startsWith('worktree ')&&samePath(entry.slice(9),root)))throw Error('등록된 linked worktree가 아닙니다.');
 const current=(await readLocalGitMetadata(path.join(gitDir,'gitdir')))?.trim();if(current!==backlink||await readLocalGitMetadata(path.join(root,'.git'))!==pointer||!checkout.isCurrent())throw Error('worktree 연결이 변경되었습니다.');
 return checkout;
}
const samePath=(a:string,b:string)=>process.platform==='win32'?path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase():path.resolve(a)===path.resolve(b);
export interface ExecutionSettings {enabled:boolean;meetingsEnabled?:boolean;reportStyleEnabled?:boolean;reason:string;bin:string;model?:string;roots:RunRoot[];budget?:OwnedBudgetPolicy}
export async function inspectRunCheckout(root:RunRoot,config:OfficeConfig){
 const project=config.projects.find(p=>p.enabled&&p.id===root.projectId);if(!project)throw Error('등록된 프로젝트가 아닙니다.');
 // Reject unsafe raw roots and Git aliases before realpath/stat can follow them.
 const [a,b]=await Promise.all([commonGitDir(root.path),commonGitDir(project.root)]);if(!a||a!==b)throw Error('등록 저장소와 worktree가 일치하지 않습니다.');
 const canonical=await realpath(root.path),dot=await lstat(path.join(canonical,'.git'));if(canonical!==root.path||!dot.isFile()||dot.isSymbolicLink())throw Error('별도 linked worktree 루트만 실행할 수 있습니다.');
 return {canonical, ...await linkedCheckout(canonical,b)};
}
export async function validateRunRoot(root:RunRoot,config:OfficeConfig){return (await inspectRunCheckout(root,config)).canonical;}
export async function loadExecutionSettings(repoRoot:string,config:OfficeConfig):Promise<ExecutionSettings>{
 const off=(reason:string):ExecutionSettings=>({enabled:false,reason,bin:'',roots:[]});
 let raw:any;try{const body=await readFile(path.join(repoRoot,'config/execution.local.json'));if(body.length>32768)return off('실행 설정이 너무 큽니다.');raw=JSON.parse(body.toString('utf8'));}catch(e){return off((e as NodeJS.ErrnoException).code==='ENOENT'?'로컬 실행이 꺼져 있습니다.':'로컬 실행 설정을 읽을 수 없습니다.');}
 if(raw.enabled!==true)return off('로컬 실행이 꺼져 있습니다.');if(process.platform!=='win32')return off('첫 실행 어댑터는 Windows Job Object를 사용합니다.');
 try{
  const bin=raw.codexBin||path.join(process.env.APPDATA||'',`npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-${process.arch}/vendor/${process.arch==='arm64'?'aarch64':'x86_64'}-pc-windows-msvc/bin/codex.exe`);
  if(!path.isAbsolute(bin)||path.extname(bin).toLowerCase()!=='.exe'||!(await stat(bin)).isFile())throw Error();
  if(raw.model!==undefined&&(typeof raw.model!=='string'||!/^[a-zA-Z0-9_.:-]{1,100}$/.test(raw.model)))throw Error();
  if(raw.budget!==undefined&&!validOwnedBudgetPolicy(raw.budget))throw Error();
  if(!Array.isArray(raw.roots)||!raw.roots.length||raw.roots.length>20)throw Error();
  const roots:RunRoot[]=[];
  for(const entry of raw.roots){if(typeof entry.projectId!=='string'||typeof entry.path!=='string'||!path.isAbsolute(entry.path))throw Error();const canonical=await realpath(entry.path);const root={id:createHash('sha256').update(JSON.stringify([entry.projectId,canonical])).digest('hex').slice(0,20),projectId:entry.projectId,path:canonical};await validateRunRoot(root,config);if(!roots.some(r=>r.id===root.id))roots.push(root);}
  return {enabled:true,meetingsEnabled:raw.meetingsEnabled===true,reportStyleEnabled:raw.reportStyleEnabled===true,reason:'읽기 전용 · 동시에 1개 · 시간 경계에서 중단 요청',bin:await realpath(bin),model:raw.model,roots,budget:raw.budget};
 }catch{return off('Codex 실행 파일과 등록된 별도 worktree 설정을 확인해야 합니다.');}
}
