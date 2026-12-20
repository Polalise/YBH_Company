import {realpath,mkdir,readFile,writeFile,unlink} from 'node:fs/promises';
import {isUtf8} from 'node:buffer';
import {createHash,randomUUID} from 'node:crypto';
import {setImmediate as yieldToIO} from 'node:timers/promises';
import path from 'node:path';
import {normalize,reduce} from './normalize.ts';
import {nativeImportCode} from './native-import-code.ts';
import {assertNativeLocalSyntax,nativeLocalDirectory,openNativeLocalFile,readNativeLocalFile} from './native-local-file.ts';
import {normalizeClaude} from './claude.ts';
import {replayProjectionEvent,replayProjectionFrame,type ReplayScope} from './recorded-replay.ts';
import {redactPublicText} from './progress.ts';
import type {Observation,Session} from '../shared/contracts.ts';
import type {ImportedPoint,NativeReplayChunk} from '../shared/history-import.ts';

export const NATIVE_IMPORT_LIMITS={files:20,fileBytes:64*1024*1024,totalBytes:256*1024*1024,lineBytes:256*1024,lines:200000,events:64000,activeTools:1000,batch:100} as const;
const sha=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex');
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._:-]{1,200}$/.test(v)&&redactPublicText(v)===v;
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const kinds=new Set(['session.observed','turn.started','turn.returned','turn.interrupted','tool.started','tool.completed','agent.progress','permission.requested','session.ended']);
const activities=new Set(['reading','editing','executing','searching','planning','input','neutral']);
const fixedError=()=>{throw Error('선택 native JSONL의 등록 범위·형식·크기·안정성을 확인하지 못했습니다. 원문과 경로는 기록하지 않습니다.');};
const canonical=(value:string)=>{const normalized=/^[A-Za-z]:[\\/]/.test(value)?path.win32.normalize(value).replace(/\\/g,'/').toLowerCase():path.posix.normalize(value);return normalized.replace(/\/$/,'');};

export interface NativeImportOptions {root:string;registryFile:string;projectId:string;provider:'codex'|'claude';inputs:{file:string;sessionId:string}[];out:string;sourceCwd?:string}
export async function importNativeHistory(options:NativeImportOptions){try{return await convert(options);}catch{return fixedError();}}
async function convert(options:NativeImportOptions){
 if(!['codex','claude'].includes(options.provider)||!options.inputs.length||options.inputs.length>NATIVE_IMPORT_LIMITS.files||options.inputs.some(i=>!id(i.sessionId)))return fixedError();
 assertNativeLocalSyntax(options.registryFile);for(const input of options.inputs)assertNativeLocalSyntax(input.file);assertNativeLocalSyntax(options.out);
 const registryBytes=await readNativeLocalFile(options.registryFile,128*1024);if(registryBytes.length>128*1024)return fixedError();let registry:any;try{registry=JSON.parse(registryBytes.toString('utf8'));}catch{return fixedError();}
 if(!object(registry)||!Array.isArray(registry.projects)||registry.projects.length>1000)return fixedError();const matches=registry.projects.filter((p:any)=>object(p)&&p.id===options.projectId&&p.enabled!==false);if(matches.length!==1||options.projectId.length>200||!/^[-a-z0-9_]+$/.test(options.projectId)||typeof matches[0].root!=='string'||!path.isAbsolute(matches[0].root))return fixedError();
 const cwd=options.sourceCwd??matches[0].root;if(typeof cwd!=='string'||!path.isAbsolute(cwd)||/[\p{Cc}\p{Cf}]/u.test(cwd))return fixedError();
 const sources:{file:string;sessionId:string;selected:string;stat:Awaited<ReturnType<typeof openNativeLocalFile>>['stat'];handle:Awaited<ReturnType<typeof openNativeLocalFile>>['file']}[]=[];let selectedBytes=0;
 try{for(const input of options.inputs){const selected=await openNativeLocalFile(input.file,NATIVE_IMPORT_LIMITS.fileBytes,1);sources.push({...input,selected:selected.physical,stat:selected.stat,handle:selected.file});selectedBytes+=Number(selected.stat.size);if(selectedBytes>NATIVE_IMPORT_LIMITS.totalBytes)return fixedError();}
 await nativeLocalDirectory(options.out,true);
 await mkdir(options.out,{recursive:true});await nativeLocalDirectory(options.out);const outputRoot=await realpath(options.out),run=path.join(outputRoot,'native-'+randomUUID());await mkdir(run);const runRoot=await realpath(run),within=(name:string)=>{const resolved=path.resolve(runRoot,name);if(!resolved.startsWith(runRoot+path.sep))return fixedError();return resolved;};await mkdir(within('code'));await mkdir(within('reports'));
 const bundle=await nativeImportCode(options.root),code=[];for(const [i,file]of bundle.files.entries()){const name=`code/${i}-${path.basename(file.path)}`;await writeFile(within(name),file.bytes,{flag:'wx'});code.push({path:file.path,archive:name,sha256:sha(file.bytes),bytes:file.bytes.length,indexMode:file.indexMode,indexBlobSha:file.indexBlobSha});}
 const codeEvidence={edges:bundle.edges,builtins:bundle.builtins,external:bundle.external,runtime:bundle.runtime,packageLock:{path:'yarn.lock',sha256:code.find(c=>c.path==='yarn.lock')!.sha256},packageManifest:{path:'package.json',sha256:code.find(c=>c.path==='package.json')!.sha256},assurance:'local-static-import-closure-and-declared-runtime-evidence-not-complete-runtime-or-source-authentication'};
 const codeHash=sha(JSON.stringify({code:code.map(c=>[c.path,c.sha256,c.indexMode,c.indexBlobSha]),...codeEvidence})),registryHash=sha(registryBytes),externalInputs:any[]=[],outputs:{path:string;sha256:string;bytes:number}[]=[],seenFiles=new Set<string>();let allEvents=0,totalRead=0;
 const importedAt=new Date().toISOString();
 for(const [sourceIndex,source]of sources.entries()){
  const stats={lines:0,blank:0,malformed:0,invalidUtf8:0,oversizedLines:0,noFinalLf:0,ignoredRecords:0,normalizationRejected:0,unsupportedEvents:0,events:0,unavailableFrames:0,stateLimit:0,unprocessedRecordsAfterLimit:0,unprocessedEventsAfterLimit:0,scopeMismatch:0};
  const sessionId=options.provider==='claude'?`claude:${source.sessionId}`:source.sessionId,scope:ReplayScope={projectId:options.projectId,sessionId,provider:options.provider,fromSeq:1,throughSeq:NATIVE_IMPORT_LIMITS.events};
  const base=():Session=>({id:sessionId,projectId:options.projectId,provider:options.provider,checkout:cwd,version:'manual-native-import-v1',phase:'unknown',activity:'neutral',summary:'',lastEventAt:importedAt,lastObservedAt:importedAt,activeTools:{},historyLimited:true});
  let state=base(),known=false,bound=false,reason:ImportedPoint['reason']='no-confirmed-start',frames:ImportedPoint[]=[],parts:string[]=[],partIndex=0,eventSeq=0,chunkContinuation=false;
  const point=(position:number,row?:{seq:number;event:Observation}):ImportedPoint=>{const value=replayProjectionFrame(state,position,row);return {...value,phase:known?value.phase:null,activity:known?value.activity:null,pendingToolCount:known?value.pendingToolCount:null,lastOutcome:known?value.lastOutcome:null,stage:known?value.stage:null,projection:known?'logical':'unavailable',reason:known?(position===0&&chunkContinuation?'carried-prefix':'bounded-projection'):reason};};
  const unconfirm=(why:ImportedPoint['reason'])=>{known=false;reason=why;state=base();};
  const flush=async()=>{if(frames.length<2)return;const name=`reports/input-${sourceIndex+1}-part-${++partIndex}.partial.json`;await writeFile(within(name),JSON.stringify({frames,continuation:chunkContinuation}),{flag:'wx'});parts.push(name);frames=[];chunkContinuation=true;};
  const accept=async(e:Observation)=>{
   if(!kinds.has(e.kind)||!utc(e.occurredAt)||!utc(e.observedAt)||!activities.has(e.activity??'')){stats.unsupportedEvents++;if(!['usage.observed','quota.exceeded','session.observed'].includes(e.kind))unconfirm('unsupported-record');return;}
   if(allEvents>=NATIVE_IMPORT_LIMITS.events){stats.unprocessedEventsAfterLimit++;return;}allEvents++;eventSeq++;stats.events++;
   if(!frames.length)frames=[point(0)];
   try{const clean=replayProjectionEvent(scope,e);if(clean.kind==='turn.started'){if(!known)state={...base(),lastEventAt:clean.occurredAt,lastObservedAt:clean.observedAt};known=true;reason='no-confirmed-start';}
    if(known&&clean.kind==='tool.started'&&clean.toolId&&!Object.hasOwn(state.activeTools,clean.toolId)&&Object.keys(state.activeTools).length>=NATIVE_IMPORT_LIMITS.activeTools){stats.stateLimit++;known=false;reason='state-limit';state=base();}
    if(known)state=reduce(state,clean);
   }catch{known=false;reason='unsupported-identity';state=base();}
   if(!known)stats.unavailableFrames++;
   const metadata:Observation={key:e.key,sessionId,projectId:options.projectId,kind:e.kind,occurredAt:e.occurredAt,observedAt:e.observedAt,activity:e.activity,summary:'',evidence:{source:e.evidence.source,file:'',lineOffset:0,historical:true}};
   const shown=point(frames.length,{seq:eventSeq,event:metadata});if(e.activity&&(known||e.kind==='tool.started'))shown.activityHint=e.activity;if(['succeeded','failed','unknown'].includes(e.outcome??''))shown.outcomeHint=e.outcome;frames.push(shown);if(frames.length===1001)await flush();if(eventSeq%NATIVE_IMPORT_LIMITS.batch===0)await yieldToIO();
  };
  const consume=async(line:Buffer,offset:number)=>{
   stats.lines++;if(!line.length){stats.blank++;return;}if(stats.lines>NATIVE_IMPORT_LIMITS.lines||allEvents>=NATIVE_IMPORT_LIMITS.events){stats.unprocessedRecordsAfterLimit++;return;}if(!isUtf8(line)){stats.invalidUtf8++;unconfirm('unparsed-record');return;}let record:any;try{record=JSON.parse(line.toString('utf8').replace(stats.lines===1?/^\uFEFF/:/$^/,''));}catch{stats.malformed++;unconfirm('unparsed-record');return;}if(!object(record)){stats.malformed++;unconfirm('unparsed-record');return;}
   if(record.isMeta||record.isCompactSummary||record.isVisibleInTranscriptOnly||record.payload?.isMeta||record.payload?.isCompactSummary||record.payload?.isVisibleInTranscriptOnly){stats.ignoredRecords++;return;}
   if(options.provider==='codex'&&(record.session_id!==undefined&&record.session_id!==source.sessionId||record.type==='turn_context'&&record.payload?.cwd!==undefined&&(typeof record.payload.cwd!=='string'||canonical(record.payload.cwd)!==canonical(cwd)))){stats.scopeMismatch++;return;}
   if(options.provider==='codex'&&record.type==='session_meta'){
    if(!object(record.payload)||record.payload.id!==source.sessionId||typeof record.payload.cwd!=='string'||canonical(record.payload.cwd)!==canonical(cwd)||record.payload.provider==='claude'){stats.scopeMismatch++;return;}bound=true;
   }else if(options.provider==='claude'){
    if(record.sessionId!==undefined&&record.sessionId!==source.sessionId||record.cwd!==undefined&&(typeof record.cwd!=='string'||canonical(record.cwd)!==canonical(cwd))){stats.scopeMismatch++;return;}
    if(record.sessionId===source.sessionId&&typeof record.cwd==='string')bound=true;
   }
   if(!bound||stats.scopeMismatch){stats.ignoredRecords++;return;}if(record.type!=='session_meta'&&(typeof record.timestamp!=='string'||record.timestamp.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(record.timestamp)||!/(?:Z|[+-]\d{2}:\d{2})$/.test(record.timestamp)||!Number.isFinite(Date.parse(record.timestamp)))){stats.normalizationRejected++;unconfirm('unsupported-record');return;}if(Array.isArray(record.message?.content)&&record.message.content.length>200){stats.normalizationRejected++;unconfirm('unsupported-record');return;}
   let events:Observation[];try{const context={session:state,key:`native-${sourceIndex}-${offset}`,file:'manual-native-input',offset,historical:true};events=options.provider==='claude'?normalizeClaude(record,context):[normalize(record,context)].filter((e):e is Observation=>!!e);}catch{stats.normalizationRejected++;unconfirm('unsupported-record');return;}
   if(!events.length){stats.ignoredRecords++;const noop=options.provider==='codex'&&(record.type==='session_meta'||record.type==='turn_context'||record.type==='response_item'&&['message','reasoning'].includes(record.payload?.type));if(!noop)unconfirm('unsupported-record');return;}for(const event of events)await accept(event);
  };
  const file=source.handle,digest=createHash('sha256');let bytes=0,pending=Buffer.alloc(0),skipping=false,lineStart=0,stable=false;
  try{const opened=await file.stat({bigint:true});if(opened.size!==source.stat.size||opened.mtimeNs!==source.stat.mtimeNs||opened.ctimeNs!==source.stat.ctimeNs||opened.dev!==source.stat.dev||opened.ino!==source.stat.ino||opened.birthtimeNs!==source.stat.birthtimeNs)return fixedError();const buffer=Buffer.alloc(64*1024);
   while(true){const read=await file.read(buffer,0,buffer.length,bytes);if(!read.bytesRead)break;if(bytes+read.bytesRead>NATIVE_IMPORT_LIMITS.fileBytes||totalRead+read.bytesRead>NATIVE_IMPORT_LIMITS.totalBytes)return fixedError();totalRead+=read.bytesRead;const chunk=buffer.subarray(0,read.bytesRead);digest.update(chunk);const start=bytes-pending.length,all=Buffer.concat([pending,chunk]);bytes+=read.bytesRead;let cursor=0,end:number;
    while((end=all.indexOf(10,cursor))>=0){const row=all.subarray(cursor,end);if(skipping||row.length>NATIVE_IMPORT_LIMITS.lineBytes){stats.lines++;stats.oversizedLines++;unconfirm('unparsed-record');}else await consume(row,lineStart);skipping=false;cursor=end+1;lineStart=start+cursor;}
    pending=Buffer.from(all.subarray(cursor));if(pending.length>NATIVE_IMPORT_LIMITS.lineBytes){pending=Buffer.alloc(0);skipping=true;}
   }
   if(pending.length||skipping){stats.noFinalLf++;if(skipping){stats.lines++;stats.oversizedLines++;unconfirm('unparsed-record');}else await consume(pending,lineStart);}const after=await file.stat({bigint:true});stable=after.dev===source.stat.dev&&after.ino===source.stat.ino&&after.birthtimeNs===source.stat.birthtimeNs&&after.size===source.stat.size&&after.mtimeNs===source.stat.mtimeNs&&after.ctimeNs===opened.ctimeNs&&bytes===Number(source.stat.size);
  }finally{await file.close();}
  const sourceHash=digest.digest('hex');await flush();const duplicate=seenFiles.has(sourceHash),admissible=stable&&bound&&!stats.scopeMismatch;const accepted=admissible&&!duplicate;if(admissible)seenFiles.add(sourceHash);
  externalInputs.push({index:sourceIndex+1,kind:'hash-only-external-native-jsonl',sha256:sourceHash,bytes,stable,digestBasis:stable?'stable-read-byte-stream':'unstable-read-byte-stream',duplicate,sessionClaimHash:sha(source.sessionId),mapping:options.sourceCwd?'explicit-source-path-declaration':'registered-path-match',formatMatched:bound&&!stats.scopeMismatch,coverage:stats});
  for(const [index,partial]of parts.entries()){
   if(accepted){const data=JSON.parse(await readFile(within(partial),'utf8')),chunk:NativeReplayChunk={schema:'ybh-native-replay-chunk/v1',provider:options.provider,projectId:options.projectId,sessionId,generatedAt:importedAt,partial:true,source:{sha256:sourceHash,bytes,registryHash,codeHash,index:sourceIndex+1,assurance:'selected-bytes-not-authenticated',receiptBasis:'conversion-time-original-unknown',coverage:stats},chunk:{index:index+1,continuation:data.continuation,eventCount:data.frames.length-1},frames:data.frames};const value=JSON.stringify(chunk),name=partial.replace('.partial.json','.json');if(Buffer.byteLength(value)>1024*1024)return fixedError();await writeFile(within(name),value,{flag:'wx'});outputs.push({path:name,sha256:sha(value),bytes:Buffer.byteLength(value)});}await unlink(within(partial));
  }
 }
 const manifest={schema:'ybh-native-history-staging/v1',generatedAt:importedAt,status:outputs.length?'converted-with-declared-coverage':'no-importable-metadata',assurance:'format-conversion-not-source-or-execution-authentication',invocation:{redacted:true,basis:'selected-count-and-mode-not-original-argv',command:['import-native-history','--provider',options.provider,'--project',options.projectId,'--selected-input-count',String(options.inputs.length),'--paths','omitted']},inputsPolicy:{native:'hash-only-external',code:'allowlisted-public-source-only',paths:'omitted',rawArgv:'not-recorded'},registry:{sha256:registryHash,contentsArchived:false},code,codeEvidence,externalInputs,outputs,limits:NATIVE_IMPORT_LIMITS};await writeFile(within('manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx'});return {run,manifest};
 }finally{await Promise.all(sources.map(source=>source.handle.close().catch(()=>{})));}
}
