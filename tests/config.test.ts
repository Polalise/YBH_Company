import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadOfficeConfig,migrateWorkMappings,localConfigFile } from '../server/config.ts';
import type { OfficeConfig } from '../shared/contracts.ts';

test('local Work migration preserves mappings outside the repository, survives stripped public config and never overwrites user choices',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'office-config-'));try{
    const root=join(dir,'repo'),local=join(dir,'private','projects.local.json');await mkdir(join(root,'config'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:dir,projects:[{id:'office',name:'Office',root,floor:1,color:'#000',enabled:true,workProjectIds:['g-p-legacy']}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
    await writeFile(join(root,'config/projects.json'),JSON.stringify(config));
    assert.deepEqual((await loadOfficeConfig(root,local)).projects[0].workProjectIds,['g-p-legacy']);assert.ok(!(localConfigFile(config)).startsWith(root));
    delete config.projects[0].workProjectIds;await writeFile(join(root,'config/projects.json'),JSON.stringify(config));
    assert.deepEqual((await loadOfficeConfig(root,local)).projects[0].workProjectIds,['g-p-legacy']);assert.ok(!(await readFile(join(root,'config/projects.json'),'utf8')).includes('g-p-'));
    const user={workProjects:{office:['g-p-user-choice']}};await writeFile(local,JSON.stringify(user));
    config.projects[0].workProjectIds=['g-p-old'];await migrateWorkMappings(config,local);assert.deepEqual(JSON.parse(await readFile(local,'utf8')),user);
    await writeFile(local,JSON.stringify({workProjects:{removed:['g-p-previous']}}));assert.deepEqual((await loadOfficeConfig(root,local)).projects[0].workProjectIds,[],'removed projects do not prevent startup');
    await writeFile(local,JSON.stringify({workProjects:{office:'g-p-invalid-shape'}}));await assert.rejects(loadOfficeConfig(root,local),/Invalid local/);
    await rm(local);assert.deepEqual((await loadOfficeConfig(root,local)).projects[0].workProjectIds,[]);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('invalid observer settings fail before any legacy Work mapping is migrated',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'office-config-bounds-'));try{
    const root=join(dir,'repo'),local=join(dir,'private','projects.local.json');await mkdir(join(root,'config'),{recursive:true});
    const config:OfficeConfig={workspaceRoot:dir,projects:[{id:'office',name:'Office',root,floor:1,color:'#000',enabled:true,workProjectIds:['g-p-legacy']}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152}};
    const cases:Record<string,unknown[]>={pollMs:['1000','invalid',null,true,249,250.5,2147483648],discoveryMs:['15000',null,-1,0.5,2147483648],maxSessionsPerProject:['12',null,0,-1,1.5,101],maxSubagentSessionsPerProject:['8',null,-1,1.5,101],maxInitialBytes:['2097152',null,0,-1,1.5,16777217],mode:['unknown',null]};
    for(const [field,values]of Object.entries(cases))for(const value of values){
      await writeFile(join(root,'config/projects.json'),JSON.stringify({...config,observer:{...config.observer,[field]:value}}));
      await assert.rejects(loadOfficeConfig(root,local),new RegExp(`Invalid observer\\.${field}`),`${field}=${JSON.stringify(value)} must be rejected`);
      await assert.rejects(readFile(local),{code:'ENOENT'},'invalid settings must not write external Work mappings');
    }
    await writeFile(join(root,'config/projects.json'),JSON.stringify(config).replace('"pollMs":1000','"pollMs":1e400'));
    await assert.rejects(loadOfficeConfig(root,local),/Invalid observer\.pollMs/);
    for(const observer of [null,[],true,{},undefined]){
      await writeFile(join(root,'config/projects.json'),JSON.stringify({...config,observer}));
      await assert.rejects(loadOfficeConfig(root,local),/Invalid observer/);
    }
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('supported observer boundary values load unchanged without coercion',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'office-config-valid-'));try{
    const root=join(dir,'repo'),local=join(dir,'private.json');await mkdir(join(root,'config'),{recursive:true});
    for(const observer of [{mode:'rollout' as const,pollMs:250,discoveryMs:0,maxSessionsPerProject:1,maxInitialBytes:1},{mode:'rollout' as const,pollMs:2147483647,discoveryMs:2147483647,maxSessionsPerProject:100,maxInitialBytes:16777216}]){
      await writeFile(join(root,'config/projects.json'),JSON.stringify({workspaceRoot:dir,projects:[],observer}));assert.deepEqual((await loadOfficeConfig(root,local)).observer,observer);
    }
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('maxSubagentSessionsPerProject accepts 0, 100 and omission, preserving the value',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'office-config-subagent-'));try{
    const root=join(dir,'repo'),local=join(dir,'private.json');await mkdir(join(root,'config'),{recursive:true});
    const base={mode:'rollout' as const,pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152};
    for(const observer of [{...base,maxSubagentSessionsPerProject:0},{...base,maxSubagentSessionsPerProject:100},base]){
      await writeFile(join(root,'config/projects.json'),JSON.stringify({workspaceRoot:dir,projects:[],observer}));
      const loaded=(await loadOfficeConfig(root,local)).observer;assert.deepEqual(loaded,observer);assert.equal(Object.hasOwn(loaded,'maxSubagentSessionsPerProject'),Object.hasOwn(observer,'maxSubagentSessionsPerProject'));
    }
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('malformed public registry shapes produce an explicit registry error',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'office-config-shapes-'));try{
    const root=join(dir,'repo'),local=join(dir,'private.json');await mkdir(join(root,'config'),{recursive:true});
    const config={workspaceRoot:dir,projects:[{id:'office',root}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152}};
    for(const invalid of [null,[],{}, {...config,workspaceRoot:42},{...config,workspaceRoot:'relative'},{...config,projects:null},{...config,projects:[null]},{...config,projects:[{id:42,root}]},{...config,projects:[{id:'office',root:42}]},{...config,projects:[...config.projects,...config.projects]}]){
      await writeFile(join(root,'config/projects.json'),JSON.stringify(invalid));await assert.rejects(loadOfficeConfig(root,local),/Invalid project registry/);
    }
  }finally{await rm(dir,{recursive:true,force:true});}
});
