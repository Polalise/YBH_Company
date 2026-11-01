import {attentionKinds,type AttentionIncident} from './attention-state.ts';
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const identity=(v:unknown):v is string=>text(v,1500)&&v.length>0&&v.trim()===v&&!/[\x00-\x1f\x7f]/.test(v);
function valid(v:unknown):v is AttentionIncident{
 if(!v||typeof v!=='object')return false;const i=v as AttentionIncident;
 return identity(i.id)&&attentionKinds.includes(i.kind)&&text(i.at,500)&&Number.isFinite(Date.parse(i.at))&&text(i.projectName,500)&&typeof i.past==='boolean'&&typeof i.acknowledged==='boolean'&&(i.projectId===undefined||text(i.projectId,500))&&(i.sessionId===undefined||text(i.sessionId,500))&&(i.sessionName===undefined||text(i.sessionName,500))&&(i.evidence===undefined||(!!i.evidence&&typeof i.evidence==='object'&&text(i.evidence.key,1000)&&Number.isSafeInteger(i.evidence.seq)&&i.evidence.seq>=0&&text(i.evidence.source,500)&&text(i.evidence.file,2000)&&Number.isSafeInteger(i.evidence.lineOffset)&&i.evidence.lineOffset>=0&&text(i.evidence.summary,2000)));
}
/** Retained browser records only. No time window, session state or source text is returned. */
export function summarizeAttention(items:readonly unknown[]|undefined){
 const counts={input:0,permission:0,failure:0,disconnected:0,recovered:0};let past=0,excluded=0;
 if(!Array.isArray(items))return {available:false,counts,past,excluded,total:0};
 const ids=new Map<string,number>();for(const item of items){if(item&&typeof item==='object'&&typeof item.id==='string')ids.set(item.id,(ids.get(item.id)||0)+1);}
 for(const item of items){if(!valid(item)||ids.get(item.id)!==1){excluded++;continue;}if(item.acknowledged)continue;counts[item.kind]++;if(item.past)past++;}
 return {available:true,counts,past,excluded,total:Object.values(counts).reduce((a,b)=>a+b,0)};
}
