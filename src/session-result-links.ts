import type {OfficeBoard,OfficeTask,Session} from '../shared/contracts.ts';
export interface SessionResultTarget{kind:'manual-completed';workspace:string;mobile:boolean;sessionId:string;projectId:string;taskId:string;boardRevision:number;taskRevision:number}
export interface SessionResultChoice{title:string;state:'completed';target:SessionResultTarget}
export const SESSION_RESULT_CHOICE_LIMIT=10;
export type SessionResultLink={kind:'unknown';boardRevision:number|null;reason:'workspace'|'board'|'session'|'record'|'duplicate'|'project'}|{kind:'none';boardRevision:number}|({kind:'linked';boardRevision:number}&SessionResultChoice)|{kind:'multiple';boardRevision:number;total:number;omitted:number;choices:SessionResultChoice[]};
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const revision=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
/** Explicit completed manual-card records only. No claim of actual session success or produced artifacts. */
export function sessionResultLink(sessionId:string,sessions:readonly Session[],board:OfficeBoard|undefined,scope:{workspace:unknown;mobile:boolean}):SessionResultLink{
 const boardRevision=revision(board?.revision)?board!.revision:null,unknown=(reason:Extract<SessionResultLink,{kind:'unknown'}>['reason']):SessionResultLink=>({kind:'unknown',boardRevision,reason});
 if(!scope||typeof scope.workspace!=='string'||!scope.workspace.length||scope.workspace.length>4096||scope.workspace.trim()!==scope.workspace||/[\p{Cc}\p{Cf}]/u.test(scope.workspace)||typeof scope.mobile!=='boolean')return unknown('workspace');
 if(boardRevision===null||!Array.isArray(board?.tasks)||board.tasks.length>500)return unknown('board');
 const roots=id(sessionId)?sessions.filter(s=>s?.id===sessionId):[];if(roots.length!==1||!id(roots[0].projectId))return unknown('session');const session=roots[0];
 const counts=new Map<string,number>();for(const task of board.tasks)if(task&&id(task.id))counts.set(task.id,(counts.get(task.id)||0)+1);
 const assigned=board.tasks.filter(t=>t?.ownerSessionId===sessionId);
 for(const task of assigned){if(!id(task.id)||!id(task.projectId)||task.source!=='manual'||!revision(task.revision,1)||!['pending','active','blocked','completed'].includes(task.state))return unknown('record');if(counts.get(task.id)!==1)return unknown('duplicate');if(task.projectId!==session.projectId)return unknown('project');}
 const current=assigned.filter((t):t is OfficeTask&{state:'completed'}=>t.state==='completed');if(!current.length)return {kind:'none',boardRevision};
 for(const task of current)if(typeof task.title!=='string'||!task.title.trim()||task.title.length>300||/[\p{Cc}\p{Cf}]/u.test(task.title))return unknown('record');
 const workspace=scope.workspace;
 const choices=current.slice(0,SESSION_RESULT_CHOICE_LIMIT).map(task=>({title:task.title,state:task.state,target:{kind:'manual-completed' as const,workspace,mobile:scope.mobile,sessionId,projectId:session.projectId,taskId:task.id,boardRevision,taskRevision:task.revision}}));
 return current.length===1?{kind:'linked',boardRevision,...choices[0]}:{kind:'multiple',boardRevision,total:current.length,omitted:current.length-choices.length,choices};
}
export interface SessionResultContext{workspace:unknown;sessions:readonly Session[];board:OfficeBoard|undefined;selectedSessionId:string|null;projectId:string;mobile:boolean}
export function canOpenSessionResult(target:SessionResultTarget,context:SessionResultContext){
 if(context.selectedSessionId!==target.sessionId||(context.projectId!=='all'&&context.projectId!==target.projectId))return false;const current=sessionResultLink(target.sessionId,context.sessions,context.board,context),choices=current.kind==='linked'?[current]:current.kind==='multiple'?current.choices:[];return choices.some(choice=>Object.keys(choice.target).every(k=>choice.target[k as keyof SessionResultTarget]===target[k as keyof SessionResultTarget]));
}
