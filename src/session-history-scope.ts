import type {Project,Session} from '../shared/contracts.ts';
export type SessionHistoryTarget={sessionId:string;projectId:string;provider:'codex'|'claude'};
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=200&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
export function sessionHistoryScope(sessionId:string,sessions:readonly Session[],projects:readonly Project[]):{kind:'ready';target:SessionHistoryTarget}|{kind:'unavailable';reason:'session'|'project'|'unsupported'|'id'}{
 const found=sessions.filter(s=>s&&s.id===sessionId);if(found.length!==1)return {kind:'unavailable',reason:'session'};const s=found[0];
 if(!id(s.id)||!id(s.projectId)||s.projectId==='all')return {kind:'unavailable',reason:'id'};
 if(s.provider!=='codex'&&s.provider!=='claude')return {kind:'unavailable',reason:'unsupported'};
 const p=projects.filter(p=>p&&p.id===s.projectId);if(p.length!==1||p[0].enabled!==true)return {kind:'unavailable',reason:'project'};
 return {kind:'ready',target:{sessionId:s.id,projectId:s.projectId,provider:s.provider}};
}
export function prepareSessionHistoryForm<T extends {projectId:string;sessionId:string}>(form:T,target:SessionHistoryTarget,busy:boolean,reviewing:boolean):T|null{
 if(busy||!id(target.sessionId)||!id(target.projectId)||target.projectId==='all'||!['codex','claude'].includes(target.provider))return null;
 const changed=form.projectId!==target.projectId||form.sessionId!==target.sessionId;if(changed&&reviewing)return null;
 return {...form,projectId:target.projectId,sessionId:target.sessionId};
}
