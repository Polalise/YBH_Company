import type {OfficeBoard} from '../shared/contracts.ts';
import {quickTaskTargets,searchQuickTasks,canFocusQuickTask,type QuickTaskScope,type QuickTaskTarget,type QuickTaskContext} from './task-quick-find.ts';
import {taskReviewLinks} from './task-review-links.ts';
import {focusQuickTask,type QuickTaskFocusHost} from './quick-task-focus.ts';
export const REVIEW_ISSUE_CARD_LIMIT=10;
export const REVIEW_ISSUE_CARD_MAX=500;
export interface ReviewIssueCard {card:QuickTaskTarget;connections:number;different:number;unknown:number}
export type ReviewIssueCardsModel={kind:'unknown';rows:[]}|{kind:'ready';boardRevision:number;total:number;inView:number;eligible:number;unconfirmed:number;unassessed:number;affected:number;omitted:number;rows:ReviewIssueCard[]};
/** Current visible manual-card metadata and notation issues only, never a task/review failure or execution gate. */
export function reviewIssueCards(board:OfficeBoard|undefined,scope:QuickTaskScope,limit=REVIEW_ISSUE_CARD_LIMIT):ReviewIssueCardsModel{
 if(!Number.isSafeInteger(limit)||limit<REVIEW_ISSUE_CARD_LIMIT||limit>REVIEW_ISSUE_CARD_MAX||limit%REVIEW_ISSUE_CARD_LIMIT)return {kind:'unknown',rows:[]};
 if(!board||!Array.isArray(board.collaborations)||board.collaborations.length>500)return {kind:'unknown',rows:[]};
 const candidates=searchQuickTasks(board,scope,'');if(candidates.kind!=='ready')return {kind:'unknown',rows:[]};
 const rows:ReviewIssueCard[]=[];let unassessed=0;
 for(const card of quickTaskTargets(board,scope)){
  const review=taskReviewLinks(board,card.id);if(review.kind!=='ready'){unassessed++;continue;}
  if(review.different+review.unknown>0)rows.push({card,connections:review.total,different:review.different,unknown:review.unknown});
 }
 return {kind:'ready',boardRevision:board.revision,total:candidates.total,inView:candidates.inView,eligible:candidates.eligible,unconfirmed:candidates.unconfirmed,unassessed,affected:rows.length,omitted:Math.max(0,rows.length-limit),rows:rows.slice(0,limit)};
}
/** Recompute current issues independently of the rendered receipt before focusing an existing card. */
export function canFocusReviewIssueCard(receipt:ReviewIssueCard,current:QuickTaskContext){
 if(!receipt||!current?.board||!canFocusQuickTask(receipt.card,current))return false;
 const review=taskReviewLinks(current.board,receipt.card.id);
 return review.kind==='ready'&&review.different+review.unknown>0&&receipt.connections===review.total&&receipt.different===review.different&&receipt.unknown===review.unknown;
}
export function focusReviewIssueCard(receipt:ReviewIssueCard,trigger:HTMLElement,getCurrent:()=>QuickTaskContext,host?:QuickTaskFocusHost){
 const current=getCurrent();if(!canFocusReviewIssueCard(receipt,current))return false;
 return focusQuickTask(receipt.card,trigger,()=>current,host);
}