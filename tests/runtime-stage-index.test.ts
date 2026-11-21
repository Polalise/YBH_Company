import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';

test('separate runtime index stage retains pilot pages and source pivots without touching original indexes',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-runtime-index-')),runId=randomUUID(),run=path.join(root,'output/artifact-staging/run-'+runId),work=path.join(run,'work');
 const scripts=['prepare-runtime-assets.mjs','pack-runtime-assets.mjs','index-runtime-assets.mjs','verify-runtime-assets.mjs'];
 await mkdir(path.join(root,'scripts'));for(const name of [...scripts,'asset-stage.mjs','visual-build-source.mjs'])await copyFile('scripts/'+name,path.join(root,'scripts',name));
 const put=async(base:string,name:string,value:unknown)=>{const file=path.join(base,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,typeof value==='string'?value:JSON.stringify(value));};
 const output='public/office-assets/runtime-v1/atlas-index.json';await put(root,output,'ORIGINAL_INDEX');await put(work,output,'STAGED_PREVIOUS_INDEX');
 const shared='furniture/pilot',cat='characters/cat/idle-se-v1',dog='characters/dog/idle-se-v1',pilotPage='public/office-assets/v1/atlases/pilot.json';
 await put(work,'public/office-assets/runtime-v1/catalog.json',{version:'library-runtime-v1',assets:[{key:shared,kind:'furniture'},...['cat','dog'].map(species=>({key:`characters/${species}/idle-se-v1`,species,files:[{pivot:[128,112]},{pivot:[256,224]}]}))]});
 await put(work,'public/office-assets/v1/atlas-index.json',{assets:{[shared]:{'1x':{page:pilotPage},'2x':{page:pilotPage}}},pages:[{file:pilotPage,marker:'retained'}]});
 const atlas=(image:string)=>({meta:{image,size:{w:16,h:16}},frames:Object.fromEntries([cat,dog].map(key=>[key.replaceAll('/','--')+'.png',{}]))});
 for(const resolution of ['1x','2x']){await put(work,`public/office-assets/runtime-v1/atlases/runtime-${resolution}.json`,atlas(`runtime-${resolution}.png`));await put(work,`public/office-assets/runtime-v1/atlases/runtime-${resolution}.png`,'SYNTHETIC_IMAGE_HASH_INPUT');}
 await put(root,path.relative(root,path.join(run,'context.json')),{schema:'ybh-asset-stage-context/v1',runId,recipe:'runtime-v1',sourceCommit:'unknown',scripts:await Promise.all(scripts.map(async name=>({path:'scripts/'+name,sha256:createHash('sha256').update(await readFile(path.join(root,'scripts',name))).digest('hex')})))});
 const execute=()=>spawnSync(process.execPath,[path.join(root,'scripts/index-runtime-assets.mjs')],{cwd:work,windowsHide:true,encoding:'utf8',timeout:10000});
 const result=execute();assert.equal(result.status,0,result.stderr);const bytes=await readFile(path.join(work,output)),index=JSON.parse(bytes.toString());assert.deepEqual(Object.keys(index.assets).sort(),[shared,cat,dog].sort());assert.equal(index.pages.length,3);assert.equal(index.pages[2].marker,'retained');assert.deepEqual(index.assets[cat]['1x'].pivot,[128,112]);assert.deepEqual(index.assets[dog]['2x'].pivot,[256,224]);assert.equal(await readFile(path.join(root,output),'utf8'),'ORIGINAL_INDEX');
 await put(work,'public/office-assets/runtime-v1/atlases/runtime-1x.json',atlas('../../../../ORIGINAL_PRIVATE_CANARY.png'));assert.notEqual(execute().status,0);assert.deepEqual(await readFile(path.join(work,output)),bytes);assert.equal(await readFile(path.join(root,output),'utf8'),'ORIGINAL_INDEX');
});
