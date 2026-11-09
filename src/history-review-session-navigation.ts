import {summarizeReviewResults} from './history-review-summary.ts';
import type {FrozenHistoryReview} from './history-review.ts';
export type ReviewSessionTargets={available:false;reason:'invalid'|'source'}|{available:true;projectId:string;sessionId:string;sourceKind:'rollout'|'claude';count:number;ordinal:number;previous:number|null;next:number|null};
/** Same explicit project/session strings inside one fixed copy, never live-session identity or causal pairing. */
export function reviewSessionTargets(review:FrozenHistoryReview|null|undefined,index:number):ReviewSessionTargets{
 if(!summarizeReviewResults(review).available||!review||!Number.isSafeInteger(index)||index<0||index>=review.items.length)return {available:false,reason:'invalid'};
 const current=review.items[index],positions=review.items.flatMap((e,i)=>e.projectId===current.projectId&&e.sessionId===current.sessionId?[i]:[]),sources=new Set(positions.map(i=>review.items[i].sourceKind).filter(kind=>kind!=='hook'));
 if(sources.size!==1)return {available:false,reason:'source'};const sourceKind=[...sources][0];if(sourceKind!=='rollout'&&sourceKind!=='claude')return {available:false,reason:'source'};
 const ordinal=positions.indexOf(index)+1,previous=ordinal>1?positions[ordinal-2]+1:null,next=ordinal<positions.length?positions[ordinal]+1:null;
 return {available:true,projectId:current.projectId,sessionId:current.sessionId,sourceKind,count:positions.length,ordinal,previous,next};
}
