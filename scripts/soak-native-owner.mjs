import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,readFile,writeFile,copyFile,lstat,realpath,statfs} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {freemem} from 'node:os';
import {performance} from 'node:perf_hooks';
import {SOAK_GUARDS} from './observation-soak.mjs';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),exec=promisify(execFile);
const defaultRootDrive='F';
const ownedParent=drive=>path.resolve(`${drive}:/YBH-Owned-Soak-503`);
const sha=b=>createHash('sha256').update(b).digest('hex');
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const refuse=()=>{throw Error('Owned native soak admission refused');};
async function regular(file,max){const info=await lstat(file);if(!info.isFile()||info.isSymbolicLink()||info.size>max)refuse();return readFile(file);}
async function directory(file){const resolved=path.resolve(file);let current=path.parse(resolved).root;for(const part of resolved.slice(current.length).split(path.sep).filter(Boolean)){current=path.join(current,part);const info=await lstat(current);if(!info.isDirectory()||info.isSymbolicLink())refuse();}}
async function outsideGit(file){try{await exec('git',['-C',file,'rev-parse','--is-inside-work-tree'],{windowsHide:true,timeout:10000,maxBuffer:4096});}catch(error){if(error.code===128)return;throw error;}refuse();}
export function selectNativeRootDrive(rootDrive,{systemDirectory,checkout}={}){
  const requested=rootDrive===undefined?defaultRootDrive:rootDrive;
  if(typeof requested!=='string'||requested.length!==1||!/[a-z]/i.test(requested))refuse();
  const drive=requested.toUpperCase();
  const protectedDrives=['C:',path.win32.parse(systemDirectory??'').root];
  // The existing F default can coexist with the primary checkout on F.
  if(rootDrive!==undefined&&checkout)protectedDrives.push(path.win32.parse(checkout).root);
  if(protectedDrives.some(root=>root?.slice(0,2).toUpperCase()===drive+':'))refuse();
  return drive;
}
function windowsSystemDirectory(){
  // Node gets loaded module paths from Windows. The two core DLLs must agree on a local System32.
  const directories=new Map();
  for(const file of process.report.getReport().sharedObjects??[]){
    const modulePath=path.win32.normalize(file);
    if(!/^[a-z]:\\.+\\system32\\(?:kernel32|ntdll)\.dll$/i.test(modulePath))continue;
    const name=path.win32.basename(modulePath).toLowerCase(),directory=path.win32.dirname(modulePath).toUpperCase();
    if(directories.has(name)&&directories.get(name)!==directory)refuse();
    directories.set(name,directory);
  }
  const system=directories.get('kernel32.dll');
  if(!system||system!==directories.get('ntdll.dll'))refuse();
  return system;
}
async function resolveNativeRootDrive(rootDrive){
  const systemDirectory=process.platform==='win32'?windowsSystemDirectory():undefined;
  const drive=selectNativeRootDrive(rootDrive,{systemDirectory});
  if(systemDirectory){
    await lstat(path.win32.join(drive+':\\','Windows','System32')).then(refuse,error=>{
      if(error?.code!=='ENOENT')refuse();
    });
  }
  if(rootDrive===undefined)return drive;
  const {stdout}=await exec('git',['-C',repo,'worktree','list','--porcelain','-z'],{windowsHide:true,timeout:10000,maxBuffer:1048576});
  const primary=stdout.split('\0',1)[0];
  if(!primary.startsWith('worktree ')||!path.win32.isAbsolute(primary.slice(9)))refuse();
  selectNativeRootDrive(drive,{systemDirectory,checkout:primary.slice(9)});
  const volume=path.win32.resolve(drive+':/');
  if((await realpath(volume)).toUpperCase()!==volume)refuse();
  return selectNativeRootDrive(drive,{systemDirectory,checkout:await realpath(primary.slice(9))});
}
export async function readNativeStartSample(rootDrive,{free,availableRam=freemem}){
  const cFreeBytes=await free('C:/'),rootFreeBytes=await free(`${rootDrive}:/`);
  const availableRamBytes=availableRam();
  if(!(cFreeBytes>=SOAK_GUARDS.startCFreeBytes&&rootFreeBytes>=SOAK_GUARDS.startFFreeBytes&&availableRamBytes>=SOAK_GUARDS.startRamBytes))refuse();
  const disk=rootDrive===defaultRootDrive?{fFreeBytes:rootFreeBytes}:{rootDrive,rootFreeBytes};
  return {at:new Date().toISOString(),cFreeBytes,...disk,availableRamBytes};
}
async function preflight(rootDrive){
  if(process.platform!=='win32'||process.arch!=='x64')refuse();
  const free=async root=>{const s=await statfs(root);return s.bavail*s.bsize;};
  return readNativeStartSample(rootDrive,{free});
}
export function validateNativeRequest({sessions=10,durationMs=3000}={}){
  if(![10,30].includes(sessions)||!Number.isSafeInteger(durationMs)||!(durationMs>=250&&durationMs<=60000||durationMs>=8*3600000&&durationMs<=24*3600000))refuse();return {sessions,durationMs,longRequested:durationMs>=8*3600000};
}
export async function bundleNativeSoakLeaf(outfile){
  const build=await import('esbuild');
  try{return await build.build({absWorkingDir:repo,entryPoints:[path.join(repo,'scripts','soak-native-fixture.ts')],outfile,bundle:true,platform:'node',format:'esm',target:'node24',metafile:true,define:{__YBH_SOAK_LEAF_BUNDLE__:'true'},banner:{js:"import {createRequire} from 'node:module';import {fileURLToPath as bundleFile} from 'node:url';import {dirname as bundleDir} from 'node:path';const require=createRequire(import.meta.url),__filename=bundleFile(import.meta.url),__dirname=bundleDir(__filename);"},logLevel:'silent'});}finally{build.stop();}
}

/** Setup is separate from runtime. esbuild/csc finish before the controller starts. */
export async function prepareNativeSoak(options={}){
  const request=validateNativeRequest(options),drive=await resolveNativeRootDrive(options.rootDrive),parent=ownedParent(drive);
  const start=await preflight(drive),id=randomUUID(),nonce=randomBytes(32).toString('hex');
  await mkdir(parent,{recursive:true});await directory(parent);await outsideGit(parent);const root=path.join(parent,id);await mkdir(root);await directory(root);
  await writeFile(path.join(root,'.owner'),JSON.stringify({schema:1,id,scope:'owned-soak-503',nonce})+'\n',{flag:'wx'});
  const pins=[],pin=async(file,max)=>{const bytes=await regular(file,max);pins.push({file:path.relative(repo,file).replaceAll('\\','/'),sha256:sha(bytes)});return bytes;};
  for(const name of ['package.json','yarn.lock','scripts/soak-native-owner.mjs','scripts/soak-owned-native.cs','scripts/soak-native-fixture.ts'])await pin(path.join(repo,name),16*1048576);
  const compiled=await bundleNativeSoakLeaf(path.join(root,'leaf.mjs'));
  for(const name of Object.keys(compiled.metafile.inputs).sort())if(!pins.some(p=>p.file===name.replaceAll('\\','/')))await pin(path.resolve(repo,name),16*1048576);
  const {compileOwnedSoakReview}=await import('./compile-soak-owned-model.mjs');const compile=await compileOwnedSoakReview({models:true});
  const controller=path.join(root,'controller.exe'),node=path.join(root,'node.exe'),worker=path.join(root,'leaf.mjs');
  const nodeBytes=await regular(process.execPath,256*1048576);await copyFile(process.execPath,node,1);if(sha(await regular(node,256*1048576))!==sha(nodeBytes))refuse();
  await copyFile(path.join(compile.root,'review.exe'),controller,1);
  const frozen={controllerSha256:sha(await regular(controller,1048576)),nodeSha256:sha(nodeBytes),workerSha256:sha(await regular(worker,16*1048576))};
  await writeFile(path.join(root,'leaf.config'),JSON.stringify({nonce,sessions:request.sessions})+'\n',{flag:'wx'});
  frozen.leafConfigSha256=sha(await regular(path.join(root,'leaf.config'),256));
  await writeFile(path.join(root,'native.config'),['owned-soak-v1',nonce,node,frozen.nodeSha256,worker,frozen.workerSha256,String(request.durationMs),frozen.controllerSha256,frozen.leafConfigSha256].join('\n')+'\n',{flag:'wx'});
  const manifest={schema:1,id,scope:'owned-soak-503',nonce,...request,start,...frozen,pins,compileRoot:path.relative(repo,compile.root),runtimeStarted:false,actualJobAcceptance:false,longAcceptance:false,installationOrRightsProof:false};
  await writeFile(path.join(root,'prepared.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});return {root,manifest};
}
async function verifyStageOnDrive(id,drive){
  const parent=ownedParent(drive);
  if(!UUID.test(id))refuse();const root=path.join(parent,id);await directory(root);await outsideGit(root);
  const manifest=JSON.parse((await regular(path.join(root,'prepared.json'),1048576)).toString()),owner=JSON.parse((await regular(path.join(root,'.owner'),512)).toString());
  const request=validateNativeRequest(manifest);if(manifest.longRequested!==request.longRequested||manifest.schema!==1||manifest.scope!=='owned-soak-503'||manifest.id!==id||owner.id!==id||owner.nonce!==manifest.nonce||!/^[a-f0-9]{64}$/.test(manifest.nonce))refuse();
  for(const [name,key,max] of [['controller.exe','controllerSha256',1048576],['node.exe','nodeSha256',256*1048576],['leaf.mjs','workerSha256',16*1048576]])if(sha(await regular(path.join(root,name),max))!==manifest[key])refuse();
  const expected=['owned-soak-v1',manifest.nonce,path.join(root,'node.exe'),manifest.nodeSha256,path.join(root,'leaf.mjs'),manifest.workerSha256,String(manifest.durationMs),manifest.controllerSha256,manifest.leafConfigSha256].join('\n')+'\n';
  const leafConfig=await regular(path.join(root,'leaf.config'),256);
  if((await regular(path.join(root,'native.config'),4096)).toString()!==expected||leafConfig.toString()!==JSON.stringify({nonce:manifest.nonce,sessions:manifest.sessions})+'\n'||sha(leafConfig)!==manifest.leafConfigSha256)refuse();
  if(!Array.isArray(manifest.pins)||manifest.pins.length>256)refuse();for(const pin of manifest.pins){const file=path.resolve(repo,pin.file);if(!file.startsWith(repo+path.sep)||sha(await regular(file,16*1048576))!==pin.sha256)refuse();}
  return {root,manifest};
}
export async function verifyNativeStage(id,{rootDrive}={}){
  if(!UUID.test(id))refuse();
  return verifyStageOnDrive(id,await resolveNativeRootDrive(rootDrive));
}
/** Fresh owned native child only. No external PID, named Job, parent mutation or breakaway. */
export async function executeNativeSoak(id,{signal,safetyRunId,onEvent,admissionOnly=false,rootDrive}={}){
  // This new setup Node helper is outside the private self+leaf budget. It cannot
  // attest to being the pre-existing App/PTY operator in the original caller model.
  if(!admissionOnly)throw Error('caller-provenance-unverified');
  if(!UUID.test(id))refuse();
  const drive=await resolveNativeRootDrive(rootDrive);
  const {root,manifest}=await verifyStageOnDrive(id,drive);
  if(manifest.longRequested&&!admissionOnly){
    if(!safetyRunId||safetyRunId===id)refuse();const safety=await verifyStageOnDrive(safetyRunId,drive);
    const proof=JSON.parse((await regular(path.join(safety.root,'owner-result.json'),1048576)).toString());
    if(safety.manifest.longRequested||proof.completed!==true||proof.terminalEvidenceVerified!==true||proof.exitCode!==0||proof.exitSignal!==null||proof.native?.hardPolicyVerified!==true||proof.native?.childExitConfirmed!==true||proof.native?.terminalClosePrepared!==true||safety.manifest.controllerSha256!==manifest.controllerSha256||safety.manifest.workerSha256!==manifest.workerSha256||safety.manifest.nodeSha256!==manifest.nodeSha256)refuse();
    // A normal short run alone cannot prove controller-loss/native-block cleanup.
    // Until those actual OS proofs exist for these frozen bytes, long admission is closed.
    // Models and an author-written matrix declaration cannot grant this capability.
    refuse();
  }
  const sample=await preflight(drive);if(signal?.aborted)refuse();
  // Exclusive file blocks accidental replay even after a crash. Preserve all failed stages.
  await writeFile(path.join(root,'execution-started.json'),JSON.stringify({at:new Date().toISOString(),sample})+'\n',{flag:'wx'});
  let child,heartbeat,seq=0,bytes=0,overflow=false,output='',pending='',spawnError=false,exitCode=null,exitSignal=null;
  const start=performance.now(),stop=()=>{if(child?.stdin.writable)child.stdin.end('STOP '+manifest.nonce+'\n');};
  try{
    const args=[admissionOnly?'--admission':'--run',root];
    if(rootDrive!==undefined)args.push(drive);
    child=spawn(path.join(root,'controller.exe'),args,{cwd:root,windowsHide:true,stdio:['pipe','pipe','pipe'],env:{SystemRoot:'C:/Windows',WINDIR:'C:/Windows',HOME:root,USERPROFILE:root,TEMP:root,TMP:root}});
    child.stdin.on('error',()=>{});const beat=()=>{if(child.stdin.writable)child.stdin.write('HB '+manifest.nonce+' '+seq+++'\n');};beat();heartbeat=setInterval(beat,1000);heartbeat.unref();
    signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
    child.stdout.on('data',chunk=>{bytes+=chunk.length;if(bytes>1048576){overflow=true;stop();return;}const text=chunk.toString('utf8');output+=text;pending+=text;let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{onEvent?.(JSON.parse(line));}catch{/* diagnostics never grant admission */}}});
    child.stderr.on('data',chunk=>{bytes+=chunk.length;if(bytes>1048576){overflow=true;stop();}});
    await new Promise(resolve=>{child.once('error',()=>{spawnError=true;resolve();});child.once('close',(code,signal)=>{exitCode=code;exitSignal=signal;resolve();});});
  }finally{clearInterval(heartbeat);signal?.removeEventListener('abort',stop);}
  let native=null,leaf=null,admission=null;try{native=JSON.parse((await regular(path.join(root,'native-result.json'),1048576)).toString());}catch{}try{leaf=JSON.parse((await regular(path.join(root,'leaf-result.json'),4096)).toString());}catch{}if(admissionOnly)try{admission=JSON.parse((await regular(path.join(root,'admission-result.json'),4096)).toString());}catch{}
  // A watchdog failure may race a normal result flush. Only verified absence of
  // its separate failure marker is eligible; malformed/unreadable also fails.
  const watchdogFailure=await lstat(path.join(root,'native-watchdog-result.json')).then(()=>true,error=>error?.code!=='ENOENT');
  const elapsedMs=Math.round(performance.now()-start);
  const verdict=assessNativeSoakCompletion({id,output,exitCode,exitSignal,admissionOnly,watchdogFailure,spawnError,overflow,aborted:signal?.aborted,native,leaf,manifest,elapsedMs});
  const report={schema:1,id,...verdict,elapsedMs,exitCode,exitSignal,spawnError,overflow,watchdogFailure,native,leaf,admissionOnly,admission,scope:admissionOnly?'read-only-native-admission':'synthetic-native-owned',modelCalls:0};
  await writeFile(path.join(root,'controller-output.jsonl'),output,{flag:'wx'});await writeFile(path.join(root,'owner-result.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});return {root,report};
}

function hasTerminalEvidence(output,id){
  // The controller's final stdout frame must be canonical, complete and unique.
  // The existing terminal-close frame is emitted before the final census/close.
  const expected=JSON.stringify({type:'terminal-final',schema:1,runId:id,finalCensusConfirmed:true,jobHandleClosed:true});
  const lines=output.split(/\r?\n/);
  if(lines.pop()!==''||lines.pop()!==expected)return false;
  try{return lines.every(line=>JSON.parse(line)?.type!=='terminal-final');}catch{return false;}
}

export function assessNativeSoakCompletion({id,output,exitCode,exitSignal,admissionOnly,watchdogFailure,spawnError,overflow,aborted,native,leaf,manifest,elapsedMs}){
  const terminalEvidenceVerified=!admissionOnly&&!spawnError&&!overflow&&exitCode===0&&exitSignal===null&&hasTerminalEvidence(output,id);
  const completed=terminalEvidenceVerified&&!watchdogFailure&&!aborted
    &&native?.hardPolicyVerified===true&&native?.childExitConfirmed===true&&native?.drained===true&&native?.closed===true
    &&native?.workerExitCode===0&&native?.terminalClosePrepared===true&&native?.reason==='duration-complete'&&native?.durationReached===true
    &&leaf?.closed===true&&leaf?.cycles>0&&leaf?.events===leaf.cycles*manifest.sessions&&leaf?.frames===leaf.cycles;
  const longAcceptance=completed&&manifest.longRequested&&native?.readyElapsedMs>=manifest.durationMs&&elapsedMs>=manifest.durationMs;
  return {terminalEvidenceVerified,completed,longAcceptance};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const prefix='--root-drive=',args=process.argv.slice(2);
    const driveArgs=args.filter(arg=>arg.startsWith(prefix));
    if(driveArgs.length>1)refuse();
    const rootDrive=driveArgs[0]?.slice(prefix.length);
    if(rootDrive!==undefined)args.splice(args.indexOf(driveArgs[0]),1);
    if(args.length===1&&args[0]==='--plan'){
      const parent=ownedParent(await resolveNativeRootDrive(rootDrive));
      console.log(JSON.stringify({scope:'owned-soak-503',setup:'--prepare --sessions=10|30 --milliseconds=250..60000|28800000..86400000',admission:'--admission=<UUID>',execute:'disabled: caller-provenance-unverified',longEntry:false,longBlocker:'actual-controller-loss-and-native-block-matrix-unverified',parent,guards:SOAK_GUARDS,actualJobAcceptance:false,longAcceptance:false}));
    }
    else if(args[0]==='--prepare'&&args.length===3&&/^--sessions=(10|30)$/.test(args[1])&&/^--milliseconds=\d+$/.test(args[2])){const result=await prepareNativeSoak({sessions:Number(args[1].split('=')[1]),durationMs:Number(args[2].split('=')[1]),rootDrive});console.log(JSON.stringify({root:result.root,id:result.manifest.id,prepared:true,runtimeStarted:false}));}
    else if(args.length>=1&&args.length<=2&&/^--execute=[a-f0-9-]+$/.test(args[0])&&(args.length===1||/^--safety-run=[a-f0-9-]+$/.test(args[1]))){const {report}=await executeNativeSoak(args[0].slice(10),{safetyRunId:args[1]?.slice(13),rootDrive});console.log(JSON.stringify(report));if(!report.completed)process.exitCode=2;}
    else if(args.length===1&&/^--admission=[a-f0-9-]+$/.test(args[0])){const {report}=await executeNativeSoak(args[0].slice(12),{admissionOnly:true,rootDrive});console.log(JSON.stringify(report));if(!report.admission)process.exitCode=2;}
    else refuse();
  }catch{console.error('Owned native soak refused; preserved stage may contain bounded diagnostics');process.exitCode=2;}
}
