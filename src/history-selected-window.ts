import type {HistoryEvidence} from '../shared/history.ts';
import {HISTORY_PAGE_LIMIT,HISTORY_PAGE_SIZE} from '../shared/history.ts';
import {historyTextWindow,type HistoryTextWindow} from './history-text-window.ts';
import type {HistoryDisplayKind} from './history-kind-window.ts';
import {HISTORY_DISPLAY_STEP} from './history-record-window.ts';
export type HistorySelectedWindow={available:false}|Extract<HistoryTextWindow,{available:true}>&{selectionOnly:boolean;textMatched:number;unselectedExcluded:number};
/** Intersect received metadata display matches with explicit selection; never change selected IDs. */
export function historySelectedWindow(records:readonly HistoryEvidence[]|undefined,selected:readonly string[]|undefined,kind:HistoryDisplayKind='all',query:unknown='',limit=HISTORY_DISPLAY_STEP,selectionOnly=false):HistorySelectedWindow{
 const base=historyTextWindow(records,selected,kind,query,limit);if(!base.available||typeof selectionOnly!=='boolean')return {available:false};
 if(!selectionOnly)return {...base,selectionOnly:false,textMatched:base.matched,unselectedExcluded:0};
 if(base.hiddenSelected===null||!Array.isArray(records)||!Array.isArray(selected))return {available:false};
 const full=historyTextWindow(records,selected,kind,query,HISTORY_PAGE_LIMIT*HISTORY_PAGE_SIZE);if(!full.available)return {available:false};
 const picked=new Set(selected),matches=full.indexes.filter(i=>picked.has(records[i].seq+':'+records[i].key)),indexes=matches.slice(0,limit),visible=new Set(indexes.map(i=>records[i].seq+':'+records[i].key)),matching=new Set(matches.map(i=>records[i].seq+':'+records[i].key));
 return {...base,selectionOnly:true,textMatched:full.matched,unselectedExcluded:full.matched-matches.length,matched:matches.length,shown:indexes.length,hidden:matches.length-indexes.length,excluded:records.length-matches.length,hiddenSelected:selected.filter(id=>!visible.has(id)).length,filteredSelected:selected.filter(id=>!matching.has(id)).length,indexes};
}
