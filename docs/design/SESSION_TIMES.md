# 받은 시각 정보 (U015)

PC·모바일 인스펙터는 마지막 수신 Session의 turnStartedAt·lastEventAt·lastObservedAt을 공통 순수 판별과 컴포넌트로 표시한다. 보관된 턴 시작·보관된 기록 시각·자료 수신을 구분하며 시각 차이·wall clock age·실제 작업/대기 시간·완료/현재 실행은 계산하지 않는다. 개별 필드 시각이며 시계 정확도나 같은 전체 업무의 시작/끝을 인증하지 않는다.

턴 시작은 명시 Codex/Claude 공급자·유효 세션/프로젝트/턴 ID·active/returned/interrupted·복구 표식 없음일 때만 제공 필드를 표시한다. ID/상태 미확인·복구 중은 시작 대응 미확인이다. 시작 미제공을 세션 최초 사건으로 채우지 않는다. Work는 턴 시작을 표시하지 않고 기존 lastEventAt을 대화 목록 갱신, lastObservedAt을 목록 자료 수신으로만 표시한다. 이는 server/work.ts의 source_updated_at/목록 읽기 시각이며 메시지·도구 실행 시각이 아니다. 공급자/세션 참조 미확인은 모든 시각의 의미를 미확인으로 둔다.

35자 이내의 명시 시간대가 있는 초 단위 ISO 날짜와 최대3자리 소수만 받는다. 실제 달력/윤일·시분초·offset을 왕복 검사하고 UTC 밀리초로 표기한다. local date·손상·없는 값·객체는 unknown이며 원문을 표시하거나 coercion하지 않는다. 개별 유효 시각의 역전은 정렬/수정하지 않고 시각 순서 대응 미확인을 표시한다. 초기 일부 수집과 연결 미확인은 별도로 안내한다. 원래 ID·경로·제목·원문은 새 패널에 출력하지 않는다.

새 API/DB/DTO·수집·저장/조회·타이머·전역 이벤트·실행·외부 호출은 없다. 순수 판별 src/session-times.ts → 공통 src/SessionTimes.tsx → tests/session-times.test.ts·session-times-integration.test.ts 순서로 확인한다. 실제 합성 collector→JSON→SSR은 수신 시각 필드·업무 상태/원본 불변과 비공개 값 제외를 검사하며 실제 공급자·장시간/실기기·IME/NVDA 수용을 인증하지 않는다. 전체 U015 작업대·모델/브랜치 DTO와 #167 gate는 미완료다.

재현용 scripts/session-times-probe.ts는 새 증거 폴더·격리 빌드 폴더 인자로 실행하고, 전용 Playwright CLI 세션에서 scripts/verify-session-times.js를 사용한다. 임의 loopback 포트·새 합성 DB·전용 TEMP/TMP/프로필만 사용하며 browser-ready.json 소유 토큰의 POST /__stop으로 정상 종료하고 근거를 보존한다. 연결 오류는 합성 EventSource 오류이며 실제 통신망 장애 수용과 구분한다.

로컬 lastEventAt은 초기 발견/시각 복구의 timeHint로도 채워지므로 마지막 실제 사건으로 인증하지 않는다. 보관된 기록 시각으로 표시하고 발견·복원 보조 값 가능성과 전체 사건 최종 시각 미확인을 안내한다. lastObservedAt도 그 보관 필드의 자료 수신이며 모든 사건 수신/현재 연결을 인증하지 않는다.

## 받은 시각의 명시 캡처 case (#480)

현재 명령은 `node --import tsx scripts/run-session-metadata-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js> --case session-times`다. 문맥 case들과 공유하는 import-inactive seed/Store/server factory의 고정 case지만 새 소유 child/stateRoot/Store·독립 run/원 PNG3개로 기록한다. 기존 probe의 argv/browser-ready/proof/replay/stop은 legacy 고정 wrapper로 보존하고 캡처만 실제 stable Store version을 전달한다. 제품·Collector·시각/문맥 공개 경계·기존 다른 fixture/API는 바꾸지 않는다.

원3/31/80·빈 보드 revision7, Codex/Claude3시각·Work2목록시각·복구/손상/턴 대응 미확인2시각·역전3시각/안내·미제공 공급자0시각을 유지한다. Codex0의 실제 seed 시각3개와 UI datetime을 그대로 비교한다. 보호 capture proof는 비교에 필요한 유효 Codex0 시각과 전체 raw 상태 digest를 제공하며 raw 세션/비공개 표식 전체를 보고서로 복사하지 않는다. 작업/인계 초안·선택1·조회 scope 보존, 화면별 명시 History1·앱 쓰기0을 검사한다. minute 정밀도 now+60초 종료 입력은 원 verifier에 있던 seed 조회 조건이며 timeout/단언 완화가 아니다.

PC1360×950와 portrait390×844 PNG는 마지막 Codex0 복귀 뒤 합성 error 전이고, mobile landscape740×390은 합성 error를 주입해 literal 시각 보존을 확인한 **뒤**의 원시점이다. 이를 문맥 case의 error 전3장으로 바꾸거나 문맥 갱신 수용으로 대체하지 않는다. 초기 JSON/SSE는 실제 소유 HTTP, 오류는 클라이언트 합성이며 실제 통신망·clock synchronization·작업시간·현재 실행/완료·실기기·권리 인증은 아니다. 각 독립 case는 기존 CLI120초/실제1회 계획이며 source/end·bounded 기록/소유 정리는 공통 출처 #480을 따른다.

#480 실제 시각 수용은 같은 고정 source `2287c90770146b45275db3a37821ecbe812a0015` / run `5d08d128-2d2b-4dbd-b205-f357fc98acee`(2026-11-22T08:36:15.453~08:36:31.260Z)의 승인된 독립1회다.63입력/1,606,646B·8출력/73sidecar파일, PNG1360×950111599B/390×84443413B/740×39032886B를 같은 strict/관제 reader가 수용했다. literalUTC/턴·Work/recovery/손상/역전/미제공구분·초안/선택·History1/view(논리합2)/handler2(별도계층)/앱쓰기0·실stableversion/원본proof/sourceend·소유closed가 확인됐다. PC/portrait error전·landscape error후 원시점을 지켰고9장 중 이3장도 직접 열어 Codex0 시각3개와 가로의 연결미확인 표시를 확인했다. 최종 Codex0 PNG를 다른 모든 상태·수동초안의 동시 시각 입증이나 실제 시계 정확도/작업 시간 인증으로 쓰지 않는다. 원3run 내내 source동결·자동retry/시간증액·추가촬영0, 후속 문서/통합은 원 source와 구분한다.
