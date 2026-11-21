import {validRetainedAttention as valid} from './attention-retained.ts';
/** Retained browser records only. No time window, session state or source text is returned. */
export function summarizeAttention(items:readonly unknown[]|undefined){
 const counts={input:0,permission:0,failure:0,disconnected:0,recovered:0};let past=0,excluded=0;
 if(!Array.isArray(items))return {available:false,counts,past,excluded,total:0};
 const ids=new Map<string,number>();for(const item of items){if(item&&typeof item==='object'&&typeof item.id==='string')ids.set(item.id,(ids.get(item.id)||0)+1);}
 for(const item of items){if(!valid(item)||ids.get(item.id)!==1){excluded++;continue;}if(item.acknowledged)continue;counts[item.kind]++;if(item.past)past++;}
 return {available:true,counts,past,excluded,total:Object.values(counts).reduce((a,b)=>a+b,0)};
}
