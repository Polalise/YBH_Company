import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {localFile,readArtifactBytes,validate} from './artifact-provenance.mjs';
export const sourceManifests=['assets/design-source/manifest.json','assets/design-source/full-v3/manifest.json','assets/design-source/mobile-v1/manifest.json','assets/design-source/runtime-v1/manifest.json','assets/design-source/floor-v4/manifest.json'];
export const knownSidecars=['docs/provenance/floor-v4-legacy.json','docs/provenance/mobile-v1-legacy.json','docs/provenance/runtime-v1-legacy.json','docs/provenance/full-v3-legacy.json','docs/provenance/root-design-source-legacy.json','docs/provenance/floor-v4-reviews-legacy.json'];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const pathFields=new Set(['file','source','prompt','promptFile','reference','catalog']);
const unresolvedFields=new Set(['native','sourceFile','proof']);
const pointerPart=value=>String(value).replaceAll('~','~0').replaceAll('/','~1');
const validHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const pathString=value=>typeof value==='string'&&value.trim().length>0;
const fileEntry=value=>value&&typeof value==='object'&&!Array.isArray(value)&&pathString(value.file);
const readDocument=(root,relative)=>readArtifactBytes(root,relative,2*1024*1024,{singleLink:true});
/** A bounded inventory of explicit references in selected manifests, not a repository-wide discovery. */
export function inventory(root,manifests=sourceManifests,sidecars=knownSidecars){
 const covered=new Map(),manifestHashes=new Map(),sidecarStatus=[];
 const read=(base,relative)=>readArtifactBytes(base,relative,64*1024*1024,{singleLink:true});
 for(const relative of sidecars){
  let record;
  try{
   record=JSON.parse(readDocument(root,relative).toString('utf8'));
   if(record?.kind!=='legacy-import')throw Error('Expected legacy sidecar');
   validate(record,root,new Set(),read);
   for(const f of record.files){
    covered.set(f.path,f.sha256);
    if(f.role==='source-manifest')manifestHashes.set(f.path,f.sha256);
   }
   sidecarStatus.push({path:relative,status:'valid'});
  }catch(error){
   sidecarStatus.push({path:relative,status:!record&&error.code==='ENOENT'?'absent':'invalid'});
  }
 }
 const inspect=(relative,expected)=>{
  try{localFile(root,relative);}catch(error){return {status:error.code==='ENOENT'?'missing':'invalid-path'};}
  let sha256;
  try{sha256=digest(read(root,relative));}
  catch{return {status:'read-error'};}
  const status=expected!==undefined&&!validHash(expected)?'invalid-declared-hash':expected!==undefined&&sha256!==expected?'hash-mismatch':'present';
  return {status,sha256,declaredHash:expected??null,covered:covered.get(relative)===sha256};
 };
 const groups=[];
 for(const relative of manifests){
  const group={manifest:relative,status:'valid',manifestSha256:null,manifestCovered:false,references:[]};groups.push(group);
  let document;
  try{
   const bytes=readDocument(root,relative);
   group.manifestSha256=digest(bytes);
   group.manifestCovered=manifestHashes.get(relative)===group.manifestSha256;
   document=JSON.parse(bytes.toString('utf8'));
   if(!document||Array.isArray(document)||typeof document!=='object')throw Error('shape');
  }catch{group.status='invalid-manifest';continue;}
  let nodes=0;
  const visit=(value,pointer='',context='')=>{
   if(++nodes>50000||pointer.split('/').length>33)throw Error('Manifest traversal limit');
   if(Array.isArray(value)){value.forEach((v,i)=>visit(v,pointer+'/'+i,context));return;}
   if(!value||typeof value!=='object')return;
   for(const [key,child]of Object.entries(value)){
    const location=pointer+'/'+pointerPart(key);
    if((key==='references'||key==='files')&&!Array.isArray(child)){
     group.references.push({pointer:location,status:'invalid-reference'});continue;
    }
    if(['sha256','sourceSha256','promptSha256'].includes(key)&&!validHash(child)){
     group.status='invalid-declared-hash';continue;
    }
    if((pathFields.has(key)||unresolvedFields.has(key))&&!pathString(child)&&!(key==='reference'&&fileEntry(child))){
     group.references.push({pointer:location,status:'invalid-reference'});continue;
    }
    if(typeof child==='string'&&(pathFields.has(key)||unresolvedFields.has(key))){
     if(unresolvedFields.has(key)){group.references.push({pointer:location,status:'unresolved-reference',reason:'No allowed repository-relative path; not inferred'});continue;}
     const expected=key==='source'?(Object.hasOwn(value,'sourceSha256')?value.sourceSha256:value.sha256):
      key==='prompt'||key==='promptFile'?value.promptSha256:key==='file'?value.sha256:undefined;
     const role=key==='reference'||context==='references'?'reference':key==='catalog'||context==='files'?'output':'input';
     const result=inspect(child,expected);group.references.push({pointer:location,...(result.status==='invalid-path'?{}:{path:child}),role,...result});
    }else if(key==='references'||key==='files'){
     child.forEach((entry,i)=>{
      const pointer=location+'/'+i;
      if(key==='references'&&pathString(entry)){
       const result=inspect(entry);
       group.references.push({pointer,...(result.status==='invalid-path'?{}:{path:entry}),role:'reference',...result});
      }else if(fileEntry(entry))visit(entry,pointer,key);
      else group.references.push({pointer,status:'invalid-reference'});
     });
    }else visit(child,location,key==='reference'?'references':context);
   }
  };
  try{visit(document);}catch{group.status='traversal-limit';group.references=[];}
 }
 const references=groups.flatMap(g=>g.references),counts={};for(const r of references)counts[r.status]=(counts[r.status]||0)+1;
 return {schema:'ybh-source-inventory/v1',scope:'Explicit references in the listed manifests only; no directory crawl or catalog expansion',assurance:'file-integrity-only',rights:'unknown',execution:'unknown',manifests:groups,sidecars:sidecarStatus,summary:{manifests:groups.length,references:references.length,counts,uncoveredPresent:references.filter(r=>r.status==='present'&&!r.covered).length}};
}
export function inventoryValid(report){
 return report.manifests.every(group=>group.status==='valid' && group.manifestCovered===true && group.references.length>0 &&
   group.references.every(row=>row.status==='present'||row.status==='unresolved-reference')) &&
   report.sidecars.every(sidecar=>sidecar.status==='valid') && report.summary.uncoveredPresent===0;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.argv.length!==3||process.argv[2]!=='--check')throw Error('usage: node scripts/provenance-inventory.mjs --check');
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),report=inventory(root);
  console.log(JSON.stringify(report,null,2));
  if(!inventoryValid(report))process.exitCode=1;
 }catch(error){console.error(error.message);process.exitCode=1;}
}
