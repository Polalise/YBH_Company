import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {localFile,validate,legacyRecord,writeExclusive} from './artifact-provenance.mjs';
export const sourceManifests=['assets/design-source/manifest.json','assets/design-source/full-v3/manifest.json','assets/design-source/mobile-v1/manifest.json','assets/design-source/runtime-v1/manifest.json','assets/design-source/floor-v4/manifest.json'];
export const knownSidecars=['docs/provenance/floor-v4-legacy.json','docs/provenance/mobile-v1-legacy.json','docs/provenance/runtime-v1-legacy.json','docs/provenance/full-v3-legacy.json','docs/provenance/root-design-source-legacy.json','docs/provenance/floor-v4-reviews-legacy.json'];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const pathFields=new Set(['file','source','prompt','promptFile','reference','catalog']);
const unresolvedFields=new Set(['native','sourceFile','proof']);
const pointerPart=value=>String(value).replaceAll('~','~0').replaceAll('/','~1');
/** A bounded inventory of explicit references in selected manifests, not a repository-wide discovery. */
export function inventory(root,manifests=sourceManifests,sidecars=knownSidecars){
 const covered=new Set(),sidecarStatus=[],cache=new Map();
 for(const relative of sidecars){try{const record=JSON.parse(readFileSync(localFile(root,relative),'utf8'));validate(record,root);for(const f of record.files)covered.add(f.path.toLowerCase());sidecarStatus.push({path:relative,status:'valid'});}catch(error){sidecarStatus.push({path:relative,status:error.code==='ENOENT'?'absent':'invalid'});}}
 const inspect=(relative,expected)=>{
  let file;try{file=localFile(root,relative);}catch(error){return {status:error.code==='ENOENT'?'missing':'invalid-path'};}
  let sha256=cache.get(file);if(!sha256){sha256=digest(readFileSync(file));cache.set(file,sha256);}
  const status=expected!==undefined&&!/^[a-f0-9]{64}$/.test(expected)?'invalid-declared-hash':expected!==undefined&&sha256!==expected?'hash-mismatch':'present';
  return {status,sha256,declaredHash:expected??null,covered:covered.has(relative.toLowerCase())};
 };
 const groups=[];
 for(const relative of manifests){
  const group={manifest:relative,status:'valid',manifestSha256:null,references:[]};groups.push(group);
  let document;try{const file=localFile(root,relative);if(statSync(file).size>2*1024*1024)throw Error('size');const bytes=readFileSync(file);group.manifestSha256=digest(bytes);document=JSON.parse(bytes.toString('utf8'));if(!document||Array.isArray(document)||typeof document!=='object')throw Error('shape');}catch{group.status='invalid-manifest';continue;}
  let nodes=0;
  const visit=(value,pointer='',context='')=>{
   if(++nodes>50000||pointer.split('/').length>33)throw Error('Manifest traversal limit');
   if(Array.isArray(value)){value.forEach((v,i)=>visit(v,pointer+'/'+i,context));return;}
   if(!value||typeof value!=='object')return;
   for(const [key,child]of Object.entries(value)){
    const location=pointer+'/'+pointerPart(key);
    if(pathFields.has(key)&&typeof child!=='string'&&!(key==='reference'&&child&&typeof child==='object'&&!Array.isArray(child))){group.references.push({pointer:location,status:'invalid-reference'});continue;}
    if(typeof child==='string'&&(pathFields.has(key)||unresolvedFields.has(key))){
     if(unresolvedFields.has(key)){group.references.push({pointer:location,status:'unresolved-reference',reason:'No allowed repository-relative path; not inferred'});continue;}
     const expected=key==='source'?(value.sourceSha256??value.sha256):key==='prompt'?(value.promptSha256):key==='file'?value.sha256:undefined;
     const role=key==='reference'||context==='references'?'reference':key==='catalog'||context==='files'?'output':'input';
     const result=inspect(child,expected);group.references.push({pointer:location,...(result.status==='invalid-path'?{}:{path:child}),role,...result});
    }else if(Array.isArray(child)&&key==='references'){
     child.forEach((v,i)=>{if(typeof v==='string'){const result=inspect(v);group.references.push({pointer:location+'/'+i,...(result.status==='invalid-path'?{}:{path:v}),role:'reference',...result});}else visit(v,location+'/'+i,'references');});
    }else visit(child,location,key==='files'?'files':key==='references'?'references':context);
   }
  };
  try{visit(document);}catch{group.status='traversal-limit';group.references=[];}
 }
 const references=groups.flatMap(g=>g.references),counts={};for(const r of references)counts[r.status]=(counts[r.status]||0)+1;
 return {schema:'ybh-source-inventory/v1',scope:'Explicit references in the listed manifests only; no directory crawl or catalog expansion',assurance:'file-integrity-only',rights:'unknown',execution:'unknown',manifests:groups,sidecars:sidecarStatus,summary:{manifests:groups.length,references:references.length,counts,uncoveredPresent:references.filter(r=>r.status==='present'&&!r.covered).length}};
}
/** Imports a complete resolvable selected group only. No partial bundle or overwrite on a failed check. */
export function importLegacyGroup(root,manifest,destination){
 const report=inventory(root,[manifest],[]),group=report.manifests[0];
 if(group.status!=='valid'||!group.references.length||group.references.some(r=>r.status!=='present'&&r.status!=='unresolved-reference'))throw Error('Manifest group has missing, unsafe or mismatched references');
 const entries=new Map([[manifest.toLowerCase(),{path:manifest,role:'source-manifest'}]]);
 for(const row of group.references)if(row.status==='present'&&!entries.has(row.path.toLowerCase()))entries.set(row.path.toLowerCase(),{path:row.path,role:row.role});
 const record=legacyRecord(root,[...entries.values()]);
 // Recheck declared hashes immediately before the exclusive writer; concurrent replacement is outside this contract.
 const rechecked=inventory(root,[manifest],[]);
 if(JSON.stringify(rechecked)!==JSON.stringify(report))throw Error('Manifest group changed during import');
 writeExclusive(path.join(root,...destination.split('/')),record,root);return {record,unresolved:group.references.filter(r=>r.status==='unresolved-reference').map(r=>r.pointer)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==3||process.argv[2]!=='--check')throw Error('usage: node scripts/provenance-inventory.mjs --check');const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),report=inventory(root);console.log(JSON.stringify(report,null,2));if(report.manifests.some(g=>g.status!=='valid')||report.manifests.some(g=>g.references.some(r=>!['present','unresolved-reference'].includes(r.status)))||report.sidecars.some(s=>s.status==='invalid'))process.exitCode=1;}catch(error){console.error(error.message);process.exitCode=1;}
}
