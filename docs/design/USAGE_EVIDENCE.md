# 사용량·한도 근거 표시

2026-10-29 · 7순위 · 이슈 #141. 현재 지원하는 로컬 기록의 표시와 검증 범위다. 운영 반영 기록이 아니다.

## 사용 방법

데스크톱의 세션 상세, 모바일의 직원 상세에서 **사용량·한도 근거**를 확인한다. Codex rollout의 `event_msg/token_count`가 있으면 한도 종류, 기본·추가 창의 사용 비율·기간·초기화 예정 시각을 표시한다. 토큰 누계와 마지막 요청 표본, 기록·수집 시각과 파일·byte 위치는 접어서 제공한다.

값이 없으면 **미제공/미확인**이다. 기본 창을 무조건 5시간, 추가 창을 무조건 주간으로 부르지 않는다. 원문 `window_minutes`를 그대로 표시한다. 계정·모델별 적용 범위가 없는 값은 그 범위의 잔여량으로 제시하지 않는다. 여러 세션의 같은 계정 한도와 누적 토큰 표본을 합산하지 않으며 금액·구독 잔여량을 토큰에서 추정하지 않는다. 캐시 입력과 추론 출력은 각각 입력·출력의 부분값으로 표시한다.

화면의 연결 새로고침은 관찰 snapshot/SSE를 다시 받는 기존 기능이다. 제공자 계정에 직접 조회하거나 새 모델 요청을 보내지 않는다. 새 token_count가 없으면 새 한도 값도 없다.

## 실제 가용성과 지원 경계

이 PC의 최근 Codex 로컬 기록 2개의 제한된 마지막 구간에서 `info.total_token_usage`, `last_token_usage`, `rate_limits.limit_id`, `primary.used_percent/window_minutes/resets_at`를 직접 확인했다. 주간 10080분 창이 있었고 secondary는 null이었다. 본문·도구 출력·계정 식별자·인증 파일은 앱에 복제하지 않는다. 확인한 형식은 버전에 의존하는 관측 사실이며 모든 Codex 버전의 보장이 아니다.

현재 어댑터의 **계정·모델 적용 범위는 미확인**이다. limit_id만으로 특정 계정이나 현재 모델의 한도를 증명하지 않는다. Claude Code와 ChatGPT Work의 현재 관측 경로는 이 화면에서 사용량·구독 한도를 지원하지 않는다고 명시한다. 미지원 제공자의 수치를 다른 세션에서 가져오지 않는다.

공식 [App Server 문서](https://learn.chatgpt.com/docs/app-server)의 Rate limits 절은 usedPercent·windowDurationMins·resetsAt 및 별도 account/rateLimits/read를 설명한다. 이 구현은 그 RPC를 호출하지 않고 실제 관측한 rollout snake_case 필드를 읽는다. 두 인터페이스를 같은 안정 계약으로 간주하지 않는다. 구조화 오류의 근거는 [Codex 프로토콜 원문](https://github.com/openai/codex/blob/main/codex-rs/protocol/src/protocol.rs)의 ErrorEvent·CodexErrorInfo다. 문서·원문 확인일은 2026-10-29이며 오류 재현으로 실제 계정 한도를 소진하지 않았다.

## 오래된 값과 한도 오류

- 기록 시각이 5분을 넘거나 미래이면 현재 값으로 표시하지 않는다. 이 5분은 화면의 신선도 정책이며 제공자의 유효기간이 아니다.
- 초기화 예정 시각이 지나면 **예정 시각 지남 · 회복·재개 확인 아님**을 표시한다. 숫자를 0%로 되돌리거나 대기를 해제했다고 알리지 않는다.
- 수집 연결 실패·관찰기 오류에서는 마지막 값을 남기고 수집 확인 중으로 표시한다. 새 표본 자체가 null/미지원이면 그 표본의 값은 미제공으로 바뀐다.
- native `event_msg/error`의 정확한 `codex_error_info=usage_limit_exceeded`(CamelCase 호환 포함)만 사용 한도 오류 근거로 읽는다. 오류 본문은 저장하지 않는다. 일반 429/RateLimitExceeded, 용량 부족, 문맥 한도, 인용문, 도구 출력, 공개 설명의 한도 언급은 사용 한도 오류가 아니다.
- 오류에 명시된 turn_id와 현재 세션의 turn_id가 없거나 다르면 실행 연결 미확인이다. 오류 이후 실행 기록이나 새 턴이 있으면 이전 오류를 현재 대기 근거로 사용하지 않는다.

**충전실 이동은 이번 어댑터에서 활성화하지 않는다.** 실제 데이터가 계정·모델 범위를 제공하지 못하기 때문이다. 턴이 일치하는 오류도 적용 범위 미확인으로 판정을 보류한다. 100% 사용, 오래된 오류, 침묵, 지난 초기화 시각만으로 직원을 옮기지 않는다. 범위가 확인되는 새로운 제공자 입력 경로는 후속 구현이 필요하다. 자동 재개·예약·추가 결제는 포함하지 않는다.

## 저장·관측 계약

세션마다 최신 UsageSample 하나와 최근 QuotaError 하나만 기존 session JSON에 저장한다. 새 테이블이나 사용량 이력 전체를 만들지 않는다. 높은 빈도의 token_count는 events 테이블에 추가하지 않으므로 활동 이력을 밀어내거나 이벤트 순번을 올리지 않는다. snapshot/SSE는 기존 상태 변경 전파를 사용한다. 기존의 세션별 35개 활동과 10개 진행 요약 상한은 유지한다.

사용량과 오류 메타데이터는 활동 시각·단계·activeTools·phase·성공/실패를 갱신하지 않는다. 따라서 사용량 표본만으로 캐릭터를 깨우거나 실패를 지우지 않는다. 재시작·중복 읽기에서는 누계를 더하지 않는다. 단일 원본 파일이 교체되면 표본을 지우고 새 원본에서 다시 확인한다. 이력 복구 중 메타데이터와 작업 투영이 서로 덮어쓰지 않게 한다. 파일 읽기/저장 실패는 기존 tailer 재시도·관찰 오류 경계를 따른다.

## 검증과 인계

`yarn test` 274개(신규 6개)와 `yarn build`의 타입 검사·Vite 빌드를 통과했다. 신규 검증은 숫자/누락/비유한·과대 값, 비밀 필드 제외, 메타데이터의 활동 불변성, 중복·역순, 시각 신선도, native 오류와 인용문 구분, 재개/다른 턴/불명확한 범위의 대기 제외, 실제 Collector의 SQLite 저장·재시작·파일 교체를 포함한다.

`scripts/mobile-runtime-probe.ts`의 격리 포트 4363·메모리 DB와 실제 빌드 앱에서 `scripts/verify-usage.js`를 실행했다. 1440×1000 데스크톱·390×844 터치 화면에서 수치·누계, null, 지난 초기화, 오래된 값, 수집 오류 때 마지막 값 보존, 오류 연결/새 턴 표시를 확인했다. 페이지 오류·가로 넘침은 없었다. 합성 검증이며 실제 휴대폰·한도 소진·계정 회복 검증은 아니다.

재현할 때는 개발 worktree에서 빌드한 뒤 별도 터미널에 `$env:OFFICE_PORT='4363'; $env:OFFICE_STATE_FILE=':memory:'; node node_modules/tsx/dist/cli.mjs scripts/mobile-runtime-probe.ts`로 fixture를 띄운다. Playwright CLI로 해당 loopback 페이지를 열고 `run-code --filename scripts/verify-usage.js`를 실행한다. 끝나면 fixture와 검증 브라우저를 종료한다. 운영 포트·DB를 사용하지 않는다. 이번 검증 인스턴스는 종료했다.

최소 읽기: [공통 계약](../../shared/usage.ts) → [필드 정제](../../server/usage.ts)·[정규화](../../server/normalize.ts) → [수집](../../server/collector.ts)·[저장](../../server/store.ts) → [화면](../../src/UsageDetails.tsx)·[오류 판정 설명](../../src/usage-state.ts) → [테스트](../../tests/usage.test.ts)·[브라우저 검증](../../scripts/verify-usage.js).

후속 확인은 제공자 형식이 바뀌거나 계정·모델 범위를 증명할 새 입력 경로를 추가할 때 필요하다. 2~5순위의 별도 PR은 이 구현에 합치지 않았다. 6순위가 머지된 main 0c44b76을 기준으로 작업했다. 개발 채팅의 한도 재개 예약은 모델별 적용 한도를 식별할 수 없어 등록하지 않았으며 실제 한도 중단 오류는 없었다.
