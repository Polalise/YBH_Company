# 생각·진행 요약 구현 계획

> 현재 소유 범위·호출 대응은 아래 U020 #374 통합 경계를, 턴 ID의 문자 대조는 U020 보관 ID 대조 절을 따른다. 2026-10-26의 구현/검증 수와 화면 가정은 당시 이력이며 현재 제공자·실기기 수용을 인증하지 않는다.

사용자 요청: 2026-10-26, 이 채팅의 ‘생각 구현 부분에 대한 계획을 수립하고 구현해줘’. 이슈 #52. 같은 세션의 말풍선 수정 워크트리와 PR #51을 이어 사용한다.

## 목표와 완료 조건

점 세 개 말풍선에서 제공자가 공개한 요약을 확인한다. 명시적인 추론 요약과 공개 진행 설명을 구분하며 추가 모델 호출로 생각을 만들지 않는다. 숨겨진 분석·암호화 데이터·Claude thinking 블록·사용자 프롬프트·최종 답변·도구 출력은 대상에서 제외한다.

1. Codex `response_item.reasoning.summary[].summary_text`와 assistant message의 `phase: commentary`만 허용한다. 중복 event_msg 사본은 무시한다. Claude는 도구 호출과 함께 남긴 assistant text를 공개 진행 설명으로 수집하며 thinking/redacted_thinking은 제외한다. Work는 목록만 제공하므로 미지원 상태를 명시한다.
2. 별도 `agent.progress` 이벤트에 종류·제한된 텍스트·잘림 여부와 기존 시각·출처·근거 위치를 기록한다. 최대 2,000 유니코드 문자, 제어/방향 문자 제거, 알려진 토큰·인증 문자열 가림을 적용한다. 정제는 모든 비밀 탐지를 보장하지 않으므로 로컬 열람 범위를 유지한다.
3. 요약은 턴 실행 근거가 아니다. phase, activity, activeTools, lastEventAt, 결과와 작업 목적을 바꾸지 않는다. 턴 시작 시각은 기존 자료로 보존하되 요약의 턴 귀속 판정에 사용하지 않는다. 유효한 보관 턴 ID가 양쪽에 있을 때만 문자열을 대조하며 누락·모호함은 미확인이다.
4. snapshot은 세션별 일반 활동 35개와 요약 최대 10개를 별도로 조회한다. 일반 도구 활동이 많아져도 마지막 요약은 남기며, 기존 이벤트 키 중복 방지와 SQLite 재시작 복구를 재사용한다. JSON 레코드를 확장하며 테이블·컬럼 변경은 없다. 요약 조회용 부분 인덱스 하나를 추가한다.
5. 상세 패널의 ‘생각·진행 요약’에 최신 공개 요약과 접을 수 있는 최근 이력을 표시한다. 출처·시각·보관 턴 ID 일치/다름/대응 미확인·기록 복원·연결 끊김·잘림을 구분한다. 내용은 HTML/Markdown 실행 없이 평문으로 렌더링한다. 말풍선 클릭은 이 영역으로 초점을 이동하며 키보드 버튼도 제공한다.
6. 빈 값·미지원·아직 미제공을 구분한다. 요약을 현재 실행 중이거나 완료된 증거로 해석하지 않는다. 원문 전체 생각 보기라고 부르지 않는다.

## 검증 순서

정규화 허용/제외 목록, 길이·비밀 가림·유니코드, 실행 상태 불변, 턴 경계, 저장 재개·중복 방지·요약 이력 유지와 snapshot 전달을 테스트한다. 이후 전체 테스트·타입 검사·빌드를 실행한다. 격리 Vite 서버와 모의 snapshot/EventSource로 말풍선 클릭, 공개 요약·빈 상태·Work 미지원·연결 끊김·기록 복원·이전 턴, 키보드와 모바일 줄바꿈을 확인한다. 운영 DB와 운영 서버는 사용하지 않는다.

## 조사 근거와 한계

구현 전 normalizer는 요약과 메시지를 버렸다. 최근 로컬 rollout 세 파일의 필드 구조만 집계했을 때 `reasoning.summary`의 `summary_text` 세 건, assistant message의 `phase: commentary`를 확인했다. 비공개 분석 본문은 출력하거나 구현 자료로 복제하지 않았다. 버전별 내부 기록 형식이며 모든 실행이 요약을 제공한다는 보장은 없다. 이전에 버린 요약은 초기 읽기 범위 밖이면 복구되지 않는다.

읽음: Index의 수집/상태/SQLite/UI 경로, 관제 확정 범위의 첫 구현·후속 범위, README의 관찰 방식·상태·Claude·Work 경계, normalize/claude/collector/store/tailer 및 디자인 기준. 추가 조사 조건: 제공자 형식 변경 또는 Work 실행 이벤트 지원 요청.


## 구현·검증 결과

- `AgentProgress` / `agent.progress`, 공개 텍스트 정제, Codex/Claude 어댑터, 실행 상태와 분리된 reducer, 요약용 부분 인덱스와 별도 10개 조회를 구현했다.
- ‘생각·진행 요약’의 최신 내용·접이식 이력·근거 위치·잘림·이전 턴/연결 미확인·복원·연결 실패·빈 상태·Work 미지원, 말풍선/키보드 초점 이동을 구현했다.
- 전체 테스트 124개와 타입 검사·프로덕션 빌드 통과. 추가 테스트 6개는 허용/제외 형식, 유니코드 길이/인증 문자열 정제, 상태 불변, 턴 구분, SQLite 중복/어댑터 수정/이력 유지/재시작, JSONL 수집→snapshot 전달을 확인했다.
- `scripts/verify-thought-progress.js`의 모의 snapshot/EventSource 브라우저 검증 11항목 통과. 1440px/390px에서 실제 렌더링을 검토했다. 결과 이미지는 `output/playwright/thought-progress-desktop.png`, `thought-progress-mobile.png`에 있으며 합성 검증 자료다. 실제 사용자 요약 본문을 촬영한 자료가 아니다.
- 디자인 검사에서는 기존 Office Canvas의 `#b35353` 경고만 남았으며 새 요약 UI의 경고는 없다. 운영 서버·DB는 변경하지 않았다.
- 적용 단계: PR #51에서 이슈 #48과 #52를 함께 처리한다. 머지·운영 서버 반영 전이며, 모든 제공자 버전 및 Work 실행 이벤트까지 지원한다고 주장하지 않는다.

## U020 보관 턴 ID 대조

같은 세션 ID·프로젝트·공급자/출처의 공개 진행 근거에서만 유효한 보관 턴 ID를 대조한다. codex/rollout 또는 claude/claude(현행 commentary 형식)가 대응해야 하며 Work·구형 공급자 미확인·다른 프로젝트/출처·손상/누락 ID는 '턴 ID 대응 미확인'이다. ID는 비어 있지 않고 앞뒤 공백/제어/서식 문자가 없는 최대200자 문자열로, 정규화·대소문자 변환 없이 그대로 비교한다. 실제 Claude 어댑터는 현재 턴 ID를 생성하지 않으므로 일반 기존 Claude 자료는 미확인이다.

유일한 보관 근거의 ID가 같으면 '보관된 세션 턴 ID와 일치', 다르면 '보관된 세션 턴 ID와 다름'이다. 사건 key/제공된 seq 중복·교체된 이전 객체·모호한 문맥도 미확인이다. 시각·phase·lastOutcome·activeTools로 현재/이전 턴·인과 순서·실행/성공을 보충하지 않는다. ID의 출처·실제 실행·전체 이력 완전성을 인증하지 않는다.

기존 공개 텍스트·최근10개 목록·복원/잘림·연결 실패·빈/Work 표시는 유지한다. 목록의 기존 수집·필터 범위를 바꾸지 않으며 범위가 다른 기존 항목의 턴 대응만 미확인이다. raw ID·추가 본문/경로/명령을 출력하지 않는다. normalizer·collector·reducer·Store·DTO·DB·API·기존 비밀 정제·초점/알림은 변경하지 않는다.

[순수 판별](../../src/progress-state.ts)·[공통 PC/모바일 표시](../../src/ThoughtDetails.tsx)·[ID/SSR 회귀](../../tests/progress-turn-evidence.test.ts)와 기존 progress/Codex 복구/Claude 회귀를 구분한다. 구형 verify-thought-progress.js는 최초 화면 배치 가정의 검증 도구이며 전체 현재 브라우저 검증을 대신하지 않는다. 실제 공급자·실제 IME/NVDA·실기기·장시간·호출/결과 결합·전체 U020/U021 재생은 미완료다.

## U009/U020 공급자 형식 → History 회복 검증

`tests/provider-history-recovery.test.ts`는 실제 설치본 호출 대신 고정 Codex event_msg와 Claude user/assistant tool_use/tool_result 형식의 합성 파일을 사용한다. 두 프로젝트의 raw ID alpha/beta를 공급자마다 반복하여4개 세션으로 관찰하고 모든 세션에서 shared-call/second-call 도구 ID를 재사용한다. 한 세션의 결과가 다른 세션·프로젝트·공급자의 도구나 상태를 해제하지 않아야 한다. 동일 공급자의 같은 UUID를 서로 다른 호스트에서 분리하는 U037 검증은 아니다.

공급자2 × 저장 전 실패/저장 후 응답 유실2 × 명시적 실패/결과 미확인2의8개 조합이다. 실제 Collector·공급자 normalizer·Store·HistoryReader·인계·AttentionLedger를 연결한다. 결과의 UTF-8 내부에서 파일을 끊고 재시작한 뒤, 두 번째 결과 저장의 전/후에 합성 예외를 한 번 넣고 다시 재개한다. 먼저 내구 저장된 key/순번·관측 시각·복원 표식이 그대로이며 다중 결과의 저장된 앞부분이 중복되지 않는지 확인한다. tool 결과만으로 turn 반환을 만들지 않고 명시적 task_complete/end_turn 뒤에만 반환 상태를 기대한다.

원문 사용자 입력·thinking/redacted_thinking·도구 결과 본문·최종 답변 및 오류 원문의 canary가 snapshot/저장 사건/History/인계/진단 로그에 새로 노출되지 않는지 확인한다. 결과 미확인은 실패/성공으로 보정하지 않으며 마지막 도구 성공은 전체 업무 완료가 아니다. 과거 baseline/replay는 주의 알림을 발송하지 않는다. Work catalog는 시험에서 빈 합성 공급으로 교체하고 Codex/Claude/inbox/DB는 모두 시험 전용 임시 경로만 사용한다. 원본·성공/실패 DB·작업열은 보존하며 자동 삭제·실제 도구/모델/공급자 프로세스 호출·운영 변경은 없다.

재현: `node --import tsx --test --test-concurrency=1 tests/provider-history-recovery.test.ts`. 제품 파서/수집기·DTO/API/DB schema·UI는 변경하지 않는다. 설치 버전/공급자 전체 schema 호환·실제 Hook 등록·실제 저장/망/전원 장애·cancellation RPC·전체 이력/모든 순서·장시간·실기기·IME/NVDA·전체 U009/U020/U021 수용은 미완료다. 동일 에이전트의 별도 검토를 외부 독립 승인으로 표현하지 않는다.


## U020 Claude transcript timestamp type evidence

Claude routing metadata and observation normalization accept a timestamp only when it is a string with a finite Date.parse result. Non-string values (including a one-element date array, numeric dates and coercible objects) supply no event-time or checkout-routing evidence. Missing/invalid values remain unobserved; no arrival-time fallback or invented request/result/turn return is added. Existing valid string date formats and UTC canonicalization remain unchanged. This does not validate date truth, current activity, actual execution, task completion or all transcript schemas.

Regression: tests/claude-time-types.test.ts. Before the fix, an array timestamp could select a different project checkout, clear a pending tool, record a failure and return the turn. The isolated fixture checks that malformed rows leave selected routing, session/tools, manual board, stored events and attention unchanged; later valid strings still record explicit results and returns. Actual Collector, temporary SQLite, HistoryReader, handoff, public boundary, restart and replay silence are checked using synthetic Claude-format logs and an empty Work test source. Private text/path canaries are not newly exposed. Original logs, failed/successful DBs and traces are retained.

No DTO/API/DB schema, extra communication, log scope, operational settings, external provider call or UI behavior is added. Existing databases are not repaired. Actual provider/installed-version compatibility, all invalid schemas, physical failures, browsers/devices/IME/NVDA, long duration and full U009/U020/#167 acceptance remain incomplete. Same-agent source review and local tests are separate from external approval and CI.


## U020 Codex folder-routing timestamp types

For turn_context.cwd and event_msg/thread_settings_applied.thread_settings.cwd, metadata routing uses timestamp only when it is a string with the existing finite Date.parse result and ordering check. Arrays, numeric/boolean/object/null/missing values provide no folder-change time evidence. They cannot replace the previous explicit route or poison its cached routing clock. Header canonicalTime handling and normal string date formats, timezone interpretation and older-record rejection are unchanged. This is a primitive-type boundary, not timestamp/cwd authenticity, current activity or execution certification.

Only Collector.metadata consider changes. General Codex event timestamp fallback, normalizer/reducer/Store, source IDs and history policy are not changed by this unit. No new API/DTO/schema, filesystem discovery/access, permission, model call or automatic DB repair. An explicit later valid string folder record can still change a registered project without itself creating activity or completing work. Original project IDs on already stored evidence are preserved.

Regression: tests/codex-routing-time-types.test.ts. Six pre-fix cases reproduce a wrong registered project from coerced timestamps. Two formats x head/bounded-tail checks cover cached repeat, grown-file cache, malformed types, valid offset string and older RFC string control; raw inputs remain intact. Two actual Collector/temporary SQLite cases verify unchanged session/tools/board/directory/attention and original p evidence for invalid routing times, then a valid explicit q move with no synthetic activity, later explicit result/return stored under q, separate History/handoff project scopes, and duplicate/restart provenance. No private metadata canary is newly exposed. All original raw files and failure/success DBs/traces are retained.

Existing wrong DB routes/events are not retroactively repaired, and this does not validate all timestamps/IDs/JSON schemas or actual provider/installed-version truth. Real provider/browser/device/IME/NVDA, physical faults, performance/long duration and full U020/U009/#167 acceptance remain incomplete. Same-agent review/local tests are not external independent approval or CI.


## U020 일반 Codex 사건 시각의 primitive 타입 경계

server/normalize.ts의 일반 event_msg/response_item 사건은 timestamp가 문자열일 때만 기존 Date.parse를 적용한다. 배열·숫자·boolean·객체 등은 공급자 시각의 근거로 강제 변환하지 않는다. JSON 객체의 toString/valueOf 비함수 값이 Date.parse를 예외로 만들어 명시된 호출을 통째로 잃는 것도 막는다. 정상 문자열의 기존 날짜 형식·UTC 정규화와 잘못된/빈 문자열·부재 시각의 기존 observedAt fallback은 유지한다. 잘못된 타입도 이 같은 일반 사건 fallback으로 처리하며 명시된 호출/결과/턴/공개 진행 payload는 유지한다. fallback은 공급자가 보고한 발생 시각이나 실제 수신 지연·시계차를 인증하지 않는다.

이는 일반 Codex 사건만의 기존 fallback 정책이다. usage/quota 메타데이터는 기존 명시 문자열 거절 조건을 그대로 쓰며 경로 메타데이터와 Claude의 비문자열 시각 제외 정책도 바꾸지 않는다. reducer·Collector·Store·DTO/API/DB/schema·발견 루트·권한은 변경하지 않는다. 저장된 과거의 잘못된 미래 시각·투영·이력은 수정/삭제/복구하지 않는다. 유효한 문자열 시각 자체의 진위나 실제 활동·성공·완료도 보증하지 않는다.

검증은 tests/codex-event-time-types.test.ts의 순수4건·실제 Collector/임시 SQLite2건이다. 배열·중첩 배열·숫자·null/boolean/객체·부재·NaN/Infinity와 coercion callback을 검사하되 JSON에 없는 NaN/Infinity/함수 객체는 순수 함수 표본에만 사용한다. 정상 ISO/offset/RFC 문자열·기존 잘못된 문자열 fallback, usage/quota의 기존 거절을 대조한다. 강제 변환된 미래 배열이 후속 명시적 반환을 막지 않는 reducer 대조도 포함한다.

합성 Codex JSONL 두 표본은 미래 시각 배열과 변환 불가 JSON 객체이다. 수정 전6건 중5건은 가짜 미래 clock·후속 상태 정지·명시 호출 누락으로 실패했고 정상 문자열 호환1건은 통과했다. 실패 DB·원본·로그를 보존한다. 수정 후 일반 호출을 기존 관측 fallback으로 한 번 보관(초기4행→5행)하고 논리 재시작에도 최초 key/seq/observedAt/historical을 유지한다. 이후 유효 문자열의 도구 결과2개만으로 반환을 만들지 않고 명시적 task_complete 뒤에 반환(최종8행·대상 History6행)한다. 다른 프로젝트 대조 세션·수동 보드/직원·source 원본·인계 canary·반복/재시작과 과거 주의 알림 불변을 검사한다.

실제 공급자 설치/runtime·원문 시각 진위/벽시계 정확성·과거 DB 복구·전체 schema/이력/순서·실제 장애·브라우저/기기·IME/NVDA·장시간 및 전체 U020/U009/#167 수용은 미완료다. 새 API/모델 호출·실제 사용자 자료·운영 변경은 없으며 별도 검토는 동일 에이전트의 소스/시험 검토로 CI·외부 독립 승인과 구분한다.

첫 전체 실행은 TS1128 중1127통과/1실패였으며 타입·빌드는 실행하지 않았다. 기존 tests/collector.test.ts의 예외 연속성 회귀가 이번에 고친 객체 시각 TypeError를 필수 전제로 삼고 있었다. 해당 직접 probe는 DB 생성 전에 실패했으므로 그 실패의 DB는 생성되지 않았고, legacy finally가 시험 소유 Temp 디렉터리를 제거했다. 전체 실패 원문 로그와 새 시각 시험의 별도 실패 DB/원본은 보존한다.

예외 연속성 회귀는 고친 입력을 다시 손상으로 취급하지 않고 시험 소유 literal 파일 대상 하나의 path.relative 투영에만 합성 TypeError를 주입하도록 바꾼다. 실제 파일 열람/권한 거절이 아니며 정상 경로는 원래 함수로 처리한다. 직접 probe2회·첫 수집2회·재시작2회의 정확한6회 예외, parseErrors2·후속 턴 기록/선택 상태·seq 불변·record retry0을 그대로 검사한다. 이 회귀의 새 원본 JSONL·DB·성공/실패·cleanup은 삭제하지 않고 고유 경로에 남긴다. 새 시각6건과 기존 수집기51건의57건 표적 회귀 후 최종 SHA 전체 검증을 새 출력에 기록한다.

두 번째 전체 실행은 TS1128/MJS78을 모두 통과했으나 새 시험의 혼합 비문자열 입력 배열 추론에서 TS2322가 발생해 타입 단계에서 멈췄고 빌드는 실행하지 않았다. 신뢰하지 않는 입력 집합을 unknown[]로 명시하는 시험 타입 보정만 적용해 타입 검사를 다시 통과시켰다. 이 보정은 런타임 입력·검사 의미나 제품 코드를 바꾸지 않는다. 실패 로그를 보존하고 최종 SHA의 전체 검증을 별도 기록한다.


## U020 #374 integrated provenance and received-call boundary

This section supersedes the older list-filter-preservation statement above. Public progress is displayed only for the selected project, session and codex/rollout or claude/claude owner; Claude accepts commentary only. PC/mobile latest-work cards and activity consumers also require an unambiguous owner in the full received session list and exclude public-progress records from tool-work detail. A foreign/unsupported source supplies no displayed body, rather than an unknown-turn badge on a foreign body. Same-scope missing/ambiguous turn IDs still remain unknown. Existing text sanitization, 10-entry limit and original evidence are retained.

Claude explicitly contradictory message roles and isMeta/isCompactSummary/isVisibleInTranscriptOnly copies supply neither routing/context metadata nor progress, requests, results, returns or interruptions. Supported legacy native records without message.role remain accepted. Codex reasoning summaries accept absent legacy or explicit assistant role; request items accept absent legacy or explicit assistant role and result items accept absent legacy or explicit tool role. Contradictory roles supply no public text, request or result. Meta copies supply neither event evidence nor session-header/folder/context metadata, including turn_context and thread_settings_applied. Damaged tool names are represented as unknown without deleting control/format characters or truncating a name into a recognized tool. The explicit request and its original ID remain separate from unknown purpose. This does not authenticate the provider or retrospectively repair existing DB records.

Wrapper parsing remains static, bounded and non-executing. Conditional/loop/exception/short-circuit/optional paths, quoted code, dormant functions, local tools bindings/reassignment (including nested object/array/rest/default assignment targets, loop targets and update/delete), parse errors and unreachable suffixes do not supply a recognized requested purpose. A recognized unconditional literal purpose is not an actual inner invocation, inner call count, model dispatch or completion. No wrapper script/body is newly retained.

shared/tool-correspondence.ts supplies the existing retained-ID grouping to both the local recorded-tool-pairs CLI and the common PC/mobile session detail. CLI scope validation, input digest and prior counts/return shape remain compatible. Detail uses only the received snapshot window, never loads a wider history or executes tools. It explains same-ID pairs, request-only/result-only records, duplicate/contradictory-turn groups, result-before-request stored sequence, missing IDs/turns, restored versus received evidence, partial/missing ranges and reported outcomes. A same-ID pair with missing turns is an explicitly unconfirmed correspondence, not authenticated causality. Existing adapter fallback identifiers are not upgraded to provider-issued identity.

The settings diagnostics request consumer separately partitions repeated IDs by explicit, unambiguous turns. Repeated occurrences within a turn, missing-turn reuse, duplicate evidence keys or damaged turn IDs are excluded as ambiguous; they are not deduplicated into an assumed one request. A single supported legacy request without a turn remains a received request record, with actual execution unknown. Original event records are unchanged. An observer/browser connection does not prove provider process survival, a returned response does not prove task completion, and reported tool success is not actual verification success. Installed provider version and complete format compatibility remain unknown without direct evidence.

Regression scope: tests/observation-integrity.test.ts covers 324 bounded request/result multiplicity, turn, order, outcome and restoration combinations and the shared UI/CLI counts, privacy/scope/role/meta/wrapper and invocation consumers. tests/observation-integrity-collector.test.ts uses actual Collector, isolated SQLite, partial UTF8 completion, restart, History, handoff and public boundary with preserved source files and canaries. Existing provider-history-recovery and recorded-tool-pairs/history-analysis regressions remain applicable. These are synthetic provider-format fixtures, not external provider calls, installed-version compatibility, physical devices/IME/NVDA or long-duration acceptance. No new DTO/API/DB schema, private analysis, tool output body, remote transmission, operational settings or provider process control is introduced.
