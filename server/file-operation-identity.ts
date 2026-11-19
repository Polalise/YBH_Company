import {codexFileOperands,type FileOperands} from './codex-file-operands.ts';
import path from 'node:path';import {realpath,lstat,open} from 'node:fs/promises';import {createHash} from 'node:crypto';import {performance} from 'node:perf_hooks';
import type {Observation,Session,OfficeConfig} from '../shared/contracts.ts';
import {publicFileOperationIdentity,type FileOperationIdentity} from '../shared/file-operation-identity.mjs';
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max=4096):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const norm=(p:string)=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const clock=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
type FileIds=FileOperationIdentity['files'][number];
/** Explicit Claude record operands; never display names, shell text or current checkout inference. */
export function recordFileOperands(record:unknown,events:Observation[],session:Session,config:OfficeConfig,now:number):FileOperands|undefined{
 if(!object(record)||session.provider!=='claude'||record.type!=='assistant'||!text(record.sessionId,200)||'claude:'+record.sessionId!==session.id||!text(record.cwd)||!path.isAbsolute(record.cwd)||!Array.isArray(events)||events.length>200||!Array.isArray(record.message?.content)||record.message.content.length>100||!Number.isFinite(now))return;
 const projects=config.projects.filter(p=>p.enabled&&p.id===session.projectId);if(projects.length!==1)return;
 // Current metadata is an admission boundary only. The operand cwd must exist in this exact record.
 if(![session.checkout,projects[0].root].some(root=>typeof root==='string'&&norm(root)===norm(record.cwd)))return;
 const rawTime=typeof record.timestamp==='string'?Date.parse(record.timestamp):NaN;
 if(!Number.isFinite(rawTime)||now<rawTime||now-rawTime>30000)return;
 const uses=record.message.content.filter((b:unknown)=>object(b)&&b.type==='tool_use'),result:{event:Observation;operand:string}[]=[];
 for(const event of events){
  if(!object(event))continue;
  if(event.kind!=='tool.started'||event.activity!=='editing'||!['Edit','Write','MultiEdit'].includes(event.tool||'')||!text(event.toolId,200)||event.sessionId!==session.id||event.projectId!==session.projectId||event.evidence?.source!=='claude'||event.evidence.historical!==false||!clock(event.occurredAt)||!clock(event.observedAt)||Date.parse(event.occurredAt)!==rawTime||Date.parse(event.observedAt)<rawTime||now<Date.parse(event.observedAt)||now-Date.parse(event.observedAt)>5000)continue;
  const rows=uses.filter((b:any)=>b.id===event.toolId);if(rows.length!==1||rows[0].name!==event.tool||!object(rows[0].input)||!text(rows[0].input.file_path))continue;
  result.push({event,operand:rows[0].input.file_path});
 }
 return result.length?{cwd:record.cwd,root:projects[0].root,rows:result.slice(0,3),limited:result.length>3}:undefined;
}

async function boundedCommonGitDir(root:string,check:()=>void):Promise<string|undefined>{
 const io=async<T>(fn:()=>Promise<T>)=>{check();const value=await fn();check();return value;};
 const small=async(file:string)=>{const before=await io(()=>lstat(file));if(!before.isFile()||before.isSymbolicLink()||before.size>4096)throw Error('Git metadata bound');check();const handle=await open(file,'r');try{check();const stat=await io(()=>handle.stat());if(!stat.isFile()||stat.size>4096)throw Error('Git metadata bound');const bytes=Buffer.alloc(4097),read=await io(()=>handle.read(bytes,0,4097,0));if(read.bytesRead!==stat.size||read.bytesRead>4096)throw Error('Git metadata changed');return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,read.bytesRead));}finally{await handle.close();}};
 const dot=path.join(root,'.git'),stat=await io(()=>lstat(dot));if(stat.isSymbolicLink())return;
 let gitDir:string;if(stat.isDirectory())gitDir=dot;else if(stat.isFile()){const text=await small(dot);if(!text.startsWith('gitdir:'))return;const target=text.slice(7).trim();if(!target||/[\p{Cc}\p{Cf}]/u.test(target))return;gitDir=path.resolve(root,target);}else return;
 let common='.';try{common=(await small(path.join(gitDir,'commondir'))).trim();}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
 if(!common||/[\p{Cc}\p{Cf}]/u.test(common))return;
 return norm(await io(()=>realpath(path.resolve(gitDir,common))));
}


async function checkoutFromAbsoluteOperand(admission:string,operand:string,check:()=>void):Promise<string|undefined>{
 const step=async<T>(fn:()=>Promise<T>)=>{check();const value=await fn();check();return value;};
 if(!path.isAbsolute(operand))return;
 const root=await step(()=>realpath(admission)),absolute=path.resolve(operand),relative=path.relative(root,absolute),parts=relative.split(path.sep);
 if(!relative||path.isAbsolute(relative)||parts.length>32||parts.some(p=>!p||p==='..'||p.startsWith('.')||['config','node_modules','vendor'].includes(p.toLowerCase())))return;
 // Reject alias components before probing Git metadata through the explicit operand.
 let cursor=root;for(const part of parts){cursor=path.join(cursor,part);if((await step(()=>lstat(cursor))).isSymbolicLink())return;}
 cursor=path.dirname(absolute);
 for(let depth=0;depth<32;depth++){
  try{await step(()=>lstat(path.join(cursor,'.git')));return cursor;}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  const parent=path.dirname(cursor);if(parent===cursor)return;cursor=parent;
 }
}

async function resolveFileIds(cwd:string,registered:string,operand:string,check:()=>void):Promise<FileIds|undefined>{
 if(operand.replaceAll('\\','/').split('/').some(p=>p==='.'||p==='..'))return;

 const step=async<T>(fn:()=>Promise<T>)=>{check();const value=await fn();check();return value;};
 const checkout=await step(()=>realpath(cwd)),root=await step(()=>realpath(registered));
 // Restrict the first unit to explicit Git-root cwd; subdirectory cwd remains unknown.
 if(!(await step(()=>lstat(path.join(checkout,'.git')))))return;
 const common=await step(()=>boundedCommonGitDir(checkout,check)),registeredCommon=await step(()=>boundedCommonGitDir(root,check));if(!common||common!==registeredCommon)return;
 const absolute=path.resolve(cwd,operand),relative=path.relative(checkout,absolute);
 if(!relative||path.isAbsolute(relative)||relative.split(path.sep).length>32||relative.split(path.sep).some(p=>!p||p==='..'||p.startsWith('.')||['config','node_modules','vendor'].includes(p.toLowerCase())))return;
 let cursor=checkout;for(const part of relative.split(path.sep)){cursor=path.join(cursor,part);const stat=await step(()=>lstat(cursor));if(stat.isSymbolicLink())return;}
 const canonical=await step(()=>realpath(absolute));if(norm(canonical)!==norm(absolute))return;
 const stat=await step(()=>lstat(canonical));if(!stat.isFile()||stat.nlink>1)return;
 if(await step(()=>realpath(absolute))!==canonical||await step(()=>boundedCommonGitDir(checkout,check))!==common||await step(()=>boundedCommonGitDir(root,check))!==registeredCommon)return;
 const repositoryPath=path.relative(checkout,canonical).split(path.sep).join('/');
 return {fileId:hash(canonical),repositoryFileId:hash(JSON.stringify([common,repositoryPath])),checkoutId:hash(checkout)};
}
export class FileOperationIdentityReader {
 private busy=false;
 constructor(private options:{now?:()=>number;resolve?:typeof resolveFileIds}={}){}
 async read(record:unknown,events:Observation[],session:Session,config:OfficeConfig):Promise<Observation[]>{
  if(this.busy)return events;
  const now=this.options.now||Date.now,operands=recordFileOperands(record,events,session,config,now())||codexFileOperands(record,events,session,config,now());if(!operands)return events;
  this.busy=true;const deadline=performance.now()+500,check=()=>{if(performance.now()>deadline)throw Error('Resolution bound');};
  let timer:ReturnType<typeof setTimeout>|undefined;
  const job=(async()=>{
   const files=new Map<string,FileIds[]>(),failed=new Set<string>(),expected=new Map<string,number>();
   for(const row of operands.rows)expected.set(row.event.key,(expected.get(row.event.key)||0)+1);
   for(const row of operands.rows){try{
    check();let cwd=operands.cwd;
    if(operands.absoluteOnly){const checkout=await checkoutFromAbsoluteOperand(row.admission||operands.cwd,row.operand,check);if(!checkout){failed.add(row.event.key);continue;}cwd=checkout;}
    const ids=await (this.options.resolve||resolveFileIds)(cwd,operands.root,row.operand,check);check();if(!ids){failed.add(row.event.key);continue;}
    const rows=files.get(row.event.key)||[];rows.push(ids);files.set(row.event.key,rows);
   }catch{failed.add(row.event.key);}}
   const receipts=new Map<string,FileOperationIdentity>();
   for(const row of operands.rows){const resolved=files.get(row.event.key);if(!resolved||receipts.has(row.event.key))continue;
    try{const value=publicFileOperationIdentity({schema:'ybh-file-operation-identity/v1',basis:'explicit-record-path-at-ingest',eventKey:row.event.key,sessionId:row.event.sessionId,projectId:row.event.projectId,resolvedAt:new Date(now()).toISOString(),limited:operands.limited||failed.has(row.event.key)||resolved.length!==expected.get(row.event.key),files:resolved},row.event);
    if(value)receipts.set(row.event.key,value);}catch{/* Optional identity must never drop the original event. */}
   }
   return events.map(event=>receipts.has(event.key)?{...event,fileOperationIdentity:receipts.get(event.key)}:event);
  })().finally(()=>{this.busy=false;if(timer)clearTimeout(timer);});
  // A timed-out FS call is not cancellable. Keep the one-worker gate until it settles; no queue.
  return Promise.race([job,new Promise<Observation[]>(resolve=>{timer=setTimeout(()=>resolve(events),500);})]);
 }
}
