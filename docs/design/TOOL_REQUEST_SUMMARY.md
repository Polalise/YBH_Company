# 받은 도구 요청 구성 (U015)

PC·모바일 선택 상세는 같은 순수 판별과 공통 컴포넌트로 마지막 수신 세션의 activeTools 표식 구성을 표시한다. 정확한 Codex/Claude 공급자 필드, 세션/프로젝트 참조와 active/returned/interrupted 상태를 확인하며 각 own data key의 허용 활동 범주만 집계한다. 표식은 실제 동시 실행·전체 호출 수·직원 수·완료 판정이 아니다. 빈 목록도 유휴/완료로 승격하지 않는다. 원래 요청 ID·이름·경로·도구 인자/출력은 새 패널에 내보내지 않는다.

Work 목록·공급자/상태 미확인·복구 표식·손상 목록/활동/부분 플래그·500개 초과는 집계를 미확인으로 둔다. unknown을0으로 채우거나 초과분을 잘라 숫자를 만들지 않는다. __proto__/constructor 등 own opaque key와 null-prototype 데이터도 일반 키로 세며 accessor는 읽지 않는다. returned/interrupted의 비어 있지 않은 표식은 상태 대응 미확인이다. 초기 일부 수집과 연결 미확인을 구분하며 전체 이력/현재 실행을 인증하지 않는다.

새 API/DB·수집·저장·조회·알림·타이머·권한·실행은 추가하지 않는다. App이 받은 상태만 사용하며 세션·보드·인계/작업 초안·선택·카메라를 변경하지 않는다. 모델/브랜치 관측 DTO·통합 작업대 전체와 실제 공급자·실기기·IME/NVDA·장시간 및 전체 U015/#167 수용은 별도다.

최소 읽기: src/tool-request-summary.ts → src/ToolRequestSummary.tsx → tests/tool-request-summary.test.ts·tool-request-summary-integration.test.ts. 합성 Collector→실제 JSON→공통 SSR에서 요청3→결과 후2→반환 후0의 수신 표식과 원본 불변·비공개 키/인자 미출력을 확인한다. 실제 실행/공급자 호출이 아니다.

재현용 scripts/tool-request-summary-probe.ts는 새 증거 폴더와 격리 빌드 폴더 인자로 시작하며, scripts/verify-tool-request-summary.js를 전용 Playwright CLI 세션에서 실행한다. TEMP/TMP·프로필은 전용 경로, 서버는 임의 loopback 포트만 사용한다. browser-ready.json의 소유 토큰으로 POST /__stop을 호출해 정상 종료하고 합성 DB·증거를 보존한다. 연결 오류 표본은 합성 EventSource 오류이며 실제 통신망 장애 수용과 구분한다.
