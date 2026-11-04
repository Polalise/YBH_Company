import type {OfficeBoard,OfficeTask,Project,Session} from '../shared/contracts.ts';
import {taskDraftScope} from './task-draft-scope.ts';
export type LinkDraftTarget=Pick<OfficeTask,'id'|'projectId'|'revision'|'title'>&{artifactId:string;artifactVersion:string};
export function captureLinkTarget(task:OfficeTask|undefined):LinkDraftTarget|undefined{return task?.artifact?{id:task.id,projectId:task.projectId,revision:task.revision,title:task.title,artifactId:task.artifact.id,artifactVersion:task.artifact.version}:undefined;}
export function linkDraftPolicy(board:OfficeBoard,projects:Project[],sessions:Session[],view:string,target:LinkDraftTarget|undefined,opened:{workspace?:string;epoch:number}|undefined,current:{workspace?:string;epoch:number},requester:string,reviewer:string){
 const scope=taskDraftScope(projects,view,target?.projectId,opened?.workspace,current.workspace),candidates=board.tasks.filter(t=>t.id===target?.id),task=candidates.length===1?candidates[0]:undefined;
 const targetMatches=!!target&&!!task&&task.projectId===target.projectId&&task.revision===target.revision&&task.artifact?.id===target.artifactId&&task.artifact?.version===target.artifactVersion;
 const participant=(id:string)=>!!target&&!!id&&sessions.filter(s=>s.id===id).length===1&&sessions.find(s=>s.id===id)?.projectId===target.projectId;
 const participantsMatch=requester!==reviewer&&participant(requester)&&participant(reviewer),epochMatches=!!opened&&opened.epoch===current.epoch;
 return {...scope,targetMatches,participantsMatch,epochMatches,canSave:scope.canSave&&epochMatches&&targetMatches&&participantsMatch};
}
