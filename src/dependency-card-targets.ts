import type {OfficeBoard} from '../shared/contracts.ts';
import {taskDependencyDetails,taskDependencyIssues} from './task-dependencies.ts';
import {quickTaskTargets,canFocusQuickTask,type QuickTaskScope,type QuickTaskTarget,type QuickTaskContext} from './task-quick-find.ts';
export interface DependencyCardTarget {root:QuickTaskTarget;target:QuickTaskTarget;position:number;issuesOnly:boolean}
/** Current manual graph and already rendered same-view cards; never execution eligibility. */
export function dependencyCardView(board:Pick<OfficeBoard,'tasks'|'revision'>,scope:QuickTaskScope,taskId:string,issuesOnly=false,providedCards?:ReadonlyMap<string,QuickTaskTarget>){
 const model=issuesOnly?taskDependencyIssues(board,taskId):taskDependencyDetails(board,taskId),targets=new Map<number,DependencyCardTarget>();
 const cards=providedCards||new Map(quickTaskTargets(board,scope).map(t=>[t.id,t])),root=cards.get(taskId),record=root&&board.tasks.every(Boolean)?board.tasks.find(t=>t?.id===root.id):undefined;
 if(!root||!record||!Array.isArray(record.dependsOn))return {model,targets};
 for(const item of model.items){if(item.state==='unknown')continue;const target=cards.get(record.dependsOn[item.position]);if(target&&target.projectId===root.projectId&&target.title===item.title&&target.taskRevision===item.taskRevision)targets.set(item.position,{root,target,position:item.position,issuesOnly});}
 return {model,targets};
}
export function canFocusDependencyCard(request:DependencyCardTarget,current:QuickTaskContext){
 if(!request||!current?.board||!Number.isSafeInteger(request.position)||request.position<0||request.position>=500||typeof request.issuesOnly!=='boolean'||!canFocusQuickTask(request.root,current)||!canFocusQuickTask(request.target,current))return false;
 const next=dependencyCardView(current.board,current.scope,request.root.id,request.issuesOnly).targets.get(request.position);
 return !!next&&next.target.id===request.target.id;
}
