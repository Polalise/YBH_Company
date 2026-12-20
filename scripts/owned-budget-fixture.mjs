import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {nativeLocalDirectory} from '../server/native-local-file.ts';
import {isolatedGitReadEnvironment} from '../server/git-read-environment.ts';
const exec=promisify(execFile),fail=()=>{throw Error('Synthetic budget checkout refused');};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export function budgetFixturePaths(stateRoot,id){
 if(!uuid(id)||!path.isAbsolute(stateRoot)||path.basename(stateRoot)!=='runtime-state'||path.basename(path.dirname(stateRoot))!=='run-'+id)return fail();
 const base=path.join(path.dirname(stateRoot),'budget-fixture');return {base,repository:path.join(base,'repository'),checkout:path.join(base,'checkout'),stateRoot};
}
export function budgetFixtureChildEnvironment(parent,checkout){
 const env=Object.fromEntries(Object.entries(parent).filter(([k])=>!['OFFICE_CAPTURE_BUDGET_ROOT','OFFICE_CAPTURE_BUDGET_MODE'].includes(k.toUpperCase())));
 return {...env,OFFICE_CAPTURE_BUDGET_ROOT:checkout,OFFICE_CAPTURE_BUDGET_MODE:checkout?'synthetic-linked-v1':undefined};
}
export function budgetGitEnvironment(config){return {...isolatedGitReadEnvironment(),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_SYSTEM:config,GIT_CONFIG_GLOBAL:config,GIT_ATTR_NOSYSTEM:'1'};}
export async function verifyBudgetFixtureCheckout({stateRoot,id,checkout,mode,capture}){
 if(capture!==true||mode!=='synthetic-linked-v1')return fail();const expected=budgetFixturePaths(stateRoot,id);if(checkout!==expected.checkout)return fail();
 try{
  // Existing bare-Node profiles load the pure MJS API; only budget's tsx bootstrap needs these TS modules.
  const {readLocalGitMetadata,verifiedLocalGitDirectory}=await import('../server/registry.ts'),{validateRunRoot}=await import('../server/execution-config.ts');
  for(const folder of [expected.base,expected.repository,expected.checkout])await nativeLocalDirectory(folder);
  if(!await verifiedLocalGitDirectory(path.join(expected.repository,'.git')))return fail();
  // Reject a redirected gitdir before registry/production validation follows any backlink.
  const pointer=(await readLocalGitMetadata(path.join(checkout,'.git')))?.trim();
  if(!pointer?.startsWith('gitdir: ')||path.resolve(checkout,pointer.slice(8))!==path.join(expected.repository,'.git','worktrees','checkout'))return fail();
  await validateRunRoot({id:'fixture-root',projectId:'mobile-fixture',path:checkout},{projects:[{id:'mobile-fixture',enabled:true,root:expected.repository}]});
  return expected;
 }catch{return fail();}
}
/** Fresh independent repository only. Its files and registration are retained as ignored evidence. */
export async function createBudgetFixtureCheckout({stateRoot,id,signal,execute=exec}){
 const p=budgetFixturePaths(stateRoot,id);try{
  await nativeLocalDirectory(path.dirname(stateRoot));await mkdir(p.base);
  for(const name of ['repository','empty-hooks','empty-template'])await mkdir(path.join(p.base,name));
  const config=path.join(p.base,'empty-config');await writeFile(config,'',{flag:'wx'});
  const env=budgetGitEnvironment(config),settings=['--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.allow=never','-c','commit.gpgsign=false','-c','tag.gpgsign=false','-c','core.autocrlf=false','-c','gc.auto=0','-c','maintenance.auto=false','-c','gc.autoDetach=false','-c','maintenance.autoDetach=false','-c','core.hooksPath='+path.join(p.base,'empty-hooks'),'-c','core.attributesFile='+config,'-c','core.excludesFile='+config,'-c','user.name=Synthetic Fixture','-c','user.email=fixture@example.invalid'];
  const git=async args=>{const r=await execute('git',[...settings,...args],{cwd:p.base,env,timeout:10000,maxBuffer:131072,windowsHide:true,signal});if(r.stderr&&r.stderr.length>131072)return fail();return r;};
  await git(['init','--initial-branch=fixture','--template='+path.join(p.base,'empty-template'),p.repository]);
  await writeFile(path.join(p.repository,'README.md'),'Synthetic budget verification only. No model or user data.\n',{flag:'wx'});
  await git(['-C',p.repository,'add','--','README.md']);await git(['-C',p.repository,'commit','-m','Synthetic budget fixture']);
  await git(['-C',p.repository,'worktree','add','--detach',p.checkout,'HEAD']);
  await verifyBudgetFixtureCheckout({stateRoot,id,checkout:p.checkout,mode:'synthetic-linked-v1',capture:true});
  return {checkout:p.checkout,mode:'synthetic-linked-v1',evidence:{schema:'ybh-synthetic-budget-checkout/v1',created:true,linkedRegistrationVerified:true,independentRepository:true,retained:true,modelWorkers:0,scope:'Owned synthetic Git metadata; no product repository registration or provider execution'}};
 }catch{return fail();}
}
