import {open,readFile,writeFile,rename,unlink,lstat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {parseLayoutFile,LAYOUT_FILE_LIMIT} from '../src/layout-editor/validation.ts';
import type {Asset} from '../src/office/assets.ts';
export const layoutHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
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
 const assets=(await Promise.all(['full-v3','room-studies-v2'].map(async name=>JSON.parse(await readFile(path.join(root,'public/office-assets',name,'catalog.json'),'utf8')).assets as Asset[]))).flat();
 const text=await readLayoutInput(path.resolve(input)),parsed=parseLayoutFile(text,assets),target=path.join(root,'src/office/room-designs.json'),sha=layoutHash(JSON.parse(await readFile(target,'utf8')));
 if(args.includes('--apply')){
  if(args.includes('--check'))throw Error('Choose --check or --apply');
  const branch=execFileSync('git',['branch','--show-current'],{cwd:root,encoding:'utf8',timeout:5000}).trim();if(branch==='main'||branch==='master'||!branch)throw Error('Apply from a dedicated development branch/worktree');
  const dirty=execFileSync('git',['status','--porcelain','--','src/office/room-designs.json'],{cwd:root,encoding:'utf8',timeout:5000}).trim();if(dirty)throw Error('Commit or preserve existing room-designs.json changes before applying');
  const expected=get('--base-sha');if(!expected)throw Error('Explicit --base-sha is required');
  const result=await applyLayoutFile(text,target,assets,expected);console.log(JSON.stringify({valid:true,changed:result.changed,baseSha:sha,paths:result.report.paths.length,contacts:result.report.contacts}));return;
 }
 console.log(JSON.stringify({valid:true,changed:false,baseSha:sha,paths:parsed.report.paths.length,contacts:parsed.report.contacts,samples:parsed.report.samples}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error instanceof Error?error.message:'Layout validation failed');process.exitCode=1;});
