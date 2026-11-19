import type {OfficeBoard,OfficeTask} from '../shared/contracts.ts';
export type DependencyState='complete'|'incomplete'|'unknown'|'none';
export type DependencyReason='revision'|'record'|'missing'|'duplicate'|'project'|'cycle';
export interface DependencyPreview{state:DependencyState;boardRevision:number|null;completed:number;incomplete:number;unknown:number;total:number|null;reason?:DependencyReason}
export interface DependencyItem{position:number;state:OfficeTask['state']|'unknown';title?:string;taskRevision?:number;reason?:DependencyReason}
export interface DependencyDetails extends DependencyPreview{items:DependencyItem[];omitted:number|null}
export const dependencyDetailLimit=20;
export const dependencyTraceLimit=8;
export type DependencyTrace={available:false}|{available:true;boardRevision:number;rootRevision:number;position:number;terminalPosition:number;reason:DependencyReason;steps:Array<{edgePosition:number;title:string;taskRevision:number;state:OfficeTask['state']}>;totalSteps:number;omitted:number};
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\x00-\x1f\x7f]/.test(v);
const title=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const revision=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
/** Snapshot manual records only: never execution authorization or work certification. */
function analyze(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string,details:boolean,issuesOnly=false,tracePosition?:number):DependencyDetails&{trace?:DependencyTrace}{
 const base:DependencyDetails={state:'unknown',boardRevision:revision(board?.revision)?board.revision:null,completed:0,incomplete:0,unknown:0,total:null,items:[],omitted:null};
 if(base.boardRevision===null)return {...base,reason:'revision'};
 if(!id(taskId)||!Array.isArray(board.tasks)||board.tasks.length>500)return {...base,reason:'record'};
 const index=new Map<string,OfficeTask[]>();for(const task of board.tasks)if(task&&id(task.id))index.set(task.id,[...(index.get(task.id)||[]),task]);
 const roots=index.get(taskId);if(!roots)return {...base,reason:'missing'};if(roots.length!==1)return {...base,reason:'duplicate'};const root=roots[0];
 const valid=(task:OfficeTask)=>id(task.projectId)&&title(task.title)&&task.source==='manual'&&revision(task.revision,1)&&['pending','active','blocked','completed'].includes(task.state)&&Array.isArray(task.dependsOn)&&task.dependsOn.length<=500&&task.dependsOn.every(id)&&new Set(task.dependsOn).size===task.dependsOn.length;
 if(!valid(root))return {...base,reason:'record'};
 const memo=new Map<string,DependencyReason|undefined>();
 const inspect=(key:string,path:Set<string>):DependencyReason|undefined=>{
  if(path.has(key))return 'cycle';if(memo.has(key))return memo.get(key);const matches=index.get(key);if(!matches)return 'missing';if(matches.length!==1)return 'duplicate';const task=matches[0];if(task.projectId!==root.projectId)return 'project';if(!valid(task))return 'record';
  const next=new Set(path);next.add(key);for(const child of task.dependsOn){const problem=inspect(child,next);if(problem){memo.set(key,problem);return problem;}}memo.set(key,undefined);
 };
 const model:DependencyDetails&{trace?:DependencyTrace}={...base,total:root.dependsOn.length,omitted:details&&!issuesOnly?Math.max(0,root.dependsOn.length-dependencyDetailLimit):0};
 let matching=0;
 for(const [position,key] of root.dependsOn.entries()){
  const problem=inspect(key,new Set([root.id]));
  if(problem){model.unknown++;model.reason??=problem;}else if(index.get(key)![0].state==='completed')model.completed++;else model.incomplete++;
  if(problem&&tracePosition===position){
   // Follow only the first failing branch in this received graph; never expand all possible paths.
   const steps:Extract<DependencyTrace,{available:true}>['steps']=[];let totalSteps=0,terminalPosition=position,terminal:DependencyReason|undefined;
   const trace=(key:string,path:Set<string>,edgePosition:number):void=>{
    terminalPosition=edgePosition;if(path.has(key)){terminal='cycle';return;}
    const matches=index.get(key);if(!matches){terminal='missing';return;}if(matches.length!==1){terminal='duplicate';return;}
    const task=matches[0];if(task.projectId!==root.projectId){terminal='project';return;}if(!valid(task)){terminal='record';return;}
    totalSteps++;if(steps.length<dependencyTraceLimit)steps.push({edgePosition,title:task.title,taskRevision:task.revision,state:task.state});
    const next=new Set(path);next.add(key);for(const [childPosition,child]of task.dependsOn.entries())if(inspect(child,next)){trace(child,next,childPosition);return;}
   };
   trace(key,new Set([root.id]),position);
   if(terminal)model.trace={available:true,boardRevision:base.boardRevision!,rootRevision:root.revision,position,terminalPosition,reason:terminal,steps,totalSteps,omitted:Math.max(0,totalSteps-steps.length)};
  }
  const task=problem?undefined:index.get(key)![0];
  if(!issuesOnly||problem||task!.state!=='completed'){matching++;if(details&&model.items.length<dependencyDetailLimit)model.items.push(problem?{position,state:'unknown',reason:problem}:{position,state:task!.state,title:task!.title,taskRevision:task!.revision});}
 }
 if(details&&issuesOnly)model.omitted=Math.max(0,matching-model.items.length);
 model.state=model.unknown?'unknown':!model.total?'none':model.incomplete?'incomplete':'complete';return model;
}
export function taskDependencyPreview(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string):DependencyPreview{
 const {items:_,omitted:__,...preview}=analyze(board,taskId,false);return preview;
}
export function taskDependencyDetails(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string):DependencyDetails{return analyze(board,taskId,true);}

/** Original direct ordinals and full summary; only unresolved manual records enter the bounded list. */
export function taskDependencyIssues(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string):DependencyDetails{return analyze(board,taskId,true,true);}

/** First unknown branch for one original direct ordinal, with bounded safe same-project labels only. */
export function taskDependencyTrace(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string,position:unknown):DependencyTrace{
 if(!Number.isSafeInteger(position)||Number(position)<0||Number(position)>=500)return {available:false};
 return analyze(board,taskId,false,false,Number(position)).trace||{available:false};
}