import type {Observation,Session} from '../shared/contracts.ts';
import {calendarTime} from '../shared/observation-support.ts';
export type ProgressEvent=Observation&{seq?:number};
const validId=(value:unknown,max=200):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
export const PROGRESS_EVENT_LIMIT=10000,PROGRESS_DISPLAY_LIMIT=10;
const PROGRESS_TEXT_LIMIT=2000; // Same bound as server/progress.ts.
export interface ProgressView {state:'received'|'unsupported'|'unknown';entries:ProgressEvent[];rejected:number;unknownTimes:number}
const isRecord=(value:unknown)=>!!value&&typeof value==='object'&&!Array.isArray(value);
function displayable(session:Session,event:ProgressEvent):boolean{
  const {progress,evidence}=event;
  if(!isRecord(evidence)||evidence.source!==(session.provider==='codex'?'rollout':'claude')||!progress||!isRecord(progress))return false;
  if(progress.kind!=='commentary'&&(session.provider!=='codex'||progress.kind!=='reasoning-summary'))return false;
  if(progress.limited!==undefined&&typeof progress.limited!=='boolean')return false;
  const text:unknown=progress.text;
  return typeof text==='string'&&!!text.trim()&&text.length<=PROGRESS_TEXT_LIMIT*2&&Array.from(text).length<=PROGRESS_TEXT_LIMIT;
}
const sequence=(event:ProgressEvent)=>Number.isSafeInteger(event.seq)&&event.seq!>0?event.seq!:0;
/** Public progress of the selected session only. Damaged rows are held back and counted; unknown times sort last, never repaired. */
export function progressView(session:Session,events:readonly ProgressEvent[]):ProgressView{
  const empty=(state:ProgressView['state']):ProgressView=>({state,entries:[],rejected:0,unknownTimes:0});
  if(session.provider==='work')return empty('unsupported');
  if(!validId(session.id,1000)||!validId(session.projectId)||!['codex','claude'].includes(session.provider||'')||!Array.isArray(events)||events.length>PROGRESS_EVENT_LIMIT)return empty('unknown');
  const owned=(events as readonly ProgressEvent[]).filter(e=>e?.sessionId===session.id&&e.projectId===session.projectId&&e.kind==='agent.progress');
  const rows=owned.filter(e=>displayable(session,e)).map(event=>({event,at:calendarTime(event.occurredAt)||''}));
  // calendarTime returns fixed-width UTC, so text order is time order and '' (unknown) comes last.
  const entries=[...rows].sort((a,b)=>a.at===b.at?sequence(b.event)-sequence(a.event):a.at<b.at?1:-1).slice(0,PROGRESS_DISPLAY_LIMIT);
  return {state:'received',entries:entries.map(row=>row.event),rejected:owned.length-rows.length,unknownTimes:entries.filter(row=>!row.at).length};
}
export const progressHistory=(session:Session,events:readonly ProgressEvent[]):ProgressEvent[]=>progressView(session,events).entries;
/** Literal retained-ID correspondence only. Time, phase and outcomes are not turn membership evidence. */
export function progressTurn(session:Session,event:ProgressEvent,events:readonly ProgressEvent[]=[event]):string{
 const unknown='턴 ID 대응 미확인';
 if(!session||!event||!validId(session.id,1000)||!validId(session.projectId)||event.sessionId!==session.id||event.projectId!==session.projectId||!['codex','claude'].includes(session.provider||'')||event.evidence?.source!==(session.provider==='codex'?'rollout':'claude')||event.kind!=='agent.progress'||(session.provider==='claude'&&event.progress?.kind!=='commentary')||!['commentary','reasoning-summary'].includes(event.progress?.kind||'')||typeof event.progress?.text!=='string'||!event.progress.text.trim()||!validId(session.turnId)||!validId(event.turnId)||!validId(event.key,1000)||!Array.isArray(events)||events.length>5000)return unknown;
 const matches=events.filter(e=>e?.key===event.key);if(matches.length!==1||matches[0]!==event)return unknown;
 if(event.seq!==undefined&&(!Number.isSafeInteger(event.seq)||event.seq<1||events.filter(e=>e?.seq===event.seq).length!==1))return unknown;
 return event.turnId===session.turnId?'보관된 세션 턴 ID와 일치':'보관된 세션 턴 ID와 다름';
}
