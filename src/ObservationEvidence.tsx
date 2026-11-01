import type {Session} from '../shared/contracts.ts';
import type {ObservationSupport} from '../shared/observation-support.ts';

const surfaces={'local-log':'로컬 기록','local-hook':'선택 Hooks','desktop-catalog':'대화 목록'};
const signals={'session-list':'세션 목록','turn':'턴','tool':'도구','permission-request':'권한 요청','session-end':'세션 종료'};
const bases={explicit:'명시적 사건 근거',inferred:'추정 근거',metadata:'목록 메타데이터',unknown:'근거 수준 미확인'};
const statuses={supported:'지원',unsupported:'미지원',unknown:'미확인'};
const time=(value?:string)=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('ko-KR'):'미확인';
export function ObservationEvidence({session,support}:{session:Session;support?:ObservationSupport[]}){
  const rows=support?.filter(row=>row.provider===session.provider);
  return <details className="observation-evidence"><summary>입력 경로별 지원과 실제 관측</summary>
    <p>어댑터 구현 기준입니다. 지원은 활성화·연결 성공이나 현재 실행을 뜻하지 않습니다.</p><p>다른 턴으로 확인된 사건은 현재 세션 요약에서 제외하고 활동 근거·과거 조회에 보존합니다.</p>
    {rows?.length?<ul>{rows.map(row=><li key={row.surface+':'+row.signal}>
      {surfaces[row.surface]} · {signals[row.signal]}: {statuses[row.status]}
      {row.verifiedAt?<> · 계약 확인 {time(row.verifiedAt)}</>:<> · 버전별 검증 시각 미제공</>}
    </li>)}</ul>:<p>지원 메타데이터 미제공 · 미지원으로 판단하지 않습니다.</p>}
    {session.observation?.length?<ul>{session.observation.map(row=><li key={row.surface+':'+row.signal}>
      {surfaces[row.surface]} · {signals[row.signal]} · {bases[row.basis]}
      {' · '}{row.coverage==='partial'?'최근 보관 근거 일부':'수집 범위 미확인'}
      {row.restoredOnly?' · 과거 복원만 확인':''}
      <div>사건 시각 {time(row.lastOccurredAt)} · 수신 시각 {time(row.lastObservedAt)}</div>
      <div>새 신호 수신 {time(row.lastLiveObservedAt)}</div>
    </li>)}</ul>:<p>현재 보관 범위의 관측 메타데이터 없음 · 전체 이력 부재를 뜻하지 않습니다.</p>}
  </details>;
}
