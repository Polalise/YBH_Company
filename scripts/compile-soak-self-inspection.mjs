import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {writeFile,mkdir} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {isUtf8} from 'node:buffer';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {nativeLocalDirectory,readNativeLocalFile} from '../server/native-local-file.ts';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const SELF_INSPECTION_COMPILER='C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const realExec=promisify(execFile);
export function selfInspectionArguments(args){
 if(!Array.isArray(args)||args.length>1||args.some(arg=>arg!=='--self-query'))throw Error('Only compile or explicit --self-query is available');
 return {selfQuery:args.length===1};
}
function checkedQuery(stdout,stderr){
 if(!Buffer.isBuffer(stdout)||!Buffer.isBuffer(stderr)||stdout.length>4096||stderr.length||!isUtf8(stdout))throw Error('Self query response refused');
 const v=JSON.parse(stdout.toString('utf8'));
 const keys=['schema','mode','target','job','queryAttempted','querySucceeded','membership','jobMutation','osAdmission','longAcceptance'];
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k))||v.schema!==1||v.mode!=='self-query'||v.target!=='current-process-pseudo-handle'||v.job!=='null-any-job'||v.queryAttempted!==true||typeof v.querySucceeded!=='boolean'||!['present','absent','unknown'].includes(v.membership)||v.querySucceeded!==(v.membership!=='unknown')||v.jobMutation!==false||v.osAdmission!==false||v.longAcceptance!==false)throw Error('Self query response refused');
 return v;
}
// Trusted test adapters only. CLI uses the private real runtime; no adapter,
// arbitrary program/path/PID/Job name can be supplied through CLI arguments.
export function createSelfInspectionReview(runtime){
 return async function compile({selfQuery=false}={}){
  if(typeof selfQuery!=='boolean'||runtime.platform!=='win32'||runtime.arch!=='x64')throw Error('Explicit Windows x64 inspection toolchain required');
  const id=runtime.uuid(),root=path.join(repo,'output','soak-self-inspection-407',id);
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))throw Error('Owned stage identity refused');
  await runtime.directory(path.dirname(root));await runtime.mkdir(root);
  const receipt={schema:1,runId:id,scope:selfQuery?'self-membership-read-only':'compile-only',compiled:false,selfQueryRequested:selfQuery,queryAttempted:false,jobMutation:false,osAdmission:false,longAcceptance:false,installationOrRightsProof:false,compilerPath:SELF_INSPECTION_COMPILER,node:runtime.node,osRelease:runtime.osRelease,arch:runtime.arch,synthetic:runtime.synthetic===true,calls:[]};
  const sourcePath=path.join(repo,'scripts','soak-self-inspection.cs'),copy=path.join(root,'inspection.cs'),output=path.join(root,'inspection.exe'),framework=path.dirname(SELF_INSPECTION_COMPILER);
  const env={SystemRoot:'C:/Windows',WINDIR:'C:/Windows',HOME:root,USERPROFILE:root,TEMP:root,TMP:root};
  async function call(phase,program,args,timeout,maxBuffer){
   receipt.calls.push({phase,program,args:[...args],timeout,maxBuffer});
   const result=await runtime.exec(program,args,{env,cwd:root,timeout,maxBuffer,encoding:'buffer',windowsHide:true});
   if(!Buffer.isBuffer(result.stdout)||!Buffer.isBuffer(result.stderr)||result.stdout.length>maxBuffer||result.stderr.length>maxBuffer||result.stdout.length+result.stderr.length>maxBuffer)throw Error('Tool output refused');
   return result;
  }
  try{
   const source=await runtime.read(sourcePath,65536),compiler=await runtime.read(SELF_INSPECTION_COMPILER,33554432),reference=path.join(framework,'mscorlib.dll');
   receipt.sourceSha256=hash(source);receipt.compilerSha256=hash(compiler);receipt.reference={path:reference,sha256:hash(await runtime.read(reference,16777216))};
   await runtime.write(copy,source);
   const help=await call('compiler-version',SELF_INSPECTION_COMPILER,['/help'],10000,131072);
   receipt.compilerVersion=/Compiler version ([0-9]+(?:\.[0-9]+){3})/i.exec(help.stdout.toString('utf8'))?.[1];if(!receipt.compilerVersion)throw Error('Compiler identity unavailable');
   await call('compile',SELF_INSPECTION_COMPILER,['/nologo','/utf8output','/noconfig','/nostdlib+','/target:exe','/platform:x64','/optimize+','/warnaserror+','/reference:'+reference,'/out:'+output,copy],30000,131072);
   if(hash(await runtime.read(copy,65536))!==receipt.sourceSha256||hash(await runtime.read(SELF_INSPECTION_COMPILER,33554432))!==receipt.compilerSha256||hash(await runtime.read(reference,16777216))!==receipt.reference.sha256)throw Error('Compile input changed');
   receipt.outputSha256=hash(await runtime.read(output,1048576));receipt.compiled=true;
   if(selfQuery){
    if(hash(await runtime.read(output,1048576))!==receipt.outputSha256)throw Error('Inspection output changed');
    receipt.queryAttempted=true;
    const result=await call('self-query',output,['--self-query'],5000,4096);
    if(hash(await runtime.read(output,1048576))!==receipt.outputSha256)throw Error('Inspection output changed');
    receipt.query=checkedQuery(result.stdout,result.stderr);
   }
   await runtime.write(path.join(root,'receipt.json'),Buffer.from(JSON.stringify(receipt,null,2)+'\n'));return {root,receipt};
  }catch{
   receipt.failure='self-inspection-review-failed';await runtime.write(path.join(root,'receipt.json'),Buffer.from(JSON.stringify(receipt,null,2)+'\n'));throw Error('Self inspection failed; inspect the owned receipt');
  }
 };
}
const realRuntime={platform:process.platform,arch:process.arch,node:process.versions.node,osRelease:os.release(),synthetic:false,uuid:randomUUID,directory:async root=>{await nativeLocalDirectory(root,true);await mkdir(root,{recursive:true});await nativeLocalDirectory(root);},mkdir:root=>mkdir(root,{recursive:false}),read:readNativeLocalFile,write:(file,bytes)=>writeFile(file,bytes,{flag:'wx'}),exec:realExec};
export const compileSoakSelfInspection=createSelfInspectionReview(realRuntime);
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const options=selfInspectionArguments(process.argv.slice(2));const {receipt}=await compileSoakSelfInspection(options);console.log(JSON.stringify(receipt));}catch{console.error('Self inspection refused; no Job mutation or long acceptance');process.exitCode=2;}
}
