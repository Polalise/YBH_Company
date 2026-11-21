import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath,readFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';import path from 'node:path';
import childProcess,{execFile} from 'node:child_process';import {promisify} from 'node:util';import {syncBuiltinESMExports} from 'node:module';
import {validateRunRoot} from '../server/execution-config.ts';
import {isolatedGitReadEnvironment} from '../server/git-read-environment.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
const exec=promisify(execFile);
test('run roots require actual registered linked checkout and exact bidirectional binding under hostile Git environment',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'office-runroot-security-')),repo=path.join(dir,'registered'),work=path.join(dir,'linked'),fake=path.join(dir,'forged');
 const git=async(args:string[])=>exec('git',args,{env:{...isolatedGitReadEnvironment(),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'},timeout:5000,windowsHide:true});
 t.after(async()=>{assert(path.resolve(dir).startsWith(path.resolve(tmpdir())+path.sep+'office-runroot-security-'));await rm(dir,{recursive:true,force:true});});
 await mkdir(repo);await mkdir(fake);await git(['init','--quiet',repo]);await writeFile(path.join(repo,'fixture.txt'),'synthetic');await git(['-C',repo,'add','fixture.txt']);await git(['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','fixture']);await git(['-C',repo,'worktree','add','--quiet','-b','synthetic-linked',work]);
 const config={projects:[{id:'p',root:repo,enabled:true}]} as OfficeConfig,run=(location:string)=>validateRunRoot({id:'test',projectId:'p',path:location},config),canonical=await realpath(work);
 assert.equal(await run(canonical),canonical);
 await writeFile(path.join(fake,'.git'),'gitdir: '+path.join(repo,'.git').replaceAll('\\','/')+'\n');await assert.rejects(run(await realpath(fake)));
 const pointer=await readFile(path.join(work,'.git'),'utf8');await writeFile(path.join(fake,'.git'),pointer);await assert.rejects(run(await realpath(fake)));
 await assert.rejects(run(await realpath(repo)));
 const gitDir=path.resolve(work,pointer.replace(/^gitdir:\s*/,'').trim()),backlink=path.join(gitDir,'gitdir'),original=await readFile(backlink,'utf8');await writeFile(backlink,path.join(fake,'.git')+'\n');try{await assert.rejects(run(canonical));}finally{await writeFile(backlink,original);}
 const injectedGlobal=path.join(dir,'injected-global');await writeFile(injectedGlobal,'[core]\n worktree = '+fake.replaceAll('\\','/')+'\n');
 const poisoned={GIT_CONFIG_GLOBAL:injectedGlobal,GIT_CONFIG_SYSTEM:injectedGlobal,GIT_CONFIG_NOSYSTEM:'0',GIT_DIR:path.join(repo,'.git'),GIT_WORK_TREE:fake,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'core.worktree',GIT_CONFIG_VALUE_0:fake};const before=Object.fromEntries(Object.keys(poisoned).map(key=>[key,process.env[key]]));
 try{Object.assign(process.env,poisoned);assert.equal(await run(canonical),canonical);await assert.rejects(run(await realpath(fake)));}finally{for(const[key,value]of Object.entries(before)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
 const originalExec=childProcess.execFile;let gitCalls=0,outputs:Buffer[]=[];
 const fakeExec=Object.assign(()=>{throw Error('Unexpected unpromisified Git call');},{[promisify.custom]:async(_bin:string,args:string[],options:any)=>{gitCalls++;assert(args.includes('--no-replace-objects'));assert(args.includes('protocol.allow=never'));assert.equal(options.env.GIT_CONFIG_NOSYSTEM,'1');assert.equal(options.env.GIT_CONFIG_GLOBAL,process.platform==='win32'?'NUL':'/dev/null');return {stdout:outputs.shift()??Buffer.from('unconfigured'),stderr:Buffer.alloc(0)};}});
 try{
  Object.assign(childProcess,{execFile:fakeExec});syncBuiltinESMExports();const moduleUrl=new URL('../server/execution-config.ts',import.meta.url);moduleUrl.search='isolated-security-proof';const checked=await import(moduleUrl.href),validate=()=>checked.validateRunRoot({id:'test',projectId:'p',path:canonical},config);
  for(const raw of ["\\\\unreachable.invalid\\share\\work\\.git","\\\\?\\C:\\device",Buffer.from([255]),'x'.repeat(5000)]){await writeFile(backlink,raw);await assert.rejects(validate());assert.equal(gitCalls,0,'unsafe backlink is refused before any Git subprocess');}
  await writeFile(backlink,original);const alternate=path.join(dir,'backlink-alias-target');await writeFile(alternate,original);await rm(backlink);await symlink(alternate,backlink,process.platform==='win32'?'file':'file');try{await assert.rejects(validate());assert.equal(gitCalls,0);}finally{await rm(backlink);await writeFile(backlink,original);}
  for(const badAt of [0,1,2]){gitCalls=0;const paths=[gitDir,path.join(repo,'.git'),canonical];paths[badAt]="\\\\unreachable.invalid\\share\\unsafe";outputs=[Buffer.from(paths.join('\n')+'\n')];await assert.rejects(validate());assert.equal(gitCalls,1,'all raw Git paths are validated before filesystem resolution');}
  gitCalls=0;outputs=[Buffer.from([255])];await assert.rejects(validate());assert.equal(gitCalls,1,'invalid UTF8 Git output is not a path');
 }finally{Object.assign(childProcess,{execFile:originalExec});syncBuiltinESMExports();await writeFile(backlink,original);}

});
