import type {AttentionIncident} from './attention-state.ts';

// Prefixing project IDs keeps literal IDs such as "all" distinct from UI scopes.
export const projectScope=(id:string)=>`project:${id}`;
const validId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=500&&id.trim()===id&&!/[\p{Cc}\p{Cf}]/u.test(id);
const isConnection=(item:AttentionIncident)=>item.kind==='disconnected'||item.kind==='recovered';
export function attentionProjectOptions(items:readonly AttentionIncident[]){
 const ids=new Set<string>();
 for(const item of items)if(!isConnection(item)&&validId(item.projectId))ids.add(item.projectId);
 return [...ids].sort().map(id=>({value:projectScope(id),label:id}));
}
/** Filtering is a view only; connection incidents never belong to a project. */
export function matchesAttentionProject(item:AttentionIncident,scope:string):boolean{
 if(scope==='all')return true;
 const connection=isConnection(item);
 if(scope==='connection')return connection;
 return !connection&&validId(item.projectId)&&scope===projectScope(item.projectId);
}
