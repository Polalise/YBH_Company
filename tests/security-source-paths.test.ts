import {test} from 'node:test';import assert from 'node:assert/strict';
import fs,{mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';import {syncBuiltinESMExports} from 'node:module';import path from 'node:path';import {tmpdir} from 'node:os';
import {Registry,commonGitDir} from '../server/registry.ts';import type {OfficeConfig} from '../shared/contracts.ts';
test('untrusted raw cwd syntax is rejected before filesystem I/O including drive/root relative forms',async()=>{
 const original={lstat:fs.lstat,realpath:fs.realpath};let calls=0;const refuse=async()=>{calls++;throw Error('intercepted without filesystem access');};Object.assign(fs,{lstat:refuse,realpath:refuse});syncBuiltinESMExports();
 try{const registry=new Registry({projects:[]} as unknown as OfficeConfig);for(const value of ['\\\\unreachable.invalid\\share\\project','//unreachable.invalid/share','\\\\?\\C:\\device','\\\\.\\device','C:\\fixture:stream','C:relative','\\root-relative','relative-project','C:/nul.txt','C:/fixture\0','C:/fixture\n',...(process.platform==='win32'?['/root-relative']:[])]){assert.equal(await registry.resolve(value),undefined);assert.equal(await commonGitDir(value),undefined);}assert.equal(calls,0);}finally{Object.assign(fs,original);syncBuiltinESMExports();}
});
test('an intercepted alias to a network/device target is refused without following the target',async()=>{
 const original={lstat:fs.lstat,readlink:fs.readlink,realpath:fs.realpath};let followed=0;
 try{Object.assign(fs,{lstat:async()=>({isSymbolicLink:()=>true}),realpath:async()=>{followed++;throw Error('target must never be followed');}});for(const target of ['\\\\unreachable.invalid\\share','\\\\?\\C:\\device','C:\\fixture:stream']){Object.assign(fs,{readlink:async()=>target});syncBuiltinESMExports();const registry=new Registry({projects:[]} as unknown as OfficeConfig);assert.equal(await registry.resolve(path.join(tmpdir(),'synthetic-alias')),undefined);}assert.equal(followed,0);}finally{Object.assign(fs,original);syncBuiltinESMExports();}
});
test('Git metadata rejects unsafe pointers, oversized files and owned junction aliases while preserving local plain folders',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'office-source-path-')),project=path.join(dir,'project'),target=path.join(dir,'git-target');await mkdir(project);await mkdir(target);t.after(async()=>{assert(path.resolve(dir).startsWith(path.resolve(tmpdir())+path.sep+'office-source-path-'));await rm(dir,{recursive:true,force:true});});
 const config={projects:[{id:'p',root:project,enabled:true}]} as OfficeConfig,registry=new Registry(config);await registry.refresh();assert.equal((await registry.resolve(project))?.id,'p');
 const pointer=path.join(project,'.git');for(const value of ['gitdir: \\\\unreachable.invalid\\share\n','gitdir: \\\\?\\C:\\device\n','gitdir: C:\\fixture:stream\n','gitdir: '+'x'.repeat(5000)]){await writeFile(pointer,value);assert.equal(await commonGitDir(project),undefined);}
 await writeFile(pointer,'gitdir: ../git-target\n');for(const value of ['\\\\unreachable.invalid\\share\n','C:relative','x'.repeat(5000)]){await writeFile(path.join(target,'commondir'),value);assert.equal(await commonGitDir(project),undefined);}
 await rm(path.join(target,'commondir'));const physical=await fs.realpath(target);assert.equal(await commonGitDir(project),process.platform==='win32'?physical.toLowerCase():physical);
 const alias=path.join(dir,'owned-alias');await symlink(target,alias,process.platform==='win32'?'junction':'dir');await writeFile(pointer,'gitdir: ../owned-alias\n');assert.equal(await commonGitDir(project),undefined);
});
