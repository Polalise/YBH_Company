import {isHistoryKindSource,HISTORY_PAGE_LIMIT,HISTORY_PAGE_SIZE,type HistoryEvidence} from '../shared/history.ts';
import {historyCallIdentity,isHistoryCallKind} from '../shared/history-call-identity.ts';
import {historyRecordWindow} from './history-record-window.ts';
export const HISTORY_CALL_LOOKUP_LIMIT=10;
export const HISTORY_CALL_LOOKUP_MAX=HISTORY_PAGE_LIMIT*HISTORY_PAGE_SIZE;
export type HistoryCallLookup={kind:'idle'|'invalid-query'|'unknown'}|{kind:'matched';loaded:number;matched:number;omitted:number;requests:number;results:number;permissions:number;missingIds:number;invalidIds:number;indexes:number[]};
const id=(v:unknown)=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(v)&&!v.startsWith('work:');
const utc=(v:unknown)=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
/** Exact string lookup over one loaded local list. Never join sessions, pair calls, fetch or change selection. */
export function historyCallLookup(records:readonly HistoryEvidence[]|undefined,query:unknown,limit=HISTORY_CALL_LOOKUP_LIMIT):HistoryCallLookup{
 if(query==='')return {kind:'idle'};if(historyCallIdentity(query)===null)return {kind:'invalid-query'};
 if(!Number.isSafeInteger(limit)||limit<HISTORY_CALL_LOOKUP_LIMIT||limit>HISTORY_CALL_LOOKUP_MAX||limit%HISTORY_CALL_LOOKUP_LIMIT)return {kind:'unknown'};
 if(!historyRecordWindow(records,[],HISTORY_CALL_LOOKUP_MAX).available||!Array.isArray(records))return {kind:'unknown'};
 const indexes:number[]=[];let matched=0,requests=0,results=0,permissions=0,missingIds=0,invalidIds=0;
 for(const [index,e]of records.entries()){
  if(!isHistoryKindSource(e.kind,e.source?.kind))return {kind:'unknown'};if(!isHistoryCallKind(e.kind))continue;
  if(e.toolId===undefined){missingIds++;continue;}if(historyCallIdentity(e.toolId)===null){invalidIds++;continue;}
  if(e.toolId!==query)continue;
  if(!id(e.projectId)||!id(e.sessionId)||!utc(e.occurredAt)||!utc(e.observedAt)||typeof e.source.historical!=='boolean')return {kind:'unknown'};
  matched++;if(e.kind==='tool.started')requests++;else if(e.kind==='tool.completed')results++;else permissions++;
  if(indexes.length<limit)indexes.push(index);
 }
 return {kind:'matched',loaded:records.length,matched,omitted:matched-indexes.length,requests,results,permissions,missingIds,invalidIds,indexes};
}