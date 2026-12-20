import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID,createHash} from 'node:crypto';
import {realpathSync,lstatSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertNativeLocalSyntax} from '../server/native-local-file.ts';
import {cliResult} from './run-contact-capture.mjs';
import {captureMobileRuntimeProfile,MOBILE_CAPTURE_PROFILES,mobileCaptureRoot} from './mobile-runtime-capture.mjs';
const exec=promisify(execFile);
/** Existing CLI only. The returned session owns its commands and one cleanup attempt. */
export function mobileRuntimeCliSession({root,cli,signal,execute=exec}){
 assertNativeLocalSyntax(cli);
 const file=realpathSync(cli),info=lstatSync(file);
 if(!info.isFile()||path.basename(file)!=='playwright-cli.js')throw Error('Explicit existing Playwright CLI required');
 const packageFile=path.join(path.dirname(file),'package.json');
 if(lstatSync(packageFile).size>65536||info.size>2*1024*1024)throw Error('CLI package metadata refused');
 const packageBytes=readFileSync(packageFile),metadata=JSON.parse(packageBytes.toString('utf8'));
 if(metadata.name!=='@playwright/cli'||typeof metadata.version!=='string'||!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(metadata.version))throw Error('CLI package identity refused');
 const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
 const cliEvidence={name:metadata.name,version:metadata.version,entrySha256:hash(readFileSync(file)),packageSha256:hash(packageBytes)};
 const ownedSession='mobile-capture-'+randomUUID();let attempted=false,closeAttempted=false,closeFailed=false;
 const command=async(args,cleanup=false)=>{
  try{
   const reply=await execute(process.execPath,[file,'-s='+ownedSession,...args],{cwd:root,env:{...process.env,NO_UPDATE_NOTIFIER:'1'},windowsHide:true,timeout:cleanup?10000:120000,maxBuffer:512*1024,signal:cleanup?undefined:signal});
   if(/^### Error\b/m.test(reply.stdout||'')||/^### Error\b/m.test(reply.stderr||''))throw Error('CLI failed');
   return reply;
  }catch{throw Error('Owned CLI command failed');}
 };
 const close=async()=>{
  if(attempted&&!closeAttempted){
   closeAttempted=true;
   try{
    await command(['close'],true);
    // `list` ignores -s in this CLI. Read only this generated name's registry entry,
    // then connect without sending a command; never enumerate other sessions.
    const probe=`import {createRequire} from 'node:module';import path from 'node:path';import fs from 'node:fs';import net from 'node:net';const require=createRequire(${JSON.stringify(file)}),core=path.dirname(require.resolve('playwright-core/package.json')),{Registry,createClientInfo}=require(path.join(core,'lib/tools/cli-client/registry.js')),client=createClientInfo(),name=${JSON.stringify(ownedSession)},selected=path.join(client.daemonProfilesDir,name+'.session');let absent=false;try{const stat=fs.lstatSync(selected);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>65536)throw Error('Refused');}catch(error){if(error.code==='ENOENT')absent=true;else throw Error('Refused');}let closed=absent;if(!absent){const entry=await Registry._loadSessionEntry(client.daemonProfilesDir,name+'.session');if(!entry||entry.config.name!==name||entry.config.workspaceDir!==client.workspaceDir||typeof entry.config.socketPath!=='string')throw Error('Refused');closed=await new Promise(resolve=>{const socket=net.createConnection(entry.config.socketPath);let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1500,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',error=>finish(['ENOENT','ECONNREFUSED'].includes(error.code)));});}console.log(JSON.stringify({closed}));`;
    const result=await execute(process.execPath,['--input-type=module','-e',probe],{cwd:root,env:{...process.env},windowsHide:true,timeout:5000,maxBuffer:4096});
    if(JSON.parse(result.stdout)?.closed!==true)throw Error('Unconfirmed');
   }catch{closeFailed=true;throw Error('Owned CLI close failed');}
  }
 };
 const invoke=async code=>{
  if(code.length>20000)throw Error('CLI capture source exceeded');
  attempted=true;await command(['open','about:blank']);
  return cliResult((await command(['run-code',code])).stdout);
 };
 return {ownedSession,cliEvidence,invoke,close,cleanupFailed:()=>closeFailed};
}
/** Only this registered linked checkout's build; no external base/token/build override. */
export async function runMobileRuntimeCaptureCli({root,cli,profile='rotation',signal,execute=exec}){
 if(typeof profile!=='string'||!Object.hasOwn(MOBILE_CAPTURE_PROFILES,profile))throw Error('Named mobile profile required');
 root=mobileCaptureRoot(root);
 const session=['declared-surface','employee-profile','staff','memory','owned-budget','github'].includes(profile)?await (await import('./run-asset-lab-capture.mjs')).createAssetLabCliSession({root,cli,signal,execute}):mobileRuntimeCliSession({root,cli,signal,execute});
 try{
  const result=await captureMobileRuntimeProfile({profile,root,signal,cliEvidence:session.cliEvidence,ownedSession:session.ownedSession,closeCli:session.close,invoke:session.invoke});
  if(profile==='declared-surface'&&result.status==='recorded'){const {stableVisualFile}=await import('./visual-build-source.mjs'),{readDeclaredSurfaceResult}=await import('./declared-surface-capture.mjs');const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024));await readDeclaredSurfaceResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}
  if(profile==='employee-profile'&&result.status==='recorded'){const {stableVisualFile}=await import('./visual-build-source.mjs'),{readEmployeeProfileResult}=await import('./employee-profile-capture.mjs');const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024));await readEmployeeProfileResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}
  if(profile==='staff'&&result.status==='recorded'){const {stableVisualFile}=await import('./visual-build-source.mjs'),{readStaffCaptureResult}=await import('./staff-capture.mjs');const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024));await readStaffCaptureResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}
  if(profile==='memory'&&result.status==='recorded'){const{stableVisualFile}=await import('./visual-build-source.mjs'),{readMemoryCaptureResult}=await import('./memory-capture.mjs');const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024));await readMemoryCaptureResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}
  if(profile==='owned-budget'&&result.status==='recorded'){const{stableVisualFile}=await import('./visual-build-source.mjs'),{readOwnedBudgetCaptureResult}=await import('./owned-budget-capture.mjs');const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024));await readOwnedBudgetCaptureResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}
  if(profile==='github'&&result.status==='recorded'){const{stableVisualFile}=await import('./visual-build-source.mjs'),{readGitHubCaptureResult}=await import('./github-capture.mjs');const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024));await readGitHubCaptureResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}
  return {...result,...(session.cleanupFailed()?{cleanup:'unconfirmed',ownedSession:session.ownedSession}:{})};
 }finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 // Finish module evaluation before loading the optional CLI adapter that imports this module.
 void (async()=>{try{
  const args=process.argv.slice(2),values={};if(args.length!==4&&args.length!==6)throw Error('Use --root and --cli');
  for(let i=0;i<args.length;i+=2){if(!['--root','--cli','--case'].includes(args[i])||Object.hasOwn(values,args[i])||!args[i+1])throw Error('Explicit root/CLI only');values[args[i]]=args[i+1];}
  if(!values['--root']||!values['--cli'])throw Error('Explicit root/CLI only');
  const result=await runMobileRuntimeCaptureCli({root:values['--root'],cli:values['--cli'],profile:values['--case']??'rotation'});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;
 }catch{console.error('{"error":"mobile-runtime-capture-failed","hint":"Use explicit --root <linked-worktree> --cli <existing-playwright-cli.js>; preserve any staging files."}');process.exitCode=1;}
})();
}
