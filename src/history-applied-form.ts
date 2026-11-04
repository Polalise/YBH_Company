import type {HistoryForm} from './use-history-handoff.ts';
/** Only the in-memory signature written after a successful validated response is used. */
export function appliedHistoryForm(signature:string,hasPage:boolean,busy:boolean):HistoryForm|null{
 if(!hasPage||busy||!signature)return null;
 try{const value=JSON.parse(signature);if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const keys=['projectId','sessionId','from','to','failuresOnly'];if(Object.keys(value).length!==keys.length||Object.keys(value).some(k=>!keys.includes(k)))return null;
  if(typeof value.projectId!=='string'||!value.projectId||typeof value.sessionId!=='string'||typeof value.from!=='string'||typeof value.to!=='string'||typeof value.failuresOnly!=='boolean'||!Number.isFinite(Date.parse(value.from))||!Number.isFinite(Date.parse(value.to)))return null;
  // Preserve exact local values and key order so the existing applied-signature comparison agrees.
  return {...value} as HistoryForm;
 }catch{return null;}
}
