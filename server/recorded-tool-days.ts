import {inspectRecordedToolPairs} from './recorded-tool-pairs.ts';
import type {ReplayScope,ReplayRow} from './recorded-replay.ts';
interface ToolResultDay {date:string;resultRows:number;succeeded:number;failed:number;unknown:number}
/** Counts selected result-row markers, including ambiguous/unpaired IDs. Never deduplicate calls or fill missing days. */
export function summarizeRecordedToolDays(scope:ReplayScope,rows:readonly ReplayRow[]){
 const input=inspectRecordedToolPairs(scope,rows),days=new Map<string,ToolResultDay>();let totalResultRows=0;
 for(const row of rows){const e=row.event as {kind:string;occurredAt:string;outcome?:string};if(e.kind!=='tool.completed')continue;
  const date=new Date(Date.parse(e.occurredAt)).toISOString().split('T')[0],day=days.get(date)??{date,resultRows:0,succeeded:0,failed:0,unknown:0};
  day.resultRows++;totalResultRows++;if(e.outcome==='succeeded')day.succeeded++;else if(e.outcome==='failed')day.failed++;else day.unknown++;days.set(date,day);
 }
 return {version:1,inputDigest:input.inputDigest,selectedRecordCount:input.recordCount,totalResultRows,days:[...days.values()].sort((a,b)=>Date.parse(a.date+'T00:00:00.000Z')-Date.parse(b.date+'T00:00:00.000Z')),partial:true,missingDays:'not-filled',meaning:'선택 기간의 UTC 일별 도구 결과 표식 사건 수 · 호출 수/실패율/복구/업무 완료 판정 아님. 기록 없는 날짜는 채우지 않으며 날짜별 전체 이력 완전성은 미확인'};
}
