import * as nativeFS from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const LIMITS=Object.freeze({query:200,terms:8,results:20,sources:32,fileBytes:256*1024,catalogBytes:64*1024});
const catalogPath='config/doc-search-sources.json',contentCatalogPath='config/doc-search-content.json',tags=new Set(['현재 기준','관리 안내','연구·제안','검증 이력','검증 안내']);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fold=text=>text.normalize('NFKC').toLowerCase();
const key=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{0,79}$/.test(v);
class SearchError extends Error{constructor(code){super(code);this.code=code;}}
const fail=code=>{throw new SearchError(code);};
const code=error=>error instanceof SearchError?error.code:({ENOENT:'missing',EACCES:'access-denied',EPERM:'access-denied',ELOOP:'linked-path'}[error?.code]||'read-failed');
const canonical=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
function relativePath(value,catalog=false){
 if(catalog)return value===catalogPath||value===contentCatalogPath;
 if(typeof value!=='string'||value.length>240||!/^docs\/[A-Za-z0-9_./-]+\.md$/.test(value))return false;
 return value.split('/').every(part=>part.length>0&&part!=='.'&&part!=='..'&&!part.startsWith('.')&&!part.endsWith('.')&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}
const signature=s=>[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':');
async function checkedPath(root,relative,io,catalog){
 if(!relativePath(relative,catalog))fail('path-boundary');
 const resolved=path.resolve(root),rootStat=await io.lstat(resolved,{bigint:true});if(rootStat.isSymbolicLink()||!rootStat.isDirectory())fail('linked-path');
 const actualRoot=await io.realpath(resolved);if(canonical(actualRoot)!==canonical(resolved))fail('linked-path');let current=actualRoot;
 const pieces=relative.split('/');for(let i=0;i<pieces.length;i++){current=path.join(current,pieces[i]);const st=await io.lstat(current,{bigint:true});if(st.isSymbolicLink())fail('linked-path');if(i<pieces.length-1&&!st.isDirectory())fail('invalid-file');if(i===pieces.length-1&&!st.isFile())fail('invalid-file');if(i===pieces.length-1&&st.nlink!==1n)fail('linked-path');}
 const real=await io.realpath(current),rel=path.relative(actualRoot,real);if(!rel||rel.startsWith('..'+path.sep)||path.isAbsolute(rel)||canonical(real)!==canonical(current))fail('path-boundary');return {file:current,stat:await io.lstat(current,{bigint:true})};
}
async function boundedRead(handle,limit){const bytes=Buffer.alloc(limit+1);let length=0;while(length<bytes.length){const {bytesRead}=await handle.read(bytes,length,bytes.length-length,length);if(!bytesRead)break;length+=bytesRead;}if(length>limit)fail('file-too-large');return bytes.subarray(0,length);}
/** Local allowlisted files only. Hooks/io injection is for isolated fixture tests, never CLI flags. */
export async function readStable(root,relative,{io=nativeFS,catalog=false,afterFirstRead}={}){
 const limit=catalog?LIMITS.catalogBytes:LIMITS.fileBytes,checked=await checkedPath(root,relative,io,catalog);if(checked.stat.size>BigInt(limit))fail('file-too-large');let handle;
 try{handle=await io.open(checked.file,'r');const before=await handle.stat({bigint:true});if(signature(before)!==signature(checked.stat)||!before.isFile()||before.nlink!==1n)fail('changed');const bytes=await boundedRead(handle,limit);await afterFirstRead?.(relative);const again=await boundedRead(handle,limit),after=await handle.stat({bigint:true}),current=await checkedPath(root,relative,io,catalog);if(signature(before)!==signature(after)||signature(before)!==signature(current.stat)||hash(bytes)!==hash(again))fail('changed');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('invalid-file');}return {text,sha256:hash(bytes)};}finally{await handle?.close();}
}
function fields(value,names){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===names.length&&names.every(n=>Object.hasOwn(value,n));}
export function parseCatalog(text){
 let value;try{value=JSON.parse(text);}catch{fail('invalid-catalog');}
 if(!fields(value,['schemaVersion','sources'])||value.schemaVersion!==1||!Array.isArray(value.sources)||!value.sources.length||value.sources.length>LIMITS.sources)fail('invalid-catalog');const ids=new Set(),paths=new Set();
 for(const item of value.sources){if(!fields(item,['id','projectId','path','title','tags'])||!key(item.id)||!key(item.projectId)||!relativePath(item.path)||typeof item.title!=='string'||!item.title.trim()||item.title.trim()!==item.title||item.title.length>180||/[\p{Cc}\p{Cf}<>\[\]\x60]/u.test(item.title)||/[A-Za-z]:[\\/]|\\\\|(?:^|\s)\/|:\/\//.test(fold(item.title))||!Array.isArray(item.tags)||!item.tags.length||item.tags.length>4||item.tags.some(t=>!tags.has(t))||new Set(item.tags).size!==item.tags.length||ids.has(item.id)||paths.has(item.path.toLowerCase()))fail('invalid-catalog');ids.add(item.id);paths.add(item.path.toLowerCase());}
 return value.sources;
}
export function queryTerms(query){if(typeof query!=='string'||query.length>LIMITS.query||/[\p{Cc}\p{Cf}]/u.test(query))fail('invalid-query');const terms=[...new Set(fold(query).trim().split(/\s+/u).filter(Boolean))];if(!terms.length||terms.length>LIMITS.terms)fail('invalid-query');return terms;}
export function searchMetadata(records,terms,limit=10){
 if(!Number.isSafeInteger(limit)||limit<1||limit>LIMITS.results)fail('invalid-limit');const matches=records.flatMap(record=>{const title=fold(record.title),classified=fold(record.tags.join(' '));if(!terms.every(term=>title.includes(term)||classified.includes(term)))return [];return [{record,score:terms.reduce((score,term)=>score+(title.includes(term)?3:2),0)}];});matches.sort((a,b)=>b.score-a.score||(a.record.id<b.record.id?-1:a.record.id>b.record.id?1:0));return {total:matches.length,hits:matches.slice(0,limit).map(({record:r})=>({id:r.id,projectId:r.projectId,path:r.path,title:r.title,tags:[...r.tags],sha256:r.sha256}))};
}
export async function searchDocuments({root,projectId,query,limit=10,io=nativeFS,afterFirstRead}){
 const terms=queryTerms(query);if(!key(projectId))fail('invalid-project');if(!Number.isSafeInteger(limit)||limit<1||limit>LIMITS.results)fail('invalid-limit');let catalog;
 try{catalog=await readStable(root,catalogPath,{io,catalog:true});}catch{fail('catalog-unavailable');}
 const sources=parseCatalog(catalog.text);if(!sources.some(s=>s.projectId===projectId))fail('unknown-project');const selected=sources.filter(s=>s.projectId===projectId),records=[],excluded=[];
 for(const source of selected){try{const first=await readStable(root,source.path,{io,afterFirstRead});const title=first.text.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0];if(title.normalize('NFC')!==('# '+source.title).normalize('NFC'))fail('metadata-mismatch');records.push({...source,sha256:first.sha256});}catch(error){excluded.push({id:source.id,code:code(error)});}}
 const fresh=[];for(const record of records){try{const current=await readStable(root,record.path,{io});if(current.sha256!==record.sha256)fail('changed');fresh.push(record);}catch(error){excluded.push({id:record.id,code:code(error)});}}
 try{if((await readStable(root,catalogPath,{io,catalog:true})).sha256!==catalog.sha256)fail('catalog-changed');}catch{fail('catalog-changed');}
 const result=searchMetadata(fresh,terms,limit),generation=hash(JSON.stringify({sources:selected,files:fresh.map(r=>[r.id,r.sha256]),excluded}));return {schemaVersion:1,status:excluded.length?'partial':'complete',scope:'local-allowlisted-metadata-only',publicAccess:'not-authorized',projectId,generation,available:fresh.length,excluded,total:result.total,truncated:result.total>limit,hits:result.hits};
}
/** Body access is a separate explicit local-only allowlist, never inherited from metadata permission. */
export async function searchDocumentContent({root,projectId,query,limit=10,documentId,io=nativeFS,afterFirstRead}){
 const terms=queryTerms(query);if(!key(projectId))fail('invalid-project');if(!Number.isSafeInteger(limit)||limit<1||limit>20)fail('invalid-limit');
 const catalog=await readStable(root,catalogPath,{io,catalog:true}),consent=await readStable(root,contentCatalogPath,{io,catalog:true}),all=parseCatalog(catalog.text);
 let content;try{content=JSON.parse(consent.text);}catch{fail('invalid-catalog');}
 if(!fields(content,['schemaVersion','localOnly','sources'])||content.schemaVersion!==1||content.localOnly!==true||!Array.isArray(content.sources)||content.sources.length>32||content.sources.some(v=>!key(v)||!all.some(s=>s.id===v))||new Set(content.sources).size!==content.sources.length)fail('invalid-catalog');
 if(documentId!==undefined&&(!key(documentId)||!content.sources.includes(documentId)))fail('content-not-allowed');
 const selected=all.filter(s=>s.projectId===projectId&&content.sources.includes(s.id)&&(!documentId||s.id===documentId)),hits=[],excluded=[],versions=[];let total=0;
 for(const source of selected){try{
  const read=await readStable(root,source.path,{io,afterFirstRead}),lines=read.text.replace(/^\uFEFF/,'').split(/\r?\n/);if(lines[0].normalize('NFC')!==('# '+source.title).normalize('NFC'))fail('metadata-mismatch');
  let heading=source.title,start=1,body=[],fenced=false;const sections=[];
  const flush=()=>{if(body.length)sections.push({heading,line:start,text:body.join('\n')});body=[];};
  for(let i=1;i<lines.length;i++){const line=lines[i];if(/^\s*(```|~~~)/.test(line)){fenced=!fenced;continue;}if(fenced)continue;const match=line.match(/^#{1,6}\s+(.+)/);if(match){flush();heading=match[1].slice(0,180);start=i+1;}else body.push(line);}flush();
  const current=await readStable(root,source.path,{io});if(current.sha256!==read.sha256)fail('changed');versions.push([source.id,read.sha256]);
  for(const section of sections){const text=fold([source.title,...source.tags,source.path,section.heading,section.text].join('\n'));if(!terms.every(term=>text.includes(term)))continue;total++;
    if(hits.length<limit){const first=section.text.split('\n').find(line=>terms.some(term=>fold(line).includes(term)))||section.text;hits.push({kind:'document',id:source.id,projectId,path:source.path,title:source.title,tags:[...source.tags],section:section.heading,line:section.line,excerpt:first.replace(/\s+/g,' ').slice(0,500),sha256:read.sha256});}
  }
 }catch(error){excluded.push({id:source.id,code:code(error)});}}
 if((await readStable(root,catalogPath,{io,catalog:true})).sha256!==catalog.sha256||(await readStable(root,contentCatalogPath,{io,catalog:true})).sha256!==consent.sha256)fail('catalog-changed');
 return {schemaVersion:1,scope:'local-explicit-content',publicAccess:'not-authorized',status:excluded.length?'partial':'complete',projectId,generation:hash(JSON.stringify([catalog.sha256,consent.sha256,versions,excluded])),available:selected.length-excluded.length,excluded,total,truncated:total>hits.length,hits};
}
export async function openDocumentContent({root,projectId,documentId,expectedHash,io=nativeFS}){
 if(!key(projectId)||!key(documentId)||typeof expectedHash!=='string'||!/^[a-f0-9]{64}$/.test(expectedHash))fail('invalid-query');
 const catalog=await readStable(root,catalogPath,{io,catalog:true}),consent=await readStable(root,contentCatalogPath,{io,catalog:true}),all=parseCatalog(catalog.text);let permission;
 try{permission=JSON.parse(consent.text);}catch{fail('invalid-catalog');}
 if(permission.schemaVersion!==1||permission.localOnly!==true||!Array.isArray(permission.sources)||!permission.sources.includes(documentId))fail('content-not-allowed');
 const source=all.find(item=>item.id===documentId&&item.projectId===projectId);if(!source)fail('content-not-allowed');
 const read=await readStable(root,source.path,{io});if(read.sha256!==expectedHash)fail('changed');
 if((await readStable(root,source.path,{io})).sha256!==expectedHash||(await readStable(root,catalogPath,{io,catalog:true})).sha256!==catalog.sha256||(await readStable(root,contentCatalogPath,{io,catalog:true})).sha256!==consent.sha256)fail('changed');
 return {id:source.id,projectId,path:source.path,title:source.title,tags:[...source.tags],sha256:read.sha256,text:read.text};
}
export function parseArguments(argv){const result={limit:10},seen=new Set();for(let i=0;i<argv.length;i+=2){const flag=argv[i],value=argv[i+1];if(!['--project','--query','--limit'].includes(flag)||value===undefined||seen.has(flag))fail('invalid-arguments');seen.add(flag);if(flag==='--limit'){if(!/^([1-9]|1[0-9]|20)$/.test(value))fail('invalid-arguments');result.limit=Number(value);}else result[flag.slice(2)]=value;}if(!result.project||result.query===undefined)fail('invalid-arguments');return {projectId:result.project,query:result.query,limit:result.limit};}
export async function runCLI(argv,{root=fileURLToPath(new URL('..',import.meta.url)),stdout=value=>process.stdout.write(value),stderr=value=>process.stderr.write(value),...testIO}={}){try{const result=await searchDocuments({root,...parseArguments(argv),...testIO});stdout(JSON.stringify(result,null,2)+'\n');return result.status==='partial'?2:0;}catch(error){stderr(JSON.stringify({schemaVersion:1,status:'error',code:error instanceof SearchError?error.code:'read-failed'})+'\n');return 1;}}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)process.exitCode=await runCLI(process.argv.slice(2));
