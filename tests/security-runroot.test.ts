import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import path from 'node:path';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {validateRunRoot} from '../server/execution-config.ts';
import {isolatedGitReadEnvironment} from '../server/git-read-environment.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
const exec=promisify(execFile);
test('run roots require actual registered linked checkout and exact bidirectional binding under hostile Git environment',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'office-runroot-security-')),repo=path.join(dir,'registered'),work=path.join(dir,'linked'),fake=path.join(dir,'forged');
 const git=async(args:string[])=>exec('git',args,{env:isolatedGitReadEnvironment(),timeout:5000,windowsHide:true});
 t.after(async()=>{assert(path.resolve(dir).startsWith(path.resolve(tmpdir())+path.sep+'office-runroot-security-'));await rm(dir,{recursive:true,force:true});});
 await mkdir(repo);await mkdir(fake);await git(['init','--quiet',repo]);await writeFile(path.join(repo,'fixture.txt'),'synthetic');await git(['-C',repo,'add','fixture.txt']);await git(['-C',repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','fixture']);await git(['-C',repo,'worktree','add','--quiet','-b','synthetic-linked',work]);
 const config={projects:[{id:'p',root:repo,enabled:true}]} as OfficeConfig,run=(location:string)=>validateRunRoot({id:'test',projectId:'p',path:location},config),canonical=await realpath(work);
 assert.equal(await run(canonical),canonical);
 await writeFile(path.join(fake,'.git'),'gitdir: '+path.join(repo,'.git').replaceAll('\\','/')+'\n');await assert.rejects(run(await realpath(fake)));
 const pointer=await readFile(path.join(work,'.git'),'utf8');await writeFile(path.join(fake,'.git'),pointer);await assert.rejects(run(await realpath(fake)));
 await assert.rejects(run(await realpath(repo)));
 const gitDir=path.resolve(work,pointer.replace(/^gitdir:\s*/,'').trim()),backlink=path.join(gitDir,'gitdir'),original=await readFile(backlink,'utf8');await writeFile(backlink,path.join(fake,'.git')+'\n');try{await assert.rejects(run(canonical));}finally{await writeFile(backlink,original);}
 const poisoned={GIT_DIR:path.join(repo,'.git'),GIT_WORK_TREE:fake,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'core.worktree',GIT_CONFIG_VALUE_0:fake};const before=Object.fromEntries(Object.keys(poisoned).map(key=>[key,process.env[key]]));
 try{Object.assign(process.env,poisoned);assert.equal(await run(canonical),canonical);await assert.rejects(run(await realpath(fake)));}finally{for(const[key,value]of Object.entries(before)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
