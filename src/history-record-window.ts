import {HISTORY_PAGE_LIMIT,HISTORY_PAGE_SIZE,HANDOFF_SELECTION_LIMIT,type HistoryEvidence} from '../shared/history.ts';
export const HISTORY_DISPLAY_STEP=10;
export type HistoryRecordWindow={available:false}|{available:true;total:number;shown:number;hidden:number;hiddenSelected:number|null;moreLimit:number};
/** A display count only: no record copies, query, sorting, selection edits or cache. */
export function historyRecordWindow(records:readonly Pick<HistoryEvidence,'seq'|'key'>[]|undefined,selected:readonly string[]|undefined,limit=HISTORY_DISPLAY_STEP):HistoryRecordWindow{
 const max=HISTORY_PAGE_LIMIT*HISTORY_PAGE_SIZE;
 if(!Array.isArray(records)||records.length>max||!Number.isSafeInteger(limit)||limit<HISTORY_DISPLAY_STEP||limit>max||limit%HISTORY_DISPLAY_STEP)return {available:false};
 const ids=new Set<string>(),seqs=new Set<number>(),keys=new Set<string>();
 for(const e of records){if(!e||!Number.isSafeInteger(e.seq)||e.seq<1||typeof e.key!=='string'||!e.key||e.key.length>1000||/[\p{Cc}\p{Cf}]/u.test(e.key)||seqs.has(e.seq)||keys.has(e.key))return {available:false};seqs.add(e.seq);keys.add(e.key);ids.add(e.seq+':'+e.key);}
 const shown=Math.min(records.length,limit),visible=new Set(records.slice(0,shown).map(e=>e.seq+':'+e.key));
 const validSelection=Array.isArray(selected)&&selected.length<=HANDOFF_SELECTION_LIMIT&&selected.every(v=>typeof v==='string'&&ids.has(v))&&new Set(selected).size===selected.length;
 return {available:true,total:records.length,shown,hidden:records.length-shown,hiddenSelected:validSelection?selected.filter(id=>!visible.has(id)).length:null,moreLimit:Math.min(max,limit+HISTORY_DISPLAY_STEP)};
}
