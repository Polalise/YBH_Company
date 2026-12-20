import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,copyFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';

test('real floor producer rejects replacement IDs before any image processing or output; owned fake decoder proves control reaches processing',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'floor-preflight-')),runId=randomUUID(),run=path.join(root,'output/artifact-staging/run-'+runId),work=path.join(run,'work'),base='assets/design-source/floor-v4';
 const sha=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex');
 const put=async(file:string,bytes:Buffer|string)=>{await mkdir(path.dirname(file),{recursive:true});await writeFile(file,bytes);};
 await mkdir(path.join(root,'scripts'),{recursive:true});
 for(const file of ['prepare-floor-runtime.mjs','build-runtime-catalog.mjs','asset-stage.mjs','visual-build-source.mjs'])await copyFile('scripts/'+file,path.join(root,'scripts',file));
 await put(path.join(root,'package.json'),'{"type":"module"}');
 await put(path.join(root,'node_modules/sharp/package.json'),'{"name":"sharp","version":"0.0.0-owned-fake","type":"module","exports":"./index.mjs"}');
 await put(path.join(root,'node_modules/sharp/index.mjs'),"export default function(){throw Error('OWNED_FAKE_SHARP_CALLED');}");
 const scripts=[];for(const file of ['prepare-floor-runtime.mjs','build-runtime-catalog.mjs'])scripts.push({path:'scripts/'+file,sha256:sha(await readFile(path.join(root,'scripts',file)))});
 await put(path.join(run,'context.json'),JSON.stringify({schema:'ybh-asset-stage-context/v1',runId,recipe:'floor-runtime-v4',sourceCommit:'unknown',scripts:[scripts[0]]}));
 const ids=['wall-axis-ne-v1','wall-axis-nw-v1','doorway-axis-ne-v1','doorway-axis-nw-v1','corner-wall-v1','cream-corridor-tile-v1','oak-room-floor-v1','outer-plinth-corner-v1','elevator-entry-v1','central-round-table-v1','meeting-chair-front-v1','meeting-chair-back-v1','long-workbench-v1'];
 const source=base+'/synthetic.png',prompt=base+'/synthetic.prompt.txt';await put(path.join(work,source),'OWNED_SYNTHETIC_IMAGE');await put(path.join(work,prompt),'OWNED_SYNTHETIC_PROMPT');
 const metadata={source,sourceSha256:sha('OWNED_SYNTHETIC_IMAGE'),prompt,promptSha256:sha('OWNED_SYNTHETIC_PROMPT'),references:[]};
 await put(path.join(work,base,'manifest.json'),JSON.stringify({assets:ids.map(id=>({id,...metadata}))}));
 const sentinel=path.join(run,'escaped@1x.png');await put(sentinel,'OUTSIDE_WORK_SENTINEL');
 const invoke=()=>spawnSync(process.execPath,[path.join(root,'scripts/prepare-floor-runtime.mjs')],{cwd:work,windowsHide:true,encoding:'utf8',timeout:5000});
 await put(path.join(work,base,'manifest.json'),JSON.stringify({assets:ids.map(()=>({id:['wall-axis-ne-v1'],...metadata}))}));const arrayIds=invoke();assert.match(arrayIds.stderr,/Fixed floor inventory required/);assert.doesNotMatch(arrayIds.stderr,/OWNED_FAKE_SHARP_CALLED/);assert.deepEqual(await readdir(path.join(work,'public')).catch(()=>[]),[]);await put(path.join(work,base,'manifest.json'),JSON.stringify({assets:ids.map(id=>({id,...metadata}))}));
 for(const id of ['wrong','../../../../../escaped','C:/outside','CON','central-round-table-v3.']){
  await put(path.join(work,base,'runtime/central-round-table-v3.json'),JSON.stringify({...metadata,id,sha256:metadata.sourceSha256}));const result=invoke();
  assert.notEqual(result.status,0);assert.match(result.stderr,/Fixed table inventory required/);assert.doesNotMatch(result.stderr,/OWNED_FAKE_SHARP_CALLED/);assert.equal(await readFile(sentinel,'utf8'),'OUTSIDE_WORK_SENTINEL');
  assert.deepEqual(await readdir(path.join(work,'public')).catch(()=>[]),[]);
 }
 await put(path.join(work,base,'runtime/central-round-table-v3.json'),JSON.stringify({...metadata,id:'central-round-table-v3',sha256:metadata.sourceSha256}));
 await put(path.join(work,prompt),'CHANGED_PROMPT_WITH_OLD_MANIFEST_HASH');const changedPrompt=invoke();assert.match(changedPrompt.stderr,/Floor prompt changed/);assert.doesNotMatch(changedPrompt.stderr,/OWNED_FAKE_SHARP_CALLED/);assert.deepEqual(await readdir(path.join(work,'public')).catch(()=>[]),[]);await put(path.join(work,prompt),'OWNED_SYNTHETIC_PROMPT');
 await put(path.join(work,base,'manifest.json'),JSON.stringify({assets:ids.map((id,i)=>({id,...metadata,...(i===0?{references:[{file:source,sha256:'0'.repeat(64)}]}:{})}))}));const changedReference=invoke();assert.match(changedReference.stderr,/Floor reference changed/);assert.doesNotMatch(changedReference.stderr,/OWNED_FAKE_SHARP_CALLED/);assert.deepEqual(await readdir(path.join(work,'public')).catch(()=>[]),[]);await put(path.join(work,base,'manifest.json'),JSON.stringify({assets:ids.map(id=>({id,...metadata}))}));
 const control=invoke();assert.notEqual(control.status,0);assert.match(control.stderr,/OWNED_FAKE_SHARP_CALLED/);assert.doesNotMatch(control.stderr,/Fixed table inventory required/);assert.equal(await readFile(sentinel,'utf8'),'OUTSIDE_WORK_SENTINEL');
 t.diagnostic(JSON.stringify({synthetic:true,root,preserved:true,realProducer:true,imageDecoder:'owned-fake-never-native',publicAdoption:false}));
});
