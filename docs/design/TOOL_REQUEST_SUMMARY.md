# 받은 도구 요청 구성 (U015)

PC·모바일 선택 상세는 같은 순수 판별과 공통 컴포넌트로 마지막 수신 세션의 activeTools 표식 구성을 표시한다. 정확한 Codex/Claude 공급자 필드, 세션/프로젝트 참조와 active/returned/interrupted 상태를 확인하며 각 own data key의 허용 활동 범주만 집계한다. 표식은 실제 동시 실행·전체 호출 수·직원 수·완료 판정이 아니다. 빈 목록도 유휴/완료로 승격하지 않는다. 원래 요청 ID·이름·경로·도구 인자/출력은 새 패널에 내보내지 않는다.

Work 목록·공급자/상태 미확인·복구 표식·손상 목록/활동/부분 플래그·500개 초과는 집계를 미확인으로 둔다. unknown을0으로 채우거나 초과분을 잘라 숫자를 만들지 않는다. __proto__/constructor 등 own opaque key와 null-prototype 데이터도 일반 키로 세며 accessor는 읽지 않는다. returned/interrupted의 비어 있지 않은 표식은 상태 대응 미확인이다. 초기 일부 수집과 연결 미확인을 구분하며 전체 이력/현재 실행을 인증하지 않는다.

새 API/DB·수집·저장·조회·알림·타이머·권한·실행은 추가하지 않는다. App이 받은 상태만 사용하며 세션·보드·인계/작업 초안·선택·카메라를 변경하지 않는다. 모델/브랜치 관측 DTO·통합 작업대 전체와 실제 공급자·실기기·IME/NVDA·장시간 및 전체 U015/#167 수용은 별도다.

최소 읽기: src/tool-request-summary.ts → src/ToolRequestSummary.tsx → tests/tool-request-summary.test.ts·tool-request-summary-integration.test.ts. 합성 Collector→실제 JSON→공통 SSR에서 요청3→결과 후2→반환 후0의 수신 표식과 원본 불변·비공개 키/인자 미출력을 확인한다. 실제 실행/공급자 호출이 아니다.

재현용 scripts/tool-request-summary-probe.ts는 새 증거 폴더와 격리 빌드 폴더 인자로 시작하며, scripts/verify-tool-request-summary.js를 전용 Playwright CLI 세션에서 실행한다. TEMP/TMP·프로필은 전용 경로, 서버는 임의 loopback 포트만 사용한다. browser-ready.json의 소유 토큰으로 POST /__stop을 호출해 정상 종료하고 합성 DB·증거를 보존한다. 연결 오류 표본은 합성 EventSource 오류이며 실제 통신망 장애 수용과 구분한다.

## 선택 세션의 받은 호출 근거 (U015 후속)

PC와 모바일 상세는 같은 [순수 목록](../../src/session-call-evidence.ts)과 [공통 표시](../../src/SessionCallEvidence.tsx)로 받은 snapshot의 tool.started·tool.completed·permission.requested를 확인한다. 세션 ID가 유일하고 프로젝트·공급자·사건 출처가 대응할 때만 최대10개를 받은 배열 순서대로 표시한다. 전체 수신 개수와 미표시 개수를 분리하며 최신10개·전체 호출 수·시간 순서라고 해석하지 않는다. 조회나 저장 없이 native details로 펼친다.

도구 요청/결과는 Codex rollout 또는 Claude transcript, 권한 요청은 Claude Hook만 지원한다. Work·선택 참조/출처 미확인·중복 사건 key·10000개 초과 입력은 미확인으로 둔다. 같은 세션 ID의 다른 프로젝트 사건과 비호출 종류의 ID는 제외한다. 호출 ID는 History와 같은 표시 검증을 사용하며 누락/손상을 구분하고 손상 원문은 표시하지 않는다. 명령·인자·출력·경로·요약은 새 목록에 추가하지 않는다.

시각은 유효한 명시 시간대의 달력 값만 표시하고 복원/부분 수집·연결 미확인을 유지한다. 요청과 결과를 ID로 자동 결합하거나 승인·현재 실행·성공·업무 완료를 판단하지 않는다. 복원 표식은 수신 시점의 분류이며 실시간 활동 인증이 아니다. 보관 범위가 비어도 실제 호출 없음으로 해석하지 않는다. 기존 activeTools 구성 집계와 별도이며 API·DB·수집·선택·초점·작업/인계 초안을 변경하지 않는다.

[회귀](../../tests/session-call-evidence.test.ts)는 범위·공급자/출처·중복·개수·시각·민감값·불변 및 공통 SSR 표시를 확인한다. 실제 기기·보조기술·전체 U015 수용은 별도다.

## U020 같은 호출 ID의 수신 구성

개별 근거 목록을 유지하며 같은 공통 상세에 읽기 전용 수신 구성 요약을 추가한다. sessionCallOverview는 기존과 같은 세션·프로젝트·공급자·출처·중복 key·10000입력 상한 검사를 한 번 수행하고, 검증된 도구 요청/결과의 정확한 ID와 복원 분류(true/false/미확인)를 함께 키로 사용한다. 대소문자·전체 ID를 보존하고 다른 복원 분류를 합치지 않는다. 권한 요청 Hook은 같은 ID라도 도구 개수에서 제외하며 제외 개수를 별도 표시한다. 미제공/손상 ID는 개수만 표시하고 손상 원문을 복사하지 않는다.

첫 등장 순서 최대10묶음이며 각 묶음의 요청/결과 개수는 받은 보관 범위의 뒤쪽 기록도 포함한다. 개별 목록 최대10개와 묶음 최대10개는 서로 다른 표시 범위다. ID반복·한쪽 근거 미수신·각1개 수신을 구분하지만 실제 일대일 대응은 모두 미확인이다. result-before-request/누락/재사용을 시간순으로 고치거나 현재 진행·지연·도구 성공·승인·업무 완료로 바꾸지 않는다. 부분 수집·복원·연결 미확인을 유지한다. 원본 사건을 결합/수정하거나 API/수집/DB/History/인계/선택/초안을 바꾸지 않으며 추가 조회와 실행이 없다.

최소 읽기: src/session-call-evidence.ts의 sessionCallOverview → src/SessionCallEvidence.tsx → tests/session-call-groups.test.ts. 합성 회귀는 역순·ID재사용·복원 분류 분리·권한 Hook 제외·ID손상·범위/출처·한쪽누락·10묶음상한·늦은 결과·원본불변을 검사한다. 전체 U020의 원본 도구 결과 결합·턴 정합성·공급자 실제 표본 수용은 별도다.