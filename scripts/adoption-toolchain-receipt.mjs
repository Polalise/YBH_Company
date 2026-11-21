import {createHash} from 'node:crypto';
import {readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {nativeLocalDirectory,openNativeLocalFile,sameNativeStat} from '../server/native-local-file.ts';

export const RECEIPT_LIMITS=Object.freeze({files:96,totalBytes:1024*1024*1024,fileBytes:512*1024*1024,textBytes:2*1024*1024,licensesPerRoot:12});
const sources=Object.freeze({node:'https://github.com/nodejs/node/blob/main/LICENSE',sharp:'https://sharp.pixelplumbing.com/install/',assetpack:'https://github.com/pixijs/assetpack',playwright:'https://github.com/microsoft/playwright',cli:'https://github.com/microsoft/playwright-cli',browser:'https://playwright.dev/docs/browsers',vite:'https://github.com/vitejs/vite'});
const digest=b=>createHash('sha256').update(b).digest('hex');
const version=v=>typeof v==='string'&&/^v?\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.+-]{1,100})?$/.test(v)?v:null;
const license=v=>typeof v==='string'&&/^[A-Za-z0-9.+() -]{1,160}$/.test(v)?v:null;
const range=v=>typeof v==='string'&&/^[0-9v.^~<>=| *+A-Za-z-]{1,120}$/.test(v)?v:null;
const safeName=v=>/^[A-Za-z0-9@_.+/-]{1,180}$/.test(v)&&!v.split('/').includes('..');
const inside=(base,p)=>{const rel=path.relative(base,p);if(!rel||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))return p;throw Error('Receipt path refused');};
/** Selected installation evidence only. Does not execute/import packages or contact a service. */
export async function createToolchainReceipt(options){
 if(!options||typeof options.root!=='string'||!path.isAbsolute(options.root))throw Error('Explicit absolute project root required');
 const root=await nativeLocalDirectory(options.root),files=new Map();let bytes=0,attempts=0;
 const issues=[];
 async function file(p,label,text=false){
  if(!safeName(label))throw Error('Receipt label refused');
  if(++attempts>RECEIPT_LIMITS.files)throw Error('Receipt file count exceeded');
  try{
   const f=await openNativeLocalFile(p,text?RECEIPT_LIMITS.textBytes:RECEIPT_LIMITS.fileBytes);
   try{
    if(bytes+Number(f.stat.size)>RECEIPT_LIMITS.totalBytes)throw Error('Receipt byte budget exceeded');
    const h=createHash('sha256'),chunks=[];let count=0;
    for(;;){const remaining=Number(f.stat.size)-count;if(remaining===0)break;const b=Buffer.alloc(Math.min(65536,remaining)),r=await f.file.read(b,0,b.length,null);if(!r.bytesRead)break;count+=r.bytesRead;bytes+=r.bytesRead;if(bytes>RECEIPT_LIMITS.totalBytes)throw Error('Receipt changed input');const c=b.subarray(0,r.bytesRead);h.update(c);if(text)chunks.push(c);}
    if(!sameNativeStat(f.stat,await f.file.stat({bigint:true}))||count!==Number(f.stat.size))throw Error('Receipt changed input');
    const value={file:label,bytes:count,sha256:h.digest('hex')};files.set(label,value);return {...value,text:text?Buffer.concat(chunks).toString('utf8'):undefined};
   }finally{await f.file.close();}
  }catch{return {file:label,status:'unavailable-or-refused'};}
 }
 async function licenses(folder,label){
  try{await nativeLocalDirectory(folder);const names=(await readdir(folder)).filter(n=>/^(?:licen[cs]e|copying|notice)(?:[.-]|$)/i.test(n)&&safeName(n)).sort();if(names.length>RECEIPT_LIMITS.licensesPerRoot)return {status:'license-list-limit',files:[]};const result=[];for(const n of names){const r=await file(inside(folder,path.join(folder,n)),label+'/'+n,true);result.push(r.sha256?{file:r.file,bytes:r.bytes,sha256:r.sha256,contentEvidence:'hashed-not-legally-approved'}:{file:r.file,status:r.status});}return {status:result.length?'selected-root-files':'no-root-license-file',files:result};}catch{return {status:'root-unavailable-or-refused',files:[]};}
 }
 const producer=await file(fileURLToPath(import.meta.url),'receipt/adoption-toolchain-receipt.mjs');
 const projectManifest=await file(path.join(root,'package.json'),'project/package.json',true),lock=await file(path.join(root,'yarn.lock'),'project/yarn.lock',true);
 let project;try{project=JSON.parse(projectManifest.text);}catch{throw Error('Project manifest unavailable');}
 // Parse only the fixed selected selector/version/integrity, never emit registry URLs or arbitrary lock content.
 function lockEvidence(name,v){
  if(!lock.text||!v)return {status:'unverified'};
  const blocks=lock.text.replaceAll('\r','').split(/\n(?=\S[^\n]*:\n)/);const matches=[];
  for(const block of blocks){const header=block.split('\n')[0];if(!header.endsWith(':')||!header.slice(0,-1).split(/,\s*/).some(s=>s.replace(/^"|"$/g,'').startsWith(name+'@')))continue;const found=/\n  version "([^"]+)"/.exec(block)?.[1];if(found!==v)continue;const integrity=/\n  integrity ([A-Za-z0-9+/=-]+)\n/.exec(block+'\n')?.[1];matches.push({version:found,integrity:integrity??null});}
  return {scope:'selected-project-yarn.lock-only',status:matches.length?'version-present-in-selected-lock':'version-not-found',matches};
 }
 async function pkg(folder,label,expected,source,entries=[]){
  const m=await file(path.join(folder,'package.json'),label+'/package.json',true);let j;try{j=JSON.parse(m.text);}catch{return {id:label,status:'manifest-unavailable-or-refused',officialSource:source};}
  if(j.name!==expected)return {id:label,status:'package-name-mismatch',officialSource:source};
  const v=version(j.version),entryFiles=[],declaredBrowserRevisions=[];let declaredLibvipsVersion=null;
  if(expected.startsWith('@img/sharp-')&&!expected.includes('libvips')&&v)entries=[...entries,'index.cjs','lib/sharp-'+process.platform+'-'+process.arch+'-'+v+'.node','versions.json'];
  for(const e of entries){if(!safeName(e))throw Error('Entry refused');const result=await file(inside(folder,path.join(folder,e)),label+'/'+e,e==='versions.json'||e==='browsers.json');const {text,...evidence}=result;entryFiles.push(evidence);if(text){try{const metadata=JSON.parse(text);if(e==='versions.json')declaredLibvipsVersion=version(metadata.vips);if(e==='browsers.json'&&Array.isArray(metadata.browsers))for(const b of metadata.browsers.slice(0,16))if(typeof b.name==='string'&&/^[a-z-]{1,40}$/.test(b.name)&&typeof b.revision==='string'&&/^\d{1,12}$/.test(b.revision))declaredBrowserRevisions.push({name:b.name,revision:b.revision,version:typeof b.browserVersion==='string'&&/^\d+(?:\.\d+){1,3}$/.test(b.browserVersion)?b.browserVersion:null,meaning:'driver-package-declaration-not-installed-browser-observation'});}catch{}}}
  const deps={};for(const k of ['sharp','playwright','playwright-core'])if(typeof j.dependencies?.[k]==='string'&&/^[A-Za-z0-9.^~+ -]{1,120}$/.test(j.dependencies[k]))deps[k]=j.dependencies[k];
  const declaredPlatform={os:Array.isArray(j.os)?j.os.filter(s=>typeof s==='string'&&/^[a-z0-9!_-]{1,24}$/.test(s)).slice(0,12):[],cpu:Array.isArray(j.cpu)?j.cpu.filter(s=>typeof s==='string'&&/^[a-z0-9!_-]{1,24}$/.test(s)).slice(0,12):[],node:typeof j.engines?.node==='string'&&/^[0-9v.^~<>=| *+-]{1,120}$/.test(j.engines.node)?j.engines.node:null};
  return {id:label,status:'installation-observed',name:expected,version:v,declaredLicense:license(j.license),declaredPlatform,manifest:{file:m.file,sha256:m.sha256,bytes:m.bytes},entries:entryFiles,declaredLibvipsVersion,declaredBrowserRevisions,licenses:await licenses(folder,label),lock:lockEvidence(expected,v),dependencies:deps,officialSource:source};
 }
 const packages=[];
 for(const [name,source,entries] of [['sharp',sources.sharp,['dist/index.mjs']],['@assetpack/core',sources.assetpack,['dist/core/index.js']],['@playwright/test',sources.playwright,['cli.js']],['playwright',sources.playwright,['cli.js']],['playwright-core',sources.playwright,['cli.js','browsers.json']],['vite',sources.vite,['bin/vite.js']],['@vitejs/plugin-react',sources.vite,[]],['esbuild','https://github.com/evanw/esbuild',[]],['typescript','https://github.com/microsoft/TypeScript',[]],['tsx','https://github.com/privatenumber/tsx',[]]])packages.push(await pkg(path.join(root,'node_modules',name),'project/node_modules/'+name,name,source,entries));
 packages.push(await pkg(path.join(root,'node_modules/@assetpack/core/node_modules/sharp'),'assetpack-dependency/sharp','sharp',sources.sharp,[]));
 // Only fixed known native installation paths; never scan homes or resolve package imports.
 const nativeName='@img/sharp-'+process.platform+'-'+process.arch;
 for(const [base,label] of [[path.join(root,'node_modules'),'project-native'],[path.join(root,'node_modules/@assetpack/core/node_modules'),'assetpack-native']]){
  packages.push(await pkg(path.join(base,nativeName),label+'/'+nativeName,nativeName,sources.sharp,['lib/sharp-'+process.platform+'-'+process.arch+'.node','lib/libvips-42.dll']));
  const vips='@img/sharp-libvips-'+process.platform+'-'+process.arch;packages.push(await pkg(path.join(base,vips),label+'/'+vips,vips,'https://github.com/libvips/libvips',[]));
 }
 const nodePath=options.nodeExecutable??process.execPath;
 if(!path.isAbsolute(nodePath))throw Error('Explicit absolute Node executable required');
 const node={id:'node',executable:await file(nodePath,'node/'+path.basename(nodePath)),version:nodePath===process.execPath?process.version:null,versionBasis:nodePath===process.execPath?'current-receipt-process':'unverified-no-execution',licenses:await licenses(path.dirname(nodePath),'node'),officialSource:sources.node};
 let cli={status:'not-selected'};
 if(options.cliFile){
  if(!path.isAbsolute(options.cliFile)||path.basename(options.cliFile)!=='playwright-cli.js')throw Error('Explicit CLI entry required');
  const folder=path.dirname(options.cliFile),cliPkg=await pkg(folder,'selected-cli','@playwright/cli',sources.cli,['playwright-cli.js']);cli={...cliPkg,dependencyEvidence:[]};
  if(cliPkg.status==='installation-observed')for(const n of ['playwright','playwright-core'])if(cliPkg.dependencies[n]){const p=await pkg(path.join(folder,'../..',n),'selected-cli-dependency/'+n,n,sources.playwright,n==='playwright-core'?['cli.js','browsers.json']:['cli.js']);cli.dependencyEvidence.push({...p,cliDeclaredVersion:cliPkg.dependencies[n],exactDeclarationMatchesInstalled:p.version===cliPkg.dependencies[n]});}
 }
 let browser={status:'not-selected',version:null,versionBasis:'unverified-no-browser-execution',officialSource:sources.browser};
 if(options.browserExecutable){if(!path.isAbsolute(options.browserExecutable))throw Error('Explicit browser executable required');const declared=typeof options.browserVersion==='string'&&/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(options.browserVersion)?options.browserVersion:null;browser={status:'selected-installation-only',executable:await file(options.browserExecutable,'browser/'+path.basename(options.browserExecutable)),version:declared,versionBasis:declared?'operator-declared-not-executed':'unverified-no-browser-execution',licenses:await licenses(path.dirname(options.browserExecutable),'browser'),officialSource:sources.browser};}
 for(const p of packages)if(p.status!=='installation-observed')issues.push({id:p.id,code:p.status});
 return {schema:'ybh-adopted-toolchain-evidence/v1',recordedAt:new Date().toISOString(),scope:'explicit-selected-installation-files-only',producer,platform:{platform:process.platform,arch:process.arch},project:{manifest:{file:projectManifest.file,sha256:projectManifest.sha256},lock:{file:lock.file,sha256:lock.sha256},declaredTools:Object.fromEntries(['sharp','@assetpack/core','@playwright/test','vite'].map(k=>[k,range(project.devDependencies?.[k])]))},node,packages,cli,browser,coverage:{attemptedFiles:attempts,hashedFiles:files.size,hashedBytes:[...files.values()].reduce((sum,f)=>sum+f.bytes,0),readBytes:bytes,limits:RECEIPT_LIMITS},issues,assurance:{fileIntegrity:'same-FD-stat-and-sha256-at-read',historicalExecution:'unverified-unless-separately-linked-by-executor',legalRights:'not-determined',officialSources:'reference-links-not-downloaded-or-binary-authentication',packageScriptsExecuted:0,browserLaunches:0,networkRequests:0,completeToolchain:false},limitations:['Individual files are stable during each read; the whole installation is not an atomic snapshot.','Manifest versions/licences and operator browser version are declarations, not binary provenance or legal approval.','Only selected package-root license/notice files are hashed; full transitive dependency and binary notice coverage is not certified.','Lock version presence is not an integrity verification of installed package content or proof that the tool ran.','No receipt automatically attributes earlier mechanical or visual runs.']};
}
export function parseReceiptArgs(args){const out={};if(args.length%2)throw Error('Paired explicit arguments required');for(let i=0;i<args.length;i+=2){const key={'--root':'root','--node':'nodeExecutable','--cli':'cliFile','--browser':'browserExecutable','--browser-version':'browserVersion'}[args[i]];if(!key||out[key]||!args[i+1])throw Error('Unknown or duplicate receipt argument');out[key]=args[i+1];}if(!out.root||out.browserVersion&&!out.browserExecutable)throw Error('Explicit root and browser scope required');return out;}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{console.log(JSON.stringify(await createToolchainReceipt(parseReceiptArgs(process.argv.slice(2))),null,2));}catch{console.error('Selected toolchain evidence refused; no tool was executed.');process.exitCode=2;}}
