import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type { OfficeConfig, Project } from '../shared/contracts.ts';
const norm=(p:string)=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
export const inside=(root:string,target:string)=>{const rel=path.relative(norm(root),norm(target));return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));};
export async function commonGitDir(cwd:string):Promise<string|undefined>{
  let dir=await realpath(cwd).catch(()=>undefined); if(!dir)return;
  for(let n=0;n<32;n++){
    const dot=path.join(dir,'.git');const info=await stat(dot).catch(()=>null);
    if(info){try{const git=info.isDirectory()?dot:path.resolve(dir,(await readFile(dot,'utf8')).replace(/^gitdir:\s*/,'').trim());const common=await readFile(path.join(git,'commondir'),'utf8').catch(()=>'.');return norm(await realpath(path.resolve(git,common.trim())));}catch{return;}}
    const parent=path.dirname(dir);if(parent===dir)return;dir=parent;
  }
}
export class Registry {
  projects:Project[]=[];private cache=new Map<string,string|undefined>();
  constructor(public config:OfficeConfig){}
  async refresh(){this.cache.clear();this.projects=await Promise.all(this.config.projects.filter(p=>p.enabled).map(async p=>({...p,root:await realpath(p.root).catch(()=>path.resolve(p.root)),exists:!!await stat(p.root).catch(()=>null),commonGitDir:await commonGitDir(p.root),sessionCount:0})));}
  async resolve(cwd:string){if(this.cache.has(cwd))return this.projects.find(p=>p.id===this.cache.get(cwd));
    const canonical=await realpath(cwd).catch(()=>undefined);let found:Project|undefined;
    if(canonical){const common=await commonGitDir(canonical);
      // Keep Git identity grouping; only plain-folder containment prefers the most specific registered root.
      found=common?this.projects.find(p=>common===p.commonGitDir):this.projects.filter(p=>!p.commonGitDir&&inside(p.root,canonical)).sort((a,b)=>norm(b.root).length-norm(a.root).length)[0];}
    this.cache.set(cwd,found?.id);return found;
  }
}
