import type {AttentionIncident} from './attention-state.ts';
import {canonicalObservationTime} from '../shared/observation-support.ts';
const short=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max;
const identity=(value:unknown):value is string=>short(value,1500)&&value.length>0&&value===value.trim()&&!/[\p{Cc}\p{Cf}]/u.test(value);
/** Retained display metadata only. This never establishes current ownership or alert eligibility. */
export function validRetainedAttention(value:unknown):value is AttentionIncident{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const i=value as AttentionIncident;
 if(!identity(i.id)||!['input','permission','failure','disconnected','recovered'].includes(i.kind)||!canonicalObservationTime(i.at)||!short(i.projectName,500)||typeof i.past!=='boolean'||typeof i.acknowledged!=='boolean'||i.projectId!==undefined&&!short(i.projectId,500)||i.sessionId!==undefined&&!short(i.sessionId,500)||i.sessionName!==undefined&&!short(i.sessionName,500))return false;
 if(i.evidence===undefined)return true;const e=i.evidence;
 return !!e&&typeof e==='object'&&!Array.isArray(e)&&short(e.key,1000)&&Number.isSafeInteger(e.seq)&&e.seq>=0&&short(e.source,500)&&short(e.file,2000)&&Number.isSafeInteger(e.lineOffset)&&e.lineOffset>=0&&short(e.summary,2000);
}