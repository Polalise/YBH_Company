# 선택 과거 근거 수동 검토 (U021 첫 단위)

명시적 시작 때 현재 적용 필터의 선택 근거 1~100건을 최소 메타데이터로 복사한다. 형식 버전1·필터·기간(UTC)·anchor·마지막 응답 조회 시각·불러온/선택 수·부분/제외/크기/기간 제한·다음 커서 유무를 고정한다. 실제 커서 문자열·사건 키·출처 파일/byte·대상/URL·도구 이름·본문/진행·수동 인계 메모는 복사하지 않는다.

이전/다음/종료는 로컬 사본과 위치만 다룬다. 기존 조회 결과(발생 시각 내림차순·동일 시각 순번 내림차순)의 선택 부분이며 인과 순서·현재 활동·논리 세션 상태를 재현하지 않는다. 원수집 historical의 복원/수신 구분은 그대로 표시하고 모든 항목을 과거 근거 검토로 명시한다. 요청은 승인·실행 성공이 아니고 종료 Hook·응답 반환은 업무 검증 완료가 아니다.

조회 시작·추가 페이지·필터/선택 변경은 즉시 토큰을 무효화하고 사본을 제거한다. 이전 화면의 지연 클릭은 이동할 수 없으며 조건을 되돌리거나 조회가 실패/회복해도 자동 재개하지 않는다. 사용자가 기존 초안 폐기 확인을 취소해 실제 조회/선택이 바뀌지 않으면 기존 동작을 유지한다. 검토 자체는 인계 초안·선택 체크·현재 세션·카메라·주의 원장을 바꾸지 않는다.

중복/손상 식별자·순서·범위·시각·source/kind·부분 표식이 불명확하면 고정 오류로 시작을 거부한다. 같은 시각은 기존 순번 순서를 유지하고 observedAt와 occurredAt 차이로 지연/시계차를 만들지 않는다. 누락된 순번·페이지·도구 대응·완전성을 채워 넣지 않는다. 커서 없음/부분 표식 없음도 전체 이력 완전성을 뜻하지 않는다.

[고정 사본과 이동 판별](../../src/history-review.ts)·[공통 표시](../../src/HistoryReviewPanel.tsx)·[기존 History 상태](../../src/use-history-handoff.ts)·[합성 회귀](../../tests/history-review.test.ts)를 따른다. native 버튼은 경계에서도 aria-disabled와 실행 가드로 초점을 유지한다. 자동 초점·타이머·전역 키·반복 aria-live·알림·실행·복사/다운로드·새 API/DB/네트워크·보관 확대는 없다. 기존 [History/인계](HISTORY_HANDOFF.md)의 명시적 조회·TXT/JSON 내보내기는 별개다.

실제 논리 상태 재생·시간 압축·새 export 형식·전체 U020 정합성과 U008 출처·실제 IME/NVDA·기기·장시간·전체 U021은 미완료다.

## U021 처음·마지막 근거로 수동 이동

같은 고정 사본의 조회 결과 순서에서 처음/마지막 위치로 명시적으로만 이동한다. 처음은 가장 이른 사건이나 인과의 시작을 뜻하지 않고 마지막도 실제 작업 종료·완료를 뜻하지 않는다. 유효한 사본/현재 토큰·현재 인덱스·1~100건 범위·허용 상태를 기존 이전/다음과 함께 확인하며, 경계와 한 건 사본에서는 같은 위치를 유지한다. 중단·조회/페이지/필터/선택 교체·실패 뒤에는 기존 무효화 정책으로 오래된 이동을 거부하고 자동 재개하지 않는다.

native 처음/마지막 버튼은 aria-disabled 실행 가드와 기존 44px·줄바꿈 스타일을 사용한다. Enter/Space·Tab·터치로 명시적으로 이동하며 새 전역 키·자동 초점·타이머·반복 낭독·조회·저장·복사/내보내기·알림·선택/초안/세션/보드 변경은 없다. 실제 상태 재생·전체 U021 및 실기기/IME/NVDA·장시간은 계속 미완료다. [경계·토큰·표시 회귀](../../tests/history-review-boundaries.test.ts)를 따른다.

## U022 선택 근거의 도구 결과 구성

사용자가 검토를 시작한 동일한 고정 사본 1~100건만 순수 집계한다. tool.completed의 명시적 succeeded/failed는 성공/실패 표식 건수로, unknown 또는 outcome 부재는 결과 미확인으로 표시한다. 그 밖의 요청·턴·Hook 등은 outcome 값에 관계없이 기타 사건이다. 전체 호출 수·성공률·현재 활동·복구·업무 완료를 추정하지 않으며 선택 편향·누락과 부분 이력을 함께 밝힌다.

사본 형식/버전·선택 수·anchor·범위·UTC 시각·기존 조회 순서·중복 순번·kind/source·결과/부분 표식이 손상되면 전체 집계를 미확인으로 두고 0건이나 일부 성공으로 채우지 않는다. 원래 필터·기간·조회 시각·부분/커서 설명은 유지한다. 새 조회·페이지·필터/선택 변경·종료 시 기존 검토와 함께 제거되고 실패 뒤 자동 재개하지 않는다.

새 제목/ID/도구 이름·파일/경로·명령·본문·수동 메모를 집계에 내보내지 않으며, 타이머·자동 초점·반복 낭독·알림·선택/초안/세션/보드 변경·새 통신/저장/파일 접근은 없다. 전체 U022의 호출 대응·성공률·재시도/복구 판별·동시성/세션 비교·파일 heatmap 및 U013/U020/U021 전체 수용, 실기기/NVDA·장시간은 미완료다.

[결과 건수 순수 집계](../../src/history-review-summary.ts)와 [범위·손상·표시 회귀](../../tests/history-review-summary.test.ts)를 따른다.

## U022 같은 고정 사본의 두 세션 ID 묶음

기존 검토를 명시적으로 시작한 1~100건 사본에서 같은 프로젝트의 세션 ID가 정확히 두 개일 때 각 문자열 묶음의 선택/도구 결과/성공 표식/실패 표식/결과 미확인/기타 건수를 표시한다. 처음 나타난 순서를 유지하고 순위·성공률·증감·시간/재시도/복구·현재 활동·업무 완료를 계산하지 않는다. 표본 수와 선택 편향·누락·부분 이력이 다를 수 있으며 동일 머신/실제 세션이나 Hook 귀속을 인증하지 않는다. 각 묶음의 비Hook 출처가 하나로 확인되어야 하며 rollout/claude가 섞이거나 Hook만 있으면 대조 미확인이다. Hook은 기존처럼 기타 사건으로만 센다.

원래 집계 검증을 먼저 재사용하며 손상·중복·다른 프로젝트·세션 ID 개수 불일치·출처 모호성은 고정 사유로 표시하고 부분 성공이나 0건으로 보정하지 않는다. 기존 고정 사본의 프로젝트/세션 ID와 출처·숫자만 표시하고 이름·원문·경로·명령·본문·도구 인자를 추가하지 않는다. 검토 종료·조회/선택 변경 때 기존 사본과 함께 제거된다. 새 제어·초점 이동·알림·반복 낭독·조회·저장·상태 변경은 없다. 전체 U022의 공정한 세션 비교·재시도 분석·파일 heatmap, 실기기/NVDA·장시간은 미완료다.

[문자열 묶음 판별](../../src/history-review-summary.ts)·[공통 표시](../../src/ReviewSessionSummary.tsx)·[범위·손상 회귀](../../tests/history-review-session-summary.test.ts)를 따른다.

## U021 고정 사본의 숫자 위치로 명시적 이동

검토 중인 1~100건 사본에서 native 선택 제어로 원하는 표시 위치를 직접 고른다. 숫자는 현재 고정 사본의 기존 조회 결과 순서에서 1부터 세며 사건 순번·시간/인과 순서·진행률·작업 완료가 아니다. 선택지에는 위치와 사본 크기 숫자만 추가하며 ID·원문·경로·본문을 추가하지 않는다.

기존 사본/토큰·허용 상태·현재 인덱스·1~100건 상한을 재사용하고 범위 밖·소수·손상 위치는 거부한다. 조회 중·조건 변경·오류·손상 집계에서는 선택 제어를 비활성화한다. 조회/페이지/필터/선택 변경·종료 후 기존 무효화를 유지하고 실패 뒤 자동 재개하지 않는다. 자동 초점·타이머·알림·조회·저장·복사/다운로드·선택/인계 초안/세션 상태 변경은 없다. 실제 논리 상태 재생·전체 U021·실기기/IME/NVDA·장시간은 미완료다. [위치·무효화·표시 회귀](../../tests/history-review-position.test.ts)를 따른다.

## U021/U022 선택 사본의 도구 실패 표식 찾기

동일한 검토 사본의 현재 위치 앞/뒤에 있는 가장 가까운 tool.completed + failed 표식으로 명시적으로 이동한다. 기존 조회 결과 순서에서만 찾고 처음/끝을 순환하지 않으며 현재 항목은 이동 대상에서 제외한다. 요청·턴·Hook·성공·결과 미확인은 실패 위치로 승격하지 않는다. 집계의 전체 사본 검증을 재사용해 중복·손상·범위/출처 모호성은 위치 미확인으로 두며, 유효한 사본에서 대상 없음도 전체 실패 부재나 복구 성공을 뜻하지 않는다.

native 이전/다음 실패 표식 버튼은 경계에서 aria-disabled와 실행 가드로 초점을 유지한다. 이동은 기존 숫자 위치/토큰 가드를 통과해야 하고 조회/페이지/필터/선택 변경·종료·실패 뒤에는 기존 사본 중단을 유지한다. 초점 강제 이동·새 선택·확인/알림·도구 실행·조회·저장·인계 초안 변경은 추가하지 않는다. 새 원문·도구 이름·경로·인자·ID·진행 본문을 노출하지 않는다. 같은 선택 표본의 실패 관측을 살펴보는 기능이며 실제 상태 재생·오류 밀도·공정한 비교·재시도/복구·전체 U021/U022, 실기기/IME/NVDA·장시간 수용은 미완료다.

[실패 위치 순수 판별](../../src/history-review-failures.ts)·[공통 제어](../../src/ReviewFailureNavigation.tsx)·[범위·손상·표시 회귀](../../tests/history-review-failures.test.ts)를 따른다.

## U022 세션 ID가 셋 이상인 고정 사본에서 두 묶음 선택

기존 정확히 두 세션 ID 사본의 비동작 요약은 그대로다. 같은 프로젝트의 유효한 세션 ID가3개 이상인1~100건 고정 사본에서는 native 선택 제어로 서로 다른 두 ID를 명시 선택한다. 초기에는 두 칸 모두 비어 있고 한쪽만 선택하거나 같은/없는/손상 ID면 대조 미확인으로 둔다. 선택한 첫째·둘째 순서로 기존 결과 건수만 표시한다. 원래 사본의 전체 선택 건수와 후보 수를 함께 표시하며 다른 표본 수를 맞추거나 성공률/우열/복구/동시성/작업 완료를 계산하지 않는다.

기존 전체 사본 검증과 같은 프로젝트·비Hook 출처 판별을 모든 후보에 먼저 적용한다. 선택하지 않은 세션의 출처가 섞이거나 Hook만 있는 경우도 임의 제외해 비교하지 않고 전체 대조를 보류한다. 후보는 기존사본의 ID·rollout/claude 출처·숫자만이며 이름/경로/도구인자/본문/원문은 새로 복사하지 않는다. 기존 compareReviewSessions의 정확히2개 계약을 유지하고 reviewSessionCandidates/compareSelectedReviewSessions를 추가한다.

두 선택은 비교 표시만 바꾸며 선택 체크·검토 위치·사본·인계 초안·현재 세션·보드·History 조회를 변경하지 않는다. 같은 사본의 SSE에는 선택/DOM 초점을 유지하고 새 고정 사본 객체에서는 두 칸을 다시 비운다. 기존 검토 허용 상태가 아니면 선택 제어를 비활성화하고 이벤트도 거부한다. 조회/필터/선택 변경·종료 시 기존 사본 제거·토큰 무효화를 유지하며 자동 재개하지 않는다. 새 조회/저장/알림/실행/전역 키/자동 초점/반복 aria-live는 없다.

최소 읽기: history-review-summary.ts의 후보/명시쌍 판별 → ReviewSessionSummary.tsx·HistoryReviewPanel.tsx → tests/history-review-session-choice.test.ts 및 기존 검토/요약/두세션/위치/실패/범위 회귀. 실제 동일 머신·세션 정체성·공정한 성능 비교·전체 U022/U013/U020/U021·실기기/IME/NVDA·장시간 수용은 별도다.

## U021 현재 세션 ID 묶음 안의 근거 이동

고정 검토 사본의 현재 위치와 같은 프로젝트·세션 ID 문자열인 근거만 기존 조회 순서에서 이전/다음으로 찾는다. 현재 위치는 제외하고 끝에서 순환하지 않는다. 묶음 전체 건수와 묶음 안 현재 순서를 표시하며 화면 세션·선택 근거·인계 초안·비교할 두 ID·필터를 바꾸지 않는다. 새 조회나 원본 탐색은 없다.

전체 고정 사본의 기존 형식/중복/범위 검증을 통과해야 하며 현재 묶음에 rollout 또는 claude 비Hook 출처가 정확히 하나 있어야 한다. Hook만 있거나 출처가 섞이면 이동을 보류한다. 다른 프로젝트의 같은 ID는 합치지 않는다. Hook을 포함한 같은 식별 문자열의 묶음일 뿐 실제 세션 동일성·Hook 귀속·시간/인과 관계·호출 대응·성공/복구·현재 활동을 인증하지 않는다.

두 native 버튼은 aria-disabled로 DOM/초점을 유지하고 기존 stepReview의 token/allowed/position 검증을 사용한다. 변경·보류된 사본은 자동 재개하거나 대체 대상으로 이동하지 않는다. 추가 상태/전역 키/타이머·API/DB/DTO·복사/전송/실행은 없다. 최소 읽기: history-review-session-navigation.ts → ReviewSessionNavigation·HistoryReviewPanel → tests/history-review-session-navigation.test.ts 및 기존 review 회귀. 실제 IME/NVDA·물리 기기·전체 U021/U022 수용은 별도다.


## U021 선택 사본의 출처·복원 구성

같은 고정 사본의 선택 근거만 원수집 sourceKind(rollout/claude/hook), historical 복원 표식 있음/없음, partialSession 일부 표식 있음/없음으로 집계한다. 세 종류 출처와 각 boolean 쌍의 합계는 선택 수이며 불러온 수·스캔/제외 건수·전체 이력의 수로 확대하지 않는다. 전체 사본의 기존 형식/중복/순서/범위·출처/boolean 검증을 재사용하고 손상 시 일부 집계나0건으로 채우지 않고 구성 미확인으로 둔다.

원수집 형식은 실제 공급자 실행·Hook 귀속의 인증이 아니다. 복원 표식 없음은 현재/새 사건, 일부 표식 없음은 전체 이력 완전성을 뜻하지 않는다. 표본 선택 편향·누락을 명시하고 도구 결과/성공률·상태·복구 판정은 추가하지 않는다. 읽기 전용 dl이며 검토 위치/선택/비교 두ID/인계 초안·원본을 변경하거나 새 필드/자료를 복사하지 않는다.

최소 읽기: history-review-provenance.ts → ReviewProvenanceSummary·HistoryReviewPanel → tests/history-review-provenance.test.ts 및 기존 review 회귀. 추가 상태/제어/초점·타이머·반복 낭독·조회/API/DB/DTO·복사/전송/실행은 없다. 실제 기기/IME/NVDA·전체 U021/U022/U023 수용은 별도다.

## U022 명시한 두 세션의 로컬 호출 표기 대조

`scripts/compare-tool-pairs.ts`는 호출자가 지정한 로컬 DB를 읽기 전용으로 열고, 같은 프로젝트·저장 순번 구간의 서로 다른 두 세션을 하나의 SQLite 읽기 트랜잭션으로 읽는다. 각 세션은 공급자(codex/claude)를 명시해야 하며 행당64KiB·세션당1000건/4MiB, 합계 최대2000건/8MiB다. 범위 전체를 먼저 검증하고 공통 `occurredAt` UTC 기간의 시작 포함/끝 제외 행만 기존 호출 ID 표기 대응에 넣는다. 필터 밖 필수 메타데이터 손상도 전체 거부하고 어느 한쪽이 비면0건 성공으로 채우지 않고 대조를 거부한다. 선택적 수집 세대의 손상은v2의 모호성 진단으로 남기며 아래 전체 읽기 문맥 전파 계약을 따른다.

두 결과는 같은 분석 버전·고정 입력 digest·공통 기간/순번 조건과 각자의 제외 건수/부분 표식을 포함한다. 원본 ID·도구명·경로·본문·인자·DB 경로는 출력하지 않으며 첫째/둘째 순서만 유지한다. 같은 호출 ID도 세션 사이에 합치지 않는다. 기간 밖 요청/결과를 찾아 보충하지 않으며 결과 선행·중복/불명확·편측 대응은 기존 별도 건수로 보존한다. 실패/성공은 해당 도구 결과 표식이며 성공률·우열·실제 경과 시간·재시도·복구·동시성·업무 완료 판정은 하지 않는다. 동일 실제 머신/공급자 버전/업무량이나 전체 이력의 공정한 비교를 인증하지 않는다.

명시 호출 예: `node --import tsx scripts/compare-tool-pairs.ts --db <로컬사본.sqlite> --project <ID> --first-session <ID1> --first-provider codex --second-session <ID2> --second-provider claude --from-seq 1 --through-seq 100 --from 2026-11-11T00:00:00.000Z --to 2026-11-12T00:00:00.000Z`. 출력은 JSON stdout뿐이며 기본 DB·파일 저장·새 API/UI·수집/실행/원격 요청은 없다. 오류는 고정 메시지와 종료 코드1로 내보낸다.

최소 읽기: `server/recorded-replay-source.ts`의 공통 읽기 → `server/recorded-tool-comparison.ts`·`scripts/compare-tool-pairs.ts` → `tests/recorded-tool-comparison.test.ts`·기존 `recorded-tool-pairs` 회귀. 실제 운영 DB·전체 U022·파일 heatmap/복구 분석·큰 빌드/브라우저 검증·장시간 시험은 이번 범위에서 수행하지 않는다.

## U022/U023 선택 기간의 UTC 일별 결과 표식 집계

명시 로컬 두 세션 대조의 각 결과에는 `resultRowsByUtcDay`가 추가된다. 같은 검증·기간 선택을 통과한 행 중 `tool.completed`만 UTC 날짜로 묶고 명시 성공/실패 및 unknown/미제공 결과 건수를 센다. 요청·Hook·턴의 outcome은 세지 않으며 동일 호출 ID의 중복/불명확·편측 결과도 각각의 저장 사건으로 센다. 기존 고유 호출 표기 대응의 pairedResults와 분모가 다르므로 호출 수·실패율·도구 복구·업무 완료로 해석하지 않는다.

날짜는 원래 occurredAt의 UTC 날짜이며 실제 시각 순으로 표시한다. 각 날짜의 resultRows는 succeeded+failed+unknown이고 날짜 합은 totalResultRows다. 기간 시작/끝에 걸친 날짜는 선택된 부분만 포함하고 기록 없는 날짜를0건으로 채우지 않는다. 결과 표식이 전혀 없는 유효한 선택이면 days=[]이며 전체 이력이나 실패 부재를 증명하지 않는다. 부분 이력 표식·전체 선택 수·선택 사건의 투영 digest·한계를 함께 출력한다. digest는 호출 대응이나 파일 식별 집계의 다른 투영/문맥 지문과 서로 바꿔 쓸 수 없다. 최대1000행/1000관측 날짜씩만 메모리에서 집계하며 긴 기간의 빈 날짜를 만들지 않는다.

이는 읽기 전용 사본의 일별 집계 기반이며 DB 집계 저장·보관 정책·모든 캐시 무효화나 전체 U023 수용을 완료하지 않는다. 새 수집/DB 쓰기/API/UI·빌드/브라우저·자동 실행은 없다. 최소 읽기: `server/recorded-tool-days.ts` → `recorded-tool-comparison.ts` → `tests/recorded-tool-days.test.ts`·기존 비교 회귀.

## U022 저장 파일 식별 근거의 편집 요청 집중도

명시 로컬 두 세션 대조의 각 side.fileRequests는 명시한 전체 읽기 구간의 편집 요청 근거를 먼저 검증한 뒤 선택 기간의 요청만 집계한다. 유효한 live Claude Edit/Write/MultiEdit 또는 Codex apply_patch의 완전한 최초 수신 receipt만 물리 fileId별로 묶는다. 과거 행에 새 파일 ID를 만들거나 원본 파일·현재 checkout·본문·Git·네트워크를 읽지 않는다. 표시 이름·대상 문자열·같은 내용 hash·결과 행에서 파일을 추정하지 않는다.

누락·손상·일부 receipt와 식별 모순을 따로 센다. 같은 물리 fileId가 다른 repositoryFileId/checkoutId를 갖거나 같은 repositoryFileId+checkoutId가 다른 물리 ID를 가리키면 관련 편집 요청 전체를 보류하며 그 요청의 다른 파일도 일부 성공으로 채택하지 않는다. linked checkout의 같은 논리 파일은 다른 물리 ID로 유지한다.

각 파일 requestRows는 파일마다 요청 사건을1번 센 값이며 다중 파일 요청은 여러 연관 건수를 만든다. 결과 성공·실제 수정량/줄 수·현재 파일 상태·동시 실행·잠금/소유권·업무 완료를 인증하지 않는다. 물리 ID별 요청 수 내림차순/ID 고정 순으로 최대20개 파일만 표시하고 distinctFiles·fileRequestAssociations·생략 파일/연관 건수를 함께 출력한다. 전체 입력은 기존1000행/세션, 최대3개 파일/receipt 상한이며 항상partial이다. 경로/명령/본문은 출력하지 않고 기존 허용된64자리 ID만 사용한다. inputDigest는 기존 사건 digest에 검증된 receipt/적격 상태를 추가로 결합하며 인증/내용 hash는 아니다.

최소 읽기: shared/file-operation-identity.mjs·GitHub 근거 계약의 U014 절 → server/recorded-file-concentration.ts·recorded-tool-comparison.ts → tests/recorded-file-concentration.test.ts·기존 비교/일별 회귀. 이는 저장된 요청 메타데이터의 파일 집중도 기반이고 실제 변경 heatmap·전체 U022/U013/U014 수용이나 실제 공급자 실행 검증은 미완료다. 새 API/UI·DB schema/수집·실행·원격·빌드/브라우저는 없다.

## U020 저장 수집 세대 모순의 호출 대응 보류 — 분석 JSON v2

기존 로컬 inspect-tool-pairs 분석과 두 세션 compare-tool-pairs 비교는 JSON version2를 출력한다. 같은 호출 ID 그룹의 요청/결과에 공개 경계를 통과한 sourceStreamId가 둘 이상이거나 명시된 세대가 손상/비공개이면 그룹 전체를 ambiguous로 보류한다. 중복 호출을 세대별 독립 실행으로 임의 분할하지 않는다. stream ID는 기존 publicFileOperationEvent의 own 문자열 해시·live/source/tool-kind·UTC 시각 형식 정책을 재사용하고 원본 값은 출력하지 않는다.

세대 정보가 없는 구형 행은 기존 호출 문자열 대응 건수를 유지하지만 unconfirmedStreamRows로 미확인 수를 명시한다. 손상값을 부재로 바꾸어 고유 대응으로 채택하지 않는다. pairsWithMatchingRecordedStreamIds는 유일 요청/결과의 저장 세대 문자열도 같은 건수이고 forwardPairsWithMatchingRecordedStreamIds는 그중 요청 저장 순번이 결과보다 앞선 건수다. 역순·누락·손상·상충 세대 수는 각각 유지한다. 같은 수집 세대/저장 순번/턴 ID도 실제 실행 동일성·인과·성공률·복구·업무 완료 인증은 아니다.

정제된 세대/손상 여부를 입력 digest에 결합해 세대 변경이 분석 근거 변경으로 반영된다. 유효 UTC의 기간 최소/최대도 문자열 대신 실제 시각으로 비교하여 확장 연도를 역전시키지 않는다. 기존 일별 결과 표식 수와 파일 요청 집중도는 각자의 분모를 유지하며 고유 대응이 보류되어도 표식 사건을 조용히 지우지 않는다. v1과의 판정 차이는 버전으로 구분하고 이전 산출물은 변경/재해석하지 않는다.

최소 읽기: shared/file-operation-identity.mjs의 sourceStreamId 공개 규칙 → server/recorded-tool-pairs.ts·recorded-tool-comparison.ts → tests/recorded-tool-streams.test.ts·기존 호출/비교/일별/파일 집중도 회귀. 기존 Store의 최초 stream 보존을 변경하지 않고 합성 native Store 재작성·읽기 전용 CLI/DB 바이트 보존으로 대조한다. 새 schema/DB 쓰기·수집·API/UI·원격·빌드/브라우저·실제 공급자/운영 DB 사용은 없다. 전체 U020/U022와 실기기/장시간은 미완료다.

## v2 실제 소비 경로와 전체 읽기 문맥의 전파

분석 코드의 직접 소비자는 명시 로컬 inspect-tool-pairs/compare-tool-pairs CLI와 비교 안의 일별·파일 집계다. HTTP/API·snapshot/SSE·화면 호출 찾기에는 이 보고서 형식을 보내지 않는다. History 호출 찾기는 받은 ID 문자열 검색, file-overlap-model은 별도60초 수신 구간 모델이며 이미 session+sourceStreamId+toolId로 그룹을 만든다. recordedReplay/재생 JSON·UI는 별도 v1 논리 reducer/형식 검증 계약이고 이번 v2 분석과 같은 판정 또는 실제 상태 인증이라고 해석하지 않는다.

기간 대조는 먼저 명시한 전체 읽기 구간을 검증/분석한다. 그 구간의 같은 호출 ID가 중복·턴/수집 세대 모순·손상으로 모호하면 기간 선택으로 일부 행이 사라져도 남은 그룹을 고유 대응으로 되살리지 않는다. report.contextAmbiguousGroups는 선택 행 자체의 모호성 외에 전체 읽기 문맥 때문에 추가 보류한 그룹 수다. side.scopeContext는 그 전체 구간의 지문·분석 버전·기록 수·모호 그룹/세대 충돌/손상 행 수를 표시한다. 다른 호출의 모호성만으로 무관한 정상 선택을 막지는 않지만 전체 구간 진단에서 숨기지 않는다. 요청한 읽기 구간 밖의 재사용은 여전히 미확인이다.

선택 보고서 digest는 적용된 같은 호출 문맥을 포함한다. 일별 결과 표식/파일 요청은 사건 자체의 집계이므로 대응 보류로 표식 수를 지우지 않으며 각자의 투영 digest를 유지한다. scopeContext는 이 파생 결과가 나온 공통 읽기 사본의 근거이고, 서로 다른 투영의 digest를 같은 의미로 비교하지 않는다. 원본 호출/세대 ID는 보고서에 노출하지 않는다. 구조적 필수 메타데이터 손상은 범위 전체 거부, 선택적 세대 손상은 모호성으로 분류하고 관련된 선택 그룹에 전파한다.

CLI의 비교 인자·공통 범위·UTC 기간은 DB를 열기 전에 공통 검증기로 확인한다. 이후 읽기는 기존 단일 읽기 트랜잭션·행/전체 크기 상한을 유지한다. tests/recorded-tool-consumers.test.ts는 기간 밖 모순/손상 전파·무관한 호출 구분·digest/집계 분모·두 실제 CLI/DB 바이트 및 board 보존·잘못된 인자의0 query를 검증한다. 새 UI·DB 쓰기·운영 원본/원격·빌드/브라우저는 없다.

이 지문은 해당 구현의 허용 투영·문맥 규칙에 대한 비교용 값이다. 기존v2 후속 산출물도 구현 커밋/투영 규칙이 다르면 지문만으로 같은 원본 여부를 판정하지 않는다. 원본 진위나 외부 소비자의 버전 호환을 보장하지 않으며 과거 산출물은 그대로 보존한다. 실제 소비 경계 시험은 설치된 tsx의 문서상 `node --import tsx`로 두 CLI를 직접 실행하는 경우도 포함한다.

## U022 파일 집중도 v2 — 기간 밖의 알려진 파일 결합 모순 보존

fileRequests.version2는 선택 기간 안의 완전한 편집 요청 receipt를 집계하되, 같은 명시 읽기 구간에서 이미 확인된 물리 fileId↔repositoryFileId+checkoutId 결합 모순을 기간 선택으로 지우지 않는다. 기간 밖의 모순과 관련된 선택 요청은 그 요청의 다른 파일까지 전체 보류한다. 무관한 파일의 모순·다른 linked checkout/세션은 합치거나 차단하지 않는다. 호출 ID/수집 세대의 모호성만으로 파일 요청 사건을 지우지도 않는다.

conflictingIdentityRows는 보류한 선택 요청 전체이며 contextOnlyConflictingIdentityRows는 선택 행만으로는 모순이 없고 전체 읽기 문맥 때문에 보류한 부분이다. localConflictingFileIds와 contextConflictingFileIds는 각각 선택과 문맥에서 해당된 ID 수로 서로 겹칠 수 있고 conflictingFileIds는 합집합이다. 누락·손상·limited receipt/결과 행에서 새로운 파일 결합을 추정하지 않는다. fileRequests.scopeContext는 전체 파일 투영의 버전·digest·행 수·모순 수, scopedRecordCount/excludedOutsidePeriod는 읽기와 선택의 차이다. 선택 digest에도 실제 적용한 모순 ID 집합을 결합하지만 원본 ID/경로를 문맥에 출력하지 않는다.

이 문맥은 그 세션의 명시 읽기 구간 안에서만 유효하다. 구간 밖 모순·실제 파일 상태·원본 진위·변경량·소유권·복구·업무 완료를 인증하지 않는다. 파일 보고서 v1은 재해석하지 않고 보존하며 상위 비교 JSON/호출 대응의 version2와 각자 버전을 확인한다. CLI 출력이 바뀌므로 자동 소비자는 fileRequests.version을 확인해야 한다. API/UI·수집·DB 쓰기·자동 원본 파일 조회·원격 요청은 추가하지 않는다. 최소 읽기: recorded-file-concentration.ts의 summarizeRecordedFilePeriod → recorded-tool-comparison.ts → tests/recorded-file-period.test.ts 및 기존 파일/호출 소비 회귀.
