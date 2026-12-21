import {retainedToolCounts,type ToolOccurrence} from '../shared/tool-correspondence.ts';
import {createHash} from 'node:crypto';
import {REPLAY_RECORD_LIMIT,ReplayError,validReplayScope,type ReplayScope,type ReplayRow} from './recorded-replay.ts';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const opaque=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&!/[\p{Cc}\p{Cf}]/u.test(v);
const integer=(v:unknown):v is number=>Number.isSafeInteger(v);
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const kinds=new Set(['turn.started','turn.returned','turn.interrupted','session.observed','tool.started','tool.completed','agent.progress','permission.requested','session.ended','usage.observed','quota.exceeded']);
function fail():never{throw new ReplayError();}
/** Same recorded ID occurrences only, never inferred turns or authenticated causal execution. */
export function inspectRecordedToolPairs(scope:ReplayScope,rows:readonly ReplayRow[]){
 return analyzeRecordedToolPairs(scope,rows).report;
}
/** Both ID sets stay server-private. Only report is suitable for CLI output. */
export function analyzeRecordedToolPairs(scope:ReplayScope,rows:readonly ReplayRow[],context?:ReadonlySet<string>){
 if(!validReplayScope(scope)||!Array.isArray(rows)||!rows.length||rows.length>REPLAY_RECORD_LIMIT)fail();
 let previous=scope.fromSeq-1,requests=0,results=0,other=0,unidentifiedRows=0,unconfirmedTurnRows=0,historicalRows=0;const keys=new Set<string>();
 const occurrences:ToolOccurrence[]=[],inherited=new Set<string>();
 const firstStream=new Map<string,string>(),conflicting=new Set<string>(),invalid=new Set<string>(),confirmed=new Set<number>();
 let unconfirmedStreamRows=0,invalidStreamRows=0;
 const projected=rows.map(row=>{if(!object(row)||!integer(row.seq)||row.seq<scope.fromSeq||row.seq>scope.throughSeq||row.seq<=previous||!object(row.event))fail();previous=row.seq;const e=row.event;
  if(e.projectId!==scope.projectId||e.sessionId!==scope.sessionId||!opaque(e.key)||keys.has(e.key)||!utc(e.occurredAt)||!utc(e.observedAt)||typeof e.kind!=='string'||!kinds.has(e.kind)||!object(e.evidence)||typeof e.evidence.historical!=='boolean')fail();keys.add(e.key);
  const hook=e.kind==='permission.requested'||e.kind==='session.ended';if(e.evidence.source!==(hook?'hook':scope.provider==='claude'?'claude':'rollout'))fail();if(e.evidence.historical)historicalRows++;
  const tool=e.kind==='tool.started'||e.kind==='tool.completed',turn=opaque(e.turnId)?e.turnId:undefined,toolId=opaque(e.toolId)?e.toolId:undefined;
  const supplied=tool&&Object.hasOwn(e,'sourceStreamId')&&e.sourceStreamId!==undefined;
  const stream=supplied&&e.evidence.historical===false&&e.occurredAt.length===24&&e.observedAt.length===24&&
   typeof e.sourceStreamId==='string'&&/^[a-f0-9]{64}$/.test(e.sourceStreamId)?e.sourceStreamId:undefined;
  if(tool){if(e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome as string))fail();if(e.kind==='tool.started')requests++;else results++;if(!turn)unconfirmedTurnRows++;
   if(toolId&&context?.has(toolId))inherited.add(toolId);
   if(stream){
    confirmed.add(row.seq);
    if(toolId){
     const first=firstStream.get(toolId);
     if(first===undefined)firstStream.set(toolId,stream);else if(first!==stream)conflicting.add(toolId);
    }
   }else{
    unconfirmedStreamRows++;
    if(supplied){invalidStreamRows++;if(toolId)invalid.add(toolId);}
   }
   if(!toolId)unidentifiedRows++;else occurrences.push({kind:e.kind as ToolOccurrence['kind'],toolId,seq:row.seq,turn,damagedTurn:e.turnId!==undefined&&!turn,outcome:e.outcome==='succeeded'?'succeeded':e.outcome==='failed'?'failed':'unknown'});
  }else other++;
  return {seq:row.seq,key:e.key,kind:e.kind,occurredAt:e.occurredAt,observedAt:e.observedAt,historical:e.evidence.historical,...(tool?{toolId:toolId??null,turnId:turn??null,damagedTurn:e.turnId!==undefined&&!turn,outcome:e.outcome??null,stream:stream??(supplied?'invalid':null)}:{})};
 });
 const withheld=new Set([...invalid,...conflicting,...inherited]),ambiguousIds=new Set<string>();
 let pairsWithMatchingRecordedStreamIds=0,forwardPairsWithMatchingRecordedStreamIds=0;
 const counts=retainedToolCounts(occurrences,{withheld,ambiguous:id=>ambiguousIds.add(id),paired(start,end){
  if(confirmed.has(start.seq)&&confirmed.has(end.seq)){
   pairsWithMatchingRecordedStreamIds++;if(start.seq<end.seq)forwardPairsWithMatchingRecordedStreamIds++;
  }
 }});
 const times=projected.map(e=>e.occurredAt).sort((a,b)=>Date.parse(a)-Date.parse(b));
 const inputDigest=createHash('sha256').update(JSON.stringify({scope:{projectId:scope.projectId,sessionId:scope.sessionId,provider:scope.provider,fromSeq:scope.fromSeq,throughSeq:scope.throughSeq},records:projected,
  ...(inherited.size?{contextAmbiguousIds:[...inherited].sort()}:{})})).digest('hex');
 const report={version:2,inputDigest,recordCount:rows.length,sourceWindow:{fromSeq:scope.fromSeq,throughSeq:scope.throughSeq,minOccurredAt:times[0],maxOccurredAt:times.at(-1),order:'stored-seq'},
  requests,results,other,unidentifiedRows,...counts,unconfirmedTurnRows,pairsWithMatchingRecordedStreamIds,forwardPairsWithMatchingRecordedStreamIds,
  unconfirmedStreamRows,invalidStreamRows,conflictingStreamGroups:conflicting.size,invalidStreamGroups:invalid.size,
  historicalRows,receivedRows:rows.length-historicalRows,partial:true,turnAttribution:'not-evaluated',streamAttribution:'recorded-local-ingest-generation-only',
  meaning:'보관 범위 안의 호출 ID 표기 대응 · 수집 세대 손상·충돌은 모호, 세대 누락은 문자열만 대조 · 실제 인과/턴/현재 활동/복구·업무 완료 인증 아님'};
 return {report,withheld,ambiguousIds};
}
