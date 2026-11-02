import {isHistoryKindSource,type HistoryEvidence,type HistoryKind} from '../shared/history.ts';
import {HISTORY_DISPLAY_STEP,historyRecordWindow} from './history-record-window.ts';
export const historyDisplayKinds:Record<HistoryKind,string>={'session.observed':'세션 관측 기록','turn.started':'턴 시작 기록','turn.returned':'응답 반환 기록','turn.interrupted':'턴 중단 기록','tool.started':'도구 요청 관측','tool.completed':'도구 결과 기록','permission.requested':'권한 요청 Hook 관측','session.ended':'세션 종료 Hook 관측'};
export type HistoryDisplayKind='all'|HistoryKind;
export type HistoryKindWindow={available:false}|{available:true;total:number;matched:number;shown:number;hidden:number;excluded:number;hiddenSelected:number|null;filteredSelected:number|null;moreLimit:number;indexes:number[]};
/** Current loaded records only: no query, copies of evidence, sorting or selection changes. */
export function historyKindWindow(records:readonly HistoryEvidence[]|undefined,selected:readonly string[]|undefined,kind:HistoryDisplayKind='all',limit=HISTORY_DISPLAY_STEP):HistoryKindWindow{
 const base=historyRecordWindow(records,selected,limit);
 if(!base.available||!Array.isArray(records)||typeof kind!=='string'||(kind!=='all'&&!Object.prototype.hasOwnProperty.call(historyDisplayKinds,kind)))return {available:false};
 if(kind!=='all'&&!records.every(e=>isHistoryKindSource(e.kind,e.source?.kind)))return {available:false};
 const matchedIndexes=records.map((_,i)=>i).filter(i=>kind==='all'||records[i].kind===kind),indexes=matchedIndexes.slice(0,limit),selectedValid=base.hiddenSelected!==null;
 const ids=(positions:number[])=>new Set(positions.map(i=>records[i].seq+':'+records[i].key)),visible=ids(indexes),matching=ids(matchedIndexes);
 return {available:true,total:records.length,matched:matchedIndexes.length,shown:indexes.length,hidden:matchedIndexes.length-indexes.length,excluded:records.length-matchedIndexes.length,hiddenSelected:selectedValid?selected!.filter(id=>!visible.has(id)).length:null,filteredSelected:selectedValid?selected!.filter(id=>!matching.has(id)).length:null,moreLimit:base.moreLimit,indexes};
}
