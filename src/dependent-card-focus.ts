import type {OfficeBoard} from '../shared/contracts.ts';
import {taskDependentReferences,dependentReferenceView,type DependentReferenceIndex} from './task-dependent-references.ts';
import {quickTaskTargets,canFocusQuickTask,type QuickTaskTarget,type QuickTaskScope,type QuickTaskContext} from './task-quick-find.ts';
import {browserDependencyCardHost,type DependencyCardFocusHost} from './dependency-card-focus.ts';
import {focusQuickTask} from './quick-task-focus.ts';
export interface DependentCardTarget {root:QuickTaskTarget;target:QuickTaskTarget;position:number}
/** Declared direct reference only; the source card can still have other unresolved relationships. */
export function dependentCardView(board:Pick<OfficeBoard,'tasks'|'revision'>,scope:QuickTaskScope,taskId:string,index?:DependentReferenceIndex,providedCards?:ReadonlyMap<string,QuickTaskTarget>){
 const model=index?dependentReferenceView(index,taskId):taskDependentReferences(board,taskId),targets=new Map<number,DependentCardTarget>();
 const cards=providedCards||new Map(quickTaskTargets(board,scope).map(t=>[t.id,t])),root=cards.get(taskId);
 if(root)for(const item of model.items){const record=board.tasks[item.position],target=record?cards.get(record.id):undefined;if(target&&target.projectId===root.projectId&&target.title===item.title&&target.state===item.state&&target.taskRevision===item.taskRevision)targets.set(item.position,{root,target,position:item.position});}
 return {model,targets};
}
export function canFocusDependentCard(request:DependentCardTarget,current:QuickTaskContext){
 if(!request||!current?.board||!Number.isSafeInteger(request.position)||request.position<0||request.position>=500||!canFocusQuickTask(request.root,current)||!canFocusQuickTask(request.target,current))return false;
 const next=dependentCardView(current.board,current.scope,request.root.id).targets.get(request.position);return !!next&&next.target.id===request.target.id;
}
export function focusDependentCard(request:DependentCardTarget,trigger:HTMLElement,getCurrent:()=>QuickTaskContext,host:DependencyCardFocusHost=browserDependencyCardHost()){
 const current=getCurrent();return canFocusDependentCard(request,current)&&host.rootMatches(request,trigger)&&focusQuickTask(request.target,trigger,()=>current,host);
}