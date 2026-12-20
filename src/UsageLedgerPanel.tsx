import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {Session} from '../shared/contracts.ts';
import {parseUsageLedgerQuery,type UsageLedgerReport} from '../shared/usage-ledger.ts';
import {UsageEfficiencyDetails} from './UsageEfficiencyDetails.tsx';
const localTime=(at:number)=>{const date=new Date(at);return new Date(at-date.getTimezoneOffset()*60000).toISOString().slice(0,19);};
const number=(v?:number)=>v===undefined?'미확인':v.toLocaleString('ko-KR',{maximumFractionDigits:8});
export type UsageLedgerSession=Pick<Session,'id'|'provider'|'projectId'|'context'>;
export function UsageLedgerPanel({session}:{session:UsageLedgerSession}){
 const [report,setReport]=useState<UsageLedgerReport|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[pricing,setPricing]=useState(false);
 const receipt=useRef(0),controller=useRef<AbortController|null>(null),scope=JSON.stringify([session.id,session.provider,session.projectId]),current=useRef(scope);current.current=scope;
 useEffect(()=>{receipt.current++;controller.current?.abort();setReport(null);setError('');setBusy(false);return()=>{receipt.current++;controller.current?.abort();};},[scope]);
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(busy)return;const form=new FormData(event.currentTarget),id=++receipt.current,startScope=scope;
  try{
   const from=new Date(String(form.get('from'))).toISOString(),until=new Date(String(form.get('until'))).toISOString(),mode=String(form.get('scope'));
   const query=parseUsageLedgerQuery({from,until,...(mode==='session'?{sessionId:session.id,projectId:session.projectId}:mode==='project'?{projectId:session.projectId}:{}),...(pricing?{rate:{version:String(form.get('version')),currency:String(form.get('currency')),source:String(form.get('source')),model:String(form.get('model')),from:new Date(String(form.get('rateFrom'))).toISOString(),until:new Date(String(form.get('rateUntil'))).toISOString(),inputPerMillion:Number(form.get('input')),cachedInputPerMillion:Number(form.get('cached')),outputPerMillion:Number(form.get('output'))},...(String(form.get('budget'))!==''?{budget:Number(form.get('budget'))}:{})}:{}),...(form.has('efficiency')?{efficiency:true}:{})});
   controller.current?.abort();const abort=new AbortController();controller.current=abort;setBusy(true);setError('');setReport(null);
   const response=await fetch('/api/usage-ledger',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify(query),signal:abort.signal});
   if(!response.ok)throw Error(response.status===403?'사용량 원장은 로컬 관제 화면에서만 조회합니다.':'조회 기간·프로젝트·요율 범위를 확인하지 못했습니다.');
   const raw=await response.text();if(raw.length>4*1024*1024)throw Error('보고서 상한을 초과했습니다. 기간·세션을 좁혀 주세요.');const next=JSON.parse(raw) as UsageLedgerReport;
   if(next.schema!=='ybh-usage-ledger/v1'||JSON.stringify(next.query)!==JSON.stringify(query)||!Array.isArray(next.groups)||next.groups.length>10000||!Array.isArray(next.limitations)||next.limitations.length>20)throw Error('보고서 형식을 확인하지 못했습니다.');
   if(query.efficiency&&(!next.efficiency||!Array.isArray(next.efficiency.tools)||next.efficiency.tools.length>100||!Array.isArray(next.efficiency.models)||next.efficiency.models.length>100))throw Error('호출 보고서 형식을 확인하지 못했습니다.');
   if(id===receipt.current&&current.current===startScope)setReport(next);
  }catch(e){if(id===receipt.current&&current.current===startScope)setError(e instanceof Error?e.message:'사용량을 조회하지 못했습니다.');}
  finally{if(id===receipt.current)setBusy(false);}
 };
 const exportReport=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='usage-ledger-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const today=Date.now();
 return <details className="usage-ledger"><summary>기간별 사용량 원장·비용 시나리오</summary><p>이 버전으로 수집한 이후의 Codex 누계 표본만 조회합니다. 과거 전체 기록·실제 청구·구독 잔여량은 미확인입니다.</p>
  <form onSubmit={event=>void submit(event)}><fieldset disabled={busy}><label>조회 시작<input type="datetime-local" name="from" step="1" required defaultValue={localTime(today-86400000)}/></label><label>조회 종료<input type="datetime-local" name="until" step="1" required defaultValue={localTime(today)}/></label><label>집계 범위<select name="scope" defaultValue="session"><option value="session">이 세션</option><option value="project">이 프로젝트</option><option value="all">등록 프로젝트</option></select></label>
   <label><input type="checkbox" name="efficiency"/>모델·도구·Skill 호출 근거 포함</label>
   <label><input type="checkbox" checked={pricing} onChange={e=>setPricing(e.target.checked)}/>명시적인 버전 요율로 API 환산 시나리오 계산</label>
   {pricing&&<fieldset><legend>사용자 입력 요율 · 실제 제공자 가격 인증 아님</legend><label>요율 버전<input name="version" required maxLength={100}/></label><label>통화 코드<input name="currency" pattern="[A-Z]{3}" defaultValue="USD" required maxLength={3}/></label><label>요율 출처<input name="source" required maxLength={500}/></label><label>대응할 기록상 모델<input name="model" required maxLength={200} defaultValue={session.context?.model?.value||''}/></label><label>요율 적용 시작<input type="datetime-local" name="rateFrom" step="1" required defaultValue={localTime(today-86400000)}/></label><label>요율 적용 종료<input type="datetime-local" name="rateUntil" step="1" required defaultValue={localTime(today+86400000)}/></label>{[['input','비캐시 입력'],['cached','캐시 입력'],['output','출력 (추론 포함)']].map(([name,label])=><label key={name}>{label} · 100만 토큰당<input name={name} type="number" min="0" max="1000000000" step="any" required/></label>)}<label>이 시나리오의 경고 예산 · 선택<input name="budget" type="number" min="0" max="1000000000000" step="any"/></label></fieldset>}
   <button type="submit">명시 범위 조회</button></fieldset></form>
  {busy&&<p role="status">제한 원장을 조회하고 있습니다.</p>}{error&&<p role="alert">{error}</p>}
  {report&&<section aria-label="기간별 사용량 보고서">{report.efficiency&&<UsageEfficiencyDetails report={report.efficiency}/>}<p>표본 {report.rows.toLocaleString()}개 · {report.limited||report.storageLimited?'일부 범위 미평가':'조회 상한 이내 · 전체 수집 보장 아님'}</p><ul>{report.limitations.map(text=><li key={text}>{text}</li>)}</ul><p>단일 세션의 배분 구간 시나리오 합계: {number(report.estimate)} {report.query.rate?.currency||''}{report.budgetExceeded?' · 입력 예산 초과':report.query.budget!==undefined?' · 미배분/미수집 범위 포함 전체 예산 안전은 미확인':''}</p>
   <p>그룹은 최대100개씩 표시합니다. 전체 받은 그룹은 JSON 보고서에서 확인할 수 있습니다.</p><ul>{report.groups.slice(0,100).map((group,index)=><li key={index}><strong>{group.projectId} · {group.sessionId}</strong><p>공급자 {group.provider} · 기록 모델 {group.contextModel||'미제공'} · 부모 {group.parentSessionId||'미제공'} · 끝 표본 턴 {group.turnId||'미제공'}</p><p>배분 구간 {group.intervals}개 · 미배분 표본 {group.unallocated}개 · 요율 계산 불가 {group.unpriced}개</p><p>입력 {number(group.tokens.input)} / 그중 캐시 {number(group.tokens.cachedInput)} · 출력 {number(group.tokens.output)} / 그중 추론 {number(group.tokens.reasoningOutput)} · 보고 합계 차이 {number(group.tokens.total)}</p><p>필드별 확인 구간: 입력 {group.covered.input}/{group.intervals} · 캐시 {group.covered.cachedInput}/{group.intervals} · 출력 {group.covered.output}/{group.intervals} · 추론 {group.covered.reasoningOutput}/{group.intervals} · 합계 {group.covered.total}/{group.intervals}. 나머지는 미제공입니다.</p><p>이 그룹의 API 환산 시나리오 {number(group.estimate)} {report.query.rate?.currency||''}</p></li>)}</ul>{!report.groups.length&&<p>보관한 해당 범위 표본 없음 · 사용량0이라는 뜻이 아닙니다.</p>}<button type="button" onClick={exportReport}>받은 보고서 JSON 저장</button></section>}
 </details>;
}
