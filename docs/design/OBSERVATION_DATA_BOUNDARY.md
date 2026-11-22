# 관찰 메타데이터·건강도의 공개 경계 (#165)

기준 main은 #168·#169·#170·#171이 반영된 `b70cff1`이다. 원본 보안 HEAD `14b521a`를 보존하고 `codex/165-p0-health-boundary`에서 최신 코드와 U004 건강도를 재통합했다. 미병합 #167의 실행기·U009 fixture는 이 브랜치에 포함하지 않는다. 이 문서는 해당 보안 후속 코드의 계약이며 main 반영 여부·운영 배포와 구분한다.

## 허용 필드와 상한

`observer.support`: provider/surface/signal/status/reasonCode/scope와 선택 versionEvidence를 공개한다. 구현에 존재하는 5개 공급자·표면 경로와 5개 신호의 25개 조합을 허용한다. 같은 조합은 한 번만, 입력 앞 100개 중 출력 최대 25개다. status와 reasonCode의 모순은 제외한다. unknown은 unverified-path와 함께 유지한다. runtimeVersion·verifiedAt은 실제 런타임 호환 검증 근거가 없으므로 계속 공개하지 않는다.

#377의 명시 파일 형식 검사와 설치 파일 메타데이터는 별도의 로컬 진단 근거다. 기록의 생성기 버전·설치 등록 버전·파일 읽기 시각을 현재 실행 버전/호환 검증 시각으로 옮기지 않으며, CLI 보고서를 snapshot에 자동 합치지 않는다. 실제 파일에서 알려진 envelope를 읽어도 원본의 제공자 진위·앱/CLI 귀속·전체 형식 호환·프로세스 생존을 인증하지 않는다. [진단 입구와 실측 한계](OBSERVER_HEALTH.md)의 #377 절을 따른다.

versionEvidence는 basis=session-metadata, compatibility=unverified, recorded/unknown 상태, 최대5개 version/lastObservedAt와 limited boolean만 재구성한다. local-log의 현재 선택 세션에서 숫자3부 semver(각1~4자리·선택 prerelease/build 최대40자)와 유효 수신 시각만 모은다. 버전별 최근 수신 순·문자열 순으로 정렬하며 동일 버전의 가장 최근 수신만 보관한다. Hook·Work는 생성기 버전의 신뢰 가능한 원본 계약이 없으므로 unknown이다. 외부 입력 앞5개만 처리하고 임의 필드·원문 경로·비정형 버전은 버린다. 버전 증거가 없는 구형 DTO는 필드를 추가하지 않는다. 현재 설치 버전·CLI/앱 출처·Hook 등록·버전별 신호 호환을 인증하지 않으며 화면도 그 구분을 표시한다.

## 기록에 명시된 실행 표면 선언 (#387)

선택한 Codex 원본의 첫 소유 session_meta에서만 source/originator의 정확한 허용 쌍을 검사한다. source=vscode와 originator=Codex Desktop의 조합은 앱 선언, source=cli와 originator=codex_cli_rs는 CLI 선언이다. vscode 단독은 앱/IDE가 공유하므로 앱으로 추정하지 않는다. 원본에 없는 source에 upstream의 기본값을 적용하지 않는다. 누락·낯선 값·허용 쌍의 모순·구조화/하위/비user thread 선언·동일 세션의 여러 원본 후보는 고정 사유의 미확인이다. 본문·후속 다른 소유 session_meta·이름·버전·설치 경로로 출처를 추정하지 않는다. Claude/Work의 이 필드는 지원하는 명시 선언 계약이 없으므로 미제공이며 화면은 미확인이다.

선택 Session.declaredExecutionSurface는 kind=app/cli/unknown, basis=recorded-declaration, coverage=partial, runtimeBinding=unverified와 허용 reason만 재구성한다. 알려진 kind에는 explicit-pair만, unknown에는 missing-declaration/unsupported-declaration/contradictory-declaration/multiple-sources/non-root-source만 허용한다. 손상된 조합·실행 인증 주장·다른 provider·추가 ID/경로/원문 source/originator 값은 공개하지 않는다. 구형 Session에는 필드를 만들지 않는다. public JSON/초기·변경 SSE/원격 gateway와 PC/mobile 공통 상세에서 같은 계약을 사용한다. 선언만 바뀌어도 사건/lastSeq 증가 없이 기존 SSE session 갱신으로 전달한다.

표시는 항상 **기록상 선언**이며 과거 복원에도 남는 부분 메타데이터다. 앱/CLI 실제 실행·현재 프로세스/연결·설치본 귀속·버전별 호환·팀/위임/수명을 인증하지 않는다. 기존25행의 어댑터 구현 지원표와 기록 생성기 버전·수신/복원 의미는 바꾸지 않는다.

공식 원문은 openai/codex commit9302bb553e70512888a9053fd7aa52e23fa30d1e의 [SessionSource/SessionMeta](https://github.com/openai/codex/blob/9302bb553e70512888a9053fd7aa52e23fa30d1e/codex-rs/protocol/src/protocol.rs), [기본 originator](https://github.com/openai/codex/blob/9302bb553e70512888a9053fd7aa52e23fa30d1e/codex-rs/login/src/auth/default_client.rs), [Desktop 초기화 이름](https://github.com/openai/codex/blob/9302bb553e70512888a9053fd7aa52e23fa30d1e/codex-rs/app-server/src/request_processors/initialize_processor.rs)을 대조했다. source는 확장 가능한 enum이며 originator는 클라이언트가 선언하는 문자열이다. 공식 이름/enum과 실제 제한 선택 메타데이터의 대조는 런타임 진위 검증이 아니다. 현재 공식 commit이 설치 바이너리와 같은 빌드라는 주장도 하지 않는다.

shared/declared-surface.mjs·server/collector.ts·src/ObservationEvidence.tsx → tests/declared-surface.test.ts·http.test.ts·scripts/remote-gateway.test.mjs·verify-declared-execution-surface.js 순서로 확인한다. 실제 키보드 IME/NVDA는 #384에서 소유 전경 창 확인 전에 중단했으므로 이 합성 브라우저 수용으로 완료 처리하지 않는다.

2026-11-22 #341: local의 선택 pollFreshness는 assessedAt·staleAfterMs·마지막 완료 UTC 시각에서 fresh/stale/unknown/clock-ahead와 ageMs를 재계산한다. 유효한 평가/완료 시각·1~3,600,000ms 기준이 없으면 ageMs=null이며 미래 완료는 clock-ahead다. eventTiming은 latency/clockSkew=unmeasured와 event-clock-origin-unverified 고정 사유만 재구성한다. recentIssues는 앞20개 중 기존 고정 local issue code/유효 UTC observedAt만 보존한다. lastCompletedStageDurationsMs는 discovery/records/hooks의 안전한 비음수 정수 또는 null이며 완료 시각이 없으면 null이다. 세부 의미와 잔여 검증은 [건강도 계약](OBSERVER_HEALTH.md)의 #341 절을 따른다. 이 필드는 로컬·원격·doctor·화면/JSON에서 같은 생성기를 사용한다.

`sessions[].observation`: surface/signal/basis/coverage/restoredOnly 및 lastOccurredAt/lastObservedAt/lastLiveObservedAt만 공개한다. 공급자·표면별 지원 신호만 허용하며 입력 앞 100개 중 출력 최대 5개, 중복 조합은 제외한다. 시간은 길이가 제한된 유효 UTC ISO 시각으로 정규화한다. 복원 이력, 수신 시각 누락, 마지막 수신보다 뒤인 live 시각은 live 근거로 공개하지 않는다. Work는 metadata/unknown 범위와 수신 시각만 유지한다.

prompt, 비공개 reasoning, 인증값, 원문 도구 입출력, 설정 객체, raw error, 파일 경로 등 알 수 없는 필드는 위 두 DTO에서 복사하지 않는다. 허용 필드 자체도 열거값·시각·boolean으로 제한한다. 새 객체로 재구성하며 원본·Store·상태·작업 권한을 변경하지 않는다. snapshot 외곽의 sessions 배열·세션 객체·0 이상의 안전한 lastSeq와 존재하는 observer 객체를 검사해 손상 시 응답을 거부한다. 구형 자료에서 해당 필드가 없으면 그대로 유지한다.

## U004 건강도 허용 목록

health는 schema=ybh-observer-health/v1, scope=bounded-observation-metadata 및 local/hooks/catalog 객체가 맞을 때만 공개한다. 형식·버전이 다르거나 필요한 snapshot 배열이 없으면 해당 선택 필드를 생략한다. 구형 자료에 없던 건강도를 새로 만들지 않는다.

원래 health 객체는 복사하지 않고 [건강도 생성기](../../shared/observer-health.mjs)로 다시 구성한다. 상태·카운터는 snapshot의 제한된 원본 메타데이터에서 계산한다. 입력 health의 임의 state·records 등 수치를 신뢰하지 않는다. local의 issues는 입력 앞 16개만 정해진 코드로 필터링하고 출력은 최대 7개, hooks 최대 2개, catalog 최대 1개, limitations는 고정 4개다. 날짜는 해당 생성기의 UTC 형식·길이 검사를 거친다. 카운터는 0 이상의 안전한 정수 또는 null이며 모르는 값을 0으로 바꾸지 않는다.

local은 state/issues/files/sessions/records/restoredRecords/liveRecords/parseErrors/unsupported와 lastPollAttemptAt/lastPollCompletedAt/lastSuccessfulCheckAt/lastEventObservedAt/lastLiveEventObservedAt/lastLiveReceiptStatus 및 선택 lastCompletedPollParseErrors/lastCompletedPollUnsupported/lastCompletedPollDurationMs만 공개한다. lastLiveReceiptStatus는 보관 자료에서 재계산한 8개 고정 코드만 제공하며 주입된 상태 문자열을 신뢰하지 않는다. 완료 poll 증가분은 완료 UTC 시각과 누적 카운터가 함께 유효하고 증가분이 누적 값 이하인 안전한 정수인 경우만 공개하며, 잘못된 값은 null·구형 부재는 부재로 유지한다. hooks는 state/issues/accepted/rejected/pending/lastPollAttemptAt, catalog는 state/issues/sessions/lastSuccessfulCheckAt만 공개한다. raw 오류·prompt·설정·인증값·임의 필드 및 임의 권한은 전달하지 않는다. 시도·완료·마지막 로컬 성공·사건 수신 의미는 [건강도 계약](OBSERVER_HEALTH.md)을 유지한다.

## 표면별 행렬

| 자료/행위 | 로컬 | 원격 |
| --- | --- | --- |
| U001 지원표·관찰 메타데이터 및 U004 건강도 | JSON·초기 SSE·후속 broadcast에서 같은 허용 필드 적용 | JSON 및 주기적 SSE에서 독립적으로 같은 제한 적용 |
| 기존 snapshot·events·directory·history·인계 | 기존 정제·조회 계약 유지 | 기존 조회 계약 유지 |
| execution·meetings 미리보기·결과·본문 | 기존 Host/Origin/manual intent·형식·크기 검사 유지 | GET/HEAD를 포함해 차단, upstream 미접촉 |
| 변경 요청 | 기존 로컬 수동 변경 계약 | GET/HEAD 외 메서드 거부 |

검사 위치는 [공통 경계](../../shared/observation-boundary.mjs), [로컬 HTTP](../../server/http.ts), [원격 중계](../../scripts/remote-gateway.mjs)다. 정제된 관찰 메타데이터가 실행·완료·권한 승격의 근거가 되지 않는다.

## 검증과 남은 범위

합성 canary로 허용되지 않은 필드 유출을 검사한다. 건강도 중첩 객체·잘못된 버전·과장된 카운터·긴 issues·잘못된 시각과 원본 불변/멱등성도 검사한다. 격리된 임시 loopback 서버에서 로컬 JSON·초기 SSE·broadcast 및 원격 JSON·SSE를 검사하며 기존 Host/Origin/manual intent·본문 제한·원격 메서드·execution/meetings 차단 회귀를 함께 실행한다. snapshot 오류 응답의 raw canary, 잘못된 JSON·외곽 형식·16MiB 초과 응답 및 다음 구형 정상 응답의 회복도 검사한다. 원격 `/api/snapshot`의 upstream 오류는 원문 대신 고정된 503으로 전달한다. SSE는 시작 전 고정 503, 시작 후 실패는 연결 종료로 처리한다. 이 정책을 다른 모든 upstream 경로의 새 정제 보장으로 확대하지 않는다. 실제 운영 설정·데이터·외부 모델을 사용하지 않는다.

이 후속은 U001 신규 필드와 U004 건강도의 직렬화 경계다. 기존 snapshot의 다른 모든 필드를 새 allowlist로 바꾸거나 전체 비밀 탐지를 보장하지 않는다. 기존 자유 텍스트 마스킹, History·인계의 정제는 해당 기존 계약의 범위이며 이번 canary 성공을 전체 데이터 무누출 인증으로 확대하지 않는다. 실제 기기·공급자 Hook 런타임·운영 인증/터널 설정은 미검증이다. Work 정리를 전체 데이터 삭제 완료로 표현하지 않는다. U010 전체 완료는 후속 독립 검토와 통합 평가가 필요하다.

U004 선택 `lastCompletedPollDurationMs`는 유효한 완료 시각과 함께 0 이상의 안전한 정수 또는 null만 재구성한다. 원본 단조시계 값·시작 시각·설정·오류를 복사하지 않는다. 부재는 측정 없음이며 0으로 채우지 않는다. 이는 처리 구간 소요로서 사건 수신 지연·벽시계 차·건강함 인증이 아니다.

U004 선택 `local.lastLiveEventObservedAt`는 health 입력값을 전달하지 않고 선택된 codex/claude 소유 세션과 같은 project/source를 가진 명시적 historical:false 사건에서만 재계산한다. 안전한 양수 seq와 유효 lastSeq 범위·UTC 수신 시각을 검사하고 저장 순서 중복/수신 시각 역전은 미확인으로 둔다. raw 사건 본문·경로·발생 시각은 공개 진단에 복사하지 않는다. Hook/Work/복원/플래그 부재는 새 수신 근거로 삼지 않는다. 기존 lastEventObservedAt·상태·카운터의 의미는 바꾸지 않는다.

## U015 문맥 메타데이터 추가

sessions[].context의 모델100자·브랜치200자·고정 source·유효 UTC 시각은 [문맥 계약](SESSION_CONTEXT.md)을 따른다. 로컬/독립 원격 JSON·SSE에서 공통 allowlist로 재구성하고 unknown/prompt/도구 출력/git remote·임의 필드를 복사하지 않는다. 구형 부재·활동 시각·실행 권한 계약은 유지한다. 이 추가를 현재 모델/브랜치·비용/완료 인증이나 전체 공급자 검증으로 해석하지 않는다.

## #430 기록상 실행 표면의 소유 캡처

`node scripts/run-mobile-runtime-capture.mjs --root <등록-linked-worktree> --cli <기존-playwright-cli.js> --case declared-surface`는 기존 reset/선언 seed·change·invalid·legacy fixture를 그대로 사용한다. factory/제품 판정과 기존6profile 계약은 바꾸지 않는다. 데스크톱·모바일 각6case, support25행·공급자별 행 수·미인증 문구·키보드/tap·선언만 변경된 SSE의 사건/lastSeq 불변·손상 선언 제거·구형 미제공·쓰기 없음·overflow 검사를 보존한다.

고정 문서/시각 파일명 대신 stage의 evidence crop/page PNG4개와 정제 report/source/종료를 수용한다. page 폭은 CSS1360/390·DPR1이고 crop은 DOM 실제 크기를 보고하는 폭/높이/픽셀 상한이며 viewport폭을 element폭으로 인증하지 않는다. 새 profile만 기존 격리 CLI helper와 bounded same-run reader를 사용한다. 선택26소스와 빌드 입력을 보관하고 검증 JSON 버퍼 재사용·PNG SHA/전체 decode를 적용한다. 전체 의존성/원본 생성/권리·실제 앱/CLI/브라우저 실행 파일 귀속·실기기/IME/NVDA 인증으로 확대하지 않는다.

#430 crop 촬영은 원 테스트 viewport(PC1360×950/mobile390×844)와 분리한다. 같은 폭에서 요소 높이+256px 여유의 임시 높이(최대8256)를 사용하고 상·하 고정 chrome 여유를 확인한 뒤 원 viewport로 복원한다. 실제 tested/capture viewport·crop clearance·복원 여부를 이미지별 framing metadata에 기록한다. full-page는 원 viewport와 scrollTop0을 확인한다. header 숨김·style 마스킹은 하지 않는다.
