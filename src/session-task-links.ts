import type {OfficeBoard,OfficeTask,Session} from '../shared/contracts.ts';
export interface SessionTaskTarget{sessionId:string;projectId:string;taskId:string;boardRevision:number;taskRevision:number}
export interface SessionTaskChoice{title:string;state:'active'|'blocked';target:SessionTaskTarget}
export const SESSION_TASK_CHOICE_LIMIT=10;
export type SessionTaskLink={kind:'unknown';boardRevision:number|null;reason:'board'|'session'|'record'|'duplicate'|'project'}|{kind:'none';boardRevision:number}|({kind:'linked';boardRevision:number}&SessionTaskChoice)|{kind:'multiple';boardRevision:number;total:number;omitted:number;choices:SessionTaskChoice[]};
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const revision=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
/** Explicit manual ownership only. Session.stage, names, summaries and observed phase are not joins. */
export function sessionTaskLink(sessionId:string,sessions:readonly Session[],board:OfficeBoard|undefined):SessionTaskLink{
 const boardRevision=revision(board?.revision)?board!.revision:null,unknown=(reason:Extract<SessionTaskLink,{kind:'unknown'}>['reason']):SessionTaskLink=>({kind:'unknown',boardRevision,reason});
 if(boardRevision===null||!Array.isArray(board?.tasks)||board.tasks.length>500)return unknown('board');
 const roots=id(sessionId)?sessions.filter(s=>s?.id===sessionId):[];if(roots.length!==1||!id(roots[0].projectId))return unknown('session');const session=roots[0];
 const counts=new Map<string,number>();for(const task of board.tasks)if(task&&id(task.id))counts.set(task.id,(counts.get(task.id)||0)+1);
 const assigned=board.tasks.filter(t=>t?.ownerSessionId===sessionId);
 for(const task of assigned){if(!id(task.id)||!id(task.projectId)||task.source!=='manual'||!revision(task.revision,1)||!['pending','active','blocked','completed'].includes(task.state))return unknown('record');if(counts.get(task.id)!==1)return unknown('duplicate');if(task.projectId!==session.projectId)return unknown('project');}
 const current=assigned.filter((t):t is OfficeTask&{state:'active'|'blocked'}=>t.state==='active'||t.state==='blocked');if(!current.length)return {kind:'none',boardRevision};
 for(const task of current)if(typeof task.title!=='string'||!task.title.trim()||task.title.length>300||/[\p{Cc}\p{Cf}]/u.test(task.title))return unknown('record');
 const choices=current.slice(0,SESSION_TASK_CHOICE_LIMIT).map(task=>({title:task.title,state:task.state,target:{sessionId,projectId:session.projectId,taskId:task.id,boardRevision,taskRevision:task.revision}}));
 return current.length===1?{kind:'linked',boardRevision,...choices[0]}:{kind:'multiple',boardRevision,total:current.length,omitted:current.length-choices.length,choices};
}
export interface SessionTaskContext{sessions:readonly Session[];board:OfficeBoard|undefined;selectedSessionId:string|null;projectId:string;mobile:boolean}
export function canOpenSessionTask(target:SessionTaskTarget,context:SessionTaskContext){
 if(context.selectedSessionId!==target.sessionId||(context.projectId!=='all'&&context.projectId!==target.projectId))return false;const current=sessionTaskLink(target.sessionId,context.sessions,context.board),choices=current.kind==='linked'?[current]:current.kind==='multiple'?current.choices:[];return choices.some(choice=>Object.keys(choice.target).every(k=>choice.target[k as keyof SessionTaskTarget]===target[k as keyof SessionTaskTarget]));
}
