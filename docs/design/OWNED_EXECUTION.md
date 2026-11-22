# 사용자 시작형 Codex 단일 실행

> 읽는 기준 (#164): 설정·사용법·제한은 [현재 제품 계약](../CURRENT_CONTRACT.md)과 코드에 대조한다. 아래 검증 수·SHA·설치 버전·독립 브랜치 인계·“이번 작업에서 운영 미변경”은 원문 작성 시점의 이력이며 현재 배포/활성화 성공이 아니다. [계약과 이력의 구분](../READING_CURRENT_AND_HISTORY.md)을 따른다.

2026-10-29 · 8순위 · 이슈 #143. Windows 로컬 관제에서 사용자가 시작한 읽기 전용 실행 하나를 관리한다. 기존 관찰 세션 제어·자동 배정·파일 수정·자동 worktree·큐·스케줄러는 포함하지 않는다. 운영 반영 기록이 아니다.

## 사용 흐름

1. 수동 작업 카드에 제목과 완료 기준을 기록한다. 완료된 카드, 미완료 선행 작업이 있는 카드, 기준이 없는 카드는 시작할 수 없다.
2. 작업 보드의 **사용자 시작형 단일 실행**을 열고 카드와 허용된 별도 worktree를 고른다.
3. **실행 내용 확인**은 준비 기록만 만든다. 이때 모델을 호출하지 않는다. 카드의 제목·기준·버전, 실제 작업 디렉터리, 모델 선택 방식, 권한·비용·응답 보관 범위를 검토한다.
4. **읽기 전용 Codex 실행 시작**을 눌러 새 App Server 스레드와 턴 한 개를 시작한다. 관찰 중인 대화나 카드 담당 세션에는 요청을 보내지 않는다.
5. 소유 실행 기록에서 응답·명령 결과·원본 thread/turn 식별자·응답 해시를 확인한다. **작업 카드로**로 돌아가 사용자가 실제 완료 여부를 판단한다. 카드의 수동 상태·산출물·검토 기록은 자동 수정하지 않는다.

시작 전 카드 revision이 바뀌면 새 준비가 필요하다. 준비는 15분 뒤 만료된다. 새로고침 뒤에도 저장된 **이 준비 내용 확인**으로 돌아올 수 있으며 자동 시작하지 않는다. 같은 준비 ID의 시작 요청을 여러 번 보내도 한 번만 실행한다. 준비 요청 키를 다른 카드·revision·위치에 재사용하면 거부한다.

## 활성화와 실제 권한

기본값은 꺼짐이다. [execution.example.json](../../config/execution.example.json)을 `config/execution.local.json`으로 복사해 운영자가 로컬에서만 설정한다. local 파일은 Git 제외다. `enabled`를 true로 하고 `roots` 배열에 `{projectId, path}` 객체를 넣는다. projectId는 config/projects.json에 등록된 프로젝트이며 path는 그 저장소와 common Git directory가 같은 **별도 linked worktree의 절대 루트 경로**여야 한다. main checkout·단순 하위 폴더·다른 저장소는 거부한다. 서버를 재시작하면 설정을 읽는다. 이번 작업에서 운영 설정을 생성하거나 켜지 않았다.

`codexBin`을 생략하면 Windows npm 설치의 Codex native exe를 찾는다. 다른 설치는 신뢰할 수 있는 native exe의 절대경로를 지정한다. shell/cmd 래퍼는 실행하지 않는다. `model`을 생략하면 기존 Codex 로컬 기본 모델을 사용하며, 명시하면 그 모델을 요청한다. 실제 응답 모델도 기록한다. 모델·계정 변경, 크레딧 구매·초기화는 하지 않는다. 기존 Codex 인증을 런타임이 사용하며 이 앱이 인증 파일을 읽거나 복제하지 않는다.

이 첫 범위는 저장소 파일 쓰기를 금지하는 read-only, 도구 networkAccess=false, approvalPolicy=never다. MCP·앱·플러그인·웹 검색·다중 에이전트·사용자 notify/hook 명령을 비활성화한다. 빈 MCP 테이블은 기존 설정과 병합되므로 각 서버를 명시적으로 disabled로 덮어쓴다. 원래 설정 파일은 수정하지 않는다. 추가 승인·입력 요청을 받으면 권한을 넓히지 않고 거부한다.

스레드 생성 응답의 cwd·sandbox·approvalPolicy가 요청과 일치하고, 해당 스레드의 MCP 목록이 모두 disabled이며 도구가 비어 있어야만 turn/start를 보낸다. 권한 응답 불일치·RPC 실패는 자동 재전송하지 않는다.

**작업 디렉터리 제한과 읽기 격리는 다르다.** 확인한 CLI 0.159.0의 SandboxPolicy에는 최신 문서의 제한된 readableRoots 필드가 없다. 따라서 등록한 worktree에서 시작하지만 현재 계정이 읽을 수 있는 다른 경로까지 읽지 못하게 격리하는 기능은 제공하지 않는다. 이를 실행 전 화면에 명시한다. Codex 자체 인증·로그 등 런타임 파일 관리는 별도다. 지원하지 않는 필드를 보내거나 read-only를 full access로 대체하지 않는다.

모델 호출은 현재 계정 사용량을 소비한다. 연결 준비를 포함한 120초 뒤 중단을 요청하며 RPC 응답 대기 최대 15초·정리 최대 5초 등 종료 확인 시간이 추가될 수 있다. 이는 토큰·금액의 절대 상한이 아니다. 자동 재시도나 다음 작업 실행은 없다.

## 소유권·중단·복구

office_runs는 내부 run ID, 요청 키, 작업 ID/revision과 제목·기준, 프로젝트·worktree, 실제 thread/turn ID와 모델, 실행 상태, 소유 연결/worker, 시각, 명령 결과·응답 해시를 보관한다. 실제 공급자 ID가 없으면 미제공으로 남긴다. 최대 500개 기록을 보관하며 상한 뒤에는 새 준비를 거부한다. API와 UI는 전체 최근 30개 범위에 진행 중 실행을 우선 포함하고 프로젝트로 거른다. 이전 기록 전체 조회는 이 단계에 포함하지 않는다.

SQLite의 부분 unique index로 starting/running/cancelling/unconfirmed를 합쳐 **동시 1개**만 허용한다. 여러 탭·같은 DB의 여러 서버에서도 이 제약을 확인한다. 브라우저가 보낸 thread/turn/PID로 제어하지 않고 현재 연결이 소유한 run의 저장된 식별자만 사용한다.

중단 버튼은 cancelling을 먼저 저장하고 turn/interrupt를 한 번만 보낸다. 그 RPC의 성공은 중단 완료가 아니다. 원본 turn/completed의 interrupted와 worker 종료를 확인하면 중단 확인으로 표시한다. 완료·실패도 원본 종료 상태와 프로세스 정리를 구분한다. 원본 종료 이벤트 없이 프로세스만 닫혔으면 **프로세스 종료 확인 · 결과 미확인**이다. 실패한 명령이 있어도 turn은 completed일 수 있으므로 명령 실패와 응답 반환을 분리한다.

Windows worker가 private Job Object를 만들고 native App Server를 연결한다. worker가 종료·충돌하거나 부모 stdin이 닫히면 그 작업에 속한 프로세스 트리가 종료된다. 강제 종료도 현재 ChildProcess 핸들을 가진 worker에만 적용한다. 저장된 과거 PID, 프로세스 이름 또는 관찰 세션을 kill하지 않는다.

서버 재시작 시 원래 요청을 재전송하거나 스레드를 재개하지 않는다. 다른 연결의 worker가 살아 있거나 PID 재사용을 배제하지 못하면 **종료 확인 필요**를 유지하고 새 시작을 막는다. 소유 연결과 worker의 소멸이 확인되면 결과 미확인 종료로 정리한다. PID 부재 확인은 제어 명령이 아니며, 살아 있는 다른 프로세스의 소유권을 추정하지 않는다. worker PID를 저장하기 전에는 모델 요청을 허용하지 않는다. 저장 실패 때도 프로세스 정리는 다시 성공하는 DB 쓰기에 의존하지 않는다.

## 저장·HTTP·응답 범위

응답 본문·도구 출력·원문 명령·provider stderr는 DB에 보관하지 않는다. 수동 카드의 제목·기준으로 고정 지시문을 만들어 한 번 전송하며 생성된 전체 프롬프트를 별도로 저장하지 않는다. 명령은 앞선 20개 item ID와 exitCode만 보관하며 나머지는 제외 표시한다. 요청만 있거나 exitCode가 없으면 결과 미확인이다. 성공 명령 수를 테스트 통과로 부르지 않는다.

수신한 공개 agentMessage의 표시용 앞부분 최대 8 KiB를 현재 서버 메모리에만 보관한다. 비공개 reasoning·delta·도구 출력은 읽지 않는다. 표시 바이트의 SHA-256을 저장하며 메모리 답변은 최근 최대 20개다. 재시작·보관 상한 뒤에는 답변 본문이 없다고 표시한다. 이미 브라우저에서 읽은 답변은 해당 페이지 메모리에 남을 수 있다. 답변은 HTML 실행 없이 평문으로 표시한다.

GET `/api/execution`은 설정·실행 목록, result 쿼리는 메모리 답변을 읽는다. POST는 prepare/start/cancel만 받으며 정확한 loopback Host·동일 Origin·X-Office-Intent: manual·JSON과 16 KiB 상한을 요구한다. 클라이언트가 임의 실행 파일·프롬프트·shell 인자·권한·thread ID를 정하지 못한다. 별도 테이블과 API를 사용하며 일반 관찰 snapshot/SSE와 활동 시계는 바꾸지 않는다.

외부 ngrok 중계기의 기존 GET/HEAD·허용 경로 정책은 유지한다. 외부 조회로 실행 API나 POST 제어를 열지 않는다. 브라우저/중계기 종료는 기존 관찰 Codex에 영향을 주지 않으며, 관제 서버 종료는 자신이 만든 worker를 정리한다.

## 확인한 결과와 재현

- Codex CLI **0.159.0**의 `app-server generate-json-schema --out output/codex-schema`로 설치된 필드와 readOnly 정책을 확인했다. 최신 [공식 App Server 문서](https://learn.chatgpt.com/docs/app-server)는 프로토콜 출발점이며 설치 버전의 필드 지원과 구분했다.
- 별도 linked worktree·메모리 DB에서 **실제 모델 턴 1개**를 완료했다. 기본 모델 gpt-6.1-sol, 원본 thread/turn ID, 응답 해시를 확인했으며 명령은 0개, 카드 상태는 pending이었다. 원래 사용자 세션에는 메시지를 보내지 않았다.
- 같은 native 어댑터의 별도 command/exec 검사에서 읽기 명령 exitCode 0, 저장소 파일 쓰기 시도 exitCode 1과 파일 미생성을 확인했다. 이는 이 설치의 검사 결과이며 모든 OS·미래 버전의 보장은 아니다.
- `yarn test` **279개**(신규 11개), `yarn test:remote` **5개**, `yarn build`의 타입 검사·Vite를 통과했다. 신규 검증은 준비/중복/글로벌 slot, main/잘못된 위치·카드 revision, 취소와 종료 경쟁, 원본 ID, 실패 명령, RPC/저장 실패·기한·재시작·PID 격리와 HTTP 경계를 포함한다.
- 격리 포트 4364·메모리 DB에서 실제 앱과 합성 어댑터를 사용한 `scripts/verify-execution.js`를 통과했다. 1440×1000·터치 390×844에서 준비 후 reload, 시작·중복 POST·응답 보기·중단 요청/확인·실패·reload 후 비재실행·카드 상태 불변과 가로 넘침/페이지 오류 없음을 확인했다. 이 브라우저 검증은 모델을 호출하지 않았다. 실제 휴대폰 검증은 아니다.

실제 턴 검사는 개발 worktree에서 `node node_modules/tsx/dist/cli.mjs scripts/verify-owned-run.ts --live`를 명시적으로 실행할 때만 모델을 한 번 호출한다. 자동 테스트에는 포함하지 않는다. [검증 요약](owned-execution-proof.json)을 함께 보관한다. 원본 결과는 로컬 `output/execution/live-proof.json`, 화면 검증은 `output/playwright/execution-*.png`다. 검증 서버·브라우저는 종료했다. 운영 4310/4311·운영 DB·운영 실행 설정은 변경하지 않았다.

최소 읽기: [공통 계약](../../shared/execution.ts) → [로컬 설정·경로 검사](../../server/execution-config.ts) → [관리·저장 상태](../../server/execution.ts) → [stdio 어댑터](../../server/codex-driver.ts)·[Windows 소유 트리](../../scripts/codex-job.ps1) → [HTTP](../../server/http.ts)·[작업 보드 화면](../../src/ExecutionPanel.tsx) → [단위/경계 테스트](../../tests/execution.test.ts)·[브라우저 검증](../../scripts/verify-execution.js).

작업 기준은 main 0c44b76이며 다른 우선순위의 별도 PR을 합치지 않았다. 다음 읽기는 쓰기·승인 응답·다른 제공자·플랫폼·자동화로 범위를 바꿀 때 해당 공식 프로토콜과 이 소유권/복구 계약이다. 개발 채팅의 한도 재개 예약은 모델별 적용 한도 식별이 불명확해 등록하지 않았고 실제 한도 중단 오류는 없었다.


10순위 확장에서는 [두 역할 회의](REVIEW_MEETINGS.md)가 발언 사이에도 같은 실행 슬롯을 예약한다. 이 예약 중 일반 단일 실행을 시작하지 않는다. 원격 중계기는 회의 원문/응답과 단일 실행 응답의 보호를 위해 `/api/meetings`·`/api/execution`을 GET까지 차단하며 로컬 화면에서만 확인한다.

## U041 명시 횟수·시간 정책과 소유 시작 원장 (#363)

`config/execution.local.json`의 선택 `budget`은 `dailyRuns`(0~500), `dailyMeetings`(0~200), `dailySeconds`(0~86400), `runSeconds`(1~120)의 정수 네 필드를 정확히 받는다. 잘못된 형식은 실행 설정을 켜지 않는다. 예제는 10회/3회의/1920초/120초이며 운영 파일을 자동 생성·변경하지 않는다. budget 생략은 기존 120초와 일별 예산 미설정을 명시한다. 준비는 모델 무호출·미차감이며 준비 뒤 정책/가용량이 바뀌면 실제 시작에서 다시 거부할 수 있다.

범위는 현재 DB의 전체 등록 프로젝트에서 새로 시작하는 소유 실행이다. UTC 날짜별 개별 실행 횟수·회의 횟수와 예약 시간을 내구 원장에 기록한다. 개별 실행은 runSeconds, 회의는 최대 두 발언의 2×runSeconds를 시작 전에 예약한다. 회의 내부 두 run은 같은 예약의 서로 다른 역할에 결합되며 개별 실행 횟수에 이중 차감하지 않는다. 회의 예약은 시작 날짜에 남고 자정을 넘긴 둘째 발언도 해당 예약을 사용한다. 정책이 더 짧아지면 남은 새 발언 시간도 넓히지 않는다.

`office_budget_reservations`/`office_budget_runs`는 업무 실행 시작 상태와 같은 `BEGIN IMMEDIATE` transaction에서 저장한다. 동일 run/meeting의 중복 시작은 다시 차감하지 않고 다른 요청·다중 서버·재시작은 저장된 예약을 공유한다. 저장 실패/slot 충돌은 함께 rollback한다. 최대1000개 예약을 보관하며 상한 이후 새 시작을 거부한다. 취소·실패·빠른 반환·재시작으로 예약을 환급하지 않는다. 과거 관찰 세션이나 기능 도입 전 실행의 누락 비용을 복원하지 않는다.

`runSeconds` 뒤에는 기존 소유 프로세스의 중단을 요청한다. RPC/정리 시간이 추가될 수 있어 절대 wall-clock·토큰·금액 강제상한은 아니다. 취소 ACK와 원래 종료/프로세스 종료는 구분한다. 실제 프로세스 정리가 확인된 실행만 시작→종료확인 간격을 합산하며, 재시작 시 프로세스 부재 발견 시각을 과거 실제 종료 시각으로 꾸미지 않는다. 종료 미확인에는 현재 실행 중도 포함된다. 일별 예약은 이 확인 간격이나 실제 CPU 사용량과 별도다.

기존 로컬 `/api/execution`·`/api/meetings` 응답에 bounded 보고를 추가하며 원격 차단은 유지한다. UI는 설정/UTC 범위·사용/상한·종료 확인/미확인·예산 미설정을 표시한다. 이 원장은 계정/청구/실제 공급자 한도를 조회하거나 금액을 계산하지 않는다. U024의 관찰 사용량/비용 추정은 별도 출처이며 이 예약의 실행 허가 근거로 사용하지 않는다. 실제 provider enforcement 없이 금액 상한을 보장하지 않는다.

소유 실행 기록의 비용 근거 열기는 서버 driver가 실제 반환한 `threadId`와 등록 `projectId`만 공통 U024 원장 패널에 전달한다. runId·제목·모델 이름·카드 담당 세션으로 연결을 추정하지 않는다. 조회는 사용자가 기간/범위를 선택해 명시 POST할 때만 실행하고 표본이 없으면 비용 미확인으로 남긴다. 현재 공급자 원장이 없는 실행의 청구를0으로 계산하지 않는다. 회의 발언도 해당 owned run 기록에서 같은 방식으로 확인한다. 원장 누계의 미배분·부모 포함 관계 미확인과 실제 청구 미확인은 유지하며 입력 요율 시나리오를 실행 예산 허가/금액 enforcement로 쓰지 않는다.

구형 DB에서 선택 예산 테이블만 아직 없고 다른 SQLite writer가 잠금을 유지하면, SQLITE_BUSY/LOCKED에 한해서 새 예산 schema 설치를 지연한다. 이 상태는 budget 보고 자체를 생략하고 소유 실행/회의 enabled=false·예산 원장 미확인으로 표시하며0회/available=true로 채우지 않는다. 관찰 서버와 읽기 snapshot은 계속 시작할 수 있다. 조회 재설치는5초 간격으로 제한하고 명시 prepare/start는 원장을 먼저 확보해야 하며 실패 시 worker/모델을 만들지 않는다. 잠금 해제 뒤 다시 확인하면 정상 설치하며 설정이 꺼져 있던 기능을 자동으로 켜지 않는다. schema의 준비 여부는 매번 확인해 transaction rollback을 준비 완료로 캐시하지 않는다. busy 이외의 손상/입출력 오류는 성공으로 숨기지 않는다.

과거 활성 소유 실행/회의의 복구 상태 쓰기가 같은 실제 writer 잠금에 막힌 경우도 busy에 한해5초 뒤로 미룬다. 저장된 활성 예약은 그대로 남아 새 실행을 막고, 다른 소유자의 실행/회의는 종료 미확인·제어 불가로 표시한다. 잠금 중 종료 성공이나 원장0을 만들지 않고, 관찰 snapshot 읽기는 유지한다. 저장된 과거 PID를 종료하거나 남은 발언을 재개하지 않는다. 예산 schema 지연과 이 복구 지연은 실제 임시 SQLite의 두 연결 BEGIN IMMEDIATE, 명시 prepare/start 무호출, HTTP snapshot/실행/회의 조회와 잠금 해제 후 재확인으로 검사한다.

## #449 U041 합성 예산 화면의 소유 캡처

`node --import tsx scripts/run-mobile-runtime-capture.mjs --root <등록-linked-worktree> --cli <기존-playwright-cli.js> --case owned-budget`는 기존 execution-seed/budget-seed/meeting-seed fixture의 명시 주입 driver를 재사용한다. 실제 Codex/model/provider worker를 만들지 않는다. fixture Node와 브라우저는 실제 소유 캡처 프로세스이며 전체 프로세스0이라는 의미가 아니다. fakeDriver의 thread/turn 반환·timer 종료와 manager의 started/closed3 메타데이터를 실제 OS worker3개 종료 인증으로 설명하지 않는다.

PC1440×1000/터치390×844 각각 reset 및 세 가지 seed를 구분한다. 준비 미차감, 개별120초 예약과 동일 start 중복 미차감, 소진409, 두 회의 역할의240초 단일 예약, 총1run/1meeting/360초·reload후 미환급을 확인한다. seed가 보드를3개 카드→회의1개 pending카드로 바꾸는 것은 의도 주입이며 board 전체 불변으로 표현하지 않는다. 원 관측sessions/events/seq와 회의 후 카드 미완료를 별도 확인한다.

화면별 executionPOST4(prepare/start/duplicate의200세 개+소진prepare409하나), meetingPOST2, 명시 usage-ledgerPOST1을 실제 계수한다. 내부 회의 prepareReview/startReview를 추가 HTTP로 세지 않는다. 비용 열기만으로 조회하지 않고 합성 driver 반환 thread/project로만 명시 조회하며 empty-source는 비용0이 아니다. usage-ledger seed는 쓰지 않는다. PNG2장은 회의 후 reload에서360초 예약이 유지된 시점이다. 선택 source/end·독립 종료·bounded 동일 JSON/PNG 무결성 근거이며 실제 계정/청구/CPU·토큰·wall-clock 강제상한, 실기기·디스크 지속성·권리 인증은 아니다.

#449 캡처 fixture의 실행 경로는 기존 plain state 폴더에서 prepare가 거절되는 현행 linked-worktree 계약을 보존하기 위해 budget case에서만 보완한다. 새 UUID의 runtime-state와 별도 budget-fixture/repository·실제 checkout을 분리하고, 빈 template/hooks·격리 Git 환경으로 고정 합성 파일1개만 commit한다. capture+UUID/고정경로/noalias·실등록을 Store/listener 전에 검증하며 선택 옵션 생략 시 기존10profile은 그대로다. YBH 저장소의 등록·사용자 Git 설정·생산 실행 root 보호는 바꾸지 않는다. 생성한 새 repo/worktree는 실패 자료와 함께 보존하며 자동 삭제하지 않는다. archive는29개 선택 source와 verifier/빌드를 묶는 한도64를 유지한다. 새helper/실행root/Git검증4원문을 추가하고 App/Mobile/contracts/boundary4원문은 archive선택에서 제외하되 builtbytes와 전체 source/end fingerprint에는 계속 포함한다. 전체 의존성 원문 archive라는 주장은 하지 않는다. 실패시 고정 substep과 bounded HTTP상태·횟수만 보존하고 raw DOM/URL/body는 보관하지 않는다.
