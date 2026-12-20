// Explicit selected sources only; metadata counters never copy IDs, paths or body values.
import {lstat} from 'node:fs/promises';
import {assertNativeLocalSyntax,nativeLocalDirectory,openNativeLocalFile,sameNativeStat,NativeLocalPathError} from '../server/native-local-file.ts';
import {isUtf8} from 'node:buffer';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const SOURCE_HEAD_LIMIT=256*1024,SOURCE_TAIL_LIMIT=64*1024,SOURCE_FILE_LIMIT=3;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const semver=v=>typeof v==='string'&&/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][A-Za-z0-9.-]{1,40})?$/.test(v)?v:undefined;
const copy=r=>r.isMeta||r.isCompactSummary||r.isVisibleInTranscriptOnly;
const codexKinds=new Set(['session_meta','turn_context','event_msg.task_started','event_msg.task_complete','event_msg.turn_aborted','event_msg.item_started','event_msg.item_completed','response_item.message','response_item.reasoning','response_item.function_call','response_item.function_call_output','response_item.custom_tool_call','response_item.custom_tool_call_output']);
const claudeKinds=new Set(['user','assistant','system','summary','progress']);
const roleKinds=['user','assistant','tool','system','developer'];
const add=(map,key)=>map[key]=(map[key]||0)+1;
const unavailable=(input,reasonCode)=>({input,state:'metadata-unavailable',reasonCode});
function completeRows(bytes,partialStart=false){
 const first=partialStart?bytes.indexOf(10):0;
 const start=partialStart?first+1:0,end=bytes.lastIndexOf(10);
 if(first<0||end<start)return {rows:[],unparsedRows:0};
 const selected=bytes.subarray(start,end);if(!isUtf8(selected))return {invalidUtf8:true};
 const rows=[];let unparsedRows=0;
 for(const line of selected.toString('utf8').split('\n')){if(!line)continue;try{const row=JSON.parse(line);if(object(row))rows.push(row);else unparsedRows++;}catch{unparsedRows++;}}
 return {rows,unparsedRows};
}
function metadata(rows,provider){
 const envelopeKinds={},roles={},publicBlockKinds={},versions=new Set();let unknownEnvelopeRows=0,excludedCopyRows=0,contradictoryRoleRows=0;
 for(const r of rows){
  const p=object(r.payload)?r.payload:{},kind=provider==='codex'?r.type==='event_msg'||r.type==='response_item'?r.type+'.'+(typeof p.type==='string'?p.type:'unknown'):r.type:r.type;
  const known=(provider==='codex'?codexKinds:claudeKinds).has(kind);
  if(known)add(envelopeKinds,kind);else unknownEnvelopeRows++;
  if(copy(r)||provider==='codex'&&copy(p)){excludedCopyRows++;continue;}
  const role=provider==='codex'?p.role:r.message?.role;
  const contradictory=provider==='claude'&&['user','assistant'].includes(r.type)&&role!==undefined&&role!==r.type||provider==='codex'&&r.type==='response_item'&&((['reasoning','function_call','custom_tool_call'].includes(p.type)&&role!==undefined&&role!=='assistant')||(['function_call_output','custom_tool_call_output'].includes(p.type)&&role!==undefined&&role!=='tool'));
  if(contradictory){contradictoryRoleRows++;continue;}
  if(known&&roleKinds.includes(role))add(roles,role);
  const v=semver(provider==='codex'?r.type==='session_meta'?p.cli_version:undefined:known?r.version:undefined);if(v)versions.add(v);
  if(provider==='claude'&&['user','assistant'].includes(r.type)&&Array.isArray(r.message?.content))for(const block of r.message.content.slice(0,100))if(object(block)&&['tool_use','tool_result','text'].includes(block.type))add(publicBlockKinds,block.type);
 }
 const values=[...versions].sort();return {envelopeKinds,roles,publicBlockKinds,unknownEnvelopeRows,excludedCopyRows,contradictoryRoleRows,recordedGeneratorVersions:values.slice(0,5),versionsLimited:values.length>5};
}
export async function inspectRuntimeFiles(provider,files){
 if(!['codex','claude'].includes(provider)||!Array.isArray(files)||files.length<1||files.length>SOURCE_FILE_LIMIT||files.some(file=>typeof file!=='string'||!file||file.length>32768))throw Error('Use explicit provider and one to three selected files');
 const paths=new Set(),physical=new Set(),sources=[];
 for(const [index,file]of files.entries()){
  const input='selected-'+(index+1);
  let handle;
  try{
   assertNativeLocalSyntax(file);const absolute=path.resolve(file),key=process.platform==='win32'?absolute.toLowerCase():absolute;
   if(paths.has(key)){sources.push(unavailable(input,'duplicate-selected-source'));continue;}paths.add(key);
   await nativeLocalDirectory(path.dirname(absolute));
   const original=await lstat(absolute,{bigint:true});if(original.isSymbolicLink()||!original.isFile()){sources.push(unavailable(input,'source-not-regular'));continue;}
   const selected=await openNativeLocalFile(absolute,Number.MAX_SAFE_INTEGER);handle=selected.file;const before=selected.stat,size=Number(before.size);
   if(!sameNativeStat(original,before)){sources.push(unavailable(input,'source-changed'));continue;}
   const identity=before.dev+':'+before.ino;if(physical.has(identity)){sources.push(unavailable(input,'duplicate-selected-source'));continue;}physical.add(identity);
   if(!before.size){sources.push(unavailable(input,'empty-source'));continue;}
   const headBuffer=Buffer.alloc(Math.min(size,SOURCE_HEAD_LIMIT)),headRead=await handle.read(headBuffer,0,headBuffer.length,0),head=headBuffer.subarray(0,headRead.bytesRead),windows=[completeRows(head)];let bytesRead=head.length;
   if(size>head.length){const offset=Math.max(head.length,size-SOURCE_TAIL_LIMIT),buffer=Buffer.alloc(size-offset),read=await handle.read(buffer,0,buffer.length,offset);bytesRead+=read.bytesRead;windows.push(completeRows(buffer.subarray(0,read.bytesRead),offset!==head.length||head.at(-1)!==10));}
   const after=await handle.stat({bigint:true});if(!sameNativeStat(before,after)){sources.push(unavailable(input,'source-changed'));continue;}
   if(windows.some(window=>window.invalidUtf8)){sources.push(unavailable(input,'source-invalid-utf8'));continue;}
   const rows=windows.flatMap(window=>window.rows),unparsedRows=windows.reduce((n,window)=>n+window.unparsedRows,0);
   if(!rows.length){sources.push(unavailable(input,unparsedRows?'no-object-records':'incomplete-record-window'));continue;}
   const summary=metadata(rows,provider);sources.push({input,state:Object.keys(summary.envelopeKinds).length?'metadata-observed':'format-unconfirmed',parsedRows:rows.length,unparsedRows,bytesRead,...summary,coverage:'bounded-selected-windows',partial:true,versionBasis:'recorded-generator-fields',runtimeCompatibility:'unverified'});
  }catch(error){sources.push(unavailable(input,error instanceof NativeLocalPathError?'source-selection-rejected':'source-unreadable'));}
  finally{if(handle)try{await handle.close();}catch{sources[sources.length-1]=unavailable(input,'source-unreadable');}}
 }
 return {schema:'ybh-runtime-source-metadata/v1',scope:'explicit-local-file-metadata',checkedAt:new Date().toISOString(),provider,sources,installedRuntimeBinding:'unverified',limitations:['not-runtime-compatibility','not-provider-authentication','not-full-history','not-process-liveness','no-body-export']};
}
export async function inspectRuntime(args){
 let provider;const files=[];
 for(let index=0;index<args.length;index++){const value=args[++index];if(!value)throw Error('Use explicit provider and selected files');if(args[index-1]==='--provider'&&provider===undefined)provider=value;else if(args[index-1]==='--file')files.push(value);else throw Error('Use explicit provider and selected files');}
 return inspectRuntimeFiles(provider,files);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const report=await inspectRuntime(process.argv.slice(2));console.log(JSON.stringify(report,null,2));if(report.sources.every(source=>source.state==='metadata-unavailable'))process.exitCode=1;}
 catch{console.error(JSON.stringify({schema:'ybh-runtime-source-metadata/v1',error:'source-input-invalid',reasonCode:'arguments-invalid',hint:'Select --provider codex|claude and one to three --file inputs; no source was discovered.'}));process.exitCode=1;}
}
