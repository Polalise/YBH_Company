import type {UsageEfficiency} from '../shared/usage-efficiency.ts';

export function UsageEfficiencyDetails({report}: {report: UsageEfficiency}) {
  return <section aria-label="기간별 호출 근거">
    <h3>기간별 호출 근거</h3>
    <p>선택 기간의 보관 기록만 집계합니다. 본문 언급과 설정 선언은 호출에 포함하지 않습니다.</p>
    <h4>모델</h4>
    <p>Claude는 고유 assistant 응답 ID를, Codex는 명시적인 턴의 모델 문맥을 집계합니다. Codex 모델 호출 수와 Work의 호출 수는 미확인입니다.</p>
    {report.modelWindowLimited
      ? <p>모델 기록이 10,000개를 초과했습니다. 기간 또는 세션을 좁혀 주세요.</p>
      : <>
        <p>기간 내 기록 모델 라벨 변경 · Claude {report.modelLabelChanges.claude} / Codex {report.modelLabelChanges.codex}
          {' · '}소유자 또는 라벨 충돌로 제외한 기록 {report.excludedModelRecords}개</p>
        {report.models.length ? <ul>{report.models.map(row =>
          <li key={JSON.stringify([row.provider, row.model])}>{row.provider} · {row.model} · {row.count}개
            {' · '}{row.evidence === 'assistant-response' ? '고유 응답' : '턴 문맥'}</li>)}</ul>
          : <p>이 범위에서 확인한 모델 기록이 없습니다.</p>}
      </>}
    {report.modelStorageLimited && <p>모델 기록 저장 상한에 도달했습니다. 추가 호출 범위는 미확인입니다.</p>}
    {report.modelNamesLimited && <p>모델 이름은 빈도순으로 최대 100개를 표시합니다.</p>}
    <h4>도구와 Skill</h4>
    <p>성공률의 분모는 기간 안에서 요청과 대응하고 성공 또는 실패가 명시된 결과입니다. Claude의 Skill·Agent·Task는 구조화 요청으로 집계합니다. 개별 Skill의 실제 로드와 퇴역 여부는 미확인입니다.</p>
    {report.toolWindowLimited
      ? <p>도구 기록이 10,000개를 초과했습니다. 기간 또는 세션을 좁혀 주세요.</p>
      : <>
        <p>ID·이름·시각 또는 요청 중복 때문에 제외한 요청 {report.excludedToolRequests}개</p>
        {report.tools.length ? <ul>{report.tools.map(row => {
          const denominator = row.succeeded + row.failed;
          return <li key={JSON.stringify([row.provider, row.tool])}>{row.provider} · {row.tool}
            {' · '}요청 {row.requests}개 · 결과 미확인 {row.unknown}개
            {' · '}확인 결과의 성공률 {denominator ? `${row.succeeded}/${denominator} (${(row.succeeded / denominator).toLocaleString('ko-KR', {style: 'percent', maximumFractionDigits: 1})})` : '미확인'}</li>;
        })}</ul> : <p>이 범위에서 확인한 도구 요청이 없습니다.</p>}
      </>}
    {report.toolNamesLimited && <p>도구 이름은 빈도순으로 최대 100개를 표시합니다.</p>}
    <p>아래 원장의 캐시와 요율 추정은 같은 조회 기간·범위를 사용합니다. 호출별 귀속과 개별 Skill 효율은 미확인입니다.</p>
  </section>;
}
