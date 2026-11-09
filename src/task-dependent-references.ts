import type {OfficeBoard,OfficeTask} from '../shared/contracts.ts';
export const DEPENDENT_REFERENCE_LIMIT=20;
export interface DependentReference {position:number;title:string;state:OfficeTask['state'];taskRevision:number}
export interface DependentReferences {state:'received'|'unknown';boardRevision:number|null;examined:number|null;count:number|null;unconfirmed:number|null;omitted:number|null;items:DependentReference[]}
export interface DependentReferenceIndex {available:boolean;boardRevision:number|null;models:ReadonlyMap<string,DependentReferences>}
const text=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=300&&value===value.trim()&&!/[\p{Cc}\p{Cf}]/u.test(value);
const revision=(value:unknown,min=0):value is number=>Number.isSafeInteger(value)&&Number(value)>=min;
const record=(task:OfficeTask)=>text(task.id)&&text(task.projectId)&&text(task.title)&&task.source==='manual'&&revision(task.revision,1)&&['pending','active','blocked','completed'].includes(task.state)&&Array.isArray(task.dependsOn)&&task.dependsOn.length<=500&&task.dependsOn.every(text)&&new Set(task.dependsOn).size===task.dependsOn.length;
const unknown=(boardRevision:number|null):DependentReferences=>({state:'unknown',boardRevision,examined:null,count:null,unconfirmed:null,omitted:null,items:[]});
/** One bounded index per board render; no graph traversal, persistent cache or execution gate. */
export function taskDependentReferenceIndex(board:Pick<OfficeBoard,'tasks'|'revision'>):DependentReferenceIndex{
 const boardRevision=revision(board?.revision)?board.revision:null,models=new Map<string,DependentReferences>();
 if(boardRevision===null||!Array.isArray(board?.tasks)||board.tasks.length>500)return {available:false,boardRevision,models};
 const ids=new Map<string,number>();for(const task of board.tasks)if(task&&text(task.id))ids.set(task.id,(ids.get(task.id)||0)+1);
 const eligible=new Map<string,OfficeTask>(),projectRows=new Map<string,number>(),unconfirmed=new Map<string,number>();
 for(const task of board.tasks){if(!task||!text(task.projectId))continue;projectRows.set(task.projectId,(projectRows.get(task.projectId)||0)+1);if(record(task)&&ids.get(task.id)===1)eligible.set(task.id,task);else unconfirmed.set(task.projectId,(unconfirmed.get(task.projectId)||0)+1);}
 for(const task of eligible.values())models.set(task.id,{state:'received',boardRevision,examined:projectRows.get(task.projectId)!-1,count:0,unconfirmed:unconfirmed.get(task.projectId)||0,omitted:0,items:[]});
 for(const [position,task] of board.tasks.entries()){
  if(!task||eligible.get(task.id)!==task)continue;
  for(const id of task.dependsOn){const target=eligible.get(id);if(!target||target===task||target.projectId!==task.projectId)continue;const model=models.get(id)!;model.count!++;if(model.items.length<DEPENDENT_REFERENCE_LIMIT)model.items.push({position,title:task.title,state:task.state,taskRevision:task.revision});}
 }
 for(const model of models.values())model.omitted=model.count!-model.items.length;
 return {available:true,boardRevision,models};
}
export function dependentReferenceView(index:DependentReferenceIndex,taskId:string):DependentReferences{return index.available&&text(taskId)&&index.models.has(taskId)?index.models.get(taskId)!:unknown(index.boardRevision);}
/** Declared direct references in other same-project manual rows, preserving received order. */
export function taskDependentReferences(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string):DependentReferences{return dependentReferenceView(taskDependentReferenceIndex(board),taskId);}