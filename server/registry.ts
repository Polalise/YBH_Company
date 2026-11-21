import { open, realpath, lstat, readlink } from 'node:fs/promises';
import {isUtf8} from 'node:buffer';
import path from 'node:path';
import type { OfficeConfig, Project } from '../shared/contracts.ts';
const norm=(p:string)=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
export const inside=(root:string,target:string)=>{const rel=path.relative(norm(root),norm(target));return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));};
// Observation cwd is untrusted metadata, never an instruction to probe network/device paths.
const localSyntax=(value:unknown,absolute=true):value is string=>typeof value==='string'&&value.length>0&&value.length<=4096&&(!absolute||path.isAbsolute(value))&&(process.platform!=='win32'||(!value.startsWith('/')&&(!absolute||/^[A-Za-z]:[\\/]/.test(value))))&&!/^[\\/]{2}|^\\|[\p{Cc}\p{Cf}]/u.test(value)&&(!value.includes(':')||/^[A-Za-z]:[\\/]/.test(value)&&!value.slice(2).includes(':'))&&!value.split(/[\\/]/).some(part=>/[. ]$/.test(part)&&part!=='.'&&part!=='..'||/^(?:con|prn|aux|nul|clock\$|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part))&&!/^\/(?:dev|proc|sys)(?:\/|$)/.test(value);
async function localDirectory(value:string,allowAliases=true,seen=new Set<string>()):Promise<string|undefined>{
 if(!localSyntax(value))return;const resolved=path.resolve(value),root=path.parse(resolved).root,parts=resolved.slice(root.length).split(path.sep).filter(Boolean);if(parts.length>64)return;let current=root;
 for(const [index,part]of parts.entries()){current=path.join(current,part);const info=await lstat(current).catch(()=>undefined);if(!info)return;if(info.isSymbolicLink()){if(!allowAliases||seen.size>=8||seen.has(norm(current)))return;seen.add(norm(current));const target=await readlink(current).catch(()=>undefined);if(!localSyntax(target,false))return;return localDirectory(path.resolve(path.dirname(current),target,...parts.slice(index+1)),allowAliases,seen);}if(!info.isDirectory())return;}
 const physical=await realpath(resolved).catch(()=>undefined);return physical&&localSyntax(physical)&&norm(physical)===norm(resolved)?physical:undefined;
}
async function metadata(file:string):Promise<string|undefined>{
 const before=await lstat(file,{bigint:true});if(!before.isFile()||before.isSymbolicLink()||before.size>4096n)throw Error('Invalid Git metadata');const handle=await open(file,'r');
 try{const selected=await handle.stat({bigint:true});const same=(a:typeof before,b:typeof before)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeNs===b.mtimeNs&&a.ctimeNs===b.ctimeNs;if(!same(before,selected))throw Error('Changed Git metadata');const bytes=Buffer.alloc(4097),read=await handle.read(bytes,0,bytes.length,0);const content=bytes.subarray(0,read.bytesRead);if(read.bytesRead>4096||BigInt(read.bytesRead)!==selected.size||!isUtf8(content)||!same(selected,await handle.stat({bigint:true})))throw Error('Changed Git metadata');return content.toString('utf8');}finally{await handle.close();}
}
// Shared only by read-only Git identity checks; these do not grant execution authority.
export const localGitPathSyntax=localSyntax;
export const readLocalGitMetadata=metadata;
export const verifiedLocalGitDirectory=(value:string)=>localDirectory(value,false);
export async function commonGitDir(cwd:string):Promise<string|undefined>{
 let dir=await localDirectory(cwd);if(!dir)return;
 for(let n=0;n<32;n++){
  const dot=path.join(dir,'.git'),info=await lstat(dot).catch(()=>undefined);
  if(info){try{
   if(info.isSymbolicLink())return;let git:string|undefined;
   if(info.isDirectory())git=await localDirectory(dot,false);else{const text=await metadata(dot);if(!text?.startsWith('gitdir: '))return;const target=text.slice(8).trim();if(!localSyntax(target,false))return;git=await localDirectory(path.resolve(dir,target),false);}
   if(!git)return;let common:string|undefined;try{common=await metadata(path.join(git,'commondir'));}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')return;}
   if(common!==undefined&&!localSyntax(common.trim(),false))return;const resolved=await localDirectory(path.resolve(git,common?.trim()??'.'),false);return resolved?norm(resolved):undefined;
  }catch{return;}}
  const parent=path.dirname(dir);if(parent===dir)return;dir=parent;
 }
}
export class Registry {
  projects:Project[]=[];private cache=new Map<string,string|undefined>();
  constructor(public config:OfficeConfig){}
  async refresh(){this.cache.clear();this.projects=await Promise.all(this.config.projects.filter(p=>p.enabled).map(async p=>({...p,root:await localDirectory(p.root)??path.resolve(p.root),exists:!!await localDirectory(p.root),commonGitDir:await commonGitDir(p.root),sessionCount:0})));}
  async resolve(cwd:string){if(this.cache.has(cwd))return this.projects.find(p=>p.id===this.cache.get(cwd));
    const canonical=await localDirectory(cwd);let found:Project|undefined;
    if(canonical){const common=await commonGitDir(canonical);
      // Keep Git identity grouping; only plain-folder containment prefers the most specific registered root.
      found=common?this.projects.find(p=>common===p.commonGitDir):this.projects.filter(p=>!p.commonGitDir&&inside(p.root,canonical)).sort((a,b)=>norm(b.root).length-norm(a.root).length)[0];}
    this.cache.set(cwd,found?.id);return found;
  }
}
