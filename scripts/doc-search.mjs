import {parseSectionParagraphs,searchParagraphMetadata} from './doc-search-paragraphs.mjs';
import {parseSectionHeadings,searchHeadingMetadata} from './doc-search-headings.mjs';
import * as nativeFS from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const LIMITS=Object.freeze({query:200,terms:8,results:20,sources:32,fileBytes:256*1024,catalogBytes:64*1024});
const catalogPath='config/doc-search-sources.json',tags=new Set(['현재 기준','관리 안내','연구·제안','검증 이력','검증 안내']);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fold=text=>text.normalize('NFKC').toLowerCase();
const key=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{0,79}$/.test(v);
class SearchError extends Error{constructor(code){super(code);this.code=code;}}
const fail=code=>{throw new SearchError(code);};
const code=error=>error instanceof SearchError?error.code:({ENOENT:'missing',EACCES:'access-denied',EPERM:'access-denied',ELOOP:'linked-path'}[error?.code]||'read-failed');
const canonical=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
function relativePath(value,catalog=false){
 if(catalog)return value===catalogPath;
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
export async function searchDocuments({root,projectId,query,limit=10,scope='metadata',tag,io=nativeFS,afterFirstRead}){
 if(!['metadata','headings','paragraphs'].includes(scope))fail('invalid-scope');if(tag!==undefined&&!tags.has(tag))fail('invalid-tag');
 const terms=queryTerms(query);if(!key(projectId))fail('invalid-project');if(!Number.isSafeInteger(limit)||limit<1||limit>LIMITS.results)fail('invalid-limit');let catalog;
 try{catalog=await readStable(root,catalogPath,{io,catalog:true});}catch{fail('catalog-unavailable');}
 const sources=parseCatalog(catalog.text);if(!sources.some(s=>s.projectId===projectId))fail('unknown-project');const projectSources=sources.filter(s=>s.projectId===projectId),selected=tag===undefined?projectSources:projectSources.filter(s=>s.tags.includes(tag)),sourceFilter=tag===undefined?{}:{sourceFilter:{tag,projectSources:projectSources.length,selectedSources:selected.length}},records=[],excluded=[];
 for(const source of selected){try{const first=await readStable(root,source.path,{io,afterFirstRead});const title=first.text.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0];if(title.normalize('NFC')!==('# '+source.title).normalize('NFC'))fail('metadata-mismatch');records.push({...source,sha256:first.sha256,...(scope==='headings'?{sections:parseSectionHeadings(first.text)}:scope==='paragraphs'?{body:parseSectionParagraphs(first.text)}:{})});}catch(error){excluded.push({id:source.id,code:code(error)});}}
 const fresh=[];for(const record of records){try{const current=await readStable(root,record.path,{io});if(current.sha256!==record.sha256)fail('changed');fresh.push(record);}catch(error){excluded.push({id:record.id,code:code(error)});}}
 try{if((await readStable(root,catalogPath,{io,catalog:true})).sha256!==catalog.sha256)fail('catalog-changed');}catch{fail('catalog-changed');}
 if(scope==='paragraphs'){
  const result=searchParagraphMetadata(fresh,terms,limit),paragraphCoverage={recognized:fresh.reduce((n,r)=>n+r.body.recognized,0),available:fresh.reduce((n,r)=>n+r.body.paragraphs.length,0),skipped:fresh.reduce((n,r)=>n+r.body.skipped,0),limitedDocuments:fresh.filter(r=>r.body.limited||r.body.headings.limited).map(r=>r.id)},paragraphIssues=fresh.flatMap(r=>[...(r.body.skipped?[{id:r.id,code:'unsupported-paragraph',count:r.body.skipped}]:[]),...(r.body.headings.skipped?[{id:r.id,code:'unsupported-heading',count:r.body.headings.skipped}]:[]),...(r.body.limited?[{id:r.id,code:r.body.stopCode}]:[]),...(r.body.headings.limited&&r.body.headings.stopCode!==r.body.stopCode?[{id:r.id,code:r.body.headings.stopCode}]:[])]);
  const generation=hash(JSON.stringify({projectId,...sourceFilter,sources:selected,files:fresh.map(r=>[r.id,r.sha256]),excluded,scope,paragraphCoverage,paragraphIssues}));
  return {schemaVersion:1,status:excluded.length||paragraphIssues.length?'partial':'complete',scope:'local-allowlisted-section-paragraphs-only',publicAccess:'not-authorized',projectId,...sourceFilter,generation,available:fresh.length,excluded,paragraphCoverage,paragraphIssues,total:result.total,truncated:result.total>limit,hits:result.hits};
 }
 if(scope==='headings'){
  const result=searchHeadingMetadata(fresh,terms,limit),headingIssues=fresh.flatMap(record=>[...(record.sections.skipped?[{id:record.id,code:'unsupported-heading',count:record.sections.skipped}]:[]),...(record.sections.limited?[{id:record.id,code:record.sections.stopCode||'heading-limit'}]:[])]),headingCoverage={recognized:fresh.reduce((n,r)=>n+r.sections.recognized,0),available:fresh.reduce((n,r)=>n+r.sections.sections.length,0),skipped:fresh.reduce((n,r)=>n+r.sections.skipped,0),limitedDocuments:fresh.filter(r=>r.sections.limited).map(r=>r.id)};
  const generation=hash(JSON.stringify({...(tag===undefined?{}:{projectId}),...sourceFilter,sources:selected,files:fresh.map(r=>[r.id,r.sha256]),excluded,scope,headingCoverage}));
  return {schemaVersion:1,status:excluded.length||headingIssues.length?'partial':'complete',scope:'local-allowlisted-headings-only',publicAccess:'not-authorized',projectId,...sourceFilter,generation,available:fresh.length,excluded,headingCoverage,headingIssues,total:result.total,truncated:result.total>limit,hits:result.hits};
 }
 const result=searchMetadata(fresh,terms,limit),generation=hash(JSON.stringify({...(tag===undefined?{}:{projectId}),...sourceFilter,sources:selected,files:fresh.map(r=>[r.id,r.sha256]),excluded}));return {schemaVersion:1,status:excluded.length?'partial':'complete',scope:'local-allowlisted-metadata-only',publicAccess:'not-authorized',projectId,...sourceFilter,generation,available:fresh.length,excluded,total:result.total,truncated:result.total>limit,hits:result.hits};
}
export function parseArguments(argv){const result={limit:10},seen=new Set();for(let i=0;i<argv.length;i+=2){const flag=argv[i],value=argv[i+1];if(!['--project','--query','--limit','--scope','--tag'].includes(flag)||value===undefined||seen.has(flag))fail('invalid-arguments');seen.add(flag);if(flag==='--limit'){if(!/^([1-9]|1[0-9]|20)$/.test(value))fail('invalid-arguments');result.limit=Number(value);}else result[flag.slice(2)]=value;}if(!result.project||result.query===undefined||(result.scope!==undefined&&!['metadata','headings','paragraphs'].includes(result.scope))||(result.tag!==undefined&&!tags.has(result.tag)))fail('invalid-arguments');return {projectId:result.project,query:result.query,limit:result.limit,...(result.scope===undefined?{}:{scope:result.scope}),...(result.tag===undefined?{}:{tag:result.tag})};}
export async function runCLI(argv,{root=fileURLToPath(new URL('..',import.meta.url)),stdout=value=>process.stdout.write(value),stderr=value=>process.stderr.write(value),...testIO}={}){try{const result=await searchDocuments({root,...parseArguments(argv),...testIO});stdout(JSON.stringify(result,null,2)+'\n');return result.status==='partial'?2:0;}catch(error){stderr(JSON.stringify({schemaVersion:1,status:'error',code:error instanceof SearchError?error.code:'read-failed'})+'\n');return 1;}}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)process.exitCode=await runCLI(process.argv.slice(2));
