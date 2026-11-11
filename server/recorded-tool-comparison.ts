import {ReplayError,validReplayScope,type ReplayScope,type ReplayRow} from './recorded-replay.ts';
import {inspectRecordedToolPairs} from './recorded-tool-pairs.ts';
import {summarizeRecordedToolDays} from './recorded-tool-days.ts';
import {summarizeRecordedFileConcentration} from './recorded-file-concentration.ts';
export interface ToolComparisonPeriod {from:string;to:string}
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
/** A common explicit occurredAt interval; never infer retry, recovery, success rate or fair performance. */
export function compareRecordedToolPairs(scopes:readonly ReplayScope[],groups:readonly (readonly ReplayRow[])[],period:ToolComparisonPeriod){
 if(!Array.isArray(scopes)||scopes.length!==2||scopes.some(s=>!validReplayScope(s))||!Array.isArray(groups)||groups.length!==2||!period||!utc(period.from)||!utc(period.to)||Date.parse(period.from)>=Date.parse(period.to))throw new ReplayError();
 const [a,b]=scopes;if(a.projectId!==b.projectId||a.sessionId===b.sessionId||a.fromSeq!==b.fromSeq||a.throughSeq!==b.throughSeq)throw new ReplayError();
 const from=Date.parse(period.from),to=Date.parse(period.to);
 const sides=scopes.map((scope,i)=>{const full=inspectRecordedToolPairs(scope,groups[i]),selected=groups[i].filter((row:ReplayRow)=>{const at=Date.parse((row.event as {occurredAt:string}).occurredAt);return at>=from&&at<to;});
  // Validate every input before filtering. Empty sides are unknown, never synthetic zero success.
  if(!selected.length)throw new ReplayError();return {side:i===0?'first':'second',provider:scope.provider,scopedInputDigest:full.inputDigest,scopedRecordCount:full.recordCount,excludedOutsidePeriod:groups[i].length-selected.length,report:inspectRecordedToolPairs(scope,selected),resultRowsByUtcDay:summarizeRecordedToolDays(scope,selected),fileRequests:summarizeRecordedFileConcentration(scope,selected)};
 });
 return {version:1,analysis:'recorded-tool-pair-count-comparison',sourceWindow:{fromSeq:a.fromSeq,throughSeq:a.throughSeq,order:'stored-seq'},period:{from:period.from,to:period.to,field:'occurredAt',bounds:'from-inclusive-to-exclusive'},sides,partial:true,meaning:'같은 명시 기간·저장 순번 범위의 두 세션 호출 표기 건수 대조 · 표본 수/누락 차이·역순 결과 포함, 성공률/우열/재시도/복구/업무 완료 판정 아님'};
}
