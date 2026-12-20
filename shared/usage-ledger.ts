import type {TokenUsage} from './usage.ts';
import type {UsageEfficiency} from './usage-efficiency.ts';

/** A recorded counter interval, never an invoice or an authenticated model/account scope. */
export interface UsageLedgerRow {
  id:string;stream:string;sessionId:string;projectId:string;provider:'codex';
  parentSessionId?:string;turnId?:string;contextModel?:string;
  occurredAt:string;observedAt:string;offset:number;tokens:TokenUsage;
}
export interface UsageInterval {row:UsageLedgerRow;previous?:UsageLedgerRow}
export interface UsageRate {
  version:string;currency:string;source:string;model:string;from:string;until:string;
  inputPerMillion:number;cachedInputPerMillion:number;outputPerMillion:number;
}
export interface UsageLedgerQuery {from:string;until:string;projectId?:string;sessionId?:string;rate?:UsageRate;budget?:number;efficiency?:true}
export interface UsageLedgerGroup {
  projectId:string;sessionId:string;provider:'codex';parentSessionId?:string;turnId?:string;contextModel?:string;
  intervals:number;unallocated:number;tokens:TokenUsage;covered:Record<keyof TokenUsage,number>;estimate?:number;unpriced:number;
}
export interface UsageLedgerReport {
  schema:'ybh-usage-ledger/v1';query:UsageLedgerQuery;rows:number;limited:boolean;storageLimited:boolean;
  groups:UsageLedgerGroup[];estimate?:number;budgetExceeded?:boolean;
  limitations:string[];efficiency?:UsageEfficiency;
}
const keys=['input','cachedInput','output','reasoningOutput','total'] as const;
const text=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v===v.trim()&&!/[\p{Cc}\p{Cf}]/u.test(v);
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const usageCount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function ledgerTime(v:unknown):v is string{return typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;}
export function parseUsageLedgerQuery(value:unknown):UsageLedgerQuery{
  if(!object(value)||Object.keys(value).some(k=>!['from','until','projectId','sessionId','rate','budget','efficiency'].includes(k))||!ledgerTime(value.from)||!ledgerTime(value.until)||value.from>=value.until||Date.parse(value.until)-Date.parse(value.from)>366*86400000)throw Error('조회 기간은 ISO UTC 기준 최대366일입니다.');
  if(value.efficiency!==undefined&&value.efficiency!==true)throw Error('호출 분석 조회 옵션을 확인해 주세요.');
  if(value.projectId!==undefined&&!text(value.projectId,200)||value.sessionId!==undefined&&!text(value.sessionId,1000))throw Error('조회 범위를 확인해 주세요.');
  if(value.budget!==undefined&&(typeof value.budget!=='number'||!Number.isFinite(value.budget)||value.budget<0||value.budget>1e12))throw Error('예산은 유한한 0 이상 숫자입니다.');
  let rate:UsageRate|undefined;
  if(value.rate!==undefined){const r=value.rate;
    if(!object(r)||Object.keys(r).some(k=>!['version','currency','source','model','from','until','inputPerMillion','cachedInputPerMillion','outputPerMillion'].includes(k))||!text(r.version,100)||!text(r.currency,3)||!/^[A-Z]{3}$/.test(r.currency)||!text(r.source,500)||!text(r.model,200)||!ledgerTime(r.from)||!ledgerTime(r.until)||r.from>=r.until||['inputPerMillion','cachedInputPerMillion','outputPerMillion'].some(k=>typeof r[k]!=='number'||!Number.isFinite(r[k])||(r[k] as number)<0||(r[k] as number)>1e9))throw Error('요율의 버전·통화·출처·모델·기간·100만 토큰당 가격을 확인해 주세요.');
    rate={version:r.version,currency:r.currency,source:r.source,model:r.model,from:r.from,until:r.until,inputPerMillion:r.inputPerMillion as number,cachedInputPerMillion:r.cachedInputPerMillion as number,outputPerMillion:r.outputPerMillion as number};
  }
  if(value.budget!==undefined&&!rate)throw Error('예산 비교에는 명시적인 요율·통화가 필요합니다.');
  return {from:value.from,until:value.until,...(value.projectId?{projectId:value.projectId as string}:{}),...(value.sessionId?{sessionId:value.sessionId as string}:{}),...(rate?{rate}:{}),...(value.budget!==undefined?{budget:value.budget as number}:{}),...(value.efficiency===true?{efficiency:true as const}:{})};
}
/** Subtract only adjacent compatible counters. A baseline, reset or time gap is unallocated. */
export function usageCounterDelta({row,previous}:UsageInterval,query:UsageLedgerQuery):TokenUsage|undefined{
  if(!previous||previous.stream!==row.stream||previous.sessionId!==row.sessionId||previous.projectId!==row.projectId||previous.provider!==row.provider||previous.offset>=row.offset||previous.occurredAt>row.occurredAt||previous.occurredAt<query.from||previous.occurredAt>=query.until)return;
  if(keys.some(k=>row.tokens[k]!==undefined&&!usageCount(row.tokens[k])||previous.tokens[k]!==undefined&&!usageCount(previous.tokens[k])))return;
  if([row.tokens,previous.tokens].some(t=>t.cachedInput!==undefined&&t.input!==undefined&&t.cachedInput>t.input||t.reasoningOutput!==undefined&&t.output!==undefined&&t.reasoningOutput>t.output))return;
  if(keys.some(k=>{const now=row.tokens[k],before=previous.tokens[k];return now!==undefined&&before!==undefined&&now<before;}))return;
  const delta:TokenUsage={};for(const k of keys){const now=row.tokens[k],before=previous.tokens[k];if(now!==undefined&&before!==undefined)delta[k]=now-before;}
  if(delta.cachedInput!==undefined&&(delta.input===undefined||delta.cachedInput>delta.input)||delta.reasoningOutput!==undefined&&(delta.output===undefined||delta.reasoningOutput>delta.output))return;
  return Object.keys(delta).length?delta:undefined;
}
export function summarizeUsageLedger(intervals:readonly UsageInterval[],query:UsageLedgerQuery,limited=false,storageLimited=false):UsageLedgerReport{
  const groups=new Map<string,UsageLedgerGroup>(),overflow=new Set<string>();let estimate=0,priced=0;
  for(const interval of intervals){const row=interval.row;if(row.occurredAt<query.from||row.occurredAt>=query.until||query.projectId&&row.projectId!==query.projectId||query.sessionId&&row.sessionId!==query.sessionId)continue;
    const key=JSON.stringify([row.projectId,row.sessionId,row.provider,row.parentSessionId,row.turnId,row.contextModel]);
    let group=groups.get(key);if(!group){group={projectId:row.projectId,sessionId:row.sessionId,provider:row.provider,parentSessionId:row.parentSessionId,turnId:row.turnId,contextModel:row.contextModel,intervals:0,unallocated:0,tokens:{},covered:{input:0,cachedInput:0,output:0,reasoningOutput:0,total:0},unpriced:0};groups.set(key,group);}
    const delta=usageCounterDelta(interval,query);if(!delta){group.unallocated++;group.unpriced++;continue;}
    group.intervals++;for(const k of keys){const field=key+'\0'+k;if(delta[k]!==undefined){group.covered[k]++;if(!overflow.has(field)){const sum=(group.tokens[k]||0)+delta[k]!;if(Number.isSafeInteger(sum))group.tokens[k]=sum;else {delete group.tokens[k];overflow.add(field);limited=true;}}}}
    const rate=query.rate,previous=interval.previous;
    // A context label is an unverified grouping label; pricing is explicitly the user's scenario.
    if(!rate||row.contextModel!==rate.model||previous?.contextModel!==rate.model||previous.occurredAt<rate.from||row.occurredAt>=rate.until||delta.input===undefined||delta.cachedInput===undefined||delta.output===undefined){group.unpriced++;continue;}
    const amount=((delta.input-delta.cachedInput)*rate.inputPerMillion+delta.cachedInput*rate.cachedInputPerMillion+delta.output*rate.outputPerMillion)/1e6;
    if(!Number.isFinite(amount)||!Number.isFinite(estimate+amount)){group.unpriced++;limited=true;continue;}
    group.estimate=(group.estimate||0)+amount;estimate+=amount;priced++;
  }
  const sessions=new Set([...groups.values()].map(g=>JSON.stringify([g.projectId,g.sessionId])));
  return {schema:'ybh-usage-ledger/v1',query,rows:intervals.length,limited,storageLimited,groups:[...groups.values()],...(priced&&sessions.size===1?{estimate,...(query.budget!==undefined?{budgetExceeded:estimate>query.budget}:{})}:{}),limitations:[
    '보관 시작 이후 받은 Codex 누계의 인접 표본 차이만 표시합니다. 첫 표본·누계 감소·원본 교체·기간 경계의 미배분 사용량은 0이 아닙니다.',
    '턴/자식/모델은 끝 표본의 기록상 문맥입니다. 구간 전체의 실제 실행·과금 귀속과 계정/모델 적용 범위를 인증하지 않습니다.',
    '캐시 입력은 입력에, 추론 출력은 출력에 포함합니다. 마지막 요청 표본과 누계·부모/자식 합계를 다시 더하지 않습니다.',
    '필드마다 확인 가능한 구간 수가 다릅니다. 제공되지 않은 필드는 0으로 채우지 않으며 표시 합계는 해당 필드를 확인한 구간에 한정합니다.',
    '부모/자식 누계의 포함 관계가 미확인이므로 다른 세션의 비용을 전체 금액으로 합산하지 않습니다. 예산 비교도 단일 세션의 계산된 일부 구간에 한정합니다.',
    '비용은 사용자가 입력한 버전 요율의 API 환산 시나리오입니다. 실제 청구·구독 잔여량·실한도·제공자 금액 enforcement가 아닙니다.',
    ...(limited||storageLimited?['조회/저장 상한에 도달했습니다. 미표시·미수집 범위는 미확인이며 전체 사용량/예산 안전을 뜻하지 않습니다.']:[]),
  ]};
}
