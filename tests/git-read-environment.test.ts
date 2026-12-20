import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {registeredGitHubRepository} from '../server/github.ts';
import {isolatedGitReadEnvironment} from '../server/git-read-environment.ts';
const exec=promisify(execFile);
test('registered origin reads local repository config despite inherited Git directory and config injection',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-origin-env-'));t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});await exec('git',['init',root],{env:isolatedGitReadEnvironment()});await exec('git',['-C',root,'config','remote.origin.url','https://github.com/expected/repository.git'],{env:isolatedGitReadEnvironment()});
 const names=['GIT_DIR','GIT_WORK_TREE','GIT_CONFIG_COUNT','GIT_CONFIG_KEY_0','GIT_CONFIG_VALUE_0'],previous=new Map(names.map(n=>[n,process.env[n]]));
 try{process.env.GIT_DIR=path.join(root,'missing.git');process.env.GIT_WORK_TREE=path.join(root,'other');process.env.GIT_CONFIG_COUNT='1';process.env.GIT_CONFIG_KEY_0='remote.origin.url';process.env.GIT_CONFIG_VALUE_0='https://github.com/injected/repository.git';assert.equal(await registeredGitHubRepository(root),'expected/repository');const env=isolatedGitReadEnvironment();assert.equal(env.GIT_DIR,undefined);assert.equal(env.GIT_CONFIG_COUNT,undefined);assert.equal(env.GIT_OPTIONAL_LOCKS,'0');assert.equal(env.GH_TOKEN,process.env.GH_TOKEN);}
 finally{for(const [n,value]of previous)if(value===undefined)delete process.env[n];else process.env[n]=value;}
 await exec('git',['-C',root,'config','--unset','remote.origin.url'],{env:isolatedGitReadEnvironment()});assert.equal(await registeredGitHubRepository(root),undefined);
});
