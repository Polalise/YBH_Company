import {summarizeReviewResults} from './history-review-summary.ts';
import type {FrozenHistoryReview} from './history-review.ts';
export type ReviewFailureTargets={available:false}|{available:true;count:number;previous:number|null;next:number|null};
/** Positions only in this validated copy; no call matching, chronological ordering or recovery inference. */
export function reviewFailureTargets(review:FrozenHistoryReview|null|undefined,index:number):ReviewFailureTargets{
 const summary=summarizeReviewResults(review);
 if(!summary.available||!review||!Number.isSafeInteger(index)||index<0||index>=review.items.length)return {available:false};
 let previous:number|null=null,next:number|null=null;
 for(let i=0;i<review.items.length;i++){const item=review.items[i];if(item.kind!=='tool.completed'||item.outcome!=='failed')continue;if(i<index)previous=i+1;else if(i>index&&next===null)next=i+1;}
 return {available:true,count:summary.failed,previous,next};
}
