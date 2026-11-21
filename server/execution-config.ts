import {readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import type {OfficeConfig} from '../shared/contracts.ts';
import type {RunRoot} from '../shared/execution.ts';
import {commonGitDir} from './registry.ts';
import {validOwnedBudgetPolicy,type OwnedBudgetPolicy} from '../shared/owned-budget.ts';
export interface ExecutionSettings {enabled:boolean;meetingsEnabled?:boolean;reason:string;bin:string;model?:string;roots:RunRoot[];budget?:OwnedBudgetPolicy}
export async function validateRunRoot(root:RunRoot,config:OfficeConfig){
 const project=config.projects.find(p=>p.enabled&&p.id===root.projectId);if(!project)throw Error('등록된 프로젝트가 아닙니다.');
 const canonical=await realpath(root.path);if(canonical!==root.path||!(await stat(path.join(canonical,'.git'))).isFile())throw Error('별도 linked worktree 루트만 실행할 수 있습니다.');
 const [a,b]=await Promise.all([commonGitDir(canonical),commonGitDir(project.root)]);if(!a||a!==b)throw Error('등록 저장소와 worktree가 일치하지 않습니다.');return canonical;
}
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
  return {enabled:true,meetingsEnabled:raw.meetingsEnabled===true,reason:'읽기 전용 · 동시에 1개 · 시간 경계에서 중단 요청',bin:await realpath(bin),model:raw.model,roots,budget:raw.budget};
 }catch{return off('Codex 실행 파일과 등록된 별도 worktree 설정을 확인해야 합니다.');}
}
