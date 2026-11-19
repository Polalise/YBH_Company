import type {OfficeBoard,Collaboration,HandoffState} from '../shared/contracts.ts';
import {manualReviewArtifact,type ManualReviewReason} from './manual-review-artifact.ts';
export const TASK_REVIEW_DISPLAY_LIMIT=20;
export const TASK_REVIEW_DISPLAY_MAX=500;
export type TaskReviewRow={position:number;state:'unknown';reason:ManualReviewReason}|{position:number;state:'same'|'different';kind:Collaboration['kind'];handoffState:HandoffState;linkRevision:number};
export type TaskReviewLinksModel={kind:'unknown';boardRevision:number|null;reason:'board'|'task'|'record'|'filter'|'window';total:null;matched:null;same:null;different:null;unknown:null;omitted:null;states:null;rows:[]}|{kind:'ready';boardRevision:number;taskRevision:number;total:number;matched:number;same:number;different:number;unknown:number;omitted:number;states:Record<HandoffState,number>;rows:TaskReviewRow[]};
const revision=(v:unknown,min=0):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min;
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Manual same-card/project records only; never a review pass or execution gate. */
export function taskReviewLinks(board:Pick<OfficeBoard,'revision'|'tasks'|'collaborations'>,taskId:string,issuesOnly=false,limit=TASK_REVIEW_DISPLAY_LIMIT):TaskReviewLinksModel{
 const boardRevision=revision(board?.revision)?board.revision:null;
 const unavailable=(reason:'board'|'task'|'record'|'filter'|'window'):TaskReviewLinksModel=>({kind:'unknown',boardRevision,reason,total:null,matched:null,same:null,different:null,unknown:null,omitted:null,states:null,rows:[]});
 if(boardRevision===null||!Array.isArray(board.tasks)||board.tasks.length>500||!Array.isArray(board.collaborations)||board.collaborations.length>500)return unavailable('board');
 if(typeof issuesOnly!=='boolean')return unavailable('filter');
 if(!Number.isSafeInteger(limit)||limit<TASK_REVIEW_DISPLAY_LIMIT||limit>TASK_REVIEW_DISPLAY_MAX||limit%TASK_REVIEW_DISPLAY_LIMIT)return unavailable('window');
 if(!text(taskId))return unavailable('task');const tasks=board.tasks.filter(t=>t?.id===taskId);if(tasks.length!==1)return unavailable('task');const task=tasks[0];
 if(!text(task.projectId)||!text(task.title)||task.source!=='manual'||!revision(task.revision,1)||!['pending','active','blocked','completed'].includes(task.state))return unavailable('record');
 const links=board.collaborations.filter(link=>link?.taskId===taskId&&link.projectId===task.projectId),states:Record<HandoffState,number>={prepared:0,delivered:0,reviewing:0,returned:0,incorporated:0,recheck:0,closed:0},rows:TaskReviewRow[]=[];let same=0,different=0,unconfirmed=0;
 for(const [position,link]of links.entries()){
  const relation=manualReviewArtifact(board,link);
  if(relation.state==='unknown'){unconfirmed++;rows.push({position,state:'unknown',reason:relation.reason});continue;}
  if(relation.state==='same')same++;else different++;states[link.state]++;
  rows.push({position,state:relation.state,kind:link.kind,handoffState:link.state,linkRevision:relation.linkRevision});
 }
 const matching=issuesOnly?rows.filter(row=>row.state==='different'||row.state==='unknown'):rows;
 return {kind:'ready',boardRevision,taskRevision:task.revision,total:links.length,matched:matching.length,same,different,unknown:unconfirmed,omitted:Math.max(0,matching.length-limit),states,rows:matching.slice(0,limit)};
}