import {HISTORY_IMPORT_LIMITS as limits,type ImportedPoint,type ImportedReplayCopy} from '../shared/history-import.ts';
import {readReplayReport} from './history-workbench-state.ts';

const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k));
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._:-]{1,207}$/.test(v);
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const number=(v:unknown,max=Number.MAX_SAFE_INTEGER):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
const activities=['reading','editing','executing','searching','planning','input','neutral'];
const kinds=['session.observed','turn.started','turn.returned','turn.interrupted','tool.started','tool.completed','agent.progress','permission.requested','session.ended'];
const stages=['planning','research','implementation','production','review','testing','integration','reporting','unknown'];
const reasons=['bounded-projection','carried-prefix','no-confirmed-start','unsupported-identity','state-limit','unparsed-record','unsupported-record'];
const fail=()=>{throw Error('선택 사본의 메타데이터 형식·상한을 확인하지 못했습니다. native JSONL은 변환 CLI로 먼저 정제하세요.');};
const pointKeys=['position','seq','eventKind','occurredAt','observedAt','originalHistorical','phase','activity','pendingToolCount','lastOutcome','stage','projection','reason','activityHint','outcomeHint'];
function point(value:unknown,index:number,previous:number,continuation:boolean):ImportedPoint{
 if(!object(value)||!keys(value,pointKeys)||value.position!==index||!['logical','unavailable'].includes(value.projection)||!reasons.includes(value.reason))return fail();
 if(index===0){if([value.seq,value.eventKind,value.occurredAt,value.observedAt,value.originalHistorical].some(v=>v!==null))return fail();}
 else if(!number(value.seq)||value.seq<=previous||!kinds.includes(value.eventKind)||!utc(value.occurredAt)||!utc(value.observedAt)||value.originalHistorical!==true)return fail();
 if(value.projection==='unavailable'){if([value.phase,value.activity,value.pendingToolCount,value.lastOutcome,value.stage].some(v=>v!==null)||['bounded-projection','carried-prefix'].includes(value.reason))return fail();}
 else if(!['unknown','active','returned','interrupted'].includes(value.phase)||!activities.includes(value.activity)||!number(value.pendingToolCount,1000)||!['succeeded','failed','unknown','not-recorded'].includes(value.lastOutcome)||!stages.includes(value.stage)||value.reason!==(index===0&&continuation?'carried-prefix':'bounded-projection'))return fail();
 if(index===0&&!continuation&&value.projection!=='unavailable')return fail();
 if(value.activityHint!==undefined&&!activities.includes(value.activityHint)||value.outcomeHint!==undefined&&!['succeeded','failed','unknown'].includes(value.outcomeHint))return fail();
 return {position:index,seq:value.seq,eventKind:value.eventKind,occurredAt:value.occurredAt,observedAt:value.observedAt,originalHistorical:value.originalHistorical,phase:value.phase,activity:value.activity,pendingToolCount:value.pendingToolCount,lastOutcome:value.lastOutcome,stage:value.stage,projection:value.projection,reason:value.reason,...(value.activityHint!==undefined?{activityHint:value.activityHint}:{}),...(value.outcomeHint!==undefined?{outcomeHint:value.outcomeHint}:{})};
}
export function readImportedReplay(value:unknown):ImportedReplayCopy{
 if(!object(value)||!id(value.projectId)||!id(value.sessionId)||!['codex','claude'].includes(value.provider)||!utc(value.generatedAt)||value.partial!==true)return fail();
 if(value.schema==='ybh-native-replay-chunk/v1'){
  if(!keys(value,['schema','provider','projectId','sessionId','generatedAt','partial','source','chunk','frames'])||!object(value.source)||!keys(value.source,['sha256','bytes','registryHash','codeHash','index','assurance','receiptBasis','coverage'])||![value.source.sha256,value.source.registryHash,value.source.codeHash].every(hash)||!number(value.source.bytes,64*1024*1024)||!number(value.source.index,20)||value.source.index<1||value.source.assurance!=='selected-bytes-not-authenticated'||value.source.receiptBasis!=='conversion-time-original-unknown'||!object(value.source.coverage))return fail();
  const coverageKeys=['lines','blank','malformed','invalidUtf8','oversizedLines','noFinalLf','ignoredRecords','normalizationRejected','unsupportedEvents','events','unavailableFrames','stateLimit','unprocessedRecordsAfterLimit','unprocessedEventsAfterLimit','scopeMismatch'];
  if(!keys(value.source.coverage,coverageKeys)||coverageKeys.some(k=>!number(value.source.coverage[k]))||!object(value.chunk)||!keys(value.chunk,['index','continuation','eventCount'])||!number(value.chunk.index,64)||value.chunk.index<1||typeof value.chunk.continuation!=='boolean'||value.chunk.continuation!==(value.chunk.index>1)||!number(value.chunk.eventCount,1000)||value.chunk.eventCount<1||!Array.isArray(value.frames)||value.frames.length!==value.chunk.eventCount+1)return fail();
  const coverage=value.source.coverage,firstSeq=(value.chunk.index-1)*1000;if(coverage.events>64000||coverage.events<firstSeq+value.chunk.eventCount||coverage.unavailableFrames>coverage.events||coverage.stateLimit>coverage.events||coverage.scopeMismatch!==0||value.chunk.eventCount!==Math.min(1000,coverage.events-firstSeq))return fail();
  let previous=0;const frames=value.frames.map((v:unknown,index:number)=>{const clean=point(v,index,previous,value.chunk.continuation);if(clean.seq!==null){if(clean.seq!==firstSeq+index)return fail();previous=clean.seq;}return clean;});
  const times=frames.flatMap(f=>f.occurredAt?[f.occurredAt]:[]).sort();
  return {id:'',provider:value.provider,projectId:value.projectId,sessionId:value.sessionId,from:times[0],to:times.at(-1)!,generatedAt:value.generatedAt,sourceVersion:value.source.registryHash,inputDigest:value.source.sha256,recordCount:frames.length-1,kind:'native-conversion-claim',frames,partial:true,assurance:'file-shape-only-not-authenticated',native:{bytes:value.source.bytes,registryHash:value.source.registryHash,codeHash:value.source.codeHash,inputIndex:value.source.index,chunkIndex:value.chunk.index,continuation:value.chunk.continuation,coverage:Object.fromEntries(coverageKeys.map(k=>[k,value.source.coverage[k]])) as any}};
 }
 if(!keys(value,['version','sourceVersion','generatedAt','projectId','sessionId','provider','from','to','inputDigest','recordCount','frames','partial','meaning'])||!hash(value.sourceVersion)||!utc(value.from)||!utc(value.to)||value.from>value.to||!Array.isArray(value.frames)||value.frames.some((v:unknown)=>!object(v)||!keys(v,pointKeys.filter(k=>!['projection','reason','activityHint','outcomeHint'].includes(k)))))return fail();
 const report=readReplayReport(value,{projectId:value.projectId,sessionId:value.sessionId,provider:value.provider,from:value.from,to:value.to,expectedVersion:value.sourceVersion});
 if(!report.recordCount||report.frames[0].phase!=='unknown'||report.frames[0].pendingToolCount!==0||report.frames[1].eventKind!=='turn.started'||report.frames.slice(1).some((f,i)=>(f.seq??0)<=0||i>0&&(f.seq??0)<=(report.frames[i].seq??0)||(f.occurredAt??'')<report.from||(f.occurredAt??'')>report.to))return fail();
 return {id:'',provider:report.provider,projectId:report.projectId,sessionId:report.sessionId,from:report.from,to:report.to,generatedAt:report.generatedAt,sourceVersion:report.sourceVersion,inputDigest:report.inputDigest,recordCount:report.recordCount,kind:'app-replay-claim',frames:report.frames.map(f=>({...f,projection:'logical',reason:'bounded-projection'})),partial:true,assurance:'file-shape-only-not-authenticated'};
}
export interface ImportFile {size:number;arrayBuffer():Promise<ArrayBuffer>}
export async function readReplayCopies(files:ImportFile[],signal:AbortSignal,onProgress:(done:number,total:number)=>void=()=>{}):Promise<{copies:ImportedReplayCopy[];duplicates:number}> {
 if(!files.length||files.length>limits.files||files.some(f=>f.size<1||f.size>limits.fileBytes)||files.reduce((n,f)=>n+f.size,0)>limits.totalBytes)return fail();
 const copies:ImportedReplayCopy[]=[],seen=new Set<string>();let bytes=0,events=0,duplicates=0;
 for(const [index,file]of files.entries()){
  signal.throwIfAborted();const input=await file.arrayBuffer();signal.throwIfAborted();if(input.byteLength!==file.size||input.byteLength>limits.fileBytes)return fail();
  const content=new TextDecoder('utf-8',{fatal:true}).decode(input),parsed=JSON.parse(content),copy=readImportedReplay(parsed);signal.throwIfAborted();
  const hashBytes=await crypto.subtle.digest('SHA-256',input),digest=Array.from(new Uint8Array(hashBytes),b=>b.toString(16).padStart(2,'0')).join('');signal.throwIfAborted();
  if(seen.has(digest))duplicates++;else{seen.add(digest);copy.id=digest;bytes+=new TextEncoder().encode(JSON.stringify(copy)).byteLength;events+=copy.recordCount;if(bytes>limits.normalizedBytes||events>limits.events)return fail();copies.push(copy);}
  onProgress(index+1,files.length);await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 return {copies,duplicates};
}
