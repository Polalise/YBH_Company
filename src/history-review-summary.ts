import {HISTORY_DAYS,HISTORY_PAGE_LIMIT,HISTORY_PAGE_SIZE,HISTORY_SCAN_LIMIT,HANDOFF_SELECTION_LIMIT,isHistoryKindSource} from '../shared/history.ts';
import type {FrozenHistoryReview} from './history-review.ts';
export type ReviewResultSummary={available:false}|{available:true;total:number;toolResults:number;succeeded:number;failed:number;unknown:number;other:number};
const integer=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER):v is number=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(v)&&!v.startsWith('work:');
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
/** Counts only this validated local copy; no call matching, rates or state projection. */
export function summarizeReviewResults(review:FrozenHistoryReview|null|undefined):ReviewResultSummary{
 const unavailable={available:false} as const;
 if(!review||review.version!==1||!integer(review.token)||!integer(review.anchor)||!utc(review.fetchedAt)||typeof review.hasNext!=='boolean'||!Array.isArray(review.items)||!integer(review.selectedCount,1,HANDOFF_SELECTION_LIMIT)||review.selectedCount!==review.items.length||!integer(review.loadedCount,review.selectedCount,HISTORY_PAGE_LIMIT*HISTORY_PAGE_SIZE))return unavailable;
 const f=review.filters,c=review.coverage;
 if(!f||!(f.projectId==='all'||id(f.projectId))||!(f.sessionId===''||id(f.sessionId))||!utc(f.from)||!utc(f.to)||f.from>f.to||Date.parse(f.to)-Date.parse(f.from)>HISTORY_DAYS*86400000||typeof f.failuresOnly!=='boolean'||!c||c.days!==HISTORY_DAYS||c.pageSize!==HISTORY_PAGE_SIZE||c.scanLimit!==HISTORY_SCAN_LIMIT||!integer(c.scanned,0,HISTORY_PAGE_LIMIT*HISTORY_SCAN_LIMIT)||!integer(c.skipped,0,c.scanned)||![c.periodClamped,c.partialSession,c.byteLimited].every(v=>typeof v==='boolean'))return unavailable;
 const seqs=new Set<number>();let previous:FrozenHistoryReview['items'][number]|undefined;let succeeded=0,failed=0,unknown=0,other=0;
 for(const e of review.items){
  if(!e||!integer(e.seq,1,review.anchor)||seqs.has(e.seq)||!id(e.projectId)||!id(e.sessionId)||(f.projectId!=='all'&&e.projectId!==f.projectId)||(f.sessionId&&e.sessionId!==f.sessionId)||!utc(e.occurredAt)||!utc(e.observedAt)||e.occurredAt<f.from||e.occurredAt>f.to||(previous&&(e.occurredAt>previous.occurredAt||(e.occurredAt===previous.occurredAt&&e.seq>=previous.seq)))||!isHistoryKindSource(e.kind,e.sourceKind)||typeof e.historical!=='boolean'||typeof e.partialSession!=='boolean'||(e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome))||(f.failuresOnly&&e.outcome!=='failed'))return unavailable;
  seqs.add(e.seq);previous=e;
  if(e.kind!=='tool.completed')other++;else if(e.outcome==='succeeded')succeeded++;else if(e.outcome==='failed')failed++;else unknown++;
 }
 return {available:true,total:review.items.length,toolResults:succeeded+failed+unknown,succeeded,failed,unknown,other};
}

export type ReviewSessionComparison={available:false;reason:'invalid'|'project'|'sessions'|'source'|'selection'}|{available:true;projectId:string;groups:Array<{sessionId:string;sourceKind:'rollout'|'claude';counts:Extract<ReviewResultSummary,{available:true}>}>};
/** Two identifier groups in one validated fixed copy, never a session identity or outcome comparison. */
function groupedReviewSessions(review:FrozenHistoryReview|null|undefined,requireExactlyTwo:boolean):ReviewSessionComparison{
 if(!summarizeReviewResults(review).available||!review)return {available:false,reason:'invalid'};
 if(new Set(review.items.map(e=>e.projectId)).size!==1)return {available:false,reason:'project'};
 const grouped=new Map<string,FrozenHistoryReview['items']>();
 for(const e of review.items){const rows=grouped.get(e.sessionId)||[];rows.push(e);grouped.set(e.sessionId,rows);}
 if(requireExactlyTwo?grouped.size!==2:grouped.size<2)return {available:false,reason:'sessions'};
 const groups:Extract<ReviewSessionComparison,{available:true}>['groups']=[];
 for(const [sessionId,items] of grouped){const sources=new Set(items.filter(e=>e.sourceKind!=='hook').map(e=>e.sourceKind));if(sources.size!==1)return {available:false,reason:'source'};const sourceKind=[...sources][0];if(sourceKind!=='rollout'&&sourceKind!=='claude')return {available:false,reason:'source'};const counts=summarizeReviewResults({...review,selectedCount:items.length,items});if(!counts.available)return {available:false,reason:'invalid'};groups.push({sessionId,sourceKind,counts});}
 return {available:true,projectId:review.items[0].projectId,groups};
}

/** Legacy two-group summary retains its exact-two contract. */
export function compareReviewSessions(review:FrozenHistoryReview|null|undefined):ReviewSessionComparison{return groupedReviewSessions(review,true);}
/** All candidates must have one unambiguous non-Hook source in the same validated fixed copy. */
export function reviewSessionCandidates(review:FrozenHistoryReview|null|undefined):ReviewSessionComparison{return groupedReviewSessions(review,false);}
/** Two explicit distinct candidate identifiers, in user order; no new query or fair-performance claim. */
export function compareSelectedReviewSessions(review:FrozenHistoryReview|null|undefined,pair:unknown):ReviewSessionComparison{
 const candidates=reviewSessionCandidates(review);if(!candidates.available)return candidates;
 if(!Array.isArray(pair)||pair.length!==2||!id(pair[0])||!id(pair[1])||pair[0]===pair[1])return {available:false,reason:'selection'};
 const groups=pair.map(sessionId=>candidates.groups.find(group=>group.sessionId===sessionId));if(groups.some(group=>!group))return {available:false,reason:'selection'};
 return {available:true,projectId:candidates.projectId,groups:groups as Extract<ReviewSessionComparison,{available:true}>['groups']};
}