import type {OfficeBoard,Collaboration} from '../shared/contracts.ts';
export type ManualReviewReason='board'|'record'|'link-missing'|'link-duplicate'|'snapshot'|'task-missing'|'task-duplicate'|'project'|'artifact';
export type ManualReviewArtifact={state:'unknown';boardRevision:number|null;reason:ManualReviewReason}|{state:'same'|'different';boardRevision:number;taskRevision:number;linkRevision:number;taskTitle:string};
const revision=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Opaque manual strings only: no filesystem, Git, review outcome or execution assurance. */
export function manualReviewArtifact(board:Pick<OfficeBoard,'tasks'|'collaborations'|'revision'>,link:Collaboration):ManualReviewArtifact{
 const boardRevision=revision(board?.revision)?board.revision:null;
 const unknown=(reason:ManualReviewReason):ManualReviewArtifact=>({state:'unknown',boardRevision,reason});
 if(boardRevision===null||!Array.isArray(board.tasks)||board.tasks.length>500||!Array.isArray(board.collaborations)||board.collaborations.length>500)return unknown('board');
 if(!link||![link.id,link.projectId,link.taskId,link.artifactId,link.artifactVersion].every(text)||link.source!=='manual'||!revision(link.revision,1)||!['review-handoff','meeting'].includes(link.kind)||!['prepared','delivered','reviewing','returned','incorporated','recheck','closed'].includes(link.state))return unknown('record');
 const links=board.collaborations.filter(c=>c&&c.id===link.id);
 if(!links.length)return unknown('link-missing');if(links.length!==1)return unknown('link-duplicate');
 const current=links[0];if((['id','projectId','taskId','artifactId','artifactVersion','source','revision','kind','state'] as const).some(key=>current[key]!==link[key]))return unknown('snapshot');
 const tasks=board.tasks.filter(t=>t&&t.id===link.taskId);
 if(!tasks.length)return unknown('task-missing');if(tasks.length!==1)return unknown('task-duplicate');
 const task=tasks[0];if(!text(task.projectId)||task.projectId!==link.projectId)return unknown('project');
 if(task.source!=='manual'||!revision(task.revision,1)||!text(task.title)||!['pending','active','blocked','completed'].includes(task.state))return unknown('record');
 if(!task.artifact||!text(task.artifact.id)||!text(task.artifact.version))return unknown('artifact');
 return {state:task.artifact.id===link.artifactId&&task.artifact.version===link.artifactVersion?'same':'different',boardRevision,taskRevision:task.revision,linkRevision:link.revision,taskTitle:task.title};
}
