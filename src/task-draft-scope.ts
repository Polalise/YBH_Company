import type {Project} from '../shared/contracts.ts';
const identity=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
/** Omitted scope is only for standalone legacy consumers. Supplied malformed scopes are never equivalent. */
export function taskDraftWorkspace(value:unknown):string|undefined{return value===undefined?'legacy-local-component':identity(value,4096)?'workspace:'+value:undefined;}
export function taskDraftScope(projects:readonly Pick<Project,'id'|'name'>[],viewId:unknown,draftId:unknown,openedWorkspace:string|undefined,currentWorkspace:string|undefined){
 const validRows=Array.isArray(projects)&&projects.length<=1000,validDraft=validRows&&identity(draftId,200)&&projects.filter(p=>p?.id===draftId).length===1,validView=validRows&&identity(viewId,200)&&(viewId==='all'||projects.filter(p=>p?.id===viewId).length===1),scopeMatches=typeof openedWorkspace==='string'&&typeof currentWorkspace==='string'&&openedWorkspace.length>0&&openedWorkspace===currentWorkspace,outsideView=validView&&validDraft&&viewId!=='all'&&viewId!==draftId;
 const project=validDraft?projects.find(p=>p.id===draftId):undefined,label=project&&typeof project.name==='string'&&project.name.trim()&&!/[\p{Cc}\p{Cf}]/u.test(project.name)?project.name.trim().slice(0,100):identity(draftId,200)?draftId:'미지정';
 return {validDraft,validView,scopeMatches,outsideView,canSave:validDraft&&validView&&scopeMatches&&!outsideView,label};
}
