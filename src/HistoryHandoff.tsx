import {HistoryRecordList} from './HistoryRecordList.tsx';
import {HistoryReviewPanel} from './HistoryReviewPanel.tsx';
import {HistoryWorkbenchPanel} from './HistoryWorkbenchPanel.tsx';
import {useId,useState} from 'react';
import type {Project,Session} from '../shared/contracts.ts';
import {HISTORY_PAGE_LIMIT} from '../shared/history.ts';
import type {HistoryController} from './use-history-handoff.ts';
import './history-handoff.css';

const time=(at:string)=>new Date(at).toLocaleString('ko-KR');
export function HistoryHandoff({controller:c,projects,sessions,mobile=false}:{controller:HistoryController;projects:Project[];sessions:Session[];mobile?:boolean}){
  const [disclosure,setDisclosure]=useState({open:mobile||c.historyReveal>0,reveal:c.historyReveal}),open=disclosure.reveal===c.historyReveal?disclosure.open:c.historyReveal>0,listId=mobile?'mobile-history-sessions':'desktop-history-sessions',page=c.page;
  const clearDescription=useId(),clearAvailable=!!page&&c.selected.length>0&&!c.busy&&!c.changed&&!c.error&&c.scopeAvailable!==false&&!c.scopeBlocked;
  const clearViewDescription=useId(),clearViewAvailable=!!(page||c.busy||c.draft||c.review||c.selected.length||c.error||c.reviewError);
  const change=(field:keyof typeof c.form,value:string|boolean)=>c.setForm(current=>({...current,[field]:value}));
  return <section className={`history-handoff${mobile?' history-mobile':''}`} aria-label="과거 활동 조회와 인계" data-navigation-target="history-region" tabIndex={-1}><details open={open} onToggle={event=>setDisclosure({open:event.currentTarget.open,reveal:c.historyReveal})}><summary>과거 활동 조회 · 인계 만들기</summary><div className="history-content">
    <p className="history-caption">사무실 필터와 별도인 조회입니다. 최근 30일 · 페이지당 최대 50건 · 최대 10페이지 · 선택 최대 100건. 추가 모델 호출이나 자동 전송은 없습니다.</p>
    <form onSubmit={e=>{e.preventDefault();void c.load();}}><fieldset disabled={c.busy}><div className="history-filters">
      <label>조회 프로젝트<select aria-label="조회 프로젝트" value={c.form.projectId} onChange={e=>change('projectId',e.target.value)}><option value="all">전체 등록 프로젝트</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>조회 세션 ID<input data-navigation-target="history-session" aria-label="조회 세션 ID" list={listId} value={c.form.sessionId} maxLength={200} placeholder="비우면 전체 · 이전 세션 ID도 입력 가능" onChange={e=>change('sessionId',e.target.value)}/><datalist id={listId}>{sessions.filter(s=>s.provider!=='work'&&(c.form.projectId==='all'||s.projectId===c.form.projectId)).map(s=><option key={s.id} value={s.id}>{s.title||s.id}</option>)}</datalist></label>
      <label>조회 시작<input type="datetime-local" aria-label="조회 시작" required value={c.form.from} onChange={e=>change('from',e.target.value)}/></label><label>조회 종료<input type="datetime-local" aria-label="조회 종료" required value={c.form.to} onChange={e=>change('to',e.target.value)}/></label>
    </div><div className="history-actions"><label><input type="checkbox" checked={c.form.failuresOnly} onChange={e=>change('failuresOnly',e.target.checked)}/>실패 기록만</label><button type="submit" disabled={c.scopeAvailable===false}>{c.busy?'조회 중…':'조회 적용'}</button></div></fieldset></form>
    <div className="history-actions"><button type="button" className="history-query-cancel" aria-disabled={!c.busy} onClick={()=>c.cancelLoad()}>조회 대기 취소</button><p className="history-caption">이 화면의 응답 대기를 끝냅니다. 기존 결과·선택·초안을 유지하며 서버 처리의 중단 여부는 미확인입니다.</p></div>
    <div className="history-actions"><button type="button" className="history-query-cancel history-view-clear" aria-disabled={!clearViewAvailable} aria-describedby={clearViewDescription} onClick={()=>{if(clearViewAvailable)c.clearView();}}>화면 이력 자료 비우기</button><p className="history-caption" id={clearViewDescription}>이 화면의 조회 결과·선택·검토·인계 초안과 오류를 비우고 응답 대기를 끝냅니다. 편집한 초안이나 열린 검토는 먼저 확인합니다. 조회 입력 조건·과거 작업대 결과·브라우저 페이지 캐시는 유지하며 서버 기록이나 이미 내보낸 자료는 지우지 않습니다.</p></div>
    <details><summary>선택 페이지 캐시 · 기본 꺼짐</summary><p>이 브라우저에 정제된 조회 페이지만 최대10개/JSON8MiB, 10분 동안 보관하며 5분 유휴 후 비웁니다. 원문·수동 메모·가져온 사본은 저장하지 않습니다. 사용 전마다 현재 서버의 범위·버전·표시를 다시 확인하며 실패한 사본은 사용하지 않습니다. 물리 소거·다른 장치 동기화는 보장하지 않습니다.</p><label><input type="checkbox" aria-label="선택 페이지 캐시 사용" checked={c.cacheEnabled} disabled={c.busy||!c.historyVersion} onChange={e=>c.setCacheEnabled(e.target.checked)}/>검증 후 페이지 캐시 사용</label><button type="button" disabled={c.busy} onClick={c.clearCache}>브라우저 페이지 캐시 비우기</button><p role="status">{c.cacheStatus}</p></details>
    {page&&<div className="history-actions"><button type="button" aria-disabled={!(c.formChanged??c.changed)||c.busy} onClick={()=>c.restoreApplied()}>이전 적용 조건으로 돌아가기</button><p className="history-caption">마지막 성공한 조회의 입력 조건만 되돌립니다. 결과·선택·초안을 유지하며 새 조회나 고정 검토 재개는 하지 않습니다.</p></div>}
    {c.scopeAvailable===false&&<p className="history-warning">현재 관찰 자료 범위 미확인 · 조회와 이전 결과 사용을 보류합니다.</p>}{c.scopeBlocked&&<p className="history-warning" role="status">관찰 자료 범위가 바뀌었습니다. 이전 결과·선택·수동 메모는 읽기 보관하며 추가 페이지·선택·검토·인계 내보내기를 보류합니다. 원래 범위로 돌아와도 자동 재연결하지 않습니다. 현재 범위에서 새 조회를 명시적으로 적용해 주세요.</p>}{c.error&&<p className="history-warning" role="alert">{c.error}</p>}{c.changed&&!c.scopeBlocked&&<p className="history-warning" role="status">조건이 바뀌었습니다. 조회를 적용하거나 이전 조건으로 되돌려야 선택·인계·내보내기를 사용할 수 있습니다.</p>}
    <HistoryReviewPanel controller={c}/>
    <HistoryWorkbenchPanel controller={c} projects={projects}/>
    {page&&<>
      <p className="history-scope" role="status">적용 프로젝트 {page.filters.projectId} · 세션 {page.filters.sessionId||'전체'} · {page.filters.failuresOnly?'실패만':'전체 결과'}<br/>실제 조회 기간 {time(page.filters.from)} ~ {time(page.filters.to)} · 불러온 {page.records.length}건 · 선택 {c.selected.length}건</p>
      <p className="history-caption">저장된 제한 메타데이터만 조회합니다. 수집 전·초기 구간 밖·조회 가능 기간 밖의 누락이나 삭제 여부는 확인하지 못합니다. Work 도구 이력은 포함하지 않습니다.</p>
      {(page.coverage.periodClamped||page.coverage.partialSession||page.coverage.skipped>0||page.coverage.byteLimited)&&<p className="history-warning">{page.coverage.periodClamped?'조회 기간을 최근 30일과 현재 시각 안으로 제한했습니다. ':''}{page.coverage.partialSession?'일부만 수집된 세션이 포함됩니다. ':''}{page.coverage.skipped?`형식이 불완전한 기록 ${page.coverage.skipped}건을 제외했습니다. `:''}{page.coverage.byteLimited?'응답 크기 제한으로 일부 근거는 다음 페이지에 표시됩니다.':''}</p>}
      <HistoryRecordList page={page} projectIds={projects.map(p=>p.id)} selected={c.selected} disabled={c.changed||c.busy} locked={c.changed||c.busy||!!c.error} onToggle={c.toggle} onSelectVisible={ids=>c.selectVisible(page,ids)}/>
      {!page.records.length&&<p>이번 구간에 조건과 일치하는 저장 근거가 없습니다. 전체 과거 기록이 없다는 뜻은 아닙니다.</p>}
      {page.nextCursor&&<><button type="button" disabled={c.busy||c.changed||c.pages>=HISTORY_PAGE_LIMIT} onClick={()=>void c.load(true)}>다음 구간 조회</button><p className="history-caption">더 오래된 조회 구간이 남아 있습니다. 조건에 맞는 근거가 없을 수도 있습니다. {c.pages}/{HISTORY_PAGE_LIMIT}페이지 · 페이지당 후보 최대 5,000건 검사{c.pages>=HISTORY_PAGE_LIMIT?' · 조회 상한에 도달했습니다. 기간을 좁혀 새로 조회하세요.':''}</p></>}
      <div className="history-actions"><button type="button" className="history-selection-clear" aria-disabled={!clearAvailable} aria-describedby={clearDescription} onClick={()=>{if(clearAvailable)c.clearSelection();}}>선택 근거 모두 해제</button><p className="history-caption" id={clearDescription}>현재 선택만 모두 해제합니다. 편집한 인계 초안과 열린 고정 검토는 확인 후 지우며 조회 결과·입력 조건·목록 표시 조건은 유지합니다.</p></div>
      <div className="history-actions"><button type="button" disabled={!c.selected.length||c.changed||c.busy} onClick={c.createDraft}>선택 근거로 인계 초안 만들기</button></div>
    </>}
    {c.draft&&<section className="handoff-compose" aria-label="인계 초안 편집"><h3>인계 초안 · 사용자 작성과 관측 근거 분리</h3><p className="history-caption">수동 메모와 다른 결과가 있어도 근거를 바꾸지 않습니다. 서로 대조해 작성하세요. 초안은 현재 화면 메모리에만 있고 새로고침하면 사라집니다.</p>
      {([['purpose','작업 목적'],['notes','수동 메모'],['unknowns','미확인 사항'],['nextSteps','다음 확인 항목']] as const).map(([field,label])=><label key={field}>{label}<textarea aria-label={label} value={c.draft!.manual[field]} rows={2} maxLength={5000} onChange={e=>c.edit(field,e.target.value)}/></label>)}
      <label>인계 묶음 미리보기<textarea aria-label="인계 묶음 미리보기" className="handoff-preview" readOnly rows={12} value={c.scopeBlocked?'관찰 자료 범위가 바뀌어 내보내기를 보류했습니다. 기존 결과·선택·수동 메모는 보존됩니다. 현재 범위에서 새 조회를 적용해 주세요.':c.changed?'조회 조건이 바뀌어 내보내기를 중단했습니다. 이전 조건으로 되돌리거나 새 조회를 적용하세요.':c.text}/></label>
      <div className="history-actions"><button type="button" disabled={!c.bundle||c.changed||c.busy} onClick={()=>void c.copy()}>인계 복사</button><button type="button" disabled={!c.bundle||c.changed||c.busy} onClick={()=>c.download('text')}>텍스트 내보내기</button><button type="button" disabled={!c.bundle||c.changed||c.busy} onClick={()=>c.download('json')}>JSON 내보내기</button><button type="button" disabled={!c.bundle||c.changed||c.busy} onClick={()=>c.download('markdown')}>Markdown 내보내기</button></div>
    </section>}
    {c.feedback&&<p className="history-caption" role="status">{c.feedback}</p>}
  </div></details></section>;
}
