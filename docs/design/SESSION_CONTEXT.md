# 기록 모델·헤더 브랜치 (U015)

현재 범위는 기존 Codex JSONL 발견 읽기(첫 최대2MiB와 기존 초기 tail 상한) 안에서 명시된 모델·브랜치 문자열을 제한 메타데이터로 보관하고 PC·모바일 상세에 표시하는 것이다. 새 파일 탐색·Git/공급자 조회·모델 호출·활동/완료 판정은 없다. 실제 공급자 버전·운영 표본·전체 모델 전환 이력 수용은 미검증이며 합성 fixture 근거와 구분한다.

## 필드·시간·정체성

sessions[].context는 schema=ybh-session-context/v1, coverage=bounded-log-metadata이며 model/branch는 각각 value/source/occurredAt만 가진다. model은 turn_context.payload.model의 유효 기록 시각이 가장 늦은 명시 값(동률이면 읽기 순서의 뒤 값)이다. branch는 첫 session_meta.payload.git.branch이며 본문에 다시 나타난 session_meta는 반영하지 않는다. 헤더 시각은 payload.timestamp가 있으면 그것만 사용하고 없으면 최상위 timestamp를 사용한다. 모델은 turn_context의 최상위 timestamp만 사용한다. 필드 누락·잘못된 최신 값이 이전 유효 모델 기록을 현재 모델로 승격하지 않는다.

모델 최대100 UTF-16자, 브랜치 최대200자이며 비문자열·빈 값·앞뒤 공백·Cc/Cf 제어/서식 문자를 거부한다. 시각은 유효한 UTC ISO 초 또는 밀리초 형식을 정규화하며 달력 rollover·offset/date-only·비문자열을 거부한다. 모델 이름에서 공급자/요금제/실제 실행을, 브랜치 문자열에서 현재 Git 상태/커밋/작업 소유권을 추정하지 않는다. 값은 기록 필드의 표시용 문자열이며 Git ref 유효성이나 일반 비밀 탐지의 보장이 아니다. prompt·도구 출력·git remote/commit·임의 중첩 객체는 복사하지 않는다.

단일 Codex 원본 파일만 허용한다. 같은 public session ID의 복수 소스, Claude/Work·미확인 공급자는 context를 보류한다. 후보 캐시의 파일 정체성/헤더 변경은 기존 발견 계약을 사용하며 변경 시 새 문맥을 만들고 없어진 필드는 유지하지 않는다. 유효한 증거를 추가로 읽은 뒤 발견 주기에 갱신한다. 더 오래된 구간·누락 모델 전환·현재 실행 모델·현재 브랜치는 미확인이다.

## 저장·공개 경계

context는 기존 sessions JSON에 선택 필드로 저장하며 새 SQLite 스키마/사건 종류/seq를 만들지 않는다. 같은 발견 저장 실패는 기존 재시도 경로를 따르며 저장 성공 전 Map을 바꾸지 않는다. context 갱신은 기존 세션의 lastEventAt/lastObservedAt/phase/activity/activeTools/turn/실패/작업 목적을 바꾸지 않는다. snapshot signature는 기존 sessions 내용을 비교하므로 seq가 같아도 문맥 변경을 알릴 수 있다. 새 자동 저장은 수동 작업 API가 아니라 기존 관찰 세션 메타데이터 저장 경로다.

shared/session-context.mjs의 순수 allowlist로 새 객체를 재구성한다. shared/observation-boundary.mjs를 통해 로컬 JSON·초기 SSE·후속 broadcast 및 독립 원격 JSON/SSE가 같은 제한을 적용한다. context에 들어간 임의 키·틀린 schema/coverage/source/provider는 제외하며 구형 context 부재는 그대로 둔다. 원본 snapshot/Store·원격 권한을 바꾸지 않는다. [관찰 공개 경계](OBSERVATION_DATA_BOUNDARY.md)의 나머지 메타데이터/건강도 계약을 유지한다.

## 화면·검증·남은 범위

SessionContextDetails는 동일 PC/모바일 컴포넌트로 source enum과 UTC 기록 시각을 표시한다. 누락·미지원·연결 미확인은 명시하며 자동 추정·버튼·조회/실행은 없다. 받은 model은 사용량·비용 DTO의 모델 범위 인증으로 연결하지 않는다. U015 전체 통합 작업대, Claude/Work 어댑터, 모든 공급자 형식·전환 누락·운영 표본·실제 기기/IME/NVDA 검증과 #167 U008/U009/U011 gate는 미완료다.

검증: shared/session-context.mjs → tests/session-context.test.ts(형식/정제/SSR), session-context-collector.test.ts(새 SQLite·추가 기록·시각/사건 불변·재시작·중복 소스), session-context-network.test.ts(로컬과 별도 dirty upstream 원격 JSON/SSE) → scripts/session-context-probe.ts·verify-session-context.js(격리 PC/모바일). 신규 증거 폴더·격리 build·SQLite·임의 loopback 포트 및 전용 Playwright CLI/TEMP/TMP/프로필을 사용하고 browser-ready.json 소유 token의 POST /__stop으로 종료한다. 원본 fixture/DB·최초 실패 로그도 보존한다.
