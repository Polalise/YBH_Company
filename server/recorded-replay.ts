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
/** Bounded metadata projection only. No original text, file, target, or opaque ID leaves this function. */
function prepareReplay(scope:ReplayScope,rows:readonly ReplayRow[]){
 if(!validReplayScope(scope)||!Array.isArray(rows)||!integer(rows.length,1)||rows.length>REPLAY_RECORD_LIMIT)fail();
 let previous=scope.fromSeq-1;const keys=new Set<string>();
 const events=rows.map(row=>{if(!object(row)||!integer(row.seq,scope.fromSeq)||row.seq>scope.throughSeq||row.seq<=previous||!object(row.event))fail();previous=row.seq;const e=row.event;
  if(e.projectId!==scope.projectId||e.sessionId!==scope.sessionId||!opaque(e.key)||keys.has(e.key)||!utc(e.occurredAt)||!utc(e.observedAt)||!object(e.evidence)||typeof e.evidence.historical!=='boolean'||typeof e.kind!=='string'||!activities.has(e.activity as string))fail();keys.add(e.key);
  const state=stateKinds.has(e.kind),hook=e.kind==='permission.requested'||e.kind==='session.ended';if(!state&&!noOpKinds.has(e.kind))fail();if(e.evidence.source!==(hook?'hook':scope.provider==='claude'?'claude':'rollout'))fail();
  if(state&&!opaque(e.turnId)||e.kind.startsWith('tool.')&&!opaque(e.toolId)||e.tool!==undefined&&typeof e.tool!=='string'||e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome as string))fail();
  if(e.detail!==undefined&&!object(e.detail))fail();const stage=object(e.detail)?e.detail.stage:undefined;if(stage!==undefined&&(typeof stage!=='string'||!Object.hasOwn(stageLabels,stage)))fail();
  // Preserve only reducer inputs that can affect the reported logical fields.
  const event:Observation={key:e.key,projectId:scope.projectId,sessionId:scope.sessionId,occurredAt:e.occurredAt,observedAt:e.observedAt,kind:e.kind as Observation['kind'],activity:e.activity as Activity,summary:'',...(state?{turnId:e.turnId as string}:{}),...(e.kind.startsWith('tool.')?{toolId:e.toolId as string}:{}),...(e.tool==='exec'?{tool:'exec'}:{}),...(e.outcome!==undefined?{outcome:e.outcome as Observation['outcome']}:{}),...(stage!==undefined?{detail:{label:'',targets:[],stage:stage as WorkStage}}:{}),evidence:{source:e.evidence.source as Observation['evidence']['source'],file:'',lineOffset:0,historical:e.evidence.historical}};return {seq:row.seq,event};
 });
 if(events[0].seq!==scope.fromSeq||events[0].event.kind!=='turn.started')fail();
 let state:Session={id:scope.sessionId,projectId:scope.projectId,provider:scope.provider,checkout:'',version:'recorded-replay-v1',phase:'unknown',activity:'neutral',summary:'',lastEventAt:events[0].event.occurredAt,lastObservedAt:events[0].event.observedAt,activeTools:{},historyLimited:true};
 const inputDigest=createHash('sha256').update(JSON.stringify({scope:{projectId:scope.projectId,sessionId:scope.sessionId,provider:scope.provider,fromSeq:scope.fromSeq,throughSeq:scope.throughSeq},events})).digest('hex');
 const times=events.map(r=>r.event.occurredAt).sort();
 const sourceWindow={fromSeq:scope.fromSeq,throughSeq:scope.throughSeq,minOccurredAt:times[0],maxOccurredAt:times.at(-1),order:'stored-seq'};
 const snapshot=(position:number)=>({version:REPLAY_VERSION,inputDigest:inputDigest,recordCount:events.length,sourceWindow:sourceWindow,position,seq:position?events[position-1].seq:null,phase:state.phase,activity:state.activity,pendingToolCount:Object.keys(state.activeTools).length,lastOutcome:state.lastOutcome??'not-recorded',stage:state.stage?.stage??'unknown',turnIdentityRecorded:!!state.turnId,originalHistorical:position?events[position-1].event.evidence.historical:null,partial:true,meaning:'보관된 제한 기록의 저장 순번별 논리 재계산 · 현재/실제 과거 상태 인증 아님'});
 return {events,snapshot,advance:(event:Observation)=>{state=reduce(state,event);}};
}
export function recordedReplay(scope:ReplayScope,rows:readonly ReplayRow[],position:number){
 if(!integer(position)||!Array.isArray(rows)||position>rows.length)fail();
 const replay=prepareReplay(scope,rows);
 for(const row of replay.events.slice(0,position))replay.advance(row.event);
 return replay.snapshot(position);
}
/** One validated input and one reducer pass; position0 is an unknown partial baseline. */
export function recordedReplayTimeline(scope:ReplayScope,rows:readonly ReplayRow[]){
 const replay=prepareReplay(scope,rows),first=replay.snapshot(0);
 const point=(position:number)=>{const s=replay.snapshot(position),e=position?replay.events[position-1].event:null;return {position:s.position,seq:s.seq,eventKind:e?.kind??null,occurredAt:e?.occurredAt??null,observedAt:e?.observedAt??null,phase:s.phase,activity:s.activity,pendingToolCount:s.pendingToolCount,lastOutcome:s.lastOutcome,stage:s.stage,turnIdentityRecorded:s.turnIdentityRecorded,originalHistorical:s.originalHistorical};};
 const states=[point(0)];for(const [i,row]of replay.events.entries()){replay.advance(row.event);states.push(point(i+1));}
 return {version:REPLAY_VERSION,exportVersion:1,inputDigest:first.inputDigest,recordCount:first.recordCount,sourceWindow:first.sourceWindow,partial:true,meaning:first.meaning,states};
}
