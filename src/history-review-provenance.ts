import {summarizeReviewResults} from './history-review-summary.ts';import type {FrozenHistoryReview} from './history-review.ts';
export type ReviewProvenanceSummary={available:false}|{available:true;total:number;sources:{rollout:number;claude:number;hook:number};restored:number;notRestored:number;partial:number;withoutPartialFlag:number};
/** Counts only explicit metadata in the validated selected fixed copy. */
export function reviewProvenanceSummary(review:FrozenHistoryReview|null|undefined):ReviewProvenanceSummary{
 if(!review||!summarizeReviewResults(review).available)return {available:false};
 const sources={rollout:0,claude:0,hook:0};let restored=0,partial=0;
 for(const item of review.items){sources[item.sourceKind]++;if(item.historical)restored++;if(item.partialSession)partial++;}
 return {available:true,total:review.items.length,sources,restored,notRestored:review.items.length-restored,partial,withoutPartialFlag:review.items.length-partial};
}
