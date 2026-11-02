import {handoffLabels,type HandoffState} from '../shared/contracts.ts';
export interface HistoryRow {state:HandoffState;note:string;occurredAt:string}
export function handoffHistory(value:{history?:unknown;historyOmitted?:unknown;revision?:unknown}){
 const rows=Array.isArray(value.history)?Array.from(value.history,(row:unknown):HistoryRow|null=>{
  if(!row||typeof row!=='object'||Array.isArray(row))return null;
  const r=row as Record<string,unknown>;
  return typeof r.state==='string'&&Object.hasOwn(handoffLabels,r.state)&&typeof r.note==='string'&&r.note.length<=3000&&typeof r.occurredAt==='string'&&r.occurredAt.length<=100&&Number.isFinite(Date.parse(r.occurredAt))?{state:r.state as HandoffState,note:r.note,occurredAt:r.occurredAt}:null;
 }):null;
 const received=rows?.length??null;
 const safe=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
 let omitted:number|null=null;let source:'reported'|'derived'='reported';
 if(value.historyOmitted!==undefined){if(safe(value.historyOmitted))omitted=value.historyOmitted===0?0:value.historyOmitted;}
 else if(rows&&rows.every(Boolean)&&safe(value.revision)&&value.revision>0&&value.revision>=rows.length){omitted=value.revision-rows.length;source='derived';}
 if(omitted!==null&&received!==null&&omitted>Number.MAX_SAFE_INTEGER-received)omitted=null;
 return {rows,received,omitted,source};
}
