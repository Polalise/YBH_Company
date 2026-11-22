import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {mkdirSync,lstatSync,realpathSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {stableVisualFile,visualSourceFingerprint} from './visual-build-source.mjs';
import {assetRelativePath} from './asset-stage.mjs';
import {proposalKeys} from '../src/proposal/assets.ts';
import {rooms,entrance,corridorLines,tripTo,wallsFor} from '../src/proposal/layout.ts';
export const proposalRoot=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
export const proposalHash=b=>createHash('sha256').update(b).digest('hex');
export const proposalCheck=value=>{if(!value)throw Error('Proposal capture contract refused');};
const fatal=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const rootFiles=new Set(['office-proposal.html','package.json','yarn.lock','tsconfig.json','server/native-local-file.ts']);
export function proposalLogicalPath(value){
 proposalCheck(typeof value==='string'&&value.length<=400&&/^[A-Za-z0-9_./@-]+$/.test(value)&&!value.split('/').some(p=>!p||p==='.'||p==='..'||/[. ]$/.test(p)||/^(?:\.git|\.office|\.env(?:\..*)?|private|secrets?|credentials?|tokens?|auth\.json|con|prn|aux|nul|clock\$|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(p))&&(rootFiles.has(value)||/^(?:src|shared|scripts)\//.test(value)||/^public\/office-assets\/(?:v1|full-v3|room-studies-v2)\//.test(value)||/^assets\/design-source\/room-studies-v2\//.test(value)||/^docs\/design\/office-proposal\/(?:assets|floor-plan)\.json$/.test(value)));
 assetRelativePath(value);return value;
}
export function readProposalInput(root,logical){return stableVisualFile(root,proposalLogicalPath(logical),8*1024*1024);}
function runtimeAsset(a){
 const tuple=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=32768);
 proposalCheck(typeof a.key==='string'&&/^[A-Za-z0-9/_-]{1,128}$/.test(a.key)&&typeof a.kind==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(a.kind)&&tuple(a.frame)&&tuple(a.pivot)&&a.bounds&&['left','top','width','height'].every(k=>Number.isFinite(a.bounds[k])&&Math.abs(a.bounds[k])<=32768)&&a.bounds.width>0&&a.bounds.height>0);
 const result={key:a.key,frame:[...a.frame],pivot:[...a.pivot],bounds:Object.fromEntries(['left','top','width','height'].map(k=>[k,a.bounds[k]])),kind:a.kind};
 if(a.nativeFacing!==undefined){proposalCheck(['ne','nw','se','sw'].includes(a.nativeFacing));result.nativeFacing=a.nativeFacing;}
 if(a.occlusionY!==undefined){proposalCheck(Number.isFinite(a.occlusionY)&&Math.abs(a.occlusionY)<=32768);result.occlusionY=a.occlusionY;}
 if(a.landmarks!==undefined){proposalCheck(a.landmarks&&typeof a.landmarks==='object');result.landmarks={};for(const k of ['pelvis','hand','neck','near','far'])if(a.landmarks[k]!==undefined){proposalCheck(tuple(a.landmarks[k]));result.landmarks[k]=[...a.landmarks[k]];}}
 return result;
}
export function proposalInventory(keys,catalog,index,custom){
 proposalCheck(Array.isArray(keys)&&keys.length<=128&&new Set(keys).size===keys.length&&Array.isArray(catalog?.assets)&&catalog.assets.length<=4096&&Array.isArray(custom?.assets)&&custom.assets.length<=32);
 const full=new Map(catalog.assets.map(a=>[a?.key,a])),studies=new Map(custom.assets.map(a=>[a?.key,a]));proposalCheck(full.size===catalog.assets.length&&studies.size===custom.assets.length);
 const result=[];for(const key of [...keys,...studies.keys()]){
  proposalCheck(typeof key==='string'&&!result.some(a=>a.key===key));const study=studies.get(key),a=study??full.get(key),entry=index?.assets?.[key]?.['2x'],file=study?.file??entry?.image;
  proposalCheck(a&&typeof file==='string'&&/^public\/office-assets\/(?:v1|full-v3|room-studies-v2)\/[A-Za-z0-9_/@.-]+\.png$/.test(file));proposalLogicalPath(file);
  const declared=study??a.files?.find(f=>f.file===file);proposalCheck(declared&&typeof declared.sha256==='string'&&/^[a-f0-9]{64}$/.test(declared.sha256)&&Array.isArray(a.frame)&&a.frame.length===2&&a.frame.every(n=>Number.isSafeInteger(n)&&n>0&&n<=8192&&n%2===0));
  if(!study)proposalCheck(entry.image&&!entry.page&&!entry.frame&&a.files.filter(f=>f.file===file).length===1);
  if(study)proposalCheck(typeof study.promptFile==='string'&&/^assets\/design-source\/room-studies-v2\/[a-z-]+\.txt$/.test(study.promptFile)&&(study.editPromptFile===undefined||typeof study.editPromptFile==='string'&&/^assets\/design-source\/room-studies-v2\/[a-z-]+\.txt$/.test(study.editPromptFile)));
  if(!study)proposalCheck(Array.isArray(entry.pivot)&&entry.pivot.length===2&&entry.pivot.every(n=>Number.isFinite(n)&&Math.abs(n)<=32768));
  result.push({key,file,sha256:declared.sha256,width:a.frame[0]/2,height:a.frame[1]/2,asset:runtimeAsset(a),...(study?{study:true,promptFile:study.promptFile,...(study.editPromptFile?{editPromptFile:study.editPromptFile}:{})}:{pivot:[...entry.pivot]}),originalGeneration:'unverified',rights:'unknown'});
 }return result;
}
export function proposalSourceClosure(read){
 const pending=['src/office-proposal.tsx'],seen=new Set();while(pending.length){const logical=proposalLogicalPath(pending.pop());if(seen.has(logical))continue;proposalCheck(seen.size<128);seen.add(logical);const bytes=read(logical);if(!/\.(?:tsx?|mjs|jsx?)$/.test(logical))continue;
  for(const match of fatal(bytes).matchAll(/(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g))pending.push(path.posix.normalize(path.posix.join(path.posix.dirname(logical),match[1])));
 }return [...seen].sort();
}
export function decodeProposalInputs(bytes){
 proposalCheck(Buffer.isBuffer(bytes)&&bytes.length<=16*1024*1024);const raw=gunzipSync(bytes,{maxOutputLength:12*1024*1024}),rows=JSON.parse(fatal(raw));proposalCheck(Array.isArray(rows)&&rows.length>0&&rows.length<=256);const files=new Map(),seen=new Set();let total=0;
 for(const row of rows){proposalCheck(row&&Object.keys(row).join('|')==='path|sha256|base64');proposalLogicalPath(row.path);const id=row.path.toLowerCase();proposalCheck(!seen.has(id));seen.add(id);proposalCheck(typeof row.base64==='string'&&row.base64.length<=Math.ceil(8*1024*1024/3)*4);const b=Buffer.from(row.base64,'base64');proposalCheck(b.toString('base64')===row.base64&&b.length<=8*1024*1024&&(total+=b.length)<=8*1024*1024&&proposalHash(b)===row.sha256);files.set(row.path,b);}return files;
}
function ownDirectory(root,relative){let current=root;for(const part of relative.split('/')){current=path.join(current,part);try{mkdirSync(current);}catch(e){if(e.code!=='EEXIST')throw e;}proposalCheck(lstatSync(current).isDirectory()&&!lstatSync(current).isSymbolicLink()&&realpathSync(current)===current);}return current;}
export function writeProposalInputPack(root,runId,files){
 proposalCheck(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)&&files instanceof Map&&files.size>0&&files.size<=256);let rawBytes=0;const seen=new Set();
 const rows=[...files].sort(([a],[b])=>a.localeCompare(b)).map(([p,b])=>{proposalLogicalPath(p);proposalCheck(!seen.has(p.toLowerCase())&&Buffer.isBuffer(b)&&b.length<=8*1024*1024&&(rawBytes+=b.length)<=8*1024*1024);seen.add(p.toLowerCase());return {path:p,sha256:proposalHash(b),base64:b.toString('base64')};});
 const raw=Buffer.from(JSON.stringify(rows));proposalCheck(raw.length<=12*1024*1024);const packed=gzipSync(raw);decodeProposalInputs(packed);
 root=realpathSync(root);const folder='output/proposal-capture-inputs/run-'+runId;ownDirectory(root,'output/proposal-capture-inputs');mkdirSync(path.join(root,folder));writeFileSync(path.join(root,folder,'selected.json.gz'),packed,{flag:'wx'});
 const selection=rows.map(({path,sha256})=>({path,sha256}));writeFileSync(path.join(root,folder,'selection.json'),JSON.stringify({schema:'ybh-proposal-selected/v1',bundleFormat:'json-array+gzip/v1',files:selection,rawBytes,packedBytes:packed.length,scope:'selected files; native originals and full dependency archive unverified'},null,2)+'\n',{flag:'wx'});
 return {selection,inputs:[folder+'/selection.json',folder+'/selected.json.gz']};
}
export function prepareProposalInputs(root,runId){
 proposalCheck(realpathSync(root)===proposalRoot&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId));const fingerprint=visualSourceFingerprint(root);proposalCheck(fingerprint.sourceClean&&fingerprint.sourceCommit!=='unknown');
 const files=new Map();let rawBytes=0;const read=logical=>{proposalLogicalPath(logical);if(!files.has(logical)){proposalCheck(files.size<256);const b=readProposalInput(root,logical);proposalCheck((rawBytes+=b.length)<=8*1024*1024);files.set(logical,b);}return files.get(logical);};
 const json=p=>JSON.parse(fatal(read(p))),catalog=json('public/office-assets/full-v3/catalog.json'),index=json('public/office-assets/full-v3/atlas-index.json'),custom=json('public/office-assets/room-studies-v2/catalog.json');
 const inventory=proposalInventory(proposalKeys,catalog,index,custom),runtimeFiles={};
 for(const item of inventory){const bytes=read(item.file);proposalCheck(proposalHash(bytes)===item.sha256&&bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.readUInt32BE(16)===item.width&&bytes.readUInt32BE(20)===item.height);runtimeFiles['/'+item.file.slice(7)]='data:image/png;base64,'+bytes.toString('base64');for(const f of [item.promptFile,item.editPromptFile].filter(Boolean)){proposalCheck(/^assets\/design-source\/room-studies-v2\/[a-z-]+\.txt$/.test(f));read(f);}}
 runtimeFiles['/office-assets/full-v3/catalog.json']=JSON.stringify({assets:inventory.filter(a=>!a.study).map(a=>a.asset)});
 runtimeFiles['/office-assets/full-v3/atlas-index.json']=JSON.stringify({assets:Object.fromEntries(inventory.filter(a=>!a.study).map(a=>[a.key,{'2x':{image:a.file,pivot:a.pivot}}]))});
 runtimeFiles['/office-assets/room-studies-v2/catalog.json']=JSON.stringify({assets:inventory.filter(a=>a.study).map(a=>({...a.asset,file:a.file}))});
 proposalSourceClosure(read);for(const p of ['office-proposal.html','package.json','yarn.lock','tsconfig.json','scripts/build-office-proposal.ts','scripts/proposal-capture-data.mjs','scripts/proposal-capture.mjs','scripts/proposal-capture-fixture.mjs','scripts/run-proposal-capture.mjs','scripts/proposal-cli-isolation.mjs','scripts/browser-pin.mjs','scripts/run-browser-pin.mjs','scripts/verify-office-proposal.mjs','scripts/capture-staging.mjs','scripts/artifact-provenance.mjs','scripts/visual-build-source.mjs','scripts/asset-stage.mjs','server/native-local-file.ts','scripts/run-mobile-runtime-capture.mjs','scripts/mobile-runtime-capture.mjs','scripts/room-capture-toolchain.mjs'])read(p);
 const historicalAssets=json('docs/design/office-proposal/assets.json').assetCount,oldPlan=json('docs/design/office-proposal/floor-plan.json');proposalCheck(Number.isSafeInteger(historicalAssets)&&historicalAssets>=0&&historicalAssets<=4096&&Array.isArray(oldPlan.rooms)&&oldPlan.rooms.length<=32&&oldPlan.rooms.every(r=>Array.isArray(r?.stations)&&r.stations.length<=128));
 const historical={assets:historicalAssets,workpoints:oldPlan.rooms.reduce((n,r)=>n+r.stations.length,0)};
 const {selection,inputs}=writeProposalInputPack(root,runId,files);
 const plan={schema:'ybh-proposal-plan/v1',synthetic:true,entrance,corridors:corridorLines,rooms:rooms.map(r=>({id:r.id,name:r.name,origin:r.origin,size:r.size,walls:wallsFor(r),items:r.items,stations:r.stations})),trips:rooms.flatMap(r=>r.stations.map((_,i)=>tripTo(r.id,i)))};
 return {root,runId,fingerprint,files,selection,inputs,inventory,runtimeFiles,plan,historical,html:fatal(read('office-proposal.html'))};
}
