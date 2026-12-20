// Explicitly selected files only. Never crawl a home/project or emit settings values/commands.
import {lstat,open,realpath} from 'node:fs/promises';
import {isUtf8} from 'node:buffer';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import path from 'node:path';
import {HOOK_ADAPTER_VERSION} from '../shared/input-adapters.mjs';
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),canonical=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function selectedBytes(file,limit){
 if(typeof file!=='string'||!path.isAbsolute(file))return {state:'unknown'};
 let handle;try{const before=await lstat(file);if(!before.isFile()||before.isSymbolicLink()||before.size>limit||canonical(await realpath(file))!==canonical(file))return {state:'unknown'};handle=await open(file,'r');const opened=await handle.stat();if(!opened.isFile()||opened.ino!==before.ino||opened.dev!==before.dev||opened.size>limit)return {state:'unknown'};const buffer=Buffer.alloc(limit+1),{bytesRead}=await handle.read(buffer,0,buffer.length,0),after=await handle.stat();if(bytesRead>limit||after.size!==opened.size||after.mtimeMs!==opened.mtimeMs||!isUtf8(buffer.subarray(0,bytesRead)))return {state:'unknown'};return {state:'readable',bytes:buffer.subarray(0,bytesRead)};}catch(e){return {state:e?.code==='ENOENT'?'absent':'unknown'};}finally{await handle?.close().catch(()=>{});}
}
function sourceFor(file,provider,context){
 const home=context?.homeRoot||homedir(),project=context?.projectRoot;
 if(typeof file!=='string'||!path.isAbsolute(file))return 'unclassified';const target=canonical(file),same=p=>target===canonical(p);
 if(same(path.join(home,'.'+provider,provider==='codex'?'hooks.json':'settings.json')))return 'user';
 if(typeof project==='string'&&path.isAbsolute(project)){
  if(same(path.join(project,'.'+provider,provider==='codex'?'hooks.json':'settings.json')))return 'project';
  if(provider==='claude'&&same(path.join(project,'.claude/settings.local.json')))return 'local';
 }return 'unclassified';
}
const unknownEvents=fragment=>Object.keys(fragment.hooks).map(event=>({event,observer:'unknown',otherHandlers:null}));
export async function inspectHookLayer(file,provider,fragment,context={}){
 const source=sourceFor(file,provider,context),base={source,sourceBasis:source==='unclassified'?'explicit-selected-file':'file-location',read:'unknown',format:'unknown',disableAllHooks:'unknown',modelSetting:'unknown',events:unknownEvents(fragment),installation:{state:'unknown',backupVersion:null,adapterVersion:'unknown',restore:'original-if-unchanged-otherwise-owned-entries-only'}},read=await selectedBytes(file,1024*1024);
 base.read=read.state;if(read.state!=='readable')return base;
 let settings;try{settings=JSON.parse(read.bytes.toString('utf8'));}catch{return base;}
 if(!record(settings)||settings.hooks!==undefined&&!record(settings.hooks))return base;
 base.read='readable';base.format='json-hooks';base.disableAllHooks=settings.disableAllHooks===undefined?'not-provided':settings.disableAllHooks===true?'true':settings.disableAllHooks===false?'false':'unknown';base.modelSetting=Object.hasOwn(settings,'model')?'declared':'absent';
 base.events=Object.entries(fragment.hooks).map(([event,expected])=>{
  const groups=settings.hooks?.[event];if(groups===undefined)return {event,observer:'absent',otherHandlers:0};
  if(!Array.isArray(groups)||groups.length>500||groups.some(g=>!record(g)||!Array.isArray(g.hooks)||g.hooks.length>500||g.hooks.some(h=>!record(h))))return {event,observer:'unknown',otherHandlers:null};
  const handlers=groups.flatMap(g=>g.hooks),command=expected[0].hooks[0].command,matches=handlers.filter(h=>h.type==='command'&&h.command===command);return {event,observer:matches.length?'present':'absent',otherHandlers:handlers.length-matches.length};
 });
 const backup=await selectedBytes(file+'.office-hook-backup',3*1024*1024);if(backup.state==='absent'){base.installation.state='none';return base;}if(backup.state!=='readable')return base;
 try{const saved=JSON.parse(backup.bytes.toString('utf8'));if(!record(saved)||![1,2].includes(saved.version)||saved.provider!==provider||JSON.stringify(saved.fragment)!==JSON.stringify(fragment)||typeof saved.installed!=='string'||!/^[a-f0-9]{64}$/.test(saved.installed)||saved.version===2&&saved.adapterVersion!==HOOK_ADAPTER_VERSION)return base;
  base.installation={...base.installation,state:digest(read.bytes)===saved.installed?'same-installation-bytes':'later-edits',backupVersion:saved.version,adapterVersion:saved.version===2?HOOK_ADAPTER_VERSION:'unknown'};
 }catch{/* A backup can contain original secrets. Only fixed provenance metadata leaves this function. */}return base;
}
export async function inspectDefinition(file,kind,provider,context={}){
 const read=await selectedBytes(file,64*1024),home=context.homeRoot||homedir(),inside=(root,target)=>{const relative=path.relative(canonical(root),canonical(target));return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);};
 const roots=base=>[path.join(base,'.'+provider,kind==='skill'?'skills':'agents'),...(provider==='codex'&&kind==='skill'?[path.join(base,'.agents/skills')]:[])];
 const source=typeof file==='string'&&path.isAbsolute(file)&&context.projectRoot&&roots(context.projectRoot).some(root=>inside(root,file))?'project':typeof file==='string'&&path.isAbsolute(file)&&roots(home).some(root=>inside(root,file))?'user':'unclassified';
 const result={kind,source,read:read.state,format:'unknown',declaredVersion:'unknown',runtimeLoaded:'unknown'};if(read.state!=='readable'||path.extname(file).toLowerCase()!=='.md')return result;
 const text=read.bytes.toString('utf8'),front=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];if(!front)return result;result.format='markdown-frontmatter';
 if((front.match(/^version:/gm)||[]).length!==1)return result;const versions=[...front.matchAll(/^version:\s*['"]?(\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][A-Za-z0-9.-]{1,40})?)['"]?\s*$/gm)];if(versions.length===1)result.declaredVersion=versions[0][1];return result;
}
