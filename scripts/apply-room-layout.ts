import {open,readFile,writeFile,rename,unlink,lstat,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {devNull} from 'node:os';
import {parseLayoutFile,LAYOUT_FILE_LIMIT} from '../src/layout-editor/validation.ts';
import type {Asset} from '../src/office/assets.ts';
export const layoutHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const comparablePath=(value:string)=>process.platform==='win32'?path.resolve(value).toLowerCase():path.resolve(value);
// Older Git for Windows cannot open Node's extended \\.\nul spelling.
const gitNull=process.platform==='win32'?'NUL':devNull;
// Fixed read-only commands only. Adapted from PR335/a65dbc0 artifact Git reader:
// inherited GIT_* cannot redirect this checkout or enable replacement/lazy fetch.
function gitRead(root:string,args:string[],missing=false):Buffer{
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_')));
 try{return execFileSync('git',['--no-pager','--no-replace-objects','-c','protocol.allow=never','-c','core.fsmonitor=false','-c','core.hooksPath='+gitNull,'-C',root,...args],{encoding:'buffer',timeout:5000,maxBuffer:LAYOUT_FILE_LIMIT+8192,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:gitNull,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1'}});}
 catch(error){if(missing&&(error as {status?:number}).status===1)return Buffer.alloc(0);throw Error('Git checkout/source could not be confirmed; no layout was applied');}
}
export async function assertLayoutApplyWorkspace(selectedRoot:string){
 if(!path.isAbsolute(selectedRoot)||/[\p{Cc}\p{Cf}]/u.test(selectedRoot))throw Error('Use an explicit registered linked worktree');
 const root=await realpath(selectedRoot);if(comparablePath(root)!==comparablePath(selectedRoot))throw Error('Use the canonical linked worktree path');
 const dot=await lstat(path.join(root,'.git'));
 if(!dot.isFile()||dot.isSymbolicLink()||dot.size>16384)throw Error('Apply only in a linked worktree; the primary checkout is not an apply target');
 const top=gitRead(root,['rev-parse','--show-toplevel']).toString('utf8').trim();
 if(comparablePath(top)!==comparablePath(root))throw Error('Git root does not match the selected worktree');
 const listed=gitRead(root,['worktree','list','--porcelain','-z']).toString('utf8').split('\0').filter(line=>line.startsWith('worktree ')).some(line=>comparablePath(line.slice(9))===comparablePath(root));
 if(!listed)throw Error('The selected path is not a registered linked worktree');
 const branch=gitRead(root,['branch','--show-current']).toString('utf8').trim();if(!branch||branch==='main'||branch==='master')throw Error('Apply from a dedicated development branch/worktree');
 // Older installed Git can ignore GIT_NO_LAZY_FETCH; refuse before object reads.
 if(gitRead(root,['config','--get-regexp','^(extensions[.]partialclone|remote[.].*[.]promisor)$'],true).length)throw Error('Partial/promisor clones are not supported for layout apply');
 const source='src/office/room-designs.json';let component=root;
 for(const name of source.split('/')){component=path.join(component,name);if((await lstat(component)).isSymbolicLink())throw Error('Layout source must not traverse links');}
 if(comparablePath(await realpath(component))!==comparablePath(component))throw Error('Layout source alias is not supported');
 const before=await readLayoutInput(component),size=Number(gitRead(root,['cat-file','-s','HEAD:'+source]).toString('utf8').trim());
 if(!Number.isSafeInteger(size)||size<0||size>LAYOUT_FILE_LIMIT)throw Error('Committed layout source is outside the supported size');
 const committed=gitRead(root,['cat-file','blob','HEAD:'+source]).toString('utf8');
 // Preserve non-EOL edits without running clean/textconv filters from Git config.
 if(before.replace(/\r\n/g,'\n')!==committed.replace(/\r\n/g,'\n'))throw Error('Commit or preserve existing room-designs.json changes before applying');
 return {root,branch,sourceHash:layoutHash(JSON.parse(before))};
}
export async function readLayoutInput(file:string){const handle=await open(file,'r');try{const stat=await handle.stat();if(!stat.isFile()||stat.size>LAYOUT_FILE_LIMIT)throw Error('Input must be a regular JSON file within 256 KiB');const buffer=Buffer.alloc(LAYOUT_FILE_LIMIT+1),{bytesRead}=await handle.read(buffer,0,buffer.length,0);if(bytesRead>LAYOUT_FILE_LIMIT)throw Error('Input too large');return buffer.subarray(0,bytesRead).toString('utf8');}finally{await handle.close();}}
export async function applyLayoutFile(input:string,target:string,assets:Asset[],expected:string){
 const parsed=parseLayoutFile(input,assets),lockPath=target+'.edit.lock',token=randomUUID();
 let lock;try{lock=await open(lockPath,'wx');}catch{throw Error('Another layout apply owns the source lock; preserve it and inspect the active/stopped writer before retrying');}
 const temp=target+'.'+token+'.tmp';
 try{
  await lock.writeFile(token);
  const info=await lstat(target);if(!info.isFile()||info.isSymbolicLink())throw Error('Target must be a regular file');
  const before=await readFile(target,'utf8');if(layoutHash(JSON.parse(before))!==expected)throw Error('Base SHA changed; review the current source before applying');
  const output=JSON.stringify(parsed.designs,null,2)+'\n';if(output===before)return {changed:false,report:parsed.report};
  await writeFile(temp,output,{flag:'wx'});if(await readFile(target,'utf8')!==before)throw Error('Source changed during write');await rename(temp,target);
  return {changed:true,report:parsed.report};
 }finally{
  await lock.close();await unlink(temp).catch(()=>{});
  // Participating writers never replace an existing wx lock. A matching token
  // is checked before cleanup; read->unlink is not an atomic CAS against a
  // non-cooperating process that replaces the path after this read.
  if(await readFile(lockPath,'utf8').catch(()=>null)===token)await unlink(lockPath).catch(()=>{});
 }
}
async function main(){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),args=process.argv.slice(2),get=(name:string)=>{const index=args.indexOf(name);return index<0?undefined:args[index+1];};
 const input=get('--input');if(!input)throw Error('Use --input FILE with --check or --apply; --apply also requires --base-sha SHA');
 if(args.includes('--apply')){if(args.includes('--check'))throw Error('Choose --check or --apply');await assertLayoutApplyWorkspace(root);}
 const assets=(await Promise.all(['full-v3','room-studies-v2'].map(async name=>JSON.parse(await readFile(path.join(root,'public/office-assets',name,'catalog.json'),'utf8')).assets as Asset[]))).flat();
 const text=await readLayoutInput(path.resolve(input)),parsed=parseLayoutFile(text,assets),target=path.join(root,'src/office/room-designs.json'),sha=layoutHash(JSON.parse(await readFile(target,'utf8')));
 if(args.includes('--apply')){
  if(args.includes('--check'))throw Error('Choose --check or --apply');
  const expected=get('--base-sha');if(!expected)throw Error('Explicit --base-sha is required');
  const result=await applyLayoutFile(text,target,assets,expected);console.log(JSON.stringify({valid:true,changed:result.changed,baseSha:sha,paths:result.report.paths.length,contacts:result.report.contacts}));return;
 }
 console.log(JSON.stringify({valid:true,changed:false,baseSha:sha,paths:parsed.report.paths.length,contacts:parsed.report.contacts,samples:parsed.report.samples}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error instanceof Error?error.message:'Layout validation failed');process.exitCode=1;});
