import {TokenPartRelations,type TokenSampleScope} from './TokenPartRelations.tsx';
import {TokenTotalRelation} from './TokenTotalRelation.tsx';
import {reportedTokens} from './reported-tokens.ts';
import {useEffect,useState} from 'react';
import type {Session} from '../shared/contracts.ts';
import type {LimitWindow,TokenUsage} from '../shared/usage.ts';
import {usageFresh} from '../shared/usage.ts';
import {quotaEvidence,usageTime} from './usage-state.ts';
import {sessionProvider} from './session-provider-filter.ts';
import {UsageLedgerPanel} from './UsageLedgerPanel.tsx';
const date=(value:ReturnType<typeof usageTime>)=>value?new Date(value.ms).toLocaleString('ko-KR'):'미제공';
function Window({label,value,now,fresh}:{label:string;value?:LimitWindow;now:number;fresh:boolean}){
  const reset=usageTime(value?.resetsAt);
  const expired=reset&&(reset.ms<now||reset.ms===now&&reset.subMs===0);
  return <div className="usage-window"><h4>{label}{value?.windowMinutes!==undefined?` · ${value.windowMinutes.toLocaleString('ko-KR')}분 창`:''}</h4>
    <p>{value?.usedPercent===undefined?'사용 비율 미제공':`기록 당시 사용 ${value.usedPercent}%`}</p>
    <p>초기화 예정 <time dateTime={reset?.iso}>{date(reset)}</time></p>
    {expired?<p className="usage-notice">예정 시각 지남 · 회복·재개 확인 아님</p>:!fresh&&value?<p className="usage-notice">오래된 기록 · 현재 잔여량 미확인</p>:null}
  </div>;
}
function Tokens({value,scope}:{value?:TokenUsage;scope:TokenSampleScope}){
  const {counts,unconfirmed}=reportedTokens(value);
  const count=(name:keyof TokenUsage)=>unconfirmed.has(name)?'미확인':counts[name]?.toLocaleString('ko-KR')??'미제공';
  return <><dl className="usage-tokens"><div><dt>입력</dt><dd>{count('input')}</dd></div><div><dt>캐시 입력 (입력에 포함)</dt><dd>{count('cachedInput')}</dd></div><div><dt>출력</dt><dd>{count('output')}</dd></div><div><dt>추론 출력 (출력에 포함)</dt><dd>{count('reasoningOutput')}</dd></div><div><dt>보고된 합계</dt><dd>{count('total')}</dd></div></dl><TokenPartRelations value={counts} scope={scope}/><TokenTotalRelation value={counts} scope={scope}/></>;
}
export function UsageDetails({session,observing}:{session:Session;observing:boolean}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const provider=sessionProvider(session.provider);
  const supplied=provider==='codex'?session.usage:undefined;
  const sample=supplied?.source==='codex-rollout'?supplied:undefined;
  const occurred=usageTime(sample?.occurredAt),observed=usageTime(sample?.observedAt);
  const fresh=!!sample&&!!occurred&&usageFresh(sample,now,observing)&&(occurred.ms!==now||occurred.subMs===0);
  const {message,error,sameTurn}=quotaEvidence(session,observing,now);
  return <section className="usage-details" aria-label="사용량·한도 근거">
    <h3>사용량·한도 근거</h3>
    {provider==='unknown'?<p>공급자 미확인 · 사용량·구독 한도 미확인</p>
    :provider!=='codex'?<p>이 제공자의 현재 관측 경로는 사용량·구독 한도를 지원하지 않습니다.</p>
    :supplied==null?<p>제공된 사용량 기록 없음 · 현재 잔여량 미확인</p>
    :!sample?<p>사용량 표본 출처 미확인 · 현재 잔여량 미확인</p>:<>
      <p className="usage-notice">{!observing?'수집 연결 확인 중 · 마지막 기록':sample.status==='unavailable'?'최신 기록에 지원되는 값 없음':fresh?'최근 제공자 기록':'오래되었거나 시각이 맞지 않는 기록'}</p>
      <p>한도 종류 {sample.limits?.bucket||'미제공'} · 계정·모델 적용 범위 미확인</p>
      <Window label="기본 한도" value={sample.limits?.primary} now={now} fresh={fresh}/>
      <Window label="추가 한도" value={sample.limits?.secondary} now={now} fresh={fresh}/>
      <details><summary>이 세션의 토큰 기록</summary><p>제공자 누계 · 표본을 합산하지 않음</p><Tokens value={sample.tokens} scope="누계 표본"/><details><summary>마지막 모델 요청 표본</summary><Tokens value={sample.lastTokens} scope="마지막 요청 표본"/></details><p>구독 잔여량·청구 금액과 다릅니다.</p></details>
      <details><summary>사용량 출처와 시각</summary><p>Codex rollout token_count</p><p>기록 <time dateTime={occurred?.iso}>{date(occurred)}</time></p><p>수집 <time dateTime={observed?.iso}>{date(observed)}</time></p><code>{sample.file} · byte {sample.lineOffset}</code></details>
    </>}
    {provider==='codex'&&<p className="usage-notice">{message}</p>}
    {error&&<details><summary>한도 오류 근거</summary><p>제공자 구조화 오류 · usage_limit_exceeded</p><p>{date(usageTime(error.occurredAt))}</p><code>{error.file} · byte {error.lineOffset}</code><p>실행 연결 {sameTurn?'턴 식별자 일치':'미확인'}</p></details>}
    <UsageLedgerPanel key={JSON.stringify([session.id,session.provider,session.projectId])} session={session}/>
    <p className="usage-caption">로컬 기록 수집 기준 · 직접 계정 조회가 아닙니다. 자동 재개·결제 기능은 없습니다.</p>
  </section>;
}
