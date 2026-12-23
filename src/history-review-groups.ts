import {reviewSourceKind,summarizeReviewResults} from './history-review-summary.ts';
import type {FrozenHistoryReview} from './history-review.ts';

export type ReviewSessionTargets={available:false;reason:'invalid'|'source'}|{available:true;projectId:string;sessionId:string;sourceKind:'rollout'|'claude';count:number;ordinal:number;previous:number|null;next:number|null};
/** Neighbouring positions with the same project and session strings in one validated copy, never a live-session identity. */
export function reviewSessionTargets(review:FrozenHistoryReview|null|undefined,index:number):ReviewSessionTargets{
 const current=Number.isSafeInteger(index)?review?.items?.[index]:undefined;
 if(!review||!current||!summarizeReviewResults(review).available)return {available:false,reason:'invalid'};
 const {projectId,sessionId}=current,positions=review.items.flatMap((e,i)=>e.projectId===projectId&&e.sessionId===sessionId?[i]:[]);
 const sourceKind=reviewSourceKind(positions.map(i=>review.items[i]));if(!sourceKind)return {available:false,reason:'source'};
 const at=positions.indexOf(index),position=(i:number|undefined)=>i===undefined?null:i+1;
 return {available:true,projectId,sessionId,sourceKind,count:positions.length,ordinal:at+1,previous:position(positions[at-1]),next:position(positions[at+1])};
}

export type ReviewProvenance={available:false}|{available:true;total:number;rollout:number;claude:number;hook:number;restored:number;notRestored:number;partial:number;notPartial:number};
/** Recorded flags of the validated selected copy only; each split adds up to the selected count. */
export function reviewProvenance(review:FrozenHistoryReview|null|undefined):ReviewProvenance{
 if(!review||!summarizeReviewResults(review).available)return {available:false};
 const count=(match:(e:FrozenHistoryReview['items'][number])=>boolean)=>review.items.filter(match).length,source=(kind:string)=>count(e=>e.sourceKind===kind);
 return {available:true,total:review.items.length,rollout:source('rollout'),claude:source('claude'),hook:source('hook'),
  restored:count(e=>e.historical),notRestored:count(e=>!e.historical),partial:count(e=>e.partialSession),notPartial:count(e=>!e.partialSession)};
}
