import {lstat,realpath,open} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import path from 'node:path';
import type {Observation,Session,OfficeConfig} from '../shared/contracts.ts';
import {validObservedFileWork,type ObservedFileWork} from '../shared/file-work.ts';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const physicalFileIdentity=(s:{dev:bigint;ino:bigint;birthtimeNs:bigint})=>hash(`file:${s.dev}:${s.ino}:${s.birthtimeNs}`);
type RepositoryProof=Omit<Extract<ObservedFileWork,{schema:'ybh-file-work/v2'}>,'eventBinding'>;
export function fileWorkBinding(event:Observation,proof?:RepositoryProof){
 const fields:unknown[]=[event.key,event.sessionId,event.projectId,event.evidence.source,event.kind,event.toolId,event.turnId??null,event.occurredAt,event.observedAt];
 if(proof)fields.push(proof.schema,proof.checkoutIdentity,proof.physicalIdentities,proof.repositoryFileIdentities,proof.basis,proof.limited);
 return hash(JSON.stringify(fields));
}
export function verifyObservedFileBinding(value:unknown){
 if(!object(value)||!validObservedFileWork(value.fileWork)||!object(value.evidence)||typeof value.key!=='string'||typeof value.sessionId!=='string'||typeof value.projectId!=='string'||typeof value.toolId!=='string'||typeof value.occurredAt!=='string'||typeof value.observedAt!=='string')return false;
 const proof=value.fileWork;
 return proof.eventBinding===fileWorkBinding(value as unknown as Observation,proof.schema==='ybh-file-work/v2'?proof:undefined);
}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function argumentsObject(value:unknown):Record<string,unknown>|undefined {if(typeof value==='string')try{value=JSON.parse(value);}catch{return;}return object(value)?value:undefined;}
function targets(record:unknown,event:Observation):{paths:string[];cwd?:string}|undefined{
 if(!object(record))return;let input:Record<string,unknown>|undefined,name='';
 if(event.evidence.source==='claude'&&object(record.message)&&Array.isArray(record.message.content)){
  if(typeof record.sessionId!=='string'||'claude:'+record.sessionId!==event.sessionId)return;
  const uses=record.message.content.filter(b=>object(b)&&b.type==='tool_use'&&b.id===event.toolId);if(uses.length!==1||typeof uses[0].name!=='string')return;name=uses[0].name;input=argumentsObject(uses[0].input);
 }else if(object(record.payload)){
  const p=record.payload;if(object(p.item)&&p.item.type==='FileChange'&&object(p.item.changes)){if(p.item.id!==event.toolId||Object.values(p.item.changes).some(v=>!object(v)||v.move_path!==undefined||v.movePath!==undefined))return;return {paths:Object.keys(p.item.changes)};}
  if(object(p.item)&&p.item.type==='McpToolCall'){if(p.item.id!==event.toolId)return;name=typeof p.item.tool==='string'?p.item.tool:'';input=argumentsObject(p.item.arguments);}
  else if(['function_call','custom_tool_call'].includes(p.type as string)){if((p.call_id??p.id)!==event.toolId)return;name=typeof p.name==='string'?p.name:'';input=argumentsObject(p.arguments??p.input);if(name.includes('apply_patch')&&typeof p.input==='string')input={patch:p.input};}
 }
 if(!input)return;const cwd=typeof input.cwd==='string'?input.cwd:typeof input.workdir==='string'?input.workdir:typeof record.cwd==='string'?record.cwd:undefined;
 if(/apply_patch/i.test(name)){const patch=input.patch??input.input;if(typeof patch!=='string'||patch.length>131072||/^\*\*\* Move to:/m.test(patch))return;return {paths:[...patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map(m=>m[1]),cwd};}
 if(/^(?:Write|Edit|MultiEdit)$|write_file|edit_file|replace_file/i.test(name)){const file=input.file_path??input.path??input.filepath??input.filename;return typeof file==='string'?{paths:[file],cwd}:undefined;}
}
/** Opt-in receipt-time physical metadata only; historical paths and display labels are never resolved. */
function admissible(record:unknown,session:Session,event:Observation,enabled:boolean){
 if(!enabled||event.kind!=='tool.started'||event.activity!=='editing'||event.evidence.historical!==false||!['codex','claude'].includes(session.provider||'')||!event.toolId||typeof session.checkout!=='string')return;
 const sourceTime=object(record)&&typeof record.timestamp==='string'?Date.parse(record.timestamp):NaN,receipt=Date.parse(event.observedAt);if(!Number.isFinite(sourceTime)||!Number.isFinite(receipt)||receipt-sourceTime>120000||sourceTime-receipt>5000)return;
 if(event.sessionId!==session.id||event.projectId!==session.projectId||event.evidence.source!==(session.provider==='codex'?'rollout':'claude')||new Date(sourceTime).toISOString()!==event.occurredAt)return;
 if(!path.isAbsolute(session.checkout)||session.checkout.startsWith('\\\\')||path.resolve(session.checkout).split(path.sep).some(p=>p.toLowerCase()==='.git'))return;
 if(object(record)&&record.cwd!==undefined&&(typeof record.cwd!=='string'||!path.isAbsolute(record.cwd)||path.resolve(record.cwd)!==path.resolve(session.checkout)))return;
 const extracted=targets(record,event);if(extracted?.cwd&&(!path.isAbsolute(extracted.cwd)||path.resolve(extracted.cwd)!==path.resolve(session.checkout)))return;return extracted?.paths.length&&extracted.paths.length<=20?extracted:undefined;
}
export async function observedFileWork(record:unknown,session:Session,event:Observation,enabled:boolean,check:()=>void=()=>{},common?:string):Promise<ObservedFileWork|undefined>{
 const extracted=admissible(record,session,event,enabled);if(!extracted)return;
 const step=async<T>(fn:()=>Promise<T>)=>{check();const value=await fn();check();return value;};
 try{
  if(!path.isAbsolute(session.checkout)||session.checkout.startsWith('\\\\')||path.resolve(session.checkout).split(path.sep).some(p=>p.toLowerCase()==='.git'))return;const root=await step(()=>realpath(session.checkout));if(root!==path.resolve(session.checkout))return;
  const rootStat=await step(()=>lstat(root,{bigint:true}));if(!rootStat.isDirectory()||rootStat.isSymbolicLink())return;
  let basis:ObservedFileWork['basis']='absolute-target';const identities:string[]=[],repositoryFileIdentities:string[]=[];
  for(const raw of extracted.paths){
   if(typeof raw!=='string'||!raw||raw.length>4096||/[\p{Cc}\p{Cf}]/u.test(raw))return;
   if(raw.startsWith('\\\\'))return;
   let absolute:string;if(path.isAbsolute(raw))absolute=path.resolve(raw);else{if(!extracted.cwd||!path.isAbsolute(extracted.cwd)||extracted.cwd.startsWith('\\\\')||path.resolve(extracted.cwd)!==root)return;basis='explicit-cwd';absolute=path.resolve(root,raw);}
   const relative=path.relative(root,absolute),components=relative.split(path.sep);if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||components.length>32||components.some(p=>p.toLowerCase()==='.git'||/[ .]$|[:"*?<>|]/.test(p)||/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(p)))return;
   let current=root;
   for(const component of components){
    current=path.join(current,component);
    const entry=await step(()=>lstat(current));
    if(entry.isSymbolicLink())return;
    // A nearer .git file or directory owns this target, even if it shares the common directory.
    if(common&&entry.isDirectory()){
     try{await step(()=>lstat(path.join(current,'.git')));return;}
     catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    }
   }
   if(await step(()=>realpath(absolute))!==absolute)return;const stat=await step(()=>lstat(absolute,{bigint:true}));if(!stat.isFile()||stat.ino===0n||stat.birthtimeNs<=0n||await step(()=>realpath(absolute))!==absolute)return;
   const physical=physicalFileIdentity(stat);
   if(common){
    const repositoryId=hash(JSON.stringify([common,components.join('/')]));
    const previous=repositoryFileIdentities.indexOf(repositoryId);
    if(previous>=0){if(identities[previous]!==physical)return;continue;}
    repositoryFileIdentities.push(repositoryId);
   }
   identities.push(physical);
  }
  const checkoutIdentity=hash(`checkout:${root}:${rootStat.dev}:${rootStat.ino}`);
  if(common){
   const proof:RepositoryProof={schema:'ybh-file-work/v2',scope:'local-observed-target',checkoutIdentity,physicalIdentities:identities,repositoryFileIdentities,checkedAt:event.observedAt,basis,limited:false};
   return {...proof,eventBinding:fileWorkBinding(event,proof)};
  }
  return {schema:'ybh-file-work/v1',scope:'local-observed-target',checkoutIdentity,physicalIdentities:[...new Set(identities)],eventBinding:fileWorkBinding(event),checkedAt:event.observedAt,basis,limited:false};
 }catch{return;}
}

// Adapted from PR #335 a65dbc0 server/file-operation-identity.ts: bounded Git metadata and a no-queue, one-worker deadline.
async function boundedCommon(root:string,check:()=>void,expected?:string):Promise<string|undefined>{
 const step=async<T>(fn:()=>Promise<T>)=>{check();const value=await fn();check();return value;};
 const small=async(file:string)=>{const before=await step(()=>lstat(file));if(!before.isFile()||before.isSymbolicLink()||before.size>4096)throw Error('metadata bound');check();const handle=await open(file,'r');try{check();const opened=await step(()=>handle.stat());if(opened.dev!==before.dev||opened.ino!==before.ino||opened.size!==before.size)throw Error('metadata changed');const bytes=Buffer.alloc(4097),read=await step(()=>handle.read(bytes,0,4097,0));if(read.bytesRead!==before.size||read.bytesRead>4096)throw Error('metadata changed');return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,read.bytesRead));}finally{await handle.close();}};
 const dot=path.join(root,'.git'),stat=await step(()=>lstat(dot));if(stat.isSymbolicLink())return;let gitDir:string;
 if(stat.isDirectory())gitDir=dot;else if(stat.isFile()){const raw=await small(dot);if(!raw.startsWith('gitdir:'))return;const relative=raw.slice(7).trim();if(!relative||/[\p{Cc}\p{Cf}]/u.test(relative))return;gitDir=path.resolve(root,relative);}else return;
 if(gitDir.startsWith('\\\\')||expected&&gitDir!==expected&&!gitDir.startsWith(expected+path.sep))return;
 let common='.';try{common=(await small(path.join(gitDir,'commondir'))).trim();}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
 if(!common||/[\p{Cc}\p{Cf}]/u.test(common))return;const target=path.resolve(gitDir,common);if(target.startsWith('\\\\')||expected&&target!==expected)return;return step(()=>realpath(target));
}
export class FileWorkReader {
 private busy=false;
 constructor(private options:{enabled?:boolean;timeoutMs?:number;inspect?:typeof observedFileWork;admit?:(session:Session,config:OfficeConfig,check:()=>void)=>Promise<boolean>}={}){}
 async read(record:unknown,events:Observation[],session:Session,config:OfficeConfig):Promise<Observation[]>{
  if(!(this.options.enabled??process.env.OFFICE_FILE_WORK==='1')||this.busy||events.length>200)return events;
  const candidates=events.filter(e=>admissible(record,session,e,true));if(!candidates.length||candidates.length>20)return events;
  this.busy=true;const deadline=performance.now()+(this.options.timeoutMs??500);let expired=false,timer:ReturnType<typeof setTimeout>|undefined;
  const check=()=>{if(expired||performance.now()>deadline)throw Error('file observation deadline');};
  const job=(async()=>{try{
   let repository:{root:string;common:string}|undefined;
   if(this.options.admit){if(!await this.options.admit(session,config,check))return events;}
   else{
    const projects=config.projects.filter(p=>p.enabled&&p.id===session.projectId);
    if(projects.length!==1||!path.isAbsolute(projects[0].root)||projects[0].root.startsWith('\\\\'))return events;
    const project=projects[0],common=await boundedCommon(project.root,check);
    if(!common||await boundedCommon(session.checkout,check,common)!==common)return events;
    if(project.repositoryFileIdentity===true)repository={root:project.root,common};
   }
   check();const proof=new Map<string,ObservedFileWork>();
   for(const event of candidates){
    const value=await (this.options.inspect||observedFileWork)(record,session,event,true,check,repository?.common);
    check();if(value)proof.set(event.key,value);
   }
   if(repository&&proof.size){
    const {root,common}=repository;
    if(await boundedCommon(root,check,common)!==common||await boundedCommon(session.checkout,check,common)!==common)return events;
    check();
   }
   return proof.size?events.map(e=>proof.has(e.key)?{...e,fileWork:proof.get(e.key)}:e):events;
  }catch{return events;}})().finally(()=>{this.busy=false;if(timer)clearTimeout(timer);});
  return Promise.race([job,new Promise<Observation[]>(resolve=>{timer=setTimeout(()=>{expired=true;resolve(events);},this.options.timeoutMs??500);})]);
 }
}
