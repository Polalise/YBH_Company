import type {Snapshot} from '../shared/contracts.ts';
import {CodexDiskComparisonPanel} from './CodexDiskComparisonPanel.tsx';
import {InputDiagnosticsPanel} from './InputDiagnosticsPanel.tsx';
import {healthForDisplay,healthStates,healthIssues,healthCount,healthTime,healthDuration,healthReportJson,healthReceiptStatus,healthPollFreshness} from './observer-health-view.ts';
export function ObserverHealthPanel({snapshot}:{snapshot:Snapshot|null|undefined}){
 const report=healthForDisplay(snapshot);
 const download=()=>{const text=healthReportJson(snapshot);if(!text)return;const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='observer-health.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),0);};
 return <details className="observer-health"><summary>관찰 상태·진단 · {report?healthStates[report.local.state]||'미확인':'진단 정보 미제공'}</summary>
  {!report?<p>이 자료에는 건강도 정보가 없습니다. 정상·미지원으로 추정하지 않습니다.</p>:<>
   <p>최근 보관 자료와 확인 단계의 상태입니다. 프로세스 생존·업무 완료·실제 Hook 등록 성공과 구분합니다.</p>
   <div className="observer-health-grid">
    <section aria-label="로컬 기록 건강도"><h3>로컬 기록 · {healthStates[report.local.state]||'미확인'}</h3><dl>
     <dt>파일 / 공급자 확인 세션</dt><dd>{healthCount(report.local.files)} / {healthCount(report.local.sessions)}</dd>
     <dt>공급자 미확인 세션</dt><dd>{healthCount(report.local.unclassifiedSessions)}</dd>
     <dt>보관 / 복원 / 새 수신</dt><dd>{healthCount(report.local.records)} / {healthCount(report.local.restoredRecords)} / {healthCount(report.local.liveRecords)}</dd>
     <dt>마지막 확인 시도</dt><dd>{healthTime(report.local.lastPollAttemptAt)}</dd>
     <dt>마지막 확인 완료</dt><dd>{healthTime(report.local.lastPollCompletedAt)}</dd>
     <dt>마지막 완료 확인의 추가 형식 오류 / 미지원 기록</dt><dd>{healthCount(report.local.lastCompletedPollParseErrors)} / {healthCount(report.local.lastCompletedPollUnsupported)}</dd>
     <dt>마지막 완료 확인의 처리 소요</dt><dd>{healthDuration(report.local.lastCompletedPollDurationMs)}</dd>
     <dt>완료 확인 신선도</dt><dd>{healthPollFreshness(report.local.pollFreshness?.state)} · 경과 {healthDuration(report.local.pollFreshness?.ageMs)} · 기준 {healthDuration(report.local.pollFreshness?.staleAfterMs)}</dd>
     <dt>신선도 평가 시각</dt><dd>{healthTime(report.local.pollFreshness?.assessedAt)}</dd>
     <dt>단계별 처리 소요 · 탐색 / 기록 / Hooks</dt><dd>{healthDuration(report.local.lastCompletedStageDurationsMs?.discovery)} / {healthDuration(report.local.lastCompletedStageDurationsMs?.records)} / {healthDuration(report.local.lastCompletedStageDurationsMs?.hooks)}</dd>
     <dt>마지막 정상 확인</dt><dd>{healthTime(report.local.lastSuccessfulCheckAt)}</dd>
     <dt>비복원 기록 수신 · 보관 범위</dt><dd>{healthTime(report.local.lastLiveEventObservedAt)}</dd>
     <dt>비복원 수신 시각 판단</dt><dd>{healthReceiptStatus(report.local.lastLiveReceiptStatus)}</dd>
     <dt>마지막 사건 수신</dt><dd>{healthTime(report.local.lastEventObservedAt)}</dd>
    </dl></section>
    <section aria-label="Hooks 건강도"><h3>선택 Hooks · {healthStates[report.hooks.state]||'미확인'}</h3><dl><dt>수신 / 거부 / 대기</dt><dd>{healthCount(report.hooks.accepted)} / {healthCount(report.hooks.rejected)} / {healthCount(report.hooks.pending)}</dd><dt>마지막 확인 시도</dt><dd>{healthTime(report.hooks.lastPollAttemptAt)}</dd></dl></section>
    <section aria-label="대화 목록 건강도"><h3>Work 목록 · {healthStates[report.catalog.state]||'미확인'}</h3><dl><dt>목록 세션</dt><dd>{healthCount(report.catalog.sessions)}</dd><dt>마지막 정상 확인</dt><dd>{healthTime(report.catalog.lastSuccessfulCheckAt)}</dd></dl></section>
    <section aria-label="저장소 건강도"><h3>DB 저장소 · {healthStates[report.storage?.state]||'미확인'}</h3><dl><dt>백업 세대</dt><dd>{healthCount(report.storage?.generations)}</dd><dt>마지막 무결성 점검</dt><dd>{healthTime(report.storage?.lastCheckAt)}</dd><dt>마지막 백업 성공</dt><dd>{healthTime(report.storage?.lastBackupAt)}</dd><dt>마지막 백업 시도</dt><dd>{healthTime(report.storage?.lastBackupAttemptAt)}</dd><dt>마지막 백업 소요</dt><dd>{healthDuration(report.storage?.lastBackupDurationMs)}</dd></dl></section>
   </div>
   {report.local.recentIssues?.length?<section aria-label="최근 관찰 오류 이력"><h3>최근 고정 오류 이력 · 최대 20개</h3><ol>{report.local.recentIssues.map((issue,index)=><li key={index}>{healthTime(issue.observedAt)} · {healthIssues[issue.code]||'오류 분류 미확인'}</li>)}</ol><p>프로세스 메모리에 보관한 고정 오류 코드입니다. 재시작 전 이력·오류 원문·정확한 OS 원인을 복원하지 않습니다.</p></section>:null}
   {[...report.local.issues,...report.hooks.issues,...report.catalog.issues,...(report.storage?.issues||[])].length>0?<ul>{[...new Set([...report.local.issues,...report.hooks.issues,...report.catalog.issues,...(report.storage?.issues||[])])].map(code=><li key={code}>{healthIssues[code]||'오류 분류 미확인'}</li>)}</ul>:null}
   <p>형식 오류 {healthCount(report.local.parseErrors)}건 · 미지원 형식 {healthCount(report.local.unsupported)}건은 프로세스 누적 값입니다. 최근 수치는 마지막 완료 확인 구간의 증가분이며 진행 중·중단된 확인의 새 오류나 정상 지연을 뜻하지 않습니다. 처리 소요는 단조시계로 측정한 poll 구간이며 사건 수신 지연·시계차가 아닙니다. 비복원 수신 시각도 현재 활동·프로세스 생존·전체 이력의 최종 수신을 뜻하지 않습니다. 자료 부재는 정상 지연 0ms가 아닙니다.</p>
   <button type="button" onClick={download}>건강도 보고서 JSON 저장</button>
   <p>수신 시각 판단은 보관 자료의 판단 결과와 미확인 사유입니다. 기록 없음은 연결 정상이나 0ms를 뜻하지 않습니다. 순서 불일치만으로 기기 시계차·수집 지연·실제 활동을 확정하지 않습니다.</p>
   <p>신선도는 표시된 평가 시각과 마지막 완료 poll의 벽시계 차이이며 수신 지연·현재 실행이 아닙니다. 사건 시계의 출처·정확성을 검증하지 못해 사건 수신 지연과 기기 시계차는 측정하지 않았습니다.</p>
  </>}
 <InputDiagnosticsPanel snapshot={snapshot}/>
 <CodexDiskComparisonPanel/></details>;
}
