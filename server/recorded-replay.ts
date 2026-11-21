import {createHash} from 'node:crypto';
import {reduce} from './normalize.ts';
import {stageLabels,type Activity,type Observation,type Session,type WorkStage} from '../shared/contracts.ts';
export const REPLAY_RECORD_LIMIT=1000,REPLAY_VERSION=1;
export interface ReplayScope {projectId:string;sessionId:string;provider:'codex'|'claude';fromSeq:number;throughSeq:number}
export interface ReplayRow {seq:number;event:unknown}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
const opaque=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&!/[\p{Cc}\p{Cf}]/u.test(v);
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const activities=new Set(['reading','editing','executing','searching','planning','input','neutral']);
const stateKinds=new Set(['turn.started','turn.returned','turn.interrupted','tool.started','tool.completed']);
const noOpKinds=new Set(['agent.progress','permission.requested','session.ended']);
export class ReplayError extends Error {constructor(){super('보관 기록의 범위·출처·턴 경계를 확인하지 못해 재계산하지 않았습니다.');}}
function fail():never{throw new ReplayError();}
export function validReplayScope(value:unknown):value is ReplayScope {return object(value)&&opaque(value.projectId)&&opaque(value.sessionId)&&!value.sessionId.startsWith('work:')&&(value.provider==='codex'||value.provider==='claude')&&integer(value.fromSeq,1)&&integer(value.throughSeq,value.fromSeq);}
/** Server-private reducer inputs shared by live replay and explicit native import. Never export these IDs. */
export function replayProjectionEvent(scope:ReplayScope,value:unknown):Observation{
 if(!validReplayScope(scope)||!object(value))fail();const e=value;
 if(e.projectId!==scope.projectId||e.sessionId!==scope.sessionId||!opaque(e.key)||!utc(e.occurredAt)||!utc(e.observedAt)||!object(e.evidence)||typeof e.evidence.historical!=='boolean'||typeof e.kind!=='string'||!activities.has(e.activity as string))fail();
 const state=stateKinds.has(e.kind),hook=e.kind==='permission.requested'||e.kind==='session.ended';if(!state&&!noOpKinds.has(e.kind))fail();if(e.evidence.source!==(hook?'hook':scope.provider==='claude'?'claude':'rollout'))fail();
 if(state&&!opaque(e.turnId)||e.kind.startsWith('tool.')&&!opaque(e.toolId)||e.tool!==undefined&&typeof e.tool!=='string'||e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome as string))fail();
 if(e.detail!==undefined&&!object(e.detail))fail();const stage=object(e.detail)?e.detail.stage:undefined;if(stage!==undefined&&(typeof stage!=='string'||!Object.hasOwn(stageLabels,stage)))fail();
 return {key:e.key,projectId:scope.projectId,sessionId:scope.sessionId,occurredAt:e.occurredAt,observedAt:e.observedAt,kind:e.kind as Observation['kind'],activity:e.activity as Activity,summary:'',...(state?{turnId:e.turnId as string}:{}),...(e.kind.startsWith('tool.')?{toolId:e.toolId as string}:{}),...(e.tool==='exec'?{tool:'exec'}:{}),...(e.outcome!==undefined?{outcome:e.outcome as Observation['outcome']}:{}),...(stage!==undefined?{detail:{label:'',targets:[],stage:stage as WorkStage}}:{}),evidence:{source:e.evidence.source as Observation['evidence']['source'],file:'',lineOffset:0,historical:e.evidence.historical}};
}
export function replayProjectionFrame(state:Session,position:number,source?:{seq:number;event:Observation}){return {position,seq:source?.seq??null,eventKind:source?.event.kind??null,occurredAt:source?.event.occurredAt??null,observedAt:source?.event.observedAt??null,originalHistorical:source?.event.evidence.historical??null,phase:state.phase,activity:state.activity,pendingToolCount:Object.keys(state.activeTools).length,lastOutcome:state.lastOutcome??'not-recorded',stage:state.stage?.stage??'unknown'};}
/** Bounded metadata projection only. No original text, file, target, or opaque ID leaves this function. */
export function recordedReplay(scope:ReplayScope,rows:readonly ReplayRow[],position:number,captureFrames=false){
 if(!validReplayScope(scope)||!Array.isArray(rows)||!integer(rows.length,1)||rows.length>REPLAY_RECORD_LIMIT||!integer(position)||position>rows.length)fail();
 let previous=scope.fromSeq-1;const keys=new Set<string>();
 const events=rows.map(row=>{if(!object(row)||!integer(row.seq,scope.fromSeq)||row.seq>scope.throughSeq||row.seq<=previous||!object(row.event)||!opaque(row.event.key)||keys.has(row.event.key))fail();previous=row.seq;keys.add(row.event.key);return {seq:row.seq,event:replayProjectionEvent(scope,row.event)};});
 if(events[0].seq!==scope.fromSeq||events[0].event.kind!=='turn.started')fail();
 let state:Session={id:scope.sessionId,projectId:scope.projectId,provider:scope.provider,checkout:'',version:'recorded-replay-v1',phase:'unknown',activity:'neutral',summary:'',lastEventAt:events[0].event.occurredAt,lastObservedAt:events[0].event.observedAt,activeTools:{},historyLimited:true};
 const frame=(position:number)=>replayProjectionFrame(state,position,position?events[position-1]:undefined),frames=[frame(0)];
 for(const [index,row]of events.slice(0,position).entries()){state=reduce(state,row.event);if(captureFrames)frames.push(frame(index+1));}
 return {...(captureFrames?{frames}:{}),version:REPLAY_VERSION,inputDigest:createHash('sha256').update(JSON.stringify({scope:{projectId:scope.projectId,sessionId:scope.sessionId,provider:scope.provider,fromSeq:scope.fromSeq,throughSeq:scope.throughSeq},events})).digest('hex'),recordCount:events.length,sourceWindow:{fromSeq:scope.fromSeq,throughSeq:scope.throughSeq,minOccurredAt:events.map(r=>r.event.occurredAt).sort()[0],maxOccurredAt:events.map(r=>r.event.occurredAt).sort().at(-1),order:'stored-seq'},position,seq:position?events[position-1].seq:null,phase:state.phase,activity:state.activity,pendingToolCount:Object.keys(state.activeTools).length,lastOutcome:state.lastOutcome??'not-recorded',stage:state.stage?.stage??'unknown',turnIdentityRecorded:!!state.turnId,originalHistorical:position?events[position-1].event.evidence.historical:null,partial:true,meaning:'보관된 제한 기록의 저장 순번별 논리 재계산 · 현재/실제 과거 상태 인증 아님'};
}
