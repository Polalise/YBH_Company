import type {OfficeBoard} from '../shared/contracts.ts';
import {taskDependencyPreview,type DependencyPreview} from './task-dependencies.ts';
import {taskReviewLinks} from './task-review-links.ts';
export interface TaskPreflightScope{workspace:string;epoch:number;projectId:string}
export interface TaskPreflightSnapshot{scope:TaskPreflightScope;taskId:string;boardRevision:number;taskRevision:number;state:'pending'|'active'|'blocked'|'completed';criteria:number|null;artifact:'recorded'|'absent'|'unknown';dependencies:DependencyPreview;reviews:{total:number|null;same:number|null;different:number|null;unknown:number|null};source:string}
const text=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
export const TASK_PREFLIGHT_SOURCE_LIMIT=128*1024;
const scalar=(v:unknown,max=300)=>typeof v==='string'&&v.length<=max?{value:v}:v===undefined?{missing:true}:{invalid:true};
const list=(v:unknown,max:number)=>Array.isArray(v)&&v.length<=max&&Array.from(v).every(x=>typeof x==='string'&&x.length<=1000)?v:{invalid:true};
const integer=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
/** Local manual snapshot only; no execution eligibility, filesystem, review approval or persistent receipt. */
export function captureTaskPreflight(board:OfficeBoard,taskId:string,scope:TaskPreflightScope):TaskPreflightSnapshot|null{
 if(!scope||!text(scope.workspace,4096)||!integer(scope.epoch)||!text(scope.projectId)||!text(taskId)||!integer(board?.revision)||!Array.isArray(board.tasks)||board.tasks.length>500||!Array.isArray(board.collaborations)||board.collaborations.length>500)return null;
 const matches=board.tasks.filter(t=>t?.id===taskId);if(matches.length!==1)return null;const t=matches[0];if(!text(t.projectId)||!text(t.title)||t.source!=='manual'||!integer(t.revision,1)||!['pending','active','blocked','completed'].includes(t.state)||(scope.projectId!=='all'&&scope.projectId!==t.projectId))return null;
 const dependencies=taskDependencyPreview(board,taskId),review=taskReviewLinks(board,taskId),criteria=Array.isArray(t.acceptanceCriteria)&&t.acceptanceCriteria.length<=100&&Array.from(t.acceptanceCriteria).every(c=>text(c,1000))?t.acceptanceCriteria.length:null,artifact=t.artifact===undefined?'absent':t.artifact&&text(t.artifact.id)&&text(t.artifact.version)?'recorded':'unknown';
 // Private comparison material from already-received metadata, never displayed/exported as evidence.
 // Preserve criteria changes too, but omit completion notes, artifact names, owners and progress bodies.
 let source:string;try{
  const chunks:string[]=[];let length=0;
  const add=(v:unknown)=>{const chunk=JSON.stringify(v);length+=chunk.length;if(length>TASK_PREFLIGHT_SOURCE_LIMIT)throw Error('bounded snapshot');chunks.push(chunk);};
  for(const v of board.tasks)add(v?{id:scalar(v.id),projectId:scalar(v.projectId),title:scalar(v.title),source:scalar(v.source),revision:scalar(String(v.revision)),state:scalar(v.state),dependsOn:list(v.dependsOn,500)}:null);
  for(const v of board.collaborations)add(v?{id:scalar(v.id),projectId:scalar(v.projectId),taskId:scalar(v.taskId),source:scalar(v.source),revision:scalar(String(v.revision)),state:scalar(v.state),kind:scalar(v.kind),artifactId:scalar(v.artifactId),artifactVersion:scalar(v.artifactVersion)}:null);
  add({artifact:t.artifact?{id:scalar(t.artifact.id),version:scalar(t.artifact.version)}:null,criteria:list(t.acceptanceCriteria,100)});source=JSON.stringify(chunks);
 }catch{return null;}
 return {scope:{workspace:scope.workspace,epoch:scope.epoch,projectId:scope.projectId},taskId,boardRevision:board.revision,taskRevision:t.revision,state:t.state,criteria,artifact,dependencies,reviews:review.kind==='ready'?{total:review.total,same:review.same,different:review.different,unknown:review.unknown}:{total:null,same:null,different:null,unknown:null},source};
}
export function isTaskPreflightCurrent(snapshot:TaskPreflightSnapshot|null,board:OfficeBoard,taskId:string,scope:TaskPreflightScope){
 if(!snapshot)return false;const current=captureTaskPreflight(board,taskId,scope);try{return !!current&&JSON.stringify(snapshot)===JSON.stringify(current);}catch{return false;}
}