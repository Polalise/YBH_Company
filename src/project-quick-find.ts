import type {Project} from '../shared/contracts.ts';
export const QUICK_PROJECT_LIMIT=10,QUICK_PROJECT_QUERY_LIMIT=80,QUICK_PROJECT_SOURCE_LIMIT=1000;
export interface QuickProjectScope {workspace:string;projectId:string}
export interface QuickProjectTarget {id:string;name:string;root:string;label:string;scope:QuickProjectScope}
export interface QuickProjectContext {source:readonly Project[];scope:QuickProjectScope;enabled:boolean;mobile:boolean;composing:boolean}
const safe=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const validScope=(s:QuickProjectScope)=>!!s&&safe(s.workspace,4096)&&safe(s.projectId,200);
function candidates(source:readonly Project[],scope:QuickProjectScope):QuickProjectTarget[]|undefined{
 if(!validScope(scope)||!Array.isArray(source)||source.length>QUICK_PROJECT_SOURCE_LIMIT)return;
 const counts=new Map<string,number>();for(const p of source)if(p&&safe(p.id,200))counts.set(p.id,(counts.get(p.id)||0)+1);
 const rows:QuickProjectTarget[]=[];for(const p of source){if(!p||!safe(p.id,200)||p.id==='all'||counts.get(p.id)!==1||p.enabled!==true||!safe(p.root,4096)||!safe(p.name,300))continue;rows.push({id:p.id,name:p.name,root:p.root,label:p.name.slice(0,100),scope:{...scope}});}
 if(scope.projectId!=='all'&&!rows.some(p=>p.id===scope.projectId))return;return rows;
}
export function searchQuickProjects(source:readonly Project[],scope:QuickProjectScope,query:unknown){
 if(typeof query!=='string'||query.length>QUICK_PROJECT_QUERY_LIMIT||/[\p{Cc}\p{Cf}]/u.test(query))return {kind:'unavailable' as const,rows:[]};const rows=candidates(source,scope);if(!rows)return {kind:'unavailable' as const,rows:[]};
 const words=query.normalize('NFC').toLowerCase().trim().split(/\s+/u).filter(Boolean),matches=rows.filter(row=>words.every(word=>(row.label+' '+row.id).normalize('NFC').toLowerCase().includes(word)));
 return {kind:'ready' as const,total:source.length,eligible:rows.length,unconfirmed:source.length-rows.length,matched:matches.length,omitted:Math.max(0,matches.length-QUICK_PROJECT_LIMIT),rows:matches.slice(0,QUICK_PROJECT_LIMIT)};
}
export function canOpenQuickProject(target:QuickProjectTarget,context:QuickProjectContext,afterSelection=false){
 if(!target||!context||!context.enabled||context.composing||!validScope(target.scope)||!validScope(context.scope)||context.scope.workspace!==target.scope.workspace||context.scope.projectId!==(afterSelection?target.id:target.scope.projectId))return false;
 return !!candidates(context.source,context.scope)?.some(p=>p.id===target.id&&p.name===target.name&&p.root===target.root&&p.label===target.label);
}
