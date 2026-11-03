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
 if(!validReplayScope(scope)||!Array.isArray(rows)||!rows.length||rows.length>REPLAY_RECORD_LIMIT)fail();
 let previous=scope.fromSeq-1,requests=0,results=0,other=0,unidentifiedRows=0,unconfirmedTurnRows=0,historicalRows=0;const keys=new Set<string>();
 const groups=new Map<string,{starts:{seq:number;turn?:string}[];ends:{seq:number;turn?:string;outcome:'succeeded'|'failed'|'unknown'}[];turns:Set<string>;damagedTurn:boolean}>();
 const projected=rows.map(row=>{if(!object(row)||!integer(row.seq)||row.seq<scope.fromSeq||row.seq>scope.throughSeq||row.seq<=previous||!object(row.event))fail();previous=row.seq;const e=row.event;
  if(e.projectId!==scope.projectId||e.sessionId!==scope.sessionId||!opaque(e.key)||keys.has(e.key)||!utc(e.occurredAt)||!utc(e.observedAt)||typeof e.kind!=='string'||!kinds.has(e.kind)||!object(e.evidence)||typeof e.evidence.historical!=='boolean')fail();keys.add(e.key);
  const hook=e.kind==='permission.requested'||e.kind==='session.ended';if(e.evidence.source!==(hook?'hook':scope.provider==='claude'?'claude':'rollout'))fail();if(e.evidence.historical)historicalRows++;
  const tool=e.kind==='tool.started'||e.kind==='tool.completed',turn=opaque(e.turnId)?e.turnId:undefined,toolId=opaque(e.toolId)?e.toolId:undefined;
  if(tool){if(e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome as string))fail();if(e.kind==='tool.started')requests++;else results++;if(!turn)unconfirmedTurnRows++;
   if(!toolId)unidentifiedRows++;else{const group:NonNullable<ReturnType<typeof groups.get>>=groups.get(toolId)||{starts:[],ends:[],turns:new Set<string>(),damagedTurn:false};if(turn)group.turns.add(turn);if(e.turnId!==undefined&&!turn)group.damagedTurn=true;if(e.kind==='tool.started')group.starts.push({seq:row.seq,turn});else group.ends.push({seq:row.seq,turn,outcome:e.outcome==='succeeded'?'succeeded':e.outcome==='failed'?'failed':'unknown'});groups.set(toolId,group);}
  }else other++;
  return {seq:row.seq,key:e.key,kind:e.kind,occurredAt:e.occurredAt,observedAt:e.observedAt,historical:e.evidence.historical,...(tool?{toolId:toolId??null,turnId:turn??null,damagedTurn:e.turnId!==undefined&&!turn,outcome:e.outcome??null}:{})};
 });
 let pairs=0,startOnly=0,resultOnly=0,ambiguousGroups=0,ambiguousRows=0,resultBeforeStartPairs=0,pairsWithMatchingRecordedTurnIds=0;const pairedResults={succeeded:0,failed:0,unknown:0};
 for(const group of groups.values()){if(group.starts.length>1||group.ends.length>1||group.turns.size>1||group.damagedTurn){ambiguousGroups++;ambiguousRows+=group.starts.length+group.ends.length;continue;}if(group.starts.length===1&&group.ends.length===1){pairs++;pairedResults[group.ends[0].outcome]++;if(group.ends[0].seq<group.starts[0].seq)resultBeforeStartPairs++;if(group.starts[0].turn&&group.starts[0].turn===group.ends[0].turn)pairsWithMatchingRecordedTurnIds++;}else if(group.starts.length)startOnly++;else resultOnly++;}
 const times=projected.map(e=>e.occurredAt).sort();return {version:1,inputDigest:createHash('sha256').update(JSON.stringify({scope:{projectId:scope.projectId,sessionId:scope.sessionId,provider:scope.provider,fromSeq:scope.fromSeq,throughSeq:scope.throughSeq},records:projected})).digest('hex'),recordCount:rows.length,sourceWindow:{fromSeq:scope.fromSeq,throughSeq:scope.throughSeq,minOccurredAt:times[0],maxOccurredAt:times.at(-1),order:'stored-seq'},requests,results,other,unidentifiedRows,identifiedGroups:groups.size,pairs,startOnly,resultOnly,ambiguousGroups,ambiguousRows,resultBeforeStartPairs,pairsWithMatchingRecordedTurnIds,unconfirmedTurnRows,pairedResults,historicalRows,receivedRows:rows.length-historicalRows,partial:true,turnAttribution:'not-evaluated',meaning:'보관 범위 안의 같은 호출 ID 표기 대응 · 실제 인과/턴/현재 활동/복구·업무 완료 인증 아님'};
}
