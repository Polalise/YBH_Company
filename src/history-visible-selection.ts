import {HANDOFF_SELECTION_LIMIT,HISTORY_PAGE_LIMIT,HISTORY_PAGE_SIZE,type HistoryEvidence} from '../shared/history.ts';
import {historyRecordWindow} from './history-record-window.ts';
export type VisibleSelectionPlan={kind:'unknown'|'unchanged'}|{kind:'limit';total:number}|{kind:'ready';selected:string[];added:number};
/** Union exactly the displayed IDs with existing selection; never silently truncate or replace hidden picks. */
export function historyVisibleSelection(records:readonly Pick<HistoryEvidence,'seq'|'key'>[]|undefined,selected:readonly string[]|undefined,visible:readonly string[]|undefined):VisibleSelectionPlan{
 const max=HISTORY_PAGE_LIMIT*HISTORY_PAGE_SIZE,base=historyRecordWindow(records,selected,max);
 if(!base.available||base.hiddenSelected===null||!Array.isArray(records)||!Array.isArray(selected)||!Array.isArray(visible)||visible.length>max)return {kind:'unknown'};
 const valid=new Set(records.map(e=>e.seq+':'+e.key));if(visible.some(id=>typeof id!=='string'||!valid.has(id))||new Set(visible).size!==visible.length)return {kind:'unknown'};
 const picked=new Set(selected),add=visible.filter(id=>!picked.has(id));if(!add.length)return {kind:'unchanged'};
 const total=selected.length+add.length;if(total>HANDOFF_SELECTION_LIMIT)return {kind:'limit',total};
 return {kind:'ready',selected:[...selected,...add],added:add.length};
}
