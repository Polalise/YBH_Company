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
