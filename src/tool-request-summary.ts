import type {Activity,Session} from '../shared/contracts.ts';
export const TOOL_MARKER_LIMIT=500;
export const toolActivities=['reading','editing','executing','searching','planning','input','neutral'] as const;
export type ToolRequestSummary={kind:'unavailable';reason:'session'|'provider'|'metadata'|'recovery'|'shape'|'limit'|'state'}|{kind:'retained';total:number;counts:Record<Activity,number>;partial:boolean};
const identity=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Counts only a bounded received projection. Opaque keys never leave this function. */
export function summarizeToolRequests(session:Session|undefined):ToolRequestSummary{
 const unavailable=(reason:Extract<ToolRequestSummary,{kind:'unavailable'}>['reason']):ToolRequestSummary=>({kind:'unavailable',reason});
 if(!session||!identity(session.id,1000)||!identity(session.projectId,200))return unavailable('session');
 if(session.provider==='work')return unavailable('metadata');
 if(session.provider!=='codex'&&session.provider!=='claude')return unavailable('provider');
 if(session.projectionRecovery!==undefined)return unavailable('recovery');
 if(!['active','returned','interrupted'].includes(session.phase))return unavailable('state');
 if(session.historyLimited!==undefined&&typeof session.historyLimited!=='boolean')return unavailable('shape');
 const value=session.activeTools;if(!value||typeof value!=='object'||Array.isArray(value))return unavailable('shape');
 const prototype=Object.getPrototypeOf(value);if(prototype!==Object.prototype&&prototype!==null)return unavailable('shape');
 const keys=Object.keys(value);if(keys.length>TOOL_MARKER_LIMIT)return unavailable('limit');
 const counts:Record<Activity,number>={reading:0,editing:0,executing:0,searching:0,planning:0,input:0,neutral:0};
 for(const key of keys){const descriptor=Object.getOwnPropertyDescriptor(value,key);if(!identity(key,1000)||!descriptor||!Object.hasOwn(descriptor,'value')||!toolActivities.includes(descriptor.value))return unavailable('shape');counts[descriptor.value as Activity]++;}
 if(keys.length&&session.phase!=='active')return unavailable('state');
 return {kind:'retained',total:keys.length,counts,partial:session.historyLimited===true};
}
