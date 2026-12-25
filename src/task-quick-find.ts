import type {OfficeBoard,OfficeTask} from '../shared/contracts.ts';
import {stageLabels,taskStateLabels} from '../shared/contracts.ts';
export const QUICK_TASK_LIMIT=10,QUICK_TASK_QUERY_LIMIT=80;
export interface QuickTaskScope {workspace:string;projectId:string;idPrefix:string}
export interface QuickTaskTarget {id:string;projectId:string;title:string;state:OfficeTask['state'];stage:OfficeTask['stage'];boardRevision:number;taskRevision:number;scope:QuickTaskScope}
export interface QuickTaskContext {board:OfficeBoard|undefined;scope:QuickTaskScope;busy:boolean;composing:boolean}
export interface QuickTaskNavigation {scope:QuickTaskScope;busy:boolean;getCurrent:()=>QuickTaskContext;cards?:ReadonlyMap<string,QuickTaskTarget>}
const text=(v:unknown,max:number,empty=false):v is string=>typeof v==='string'&&(empty||v.length>0)&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const revision=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
const scopeValid=(s:QuickTaskScope)=>!!s&&text(s.workspace,4200)&&text(s.projectId,300)&&text(s.idPrefix,100,true);
function candidates(board:Pick<OfficeBoard,'tasks'|'revision'>|undefined,scope:QuickTaskScope){
 if(!scopeValid(scope)||!revision(board?.revision)||!Array.isArray(board?.tasks)||board.tasks.length>500)return;
 const counts=new Map<string,number>();for(const t of board.tasks)if(t&&text(t.id,300))counts.set(t.id,(counts.get(t.id)||0)+1);
 const rows:QuickTaskTarget[]=[],inView=board.tasks.filter(t=>t&&(scope.projectId==='all'||t.projectId===scope.projectId));
 for(const t of inView){if(!text(t.id,300)||counts.get(t.id)!==1||!text(t.projectId,300)||!text(t.title,300)||t.source!=='manual'||!revision(t.revision,1)||typeof t.state!=='string'||!Object.hasOwn(taskStateLabels,t.state)||typeof t.stage!=='string'||!Object.hasOwn(stageLabels,t.stage))continue;rows.push({id:t.id,projectId:t.projectId,title:t.title,state:t.state,stage:t.stage,boardRevision:board.revision,taskRevision:t.revision,scope:{...scope}});}
 return {rows,total:board.tasks.length,inView:inView.length};
}
/** Every confirmed card of the current view in received order; empty when the board or scope is unusable. */
export const quickTaskTargets=(board:Pick<OfficeBoard,'tasks'|'revision'>|undefined,scope:QuickTaskScope)=>candidates(board,scope)?.rows||[];
export function searchQuickTasks(board:OfficeBoard|undefined,scope:QuickTaskScope,query:unknown){
 if(typeof query!=='string'||query.length>QUICK_TASK_QUERY_LIMIT||/[\p{Cc}\p{Cf}]/u.test(query))return {kind:'unavailable' as const,rows:[]};const model=candidates(board,scope);if(!model)return {kind:'unavailable' as const,rows:[]};const words=query.normalize('NFC').toLowerCase().trim().split(/\s+/u).filter(Boolean),matches=model.rows.filter(t=>{const value=[t.title,t.id,t.projectId,t.state,taskStateLabels[t.state],t.stage,stageLabels[t.stage]].join(' ').normalize('NFC').toLowerCase();return words.every(w=>value.includes(w));});
 return {kind:'ready' as const,total:model.total,inView:model.inView,eligible:model.rows.length,unconfirmed:model.inView-model.rows.length,matched:matches.length,omitted:Math.max(0,matches.length-QUICK_TASK_LIMIT),rows:matches.slice(0,QUICK_TASK_LIMIT)};
}
export function canFocusQuickTask(target:QuickTaskTarget,current:QuickTaskContext){
 if(!target||!current||current.busy!==false||current.composing!==false||!scopeValid(target.scope)||!scopeValid(current.scope)||target.scope.workspace!==current.scope.workspace||target.scope.projectId!==current.scope.projectId||target.scope.idPrefix!==current.scope.idPrefix)return false;
 return !!candidates(current.board,current.scope)?.rows.some(t=>t.id===target.id&&t.projectId===target.projectId&&t.title===target.title&&t.state===target.state&&t.stage===target.stage&&t.boardRevision===target.boardRevision&&t.taskRevision===target.taskRevision);
}
