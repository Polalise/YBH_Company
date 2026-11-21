import type {Session} from '../shared/contracts.ts';
import type {ObservationSupport,SessionObservation} from '../shared/observation-support.ts';
import {publicDeclaredSurface} from '../shared/declared-surface.mjs';

const surfaces={'local-log':'로컬 기록','local-hook':'선택 Hooks','desktop-catalog':'대화 목록'};
const signals={'session-list':'세션 목록','turn':'턴','tool':'도구','permission-request':'권한 요청','session-end':'세션 종료'};
const bases={explicit:'명시적 사건 근거',inferred:'추정 근거',metadata:'목록 메타데이터',unknown:'근거 수준 미확인'};
const statuses={supported:'지원',unsupported:'미지원',unknown:'미확인'};
const time=(value?:string)=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('ko-KR'):'미확인';
const receiptLabels={catalog:'목록 메타데이터 수신',restored:'과거 복원만 확인',live:'새 신호 수신 근거 있음',unknown:'새 신호 수신 여부 미확인'};
function receiptKind(row:SessionObservation):keyof typeof receiptLabels {
  if(row.surface==='desktop-catalog')return 'catalog';
  // Restored-only and any supplied live-clock value contradict each other.
  if(row.restoredOnly===true)return row.lastLiveObservedAt===undefined?'restored':'unknown';
  if(row.restoredOnly!==false)return 'unknown';
  // A false restoration flag alone does not establish a live receipt.
  const clock=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)?Date.parse(value):NaN;
  const live=clock(row.lastLiveObservedAt),observed=clock(row.lastObservedAt);
  return Number.isFinite(live)&&Number.isFinite(observed)&&live<=observed?'live':'unknown';
}
export function ObservationEvidence({session,support}:{session:Session;support?:ObservationSupport[]}){
  const rows=support?.filter(row=>row.provider===session.provider);
  const declaration=publicDeclaredSurface(session.declaredExecutionSurface,session.provider);
  const declarationReason=declaration?.reason==='contradictory-declaration'?'허용한 선언 값이 서로 모순됩니다.':declaration?.reason==='multiple-sources'?'같은 세션의 원본 후보가 여러 개여서 한 선언으로 정하지 않았습니다.':declaration?.reason==='non-root-source'?'하위·구조화 원본 선언을 앱이나 CLI 실행으로 바꾸지 않습니다.':declaration?.reason==='unsupported-declaration'?'허용한 명시 선언 조합을 확인하지 못했습니다.':'명시 선언이 없거나 구형 자료에서 제공하지 않았습니다.';
  return <details className="observation-evidence"><summary>입력 경로별 지원과 실제 관측</summary>
    <p>어댑터 구현 기준입니다. 지원은 활성화·연결 성공이나 현재 실행을 뜻하지 않습니다.</p><p>다른 턴으로 확인된 사건은 현재 세션 요약에서 제외하고 활동 근거·과거 조회에 보존합니다.</p>
    <p>실행 표면의 기록상 선언: {declaration?.kind==='app'?'앱':declaration?.kind==='cli'?'CLI':'미확인'} · 부분 메타데이터</p>
    {declaration?.kind!=='app'&&declaration?.kind!=='cli'&&<p>{declarationReason}</p>}
    <p>기록에 저장된 선언이며 과거 복원에도 그대로 남습니다. 실제 앱/CLI 실행·현재 연결·설치본 귀속을 인증하지 않습니다.</p>
    {rows?.length?<ul>{rows.map(row=><li key={row.surface+':'+row.signal}>
      {surfaces[row.surface]} · {signals[row.signal]}: {statuses[row.status]}
      {row.verifiedAt?<> · 계약 확인 {time(row.verifiedAt)}</>:<> · 버전별 검증 시각 미제공</>}
      {row.signal==='session-list'?(row.versionEvidence?.status==='recorded'?<ul>{row.versionEvidence.versions.map(version=><li key={version.version}>기록의 생성기 버전 {version.version} · 메타데이터 수신 {time(version.lastObservedAt)}</li>)}{row.versionEvidence.limited&&<li>최근 버전 최대 5개 · 나머지 생략</li>}</ul>:<span> · 기록 생성기 버전 미확인</span>):null}
    </li>)}</ul>:<p>지원 메타데이터 미제공 · 미지원으로 판단하지 않습니다.</p>}
    <p>기록의 생성기 버전은 세션 메타데이터이며 현재 설치 버전·CLI/앱 구분·Hook 등록·버전별 호환 검증을 인증하지 않습니다.</p>
    <p>수신 유형은 현재 보관된 근거 기준입니다. 새 신호 수신은 현재 실행 중이거나 연결이 정상임을 보장하지 않습니다. 목록 메타데이터는 실행 신호와 구분합니다.</p>
    {session.observation?.length?<ul>{session.observation.map(row=>{const receipt=receiptKind(row);return <li key={row.surface+':'+row.signal}>
      {surfaces[row.surface]} · {signals[row.signal]} · {bases[row.basis]}
      {' · '}{row.coverage==='partial'?'최근 보관 근거 일부':'수집 범위 미확인'}
      <div>수신 유형: {receiptLabels[receipt]}</div>
      <div>사건 시각 {time(row.lastOccurredAt)} · 수신 시각 {time(row.lastObservedAt)}</div>
      <div>새 신호 수신 {receipt==='live'?time(row.lastLiveObservedAt):'미확인'}</div>
    </li>;})}</ul>:<p>현재 보관 범위의 관측 메타데이터 없음 · 전체 이력 부재를 뜻하지 않습니다.</p>}
  </details>;
}
