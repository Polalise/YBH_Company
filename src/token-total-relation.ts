export type TokenTotalCheck={state:'equal'|'different'}|{state:'unknown';reason:'sample'|'field'|'overflow'};
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
/** Compare three own data fields in one reported object only. No repair, totals export, billing or provenance claim. */
export function tokenTotalRelation(value:unknown):TokenTotalCheck{
 try{
  if(!value||typeof value!=='object'||Array.isArray(value))return {state:'unknown',reason:'sample'};
  const fields=['input','output','total'].map(name=>Object.getOwnPropertyDescriptor(value,name));
  if(fields.some(d=>!d||!Object.hasOwn(d,'value')||!count(d.value)))return {state:'unknown',reason:'field'};
  const [input,output,total]=fields.map(d=>d!.value as number);
  if(input>Number.MAX_SAFE_INTEGER-output)return {state:'unknown',reason:'overflow'};
  return {state:input+output===total?'equal':'different'};
 }catch{return {state:'unknown',reason:'field'};}
}
