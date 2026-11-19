import {canonicalObservationTime} from '../shared/observation-support.ts';
import type {Observation,Session} from '../shared/contracts.ts';
export type ProgressEvent=Observation&{seq?:number};
export const PROGRESS_SNAPSHOT_LIMIT=10000,PROGRESS_DISPLAY_LIMIT=10;
export interface ProgressView {state:'received'|'unsupported'|'unknown';entries:ProgressEvent[];total:number;rejected:number;unknownTimes:number}
/** Current project/provider public progress only. Invalid clocks never invent a date or turn. */
export function progressView(session:Session,events:readonly ProgressEvent[]):ProgressView{
 const empty=(state:ProgressView['state']):ProgressView=>({state,entries:[],total:0,rejected:0,unknownTimes:0});
 if(session?.provider==='work')return empty('unsupported');
 if(!session||!validId(session.id,1000)||!validId(session.projectId)||!['codex','claude'].includes(session.provider||'')||!Array.isArray(events)||events.length>PROGRESS_SNAPSHOT_LIMIT)return empty('unknown');
 const candidates:{event:ProgressEvent;clock?:string;index:number}[]=[];let rejected=0;
 for(const [index,event]of events.entries()){
  if(!event||event.sessionId!==session.id||event.projectId!==session.projectId||event.kind!=='agent.progress')continue;
  const progress=event.progress,evidence=event.evidence;
  if(!evidence||typeof evidence!=='object'||Array.isArray(evidence)||evidence.source!==(session.provider==='codex'?'rollout':'claude')||!progress||typeof progress!=='object'||Array.isArray(progress)||!['commentary','reasoning-summary'].includes(progress.kind)||(session.provider==='claude'&&progress.kind!=='commentary')||typeof progress.text!=='string'||!progress.text.trim()||progress.text.length>4000||Array.from(progress.text).length>2000||(progress.limited!==undefined&&typeof progress.limited!=='boolean')){rejected++;continue;}
  candidates.push({event,clock:canonicalObservationTime(event.occurredAt),index});
 }
 const sequence=(event:ProgressEvent)=>Number.isSafeInteger(event.seq)&&event.seq!>0?event.seq!:0;
 const unknownTimes=candidates.filter(row=>!row.clock).length;
 candidates.sort((a,b)=>a.clock&&b.clock?(a.clock===b.clock?sequence(b.event)-sequence(a.event)||a.index-b.index:a.clock<b.clock?1:-1):a.clock?-1:b.clock?1:sequence(b.event)-sequence(a.event)||a.index-b.index);
 return {state:'received',entries:candidates.slice(0,PROGRESS_DISPLAY_LIMIT).map(row=>row.event),total:candidates.length,rejected,unknownTimes};
}
export function progressHistory(session:Session,events:readonly ProgressEvent[]):ProgressEvent[]{return progressView(session,events).entries;}

const validId=(value:unknown,max=200):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
/** Literal retained-ID correspondence only. Time, phase and outcomes are not turn membership evidence. */
export function progressTurn(session:Session,event:ProgressEvent,events:readonly ProgressEvent[]=[event]):string{
 const unknown='턴 ID 대응 미확인';
 if(!session||!event||!validId(session.id,1000)||!validId(session.projectId)||event.sessionId!==session.id||event.projectId!==session.projectId||!['codex','claude'].includes(session.provider||'')||event.evidence?.source!==(session.provider==='codex'?'rollout':'claude')||event.kind!=='agent.progress'||(session.provider==='claude'&&event.progress?.kind!=='commentary')||!['commentary','reasoning-summary'].includes(event.progress?.kind||'')||typeof event.progress?.text!=='string'||!event.progress.text.trim()||!validId(session.turnId)||!validId(event.turnId)||!validId(event.key,1000)||!Array.isArray(events)||events.length>5000)return unknown;
 const matches=events.filter(e=>e?.key===event.key);if(matches.length!==1||matches[0]!==event)return unknown;
 if(event.seq!==undefined&&(!Number.isSafeInteger(event.seq)||event.seq<1||events.filter(e=>e?.seq===event.seq).length!==1))return unknown;
 return event.turnId===session.turnId?'보관된 세션 턴 ID와 일치':'보관된 세션 턴 ID와 다름';
}
