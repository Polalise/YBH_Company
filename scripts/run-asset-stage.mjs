import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,lstatSync,readdirSync,realpathSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {ASSET_STAGE_RECIPES,ASSET_STAGE_LIMITS,assetRelativePath} from './asset-stage.mjs';
import {stableVisualFile,visualSourceFingerprint} from './visual-build-source.mjs';
import {schema,fileRecord,writeExclusive} from './artifact-provenance.mjs';
const executeFile=promisify(execFile),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fail=()=>{throw Error('Asset staging source, recipe or size bounds could not be verified.');};
const gitEnvironment=()=>({...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('GIT_'))),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'});
function tracked(root,roots){return execFileSync('git',['--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.allow=never','-C',root,'ls-files','-z','--',...roots],{env:gitEnvironment(),windowsHide:true,maxBuffer:8*1024*1024,timeout:10000}).toString('utf8').split('\0').filter(Boolean);}
function directory(root,relative){let current=realpathSync(root);for(const part of assetRelativePath(relative).split('/')){current=path.join(current,part);try{mkdirSync(current);}catch(error){if(error.code!=='EEXIST')throw error;}if(!lstatSync(current).isDirectory()||lstatSync(current).isSymbolicLink()||realpathSync(current)!==current)fail();}return current;}
function exclusive(root,relative,bytes){assetRelativePath(relative);directory(root,path.posix.dirname(relative));writeFileSync(path.join(root,...relative.split('/')),bytes,{flag:'wx'});}
const json=(root,file)=>JSON.parse(stableVisualFile(root,file,2*1024*1024).toString('utf8'));
export function assetInputPlan(root,recipe){
 if(!Object.hasOwn(ASSET_STAGE_RECIPES,recipe))fail();let roots=[];
 if(ASSET_STAGE_RECIPES[recipe].inputs)roots=ASSET_STAGE_RECIPES[recipe].inputs;
 else if(recipe==='runtime-catalog')roots=['public/office-assets/full-v3/catalog.json','public/office-assets/full-v3/catalog.runtime.json'];
 else if(recipe==='full-catalog')roots=['assets/design-source','public/office-assets/full-v3','public/office-assets/production-v2/catalog.json','public/office-assets/v1/catalog.json'];
 else if(recipe==='mobile-webp')roots=['public/office-assets/mobile-v1'];
 else if(recipe==='pack-office-v1'||recipe==='asset-gallery'){roots=['public/office-assets/v1','docs/design/ASSET_GALLERY.html'];const catalog=json(root,'public/office-assets/v1/catalog.json');if(!Array.isArray(catalog.assets)||catalog.assets.length>4096)fail();for(const item of catalog.assets){if(typeof item.source!=='string'||!item.source.startsWith('assets/design-source/'))fail();roots.push(assetRelativePath(item.source));}}
 else if(recipe==='office-v1'||recipe==='verify-office-v1'){
  const manifest=json(root,'assets/design-source/manifest.json'),selection=json(root,'assets/design-source/selection.json');if(!Array.isArray(manifest.artifacts)||manifest.artifacts.length>4096||!Array.isArray(selection.selectedKeys)||selection.selectedKeys.length>4096)fail();
  roots=['assets/design-source/manifest.json','assets/design-source/reviews.json','assets/design-source/selection.json','assets/design-source/batch-plan.json','assets/design-source/furniture-plan.json','public/office-assets/v1','assets/design-exports','docs/design/ASSET_GALLERY.html','docs/design/asset-verification.json'];
  for(const item of manifest.artifacts){if(typeof item.source!=='string'||!item.source.startsWith('assets/design-source/'))fail();roots.push(assetRelativePath(item.source));if(typeof item.prompt==='string'&&item.prompt.startsWith('assets/design-source/'))roots.push(assetRelativePath(item.prompt));for(const ref of item.references||[]){if(typeof ref.file!=='string'||!['assets/','docs/design/'].some(p=>ref.file.startsWith(p)))fail();roots.push(assetRelativePath(ref.file));}}
 }
 const scripts=['scripts/asset-stage.mjs','scripts/run-asset-stage.mjs','scripts/visual-build-source.mjs','scripts/artifact-provenance.mjs',...ASSET_STAGE_RECIPES[recipe].scripts.map(n=>'scripts/'+n)],files=[...new Set([...tracked(root,roots),...scripts,'package.json','yarn.lock'])].sort();
 if(!files.length||files.length>ASSET_STAGE_LIMITS.files||new Set(files.map(f=>f.toLowerCase())).size!==files.length)fail();let total=0;
 const inputs=files.map(file=>{assetRelativePath(file);const bytes=stableVisualFile(root,file,ASSET_STAGE_LIMITS.fileBytes);total+=bytes.length;if(total>ASSET_STAGE_LIMITS.totalBytes)fail();return {path:file,bytes:bytes.length,sha256:hash(bytes)};});return {inputs,totalBytes:total};
}
function outputFiles(work,roots){const files=[],seen=new Set();let total=0;
 const visit=relative=>{assetRelativePath(relative);const target=path.join(work,...relative.split('/'));let info;try{info=lstatSync(target);}catch(error){if(error.code==='ENOENT')return;throw error;}if(info.isSymbolicLink()||realpathSync(target)!==target)fail();
  if(info.isDirectory()){for(const name of readdirSync(target).sort())visit(relative+'/'+name);return;}if(!info.isFile()||seen.has(relative.toLowerCase()))fail();seen.add(relative.toLowerCase());if(files.length>=ASSET_STAGE_LIMITS.files||info.size>ASSET_STAGE_LIMITS.fileBytes||(total+=info.size)>ASSET_STAGE_LIMITS.totalBytes)fail();const bytes=stableVisualFile(work,relative,ASSET_STAGE_LIMITS.fileBytes);files.push({relative,bytes,sha256:hash(bytes)});
 };for(const relative of roots)visit(relative);return files;
}
function toolchain(root,recipe){const packages=[];
 for(const name of ASSET_STAGE_RECIPES[recipe].packages||(recipe==='office-v1'||recipe==='pack-office-v1'?['sharp','@assetpack/core']:['mobile-webp','verify-office-v1'].includes(recipe)?['sharp']:[])){const relative='node_modules/'+name+'/package.json',bytes=stableVisualFile(root,relative,1024*1024),value=JSON.parse(bytes.toString()),entry=assetRelativePath(path.relative(root,fileURLToPath(import.meta.resolve(name))).split(path.sep).join('/'));if(typeof value.version!=='string'||value.version.length>100)fail();packages.push({name,version:value.version,declaredLicense:typeof value.license==='string'?value.license:'unknown',packageSha256:hash(bytes),entry,entrySha256:hash(stableVisualFile(root,entry))});}
 if(recipe==='office-v1'||recipe==='pack-office-v1'){const require=createRequire(path.join(root,'node_modules/@assetpack/core/package.json')),resolved=require.resolve('sharp/package.json'),relative=path.relative(root,resolved).split(path.sep).join('/'),bytes=stableVisualFile(root,assetRelativePath(relative),1024*1024),value=JSON.parse(bytes.toString());if(typeof value.version!=='string'||value.version.length>100)fail();packages.push({name:'@assetpack/core dependency sharp',version:value.version,declaredLicense:typeof value.license==='string'?value.license:'unknown',packageSha256:hash(bytes)});}
 return {node:process.version,platform:process.platform,arch:process.arch,osRelease:os.release(),packages,meaning:'Installed package metadata, not licence approval or historical generation authentication.'};
}
/** Reviewed local mechanical producers only. No native model call or automatic public adoption. */
export async function runAssetStage({root,recipe,signal,execute=executeFile}){
 root=realpathSync(root);if(!Object.hasOwn(ASSET_STAGE_RECIPES,recipe)||signal?.aborted)fail();const source=visualSourceFingerprint(root);if(!source.sourceClean||source.sourceCommit==='unknown')throw Error('Commit the selected browser/tool source before staging an asset recipe.');
 const definition=ASSET_STAGE_RECIPES[recipe],plan=assetInputPlan(root,recipe),environment=toolchain(root,recipe),runId=randomUUID(),relative='output/artifact-staging/run-'+runId,run=directory(root,'output/artifact-staging');mkdirSync(path.join(run,'run-'+runId));directory(root,relative+'/inputs');const work=directory(root,relative+'/work');directory(root,relative+'/outputs');const startedAt=new Date().toISOString(),inputEntries=[];
 const reported={schema:'ybh-asset-stage-request/v1',runId,recipe,sourceCommit:source.sourceCommit,selectedSourceInputDigest:source.inputDigest,operation:'mechanical-transform-of-existing-inputs',originalGeneration:'not-verified',rights:'unknown',environment,inputs:plan.inputs};
 exclusive(root,relative+'/request.json',Buffer.from(JSON.stringify(reported,null,2)+'\n'));
 const commands=definition.commands||(recipe==='full-catalog'?[definition.scripts[0]]:definition.scripts),steps=[];let reason=null,outputs=[],removed=[],sourceCheck='not-completed';
 try{
  for(const item of plan.inputs){const bytes=stableVisualFile(root,item.path,ASSET_STAGE_LIMITS.fileBytes);if(hash(bytes)!==item.sha256)throw Error('input-changed');const archived=relative+'/inputs/'+item.path;exclusive(root,archived,bytes);inputEntries.push({path:archived,role:'input',sha256:item.sha256});exclusive(root,relative+'/work/'+item.path,bytes);}
  for(const output of definition.outputs)directory(work,/\.(?:json|html)$/.test(output)?path.posix.dirname(output):output);
  const context={schema:'ybh-asset-stage-context/v1',runId,recipe,sourceCommit:source.sourceCommit,scripts:definition.scripts.map(name=>({path:'scripts/'+name,sha256:hash(stableVisualFile(root,'scripts/'+name))}))};exclusive(root,relative+'/context.json',Buffer.from(JSON.stringify(context,null,2)+'\n'));
  for(const script of commands){if(signal?.aborted)throw Error('cancelled');await execute(process.execPath,[path.join(root,'scripts',script)],{cwd:work,env:{...process.env,NO_UPDATE_NOTIFIER:'1'},windowsHide:true,timeout:120000,maxBuffer:64*1024,signal});steps.push({script,exitCode:0});}
  const after=visualSourceFingerprint(root);if(!after.sourceClean||after.sourceCommit!==source.sourceCommit||after.inputDigest!==source.inputDigest)throw Error('source-changed');
  for(const item of plan.inputs)if(hash(stableVisualFile(root,item.path,ASSET_STAGE_LIMITS.fileBytes))!==item.sha256)throw Error('input-changed');
  sourceCheck='matched-checked-inputs-at-end';
  const previous=new Map(plan.inputs.map(item=>[item.path,item])),actual=outputFiles(work,definition.outputs);if(!actual.length)throw Error('no-output');
  for(const file of actual){const target=relative+'/outputs/'+file.relative;exclusive(root,target,file.bytes);outputs.push({path:target,role:'output',sha256:file.sha256,workspacePath:file.relative,bytes:file.bytes.length,inputRelation:previous.get(file.relative)?.sha256===file.sha256?'same-bytes-as-input-snapshot':previous.has(file.relative)?'changed-from-input-snapshot':'new-path'});}
  const present=new Set(actual.map(file=>file.relative));removed=plan.inputs.filter(item=>definition.outputs.some(out=>item.path===out||item.path.startsWith(out+'/'))&&!present.has(item.path)).map(item=>item.path);
 }catch(error){reason=signal?.aborted?'cancelled':['source-changed','input-changed','no-output'].includes(error.message)?error.message:'producer-or-output-failed';if(['source-changed','input-changed'].includes(reason))sourceCheck='changed';}
 const endedAt=new Date().toISOString(),report={schema:'ybh-asset-stage-report/v1',runId,recipe,startedAt,endedAt,status:reason?'failed':'completed',reason,steps,outputs,removedFromIsolatedWork:removed,publicAdoption:false,sourceCheck,visualAcceptance:'not-evaluated',rights:'unknown',limits:ASSET_STAGE_LIMITS,meaning:'Post-execution output snapshot; identical bytes may have been rewritten. File identity does not certify original generation, visual quality or rights. This is not an OS sandbox.'};
 exclusive(root,relative+'/report.json',Buffer.from(JSON.stringify(report,null,2)+'\n'));if(reason)return {status:'failed',runId,reportPath:relative+'/report.json',reason};
 const proof={schema,recordId:randomUUID(),recordedAt:new Date().toISOString(),kind:'execution-record',assurance:'file-integrity-only',rights:{status:'unknown'},execution:{runId,startedAt,endedAt,command:JSON.stringify(['node','scripts/run-asset-stage.mjs','--recipe',recipe,'--root','explicit-worktree-path-not-recorded']),reportedResult:'passed'},parent:null,files:[fileRecord(root,relative+'/request.json','reference'),fileRecord(root,relative+'/context.json','reference'),fileRecord(root,relative+'/report.json','execution-evidence'),...inputEntries,...outputs.map(({path,role,sha256})=>({path,role,sha256}))]};writeExclusive(path.join(root,...relative.split('/'),'stage.provenance.json'),proof,root);return {status:'recorded',runId,reportPath:relative+'/report.json',sidecarPath:relative+'/stage.provenance.json',outputs:outputs.length,publicAdoption:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const args=process.argv.slice(2),v={};if(args.length!==4)fail();for(let i=0;i<args.length;i+=2){if(!['--root','--recipe'].includes(args[i])||v[args[i]])fail();v[args[i]]=args[i+1];}if(realpathSync(v['--root'])!==realpathSync(path.dirname(path.dirname(fileURLToPath(import.meta.url)))))fail();const result=await runAssetStage({root:v['--root'],recipe:v['--recipe']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('Asset staging failed; preserve any run files. Fixed source/public assets were not adopted by this runner.');process.exitCode=1;}}
