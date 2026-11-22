# 기록 모델·브랜치 (U015)

현재 범위는 기존 Codex·Claude JSONL 발견 읽기(첫 최대2MiB와 기존 초기 tail 상한) 안에서 명시된 모델·브랜치 문자열을 제한 메타데이터로 보관하고 PC·모바일 상세에 표시하는 것이다. 새 파일 탐색·Git/공급자 조회·모델 호출·활동/완료 판정은 없다. 실제 공급자 버전·운영 표본·전체 모델 전환 이력 수용은 미검증이며 합성 fixture 근거와 구분한다.

## 필드·시간·정체성

sessions[].context는 schema=ybh-session-context/v1, coverage=bounded-log-metadata이며 model/branch는 각각 value/source/occurredAt만 가진다. Codex model은 turn_context.payload.model의 유효 기록 시각이 가장 늦은 명시 값(동률이면 읽기 순서의 뒤 값)이다. branch는 첫 session_meta.payload.git.branch이며 본문에 다시 나타난 session_meta는 반영하지 않는다. 헤더 시각은 payload.timestamp가 있으면 그것만 사용하고 없으면 최상위 timestamp를 사용한다. 모델은 turn_context의 최상위 timestamp만 사용한다. 필드 누락·잘못된 최신 값이 이전 유효 모델 기록을 현재 모델로 승격하지 않는다.

모델 최대100 UTF-16자, 브랜치 최대200자이며 비문자열·빈 값·앞뒤 공백·Cc/Cf 제어/서식 문자를 거부한다. 시각은 유효한 UTC ISO 초 또는 밀리초 형식을 정규화하며 달력 rollover·offset/date-only·비문자열을 거부한다. 모델 이름에서 공급자/요금제/실제 실행을, 브랜치 문자열에서 현재 Git 상태/커밋/작업 소유권을 추정하지 않는다. 값은 기록 필드의 표시용 문자열이며 Git ref 유효성이나 일반 비밀 탐지의 보장이 아니다. prompt·도구 출력·git remote/commit·임의 중첩 객체는 복사하지 않는다.

각 공급자의 단일 원본 파일만 허용한다. 같은 public session ID의 복수 소스, Work·미확인 공급자는 context를 보류한다. 후보 캐시의 파일 정체성/헤더 변경은 기존 발견 계약을 사용하며 변경 시 새 문맥을 만들고 없어진 필드는 유지하지 않는다. 유효한 증거를 추가로 읽은 뒤 발견 주기에 갱신한다. 더 오래된 구간·누락 모델 전환·현재 실행 모델·현재 브랜치는 미확인이다.

## 저장·공개 경계

context는 기존 sessions JSON에 선택 필드로 저장하며 새 SQLite 스키마/사건 종류/seq를 만들지 않는다. 같은 발견 저장 실패는 기존 재시도 경로를 따르며 저장 성공 전 Map을 바꾸지 않는다. context 갱신은 기존 세션의 lastEventAt/lastObservedAt/phase/activity/activeTools/turn/실패/작업 목적을 바꾸지 않는다. snapshot signature는 기존 sessions 내용을 비교하므로 seq가 같아도 문맥 변경을 알릴 수 있다. 새 자동 저장은 수동 작업 API가 아니라 기존 관찰 세션 메타데이터 저장 경로다.

shared/session-context.mjs의 순수 allowlist로 새 객체를 재구성한다. shared/observation-boundary.mjs를 통해 로컬 JSON·초기 SSE·후속 broadcast 및 독립 원격 JSON/SSE가 같은 제한을 적용한다. context에 들어간 임의 키·틀린 schema/coverage/source/provider는 제외하며 구형 context 부재는 그대로 둔다. 원본 snapshot/Store·원격 권한을 바꾸지 않는다. [관찰 공개 경계](OBSERVATION_DATA_BOUNDARY.md)의 나머지 메타데이터/건강도 계약을 유지한다.

## 화면·검증·남은 범위

SessionContextDetails는 동일 PC/모바일 컴포넌트로 source enum과 UTC 기록 시각을 표시한다. 누락·미지원·연결 미확인은 명시하며 자동 추정·버튼·조회/실행은 없다. 받은 model은 사용량·비용 DTO의 모델 범위 인증으로 연결하지 않는다. U015 전체 통합 작업대, Work 어댑터, 모든 공급자 형식·전환 누락·운영 표본·실제 기기/IME/NVDA 검증과 #167 U008/U009/U011 gate는 미완료다.

검증: shared/session-context.mjs → tests/session-context.test.ts(형식/정제/SSR), session-context-collector.test.ts(새 SQLite·추가 기록·시각/사건 불변·재시작·중복 소스), session-context-network.test.ts(로컬과 별도 dirty upstream 원격 JSON/SSE) → scripts/session-context-probe.ts·verify-session-context.js(격리 PC/모바일). 신규 증거 폴더·격리 build·SQLite·임의 loopback 포트 및 전용 Playwright CLI/TEMP/TMP/프로필을 사용하고 browser-ready.json 소유 token의 POST /__stop으로 종료한다. 원본 fixture/DB·최초 실패 로그도 보존한다.

## Claude 제한 문맥 확장

ClaudeSource의 기존 첫 최대2MiB·기존 tail 상한 읽기에서만 user/assistant 레코드의 유효한 timestamp·sessionId/cwd가 있는 행을 검사한다. 모델은 type=assistant 및 message.role=assistant의 message.model, 브랜치는 user/assistant 레코드의 최상위 gitBranch만 사용한다. 두 필드는 각각 가장 늦은 유효 UTC 기록 시각을 유지하며 동률이면 읽은 순서 뒤 값이다. model source=assistant.message.model, branch source=transcript.gitBranch로 Codex source와 엄격히 구분한다. 입력/출력/추론 본문·도구 인자·원격 URL은 복사하지 않는다. 모델100자·브랜치200자/시각/제어 문자 제한은 동일하다.

한 파일의 읽은 유효 routing 행에 서로 다른 raw sessionId가 있으면 문맥 전체를 보류한다. 기존 최신 cwd/프로젝트/공개 ID 라우팅은 바꾸지 않는다. 자식 세션은 기존 claude:parent:agent-file ID·부모 연결을 유지하고 혼합 ID는 동일하게 보류한다. 같은 공개 ID의 복수 원본도 collector에서 보류한다. 파일 signature가 바뀌면 현재 읽은 구간에서 재구성하므로 범위 밖이 된 값·손상/누락 값은 확인할 수 없다. 미지원/손상 레코드에서 현재 모델/브랜치를 추정하지 않는다. 캐시를 포함한 기존 파일 열기/크기 상한을 유지하며 추가 탐색/파일 읽기나 provider/Git 호출은 없다.

schema v1은 공급자별 source 허용 목록을 확장하며 이전 gateway는 Claude context를 생략할 수 있다. 로컬/독립 원격 JSON·SSE에서 같은 순수 allowlist로 재구성하고 원본 불변·활동/사건 시각/seq 보존·기존 저장 실패 재시도 계약을 유지한다. PC/모바일은 Claude 브랜치를 “읽은 기록의 브랜치”로, Codex는 “세션 헤더 브랜치”로 구분한다. 실제 Claude 런타임/버전·모든 모델/브랜치 전환 이력은 미검증이다.

추가 검증: tests/claude-session-context.test.ts·claude-context-collector.test.ts와 확장된 session-context-network.test.ts → scripts/claude-context-probe.ts·verify-claude-context.js의 전용 Playwright CLI를 사용한다. 합성 SQLite·명시 필드/자식·혼합/중복 ID·메타데이터 저장 실패·PC/모바일 및 독립 원격 loopback만 확인하며 Work·실제 공급자/장치/IME/NVDA·전체 U015/#167 gate 완료와 구분한다.

## 문맥 메타데이터의 명시 캡처 case (#480)

`node --import tsx scripts/run-session-metadata-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js> --case session-context`와 같은 명령의 `--case claude-context`는 서로 독립된 원 검증이다. 같은 공유 factory의 고정3case 중 두 문맥 case이며, 각각 새 소유 child/Store/stateRoot·별도 run과 원 PNG3장을 기록한다. Claude가 Codex 검사를 포함해도 첫 case의 seed/선택/촬영을 대체하지 않는다. 세 legacy probe의 원 argv/browser-ready/proof/replay/stop은 import-inactive 공유 seed/server 뒤의 고정 case wrapper로 보존한다. 캡처만 actual stable Store `historyVersion`을 identity/report에 밝히며 이력 버전 전환 인증은 아니다.

원3프로젝트/31세션/80사건·빈 보드 revision7과 context case의 동명 세션5/6,도구/복구/부분 표식·명시/잘못된/미지원 문맥 seed를 유지한다. 초기 JSON·SSE는 실제 소유 HTTP이고, 같은 seq의 Codex model-two/Claude model-two·독립 branch 갱신과 연결 오류는 브라우저의 합성 EventSource event다. Store/Collector/공급자/Git의 실제 변경을 실행한 것이 아니다. 실제 provider/문맥 전환 누락·시계/현재 실행을 인증하지 않는다. 본문/remote/token 등 알려진 context 스키마 외 canary의 HTTP/DOM 제외, source clock·미지원/선택 혼입 방지·읽기 전용/조회·쓰기 없음·오류 뒤 마지막 문맥 보존 단언을 유지한다. 임의 event 키의 전역 비밀 제거 주장과 구분한다.

두 case의 PNG는 PC1360×950/모바일390×844/가로740×390이며 각각 최종 합성 문맥 갱신 뒤, 합성 error 전의 원시점이다. 그 뒤 error를 주입해 마지막 받은 문맥과 연결 미확인을 검사한다. 시각 case는 다른 seed와 촬영 시점이므로 같은 근거로 합치지 않는다. 각 case CLI 호출은 기존120초 상한/독립 run1회로 사전 계획하며 실패 뒤 자동 분할·증액·다른 case 대체 수용은 없다. source/end·case별 선택 입력·strict reader·소유 정리는 ARTIFACT_PROVENANCE #480을 따른다.

#480 실제 문맥 수용은 고정 source `2287c90770146b45275db3a37821ecbe812a0015`에서 각 승인된 독립1run이다. session-context는 run `a83ac5cc-54ae-40c8-9e21-211fd31f7f99`(08:31:14.982~08:31:30.624Z),63입력/1,573,442B·8출력/73sidecar파일·PNG1360×950104655B/390×84445238B/740×39030693B다. claude-context는 run `3cbdb252-746f-4625-9e47-3d64d3905940`(08:33:29.123~08:33:45.969Z),63입력/1,574,745B·8출력/73파일·PNG102997/43612/30052B(같은 세 규격)다. 각 양화면 원공통/Codex 또는 Claude추가 단언,0History/handler/앱쓰기·실stableversion/전후proof/sourceend·소유closed를 같은 strict reader/관제 독립 reader가 수용했다. 6PNG를 직접 열어 model-two/각branch·provider-source/clock·현재상태 미확인을 확인했으며 마지막 설명 일부는 모바일 고정nav 근처라 DOM 단언과 전체 문구의 동시 시각 수용을 구분한다. 모두 최종 클라이언트 합성 갱신 뒤/error 전 원시점이고, error 뒤 보존은 별도 DOM 단언이다. 3case 전체 실행이 끝날 때까지 tracked source는 바뀌지 않았고 추가 촬영/실provider·Git·clock 인증은0이다. 후속 수용/통합 문서는 원실행 source와 구분한다.
