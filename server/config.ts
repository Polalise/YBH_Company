import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { dirname,join,resolve,isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import type { OfficeConfig } from '../shared/contracts.ts';
import { DEFAULT_BACKUP_SETTINGS,type BackupSettings } from './db-backup.ts';

export function localConfigFile(config:OfficeConfig){
  const workspace=resolve(config.workspaceRoot),key=createHash('sha256').update(process.platform==='win32'?workspace.toLowerCase():workspace).digest('hex').slice(0,16);
  return join(process.env.CODEX_HOME||join(homedir(),'.codex'),'devspace-office',key,'projects.local.json');
}
type LocalConfig={workProjects:Record<string,string[]>};
// Node clamps an overflowing interval to 1ms. Bound file windows and selected
// sessions as well, before discovery or migration can allocate/work on them.
const observerBounds={pollMs:[250,2147483647],discoveryMs:[0,2147483647],maxSessionsPerProject:[1,100],maxSubagentSessionsPerProject:[0,100],maxInitialBytes:[1,16*1024*1024]} as const;
function validateObserver(observer:OfficeConfig['observer']){
  if(!observer||typeof observer!=='object'||Array.isArray(observer))throw new Error('Invalid observer settings');
  if(observer.mode!=='rollout')throw new Error('Invalid observer.mode: expected rollout');
  for(const [field,[min,max]]of Object.entries(observerBounds)){
    const value=observer[field as keyof typeof observerBounds];
    if(value===undefined&&field==='maxSubagentSessionsPerProject')continue; // 선택 설정: 생략하면 기본값을 쓴다.
    if(!Number.isSafeInteger(value)||(value as number)<min||(value as number)>max)throw new Error(`Invalid observer.${field}: expected an integer from ${min} to ${max}`);
  }
  validateBackup(observer.backup);
}
const backupBounds={intervalMs:[60000,2147483647],keep:[1,1000]} as const;
function validateBackup(backup:OfficeConfig['observer']['backup']){
  if(backup===undefined)return;
  if(!backup||typeof backup!=='object'||Array.isArray(backup))throw new Error('Invalid observer.backup settings');
  if(backup.enabled!==undefined&&typeof backup.enabled!=='boolean')throw new Error('Invalid observer.backup.enabled: expected true or false');
  for(const [field,[min,max]]of Object.entries(backupBounds)){
    const value=backup[field as keyof typeof backupBounds];
    if(value!==undefined&&(!Number.isSafeInteger(value)||value<min||value>max))throw new Error(`Invalid observer.backup.${field}: expected an integer from ${min} to ${max}`);
  }
}
export const backupSettings=(config:OfficeConfig):BackupSettings=>({...DEFAULT_BACKUP_SETTINGS,...config.observer.backup});
async function readLocal(file:string):Promise<LocalConfig|undefined>{
  try{return JSON.parse(await readFile(file,'utf8'));}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return;throw new Error('Invalid local Work mappings');}
}
function validateLocal(local:LocalConfig,config:OfficeConfig){
  if(!local||typeof local!=='object'||!local.workProjects||Array.isArray(local.workProjects)||typeof local.workProjects!=='object')throw new Error('Invalid local Work mappings');
  for(const [id,ids] of Object.entries(local.workProjects))if(!/^[a-z0-9_-]+$/.test(id)||!Array.isArray(ids)||ids.length>20||ids.some(id=>typeof id!=='string'||!/^g-p-[a-zA-Z0-9_-]{1,160}$/.test(id)))throw new Error('Invalid local Work mappings');
}
// An existing local file is authoritative and is never overwritten by automatic migration.
export async function migrateWorkMappings(config:OfficeConfig,file=localConfigFile(config)){
  const existing=await readLocal(file);if(existing){validateLocal(existing,config);return file;}
  const workProjects:Record<string,string[]>=Object.create(null);
  for(const project of config.projects)if(project.workProjectIds?.length&&!Object.hasOwn(workProjects,project.id))workProjects[project.id]=project.workProjectIds;
  const local={workProjects};validateLocal(local,config);
  if(JSON.stringify(local)===JSON.stringify(existing)||!Object.keys(workProjects).length)return file;
  await mkdir(dirname(file),{recursive:true});
  // Never overwrite an existing file during automatic migration, including a simultaneous first start.
  if(!existing)try{await writeFile(file,JSON.stringify(local,null,2)+'\n',{flag:'wx',mode:0o600});}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}
  return file;
}
export async function loadOfficeConfig(root:string,file?:string):Promise<OfficeConfig>{
  let config:OfficeConfig;try{config=JSON.parse(await readFile(join(root,'config/projects.json'),'utf8')) as OfficeConfig;}catch{throw new Error('Invalid project registry input');}
  if(!config||typeof config!=='object'||typeof config.workspaceRoot!=='string'||!isAbsolute(config.workspaceRoot)||!Array.isArray(config.projects)||!config.projects.every(p=>p&&typeof p.id==='string'&&/^[a-z0-9_-]+$/.test(p.id)&&typeof p.root==='string'&&isAbsolute(p.root))||new Set(config.projects.map(p=>p.id)).size!==config.projects.length)throw new Error('Invalid project registry');
  validateObserver(config.observer);
  const privateFile=file||localConfigFile(config);
  if(config.projects.some(p=>p.workProjectIds?.length))try{await migrateWorkMappings(config,privateFile);}catch{throw new Error('Invalid local Work mappings');}
  const local=await readLocal(privateFile);if(local)validateLocal(local,config);
  return {...config,projects:config.projects.map(({workProjectIds,...project})=>({...project,workProjectIds:local&&Object.hasOwn(local.workProjects,project.id)?local.workProjects[project.id]:[]}))};
}
