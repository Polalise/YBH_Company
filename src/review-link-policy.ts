import type {Collaboration,OfficeBoard,Project,Session} from '../shared/contracts.ts';
import {taskDraftScope} from './task-draft-scope.ts';
type ReviewTarget={id:string;projectId:string;revision:number;title:string;artifactId?:string;artifactVersion?:string};
export type ReviewScope={workspace?:string;epoch:number};
export type ReviewReceipt={link:Collaboration;scope:ReviewScope;target?:ReviewTarget;participants:{id:string;projectId:string;provider:Session['provider'];title?:string}[]};
const fields=['id','projectId','taskId','artifactId','artifactVersion','kind','requesterSessionId','reviewerSessionId','revision','state','note','source','updatedAt'] as const;
export const sameReviewLink=(a:Collaboration|undefined,b:Collaboration|undefined)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
export function captureReview(link:Collaboration,scope:ReviewScope,board:OfficeBoard,sessions:Session[]):ReviewReceipt{return {link:structuredClone(link),scope:{...scope},target:(()=>{const rows=board.tasks.filter(t=>t.id===link.taskId),t=rows.length===1?rows[0]:undefined;return t?{id:t.id,projectId:t.projectId,revision:t.revision,title:t.title,artifactId:t.artifact?.id,artifactVersion:t.artifact?.version}:undefined;})(),participants:sessions.filter(s=>s.id===link.requesterSessionId||s.id===link.reviewerSessionId).map(s=>({id:s.id,projectId:s.projectId,provider:s.provider,title:s.title}))};}
export function reviewLinkPolicy(receipt:ReviewReceipt,scope:ReviewScope,board:OfficeBoard,projects:Project[],sessions:Session[],view:string){
 const l=receipt.link,base=taskDraftScope(projects,view,l.projectId,receipt.scope.workspace,scope.workspace),matches=board.collaborations.filter(c=>c.id===l.id),latest=matches.length===1?matches[0]:undefined;
 const targets=board.tasks.filter(t=>t.id===receipt.target?.id),t=targets.length===1?targets[0]:undefined,targetMatches=!!receipt.target&&!!t&&t.id===l.taskId&&t.projectId===l.projectId&&t.revision===receipt.target.revision&&t.artifact?.id===receipt.target.artifactId&&t.artifact?.version===receipt.target.artifactVersion;
 const participantsMatch=l.requesterSessionId!==l.reviewerSessionId&&receipt.participants.length===2&&receipt.participants.every(p=>p.projectId===l.projectId)&&receipt.participants.length===sessions.filter(s=>s.id===l.requesterSessionId||s.id===l.reviewerSessionId).length&&receipt.participants.every(p=>sessions.filter(s=>s.id===p.id&&s.projectId===p.projectId&&s.provider===p.provider).length===1),contextMatches=base.canSave&&receipt.scope.epoch===scope.epoch&&targetMatches&&participantsMatch&&receipt.target?.projectId===l.projectId&&receipt.target.id===l.taskId,recordMatches=sameReviewLink(l,latest);
 return {...base,latest,contextMatches,recordMatches,canMutate:contextMatches&&recordMatches};
}
