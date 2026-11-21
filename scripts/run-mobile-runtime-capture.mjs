import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID,createHash} from 'node:crypto';
import {realpathSync,lstatSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertNativeLocalSyntax} from '../server/native-local-file.ts';
import {cliResult} from './run-contact-capture.mjs';
import {captureMobileRuntimeRotation,mobileCaptureRoot} from './mobile-runtime-capture.mjs';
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
  if(attempted&&!closeAttempted){closeAttempted=true;try{await command(['close'],true);}catch{closeFailed=true;throw Error('Owned CLI close failed');}}
 };
 const invoke=async code=>{
  if(code.length>20000)throw Error('CLI capture source exceeded');
  attempted=true;await command(['open','about:blank']);
  return cliResult((await command(['run-code',code])).stdout);
 };
 return {ownedSession,cliEvidence,invoke,close,cleanupFailed:()=>closeFailed};
}
/** Only this registered linked checkout's build; no external base/token/build override. */
export async function runMobileRuntimeCaptureCli({root,cli,signal,execute=exec}){
 root=mobileCaptureRoot(root);
 const session=mobileRuntimeCliSession({root,cli,signal,execute});
 try{
  const result=await captureMobileRuntimeRotation({root,signal,cliEvidence:session.cliEvidence,ownedSession:session.ownedSession,closeCli:session.close,invoke:session.invoke});
  return {...result,...(session.cleanupFailed()?{cleanup:'unconfirmed',ownedSession:session.ownedSession}:{})};
 }finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const args=process.argv.slice(2),values={};if(args.length!==4)throw Error('Use --root and --cli');
  for(let i=0;i<args.length;i+=2){if(!['--root','--cli'].includes(args[i])||Object.hasOwn(values,args[i])||!args[i+1])throw Error('Explicit root/CLI only');values[args[i]]=args[i+1];}
  if(!values['--root']||!values['--cli'])throw Error('Explicit root/CLI only');
  const result=await runMobileRuntimeCaptureCli({root:values['--root'],cli:values['--cli']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;
 }catch{console.error('{"error":"mobile-runtime-capture-failed","hint":"Use explicit --root <linked-worktree> --cli <existing-playwright-cli.js>; preserve any staging files."}');process.exitCode=1;}
}
