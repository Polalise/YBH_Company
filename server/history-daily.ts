import type {OfficeConfig} from '../shared/contracts.ts';
import {isHistoryKindSource,type HistoryFilters} from '../shared/history.ts';
import {DAILY_COUNT_KEYS,type DailyCounts,type HistoryDailyReport} from '../shared/history-daily.ts';
import type {Store} from './store.ts';
import {BoardError} from './board.ts';
const DAY=86400000,LIMIT=10000;
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const identity=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&!/[\p{Cc}\p{Cf}]/u.test(v);
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const iso=(v:unknown)=>{if(typeof v!=='string'||v.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(v)||!/(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))throw new BoardError('집계 기간의 시각·시간대를 확인해 주세요.');return new Date(v).toISOString();};
const counts=()=>Object.fromEntries(DAILY_COUNT_KEYS.map(k=>[k,0])) as unknown as DailyCounts;
/** Uses existing metadata indices. No summary/body allocation, schema changes or source re-execution. */
export function historyDaily(store:Store,config:OfficeConfig,input:unknown,now=Date.now()):HistoryDailyReport{
 if(!object(input)||typeof input.expectedVersion!=='string'||!/^[a-f0-9]{64}$/.test(input.expectedVersion))throw new BoardError('집계 자료 버전을 확인해 주세요.');
 const allowed=config.projects.filter(p=>p.enabled).map(p=>p.id),projectId=input.projectId??'all',sessionId=input.sessionId??'',failuresOnly=input.failuresOnly??false,from=iso(input.from),to=iso(input.to);
 if(!allowed.length||projectId!=='all'&&!allowed.includes(projectId)||typeof sessionId!=='string'||sessionId.length>200||sessionId.trim()!==sessionId||/[\p{Cc}\p{Cf}]/u.test(sessionId)||sessionId.startsWith('work:')||typeof failuresOnly!=='boolean'||to<from||Date.parse(to)-Date.parse(from)>30*DAY||Date.parse(to)<now-30*DAY||Date.parse(from)>now)throw new BoardError('등록 프로젝트·세션과 최근 30일 집계 범위를 확인해 주세요.');
 const filters:HistoryFilters={projectId,sessionId,failuresOnly,from:new Date(Math.max(Date.parse(from),now-30*DAY)).toISOString(),to:new Date(Math.min(Date.parse(to),now)).toISOString()},own=!store.db.isTransaction;
 if(own)store.db.exec('BEGIN');
 try{let sourceVersion:string;try{sourceVersion=store.historyVersion();}catch{throw new BoardError('보관 자료 버전을 확인하지 못했습니다.',503);}if(sourceVersion!==input.expectedVersion)throw new BoardError('보관 자료가 바뀌어 일별 집계를 보류했습니다.',409);
  const scoped=projectId!=='all',sessionScoped=!!sessionId,index=sessionScoped?(scoped?'events_history_project_session_time':'events_history_session_time'):(scoped?'events_history_project_time':'events_history_time');
  const text=(key:string,max=1000)=>`CASE WHEN json_type(e.data,'$.${key}')='text' THEN substr(json_extract(e.data,'$.${key}'),1,${max+1}) END`;
  const rows=store.db.prepare(`SELECT e.seq,e.session_id,${text('key')} AS key,${text('projectId')} AS projectId,${text('sessionId')} AS sessionId,${text('occurredAt',40)} AS occurredAt,${text('observedAt',40)} AS observedAt,${text('kind',40)} AS kind,${text('activity',30)} AS activity,${text('outcome',30)} AS outcome,${text('evidence.source',30)} AS source,json_type(e.data,'$.evidence.historical') AS historicalType,CASE WHEN json_type(e.data,'$.evidence.lineOffset')='integer' THEN json_extract(e.data,'$.evidence.lineOffset') END AS sourceOffset,CASE WHEN json_type(s.data,'$.provider')='text' THEN substr(json_extract(s.data,'$.provider'),1,20) END AS provider,CASE WHEN json_type(s.data,'$.projectId')='text' THEN substr(json_extract(s.data,'$.projectId'),1,1001) END AS ownerProject FROM events AS e INDEXED BY ${index} LEFT JOIN sessions AS s ON s.id=e.session_id WHERE json_extract(e.data,'$.projectId') ${scoped?'=?':`IN (${allowed.map(()=>'?').join(',')})`} ${sessionScoped?'AND e.session_id=?':''} AND json_extract(e.data,'$.occurredAt')>=? AND json_extract(e.data,'$.occurredAt')<=? ${failuresOnly?"AND json_extract(e.data,'$.outcome')='failed'":''} AND e.seq<=? ORDER BY json_extract(e.data,'$.occurredAt') DESC,e.seq DESC LIMIT ?`).all(...(scoped?[projectId]:allowed),...(sessionScoped?[sessionId]:[]),filters.from,filters.to,store.seq,LIMIT+1) as Record<string,any>[];
  const coverage:HistoryDailyReport['coverage']={limit:LIMIT,scanned:Math.min(rows.length,LIMIT),accepted:0,excluded:0,more:rows.length>LIMIT,periodClamped:filters.from!==from||filters.to!==to,invalidIdentity:0,invalidMetadata:0,invalidClock:0,workExcluded:0,missingOrInvalidOutcome:0},days=new Map<string,DailyCounts>();
  for(const row of rows.slice(0,LIMIT)){
   if(!identity(row.key)||!identity(row.sessionId)||row.sessionId!==row.session_id||!identity(row.projectId)||!allowed.includes(row.projectId)||(scoped&&row.projectId!==projectId)||(sessionScoped&&row.sessionId!==sessionId)){coverage.invalidIdentity++;continue;}
   if(row.sessionId.startsWith('work:')||row.provider==='work'&&row.ownerProject===row.projectId){coverage.workExcluded++;continue;}
   if(!isHistoryKindSource(row.kind,row.source)||!['reading','editing','executing','searching','planning','input','neutral'].includes(row.activity)||!['true','false'].includes(row.historicalType)||!Number.isSafeInteger(row.sourceOffset)||row.sourceOffset<0){coverage.invalidMetadata++;continue;}
   if(!utc(row.occurredAt)||!utc(row.observedAt)||row.occurredAt<filters.from||row.occurredAt>filters.to){coverage.invalidClock++;continue;}
   const day=row.occurredAt.slice(0,10),count=days.get(day)??counts();count.events++;count[row.source as 'rollout'|'claude'|'hook']++;if(row.historicalType==='true')count.restored++;
   const names:Record<string,keyof DailyCounts>={'turn.started':'turnStarted','turn.returned':'turnReturned','turn.interrupted':'turnInterrupted','tool.started':'toolRequests','tool.completed':'toolResults','permission.requested':'permissions','session.ended':'sessionEnded','session.observed':'sessionObserved'};count[names[row.kind]]++;
   if(row.kind==='tool.completed'){if(row.outcome==='succeeded')count.succeeded++;else if(row.outcome==='failed')count.failed++;else{count.unknown++;if(row.outcome!=='unknown')coverage.missingOrInvalidOutcome++;}}
   coverage.accepted++;days.set(day,count);
  }
  coverage.excluded=coverage.scanned-coverage.accepted;
  const result:HistoryDailyReport={schema:'ybh-history-daily/v1',sourceVersion,generatedAt:new Date(now).toISOString(),filters,anchor:store.seq,days:[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,count])=>({date,...count})),coverage,partial:true,meaning:'bounded-canonical-utc-stored-markers-not-actual-activity'};
  if(own)store.db.exec('COMMIT');return result;
 }catch(error){if(own&&store.db.isTransaction)store.db.exec('ROLLBACK');throw error;}
}
