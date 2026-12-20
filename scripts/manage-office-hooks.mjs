// Explicit opt-in only. This program is never invoked by the observer at startup.
import {readFile,writeFile,rename,unlink,mkdir,lstat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {HOOK_ADAPTER_VERSION} from '../shared/input-adapters.mjs';
import {inspectHookLayer,inspectDefinition} from './input-settings-inspection.mjs';
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const sha=value=>createHash('sha256').update(value).digest('hex');
const quote=value=>{const p=path.resolve(value).replaceAll('\\','/');if(/["\r\n$`%;&|<>]/.test(p))throw Error('Unsupported shell characters in path');return `"${p}"`;};
export function hookFragment(provider,inbox,script=fileURLToPath(new URL('./office-hook.mjs',import.meta.url))){
 if(!['claude','codex'].includes(provider)||!path.isAbsolute(inbox))throw Error('Choose claude/codex and an absolute inbox path');
 const command=`node ${quote(script)} --provider ${provider} --inbox ${quote(inbox)}`;
 const events=provider==='claude'?['PermissionRequest','SessionEnd']:['SessionEnd'];
 return {hooks:Object.fromEntries(events.map(event=>[event,[{hooks:[{type:'command',command,timeout:2}]}]]))};
}
export function mergeHooks(settings,fragment,remove=false){
 if(!settings||typeof settings!=='object'||Array.isArray(settings)||settings.hooks&&typeof settings.hooks!=='object'||Array.isArray(settings.hooks))throw Error('Invalid settings/hooks object');
 const next=structuredClone(settings);next.hooks??={};
 for(const [event,groups]of Object.entries(fragment.hooks)){
  if(next.hooks[event]!==undefined&&!Array.isArray(next.hooks[event]))throw Error('Invalid hook event configuration');
  const command=groups[0].hooks[0].command,current=next.hooks[event]||[];
  if(remove){next.hooks[event]=current.map(group=>{if(!Array.isArray(group?.hooks))throw Error('Invalid hook handlers');return {...group,hooks:group.hooks.filter(h=>h.command!==command)};}).filter(group=>group.hooks.length);if(!next.hooks[event].length)delete next.hooks[event];}
  else if(!current.some(group=>group?.hooks?.some(h=>h.command===command)))next.hooks[event]=[...current,...groups];
 }
 if(!Object.keys(next.hooks).length)delete next.hooks;return next;
}
async function readOptional(file){try{return await readFile(file,'utf8');}catch(e){if(e.code==='ENOENT')return;throw e;}}
export async function inspectOfficeInputs(provider,settingsFiles,inbox,options={}){
 const fragment=hookFragment(provider,inbox),definitions=options.definitions||[];
 if(!Array.isArray(settingsFiles)||!settingsFiles.length||settingsFiles.length>20||settingsFiles.some(f=>typeof f!=='string'||!path.isAbsolute(f))||options.projectRoot!==undefined&&(typeof options.projectRoot!=='string'||!path.isAbsolute(options.projectRoot))||!Array.isArray(definitions)||definitions.length>20||definitions.some(d=>!['skill','agent'].includes(d?.kind)||typeof d.file!=='string'||!path.isAbsolute(d.file)))throw Error('Explicit bounded absolute source files are required');
 const [layers,declared]=await Promise.all([Promise.all(settingsFiles.map((file,i)=>inspectHookLayer(file,provider,fragment,options).then(layer=>({id:'layer-'+(i+1),...layer})))),Promise.all(definitions.map((d,i)=>inspectDefinition(d.file,d.kind,provider,options).then(value=>({id:'definition-'+(i+1),...value}))))]);
 return {schema:'devspace-input-diagnostics/v1',generatedAt:new Date().toISOString(),provider,sourceScope:'explicit-selected-files',adapterVersion:HOOK_ADAPTER_VERSION,wireVersions:[1,2],effective:'unknown',layers,definitions:declared};
}
export async function manageHooks(mode,settingsFile,provider,inbox,options={}){
 if(!['plan','install','remove','inspect'].includes(mode)||typeof settingsFile!=='string'||!path.isAbsolute(settingsFile))throw Error('Use plan/install/remove/inspect with an absolute settings path');
 if(mode==='inspect')return inspectOfficeInputs(provider,[settingsFile],inbox,options);
 const fragment=hookFragment(provider,inbox);if(mode==='plan')return fragment;
 const directory=path.dirname(settingsFile);await mkdir(directory,{recursive:true});
 const info=await lstat(settingsFile).catch(e=>{if(e.code!=='ENOENT')throw e;});if(info&&(!info.isFile()||info.isSymbolicLink()))throw Error('Settings must be a regular file');
 const backup=settingsFile+'.office-hook-backup',lock=settingsFile+'.office-hook-lock',temp=settingsFile+'.office-hook-'+randomUUID()+'.tmp';
 await writeFile(lock,'DevSpace hook configuration\n',{flag:'wx',mode:0o600});
 try{
  const original=await readOptional(settingsFile);if(original&&Buffer.byteLength(original)>1024*1024)throw Error('Settings too large');const settings=JSON.parse(original||'{}');
  let output,createdBackup=false;
  if(mode==='install'){
   const next=mergeHooks(settings,fragment);if(JSON.stringify(next)===JSON.stringify(settings))return {changed:false};
   const added={hooks:Object.fromEntries(Object.entries(fragment.hooks).filter(([event,groups])=>!(settings.hooks?.[event]||[]).some(group=>group?.hooks?.some(h=>h.command===groups[0].hooks[0].command))))};
   output=JSON.stringify(next,null,2)+'\n';await writeFile(backup,JSON.stringify({version:2,adapterVersion:HOOK_ADAPTER_VERSION,provider,inbox:path.resolve(inbox),original:original??null,installed:sha(output),fragment,added}),{flag:'wx',mode:0o600});createdBackup=true;
  }else{
   const saved=JSON.parse(await readFile(backup,'utf8'));if(![1,2].includes(saved.version)||saved.version===2&&saved.adapterVersion!==HOOK_ADAPTER_VERSION||saved.provider!==provider||saved.inbox!==path.resolve(inbox)||JSON.stringify(saved.fragment)!==JSON.stringify(fragment)||saved.original!==null&&typeof saved.original!=='string'||typeof saved.installed!=='string'||!/^[a-f0-9]{64}$/.test(saved.installed)||!record(saved.added)||!record(saved.added.hooks)||!Object.keys(saved.added.hooks).length||Object.entries(saved.added.hooks).some(([event,groups])=>JSON.stringify(groups)!==JSON.stringify(fragment.hooks[event])))throw Error('Backup does not match this hook installation');
   output=sha(original||'')===saved.installed?saved.original:JSON.stringify(mergeHooks(settings,saved.added,true),null,2)+'\n';
  }
  // Refuse a detected concurrent edit rather than replacing it with an old read.
  if(await readOptional(settingsFile)!==original){if(createdBackup)await unlink(backup);throw Error('Settings changed during update');}
  if(output===null)await unlink(settingsFile);else{await writeFile(temp,output,{flag:'wx',mode:0o600});await rename(temp,settingsFile);}
  if(mode==='remove')await unlink(backup);return {changed:true,backup:mode==='install'?backup:undefined};
 }finally{await unlink(temp).catch(()=>{});await unlink(lock).catch(()=>{});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),get=name=>args[args.indexOf(name)+1];
 try{const values=name=>args.flatMap((v,i)=>v===name?[args[i+1]]:[]),result=args[0]==='inspect'?await inspectOfficeInputs(get('--provider'),values('--settings'),get('--inbox')||'',{projectRoot:args.includes('--project-root')?get('--project-root'):undefined,definitions:[...values('--skill').map(file=>({kind:'skill',file})),...values('--agent').map(file=>({kind:'agent',file}))]}):await manageHooks(args[0],get('--settings')||'',get('--provider'),get('--inbox')||'');console.log(JSON.stringify(result,null,2));}catch{console.error('Hooks configuration failed. Check absolute paths, JSON, existing backup/lock and local file permissions. Existing settings were not automatically restored.');process.exitCode=1;}
}
