import type {recordedReplayTimeline} from '../server/recorded-replay.ts';
export type ImportedReplay=ReturnType<typeof recordedReplayTimeline>;
export const REPLAY_IMPORT_BYTES=1024*1024;
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER):v is number=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const fields=(v:Record<string,any>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const kinds=new Set(['turn.started','turn.returned','turn.interrupted','tool.started','tool.completed','agent.progress','permission.requested','session.ended']);
const phases=new Set(['unknown','active','returned','interrupted']),activities=new Set(['reading','editing','executing','searching','planning','input','neutral']),stages=new Set(['planning','research','implementation','production','review','testing','integration','reporting','unknown']);
const meaning='보관된 제한 기록의 저장 순번별 논리 재계산 · 현재/실제 과거 상태 인증 아님';
function fail():never{throw Error('지원하는 재생 JSON의 크기·버전·범위·상태 형식을 확인하지 못했습니다.');}
/** Validates shape only, not the digest, historical baseline or imported calculation. No raw value is displayed. */
export function importReplay(text:unknown):ImportedReplay{
 if(typeof text!=='string'||!text.length||new TextEncoder().encode(text).length>REPLAY_IMPORT_BYTES)fail();let v:Record<string,any>;try{v=JSON.parse(text);}catch{fail();}
 if(!object(v)||!fields(v,['version','exportVersion','inputDigest','recordCount','sourceWindow','partial','meaning','states'])||v.version!==1||v.exportVersion!==1||v.partial!==true||v.meaning!==meaning||typeof v.inputDigest!=='string'||! /^[a-f0-9]{64}$/.test(v.inputDigest)||!integer(v.recordCount,1,1000)||!Array.isArray(v.states)||v.states.length!==v.recordCount+1)fail();
 const w=v.sourceWindow;if(!object(w)||!fields(w,['fromSeq','throughSeq','minOccurredAt','maxOccurredAt','order'])||!integer(w.fromSeq,1)||!integer(w.throughSeq,w.fromSeq)||!utc(w.minOccurredAt)||!utc(w.maxOccurredAt)||w.minOccurredAt>w.maxOccurredAt||w.order!=='stored-seq')fail();
 let seq=w.fromSeq-1,min='',max='';const states=v.states.map((s:any,i:number)=>{
  if(!object(s)||!fields(s,['position','seq','eventKind','occurredAt','observedAt','phase','activity','pendingToolCount','lastOutcome','stage','turnIdentityRecorded','originalHistorical'])||s.position!==i||!phases.has(s.phase)||!activities.has(s.activity)||!stages.has(s.stage)||!integer(s.pendingToolCount,0,1000)||!['succeeded','failed','unknown','not-recorded'].includes(s.lastOutcome)||typeof s.turnIdentityRecorded!=='boolean')fail();
  if(i===0){if(s.seq!==null||s.eventKind!==null||s.occurredAt!==null||s.observedAt!==null||s.phase!=='unknown'||s.activity!=='neutral'||s.pendingToolCount!==0||s.lastOutcome!=='not-recorded'||s.stage!=='unknown'||s.turnIdentityRecorded!==false||s.originalHistorical!==null)fail();}
  else {if(!integer(s.seq,w.fromSeq,w.throughSeq)||s.seq<=seq||!kinds.has(s.eventKind)||!utc(s.occurredAt)||!utc(s.observedAt)||typeof s.originalHistorical!=='boolean'||i===1&&(s.seq!==w.fromSeq||s.eventKind!=='turn.started'))fail();seq=s.seq;if(!min||s.occurredAt<min)min=s.occurredAt;if(!max||s.occurredAt>max)max=s.occurredAt;}
  return {position:i,seq:s.seq,eventKind:s.eventKind,occurredAt:s.occurredAt,observedAt:s.observedAt,phase:s.phase,activity:s.activity,pendingToolCount:s.pendingToolCount,lastOutcome:s.lastOutcome,stage:s.stage,turnIdentityRecorded:s.turnIdentityRecorded,originalHistorical:s.originalHistorical};
 });if(min!==w.minOccurredAt||max!==w.maxOccurredAt)fail();
 return {version:1,exportVersion:1,inputDigest:v.inputDigest,recordCount:v.recordCount,sourceWindow:{fromSeq:w.fromSeq,throughSeq:w.throughSeq,minOccurredAt:w.minOccurredAt,maxOccurredAt:w.maxOccurredAt,order:'stored-seq'},partial:true,meaning,states};
}
export function replayPosition(value:unknown,count:number):number|null{return integer(count,1,1000)&&integer(value,0,count)?value:null;}
