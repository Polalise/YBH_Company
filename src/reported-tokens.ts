import type {TokenUsage} from '../shared/usage.ts';
const names=['input','cachedInput','output','reasoningOutput','total'] as const;
export interface ReportedTokens {counts:Readonly<TokenUsage>;unconfirmed:ReadonlySet<keyof TokenUsage>}
/** Own data properties holding nonnegative safe integers only. Accessors are never invoked; damaged and inherited values are unconfirmed, not missing. */
export function reportedTokens(value:unknown):ReportedTokens{
 const counts:TokenUsage={},unconfirmed=new Set<keyof TokenUsage>();
 if(value===undefined)return {counts,unconfirmed};
 for(const name of names)try{
  if(value===null||typeof value!=='object'||Array.isArray(value)){unconfirmed.add(name);continue;}
  const field=Object.getOwnPropertyDescriptor(value,name);
  if(!field){if(name in value)unconfirmed.add(name);continue;}
  const count:unknown=field.value;
  if(typeof count==='number'&&Number.isSafeInteger(count)&&count>=0)counts[name]=count;
  else if(count!==undefined||!Object.hasOwn(field,'value'))unconfirmed.add(name);
 }catch{unconfirmed.add(name);}
 return {counts,unconfirmed};
}
