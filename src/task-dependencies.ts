import type {OfficeBoard,OfficeTask} from '../shared/contracts.ts';
export type DependencyState='complete'|'incomplete'|'unknown'|'none';
export type DependencyReason='revision'|'record'|'missing'|'duplicate'|'project'|'cycle';
export interface DependencyPreview{state:DependencyState;boardRevision:number|null;completed:number;incomplete:number;unknown:number;total:number|null;reason?:DependencyReason}
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\x00-\x1f\x7f]/.test(v);
const revision=(v:unknown,min=0):v is number=>Number.isSafeInteger(v)&&Number(v)>=min;
/** Snapshot manual records only: this never authorizes execution or certifies work. */
export function taskDependencyPreview(board:Pick<OfficeBoard,'tasks'|'revision'>,taskId:string):DependencyPreview{
 const base:DependencyPreview={state:'unknown',boardRevision:revision(board?.revision)?board.revision:null,completed:0,incomplete:0,unknown:0,total:null};
 if(base.boardRevision===null)return {...base,reason:'revision'};
 if(!id(taskId)||!Array.isArray(board.tasks)||board.tasks.length>500)return {...base,reason:'record'};
 const index=new Map<string,OfficeTask[]>();for(const task of board.tasks)if(task&&id(task.id))index.set(task.id,[...(index.get(task.id)||[]),task]);
 const roots=index.get(taskId);if(!roots)return {...base,reason:'missing'};if(roots.length!==1)return {...base,reason:'duplicate'};const root=roots[0];
 const valid=(task:OfficeTask)=>id(task.projectId)&&task.source==='manual'&&revision(task.revision,1)&&['pending','active','blocked','completed'].includes(task.state)&&Array.isArray(task.dependsOn)&&task.dependsOn.length<=500&&task.dependsOn.every(id)&&new Set(task.dependsOn).size===task.dependsOn.length;
 if(!valid(root))return {...base,reason:'record'};
 const memo=new Map<string,DependencyReason|undefined>();
 const inspect=(key:string,path:Set<string>):DependencyReason|undefined=>{
  if(path.has(key))return 'cycle';if(memo.has(key))return memo.get(key);const matches=index.get(key);if(!matches)return 'missing';if(matches.length!==1)return 'duplicate';const task=matches[0];if(task.projectId!==root.projectId)return 'project';if(!valid(task))return 'record';
  const next=new Set(path);next.add(key);for(const child of task.dependsOn){const problem=inspect(child,next);if(problem){memo.set(key,problem);return problem;}}memo.set(key,undefined);
 };
 const model={...base,total:root.dependsOn.length};
 for(const key of root.dependsOn){const problem=inspect(key,new Set([root.id]));if(problem){model.unknown++;model.reason??=problem;}else if(index.get(key)![0].state==='completed')model.completed++;else model.incomplete++;}
 model.state=model.unknown?'unknown':!model.total?'none':model.incomplete?'incomplete':'complete';return model;
}
