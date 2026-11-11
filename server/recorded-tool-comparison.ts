import {ReplayError,validReplayScope,type ReplayScope,type ReplayRow} from './recorded-replay.ts';
import {inspectRecordedToolPeriod,validRecordedToolPeriod,type RecordedToolPeriod} from './recorded-tool-pairs.ts';
import {summarizeRecordedToolDays} from './recorded-tool-days.ts';
import {summarizeRecordedFileConcentration} from './recorded-file-concentration.ts';
export type ToolComparisonPeriod=RecordedToolPeriod;
/** Shared with the CLI so invalid request metadata is rejected before opening its explicit DB. */
export function validateToolComparisonRequest(scopes:readonly ReplayScope[],period:ToolComparisonPeriod){
 if(!Array.isArray(scopes)||scopes.length!==2||scopes.some((s:ReplayScope)=>!validReplayScope(s))||!validRecordedToolPeriod(period))throw new ReplayError();
 const [a,b]=scopes;if(a.projectId!==b.projectId||a.sessionId===b.sessionId||a.fromSeq!==b.fromSeq||a.throughSeq!==b.throughSeq)throw new ReplayError();
}
/** A common explicit occurredAt interval; never infer retry, recovery, success rate or fair performance. */
export function compareRecordedToolPairs(scopes:readonly ReplayScope[],groups:readonly (readonly ReplayRow[])[],period:ToolComparisonPeriod){
 validateToolComparisonRequest(scopes,period);if(!Array.isArray(groups)||groups.length!==2)throw new ReplayError();const from=Date.parse(period.from),to=Date.parse(period.to);
 const sides=scopes.map((scope,i)=>{const window=inspectRecordedToolPeriod(scope,groups[i],period),selected=groups[i].filter((row:ReplayRow)=>{const at=Date.parse((row.event as {occurredAt:string}).occurredAt);return at>=from&&at<to;});return {side:i===0?'first':'second',provider:scope.provider,...window,resultRowsByUtcDay:summarizeRecordedToolDays(scope,selected),fileRequests:summarizeRecordedFileConcentration(scope,selected)};});
 return {version:2,analysis:'recorded-tool-pair-count-comparison',sourceWindow:{fromSeq:scopes[0].fromSeq,throughSeq:scopes[0].throughSeq,order:'stored-seq'},period:{from:period.from,to:period.to,field:'occurredAt',bounds:'from-inclusive-to-exclusive'},sides,partial:true,meaning:'같은 명시 기간·저장 순번 범위의 두 세션 호출 표기 건수 대조 · 읽은 구간의 알려진 같은 호출 모호성을 보존. 표본 수/누락 차이·역순 결과 포함, 성공률/우열/재시도/복구/업무 완료 판정 아님'};
}
