import type {Session} from '../shared/contracts.ts';
import {isSessionProviderFilter,type SessionProviderFilter} from './session-provider-filter.ts';
export const QUICK_SESSION_LIMIT=10,QUICK_SESSION_QUERY_LIMIT=80,QUICK_SESSION_SOURCE_LIMIT=5000;
export interface QuickSessionScope {workspace:string;projectId:string;officeQuery:string;listProvider:SessionProviderFilter}
export interface QuickSessionTarget {id:string;provider:'codex'|'claude'|'work';projectId:string;label:string;scope:QuickSessionScope}
export interface QuickSessionContext {source:readonly Session[];listed:readonly Session[];scope:QuickSessionScope;enabled:boolean;mobile:boolean;composing:boolean;selectedId:string|null}
export type QuickSessionSearch={kind:'unavailable';reason:'scope'|'source'|'query';rows:[]}|{kind:'ready';total:number;eligible:number;unconfirmed:number;matched:number;omitted:number;rows:QuickSessionTarget[]};
const safe=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
const scopeValid=(scope:QuickSessionScope)=>!!scope&&safe(scope.workspace,4096)&&safe(scope.projectId,200)&&typeof scope.officeQuery==='string'&&scope.officeQuery.length<=2000&&!/[\p{Cc}\p{Cf}]/u.test(scope.officeQuery)&&isSessionProviderFilter(scope.listProvider);
const sameScope=(a:QuickSessionScope,b:QuickSessionScope)=>scopeValid(a)&&scopeValid(b)&&a.workspace===b.workspace&&a.projectId===b.projectId&&a.officeQuery===b.officeQuery&&a.listProvider===b.listProvider;
export const normalizeManualSessionName=(name:string)=>name.replace(/ *[\t\r\n][ \t\r\n]*/g,' ');
const label=(session:Session):string|undefined=>{
 const manualName=session.manualProfile?.name,raw=manualName??session.title;
 if(raw===undefined||raw==='')return '이름 미제공';
 if(typeof raw!=='string'||raw.length>300)return;
 const display=manualName==null?raw:normalizeManualSessionName(raw);
 if(/[\p{Cc}\p{Cf}]/u.test(display))return;
 return display.trim().slice(0,100)||'이름 미제공';
};
function candidates(source:readonly Session[],listed:readonly Session[],scope:QuickSessionScope):QuickSessionTarget[]|undefined{
 if(!scopeValid(scope)||!Array.isArray(source)||!Array.isArray(listed)||source.length>QUICK_SESSION_SOURCE_LIMIT||listed.length>QUICK_SESSION_SOURCE_LIMIT)return;
 const full=new Map<string,Session[]>(),counts=new Map<string,number>();for(const session of source){if(!session||!safe(session.id,1000))continue;const rows=full.get(session.id)||[];rows.push(session);full.set(session.id,rows);}for(const session of listed)if(session&&safe(session.id,1000))counts.set(session.id,(counts.get(session.id)||0)+1);
 const rows:QuickSessionTarget[]=[];for(const session of listed){if(!session||!safe(session.id,1000)||counts.get(session.id)!==1)continue;const matches=full.get(session.id);if(matches?.length!==1)continue;const current=matches[0],name=label(current);if(!['codex','claude','work'].includes(current.provider||'')||!safe(current.projectId,200)||!name||current.provider!==session.provider||current.projectId!==session.projectId||name!==label(session)||(scope.projectId!=='all'&&scope.projectId!==current.projectId)||(scope.listProvider!=='all'&&scope.listProvider!==current.provider))continue;rows.push({id:current.id,provider:current.provider as QuickSessionTarget['provider'],projectId:current.projectId,label:name,scope:{...scope}});}
 return rows;
}
/** Current supplied list only, validated against the whole received source for duplicate IDs. No inference or lookup. */
export function searchQuickSessions(source:readonly Session[],listed:readonly Session[],scope:QuickSessionScope,query:unknown):QuickSessionSearch{
 if(!scopeValid(scope))return {kind:'unavailable',reason:'scope',rows:[]};
 if(typeof query!=='string'||query.length>QUICK_SESSION_QUERY_LIMIT||/[\p{Cc}\p{Cf}]/u.test(query))return {kind:'unavailable',reason:'query',rows:[]};const rows=candidates(source,listed,scope);if(!rows)return {kind:'unavailable',reason:'source',rows:[]};const words=query.normalize('NFC').toLowerCase().trim().split(/\s+/u).filter(Boolean),matches=rows.filter(row=>{const text=(row.label+' '+row.id+' '+row.provider+' '+quickSessionProvider(row.provider)+' '+row.projectId).normalize('NFC').toLowerCase();return words.every(word=>text.includes(word));});
 return {kind:'ready',total:listed.length,eligible:rows.length,unconfirmed:listed.length-rows.length,matched:matches.length,omitted:Math.max(0,matches.length-QUICK_SESSION_LIMIT),rows:matches.slice(0,QUICK_SESSION_LIMIT)};
}
export function canOpenQuickSession(target:QuickSessionTarget,context:QuickSessionContext):boolean{
 if(!target||!context||!context.enabled||context.composing||!sameScope(target.scope,context.scope))return false;const rows=candidates(context.source,context.listed,context.scope);return !!rows?.some(row=>row.id===target.id&&row.provider===target.provider&&row.projectId===target.projectId&&row.label===target.label);
}
export const quickSessionProvider=(provider:QuickSessionTarget['provider'])=>provider==='codex'?'Codex':provider==='claude'?'Claude Code':'ChatGPT Work · 목록';
export const shortQuickSessionId=(value:string)=>value.length>48?value.slice(0,24)+'…'+value.slice(-8):value;
