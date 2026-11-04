import {HISTORY_PAGE_LIMIT,HISTORY_PAGE_SIZE,isHistoryKindSource,historyResult,type HistoryEvidence} from '../shared/history.ts';
import {historyKindWindow,type HistoryDisplayKind,type HistoryKindWindow} from './history-kind-window.ts';
import {HISTORY_DISPLAY_STEP} from './history-record-window.ts';
export const HISTORY_TEXT_QUERY_LIMIT=80;
export type HistoryTextWindow={available:false}|Extract<HistoryKindWindow,{available:true}>&{queryActive:boolean;kindMatched:number;kindExcluded:number;searchExcluded:number};
const text=(v:unknown,max:number,required=false):v is string=>typeof v==='string'&&v.length<=max&&(!required||v.length>0)&&!/[\p{Cc}\p{Cf}]/u.test(v);
const searchFields=(e:HistoryEvidence)=>!!e&&text(e.projectId,1000,true)&&text(e.projectName,200)&&text(e.sessionId,1000,true)&&text(e.sessionName,1000)&&(e.tool===undefined||text(e.tool,100))&&(e.outcome===undefined||['succeeded','failed','unknown'].includes(e.outcome))&&isHistoryKindSource(e.kind,e.source?.kind)&&Array.isArray(e.targets)&&e.targets.length<=3&&e.targets.every(t=>t&&['file','web'].includes(t.kind)&&text(t.name,200));
/** Display metadata from the already loaded records only. No source files/URLs/body, query, sorting or selection edits. */
export function historyTextWindow(records:readonly HistoryEvidence[]|undefined,selected:readonly string[]|undefined,kind:HistoryDisplayKind='all',query:unknown='',limit=HISTORY_DISPLAY_STEP):HistoryTextWindow{
 const base=historyKindWindow(records,selected,kind,limit);if(!base.available||!Array.isArray(records)||typeof query!=='string'||query.length>HISTORY_TEXT_QUERY_LIMIT||/[\p{Cc}\p{Cf}]/u.test(query))return {available:false};
 const words=query.normalize('NFC').toLowerCase().trim().split(/\s+/u).filter(Boolean);if(!words.length)return {...base,queryActive:false,kindMatched:base.matched,kindExcluded:base.excluded,searchExcluded:0};
 if(!records.every(searchFields))return {available:false};const full=historyKindWindow(records,selected,kind,HISTORY_PAGE_LIMIT*HISTORY_PAGE_SIZE);if(!full.available)return {available:false};
 const matches=full.indexes.filter(i=>{const e:HistoryEvidence=records[i],value=[e.projectName,e.projectId,e.sessionName,e.sessionId,e.kind,historyResult(e),e.tool||'',...e.targets.map(t=>t.name)].join(' ').normalize('NFC').toLowerCase();return words.every(word=>value.includes(word));}),indexes=matches.slice(0,limit),ids=(positions:number[])=>new Set(positions.map(i=>records[i].seq+':'+records[i].key)),visible=ids(indexes),matching=ids(matches),selectionKnown=base.hiddenSelected!==null;
 return {...base,queryActive:true,kindMatched:full.matched,kindExcluded:base.excluded,searchExcluded:full.matched-matches.length,matched:matches.length,shown:indexes.length,hidden:matches.length-indexes.length,excluded:records.length-matches.length,hiddenSelected:selectionKnown?selected!.filter(id=>!visible.has(id)).length:null,filteredSelected:selectionKnown?selected!.filter(id=>!matching.has(id)).length:null,indexes};
}
