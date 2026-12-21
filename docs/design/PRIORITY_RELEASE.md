# 2~10순위 통합 기준과 운영 갱신

> 2026-11-09 읽기 경계: 아래 우선순위 요청·통합/머지/배포 절차·당시 시험 수는 작성 시점의 기록이다. 이 문서는 새로운 실행·배포 권한을 부여하지 않는다. 현재 입력/History 계약은 [제품 계약](../CURRENT_CONTRACT.md), [History DTO](../../shared/history.ts), [HistoryReader](../../server/history.ts)를 대조하고 각 후보의 통합·시험·운영 반영을 구분한다.

2026-10-29 · 사용자 요청 ‘2~10 전부 merge하고 운영에 반영’ · 이슈 #149.

6순위 #140은 이미 main에 있다. 나머지 원본 PR head를 아래 순서로 통합 브랜치에 merge commit으로 포함하고 충돌을 조정했다. squash/cherry-pick으로 원본 head를 대체하지 않는다. 10순위 #148의 base는 선행 8순위 브랜치에서 main으로 전환했다. 이 통합 PR을 main에 merge commit으로 머지한 뒤 모든 원본 PR이 MERGED인지 확인한다.

| 순위 | PR | 실제 첫 구현 범위 |
| --- | --- | --- |
| 2 | #128 | 카드의 명시적 GitHub PR·검사·리뷰·머지 관측 |
| 3 | #130 | 최근 보관 근거 조회·수동 인계 초안·복사/내보내기 |
| 4 | #133 | 선택적 권한 요청·세션 종료 Hooks 관측 |
| 5 | #136 | 지속 직원 프로필·명시적 세션 연결·수동 프로젝트 노트 |
| 6 | #140 | 방 배치 개발 도구 · 이미 머지 |
| 7 | #142 | 실제 제공자 기록의 사용량·한도 근거 |
| 8 | #144 | 사용자 시작형 Windows Codex 읽기 전용 단일 실행 |
| 9 | #146 | 수동 프로젝트 노트 검색·출처/버전 확인 제안 |
| 10 | #148 | 한 파일 버전·두 AI 역할·두 순차 발언 자동 검토 실험 |

각 기능의 상세 계약·보관·한계는 해당 design 문서를 따른다. 전체 자동 배정·벡터/모델 기억·무제한 회의·전면 3D 도입 완료를 뜻하지 않는다.

## 통합 조정

- server/index.ts와 HTTP 옵션에 GitHub 검증/조회, 과거 근거, directory, 소유 실행, 회의를 모두 연결했다. GitHub의 비동기 카드 URL 검증은 board 저장에만 적용하고 directory 저장에는 적용하지 않는다.
- collector snapshot에 directory·Hooks 상태를 함께 보관하고, SSE 변경 서명에 directory generation/revision과 Hooks 오류/대기 변경을 함께 포함한다.
- 공유 계약은 Hooks kind/source, 수동 프로필, 사용량/한도 메타데이터를 동시에 지원한다.
- 데스크톱과 모바일에 기록/인계·Hooks 상태·직원/기억·사용량·PR·실행·회의 진입을 함께 유지한다. 프로필 표시를 실제 관측 증거로 바꾸지 않는다.
- 합성 검증 서버의 모든 기존 시나리오를 조합하고, 개발/출처/레이아웃 문서의 기존 진입점을 보존했다.
- 원격 중계기는 일반 관찰과 수동 directory 조회를 유지하며 `/api/meetings`·`/api/execution`은 GET/HEAD까지 차단한다.

## 검증

통합 코드에서 `yarn test` **356개**, `yarn test:remote` **7개**, 타입 검사와 production build가 통과했다. 원본 각 순위 테스트를 삭제하거나 완화하지 않았다.

4367 포트·in-memory DB의 실제 React/HTTP/SSE와 합성 어댑터를 사용해 기존 `verify-github.js`, `verify-history.js`, `verify-hooks.js`, `verify-staff.js`, `verify-usage.js`, `verify-memory.js`, `verify-execution.js`, `verify-meetings.js`를 순차 통과했다. 각 스크립트의 데스크톱/터치 모바일·다중 창·저장 충돌·전송 확인·비재실행·카드 불변 검사를 유지했다. 이 통합 브라우저 검사는 모델 호출 0회이며, 실제 휴대폰/외부 Google 로그인 검증과 구분한다. 6순위 레이아웃 도구는 기존 통과 테스트와 이미 운영 반영된 코드를 유지했다.

재현: 별도 linked worktree에서 의존성을 설치하고 빌드한 뒤 `OFFICE_PORT=4367`로 `scripts/mobile-runtime-probe.ts`를 실행한다. `node scripts/prepare-priority-release-check.mjs`로 조합 스크립트를 만들고 Playwright CLI에서 그 서버를 연 뒤 `run-code --filename output/release/verify-integration.js`를 실행한다. 각 스크립트가 독립 검증하는 단계를 바꿀 때만 다시 검사한다. 끝나면 해당 검증 서버와 브라우저를 종료한다.

## 운영 반영 절차와 확인 범위

main의 미추적 사용자 파일은 건드리지 않는다. 운영 DB의 일관된 SQLite 백업과 기존 카드 개수/revision을 확인하고, 검증한 통합 commit을 포함한 origin/main으로 fast-forward한다. 운영 checkout에서 `office-server.ps1 restart`의 빌드 성공 후 재시작 절차를 사용한다. 4310 `/api/snapshot`, 실제 해시 자산, history/directory/GitHub/실행/회의 API와 관찰기 복구를 확인한다. 초기 snapshot의 starting과 실제 watching 복구는 구분한다.

설치된 원격 중계기는 저장소와 다른 사본이므로 기존 stop → install-remote-gateway.ps1 → start 절차로 갱신한다. ngrok 인증·주소·Google 단일 계정/조회 전용 정책을 재설정하지 않는다. 정책/토큰 내용은 출력하거나 Git에 저장하지 않는다. 새 중계기의 일반 snapshot 200과 실행/회의 403, 예약 작업과 ngrok 터널 상태를 확인한다. 외부 인증 세션 없이 로그인 성공을 주장하지 않는다.

실행 enabled/meetingsEnabled와 Hooks, 브라우저 알림, GitHub 주기 조회는 기존 opt-in 계약을 유지한다. 배포만으로 새 모델 실행·회의·메시지·Hooks 설치를 자동 시작하지 않는다. 실행은 유효한 별도 worktree 설정과 사용자 시작 전 확인이 필요하다. 사용자 요청은 배포 승인이지 무제한 실행·쓰기 권한 확대가 아니다.

운영 갱신 결과는 로컬 `output/release-20261029/deployment-proof.json` 및 이슈 #149의 완료 기록에 실제 확인 후 남긴다. 이 문서의 배포 절차 자체를 운영 성공 근거로 사용하지 않는다. 개발 채팅의 적용 모델별 한도 식별이 불명확해 한도 재개 heartbeat는 등록하지 않았으며 실제 한도 중단 오류는 관측하지 않았다.

## U009 고정 seed 회복 시험의 독립 범위 (2026-11-02)

이 절은 위 2026-10-29 통합·운영 기록과 별개의 제한된 시험 설명이다. 최신 main에서 `tests/p0-seeded-recovery.test.ts`만 독립 반입하며, 미병합 PR #167의 baseline runner·출처 inventory·기존 회복 fixture는 포함하지 않는다. #167 및 U008/U009/U011 전체 수용 gate를 해제하거나 운영 반영을 허용하지 않는다.

고정 seed16개와 저장 전 실패/저장 후 응답 유실 두 합성 모드의32개 조합, 계획 결정성과 비가환 턴 전이의 보조 시험2개를 사용한다. 시험 전용 공통 입력 adapter가 실제 JsonlTailer·Store·reduce·HistoryReader·인계·AttentionLedger를 연결한다. 실제 공급자 파싱/Hook 등록 검증은 아니다. 세션 내부의 인과 골격은 보존하고 교차 세션 배치·중복·metadata 배치만 seed로 바꾼다. 모든 사건이 교환 가능하다고 가정하지 않는다.

독립 기대 원장은 실제 poll 전에 계획된 바이트 길이·첫 key·실패 위치로 저장 결과와 최초 수신 시각/복원 표식을 예측하며 Store에서 정답을 읽지 않는다. UTF-8 내부와 마지막 개행을 나누고 불완전 기록 중2회·완료 후1회 SQLite/tailer를 재개한다. 순번·출처·늦은 다른 턴 결과의 권위 불변, History 순서·인계의 민감값 제외, 수동 보드·과거 주의 원장/확인 보존을 비교한다. 실제 저장된 합성 private detail이 인계에 나오지 않는지도 확인한다.

전용 직렬 실행: `node --import tsx --test --test-concurrency=1 tests/p0-seeded-recovery.test.ts`. 단일 재현: `node --import tsx --test --test-concurrency=1 --test-name-pattern="recovery 42 before-commit$" tests/p0-seeded-recovery.test.ts`. 기존 `yarn test`의 파일 glob에도 포함되지만 이 무거운 시험과 빌드/다른 회복 시험을 동시에 실행하지 않는다. 각 실행의 OS 임시 폴더에 seed·계획·작업열·성공/실패 기록·DB·JSONL을 보존하며 자동 삭제·프로세스 종료는 하지 않는다.

실제 저장장애/disk-full·전원/망 장애·공급자 cancellation RPC·전체 이력/모든 실패 조합·10/30명·8/24시간·실기기·IME/NVDA·승인 golden은 이 시험의 성공으로 완료되지 않는다. 고정32개 합성 조합이며 무제한 속성 검사나 현재 업무 완료 인증이 아니다. 동일 에이전트의 별도 검토와 외부 독립 승인·정식 GitHub 승인 리뷰, 로컬 통과와 CI 실행도 구분한다.

## U009 임시 SQLite 실제 writer 경합 검증

`tests/collector-sqlite-contention.test.ts`는 합성 오류 throw 대신 두 번째 native DatabaseSync 연결이 시험 DB에서 `BEGIN IMMEDIATE`를 유지하도록 한다. Codex/Claude 형식의 합성 파일과 실제 Collector/Store를 사용하며 운영 DB·서버·사용자 기록을 읽거나 잠그지 않는다. Work catalog는 빈 시험 공급으로 교체하고 codex/claude/inbox 경로도 시험 전용 임시 폴더로 지정한다.

공급자2 × 잠금 해제 뒤 같은 수집기 재시도/controlled DB·수집기 재개2의4개 조합이다. 제품 기본 busy timeout을 바꾸지 않고 읽어 확인하며, 각각 실제 SQLITE_BUSY를 RECORD_FAILURE_LIMIT+1회(현재6회) 관측한다. append wrapper는 실제 저장 호출을 그대로 전달하고 오류 코드만 관찰하며 예외를 주입하지 않는다. 잠금 중 사건4건·원래 세션/도구·수동 보드·History·마지막 성공 시각이 보존되고 parse 오류나 결과/반환 승격이 없으며 같은 byte offset에서 기다리는지 확인한다. 같은 위치의 재시도 로그는 한 번만 발생해야 한다. WAL의 기존 내구 자료 조회가 잠금 중에도 유지되는 것도 확인한다.

시험 소유 연결의 ROLLBACK으로 잠금을 해제한 뒤 미저장 결과와 반환이 각1회 저장되어6건이 되고 첫 수신 출처와 control 세션이 유지되어야 한다. 같은 수집기의 새 기록과 재시작 시 복원 기록의 구분, History/인계의 명시적 실패·반환 의미, 과거 주의 replay 억제·canary 제외도 비교한다. 도구 실패는 합성 공급자 결과의 명시적 신호이며 DB 잠금을 업무 실패로 승격하지 않는다.

재현: `node --import tsx --test --test-concurrency=1 tests/collector-sqlite-contention.test.ts`. 실제 timeout 대기 때문에 이 파일·다른 회복 시험·빌드는 순차 실행한다. 성공/실패 DB·입력·작업열을 보존하고 자동 삭제하지 않으며 시험 소유 연결/수집기만 종료한다. 제품 코드·schema/API·설정·보안 권한은 변경하지 않는다. 실제 SQLite writer 경합이며 실제 disk-full/저장장치/전원/운영 망 장애·물리 삭제·다중 프로세스/머신 부하·8/24시간·실기기 및 전체 U009 수용을 증명하지 않는다. 검토는 동일 에이전트의 별도 검토이며 외부 독립 승인이 아니다.


## U009 시험 소유 자식 프로세스 종료·복구의 main 독립 검증

`tests/owned-process-recovery.test.ts`와 전용 `tests/fixtures/owned-sqlite-worker.ts`는 #167의 선택된 두 시험을 main에 독립 반입한다. runner·전체 inventory·나머지 통합 변경은 포함하지 않으며, 후속 #167 동기화 때 중복 시험을 조정해야 한다. 전체 U008/U009/U011 gate는 유지한다.

직접 생성한 Node 자식의 PID·부모 PID·nonce·임시 root·실행 파일·작업 경로를 IPC로 두 번 확인한 뒤 해당 ChildProcess만 SIGKILL한다. committed 상태와 실제 열린 SQLite transaction 상태를 각각 검사한다. 복구 전에 DB/WAL/SHM을 덮어쓰지 않는 crash-copy에 보존하고 바이트 동일성과 SHA-256을 기록한다. 재개 후 integrity_check, 미커밋 rollback, 이미 보관된 Hook 중복 억제, 부분 UTF-8 결과 완성, History/인계 canary 제외와 과거 알림 억제를 확인한다. 실패 자료도 삭제하지 않는다. 확인되지 않은 자식은 강제 종료하지 않고 IPC 단절 시 자가 종료하도록 한다.

실행: `node --import tsx --test --test-concurrency=1 tests/owned-process-recovery.test.ts`. 다른 무거운 시험·빌드와 순차 실행한다. 시험이 생성한 임시 파일과 자식만 사용하며 운영 DB·기존 프로세스·실제 공급자를 사용하지 않는다. Windows에서의 선택된 자식 강제 종료 시험이며 OS/전원/디스크/망 장애·다중 프로세스 부하·전체 이력/순서·8/24시간·실기기·승인 golden 수용을 증명하지 않는다. 같은 에이전트의 별도 코드 검토이며 외부 독립 승인이나 CI 통과를 뜻하지 않는다.


## U009 선택 소스 축소·같은 크기 재작성 회복

`tests/collector-source-rewrite.test.ts`는 Codex/Claude 형식 합성 로그 각각의 축소 후 중복 catch-up 및 같은 inode·birthtime·256바이트 head·전체 크기를 유지한 재작성을 검사한다. 기존 tailer 단위/일부 Codex 축소 시험을 대체하지 않고 Collector→Store→History/인계와 주의 원장의 연결을 검증한다. 실제 공급자 로그 교체 정책을 보증하지 않는다.

시험 소유 임시 로그만 재작성하고 원래 바이트는 original.jsonl로 별도 보존한다. 축소 뒤 남은 명시적 턴 시작은 active로 유지되지만 제거된 도구는 남지 않아야 한다. 재작성 시 새 도구만 투영하되 옛 도구 관측 근거는 보관한다. 기존 key의 seq·최초 관측/과거 표식, 다른 프로젝트 세션·수동 보드·고정 인계 사본은 보존한다. SQLite seq의 연속성을 행수로 오인하지 않는다. 부분 UTF-8 도구 결과 중 재시작 후 완성·한 번 보관·failed 의미와 active 유지·History/인계 canary 제외·과거 알림 억제를 확인한다. 반복 poll/최종 재시작은 추가 근거를 만들지 않아야 한다.

실행: `node --import tsx --test --test-concurrency=1 tests/collector-source-rewrite.test.ts`. 임시 성공/실패 DB·로그·원본·단계 기록은 삭제하지 않는다. product/schema/API·운영 파일·실제 공급자·외부 모델 호출은 변경/사용하지 않는다. 파일이 교체된 모든 경우·실제 rotation/rename·OS/저장장치/망 장애·동시 공격·전체 이력/순서·10/30명·8/24시간·실기기·IME/NVDA·승인 golden 및 전체 U009/U011 수용은 별개로 미평가다. 검토는 동일 에이전트의 별도 검토이며 CI/외부 독립 승인이 아니다.


## U009/U010 격리 HTTP/SSE 재접속과 저장 근거 연결

`tests/collector-http-reconnect.test.ts`는 실제 Collector·임시 SQLite·HistoryReader·로컬 request handler·읽기 전용 gateway를 연결해 Codex/Claude 형식 합성 로그 × identity/gzip/Brotli 6조합을 검사한다. 기존 HTTP/gateway 단위 시험을 보완하며 운영 서버나 사용자 로그·설정·외부 인증·실제 공급자를 사용하지 않는다. 각 서버는 시험 프로세스가 생성한 127.0.0.1 임의 포트이며 모든 스트림·서버·Collector·DB 정리 결과를 cleanup.json에 기록하고 임시 입력/DB/결과는 보존한다.

클라이언트 분리 중 실패·반환 근거를 수집하고, gateway upstream에 명시적으로 503을 주입해 연결 종료와 원문 오류 비노출을 확인한다. 이 상태에서도 수집한 새 명시적 턴 시작을 저장한 뒤 Collector/Store만 controlled reopen한다. 로컬 SSE의 after 커서 근거 재전송과 원격의 전체 snapshot 재접속은 서로 다른 계약이다. 최신 투영·최초 수신/복원 표식·과거 실패 근거·수동 카드·다른 프로젝트 세션, JSON/SSE·프로젝트 격리 History/인계 canary 제외 및 초기 주의 원장 알림 억제를 확인한다. 반환은 전체 업무 완료를 뜻하지 않으며 새 활동은 명시적 사건에만 따른다.

실행: `node --import tsx --test --test-concurrency=1 tests/collector-http-reconnect.test.ts`. 503은 합성 오류 주입이며 실제 네트워크/OS/저장장치 장애나 실제 공급자 재연결이 아니다. 인증·TLS/ngrok·느린/악성 클라이언트·전체 이력/순서·물리 삭제·부하·10/30명·8/24시간·실기기/IME/NVDA·승인 golden·전체 U009/U010/U011 수용은 별개로 미평가다. 제품 코드·API·schema·보안 설정은 변경하지 않는다. 검토는 동일 에이전트가 별도로 수행하며 외부 독립 승인·CI 통과로 표현하지 않는다.


## U009 임시 SQLite 페이지 한도와 원래 저장 오류 보존

`tests/collector-sqlite-capacity.test.ts`는 Codex/Claude 합성 로그 × 같은 연결/controlled reopen 4조합에서 시험 소유 DB의 max_page_count만 제한해 native SQLITE_FULL(13)을 발생시킨다. 실제 디스크를 채우지 않으며 호스트/운영 저장소·권한·보안 설정은 변경하지 않는다. 제한/해제 후 논리 DB 상한은 2MiB 미만, DB/WAL/SHM 관측 합계는 8MiB 미만으로 검사하며 입력 건수·filler 반복도 고정 상한이다. fixture 전용 table과 trigger는 제품 schema 변경이 아니다.

첫 시험은 원래 오류가 errcode1의 활성 transaction 없음 오류로 가려지는 결함을 재현했다. SQLite가 FULL에서 transaction을 자동 취소한 뒤 Store.append가 다시 ROLLBACK한 것이 원인이다. 제품 수정은 `db.isTransaction`일 때만 rollback하는 한 곳이다. README의 기존 Node24 이상 요구 및 해당 native API 범위에 맞으며 런타임/의존성을 추가하지 않는다. 별도 native 제약 trigger 시험은 event insert 후 projection save 거절 시 활성 transaction이 실제 rollback되고 다음 append가 가능한지 확인한다.

한도 오류는 불량 행으로 건너뛰지 않고 RECORD_FAILURE_LIMIT를 넘는 6회 재시도해야 한다. 원래 근거·마지막 성공·투영·다른 프로젝트 세션·수동 보드·parse 오류 분류를 보존한다. 한도 해제 후 전체74건/도구 결과24건/대상 History49건, 원래 수신/복원 표식·실패/성공 의미·canary 제외·초기 주의 알림 억제를 검사한다. 마지막 도구 성공은 턴 반환/업무 완료가 아니다. 초기 실패 DB와 성공 DB·원본 로그·단계 기록은 모두 보존한다.

실행: `node --import tsx --test --test-concurrency=1 tests/collector-sqlite-capacity.test.ts`. native SQLite의 인위적인 페이지 한도이며 실제 disk-full/저장장치/전원/망 장애·전체 이력/오류/취소/삭제 조합·10/30명·8/24시간·실기기·IME/NVDA·승인 golden 및 전체 U009 수용은 증명하지 않는다. 별도 검토는 동일 에이전트 수행이며 외부 승인·CI 통과가 아니다.


## U002/U009 Hook 큐의 native 저장 잠금 회복

`tests/collector-hook-storage.test.ts`는 지원되는 Claude PermissionRequest/SessionEnd 및 Codex SessionEnd 세 조합을 실제 Collector·임시 SQLite·HookInbox→History/선택 인계로 연결한다. 실제 공급자나 Hook 설치·등록·사용자 설정을 사용하지 않는다. 두 번째 시험 소유 DatabaseSync 연결이 writer 잠금을 보유하며 제품 기본 busy timeout1000ms를 그대로 사용해6회 native SQLITE_BUSY(5)를 관측한다. throw로 대체한 저장 오류가 아니다.

실패 중 큐 파일 바이트·pending1/accepted0/rejected0·기존 근거/실행 투영·수동 보드·parse0을 보존해야 한다. 로컬 JSONL은 watching이고 Hook 건강도는 error인 독립 계약을 확인한다. 잠금 해제 후 정상 ack만 큐를 소비하며 원래 큐 바이트는 queued-original.json으로 별도 보존한다. 같은 패킷 재전달·DB/Collector 재시작·재전달 뒤 저장 key/최초 수신은1건이어야 한다. accepted는 처리 횟수이며 고유 근거 수가 아니다. Hook은 승인·실행·업무 완료나 phase 변경 근거가 아니다.

기존 프로젝트/세션 History3건 중 Hook1건을 명시 선택해 인계하며 새 서버 source 필터를 추가하지 않는다. 과거 packet의 historical 표식·다른 프로젝트 격리·민감 canary 제외·초기/복원 주의 알림 억제를 확인한다. packet 복사본·실패/성공 DB·단계 기록은 보존하고 시험 소유 locker/Collector/Store만 종료한다.

실행: `node --import tsx --test --test-concurrency=1 tests/collector-hook-storage.test.ts`. 세 번의 기본 timeout 반복 때문에 다른 무거운 검증과 순차 실행한다. 실제 SQLite writer 잠금과 합성 Hook이며 실제 공급자/Hook 등록·OS 알림/승인·queue batch/TTL/공격 전체 조합·망/디스크/전원 장애·10/30명·8/24시간·실기기/IME/NVDA 및 전체 U002/U009/U010 수용을 증명하지 않는다. 제품 코드·API·schema·보안/운영 설정 변경은 없다. 별도 검토는 같은 에이전트가 수행하며 외부 승인·CI 통과가 아니다.


## U009 수동 보드 revision의 원자적 저장

`tests/board-write-interleaving.test.ts`는 같은 임시 DB의 두 Store 연결과 소유 loopback HTTP를 사용해 revision 검사 후 peer 저장을 결정적으로 개입시킨다. 기존 행·최초 생성·검사 뒤 행 삭제 세 경우에서 늦은 저장이 먼저 반영된 내용을 덮거나 삭제 행을 되살리고200을 반환하는 결함을 재현했다. 실제 DB 연결/HTTP를 쓰지만 동시 OS 스레드/프로세스 부하 시험은 아니며 save 호출 직전의 협조적 스케줄링이다.

수정은 Store.saveBoard의 선택적 expectedRevision을 이용한 단일 조건부 INSERT/UPDATE와 Board 경계의 기존409 변환이다. 저장된 JSON revision이 검사 시점과 같을 때만 기록하며, 누락 행은 expected0인 최초 생성만 허용한다. 안전한 정수/1회 증분도 확인한다. 거절 후 캐시를 무효화하고 peer 내용을 GET에 표시한다. 수동 API의 기존 요청/상태/권한·외부 endpoint·DB schema는 바꾸지 않으며 내부 초기화용 무조건 저장 경로는 유지한다. 유일한 제품 수동 편집 경로는 기대 revision을 전달한다.

충돌 요청은 알림 callback을 호출하지 않는다. 같은 stale 요청의 재전송은409이고 새 조회를 바탕으로 사용자가 명시적으로 다시 저장할 때만 합치지 않은 자기 변경을 저장한다. 자동 재시도/병합·실행·세션/관측 변경은 없다. native BUSY/제약 오류를 revision 충돌로 바꾸지 않고 기존 오류/캐시/다음 저장 회복을 검증한다. 행 삭제 fixture는 시험 DB의 native SQL만 사용하며 Store를 우회한 같은 연결 캐시를 진실로 간주하지 않는다. 초기 유실 재현 DB·trace·성공 DB는 보존하고 소유 서버/연결만 종료한다.

실행: `node --import tsx --test --test-concurrency=1 tests/board-write-interleaving.test.ts`. raw SQL/초기화 경로로 강제 덮어쓰는 writer·revision ABA/reset·모든 오류·자동 복구/과거 유실 복원·실제 장애·다중 프로세스 부하·10/30명·8/24시간·실기기/IME/NVDA·전체 U009/U026 수용은 별개다. 이 변경은 수동 보드의 기록 정합성이며 실제 작업/검증 완료를 인증하지 않는다. 별도 검토는 동일 에이전트 수행이며 외부 승인·CI 통과가 아니다.

같은 후보의 추가 검토에서 저장된 revision과 요청 revision이 모두 누락되면 내부 초기화 저장 경로로 빠져200을 반환할 수 있음도 재현했다. 수동 HTTP 편집은 이제 안전한 비음수 정수 revision을 먼저 요구한다. 누락/null/음수/안전 범위 초과·다음 증분이 안전하지 않은 최대값의5개 경계는409로 거절하고 원본을 보존한다. 손상된 과거 자료를 자동 초기화/복구하지 않는다. 앞선 b1a553c 후보의868건 결과와 보완 후 최종 SHA의869건 결과는 구분한다.


이전 인스턴스가 취소 중이던 실행과 같은 수동 카드의 삭제는 `tests/execution.test.ts`에서 함께 검증한다. 두 합성 실패 모두 원래 CAS revision을 사용한다. 저장 전 실패는 재개 후 명시적으로 삭제할 수 있고, 커밋 후 응답 유실은 재개 후에도 삭제가 남으며 이전 revision의 재전송은 409로 거부된다. 두 경우 모두 취소 의도는 유지되고 복구된 실행은 `unconfirmed` 및 제어 불가 상태이며 런타임 생성·취소 재전송·실행 결과는 0건이다. 실제 취소 RPC와 실제 저장장치·네트워크 장애는 별도 수용 범위다. [#167 합성 fixture](https://github.com/Polalise/YBH_Company/blob/e8f475e992f2a559709efde9f766fd6777a99e2b/tests/p0-mutation-recovery.test.ts)

## U009 디렉터리 transaction 오류·수동 노트 검색 정합성

`tests/directory-storage-recovery.test.ts`는 임시 SQLite의 제한된 페이지 한도로 노트 생성/수정의 native SQLITE_FULL을 재현한다. transaction이 자동 취소된 뒤 중복 ROLLBACK이 원래 오류13을 오류1로 가리던 경로를 활성 transaction 검사로 수정한다. 누락·null·음수·문자열·소수·안전 범위 초과·다음 증분이 불안전한 최대 revision도 원본을 덮지 않도록 기존409로 거절한다. generation과 revision을 자동 초기화/복구하지 않는다. 제품 수정은 server/directory.ts의 검사/정리 경로이며 외부 endpoint·schema·권한·의존성을 추가하지 않는다.

두 native Store 연결로 실패 때 원래 Directory JSON 바이트·generation/revision·다른 프로젝트 노트·보드·관측 세션/seq·기존 검색/선택 근거·알림 callback0을 확인한다. 한도 해제·controlled reopen 후 저장은1회 반영되고 오래된 선택은 거절된다. 논리 삭제와 재시작 뒤 같은 한글 검색어가 사라짐을 기존 searchMemory 계약에서 확인한다. 문서 검색의 공개/API/UI 결정이나 물리 파일 삭제·캐시 정책 전체 수용은 별도다. 내부 반환값의 undefined 선택 필드는 JSON 형태로 정규화해 재조회 결과와 비교한다.

별도 native 제약 실패와 COMMIT 직전 합성 예외는 활성 transaction rollback·원래 오류·캐시/노트·다음 저장 회복을 확인한다. COMMIT 예외는 실제 I/O 장애가 아니다. 논리 DB 제한/해제는2MiB 미만, 관측 DB/WAL/SHM은8MiB 미만이며 filler 반복과 입력 크기도 제한한다. 실제 디스크를 채우지 않는다. 초기 실패/성공 DB·원본 상태·단계 기록을 보존하고 시험 소유 연결만 닫는다.

실행: `node --import tsx --test --test-concurrency=1 tests/directory-storage-recovery.test.ts`. native 한도 생성/수정2개·활성 rollback2개·손상 revision7경계 묶음1개로 총5개 시험이다. 실제 디스크/전원/망 장애·모든 동시성/오류/삭제 조합·실제 노트 검색 품질·사용자 자료 복구·8/24시간·실기기/IME/NVDA·전체 U009/U019 수용은 미완료다. 검토는 동일 에이전트의 별도 검토이며 외부 독립 승인·CI 통과로 표현하지 않는다.


## U009 수동 노트 저장 완료 뒤 HTTP 응답 유실

`tests/directory-response-recovery.test.ts`는 실제 `createDirectoryEditor`·임시 SQLite·HTTP handler를 사용한다. 노트 생성/수정 × 응답 reset/부분 본문4개 조합에서 commit 이후 시험 소유 응답만 끊는다. 200 헤더만 받은 부분 응답은 성공으로 취급하지 않고 HTTP complete=false와 불완전 JSON을 확인한다. 외부 망 장애나 실제 OS 종료 시험이 아닌 합성 transport 주입이다.

독립 Store 연결과 raw 저장 바이트·generation/revision·callback을 비교해 유실된 응답에도 저장1회가 남음을 확인한다. 같은 예전 revision을 명시적으로 재전송하면 controlled reopen 전후 모두 기존409이며 추가 저장/알림이 없다. 이후 명시적 GET으로 저장된 ID를 확인하고 그 ID에 새 revision으로 수정할 때만 다음1회 저장한다. 새 revision의 ID 없는 생성 요청까지 서버가 의미적으로 중복 제거한다는 주장이 아니다.

기존 한글 노트 검색/선택의 무효화와 다른 프로젝트 노트·보드·관측 세션/seq·HTTP 요청 수·소유 서버/DB 정리를 검사한다. 원본 상태·응답 조각·실패/성공 DB·cleanup 기록을 임시 고유 폴더에 보존한다. 새 API·DB schema·제품 로직·UI·권한·의존성은 변경하지 않는다.

실행: `node --import tsx --test --test-concurrency=1 tests/directory-response-recovery.test.ts`. 실제 외부 망/인증·전원/디스크 장애·모든 응답 유실 구간·전체 동시성·8/24시간·실기기/IME/NVDA 및 전체 U009 수용은 미완료다. 별도 코드 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다. 이전 #228의 PC/모바일 합성 브라우저 표본은 생성/수정·409·native SQLite 페이지 한도500·초안/검색 보존·명시 재시도를 검증했으며 실제 기기 수용이 아니다.


## U009 수동 노트 writer 잠금과 동료 commit/rollback 회복

`tests/directory-contention-recovery.test.ts`는 노트 수정/논리 삭제 × 별도 SQLite 연결의 commit/rollback4개 조합을 실제 editor·HTTP handler로 검사한다. 합성 peer는 같은 임시 DB에서 BEGIN IMMEDIATE와 유효한 다음 revision의 Directory 저장을 진행하고 잠금을 유지한다. 제품 기본 busy_timeout1000ms를 바꾸지 않는다. 실제 peer UI/API 동시 부하·다중 프로세스 성능 시험은 아니다.

잠금 중 두 번의 명시적 POST는 native SQLITE_BUSY5와 HTTP500이며 primary transaction은 없고 원본 JSON·기존 노트 검색/선택·callback0·보드·관측 세션/seq를 보존한다. GET은 uncommitted peer 변경을 보여주지 않는다. HTTP 오류 본문은 DB 경로/원래 잠금 오류를 노출하지 않는다. peer commit 뒤에는 최신 목록과 동료 변경을 보존하고 예전 revision의 POST는409로 거절한다. peer rollback 뒤에는 원래 revision·원문과 선택 근거가 유지된다. 현재 버전 GET 후 명시적 요청만1회 반영하며 수정/삭제가 검색·선택에 반영되고 별도 Store reopen에서도 확인된다.

실행: `node --import tsx --test --test-concurrency=1 tests/directory-contention-recovery.test.ts`. 임시 고유 DB·초기 상태·peer uncommitted 사본·단계/오류·cleanup을 보존하고 소유 서버/연결만 정리한다. 제품·API·schema·권한·외부 연결·자동 재전송은 추가하지 않는다. 별도 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다. backend 회복 시험이며 새 UI/브라우저 수용은 아니다. 실제 OS/전원/디스크/망 장애·모든 동시성/CRUD/캐시/보관·8/24시간·실기기/IME/NVDA·전체 U009/U023 수용은 미완료다.


## U009/U026 수동 선행 완료·되돌림 저장 뒤 응답 유실

`tests/board-response-recovery.test.ts`는 실제 Board editor·임시 SQLite·HTTP handler로 수동 선행 카드 완료/되돌림 × 응답 reset/부분 본문4개 조합을 검사한다. 저장 commit 뒤 시험 소유 응답만 끊으며 200 헤더를 받더라도 complete=false·불완전 JSON을 성공으로 처리하지 않는다. 외부 망·전원 장애나 UI 수용 시험이 아니다.

보드7→8·카드1→2·callback1의 독립 기대값과 별도 Store/raw JSON을 확인한다. 같은 옛 revision의 명시적 재전송은 controlled Store reopen 전후409이며 중복 저장하지 않는다. 명시적 snapshot GET으로 현재 수동 상태를 확인한 뒤 반대 수동 상태를 지정할 때만 보드9·카드3·callback2로 바뀐다. 원래 선행 조회/상세가 받은 보드 revision에 맞춰 완료/미완료로 바뀌지만 후속 카드는 계속 예정이며 실제 실행 허가나 작업/검증 완료를 인증하지 않는다.

다른 프로젝트 카드·후속 카드·Directory·관측 원장/seq·세션 phase/activeTools/outcome을 보존한다. 자동 시작·이벤트·알림 재발송을 추가하지 않는다. 시험은 이벤트 원장 불변과 board callback 수를 확인하며 실제 OS 알림 수용을 주장하지 않는다. 초기 사본·응답 조각·성공/실패 DB·cleanup을 고유 임시 폴더에 보존하고 소유 서버/연결만 정리한다. 제품·DTO·API·DB schema·권한·의존성은 변경하지 않는다.

실행: `node --import tsx --test --test-concurrency=1 tests/board-response-recovery.test.ts`. 실제 망/인증·디스크/전원 장애·모든 유실 구간/병렬 부하·보드 generation reset/ABA·실제 기기/IME/NVDA/OS 알림·8/24시간·전체 U009/U026 수용은 미완료다. 별도 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다.


## U009/U013/U026 수동 검토 저장과 산출물 표기 경쟁

`tests/review-version-race.test.ts`는 실제 두 SQLite Store·Board editor·HTTP 경로에서 검토 전달의 의미 검사가 끝난 뒤 SQL 조건부 저장 직전에 동료가 산출물 버전/ID를 변경하거나 표기를 제거하는3개 조합을 검사한다. 동료는 실제 editor로 commit하며 보드7→8·카드1→2가 된다. 결정적 교차 실행이며 실제 병렬 부하·외부 검토·파일/Git 진위 검증은 아니다.

패한 전달 POST는409·callback0이고 동료 변경과 원래 준비 이력1개를 보존한다. 별도 Store/raw JSON·controlled reopen·snapshot 재조회에서 같은 상태를 확인한다. 수동 문자열 대조는 변경에서 다름, 제거에서 산출물 미확인이다. 현재 revision으로 재전송해도 오래된 연결의 전달 및 동일 준비 상태/메모 재저장은400으로 거절되어 no-op이 버전 검사를 우회하지 않는다.

명시적 종료만 원래 artifact ID/version을 보존하며 이력을 준비→종료로 추가한다. 오래된 link 사본은 현 snapshot 대응 미확인이다. 표기가 남아 있으면 명시적 새 연결만 현재 ID/version의 준비로 생성되고, 제거된 경우 새 연결도400으로 거절된다. 다른 프로젝트 카드·Directory·관측 원장/seq·세션을 보존하며 실제 실행·검토 성공으로 승격하지 않는다. 원본·성공/실패 DB·상태·cleanup을 고유 임시 폴더에 보존하고 소유 연결/서버만 정리한다. 제품·UI·DTO·API·schema·권한·의존성은 변경하지 않는다.

실행: `node --import tsx --test --test-concurrency=1 tests/review-version-race.test.ts`. 실제 파일/checkout/commit·외부 검토·모든 협업 상태/경쟁·generation reset/ABA·실제 장애·병렬 부하·10/30명·8/24시간·실기기/IME/NVDA·전체 U009/U013/U026 수용은 미완료다. 별도 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다. 브라우저 검증은 별도다.


## U009/U026 개별 수동 카드·검토 revision 무결성

전역 보드 revision 검사는 개별 task/collaboration revision의 안전성을 보장하지 않았다. 격리 HTTP 재현에서 누락된 개별 값은 `(previous.revision || 0)+1`로1에 재초기화됐고 마지막 안전 정수의 다음 증분도200으로 저장됐다. `server/board.ts`는 이제 편집 대상 기존 기록에 양의 안전 정수 revision을 요구하고 다음 증분이 불안전하면 원본을 보존하며 기존409로 거절한다. 새 기록은1부터 시작하며 클라이언트가 data 안에 넣은 revision은 계속 사용하지 않는다.

검토 연결의 유효한 동일 상태/메모 no-op은 최대 안전 정수에서도 버전·이력·보드·callback을 바꾸지 않는다. 손상된 기존 값의 no-op은 성공으로 가장하지 않는다. 명시적 삭제와 새 등록은 유지한다. 자동 복구·마이그레이션이나 다른 구형 기록 전체 검사는 추가하지 않는다. 기존 산출물·참가자·상태 전이·전역 CAS·이력 상한 규칙도 유지한다.

`tests/board-record-revisions.test.ts`의4개 시험은 task/link별 누락·null·0·음수·문자열·소수·최대값 증분·안전 범위 초과8경계를 실제 editor·HTTP·두 Store에서 검사한다. 거절 때 raw 보드 JSON·구형 추가 필드·전역/개별 revision·이력·callback0·다른 프로젝트·Directory·관측 원장/seq·세션을 보존한다. 명시 삭제/새 UUID·revision1 등록, 마지막 안전 증분과 최대값 no-op, 새 Store 재열기도 확인한다. 초기 실패 DB·원본·각 경계 사본·성공/실패·cleanup은 보존한다.

실행: `node --import tsx --test --test-concurrency=1 tests/board-record-revisions.test.ts`. 편집 대상 revision만 다루는 좁은 수정이며 중복 ID·손상 배열/이력·generation reset/ABA·전체 구형 자료 복구·모든 CRUD/동시성·실제 장애·10/30명·8/24시간·실기기/IME/NVDA·전체 U009/U026 수용은 미완료다. 제품 변경은 board.ts 한 파일이며 API/schema/DTO/권한·외부 호출은 추가하지 않는다. 별도 검토는 동일 에이전트 수행으로 외부 독립 승인·CI 통과가 아니다. 브라우저 검증은 별도다.


## U009/U023 수동 인계 이력 누락 수 무결성

기존 보관 계산은 저장된 historyOmitted에 무조건 dropped를 더했다. 문자열은 자르지 않는 저장의 +0에서도 연결됐고, null은 누락 필드처럼 처리되어 이력을 자르며 새 숫자로 정규화됐다. `server/board.ts`는 자르지 않는 제공 메타데이터를 그대로 보존하고, 실제로 잘라야 할 때만 비음수 안전 정수와 합산 범위를 확인한다. 미확인·손상·증분 초과면 raw 보드/이력을 보존하며409로 거절한다.

필드가 없을 때의 기존 revision-history.length 추론은 두 값으로 안전하게 산출 가능한 경우만 유지한다. 자르지 않아도 되는 미확인 값은 복구/초기화하지 않는다. 정상 기존61회/60건에서11개 누락과 최근50건, 명시적 카운터의 정확한 합산 및 MAX_SAFE까지를 유지한다. 실제 trim을 계산할 수 없는 링크는 명시적 삭제 후 새 준비 연결을 만들 수 있다. 자동 복구·새 DTO/API/DB schema/권한은 추가하지 않는다.

`tests/board-history-omission.test.ts`의3개 HTTP/native Store 시험은 무자름 미확인7개, trim 필요 미확인/overflow8개, 정상 카운터/기존 추론5개를 검사한다. unrelated 카드 수정이 미확인 이력을 변환하지 않으며 거절 때 다른 카드·이력 전체·전역/개별 revision·callback0·Directory·관측 원장/seq·세션을 보존한다. 새 Store 재열기·명시 삭제/새 등록, 소유 서버/연결 정리와 초기 실패 DB/원본 보존도 확인한다. 초기 main은2실패/1통과였으며 처음 실패한 문자열/미확인 정규화 외의 모든 경계를 각각 baseline 재현했다고 주장하지 않는다.

실행: `node --import tsx --test --test-concurrency=1 tests/board-history-omission.test.ts`. 전체 손상 배열/이력·구형 자료 복구·모든 CRUD/동시성·실제 장애·10/30명/8~24시간·실기기/IME/NVDA·전체 U009/U023 수용은 미완료다. 미확인 메타데이터는 보존할 뿐 새로 인증하거나 UI를 추가하지 않는다. 별도 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다.


### U023 수동 인계 보관 수 표시 경계

받은 배열 항목 수와 이전 이력 제외 수를 분리한다. 제외 수는 0을 포함한 안전한 비음수 정수만 표기하며 손상·문자열·합산 범위 초과는 미확인이다. 명시된 손상 값을 revision으로 대체하지 않는다. 제외 수가 없을 때만 읽을 수 있는 배열과 유효한 연결 revision에서 계산하며 출처를 구분한다. 배열 부재는 0건이 아니다. 받은 수동 메타데이터는 전체 이력, 실제 삭제 또는 작업·검토 완료를 인증하지 않는다. 원본과 편집 상태를 변경하지 않으며 실제 기기·보조기술·장시간 수용은 별도다.


### U002/U009 Hook commit 뒤 큐 확인 전 실패의 제한 회복 시험

`tests/collector-hook-ack-recovery.test.ts`는 Claude PermissionRequest·SessionEnd와 Codex SessionEnd 세 종류에 대해 실제 임시 SQLite append가 commit된 직후 합성 예외를 주입한다. 큐 바이트가 남은 상태에서 같은 Collector로 재시도하거나 Collector/Store를 닫아 다시 여는 두 방식, 총 6개 조합을 검사한다. 최초 수신 사건의 key·seq·시각·historical과 한 번뿐인 History/인계 근거, 세션 투영·수동 보드·노트 저장소 불변, 과거 주의 사건의 재알림 억제 및 민감값 제외를 대조한다. 처리 수는 재전달 횟수일 수 있으며 새 사건 수가 아니다.

#166과 Draft #167의 Claude PermissionRequest 재개 검증은 두 경우 모두 도구 결과 JSONL의 다중 바이트 문자 중간에서 입력을 끊는다. 저장 전 실패를 일곱 번째 조합으로 추가하여 commit 직후 실패와 비교한다. 재개와 Hook 중복 전달 후에만 JSONL의 나머지 바이트를 추가한다. 잘린 동안에는 기존 세션 상태와 파싱 오류 0건을, 완성 후에는 도구 결과가 한 번만 저장되고 그 상태가 재시작 후에도 유지됨을 확인한다. 별도로 완결된 손상 행은 파싱 오류로 집계되며 snapshot과 인계에 합성 민감값이 노출되지 않는다.

`tests/directory-storage-recovery.test.ts`는 같은 리뷰의 `note.delete`에서 SQL UPDATE 직후 COMMIT 전에 발생한 합성 실패를 검증한다. DB를 다시 열어 기존 노트와 revision을 확인하고 같은 요청을 명시적으로 재시도한다. 성공 뒤 같은 revision으로 재전송하면 409이며 추가 알림이나 변경이 없고, 다시 열어도 삭제가 유지된다. 실제 SQLite 쓰기 잠금은 `tests/directory-contention-recovery.test.ts`에서 검증한다.

기존 잠금 시험의 저장 전 실패와 달리 commit 뒤 ACK 전 간격을 재현한다. 합성 로그와 주입 예외, 명시적 객체 종료·재생성이며 실제 Hook 등록·프로세스 crash·unlink/파일시스템 장애·전원/디스크 장애·OS 알림·장시간·실기기 또는 전체 U002/U009 수용의 증거가 아니다. 제품 코드는 변경하지 않는다. 임시 DB·큐 원본·성공/실패 기록은 보존한다.


### U009/U026 모호한 수동 보드 ID의 원본 보존

저장된 작업·검토 연결 ID의 중복 또는 비문자/빈/누락 ID와 배열 형태 손상은 변경 전에 409로 거절한다. 같은 ID가 서로 다른 프로젝트에 있더라도 첫 항목을 선택하거나 같은 ID 항목을 모두 교체·삭제하지 않는다. 작업과 검토 연결은 별도 ID 공간이므로 두 종류 사이의 같은 ID는 허용한다. 모호한 보드는 관련 없는 카드 편집과 no-op도 거절하며, 원본을 자동 정리하거나 ID를 발급해 복구하지 않는다. 별도의 자료 검토·복구가 필요하다. 정상 빈 보드와 유일한 ID의 기존 저장·삭제 규칙은 유지한다. 이 가드는 전체 보드 스키마 손상을 검증하는 기능이 아니다.

합성 임시 SQLite·loopback HTTP 시험으로 저장/삭제 4종의 같은·다른 프로젝트 중복, 정상 별도 ID 공간과 손상 ID/배열을 검증한다. 최초 헤더 누락 403 시험과 정상 수동 헤더를 적용해 기존 200을 재현한 시험을 구분한다. 실패 DB·원본 사본은 보존한다. 실제 사용자 자료 복구·병렬 부하·전체 손상 조합·실기기·보조기술·장시간 수용은 별도다.


### U009/U019 직원·노트 저장소 식별자 원본 보존

직원 ID, 노트 ID, 연결 sessionId를 각각 별도 공간에서 검사하며 중복·누락·빈/비문자 식별자와 목록 형태 손상은 기존 SQLite 변경 트랜잭션 안에서 409로 거절한다. 직원과 노트 사이의 같은 ID 및 이름이 같은 서로 다른 ID는 합치지 않는다. 연결의 sessionId는 기존 정책대로 전역에서 유일해야 하며 다른 프로젝트/제공자의 같은 sessionId도 모호하다. 자동 ID 발급·병합·삭제·복구를 하지 않는다. 모호한 저장소는 관련 없는 변경과 동일 연결 no-op도 거절하므로 별도의 원본 검토·복구가 필요하다. 전체 스키마/참조 무결성 검증기나 기존 읽기 화면의 모호성 해결은 아니다.

기존 코드의 직원·노트 편집/삭제 및 연결/해제 6종 HTTP200을 합성 임시 DB에서 재현했다. 수정 후 같은·다른 프로젝트/제공자 중복, 정상 별도 ID 공간/같은 이름·편집·삭제와 10개 손상 목록/ID 조합에서 원본·검색 결과·보드·관측 및 트랜잭션 종료를 검사한다. 실제 사용자 자료 복구·전체 손상 조합·병렬 부하·실기기·IME/NVDA·장시간 및 전체 U009/U019 수용은 별도다. 실패 DB·사본은 보존한다.


### U009/U013/U026 기존 수동 검토 근거의 자동 대체 방지

기존 검토 연결의 프로젝트가 대상 작업과 다르거나 프로젝트·산출물 ID·버전이 누락/빈/비문자이면 저장 전에 고정 메시지 409로 거절한다. 잘못된 프로젝트를 작업의 프로젝트로 옮기거나 빈 과거 산출물 표기를 현재 산출물로 채우지 않는다. 원본과 수동 이력은 유지하며 no-op·종료도 모호한 근거를 성공 처리하지 않는다. 정상 프로젝트와 비어 있지 않은 문자열 근거를 가진 연결은 기존 no-op과 현재 산출물 변경/제거 뒤의 명시적 종료를 유지한다. ID가 유일한 연결의 명시적 삭제는 기존 정책대로 유지하며 자동 삭제·복구는 하지 않는다.

임시 DB·loopback HTTP에서 기준 코드의 프로젝트 이동 및 빈 산출물 ID/버전 대체 3종 HTTP200을 재현했다. 수정 후 프로젝트 4값×진행/종료/no-op과 산출물 ID·버전 각 5값 종료의 22개 거절 조합, 정상 no-op·변경/제거 후 종료·명시적 삭제를 검사한다. 이는 기존 수동 문자열의 보존이며 파일 진위·검토 성공·완료를 인증하지 않는다. 전체 스키마/참조 검증, 읽기 화면 모호성 해결·자료 복구·실기기·IME/NVDA·장시간·전체 U009/U013/U026 수용은 별도다. 실패 DB·원본 사본은 보존한다.


### U009 수동 프로필 읽기 근거의 모호성 차단

직원 표시·외형의 공통 조회는 저장소 generation/revision·목록 형태/한도와 대상 sessionId의 전역 유일 연결, 정확한 프로젝트/제공자, 유일한 직원 ID 및 수동 출처·이름/역할/외형을 확인한다. 대상 연결 또는 직원이 중복이면 첫 항목을 고르지 않는다. Work와 work: 식별자는 로컬 프로필 근거로 쓰지 않으며 기존 제공자 부재의 구형 Codex 기본값만 유지한다. 이름이나 경로로 연결하지 않는다. 선택 경로와 무관한 모든 참조/전체 스키마를 인증하는 검사는 아니다.

근거가 없거나 모호하면 표시 사본에 남아 있던 manualProfile만 제거한다. 원본 세션·저장소와 관측 제목/상태/도구/시각/결과는 바꾸지 않으며 수동 연결 복구·DB 변경·API·알림·자동 선택을 추가하지 않는다. 유효 연결은 기존 수동 이름/역할과 공유 외형을 유지한다. 프로필 부재는 실제 직원 부재나 활동/완료를 뜻하지 않는다. 원본의 중복·손상 자료 자체를 고치거나 직원/노트 관리 목록 전체를 정제하는 기능은 아니다. 실제 기기·보조기술·장시간·전체 손상 조합 수용은 별도다.


### U009/U019 노트 검색·선택 근거 식별자 보호

기존 수동 노트 검색·선택·확인 제안은 저장소 generation과 안전한 비음수 revision, 노트/직원 분류 목록의 한도·형태와 각 공간의 유일한 문자열 ID를 공통 검사한다. 다른 프로젝트나 현재 검색어 밖에 있는 같은 노트 ID도 전체 저장소에서 모호하므로 고정 오류로 검색/선택 확인을 중단한다. 직원과 노트는 별도 ID 공간이며 같은 이름/제목의 서로 다른 ID는 합치지 않는다. 모호한 자료를 첫 결과로 고르거나 손상 버전을 확인 제안에 올리지 않으며, 검색 오류는 정상 결과 0건과 구분한다. 원본·검색 조건을 고치거나 새 ID를 발급하지 않는다.

정상 NFKC literal AND·짧은 한글·빈 질의 탐색·결과20개·선택5개·unknown-time 및 수정/삭제 반영은 기존 정책을 유지한다. 이 검사는 전체 노트 내용/시각/참조 스키마나 직원·노트 관리 목록 전체 정제·원본 복구가 아니며, 모호한 목록은 별도 자료 검토가 필요하다. 실제 사용자 자료·전체 손상 조합·실기기·IME/NVDA·장시간 및 전체 U019 수용은 별도다. 기준 실패 로그·최종 합성 근거는 보존한다.


### U009 직원·노트 수신 자료의 렌더링 보호

공통 순수 표시 가드는 받은 직원/연결/노트의 목록 형태·한도·ID와 화면에서 사용하는 수동 문자열·외형·메타데이터 형식을 확인한다. 확인 불가이면 관리 영역에 고정 경고와 명시적 최신 목록 확인만 표시하고 원본을 수정하지 않는다. 빈 목록0건으로 확정하지 않으며 숨긴 편집 표면은 비활성화한다. 유효한 세대의 실제 빈 목록은 기존 등록/작성 동작을 유지한다. 누락/무효 시각 문자열은 기존 unknown-time과 시각 미확인으로 구분한다. 전체 참조/시각 진위/데이터 복구 검사는 아니다.

StaffPanel의 편집 초안과 MemoryPanel의 검색 범위·펼침 상태는 유지한다. 손상 자료에서는 선택 근거와 확인 제안을 철회하고 기존 타이머를 쉬며, 정상 복귀 후 자동 재확인하지 않는다. 관측 세션·보드·서버 원본·권한·저장 API는 바꾸지 않는다. 관리 목록 전체의 렌더링을 보수적으로 막으므로 별도 자료 검토·복구가 필요할 수 있다. 확인/복구는 사용자 명시 행동이며 새 자동 조회/실행/알림을 추가하지 않는다.

기준 SSR은 실제 React 컴포넌트를 기존 esbuild로 번들하고 CSS import만 중립화하여 노트 객체·목록 형태·직원 이름 객체의 렌더링 실패3종을 재현했다. 번들과 로그는 보존한다. 정상 escaping·원본/초안 불변·시각 미확인/빈 목록 및 격리 브라우저 표본을 구분하며 실기기·NVDA/IME·장시간·전체 손상 조합·원본 복구 수용은 별도다.


### U009 직원·노트 수신 응답 확인

명시적 GET과 저장 POST의 JSON 응답은 HTTP 성공·배열 외형만으로 성공 확정하지 않고 기존 표시 안전성 판별을 통과해야 한다. 내부 객체형 표시값·중복 식별자·손상 버전/목록 등은 고정 응답 오류로 거절한다. POST 응답을 확인하지 못하면 기존 저장 불확실 상태와 편집 초안을 보존하고 자동 재시도하지 않는다. 실패한 GET은 기존 목록을 교체하거나 불확실 상태를 해제하지 않으며 정상 목록의 명시적 재조회 후 기존 충돌 정책으로 대조한다. 서버 commit 여부를 추측하거나 성공·실패로 단정하지 않는다.

이 판별은 원본 복구·정규화·전체 의미/참조/시각 진위 검증이나 요청 내용과 저장 결과의 동일성 인증이 아니다. 기존 unknown-time 문자열은 유지하며 새 API·DB·자동 통신·저장·권한을 추가하지 않는다. 실제 망/전원 장애·실기기·IME/NVDA·장시간과 전체 U009/#167 gate는 별도 수용이다.


### U009 저장 응답 버전 대응

수동 직원·노트 POST는 전송 직전 generation/revision/type을 한 번 고정하고 응답의 generation이 같으며 revision이 정확히 1 증가한 경우에만 기존 성공 처리를 따른다. 서버의 기존 session.link 동일 연결 no-op은 같은 revision도 허용한다. 다른 세대·과거·증가 없음·건너뛴 revision 응답은 고정 오류와 기존 저장 불확실 상태로 처리해 초안을 닫지 않고 자동 재시도하지 않는다. 정상 GET의 세대 변경·명시적 재조회 정책은 유지한다.

이 대조는 요청 버전과 서버 계약의 대응일 뿐 내용 동일성·실제 commit·파일 진위나 전체 자료를 인증하지 않는다. 변경 내용 전체 비교·원본 복구·전체 응답 손상 조합·실제 망/전원 장애·실기기·IME/NVDA·장시간 및 전체 U009/#167 gate는 별도다. 새 API/DB/저장/통신이나 서버 변경을 추가하지 않는다.


### U009 새 카드 초안의 재시도 기준

새 수동 카드의 같은 form 생애에서 첫 제출의 board revision을 WeakMap으로 기억한다. 응답 유실/깨진 JSON 뒤 SSE나 조회가 최신 보드를 알려줘도 같은 form 재시도는 처음 revision으로 보내므로 기존 서버 CAS가 이미 반영된 생성을409로 거절한다. 자동 성공/실패·제목 기반 동일성·추가 저장소/API·자동 조회/재시도는 추가하지 않는다. 새 초안은 사용자가 기존 form을 명시적으로 닫고 새로 열 때 현재 기준을 사용한다. 이미 분리된 form의 늦은 성공 응답은 새로 열린 form을 닫지 않는다. 정상 ack 뒤 목록 갱신 실패에서도 이미 성공한 생성 form은 기존처럼 닫는다.

이 정책은 특정 새 카드 form의 재시도 기준 보존이며 서버 idempotency key나 전역 중복 판별이 아니다. 첫 제출 후 다른 보드 변경이 있으면 이전 실패가 확인된 경우도409가 날 수 있어 입력/목록을 대조하고 명시적 새 초안이 필요하다. 초안은 자동 폐기하지 않는다. 검토 연결 생성·전역/다중 창·서로 다른 새 form·전체 성공 응답 스키마 검증은 별도다. 실제 망/OS 장애·장시간·실기기·IME/NVDA·전체 U009/U026/#167 수용은 미완료다.

재현용 `node --import tsx scripts/board-create-retry-fixture.ts`는 실행별 임시 DB/루프백 임의 포트/토큰/출력 경로를 만들고 각 표본 DB를 별도 보존한다. 출력 base에 `?__fixtureToken=<출력 token>`을 붙여 소유 Playwright CLI로 연 뒤 `scripts/verify-board-create-retry.js`를 실행한다. fixture는600초 뒤 소유 서버만 닫으며 token/Host가 맞는 `/__fixture/stop`으로도 정상 종료할 수 있다. 운영4310/4311·사용자 기록·외부 모델은 사용하지 않는다. baseline의 `__expectDuplicate=1`은 기존 결함 관측 전용이며 수정 성공으로 해석하지 않는다.


### U009 수동 보드 저장 응답의 버전 대응

보드 성공 응답은 이제 객체·tasks/collaborations 배열 및 안전한 비음수 정수 revision을 확인하고 제출한 revision의 정확한 다음 값일 때만 저장 확인으로 처리한다. 기존 ID를 명시한 collaboration.save의 동일 revision 응답만 기존 무변경 no-op 계약으로 허용한다. 누락·문자열·과거·건너뛴·안전 정수 초과 응답은 고정 오류로 처리해 새 카드 초안을 닫지 않는다. 기존 새 form의 최초 revision과 늦은 응답 가드는 유지하며 자동 재전송·새 API·DB·저장을 추가하지 않는다.

이는 요청/응답 버전의 대응이며 실제 commit·내용 동일성·전체 중첩 스키마·ID/참조 진위 인증은 아니다. 동일 revision no-op의 진위도 새로 인증하지 않는다. 새 카드의 명시적 재시도는 이전 base로409를 받을 수 있어 목록/입력 대조 뒤 필요할 때만 새 form을 연다. 서버 원본·수동 초안·선택·관측 상태는 변경하지 않는다.

검증: node --import tsx --test tests/board-receipt.test.ts 와 기존 보드 회귀. scripts/verify-board-receipt.js는 scripts/board-create-retry-fixture.ts의 토큰이 있는 소유 loopback URL에서 PC/모바일의 실제 임시 SQLite commit 후 revision 응답을 합성 변조한다. 기준의 잘못된 응답 수용과 수정 후 초안/409 보존 및 정상 생성을 구분한다. 실제 망/OS/저장 장애·전역 중복 방지·실기기/IME/NVDA·장시간·전체 U009/U026 및 #167 gate는 미완료다. 검토는 동일 에이전트의 별도 코드 검토이며 외부 승인이나 CI 통과가 아니다.


### U009 검토 연결 생성 초안의 재시도 기준

새 검토 연결 form도 최초 제출한 보드 revision을 유지한다. 실제 저장 뒤 응답만 유실되거나 손상되면 같은 form의 명시적 재시도는 기존 서버 CAS에서409로 거절되며 입력은 유지된다. SSE나409 뒤 조회가 초안의 제출 기준을 조용히 올리지 않는다. 저장 여부가 불분명하면 목록/입력을 비교하고 '입력 버리고 새 연결 작성'을 명시적으로 눌러 새 form을 열 수 있다. 이 동작은 저장·선택·관측 상태를 바꾸지 않고 해당 작성 입력만 버린다. 정상 ack는 form을 초기화하고 제출 기준을 해제해 다음 의도적 연결을 현재 보드 기준으로 작성할 수 있다. 이미 제거된 form의 늦은 ack는 새 form을 초기화하지 않는다.

scripts/board-link-retry-fixture.ts와 scripts/verify-link-create-retry.js는 소유 loopback 서버·매 표본 별 임시 SQLite·합성 프로젝트/세션/산출물 표기를 사용한다. 실제 임시 commit 뒤 전송 abort/손상 JSON 주입, 같은 초안 반복409와 입력 보존, 명시적 새 form, 연속 정상 생성, 정상 ack 뒤 조회 실패를 PC/모바일에서 구분한다. 실제 Hook·회의·도구·외부 모델을 실행하지 않는다. 원본 DB와 표본 원장은 보존한다.

이것은 한 form의 보수적 재시도 기준이며 전역 중복 방지·idempotency·다른 창/form/기기/새로고침 간 보호가 아니다. 최초 제출 뒤 다른 보드 변경도409가 될 수 있어 목록/입력 대조 뒤 명시적 새 초안이 필요하다. 같은 내용의 의도적 별도 연결은 계속 가능하다. 실제 망/OS/저장 장애·실기기/IME/NVDA·장시간·전체 U009/U013/U026 및 #167 gate는 미완료다. 동일 에이전트의 별도 코드 검토이며 외부 독립 승인/CI 통과가 아니다.

명시적 초기화 버튼은 교체되는 form 밖에서 busy 동안 비활성화되며, 키보드로 초기화해도 버튼 초점을 유지한다. 다른 곳으로 초점을 강제로 이동하지 않는다.


### U009 소유 두 프로세스의 수동 보드 저장 경쟁

기존 한 프로세스·두 SQLite 연결의 결정적 교차 실행과 별도로 tests/board-multiprocess.test.ts는 매 시험의 새 임시 SQLite와 시험이 생성한 자식 두 개만 사용한다. tests/fixtures/board-writer.worker.ts가 부모 PID·실제 fork PID·임의 token·전용 임시 경로를 확인하고, 양쪽이 같은 revision의 후보를 만든 지점에서 준비 원장을 남긴 뒤 부모의 barrier 해제로 저장을 경쟁한다. 특정 승자나 OS의 정확한 동시 실행을 가정하지 않는다.

생성·서로 다른 카드 편집·서로 다른 카드 삭제 3건에서 정확히 한200/한409, 실패 쪽 무알림, 첫 승자의 내용과 무관 프로젝트 원본 보존을 검사한다. 부모가 확인한 최신 revision으로 충돌한 동일 의도를 명시적으로 재제출한 뒤 두 의도와 독립 기대값을 대조한다. 작업/연결 수·record revision·수동 내용·직원/노트·세션·사건 seq 불변도 확인한다. 자동 재시도나 제품 코드는 추가하지 않는다.

실행: node --import tsx --test --test-concurrency=1 tests/board-multiprocess.test.ts. 임시 DB·job·양쪽 준비 후보·release·첫 결과·최종 결과·PID/종료 trace·stdout/stderr를 보존한다. 정상 stop은 소유 IPC만 사용하며 deadline 이후에도 남은 이번 ChildProcess에만 종료를 요청하고 잔여 상태는 보존/실패로 보고한다. 다른 프로세스·서버·운영 DB는 다루지 않는다.

실제 별도 Node 프로세스·임시 SQLite CAS의 제한된 barrier 시험이며 HTTP/SSE·UI/브라우저·실제 사용자 데이터·10/30명 부하·모든 명령/경쟁/삭제 조합·실제 OS/망/디스크/전원 장애·실기기/IME/NVDA·8/24시간·전체 U009/U026 및 #167 gate를 증명하지 않는다. 별도 코드 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다.

준비 후보와 release 제어 파일은 같은 전용 임시 폴더의 pending 파일에 완전히 쓴 뒤 고정된 새 이름으로 원자적으로 rename하여 공개한다. 다른 프로세스가 작성 중의 부분 JSON을 읽는 시험 자체의 경합을 피하며 공개된 원장은 보존한다.


### U009 노트 writer 소유 자식 종료와 commit 경계 회복

기존 관측 사건 SQLite 자식 종료 및 노트 HTTP 합성 응답 유실과 구분해 tests/directory-owned-recovery.test.ts는 노트 생성/수정×commit 직전/직후4건을 검증한다. tests/fixtures/directory-owned-worker.ts를 고유 임시 DB로 fork하고 실제 PID·부모 PID·nonce·execPath·작업 트리·worker 경로를 확인한다. saveDirectory SQL 뒤 열린 transaction 또는 createDirectoryEditor commit 반환 뒤를 완전히 쓴 checkpoint의 원자적 공개로 확인한 다음, 해당 소유 ChildProcess 하나에만 SIGKILL을 요청한다. worker는 사용자·운영 프로세스를 탐색하거나 종료하지 않는다.

commit 전 중단은 저장된 이전 directory와 정확히 같고, commit 후 중단은 증가한 revision과 요청한 수동 내용이 남아야 한다. 원본 노트·직원·프로젝트 q 자료·기존 수동 보드·관측 세션/사건/seq 불변, SQLite integrity_check, 명시적 재조회와 구형 요청409, 전단계 미저장 의도의 명시적1회 저장, 두 번째 재개 후 같은 최종 목록을 독립 기대값과 대조한다. 자동 제품 재시도·API/DB/권한·실제 공급자 호출은 추가하지 않는다.

실행: node --import tsx --test --test-concurrency=1 tests/directory-owned-recovery.test.ts. 시험별 owner·기준/체크포인트·종료 trace·원본 DB·재개 전 사본·회복/최종 결과·worker 출력을 보존한다. 실행 중 SQLite -shm 사본이 Windows EBUSY이면 우회나 다른 읽기 경로 없이 미확보를 기록한다. 소유 자식 종료 후 별도 회복 전 사본을 기록하며, raw DB/WAL/SHM 사본을 transaction-consistent backup이나 복구 인증으로 간주하지 않는다. 기존 실패4건의 DB/로그와 잘못된 optional undefined 비교는 별도 보존하고 수정 후 결과와 구분한다.

실제 종료한 시험 소유 자식의 제한된 process crash 검증이며 실제 전원/디스크/망 장애·HTTP/SSE/브라우저·모든 CRUD/동시성/손상 조합·사용자 자료 복구·실기기/IME/NVDA·8/24시간·전체 U009/U019 및 #167 gate를 증명하지 않는다. 제품 코드는 변경하지 않는다. 검토는 동일 에이전트의 별도 검토이며 외부 독립 승인이나 CI 통과가 아니다.


### U020 Codex 호출 ID의 비문자열 강제 변환 방지

normalizer가 선택한 tool ID를 String으로 강제 변환하면 서로 다른 객체가 같은 '[object Object]'가 되고 배열 내용이 임의 ID 문자열로 전파될 수 있었다. server/normalize.ts는 기존 필드 우선순위와 falsey/부재 record-key fallback을 그대로 유지하면서 선택 값이 문자열인 경우만 toolId로 보존한다. truthy 객체·배열·숫자·boolean ID는 미제공으로 남기며 다른 ID로 추정 대체하지 않는다. 정상 문자열 내용은 정규화·축약하지 않는다. 공급자 record·출처·명시적 결과와 기존 unmatched wrapper output 정책은 유지한다. 새 DTO/API/DB/공개 필드나 원문 수집·실제 공급자 호출은 없다.

tests/codex-tool-identity.test.ts는 native item 시작/결과·function/custom 요청·exec wrapper·function/custom 출력7형태의 손상 값, 문자열/alias 우선순위·구형 fallback·정상 pending map 보존을 확인한다. 고유 임시 Codex 합성 로그→실제 collector/SQLite→History·v2 인계·공개 snapshot 경계→재시작에서 객체/배열 canary가 새 ID나 pending key로 전파되지 않고 정상 요청/결과는 계속 대응함을 확인한다. 문자열로 쓰인 명령은 실행하지 않으며 원본 합성 로그/DB/trace는 보존한다.

실행: node --import tsx --test --test-concurrency=1 tests/codex-tool-identity.test.ts. 이것은 선택된 값의 타입 보존이며 문자열 ID의 진위·전역 고유성·턴/순서/실행/전체 업무 완료를 인증하지 않는다. falsey/부재의 기존 record-key fallback, 이미 잘못 저장된 구형 DB ID의 자동 정정·이력 복구, 다른 공급자의 모든 손상 스키마, 실제 설치 버전/공급자·기기·IME/NVDA·장시간·전체 U020/U009/#167 수용은 별도다. 검토는 동일 에이전트 수행이며 외부 독립 승인/CI 통과가 아니다.


### U020 pending 도구 ID의 자체 속성 대응

일반 객체의 상속 속성을 pending 요청으로 읽으면 요청이 없던 constructor/toString 등의 결과를 채택하고 activity에 함수/객체가 들어갈 수 있었다. 또한 __proto__ 문자열 요청은 단순 대입으로 자체 key가 만들어지지 않았다. reducer는 복사한 activeTools에 opaque ID를 명시적 enumerable/writable/configurable data property로 기록하고 자체 속성만 이전 활동으로 읽는다. collector의 기존 unmatched wrapper output 가드도 자체 key와 기존 truthy 값을 함께 요구한다. 정상 문자열 ID를 blacklist하거나 바꾸지 않으며 input map/Object.prototype을 변경하지 않는다.

tests/tool-own-keys.test.ts는8개 상속 이름의 문자 그대로 저장·JSON 왕복·정확한 삭제·다른 도구/원본 보존과 미대응 완료의 문자열 activity를 검증한다. 고유 합성 Codex 로그→실제 collector/SQLite에서 live 요청 전/해결 뒤 반복 결과가 현재 pending으로 오인되지 않음을 확인한다. pending을 보존한 재시작은 이전 미대응 원문 결과를 historical·unknown 보관 근거로 추가할 수 있으며 업무 상태 projection과 마지막 live 관측 시각은 그대로여야 하며, 별도 수신 관측 메타데이터는 보관 근거 추가에 따라 갱신될 수 있다. 같은 ID의 앞/뒤 결과를 일대일 인과 대응으로 인증하지 않는다. pending/완료 상태 각각의 재시작, History·v2 인계·공개 snapshot JSON 경계와 원문 canary 미전파를 검사한다. 도구 명령·실제 공급자 호출은 실행하지 않고 원본 fixture/DB/trace는 보존한다.

실행: node --import tsx --test --test-concurrency=1 tests/tool-own-keys.test.ts. 이것은 자체 map key 대응이며 문자열 ID의 진위·전역 고유성·턴/시각 순서·실제 실행/업무 완료를 인증하지 않는다. 기존 잘못된 activity/pending 자료의 자동 복구·전체 손상 값/공급자 schema·실제 설치 버전/기기·IME/NVDA·장시간·전체 U020/U009/#167 수용은 별도다. 새 DTO/API/DB/공개 필드·알림/자동 실행은 추가하지 않는다. 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다.


### U020 native item 결과의 타입·정확한 상태 토큰

기존 부분 문자열 정규식과 String(status)는 unsuccessful/not_completed/배열 status를 성공으로, no_error를 실패로 오인할 수 있었다. 문자열 exit_code '0'이나 분수도 실패로 확정했다. server/normalize.ts는 native item_completed에 한해 안전한 정수 exit_code의0/비0을 기존 우선순위대로 성공/실패로 사용한다. 명시된 non-null exit_code가 손상 타입·분수·비유한/안전 정수 초과이면 다른 필드로 추정 대체하지 않고 unknown이다. exit_code 부재/null에서는 case-insensitive 정확한 completed/success와 failed/error 토큰, 명시적 result.isError===true 오류 표식만 기존 의미로 사용한다. 다른 문자열·배열·객체는 unknown이며 시작 기록에는 결과를 만들지 않는다.

tests/item-outcome-evidence.test.ts는4개 지원 native item 종류의 부분/손상 status·정수 경계·시작/결과 분리·정상 case/명시적 MCP 오류·기존 숫자 exit code 우선순위를 확인한다. 고유 합성 Codex 로그→실제 collector/SQLite→History 실패 필터·v2 인계·공개 snapshot JSON·순수 주의 원장→재시작에서 unknown6건과 알려진 성공/실패를 구분한다. 문자열 명령·실제 도구/공급자 호출·브라우저/OS 알림은 실행하지 않으며 원본 로그·DB·trace는 보존한다.

실행: node --import tsx --test --test-concurrency=1 tests/item-outcome-evidence.test.ts. 이 변경은 알려진 필드의 타입/토큰 해석이며 실제 실행·파일/산출물 진위·전체 업무 완료를 인증하지 않는다. 숫자 코드와 다른 표식이 상충하는 기존 우선순위는 재정의하지 않는다. 이미 저장된 구형 outcome 자동 정정·모든 공급자/설치 버전·실기기/IME/NVDA·장시간·전체 U020/U009/#167 수용은 별도다. response_item 출력의 unknown 정책·Claude 처리·reducer/collector/DTO/DB/API는 변경하지 않는다. 검토는 동일 에이전트 수행이며 외부 독립 승인·CI 통과가 아니다.


### U009 독립 노트 writer 프로세스의 같은 revision 경쟁

대장 U009의 중복·복구·불변 조건 중, tests/directory-multiprocess.test.ts와 전용 directory-writer.worker.ts는 임시 SQLite 하나에 실제 자식 두 개를 연결한다. 두 자식은 동일 generation/revision의 목록을 먼저 캐시하고, 트랜잭션 밖에서 준비를 알린 뒤 부모의 원자적 release 파일을 확인해 기존 createDirectoryEditor를 실행한다. 제품 함수·SQL을 가로채거나 결과를 주입하지 않는다. 생성·수정·삭제 3개 표본에서 승자는 정하지 않으며, 같은 revision의 한 저장과 한 409, 실패 요청의 알림 없음·트랜잭션 종료·원본 보존을 확인한다. 이는 동시에 실행 가능한 준비 상태를 맞춘 시험이며 두 CPU 명령의 동시 실행이나 공정한 스케줄링을 증명하지 않는다.

409 뒤에는 부모가 최신 generation/revision을 읽고 패자에게 명시적 재시도 한 번만 지시한다. 두 의도 보존·정확한 revision 두 번 증가·캐시 갱신·검색/이전 선택 무효화·다른 프로젝트 노트·직원/세션 연결·보드·세션·사건/seq 불변과 모든 연결 종료 후 재열기/integrity_check를 확인한다. PID·부모 PID·nonce·실행 파일·worktree·worker 경로를 검증하며 이 시험이 만든 자식만 정지한다. 임시 DB·준비/응답/trace·실패 자료는 삭제하지 않는다.

검증: node --import tsx --test --test-concurrency=1 tests/directory-multiprocess.test.ts. 기존 단일 프로세스의 두 연결 잠금/commit/rollback 시험 및 소유 자식 종료 회복과 별도 범위다. 실제 병렬 부하·공격자 경로 교체·망/전원/디스크 장애·장시간·실기기·전체 U009/#167 수용은 미완료다. 제품 코드·API/DB schema·브라우저 기능·외부 호출은 추가하지 않으며 브라우저/CI 수용을 대신하지 않는다. 검토는 동일 에이전트의 별도 관점 점검으로 외부 독립 승인과 구분한다.


### U002/U009 Hook commit 후 큐 ACK 전 실제 소유 수집기 종료

tests/hook-owned-ack-recovery.test.ts와 전용 hook-owned-ack.worker.ts는 Claude PermissionRequest/SessionEnd·Codex SessionEnd의 합성 로컬 기록과 임시 큐/SQLite를 사용한다. 기존 합성 예외(collector-hook-ack-recovery) 및 Hook 사건을 직접 저장한 소유 프로세스 시험과 달리, 실제 collector가 큐 패킷을 읽고 원래 Store.append를 commit한 직후에만 시험용 일시 정지를 둔다. 부모는 PID·부모 PID·nonce·실행 파일·worktree·worker 경로·패킷 ID와 transaction=false, 저장 사건·큐 존재를 확인한 뒤 그 fork 핸들 하나만 SIGKILL한다. 기존 서버·에이전트·사용자 프로세스는 찾거나 종료하지 않는다.

종료 후 DB 재열기 전에 존재하는 DB/WAL/SHM의 정확한 바이트를 별도 폴더에 배타 복사하고 없는 파일은 부재로 기록한다. 이는 일관된 백업이나 물리 저장장애를 인증하지 않는다. integrity_check·저장 사건 확인 뒤 새 collector가 기존 큐를 ACK하고, 같은 패킷 재전달·두 번째 재열기에서도 seq/키·최초 수신 시각·historical/source·세션/다른 프로젝트·수동 보드/직원 자료가 유지되는지 검사한다. ACK 횟수 2와 유일 사건 1은 구분한다. History·v2 인계·공개 경계 canary 제외와 순수 주의 원장의 과거 replay 무알림도 검사하며 OS 알림은 실행하지 않는다.

검증: node --import tsx --test --test-concurrency=1 tests/hook-owned-ack-recovery.test.ts. 실제 종료는 시험 소유 자식에 한정하고 공급자 기록은 합성이다. 실제 Hook 등록·공급자 실행·전원/디스크/망 장애·장시간·실기기·전체 U002/U009/#167 수용은 미완료다. 브라우저/CI 미실행은 통과로 간주하지 않는다. 제품 코드·API/DTO/DB schema·운영 설정은 바꾸지 않으며 원본 큐 사본·종료 직후 DB 사본·trace와 실패 자료를 보존한다. 동일 에이전트의 별도 검토를 외부 독립 승인과 구분한다.


### U009/U015/U026 수동 단계 투영의 유일한 담당 근거

projectStages는 관측 세션/보드를 저장하지 않는 표시 투영이다. 유효한 보드 revision·500개 이하 작업 목록에서 유일한 세션 ID와 명시적 ownerSessionId·같은 프로젝트를 확인한다. 해당 세션에 지정된 카드 ID/프로젝트/source=manual/revision/수동 state가 미확인하거나 같은 카드 ID가 전체 목록에서 중복되면 수동 단계를 선택하지 않는다. 진행/차단 카드가 정확히 하나일 때만 알려진 stage와 40자 이하 parse 가능한 updatedAt으로 stage/source/manual/taskId를 표시 사본에 덧씌운다. 이름·제목·summary·stage.taskId로 담당을 연결하지 않고 제목을 단계 투영으로 전달하지 않는다. 제목의 내용·모양을 새 수용 조건으로 만들지 않아 기존 수동 저장 호환성을 유지한다.

불명확한 수동 담당이 관측 command 단계를 덮지 않게 한다. 입력 자체가 과거 manual 표시 투영이면 새 담당 근거가 없을 때 그 사본의 manual stage만 걷어낸다. 이미 덮인 원래 command 단계를 임의 복구하지 않으며 실제 collector의 원래 관측 세션은 저장소에 그대로 남는다. Codex/Claude/Work의 기존 명시적 수동 지정 지원·입력 활동 우선 방 표시·phase/activity/activeTools/outcome/시각과 알림 상태를 유지한다. pending/completed는 현재 수동 단계가 아니며 수동 카드가 실제 업무·실행·완료·참석의 인증이 되지 않는다.

검증: node --import tsx --test tests/manual-stage-identity.test.ts. 수정 전 다중 담당·중복 ID·보드/카드 revision 부재·비수동 source의 첫 카드 임의 선택과 null 행 오류를 기록했다. 순수 회귀는 정체성/손상/유효 경계와 입력 불변·과거 표시 철회를 확인한다. 별도 임시 Codex 형식 기록→실제 collector→소유 localhost JSON/SSE에서 관측 testing 단계·원본 보드/직원/세션/사건/seq를 보존하고 공통 방 선택·세션→카드 SSR는 모호한 연결을 미확인으로 표시한다. 실제 모델/명령/알림은 실행하지 않는다. 최초 SSE fixture의 모드 누락/초기 observation 프레임 처리는 고쳐 실패 DB/로그를 보존한다.

범위는 투영에 필요한 근거 판별이며 수동 보드 전체 중첩 자료·보드 편집 화면의 손상 내성·원본 복구·전체 참조/의존 검증을 인증하지 않는다. JSON/SSE 표본과 공통 SSR는 실제 브라우저/기기/IME/NVDA·3D 시각·장시간·전체 U009/U015/U026/#167 수용을 대신하지 않는다. 새 DTO/API/DB schema·외부 조회·알림·상태/선택/초안 자동 변경을 추가하지 않으며 별도 검토는 동일 에이전트 관점으로 외부 독립 승인과 구분한다.


### U009 보드 저장 응답의 중첩 표시 형태와 초안 보존

receiveBoardMutation은 기존 요청→응답 revision 대응 뒤, 카드/검토 연결의 표시·편집에 쓰이는 필수 형태도 확인한다. 두 배열의 항목은 객체이며 같은 종류 안의 ID가 유일해야 한다. 카드의 문자열/문자열 목록·명시적 열거 값·수동 출처/안전한 개별 revision·산출물 문자열 필드, 연결의 참여자/산출물/상태/메모 등 표시 필드를 확인한다. 손상된 성공 응답은 고정된 저장 응답 목록·버전 미확인 오류로 거절하며 원래 응답 값을 오류에 넣지 않는다. 기존 TaskBoard가 불확실 상태로 초안을 유지하고 같은 새 초안의 최초 revision으로 재시도하게 하므로, 서버가 이미 commit했으면 명시적 재시도는 기존 409 경로로 대조한다. 자동 재전송·새 저장/조회/실행을 추가하지 않는다.

정상 다음 revision과 기존 연결의 같은 revision no-op은 유지한다. 판별은 응답 사본을 수정하지 않으며 추가 필드·정상 구형 문자열·각 ID 공간·안전한 최대 revision·기존 대형 목록을 임의 정제/절단하지 않는다. 인계 이력/historyOmitted는 기존 컴포넌트가 미확인으로 표시하는 손상/누락 형태를 그대로 허용한다. 이 검사는 렌더링 필수 형태만 다루며 수신 시각 진위·전체 JSON schema·참조/프로젝트 일치·요청 내용/실제 commit·파일/검토/완료를 인증하지 않는다. snapshot 전체 손상 자료 정제·보드 편집 화면의 원본 복구는 별도 미완료다.

검증: tests/board-nested-receipt.test.ts와 기존 board-receipt.test.ts. null/객체형 표시 값·잘못된 배열/산출물/참여자·중복 ID와 정상 저장/no-op·미확인 이력 SSR·원본 불변을 검사한다. scripts/verify-board-nested-receipt.js는 기존 board-create-retry-fixture의 소유 localhost/임시 DB를 사용해 실제 commit한 응답만 합성 변형한다. PC/모바일 에뮬레이션에서 카드 null·객체 제목·null 완료 기준·객체 연결 메모 8건과 정상2건을 구분한다. 수정 전8건의 초안 닫힘과 수정 후 초안 유지·명시적409·한 번만 저장·관측 상태 불변을 비교하며 외부 통신은 차단한다. 각 실행은 고유 화면 폴더를 사용하고 원본 DB/화면/로그를 보존한다.

최초 순수 시험은 전체 TaskBoard SSR의 CSS loader 문제로 새 파일 실행 전에 실패했고, 실제 UI는 브라우저로 검증하도록 분리해 원래 실패 로그를 보존했다. 모바일은 실제 휴대폰이 아닌 브라우저 에뮬레이션이다. 실제 망/저장 장애·전체 손상 조합·실제 OS 클립보드/IME/NVDA·실기기·장시간·전체 U009/#167 수용은 미완료다. 별도 검토는 동일 에이전트 관점이며 외부 독립 승인·CI와 구분한다.


### U020 Codex 인자 컨테이너 손상과 명시 호출 보존

arguments의 직접 값 또는 JSON 해석 결과가 null·배열·문자열·숫자·불리언이면 인자 필드를 읽는 근거로 사용하지 않는다. JSON 객체만 기존 도구/래퍼 세부 분류에 전달하고, 나머지는 기존 빈 인자와 같은 표시로 처리한다. 특히 문자열 null은 이전에 path/code를 읽는 TypeError로 호출 사건 자체가 수집기에서 제외됐다. 수정 후 명시된 호출 ID·도구 요청을 보존하되 인자로부터 파일·명령·성공·완료를 추정하지 않는다. 정상 객체/직렬화 객체·기존 ID 우선순위·결과 분류·원문 비공개 정책은 유지한다. 입력 객체·원본 로그·DB 자료는 수정/복구하지 않는다.

검증: tests/argument-shapes.test.ts. 일반/custom/exec와 native MCP에서 직접/직렬화 null·primitive·배열·부분 JSON 및 정상 객체를 대조한다. 임시 Codex 형식 로그→실제 collector→SQLite→History·인계·공개 snapshot 경계에서 일반/custom/MCP 시작3·결과3 및 해석 불가 exec 시작1을 확인한다. 해석 불가 래퍼 결과의 기존 pending 대응 정책은 유지하며, 래퍼 시작 보존과 결과 미채택을 구분한다. 중복 poll·재시작은 사건 수를 늘리지 않고 관측 phase는 active이며 전체 업무 성공으로 승격하지 않는다. canary 원문/인자/결과는 공개 투영·인계에 추가 노출하지 않는다.

최초 시험은 잘못된 History/공개 경계 import로 파일 실행 전에 실패했다. 이후 fixture의 래퍼 시작/결과 기대값과 남은 하드코딩 수를 바로잡았으며 실패 로그·임시 DB를 보존한다. 기존 비객체 인자의 실제 제공자 의미를 입증하지 않으며 실제 공급자·구형 DB 복구·전체 인자 스키마/호출 인과·실제 브라우저/기기·IME/NVDA·장시간·전체 U020/U009/#167 수용은 미완료다. 별도 검토는 동일 에이전트 관점이며 외부 승인/CI와 구분한다.

전체 회귀에서 기존 collector poison-record 시험이 이번에 고친 null 인자 예외를 필수 전제로 사용한 점을 확인했다. 해당 시험은 여전히 거절되는 native parsed_cmd의 null 항목으로 fixture만 교체하여 거절 이후 진행·재시작 시 재시도 없음이라는 원래 목적을 유지한다. parsed_cmd 전체 손상 정제는 이번 범위가 아니다. 첫 전체 실행의 나머지 TS 묶음 877/878 및 기존 실패 로그는 보존하고 최종 SHA에서 전체 검증을 다시 수행한다.


### U020 native parsed_cmd 손상 목록과 명령 대체 근거

CommandExecution의 parsed_cmd는 비어 있지 않은 객체 목록이며 모든 cmd가 문자열일 때만 기존 순서대로 사용한다. null·배열·비객체 항목이나 문자열 아닌 cmd가 하나라도 있으면 목록 전체를 사용하지 않고 기존 command 문자열/문자열 argv 대체 경로로 넘긴다. 유효한 일부 parsed 항목만 골라 명령을 재구성하지 않는다. 사용할 command도 없으면 기존 빈 명령 표시를 사용하며 명시된 호출 ID·시작/결과 사건을 지우지 않는다. 결과 성공/실패/미확인은 기존 명시 상태·종료 코드 정책을 유지하고 사건 수신을 실제 실행·업무 완료·현재 프로세스 생존으로 승격하지 않는다. command는 분류만 하며 실행·파일 열람을 하지 않는다.

검증: tests/parsed-command-shapes.test.ts. 수정 전 null parsed 항목은 시작/결과 모두 cmd 접근 TypeError로 누락됨을 기록했다. 손상 목록/혼합 목록·대체 근거 부재·정상 우선순위·빈 문자열·기존 shell argv·원본 불변·다른 pending 도구 보존·숫자/문자열 종료 코드 회귀를 검사한다. 임시 Codex 형식 로그→실제 collector/SQLite→History/인계·공개 snapshot에서 시작3/결과3과 성공·실패·미확인 순서를 보존하고 parseErrors0·중복 poll/재시작의 사건 수 불변·복원 표식·원문/부분 명령 canary 비노출을 확인한다. 기존 collector poison 시험은 이번에 고친 parsed null을 필수 예외로 쓰므로 아직 거절되는 비변환 시각 객체로 fixture만 바꿔, 거절 이후 수집 계속·재시작/무한 재시도 방지라는 목적을 유지한다.

원본 로그·구형 DB 복구·시각/전체 스키마 정제·문자열 명령의 진위/실제 실행·실제 공급자/설치 버전·브라우저/실기기·IME/NVDA·장시간·전체 U020/U009/#167 수용은 미완료다. 별도 검토는 동일 에이전트 관점이며 외부 독립 승인이나 CI가 아니다. API/DTO/DB schema·새 통신/저장·원격 공개·수집 권한은 추가하지 않는다.


### U009 strict UTF-8 at complete JSONL boundaries

JsonlTailer validates each LF-complete bounded record as UTF-8 before decoding/JSON.parse. Invalid byte sequences are rejected once through the existing parse-error callback; no replacement-character identity, tool result, activity or turn return is invented. Incomplete records and split valid multibyte sequences remain pending until LF. Existing byte offsets, handler-failure rewind, historical boundaries and later valid record delivery remain unchanged. A genuinely UTF-8-encoded U+FFFD is still allowed; this is not a ban on the character or validation of JSON string semantics/IDs.

The shared bounded metadata reader validates complete lines separately. Invalid lines become blank lines in the returned metadata text while bytesRead still describes physical bytes. Keeping the first corrupt line blank prevents a later Codex session_meta from being promoted into a valid initial header. Other valid metadata lines remain readable for existing Codex/Claude routing; original files are not rewritten. No API/DTO/DB schema, collection scope, operating configuration, model call or UI change is added.

Regression: tests/jsonl-utf8-integrity.test.ts. Six pre-fix failures reproduce invalid bytes accepted as JSON, aliasing a genuine U+FFFD tool ID, altered project/turn projection and missing parse errors. Tests cover seven malformed UTF-8 forms, valid Korean/emoji/U+FFFD, aligned/partial metadata windows, split pending records and a handler retry with exact offsets, corrupt first headers, and actual Codex/Claude Collectors with temporary SQLite -> History/handoff/public boundary/attention -> duplicate poll/restart. Initial two and later two valid events retain their original observedAt/seq/historical provenance. Private body canaries are not newly exposed. All raw synthetic files and failure/success DBs/traces are retained.

Existing incorrect DB projections/events are not repaired or deleted. The first shell-rendered baseline log was retained; the same pre-fix failures were captured again as raw UTF-8 bytes before the fix. This does not prove every encoding/JSON schema, actual provider/installed-version behavior, physical faults, real rotation, browsers/devices/IME/NVDA or long-duration/full U009/U020/#167 acceptance. Same-agent source review is separate from external independent approval/CI.


## U009 소유 파일 rename 교체와 미완성 UTF-8 조각 폐기

현재 tests/collector-source-rewrite.test.ts는 기존 같은 inode 축소/재작성4건을 유지하고 Codex/Claude 각각의 정상 rename 교체 및 미완성 UTF-8 도구 결과를 가진 rename 교체4건을 더 검사한다. 원문 U009의 부분 JSONL·복구·불변 조건을 Collector→임시 SQLite→History/인계/주의 원장으로 연결하는 제한 시험이며 제품 코드는 변경하지 않는다.

시험 소유 파일을 별도 보관 경로로 rename하고, 미리 만든 새 파일을 원래 경로로 rename한다. 수집 poll은 두 rename 사이에 실행하지 않는다. 두 파일의 inode가 다르고 첫256바이트와 전체 바이트 수는 같은지 확인한다. 미완성 표본은 이전 call-a 결과의 한글 코드 포인트 중간에서 자른 뒤 poll해 아직 저장되지 않았음을 검사한다. 새 파일의 유효 JSON 행 LF 앞에 공백을 넣어 크기를 맞추므로 크기 축소나 head 변경 대신 identity 교체를 검사한다. 기존 pending 조각이 새 call-b 기록에 섞여 parse 오류·가짜 결과를 만들거나 옛 도구가 다시 활성화되면 실패한다.

기존 사건 key는 경로·파일 identity·위치·기록을 포함한다. 따라서 새 inode의 같은 턴 시작도 새 근거이며 원래 근거와 동일 key로 합치지 않는다. 원래4행과 교체 후 명시적 turn.started/tool.started2행, 후속 tool.completed1행의 총7행·대상 History5행을 독립 기대값으로 검사한다. 원래 행의 key/seq/최초 observedAt/historical과 다른 프로젝트 대조 세션·수동 보드·고정 인계 사본은 보존한다. 새 도구만 pending이며 후속 부분 결과 중 논리 재시작·완성 후 failed 의미, 과거 알림 억제와 canary 비노출을 검사한다. 반복 poll/논리 재시작은 추가 행을 만들지 않아야 한다. inode 간 전역 의미 중복 제거를 인증하지 않는다.

original.jsonl은 최초 원본이며 rotation-preimage.jsonl은 rename 시점의 실제 원본(미완성 조각 포함)이다. 새 소스 최종 바이트·실패/성공 DB·단계·cleanup을 고유 임시 경로에 보존하고 사용자 자료는 사용하지 않는다. 첫 실행은 새 inode에도 같은 inode의5행 기대를 적용해 새4건이 실패했다. 파일 identity가 key에 포함됨을 확인하고 새 근거의 정확한 종류/개수·프로젝트/세션/과거 표식 검사로 보정했으며 실패 로그·DB는 보존한다. 제품 오류를 고친 것으로 표현하지 않는다.

이는 실제 설치 공급자의 rotation 정책·열린 writer/동시 교체·rename 사이 관측·미관측 교체 후 재시작·OS crash/전원/디스크/망 장애·모든 파일시스템/전체 이력·부하/장시간·브라우저/기기·IME/NVDA 또는 전체 U009/U020/U023/#167 수용이 아니다. 서버·자식 프로세스·외부 모델 호출은 없으며 검토는 동일 에이전트의 별도 소스/시험 검토다. CI·외부 독립 승인과 구분한다.


## U009/U010 수동 HTTP JSON 입력의 UTF-8 무결성

server/http.ts는 기존 수동 POST JSON 파싱 세 곳(보드/직원·노트, 실행, 회의)에 공통 parseManualJson을 적용한다. 기존 Host/Origin·수동 의도·Content-Type·64KiB 또는16KiB 바이트 한도 검사 뒤, validation/mutation callback 전에 isUtf8로 완성 body를 검사한다. 손상 바이트를 U+FFFD로 치환해 다른 정상 ID나 수동 본문으로 저장/처리하지 않는다. 실패는 기존 JSON 입력 안내의400/no-store JSON이며 원문·경로·인자를 응답에 넣지 않는다. 본문은 기존 readBody가 합친 뒤 검사하므로 유효 Unicode 코드 포인트가 HTTP write 사이에서 나뉘어도 허용한다.

정상 문자열·한글/emoji·실제 U+FFFD와 ASCII JSON escape는 유지한다. 잘못된 Host/Origin/수동 의도/미디어 타입의403, 크기 초과413·drain 정책, 정상 입력의 기존 revision409·에디터 스키마/원자 저장은 바꾸지 않는다. 인증/허용 경로·실행/회의 권한·DTO/API/DB·수집·알림 정책을 확장하지 않는다. 저장된 과거 손상 레코드를 정제/복구하지 않는다.

검증은 tests/manual-json-utf8.test.ts의4경로이다. 임시 SQLite와 실제 보드/Directory 에디터에 정상 U+FFFD ID의 대상·다른 프로젝트 대조 기록을 만들고,7종 손상 바이트가 해당 ID에 치환되더라도 JSON400을 받아야 한다. 수정 전4건 모두200으로 채택됐고 실제 임시 보드/노트 대상은 변경됐으며 실행/회의 경계의 spy는 호출됐다. 실행/회의 spy는 바이트 파싱 이전/이후 호출 경계만 검사하며 실제 manager 스키마·명령·모델·회의 시작 수용을 뜻하지 않는다. 실제 실행/회의 manager나 외부 모델은 생성/호출하지 않는다.

수정 후 손상7종·기존 잘못된 JSON·403/413 입력은 validation/edit/spy/변경통지0회이며 원래 보드/Directory/관측 session/사건을 유지한다. 유효한 분할 한글·emoji/U+FFFD 요청만 한 번 저장하거나 spy에 전달하고, 보드/노트의 유효 ASCII escape 재전송은 기존409로 추가 저장하지 않는다.409는 기존 에디터가 받은 뒤 거절하는 정상 JSON이며 미호출을 주장하지 않는다. 다른 프로젝트 기록·관측 상태와 SQLite integrity를 검사하고 입력 원본·실패/성공 DB·응답·콜백 수·cleanup을 고유 경로에 보존한다. 새4건과 기존 HTTP26건의30건 및 커밋 전 타입 검사를 통과했다.

서버는 시험 소유127.0.0.1 OS할당 포트만 쓰고 종료/listening=false를 기록한다. 실제 사용자 DB/운영 서버·설치 설정·새 접근 권한·외부 서비스는 사용/변경하지 않는다. 실제 브라우저/기기·IME/NVDA·원본 복구·전체 스키마·실제 실행/회의 lifecycle·실제 장애/병렬 부하/장시간·U009/U010/U019/U026/#167 전체 수용은 미완료이며 검토는 동일 에이전트의 별도 소스/시험 검토로 CI/외부 독립 승인과 구분한다.

### U009 미완성 UTF-8 행 수신 뒤 시험 소유 수집기 종료 표본

`tests/partial-owned-recovery.test.ts`와 `tests/fixtures/partial-owned.worker.ts`는 Codex/Claude 형식 합성 로그의 도구 결과를 한글 UTF-8 첫 바이트 뒤에서 끊고, 실제 Collector 자식의 한 차례 poll 완료를 확인한 뒤 그 자식 handle만 강제 종료한다. 나머지 바이트를 종료 직전(후속 poll 없음) 또는 종료 직후에 붙이는 4조합이다. 소유 nonce·PID·부모 PID·실행 파일·작업 경로를 확인하며 임시 SQLite와 원본 바이트, 종료 전 DB/WAL/SHM 사본 및 실패 기록을 보존한다.

종료 전에는 시작·도구 요청 2건만 저장되고, 회복 뒤 완성된 실패 결과가 정확히 한 번 추가되는 독립 기대 목록을 검사한다. 최초 수신 사건의 키·시각·출처·복원 표식을 보존하고 완성 행의 원래 byte offset, History/인계·정제 canary, 수동 카드/노트, 재조회·재시작 중복 억제와 과거 주의 알림 억제를 대조한다. 현재 종료나 업무 완료를 추정하지 않는다.

이는 시험 소유 프로세스 4건의 제한된 실제 종료 표본이며 실제 공급자/runtime rotation·전원/디스크/망 장애·동시 writer·장시간·10/30명·브라우저/실기기 수용이나 전체 U009/#167 gate 완료를 뜻하지 않는다. 제품 코드·수집 정책·API·저장은 변경하지 않는다.

### U009 두 사건 writer의 사전 확인 교차 실행 표본

`tests/event-writer-race.test.ts`와 `tests/fixtures/event-writer.worker.ts`는 별도 Node 프로세스/SQLite 연결 두 개가 동일 사건 키의 부재를 확인한 뒤 `Store.append`의 첫 BEGIN 직전에 대기하도록 한다. 시험 부모는 두 checkpoint의 소유 nonce·PID·실행 경로와 빈 사건/세션, 열린 트랜잭션 부재를 확인하고 commit 순서를 통제해 해제한다. 실제 생산 트랜잭션·키 소유권 재검사·rollback을 사용하며 제품 코드는 변경하지 않는다.

3표본은 같은 세션/같은 의미 중복, 같은 세션 결과 정정, 다른 세션의 사건 키 충돌이다. 중복은 최초 행/투영을 그대로 유지한다. 정정은 기존 정책대로 seq·최초 observedAt/historical을 유지하고 정정된 값과 출처 파일/offset을 채택한다. 다른 소유자는 초기 실패 때 최초 행·투영을 보존하고 트랜잭션을 닫으며 명시적 재시도에서 별도 키로 저장한다. 재호출·DB 재개방 뒤 중복 억제, 수동 보드/직원 자료, History/인계 canary와 원본 fixture를 검사한다.

이는 3건의 결정적 preflight 교차 실행이며 동시 commit/대규모 병렬 부하·실제 Collector/Hook/공급자 전체 경로·물리 장애·장시간·브라우저/실기기·전체 U009/#167 gate 완료를 증명하지 않는다. 시험 소유 자식은 정상 종료하고 DB·checkpoint·실패 기록을 보존한다.

### U010 표시용 파일 대상·웹 제목의 공통 비밀 정제

`server/work-detail.ts`의 표시 문자열은 잘라내기 전에 기존 `progressText`의 공통 자격증명 정제를 재사용한다. 기존 sk/Bearer 외 GitHub·Slack·AWS 형식, key/value와 ASCII 자격증명을 나누는 보이지 않는 문자 표본을 표시 이름·제목에서 가린다. 기존 공통 정제 본문을 `redactPublicText`로 분리하되 진행 표시의 수집/출력 길이 제한은 유지한다. 정규화된 http(s) URL 자체가 길이 자르기 없는 같은 정책에서 바뀌는 경우에는 가린 문자열을 실제 링크로 바꾸지 않고 대상 제공을 중단한다. 기존 사용자 정보 URL 거절·query/hash 제거와 정상 Unicode/경로 표시를 유지한다. 파일·웹 접근, 새 DTO/API/DB 또는 권한 변경은 없다.

`tests/target-redaction.test.ts`는 합성 형식 6개 표시 문자열·5개 URL 링크·일반 호환/길이 경계 3건과 Codex/Claude 합성 로그→Collector→임시 SQLite→공개 snapshot/History/인계 2건을 검사한다. 원본 로그 바이트와 이전 사건/수동 기록, 호출 ID·phase·activity와 재시작 중복 억제를 보존한다. 수정 전 14건 중 정상 호환 1건만 통과하고 13건이 가림/차단 기대를 충족하지 못했으며 실패 DB를 보존한다.

현재 공통 정책이 인식하는 패턴에 한정하며 모든 비밀·URL 인코딩/난독화·기존 DB 자동 복구를 보장하지 않는다. 기존 저장 자료의 모든 표시 경계 정비, 실제 브라우저/클립보드·공급자/기기·장시간과 전체 U010/#167 수용은 미완료다.

추가 검토에서 초기 후보의 표시용 2,000자 제한이 정상 긴 URL을 거절하는 호환성 문제를 재현했다. 초기 후보·검증은 보존하고 정제 본문과 표시 자르기를 분리했다. 2,048자 ASCII·확장 인코딩된 정상 Unicode URL과 표시 길이 뒤 자격증명 차단을 별도 검증한다. 이 보정은 비밀 패턴을 새로 추가하지 않는다.

### U009/U001 선택적 CLI 버전 타입의 수집 중단 방지

`server/collector.ts`의 초기 세션 투영은 `cli_version`이 비어 있지 않은 문자열일 때만 로그에 보고된 값으로 채택한다. 다른 타입·누락·빈 값은 기존 `미제공`으로 표시한다. 배열·객체를 문자열로 강제 변환하지 않아 가짜 버전 표기와 호출 불가능한 `toString` 객체의 변환 예외가 형제 세션 수집을 중단시키는 문제를 막는다. 정상 문자열은 그대로 유지하며 설치 버전 진위를 인증하지 않는다.

`tests/version-metadata.test.ts`는 숫자·배열·일반 객체·호출 불가능한 toString·null·누락·빈 문자열·정상 문자열 8표본을 최신 mtime의 대상 로그와 정상 형제 로그로 구성한다. 수정 전 4표본 실패를 보존하고, 수정 후 두 세션의 4개 정상 사건·출처·과거 표식, 건강도, History/인계, 수동 보드/Directory 및 재시작 중복 억제·원본 바이트를 대조한다. 실제 공급자나 실행 도구를 호출하지 않는다.

기존 DB의 잘못 변환된 버전 자동 복구·버전 문자열의 진위/모든 메타데이터 스키마 검증·실제 공급자/브라우저/기기·장시간 및 전체 U001/U004/U009/#167 수용은 미완료다. 이 수정은 초기 버전 조건 한 표현식이며 routing·일반 사건 시각·reducer·DB/API를 바꾸지 않는다.

### U009 공급자 정규화와 프로젝트별 수집 상한 일치

`server/collector.ts`의 상한 key와 이후 세션/출처 처리는 같은 기존 공급자 판별(`claude`이면 Claude, 그 외 기존 Codex fallback)을 재사용한다. 원본 `provider` 값의 문자열 변환으로 임의 문자열마다 별도 상한이 생기거나 호출 불가능한 toString 객체가 전체 discovery를 중단하지 않는다. 새 공급자 지원을 추가하거나 현재 fallback·상한 값·세션 선택 순서를 바꾸지 않는다.

`tests/provider-quota.test.ts`는 legacy 누락·명시적 Codex·임의 문자열·비문자열·호출 불가능한 toString의 5표본을 사용한다. 각 fixture는 한 프로젝트 Codex 5개·Claude 3개와 다른 프로젝트 Codex 1개 합성 로그를 두고 기존 공급자별/프로젝트별 상한을 2로 설정한다. 정상 기대는 최근 Codex 2개·Claude 2개와 다른 프로젝트 1개, 총 5세션/10사건이다. 수정 전 3표본 실패를 보존하고 source·과거 표식·History/인계·다른 프로젝트 분리·수동 자료·재시작 중복 억제·원본 바이트를 검사한다. 실제 공급자나 모델을 호출하지 않는다.

이는 제한된 선택/수집 상한 회귀이며 성능·10/30명/장시간·전체 Collector/Hook 동시성·실제 공급자/runtime·브라우저/기기 수용을 증명하지 않는다. 기존 DB 초과/잘못 분류 자료를 삭제·복구하지 않고 공급자 진위나 전체 메타데이터 스키마를 인증하지 않는다. 전체 U001/U009/#167 gate는 미완료다.

### U009/U020 동일 공개 ID의 혼합 공급자 출처 미확인 처리

`server/collector.ts`는 같은 공개 세션 ID 그룹에서 기존 공급자 판별 결과가 두 종류이면 공급자를 임의로 선택하지 않는다. 해당 그룹만 현재 선택/수집에서 제외하고 기존 discovery 건강도 오류와 고정 문구로 모호함을 알린다. 정상 그룹의 수집·공급자별 상한과 동일 공급자의 재개 파일 결합은 유지한다. 캐시/DB의 기존 세션과 사건을 삭제·재작성하지 않는다.

`tests/provider-collision.test.ts`는 신규/기존 캐시 × Codex/Claude 최신 mtime × 같은/다른 프로젝트의 8조합이다. 정상 Codex/Claude 세션은 계속 수집하고 모호 그룹의 신규 쓰기는 막으며 기존 세션/사건 원본을 보존한다. 임시 충돌 원본은 삭제하지 않고 검증한 fixture 내부 보관 경로로 옮긴 뒤 명시적 재탐색으로 정상 Claude 연결·History/인계·프로젝트 분리와 출처/과거 표식·중복 억제를 확인한다. 수정 전 8조합의 실패 DB와 원본을 보존한다.

이 표본은 공급자 진위·전체 ID 스키마를 인증하거나 과거 잘못 결합된 DB를 복구하지 않는다. 충돌 중에도 History는 이전에 저장된 근거를 보존하며 현재 선택의 확정과 구분한다. 실제 공급자/runtime·Hook 전체 조합·브라우저/기기·동시 부하·장시간과 전체 U001/U009/U020/#167 gate는 미완료다. 새 API/DTO/DB/권한은 추가하지 않는다.

### U009 수동 save의 선택적 기록 ID 타입 보호

`server/board.ts`의 task.save/collaboration.save와 `server/directory.ts`의 employee.save/note.save는 선택적 data.id가 생략 또는 문자열일 때만 기존 생성/편집 경로로 진행한다. null·false·0을 ID 없음으로 해석해 새 기록·revision·알림을 만들지 않고 기존 JSON 400 오류로 거절한다. 기존 빈 문자열 신규 생성, 정상 문자열 편집, 검토 no-op과 선행 revision/generation 409 검사는 유지한다. ID 문자열의 내용·의도/진위를 인증하거나 전역 중복 방지를 추가하지 않는다.

`tests/manual-request-id.test.ts`는 실제 loopback HTTP→수동 편집기→임시 SQLite의 4경로에서 잘못된 JSON ID 9타입(총 36조합)을 검증한다. 거절 중 board/Directory·세션·관측 사건·revision·알림·트랜잭션 상태를 보존하고, 생략/빈 ID 생성·기존 편집·검토 no-op·stale409와 다른 프로젝트 원본을 대조한다. 수정 전 첫 null 요청이 각 경로에서 실제 신규 기록을 만든 4실패와 DB/요청을 보존한다. 실행·회의·외부 서비스는 호출하지 않는다.

기존 잘못 생성된 기록의 복구, 요청 의도/내용 진위·idempotency, 실제 브라우저 초안·키보드/스크린리더·기기·망/저장 장애·장시간 및 전체 U009/U019/U026/#167 수용은 미완료다. 새 API/DTO/DB/권한 변경은 없다.

### U009/U013 잘못된 산출물 입력의 암묵적 표기 제거 방지

`server/board.ts`의 task.save는 선택적 data.artifact가 생략 또는 비배열 객체일 때만 기존 경로로 진행한다. null·false·0·빈 문자열 등 잘못된 타입을 제거 의도로 해석하지 않고 기존 JSON400으로 거절한다. 객체의 id/name/version은 기존 검사를 계속 사용한다. 정상 객체 교체와 기존 UI의 생략값 제거 방식, 검토 연결의 과거 산출물 표기·명시적 종료/no-op 및 revision409를 유지한다. 기존 산출물 표기나 검토를 자동 복구·승인하지 않는다.

`tests/artifact-input.test.ts`는 실제 loopback HTTP→편집기→임시 SQLite에서 산출물 표기가 있는/없는 2표본과 잘못된 입력 12종(총24조합)을 검사한다. 수정 전 null 요청이 표기를 지우거나 불필요한 revision/알림을 만든 2실패 DB·원본 요청을 보존한다. 정상 교체/제거·산출물 없는 신규 작업, 기존 산출물 참조를 유지한 수동 검토 종료/no-op·stale409·다른 프로젝트·Directory·관측 세션/사건·알림 불변을 대조한다. 파일 존재·내용·권리·검증 완료는 추정하지 않는다.

선택적 필드 생략의 기존 의미는 제거이며 요청 의도/진위를 인증하지 않는다. 기존 잘못 제거된 표기 복구·전역 idempotency·실제 브라우저 초안/키보드/기기·장시간 및 전체 U009/U013/U026/#167 수용은 미완료다. 새 API/DTO/DB/권한 또는 실제 파일/외부 서비스 접근은 추가하지 않는다.

## U009/U019 수동 노트의 손상된 직원 분류 입력

`note.save`의 선택적 `employeeId`에서 null·false·0을 분류 해제로 저장하던 유실을 격리 HTTP/SQLite 기준 시험 두 건으로 재현했다. 명시된 비문자열은 저장·revision 증가·변경 알림 전에 기존 JSON 400으로 거절한다. 정상 문자열은 기존 직원 조회를 따르고 없는 문자열은 기존 404를 유지한다. 빈 문자열과 필드 생략은 기존 폼의 프로젝트 공통 분류 해제 방식으로 유지한다.

`tests/note-employee-input.test.ts`는 기존 분류 유무, 생성·수정 각각의 잘못된 값, 정상 분류 변경·빈 문자열/생략 해제·생성과 오래된 revision 409, 타 프로젝트 노트·직원/세션 연결·보드·관측 원본 보존을 검증한다. 실패 DB와 요청·응답 사본은 실행별 임시 경로에 보존한다. 직원 분류는 수동 표기이며 실제 경험·작업·완료나 권한을 인증하지 않는다.

기존에 잃은 분류 복구, 전체 손상 자료·실제 장애·브라우저 초안/보조기술·실기기·장시간과 전체 U009/U019 및 #167 수용은 미완료다. 새 API·저장소·검색 범위·외부 연결은 추가하지 않는다.

## U023 프로젝트별 History 후보 색인

단일 프로젝트를 선택한 History는 `events_history_project_time`의 프로젝트·발생 시각·순번 색인 안에서 먼저 keyset 후보를 찾는다. 타 프로젝트 50,001건이 앞에 있어도 대상 125건(실패 필터 63건)이 기존 50건 페이지·10페이지 상한 안에서 도달한다. 전체 프로젝트는 기존 전역 시간 색인을 유지한다. 같은 프로젝트의 다른 세션·제외 종류는 여전히 후보 예산을 사용하므로 빈 구간과 다음 커서가 가능하다. 5,000 후보·512 KiB·기간·anchor·커서 만료/서명·정제·원래 복원/부분 표식은 유지한다. `coverage.scanned`는 이제 선택한 프로젝트 색인 안에서 검사한 후보 수이며 전체 저장 건수나 성능 지표가 아니다.

색인은 새/기존 DB에 추가하며 원본 행과 수동 보드·직원/노트·관측 상태를 다시 쓰지 않는다. 색인 디스크 공간과 쓰기/최초 시작 비용은 추가된다. 테스트는 기준 빈 페이지 재현, 같은 시각 순번·실패 필터·타 프로젝트 배제·정정/논리 제외·anchor 이후 추가·서버 재생성의 커서 거절·색인 없는 기존 DB 재열기의 원본 보존·색인 탐색 계획을 확인한다. 기존 바이트 제한과 빈 후보 구간 시험은 동일 프로젝트의 제외 대상 진행 기록으로 계속 검사한다.

대량 원본 import·보관/물리 삭제·브라우저 캐시/색인·전체 범위 session 전용 색인·일별 집계·실제 공급자·운영 DB 마이그레이션·성능/부하·실기기·장시간과 전체 U023/#167 수용은 미완료다. 실제 상태 재생이나 같은 파일/checkout 중복 판정은 추가하지 않는다.

## U021 명시적 로컬 DB의 저장 순번별 논리 재계산 CLI

원문 U021의 같은 투영 규칙 재생을 위한 첫 단위다. 기존 UI의 고정 근거 검토는 턴/호출 ID가 없어 상태를 계산하지 않는다. 새 로컬 CLI는 사용자가 명시한 DB·프로젝트·세션·공급자·포함 순번 범위만 읽어 기존 `reduce()`를 재사용한다. 사용자가 직접 지정한 파일의 로컬 권한으로 실행하며 앱 인증·원격 gateway 권한을 대체하거나 확대하지 않는다. 개발 검증은 임시 합성 DB만 사용했다.

예: `node node_modules/tsx/dist/cli.mjs scripts/replay-session.ts --db <명시적-로컬-DB> --project p --session s --provider codex --from-seq 1 --through-seq 13 --position 8`. 기본 DB·자동 파일 탐색은 없다. position은 이 범위의 기록을 몇 건 적용할지(0~건수) 지정하며 같은 범위의 더 작은 위치를 실행하면 처음부터 그 지점까지 다시 계산한다. 최초 기록은 명시적 turn.started와 유효 턴 ID여야 하며 도구 사건은 호출 ID도 필요하다. Codex rollout/Claude 출처가 일치해야 하고 permission/session 종료 Hook은 기존 reducer처럼 상태 변경 없는 관측으로 유지한다. source가 없거나 Work·usage/quota·기타 미지원 사건, 다른 프로젝트·중복/역순 순번/키·손상 값은 건너뛰거나 보정하지 않고 고정 오류로 거절한다.

최대1,000건·행64 KiB·합계4 MiB를 초과하면 잘라 계산하지 않는다. 읽기 전용 DatabaseSync를 사용하며 쓰기/마이그레이션하는 Store를 열지 않는다. DB 행·현재 세션·보드·노트·주의 원장·알림·실행을 바꾸지 않는다. API·UI·새 원격 공개·타이머·자동 도구 실행/외부 호출은 없다.

출력은 형식 버전1·투영 입력 지문·포함 순번/기록 시각 범위·위치·phase/activity·미해결 도구 수·기록 outcome·관측 command 단계·턴 ID 존재 여부·원래 복원 표식이다. 원문/진행/인자/목표/경로/이름/실제 호출·턴·사건 ID는 출력하지 않는다. 지문은 논리 투영에 사용한 허용 필드의 비교용 해시이며 원본 전체나 진위를 인증하지 않는다. 출력은 항상 부분 기록으로 표시한다. 첫 턴 이전은 미확인 baseline이며, 저장 순번은 인과 순서가 아니다. 누락·정정·같은 ID 재사용 때문에 실제 과거/현재 세션 상태를 인증할 수 없으며, 다른 저장 사본은 지문을 비교해야 한다. reducer 의미를 바꿀 때 재생 형식/계약 버전도 재검토한다.

실제 공급자·구형/손상 원본 복구·완전한 과거 snapshot/인과 대응·UI 시간축/자동 재생·다중 세션/다른 export·성능/실기기/NVDA·장시간·전체 U020/U021/#167 수용은 미완료다. 사건 당시 checkout/정규 파일 ID가 없어 U014 파일 중복/겹침 감지는 구현하지 않는다.

현재 공급자 형식 지원 한계: 이 CLI의 provider 플래그는 입력 출처 대조용이며 설치된 공급자 전체 지원을 뜻하지 않는다. 현 Claude 정규화기는 턴 ID를 보존하지 않으므로 실제 현재 Claude 기록은 엄격한 재생 조건에서 거절된다. Claude 분기 시험은 ID를 명시한 합성 투영만 검증한다. Codex도 턴 ID가 없는 구형/native 자료는 거절하며, 현 정규화기에 명시적 turn_id가 있는 합성 event_msg 경로의 수용만 별도로 확인했다. 공급자 호출이나 ID 추정·새 수집은 하지 않았다.

## U020 Claude 턴 근거 조사와 보관 호출 ID 대응 CLI

2026-11-03 [공식 Hooks 참조](https://code.claude.com/docs/en/hooks)는 prompt 식별자와 특정 사건의 turn 식별자를 구분하며, [공식 SDK 참조](https://code.claude.com/docs/en/agent-sdk/typescript)는 메시지 UUID·사용자 메시지 귀속·부모 도구 연결을 별도로 정의한다. 이것을 현 private transcript의 모든 요청/결과를 연결하는 동일 턴 ID 계약으로 확대하지 않는다. 현재 normalizeClaude/수집기는 같은 턴의 전체 명시적 연결을 보존하지 않으며, 이미 저장된 원본 축약 기록에도 이를 역산할 근거가 없다. 메시지 UUID·parentUuid·시각·직전 사용자 행·collector 해시를 턴 ID로 채우지 않는다. 향후 신규 수집 지원에는 설치 버전에 맞는 정제 fixture와 start/tool/result/end의 실제 귀속, 별도 Hook/SDK 표면·opt-in 계약이 필요하다. 기존 기록의 턴 ID 복구나 Claude 재생 지원은 여전히 미완료다.

대신 U020의 호출 ID·누락/중복 정합성 첫 단위로 `scripts/inspect-tool-pairs.ts`를 제공한다. 예: `node node_modules/tsx/dist/cli.mjs scripts/inspect-tool-pairs.ts --db <명시적-로컬-DB> --project p --session s --provider claude --from-seq 1 --through-seq 100`. 기존 readReplayRows의 명시 경로·단일 세션/순번·읽기 전용 DB·1,000건/행64 KiB/합계4 MiB 상한을 재사용한다. 기본 DB·자동 탐색·API/UI·수집·스키마 변경·새 외부 연결은 없다. 개발 시험은 임시 DB와 합성 공급자 형식만 사용한다.

같은 프로젝트/세션/출처 범위에서 기록된 toolId 문자열만 비교한다. 유일한 요청1건·결과1건은 같은 ID 표기 쌍으로 세고, 요청만·결과만·ID 미확인을 별도로 센다. 같은 ID의 중복 요청/결과, 명시적 턴 ID 충돌·손상은 모호 그룹으로 둔다. 턴 ID 부재를 채우지 않으며, 전체 턴 귀속은 항상 미평가다. 결과가 요청보다 앞선 저장 순번도 따로 세되 시각·인과 순서를 고치지 않는다. 결과 표식의 성공/실패/미확인은 해당 유일 표기 쌍의 기록 상태이며 실제 실행·업무 결과·복구 여부·성공률이 아니다. ID가 범위 밖에서 재사용됐는지도 알 수 없다. 모든 출력은 부분 범위다.

출력은 형식 버전·허용 투영 지문·순번/기록 시각 범위와 집계 숫자·고정 한계뿐이며 실제 ID·이름·경로·명령·본문·진행·인자를 노출하지 않는다. 중복 순번/사건 키·출처/프로젝트 불일치·손상 필수 메타데이터는 전체를 고정 오류로 거절한다. 누락/손상 호출 ID는 다른 문자열로 바꾸거나 연결하지 않고 미확인 행 수로만 남긴다. 같은 자료를 다시 읽으면 지문을 비교할 수 있지만 원본 전체·진위를 인증하지 않는다.

기존 Claude 저장 근거도 실제 호출 ID가 남아 있는 범위에서는 이 표기 대응을 검사할 수 있다. 이는 strict recordedReplay의 ID 요구를 완화하거나 실제 Claude 턴 재생을 가능하게 하지 않는다. 수집기·정규화기·기존 재생기/DB/관측·보드·노트·주의/알림·실행 상태는 바꾸지 않는다. 실제 공급자·원본/구형 자료 복구·완전한 인과/턴 대응·전체 기간 ID 유일성·성능·실기기·장시간 및 전체 U020/U021/#167 수용은 미완료다.

### U020 보관 호출의 수집 세대 대조 (#374, #335 후속)

새로 수신한 Codex·Claude 도구 요청과 결과에만 원본별 수집 세대 식별자를 붙인다. 파일을 다시 열어 수집기를 새로 만들거나 원본 교체·재작성 초기화가 성공하면 무작위 식별자를 새로 만든다. 같은 사건을 재분류할 때는 최초 저장값을 유지한다. 구형 사건과 과거 복원 자료에 소급해서 부여하지 않는다. 식별자는 로컬 사건에만 남고 snapshot·SSE·History·인계·분석 결과에 노출하지 않는다.

단일 세션 `inspect-tool-pairs` 출력 형식 2는 현재 읽은 범위의 같은 호출 ID에 손상된 세대 표식이나 서로 다른 세대가 있으면 묶음 전체를 모호로 센다. 세대 표식이 없으면 기존 문자열 대조는 유지하되 세대 일치는 미확인이다. 미확인 행 수에는 손상 행도 포함한다. 입력 지문에는 검증한 세대 또는 누락·손상 구분이 반영된다. 로컬 수동 비교도 이 판정을 적용해 모호한 호출을 대응 건수와 조건부 성공 비율에서 제외하고 결과 사건 자체는 UTC 밀도에 남긴다. 기간 밖 호출 재사용은 [U022의 세션별 문맥과 상한](HISTORY_REVIEW.md)을 따른다. 같은 세대 표식은 도구 실행·인과관계의 증명이 아니다.

## U018 중첩 등록 비Git 프로젝트의 실제 세션 귀속

Registry의 기존 비Git 경로 포함 매칭은 설정의 첫 프로젝트를 골라, 부모 폴더가 먼저 등록되면 명시적으로 등록한 하위 프로젝트의 Codex/Claude 세션까지 부모 층으로 보냈다. 비Git cwd는 realpath 기준으로 자신을 포함하는 등록·활성 비Git 루트 중 가장 구체적인 루트를 선택한다. 표시 이름·설정 나열 순서로 하위 프로젝트를 부모에 합치지 않는다. 필터 후보의 사본만 정렬하므로 프로젝트 표시 순서·설정 객체는 바꾸지 않는다.

Git common directory가 확인되는 cwd는 기존 Git 식별/linked worktree 묶기를 그대로 사용한다. 등록되지 않은 중첩 다른 저장소·이름만 비슷한 형제 경로·없는 경로를 새로 등록하거나 포함하지 않는다. 경로 별칭/junction은 기존 realpath 정책을 따른다. 하위 프로젝트 비활성화/재활성화 뒤 refresh 시 기존 캐시 초기화 규칙대로 부모 fallback/하위 귀속을 다시 계산한다. 같은 canonical 루트를 여러 ID로 등록한 동률은 기존 안정적인 설정 순서를 유지하며, 이것을 별도 사용자/머신 식별이나 접근권 인증으로 취급하지 않는다.

실제 Collector에서 두 공급자의 프로젝트 ID·층별 세션 수·일반 snapshot/JSON/SSE 및 기존 프로젝트 필터에 이 귀속이 반영된다. 기존 저장 이력·수동 보드/직원/노트를 옮기거나 재작성하지 않는다. 새 세션·사건의 귀속 개선이며 실제 실행·업무 완료·파일 소유권을 인증하지 않는다. 새 API/DB/설정·파일 탐색 범위·CLI·외부 연결은 없다.

합성 프로젝트/로그/임시 DB로 부모/하위 등록 순서, 같은 표시 이름, 직접·중첩·junction 경로, Git common-dir와 외부 worktree/중첩 미등록 Git 경계를 검증한다. JSON/SSE 전달·증분 결과·History·재시작 중복 억제 및 저장 원본 보존을 대조한다. 운영 프로젝트/실제 공급자·실기기·IME/NVDA·장시간·전체 U018/#167 수용은 미완료다.

## U009 10/30 합성 세션의 실제 관제 경로 정합성

원문 U009의 10/30명·지속 시험 중, `tests/multisession-observation.test.ts`는 사용자 자료와 분리된 임시 로그·SQLite·loopback 서버로 10세션(1프로젝트)과 30세션(3프로젝트)을 검증한다. 프로젝트마다 Codex 5·Claude 5의 같은 표시 이름을 사용하며, 정상 순서의 턴 시작과 4개 호출/결과를 역순 세션 순회로 추가한다. 공급자 파서나 reducer로 기대값을 만들지 않고 별도 원장으로 90/270건의 세션·프로젝트·종류·호출 ID·명시 결과를 대조한다.

Collector→SQLite→JSON/SSE→프로젝트별/전체 History 페이지→선택 100건 이하 인계와 수집기 재생성을 연결한다. 원래 수신/과거 출처 표식, 저장 중복 없음, 수동 보드/직원 기록 불변, prompt/출력 canary 미노출을 확인한다. 실패 root·로그·DB를 보존하며 소유 서버만 종료한다. 초기 fixture는 rollout 파일명 규칙과 JSON undefined 생략을 잘못 가정해 실패했고, 시험 입력/기대값을 수정했다.

이는 짧고 순차적인 합성 정합성 시험이다. 실제 공급자/runtime 연결·Hook 등록·외부 인증·물리 장애·동시 writer·성능/메모리 계측·8~24시간 지속·브라우저/실기기 수용을 증명하지 않는다. 사건의 임의 순서 교환 가능성이나 업무 완료도 주장하지 않는다. 기존 자료 복구·출처 권리·전체 U009 및 #167의 U008/U009/U011 gate는 미완료다. 새 API/DB/제품 동작 변경은 없다.

## U018 PC·모바일 세션 목록의 공급자 필터

`src/session-provider-filter.ts`와 `src/SessionProviderFilterControl.tsx`는 기존 프로젝트·자유 검색 조건 안의 세션 목록을 provider 필드의 정확한 값으로 좁힌다. 전체/Codex/Claude Code/ChatGPT Work 목록/공급자 미확인을 native select로 선택한다. 제목·요약·표시 이름으로 공급자를 추측하지 않으며 미제공·손상 필드는 특정 지원 공급자로 승격하지 않는다. 필터는 현재 탭 메모리이며 새로고침하면 전체로 돌아간다.

PC 목록과 모바일 직원 카드·더보기만 좁힌다. 기존 선택 상세·장면·카메라·프로젝트·검색어·주의 사건·보드/인계 초안은 자동 변경하지 않는다. 모바일의 선택 카드 우선 포함도 현재 목록 조건을 통과하는 카드에만 적용하며, 조건 밖의 상세는 유지하고 이를 설명한다. PC와 모바일의 필터 값은 공통 App 상태를 사용한다. 새 조회·API·저장·알림·전역 키 리스너·공급자 실행은 추가하지 않는다. 입력/단축키 정책·원래 선택 경로는 유지한다.

이는 관측 공급자 필드에 따른 목록 탐색이다. 실제 공급자 연결·설치 버전·프로세스 생존·실행·권리·업무 완료 인증이 아니며, 기존 자료 복구·머신 식별·지속 즐겨찾기·전체 U018, 실제 IME/NVDA·실기기·장시간 수용은 미완료다. 장면 전체나 모든 관제 패널을 공급자별로 격리하는 접근 제어도 아니다.


## U009 JSONL open 경계의 파일 식별 일치

`JsonlTailer.poll()`은 경로 stat 후 open 사이에 rename 교체가 발생하면 이전 파일 크기·세대와 새 파일 바이트를 섞을 수 있었다. 열린 핸들의 stat을 사용하여 식별·크기·읽기 대상을 맞춘다. 기존 LF/UTF-8·바이트 위치·초기 과거 범위·최대 읽기·재시도/정상 append 정책은 유지한다. 새 API·DB·파일 탐색·저장/알림 정책은 없다.

`tests/tailer-open-identity.test.ts`는 첫 읽기와 이미 읽은 세대에서 시험 소유 경로를 open 직전에 실제 rename 교체한다. 원본/교체 파일을 보존하고 첫 poll의 완전한 행·실제 핸들 세대·과거 표식·반복 poll 무중복·후속 append 수신을 대조한다. 패치 전 두 시험 모두 실패한 기록을 별도로 보존한다. 교체 시점 제어를 위한 open spy를 사용한 제한된 합성 시험이며 실제 공급자 rotation·임의 동시 writer·운영 장애·타 OS·성능·장시간·실기기나 전체 U009/#167 수용을 증명하지 않는다. 과거 저장 자료를 수정·복구하지 않는다.


## U009 탐색 메타데이터의 저장 후 표시

수집기는 새 세션과 프로젝트/checkout·공급자 귀속 변경을 `Store.save` 성공 후 메모리에 반영한다. 이전에는 메모리를 먼저 바꿔 SQLite 잠금으로 저장이 실패해도 화면이 미저장 귀속을 표시하고, 다음 탐색에서 변경이 없는 것으로 보아 재저장을 생략할 수 있었다. 실패 시 기존의 확정 사본/오류 경계를 유지하고 다음 탐색에서 동일 변경을 다시 저장한다. 새 세션의 저장 실패도 메모리에 남기지 않는다. 기존 DB·사건·상태 재계산·권한·API는 바꾸지 않는다.

`tests/discovery-commit-order.test.ts`는 Codex/Claude 합성 메타데이터와 별도 SQLite 연결의 실제 BEGIN IMMEDIATE 잠금으로 귀속 변경 4조합(같은 수집기 재시도/재기동)과 신규 발견 2건을 확인한다. 저장/표시 일치·정상 복귀·반복 중복 없음·원본/수동 보드/직원 기록/사건 수 불변·무결성을 대조하고 실패 DB와 로그를 보존한다. 패치 전 귀속 변경 4건 모두 실패했다. 제한된 제어 시험이며 실제 공급자·일반 동시 writer 부하·전원/디스크 장애·브라우저/실기기·장시간·과거 자료 복구·전체 U009/#167 수용은 미완료다. 저장 실패의 기존 고정 오류 문구는 변경하지 않는다.


## U015 새 검토 연결 초안의 자료·프로젝트·산출물 고정

새 검토 연결 폼은 입력과 대상 영수증을 제어 상태로 보관한다. 첫 입력 시 관찰 workspace와 전환 세대를 붙이고 선택 작업의 ID·프로젝트·개별 revision·산출물 ID/버전을 복사한다. 다른 프로젝트 보기, unknown/변경 workspace, A→B→A 복귀, 삭제/변경 작업·산출물, 다른 프로젝트/누락/중복/동일 참여자는 저장을 보류한다. 같은 자료의 단순 snapshot/보드 전체 revision 변경은 대상을 바꾸지 않는다. 대상은 명시 재선택으로만 새 버전을 채택하며 범위 전환 후에는 입력 버리고 새 연결 작성이 필요하다.

필터·범위·자료 갱신은 폼 DOM과 유형/메모/참여자/대상을 자동 초기화하지 않는다. 선택이 현재 목록 밖이어도 보존한 선택으로 표시한다. 유효하지 않은 forced submit도 POST를 보내지 않는다. 같은 폼은 최초 저장 시도 revision으로만 재시도한다. 응답 유실 뒤에는 원래 기준의 409로 대조하며 자동 재전송은 없다. 새 연결 작성은 기존처럼 명시적으로 입력과 기준을 버린다. 늦은 성공 응답이 범위/대상 변경 뒤 도착하면 입력을 유지하며, 이미 발생한 서버 commit 취소를 주장하지 않는다.

src/LinkCreateForm.tsx·link-draft-policy.ts·TaskBoard.tsx와 tests/link-draft-policy.test.ts, scripts/link-draft-scope-probe.ts·verify-link-draft-scope.js가 근거다. 별도 SQLite·random loopback·PC/모바일 브라우저로 제한 검증한다. 서버/API/DTO/DB 계약, 기존 연결 편집/삭제·작업 카드 폼은 이번 변경 대상이 아니다. workspaceRoot는 관찰 경계이며 host/DB 인증·관찰 이전 변경·실제 망/저장 장애·실기기·IME/NVDA·장시간·전체 U009/U015/#167 수용은 미완료다.


## U015 기존 검토 연결의 편집·삭제 맥락 보호

기존 편집은 연결 revision만 비교하고 삭제는 ID만 전송하므로 다른 자료 범위의 같은 ID, 변경된 산출물·참여자, 다른 프로젝트 보기의 초안을 구분하지 못했다. ReviewLinkRow는 열린 연결의 표시/수정 필드·관찰 workspace 세대·작업 개별 revision/프로젝트/산출물과 참여자 ID/공급자/프로젝트를 사본으로 보존한다. 순수 review-link-policy는 현재 받은 자료와 정확히 일치할 때만 저장·삭제를 허용한다. 범위 unknown/변경/왕복, 다른 보기·프로젝트/대상·참여자/연결 변경·누락·중복은 보류하며 강제 submit도 POST하지 않는다. 삭제 확인은 유효한 맥락에서만 기존 명시 확인을 사용한다.

입력 중 또는 요청 중인 연결은 고정되어 다른 프로젝트 보기나 삭제/범위 변경 뒤에도 원래 row·폼·상태·메모·표시 근거를 유지한다. 현재 목록의 동명/동일 ID 자료로 표기를 자동 교체하지 않는다. 유효한 현재 대상을 확인한 뒤 ‘내 입력을 버리고 현재 범위의 검토 연결 열기’를 명시 실행해야 새 맥락을 채택한다. 이전 버전의 링크를 새 현재 산출물과 대조할 수는 있지만 원래 링크 산출물 표기를 바꾸지는 않는다. 현재 연결이 없으면 ‘입력 버리고 닫기’는 화면 초안만 닫고 서버 변경을 보내지 않는다.

최초 mutation 시도 보드 revision을 유지하고 자동 재전송하지 않는다. ACK 유실·늦은 저장/삭제 성공은 원본 commit 여부와 화면 복구를 구분한다. 범위/대상 변경 뒤 성공 응답이 오면 초안을 유지하며 이미 처리된 서버 변경을 취소했다고 주장하지 않는다. 정상 같은 맥락의 명시 저장/삭제와 확인 취소는 유지한다.

근거 src/review-link-policy.ts·ReviewLinkRow.tsx·TaskBoard.tsx, tests/review-link-policy.test.ts 및 scripts/link-edit-scope-probe.ts·verify-link-edit-scope.js. 별도 SQLite·임의 loopback PC/모바일 제한 표본이며 실제 host/DB 인증·관찰 이전 전환·실제 망/저장 장애·전역 idempotency·unmount/새로고침 초안·실기기/IME/NVDA·장시간·전체 U009/U015/#167 gate는 미완료다. 서버/API/DTO/DB·작업 카드·새 연결 생성·운영은 변경하지 않는다.

산출물이 이미 제거된 작업도 현재 맥락을 명시 재열기하면 기존 서버 계약의 연결 종료/삭제를 계속 사용할 수 있다. 최초 대상의 산출물 제거는 먼저 보류하며, 원래 연결 산출물 표기는 자동 제거/갱신하지 않는다.

## #385 보안 경계 재검증 (U010, 2026-11-22)

검증 입력은 격리 임시 저장소·DB·random loopback 서버와 가짜 자격정보뿐이다. 실제 provider/model 호출, 운영 4310/4311·DB, OS 설정·Job Object는 사용하지 않는다. 아래는 도달시킨 표면의 검증이며 전체 snapshot의 모든 문자열에 대한 비밀 탐지나 외부 인증/암호화 인증이 아니다.

| 표면 | 재현된 문제와 현재 경계 | 근거 |
| --- | --- | --- |
| 로컬 수동 POST | `application/jsonx`가 작업 callback으로 진입했다. 이제 단일 Content-Type 필드, `application/json` 및 선택적 UTF-8 charset만 허용하며 중복/다중값/+json/unknown parameter·charset·control을 거절한다. Host/Origin/intent, fatal UTF-8, 각 기존 byte cap도 callback 전에 검사한다. | security-surface-matrix, 기존 http tests |
| HTTP/collector/startup 오류 | raw Error 메시지·원본 filename과 임의 `error.code`가 진단으로 나갔다. 고정 분류·원본 경로 SHA tag·known OS 코드와 SQLite primary만 남긴다. getter는 호출하지 않으며 registry JSON parse/migration 예외의 원문도 버린다. 공개 observer 오류는 기존 고정 문구를 유지한다. 실제 entry bootstrap 실패도 고정 startup code와 exit1로 처리하여 Node 기본 원문 stack을 출력하지 않는다. 정상 시작/종료와 실제 listen 후 주입 실패의 exit1·listener 종료를 별도로 확인했으며 static import/Node loader 실패를 모두 감싼다는 주장은 하지 않는다. | security-diagnostics, collector retry tests |
| 프로젝트 설정 → JSON/SSE → gateway | 설정의 unknown credentials/token이 projects spread로 공개됐다. Project 명시 primitive 및 string[] Work 매핑만 새 사본으로 보존하며 중첩 객체·unknown 필드는 제거한다. 기존 정상 경로/표시 이름은 명시 공개 메타데이터로 유지한다. | 실제 config/Collector/HTTP JSON·SSE 및 독립 remote-gateway JSON·SSE canary |
| source cwd/Git 메타데이터 | raw UNC/device/ADS/상대 cwd가 filesystem 함수에 도달했다. 순수 lexical 검사와 local ancestor lstat 뒤에만 해석한다. .git/commondir는 4KiB same-FD/UTF-8/안정성 검사로 읽고 대상도 다시 검사한다. raw cwd의 로컬 alias는 readlink target을 다시 lexical/ancestor 검사한 경우만 기존 canonical 관찰 매핑을 보존하며, Git 메타데이터 대상의 alias는 미확인으로 남긴다. | security-source-paths: FS fake로 거절 전 IO=0, 소유 local/Git relative pointer/junction fixture |
| 소유 실행 root | 일반 폴더의 수동 `.git` 포인터만으로 별도 worktree 승인이 가능했다. 이제 실제 Git dir≠common dir, exact toplevel, worktree-list 등록, 역방향 gitdir 연결을 확인한다. Git 읽기는 기존 격리 환경·timeout/output cap을 사용한다. | security-runroot 및 기존 execution tests: 정상 linked WT·위조·환경 주입, 실제 factory/provider 호출0 |

source grouping은 관찰 표시이며 실행 권한 인증이 아니다. mounted/network filesystem의 물리적 진위, 검사 후 교체되는 경로 전부, 다른 OS/사용자 권한을 인증하지 않는다. 명시 공개 이름·등록 경로에 사용자가 비밀을 직접 입력하는 경우까지 자동 DLP로 인증하지 않는다. native import는 #380의 별도 명시 CLI/FD/code-archive 계약을 유지하며 브라우저 cache는 #382의 opt-in·hash/allowlist·offline 계약을 따른다. 외부 서비스/ngrok의 실제 인증·TLS·토큰 발급 및 OS credential store 수용은 별도다.

U009의 8–24시간 실시간 수용은 이 유한 회귀와 구분한다. #332의 과거 35분/2시간35분 실패·모델 검증을 새 장시간 성공으로 재사용하지 않는다. #381 최종 기능 통합 및 새 소유 single-leaf harness의 실행/중단·기록·안전 검토 전에는 장시간 시험을 시작하지 않는다.

### #385 소유 single-leaf 짧은 실측 도구

`scripts/observation-soak.mjs --short --sessions=10|30 --milliseconds=...`는 250–60000ms만 받는다. 8시간 입력·다른 시나리오·중복 인자는 거절하며 장시간 실행 진입점은 없다. `observation-soak-fixture.ts`를 사전 번들링하고 esbuild 서비스를 종료한 뒤, 단일 Node 프로세스 안의 제한된 WorkerThread만 실행한다. worker의 JS child_process API는 거절하고 환경은 합성 HOME/TEMP만 전달한다. 보안 sandbox나 OS 전체 프로세스 트리 실측 인증을 뜻하지 않는다.

실제 Collector·Store·public snapshot boundary에 합성 Codex 10/30개를 연결한다. 매 cycle의 정확한 session/turn/event key 집합과 seq 단조 증가·중복 없음, 전용 fixture HTTP의 JSON/SSE baseline을 대조한다. 전용 transport는 제품 HTTP handler 전체와 다르며 제품 수동 쓰기/Origin/MIME 경계는 별도 보안 행렬로 검증한다. Claude·부분 JSONL·재시작·DB/망 실패 등의 전체 U009 조합이나 제품 FPS/F1·인과 지연 수용을 이 짧은 도구 하나로 인증하지 않는다.

main thread는 nonce가 맞는 소유 stop과 실제 IPC disconnect/heartbeat 유실, RSS·자기 run/전체 output 크기·무료 RAM/디스크·시스템 CPU·실시간 간격을 감시한다. 정상 stop은 collector/서버/DB를 닫은 drain과 worker exit를 기록한다. 응답하지 않는 합성 worker는 자기 WorkerThread만 terminate하며 PID kill·다른 프로세스·Job Object를 조작하지 않는다. V8 resourceLimits는 worker JS heap에 한정된다. 원 #332의 5% OS CPU·process512MiB/job640MiB commit 제한 및 Windows 실제 write-I/O counter는 미확인이다. 기존 하드 보호를 softstop으로 대체해 장시간 수용을 통과시키지 않는다.

각 UUID run 아래 frozen bundle SHA, build 후 source 파일 SHA 목록(소스/bundle 일치 인증으로 확대하지 않음), package/lock SHA·Node/esbuild/OS 버전, 실제 monotonic 경과·유한 표본·종료 사유·drain/exit/terminate 구분을 남긴다. 원문/실제 토큰·운영 DB는 입력하지 않는다. 실패한 사전 번들·런타임 시도 기록도 보존하며 자동 청소는 하지 않는다. 환경 의존 실제 검증은 `node --import tsx --test --test-concurrency=1 scripts/verify-observation-soak.ts`로 명시 실행한다. 일반 CI를 위해 자원 사전조건을 낮추거나 자원 미확인을 가용으로 해석하지 않는다.

실제 짧은 10/30 세션·협조 stop·무응답 thread 종료·IPC disconnect·잘못된 nonce 거절과 long 입력 거절을 확인했다. 수초 표본은 `longAcceptance:false`다. #381 통합·소유 단일 leaf의 OS 하드 보호 보존 안전성·controller 상실/native block 등 남은 장기 진입 조건을 충족하기 전에는 8–24시간 완료 체크를 올리지 않는다.

#381/#387 고정 의존 후보를 합친 표면도 따로 검증한다. cache-check/daily 두 POST의 단일 Content-Type·charset 검사까지 공통 게이트를 적용하고, 선언 실행 표면의 metadata-only 정제·session 갱신·JSON/SSE 공개 경계를 보존한다. 두 후보가 main에 확정되기 전의 검증을 main 통합 완료로 표시하지 않는다. 실제 소유 브라우저에서 11개 수동 POST의 MIME 3종·의도 누락 44개는 403/callback0, 정상 UTF-8 JSON 11개만 callback11을 확인했고 다른 소유 origin의 11개 요청도 callback 증가가 없었다. 합성 fixture·브라우저·포트는 검증 뒤 닫았다. 전체 수용은 최종 통합 head의 검증으로 구분한다.

### #402 개발 정적 파일 경계 후속

Vite의 등록 string/regex alias도 실제 정적 fallback의 prefix 의미에 맞춰 결과 경로를 다시 검사한다. 내부 `/@fs/` client alias는 같은 root 안에서만 허용하며, customResolver·외부 root·비공개 대상으로 우회하는 alias는 거절한다. Vite 기본 client를 처음 잘못 차단한 7개 빈 화면 실패 기록과 수정 후 7개 정상 렌더 기록을 분리했다.

Windows 예약명은 기존 관찰/명시 파일 선택 경계처럼 CONIN$/CONOUT$/CLOCK$·COM/LPT의 상첨자¹²³와 Unicode 제어/서식 문자도 URL 단계에서 거절한다. 새 장치명 반례는 순수 문자열 함수만 검사했으며 실제 장치 경로를 요청하거나 열지 않았다. 이 검토 보완 전 cbc8bb2 전체 실행은 중단 기록으로 남기고 새 head의 검증과 합산하지 않는다.

격리된 가짜 root의 실제 Vite 7.3.7→Office HTTP 경로에서 `config/projects.json`, `config/execution.local.json`, `.office/private-canary.json`이 HTTP 200으로 가짜 canary를 반환했다. 운영 파일·실제 자격정보 유출을 관측했다는 뜻은 아니다. #385의 JSON/SSE 필드 정제와 별개로 발견한 정적 파일 표면이다.

이제 원시 URL의 인코딩·구분자·dot traversal·장치/ADS·숨김/설정/작업 산출물 경로를 공통 순수 함수로 먼저 거절한다. Office HTTP는 Vite의 신뢰 root 안의 프런트엔드 `src/shared/node_modules`, 기존 HTML 7개, 명시 `scripts/room-studies-v2-layout.ts` 재export와 public 정적 파일만 전달한다. Vite public 우선 경로와 source 경로의 각 구성 요소를 lstat하여 symlink/junction을 따라가지 않는다. `@fs`도 같은 root·용도·별칭 검사를 거치며 외부 root를 열지 않는다. standalone design Vite에도 같은 middleware plugin을 적용하고 Vite fs.strict/deny를 함께 유지한다. production dist 정적 파일도 별칭을 거절한다. 원격 gateway는 비공개 lexical 경로를 upstream 호출 전에 거절하고, 실제 파일 별칭 경계는 로컬 서버가 담당한다.

소유 가짜 config/public/src/dist junction, raw/encoded/case/query/raw/import·GET/HEAD 반례와 정상 정적 파일, 독립 Vite, gateway upstream0을 회귀로 확인한다. 실제 합성 API fixture의 Chromium에서 기존 7개 HTML 진입점과 개발 모듈이 렌더되는지 확인했다. 이는 전체 화면/물리 기기/모든 자산의 시각 수용은 아니다. URL 검사와 Vite의 파일 읽기 사이에 동시 교체되는 filesystem 전체의 same-FD 인증이나 신뢰 root의 운영체제 권한 인증으로 확대하지 않는다. frontend로 명시 공개하는 소스/자산에 비밀을 직접 넣는 경우까지 자동 DLP로 보장하지 않는다.

기존 원격 installer는 entry만 설치 폴더 루트에 복사하여 이미 필요한 `../shared` 모듈을 신선한 가짜 설치에서 찾지 못했다. 이제 고정 7파일 closure를 설치 폴더 내부의 scripts/shared에 복사하고 run 경로를 맞춘다. 복사 대상의 기존 reparse alias는 거절한다. 가짜 폴더에서 이전 배치의 ERR_MODULE_NOT_FOUND와 새 배치의 실제 module import를 대조했으며 실제 installer·ngrok·로그인 작업·ACL·자격정보는 실행하거나 변경하지 않았다.
## U009 #394 소유 native controller의 설계·컴파일·순수 모델 검토

이 절은 #332의 후속 검토물이다. `scripts/soak-owned-native.cs`의 실행 진입점은 `--models`와 `--plan`뿐이며 native/PID/Job명/장시간 인자는 거절한다. `scripts/compile-soak-owned-model.mjs`는 고정된 기존 Windows x64 csc로 격리 UUID 아래 소스 사본과 EXE를 만들고 선택적으로 순수 모델만 실행한다. 실제 Job 생성·편입·resume·종료, Node fixture 생성과 8시간 실행 경로는 열지 않는다. csc/모델 프로세스는 검증 setup이고 장시간 runtime의 자원 수용이나 설치·권리 보장이 아니다.

| 후보 | 모델의 보호 집합과 실패 판정 |
| --- | --- |
| A: child-only private Job | native launcher가 밖에 있으므로 원래 supervisor+child의 합산 5% CPU/job640MiB와 같지 않다. CreateProcess 뒤 편입/resume 전 launcher 상실은 suspended orphan 가능이다. 이 차이를 성공으로 숨기지 않는다. |
| B: fresh native self controller | 현재 EXE와 자기 코드 assembly의 신원, 기존 Job 없음, 새 unnamed Job의 완전한 empty census와 비상속 handle provenance를 먼저 요구한다. 자기1·한도 readback 뒤 Node가 같은 Job을 생성 시 상속하여 자기+retained child2가 되는 모델이다. 이 후보는 ActiveProcessLimit2이며 새 직접 Node 생성1회다. |
| caller 분류 | 기존 App/PTY 전송호스트는 조작하지 않는다. 이번 fixture용으로 새 전용 helper를 만들고 보호 집합 밖에 두면 합산 budget 보존 미확인으로 입장을 거절한다. 실제 호출 chain의 분류는 모델의 입력 가정이며 이 PC에서 확인된 소유 인증이 아니다. |

B의 기본 flags는 `0x308`, CPU flags5/rate500·process512MiB/job640MiB·active2를 정확히 대조한다. 자기만 있는 새 private Job의 owner-only 증명이 성립할 때의 last-close arm 후보만 모델로 분리한다. flags가 적용된 뒤 readback이 실패할 수도 있으므로 prototype은 `mayHaveKillOnClose`를 보수적으로 남기고 단순 unarmed close를 허용하지 않는다. 공유 PolicyLifecycle은 fresh empty base1회 → self 편입1회 → arm1회 → Node 예약1회만 허용한다. generic 정책 setter는 private 적용 함수로 내렸으며 armed→unarmed, 실패한 arm의 재시도, Node 생성 후 정책 재설정을 같은 lifecycle 반례로 거절한다. arm 뒤 미확인 member가 관측되면 exit/CloseHandle도 그 member에 영향을 줄 수 있는 반례로 남기며 안전한 정리 성공으로 세지 않는다. 자기 Job close는 자기 종료까지 포함하므로 실제 runtime이 구현된다면 child drain·동일 HANDLE wait와 결과 flush 뒤 최종 단계여야 한다.

모델은 caller loss, native controller loss, 동시 상실과 살아 있는 controller의 native block을 구분한다. caller가 사라졌다고 아직 살아 있는 controller의 Job HANDLE이 자동으로 닫혔다고 가정하지 않는다. last-close에 의한 정리 기대도 이미 관측된 wait-signaled와 다르다. 실제 종료는 같은 retained HANDLE의 wait 확인 전까지 미확인이다. 시작 전 lease·ready deadline, nonce/sequence 재생 거절, sticky stop, 각 API/한도/readback/census 경계 실패, resume 이전 count1, 종료 전 close 금지와 closed capability 재사용 금지를 순수 모델로 대조한다.

최초 compile의 System.Core 참조 누락과 모델의 last-close 기대/이미 종료 확인 혼동 실패는 각 run에 보존했다. 수정된 코드의 순수 lifecycle 모델301개·assertion1922개(permit의 256개 필수조건 조합 포함) 및 실제 컴파일/plan/금지 인자 회귀3개가 통과했다. 원 #332의 과거268/168 모델 수를 합산하거나 실제 OS 수용으로 재사용하지 않는다. 여기의 Native interop prototype은 컴파일 검토 대상이며 모델과 별도다. live IPC/stdio의 명시 HANDLE_LIST, frozen runtime/실행 파일 pin, 소유 chain, terminal-close 동작은 runtime에 통합되지 않았고 plan의 미확인 목록에 남아 있다. prototype의 직접 Resume API는 제거했다. VerifiedResumePermit의 grant/일회 consume은 같은 owner/child reference와 현재 census·membership·정확한 policy readback·lease/sticky stop·열린 capability·확인된 running 상태를 다시 묶는다. WAIT_FAILED/unknown은 running이 아니며 grant 뒤 census 변경이나 실패한 permit의 재생도 거절한다. 이 capability 구조는 순수 모델 반례와 reflection 검사를 통과했지만 실제 kernel에서의 집행은 검증하지 않았다. 컴파일 성공이 live runtime의 구현/안전 완료를 뜻하지 않는다.

각 `output/owned-soak-model-394/<UUID>/receipt.json`은 실제 명시 csc 경로·version/SHA, 동결 C# 사본 SHA·생성 EXE SHA, Node/OS/CLR와 model-only 결과를 구분한다. 소스/컴파일 결과의 연결은 해당 setup의 기록이며 모든 툴체인/서명/권리·원자적 source-to-binary 인증이 아니다. 실제 native 모드는 없고 `actualJobAcceptance:false`, `longAcceptance:false`를 유지한다.

원 #332의 hard/soft 수치를 임의로 낮추지 않는다. 합산 RSS384MiB, active512MiB/root1536MiB, stdout16MiB, 실제 누적 write8GiB·1MiB/s 초과10초, 시작 RAM6GiB·4GiB 미만10초, C free30GiB/F20GiB·C 시작 대비4GiB 감소, 시스템 CPU80%60초 등은 실제 runtime 측정/미확인 fail-close가 따로 필요하다. 특히 현 short 도구의 write 숫자는 Windows IO 실측/집행이 아니며 native prototype 선언만으로 이를 완료하지 않는다. root의 2026-11-22 C free33.10GiB/F248.67GiB 표본은 여유가 작고 새 장기 실행의 가용성 증거가 아니다. 보존 자료·다른 세션·사용자 cache를 지우지 않으며 실제 진입 전 다시 측정한다.

[Microsoft Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)의 상속·마지막 HANDLE 수명과 [TerminateProcess](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-terminateprocess)의 비동기 종료 구분을 따른다. [Chen의 생성/편입 경계 설명](https://devblogs.microsoft.com/oldnewthing/20230209-00/?p=107812%2F)은 설계 참고이며 모든 중간 kernel 실패의 원자성 보장으로 확대하지 않는다. root의 코드·모델·한도 보존 재검토 뒤에만 별도 소유 짧은 OS 검증 여부를 판단하고, 실제 8–24시간 수용은 최종 기능 통합·안전성 입증 뒤에만 별도로 진행한다.

## U009 #503 native 배선과 진입 검사

2026-11-24 새 전용 작업의 후속이다. #394의 모델 전용 Main에 frozen controller–Node 배선을 추가하되 기존 모델 결과를 실제 Windows 집행 결과로 바꾸지 않는다. `node scripts/soak-native-owner.mjs --plan`은 실행하지 않는다. `--prepare --sessions=10|30 --milliseconds=<기간>`은 Git 밖 소유 root/UUID에 선택 source/lock SHA·동결 Node EXE/fixture bundle/controller EXE·컴파일 receipt 연결을 남긴다. 기본 소유 root는 `F:/YBH-Owned-Soak-503`이며 `--root-drive=D`를 지정하면 `D:/YBH-Owned-Soak-503`을 사용한다. 준비한 UUID를 admission에서 읽을 때도 같은 드라이브를 지정한다. 명시값은 영문 드라이브 문자 한 글자만 받으며 C, Windows 시스템 드라이브, 기본 체크아웃 드라이브는 거절한다. 시작 시 C 여유 30GiB·소유 root 드라이브 여유 20GiB·가용 RAM 6GiB 이상을 요구한다. 런타임 디스크 감시는 같은 두 드라이브 기준을 적용하고 C 여유가 시작 대비 4GiB 넘게 줄면 중단한다. 각 run의 owner marker와 Git 밖 검사를 선행하고 TEMP/TMP는 해당 자식의 소유 경로에만 설정한다. esbuild/csc는 setup에만 실행하고 runtime에는 Node leaf 하나만 생성한다. DLL 전체·설치/권리·원자적 툴체인 인증은 아니다.

native config는 nonce, 동결 Node/worker/controller/leaf 설정의 SHA와 기간을 묶는다. native는 해당 파일을 읽기 공유로 잠근 채 검사하며 상속 Job 존재/unknown이면 새 Job 생성 전에 거절한다. 새 unnamed Job의 empty→self-only→self+retained Node census, 정확한 hard policy readback과 일회 resume permit, 명시 stdio HANDLE_LIST, 단조 owner lease·sticky STOP, retained process HANDLE wait와 결과 flush, self-only terminal close를 배선한다. 미확인 구성원/종료는 fail-quarantine이며 PID 재취득·기존 Job/부모 App/PTY 조작·breakaway는 없다. [Microsoft Job 계약](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)과 [HANDLE_LIST 계약](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-updateprocthreadattribute)을 따른다.

새 `soak-native-fixture.ts`는 기존 실제 Collector/임시 SQLite/공개 snapshot boundary와 전용 loopback JSON/SSE의 합성 10/30세션 흐름을 사용한다. 5초 cadence, cycle별 정확한 session/turn 집합과 증가 seq를 검사하여 all-run Set의 무제한 메모리 증가를 피한다. 실제 provider·제품 HTTP handler 전체·모든 복구 조합을 새로 검증하는 도구는 아니다. native가 원 #332의 hard CPU/commit/active2 및 RSS·Windows 실제 누적 write/rate·RAM/디스크·시스템 CPU·output 한도를 측정하고 unknown은 중단한다. 선언/컴파일만으로 이 집행을 수용하지 않는다.

`--admission=<준비 UUID>`는 동결 파일·자기 image·현재 자기 Job 소속·시작 자원만 읽으며 Job 생성/정책/assign/Node 생성은0이다. 후속 검토에서 새 Node owner helper를 보호 집합 밖에 두고 heartbeat를 보내는 것은 원 caller 분류를 증명하지 못함을 확인했다. 따라서 owner `--execute`와 native EXE `--run`은 모두 `caller-provenance-unverified`로 Job 호출 전에 거절한다. 내부 runtime 배선과 공개 실행 허용은 별개이며 새 helper를 기존 App/PTY라고 이름만 바꾸지 않는다. 8–24시간 준비 기간을 모델/짧은 성공으로 승격하지 않으며 caller 입장·native/controller-loss·native-block 실제 검증 행렬 전에는 단기/장기 Job 실행을 열지 않는다. 특히 startup arm→CreateProcess→resume 구간의 native block과 controller 정지 시 전체 정리 수용은 남아 있다. CPU/commit/RSS 한도를 낮추거나 사용자 자료를 정리해 이 gate를 우회하지 않는다. 운영4310/4311·운영 DB·사용자 세션·전원/가상화 설정은 변경하지 않는다.

2026-11-24 23:36 KST의 별도 실제 admission run `fa54324d-2059-490a-af53-e7a937ef92d8`은611ms/exit0으로 자기 Job membership `present`, reason `inherited-job-refused`, safeToMutate:false·nativeJobCalls0·nativeProcessCreates0을 기록했다. 준비 시 C35,186,663,424bytes/F250,250,985,472bytes/가용RAM17,237,295,104bytes는 시작 기준을 넘었다. 동결 controller SHA `3f7994b0b241c79b927a3eebda7fd32edc5288d681d1e73af5cbb2145d9af60c`와 worker SHA `e603b2ac0847b25130285c6bf3dceee95c222a860d83a78c838544412db74e3d`는 run의 prepared/compile receipt에 연결된다. 당시 소스는 이 문서의 후속 문구 수정과 구분한다. 이는 자기 소속 읽기만의 실제 OS 결과이고 Job 정책 집행/Node fixture/안전 종료·장시간 성공은0회다. 같은 상속 조건을 반복 조회하거나 breakaway/ancestor Job 변경으로 우회하지 않는다.

통합 source `eb74be9`와 체크리스트 문장부호 수정 상태에서 관련4파일15개, 타입검사·production build47.91초, 문서899개/로컬링크2408개·대장88/체크35·diff 검사를 통과했다. native 컴파일/순수 모델은301개/1927 assertion이며 모델만으로 OS 입장을 열지 않는다. TEMP/TMP는 marker가 있고 Git 밖임을 확인한 새 F 폴더를 해당 process에만 지정했다. 이 후속 결과 문단은 문서만의 변경이다. 이전 전체2199/1 및 실패파일 재검사 이력을 새 전수 통과로 치환하지 않았고 UI/실기 재촬영·운영 재시작은0이다. Android 약관 승인·SDK 설치·WHPX/실제 OS·PWA 추가 검증과 원 실기 수용은 별도 잔여다. 원래 부분33개는31완료/2부분을 유지한다.

2026-11-25 후속은 startup과 결과 저장의 watchdog 공백을 보강했다. STOP·lease 만료는 `ResumeThread` 호출 중 보유한 잠금을 기다리지 않고 게시한다. watchdog을 arm 시도 전에 시작하고 결과·terminal stdout flush까지 유지하며, 생성 중 아직 child HANDLE이 게시되지 않은 상태는 unknown quarantine로 처리한다. 늦게 돌아온 생성도 sticky quarantine를 지우거나 재개하지 않는다. 자식 HANDLE은 프로세스 수명까지 보유하고 watchdog과 주 실행 경로는 기대한 정확 phase의 단일 CAS로 terminal 소유권을 확보한 뒤 census한다. containment보다 먼저 stdout을 기록하지 않으며 quarantine 자체는 IO하지 않는다. 별도 `native-watchdog-result.json`은 main flush·terminal 준비·controller 종료·장시간 성공을 주장하지 않는 실패 전용 기록이다. owner는 이 파일의 존재나 읽기 상태 미확인 시 정상 결과와 경합해도 완료를 거절한다. 내부 managed thread는 영구 정지한 kernel 호출 자체의 해제를 보장하지 못한다. 순수 모델 보강은 실제 native-block/안전 종료 시험을 대신하지 않으며 공개 `--run`·장기 진입 차단을 유지한다.

통합 clean source `6f2234e`의 C# SHA256 `a9ee715e3cc6317ab6ed1641c64ffe5ceefa94fa08379e9286e7678e57fa2fc2`를 Windows x64에서 컴파일하고 순수 모델315개/1959 assertion·관련3파일9개 검사를 통과했다. 잠금을 보유한 managed delegate 중 STOP/만료 관측, 늦은 생성 게시, 오래된 phase 거절과 두 thread의 단일 terminal claim을 실제 제어 class로 검사하며 native Job/자식 생성은0이다. 타입/production build28.61초, 문서899개/링크2408개·대장88/체크35도 통과했다. 새 F 임시 폴더는 marker·Git 밖 검사를 거쳐 해당 process에만 적용했다. 이 결과 문단은 문서 변경뿐이며 실제 OS 장애 행렬·8–24시간 시험·Android SDK 약관 승인/OS 수용은 여전히 없다. 원래 부분33개는31완료/2부분을 유지한다.

독립 검토에서 watchdog 실패 파일 생성 전 지연과 정상 terminal 경합을 추가 발견해 `2ad0c16`에서 수정했다. observer는 retained 자식 종료·실패 파일 IO 전에 정확 phase CAS로 `WatchdogClaimed`를 취득한다. 정상 terminal 경로는 이 실패 소유권을 가져갈 수 없으며 observer만 이를 소비한 뒤 최종 census/close한다. 정상 terminal이 먼저 소유권을 얻었다면 observer는 실패를 발행하지 않고 양보한다. 파일 쓰기가 막힌 managed 반례와 두 thread의 정상/실패 claim 경합을 제어 class로 검사했다. 최종 C# SHA256 `986a9408f156d360211b317294d7c613894a91f397d716846c5c2175d96b394e`의 컴파일·순수 모델328개/1983 assertion·관련5개와 타입/production build27.67초를 통과했고 후속 읽기 검토의 추가 high 지적은 없었다. 앞선9개와 후속5개는 별도 실행이며 합산하지 않는다. 이후 결과 문구만 추가했고 실제 OS/장시간 수용 및 공개 실행 gate는 바뀌지 않았다.

### U009 #514 최종 종료 증거

기존 `native-result.json`의 `terminalClosePrepared`와 `terminal-close` stdout은 마지막 Job census와 핸들 닫기 전에 기록하는 준비 증거다. 실패 마커가 없는 경우에도 준비 증거만으로는 완료를 판정하지 않는다. Node owner는 자신이 시작한 controller의 stdout 마지막 줄에 고정 필드 순서의 `{"type":"terminal-final","schema":1,"runId":"<실행 UUID>","finalCensusConfirmed":true,"jobHandleClosed":true}`가 줄바꿈으로 끝나고 한 번만 나올 때 해당 실행의 최종 증거로 읽는다. 같은 controller의 `close`에서 종료 코드 0과 신호 없음도 요구한다. 누락, 부분·중복 레코드, UUID 불일치, 비정상·신호 종료는 `completed:false`와 `longAcceptance:false`다. 기존 watchdog 실패와 drain·계수·기간 검사도 계속 적용한다.

### U009 #503 CI 소크 대체 증거

GitHub Actions의 `U009 synthetic Windows soak`는 `main` 반영 후 Actions 탭에서 수동 실행한다. `windows-latest` 일회용 러너에서 10세션 또는 30세션을 선택한다. 기본은 10세션과 330분이며 기간은 최대 340분이다. 동결 번들의 단일 Node leaf에서 cycle별 키·seq·출력 계수와 누락·중복·역순을 검사한다. 러너와 leaf의 합산 RSS, 가용 RAM, 작업 디렉터리·SQLite·합성 기록 크기를 1분마다 기록한다. 합산 RSS 384 MiB 초과, 가용 RAM 4 GiB 미만 10초, 디렉터리 증가량 8 GiB 초과 시 STOP을 보낸다. 결과와 자원 로그는 Actions 산출물에 남긴다.

기본 330분의 컴퓨팅 예상액은 분당 $0.010 기준 약 $3.30이며 준비·업로드 시간과 계정 포함 사용량에 따라 실제 청구액이 달라진다. 이 워크플로의 PASS는 지정 기간 동안 합성 정합성 불일치 없이 한도 중단 없이 정상 종료했다는 대체 증거다. U009 8–24시간 수용과 보호 Job의 실제 집행은 미검증 상태로 남는다. [GitHub Actions 러너 요금](https://docs.github.com/en/billing/reference/actions-runner-pricing)

현재 controller는 자신이 포함된 Job의 마지막 핸들을 닫으므로 정상 종료를 동반한 닫기 후 증거를 발행하는 경로가 입증되지 않았다. 최종 프레임 생산 경로는 별도의 설계와 실제 OS 확인이 필요하다. 공개 실행 차단과 #332의 리소스 한도를 유지한다. 합성 프레임에서의 판정 성공은 실제 종료·장시간 수용 근거에 포함하지 않는다.

### U009 #532 격리 VM 장시간 수용

2026-12-08 소유자 결정에 따라 격리 Windows VM의 합성 소크가 480분 이상 통과하면 U009의 장시간 수용 기준을 충족한다. [PR #533](https://github.com/Polalise/YBH_Company/pull/533)의 소스 `2e622f73a16f8315dd4427559ff9f9eed3716ae7`로 수행한 최종 시도 `u009-1221-a3`는 10개 합성 Codex 세션으로 500분을 통과했다. 게스트는 Windows Server 2025 Core, Node v24.23.0이며 두 단계에서 같은 leaf 번들을 사용했다.

| 실행 | 실제 runner SHA-256 | 차이 |
| --- | --- | --- |
| 30분 예비 | `aad5550cebd2dddaab6127935a35d82a3a3c5a3961203f4380989a05331278b4` | 직전 30분 PASS와 동일한 runner 및 호출 추적 preload. 1,800,004ms, 348사이클, 무결성 오류 0건, 종료 코드 0 |
| 500분 본 시험 | `fa9a677aa0c8b14b46f7f2e260246fabbf7ec87414fca6b3cd4c4042e5cf3a19` | 같은 호출 추적 preload와 기존 타이밍 프레임 사용. RSS와 sample 유형별 생성 간격 최댓값을 메모리에 유지해 종료 시 `timing.json`의 `longestFrames`에 기록 |
| PR의 추적 실행 코드 | `2e622f73a16f8315dd4427559ff9f9eed3716ae7`의 [runner](../../scripts/soak-ci-runner.mjs) 및 [fixture](../../scripts/soak-native-fixture.ts) | 추적 runner와 fixture 진입 파일은 측정 소스 커밋과 바이트가 같다. 최종 PR에는 아래 main 통합분이 포함된다. 격리 VM의 preload와 `longestFrames` 집계는 로컬 계측용 실행본에만 있다 |

두 측정 runner의 소스 차이는 `longestFrames` 상태, 기존 프레임의 최대 간격 선택, 종료 시 JSON 출력에 한정된다. 동일 간격은 처리 시간이 더 긴 프레임을 보존한다. 생성·도착·처리 시각을 찍는 지점과 호출 추적 방식, RSS 5초·사이클 30초 watchdog, 종료 유예 5초, 합산 RSS 384 MiB·가용 RAM 4 GiB 미만 10초·디렉터리 증가 8 GiB·출력 16 MiB 한도 및 판정 경로가 유지됐다. 공통 leaf SHA-256은 `35184c63becab5c16393a02886d0da681e4e1f1a5ed7d6bd8af31cbdc18aacbb`, 두 측정의 preload SHA-256은 `a89653430bb16e5ff5c4f8d705a3464adac635f75cce66c30005fae6c273e006`이다.

측정 커밋 이후 `main` 통합으로 [Collector](../../server/collector.ts)는 소스 스트림별 `sourceStreamId`를 생성하고, [Store](../../server/store.ts)는 이벤트 갱신 시 기존 식별자를 보존한다. [공개 관측 경계](../../shared/observation-boundary.mjs)는 공개 이벤트에서 이 값을 제거하며 [직원 프로필 모듈](../../shared/employee-profile.ts)의 상수도 변경됐다. 통합 트리 `10bc67aff83adfa642faf9750ca7104fe3a27f41`에서 leaf를 실행 없이 다시 번들링한 SHA-256은 `58a902ad9efec4d23abed0512abc93ffe1f5279666e8cdd8b2aec08c55bcd345`다. 아래 500분 결과와 산출물 해시는 측정 커밋 `2e622f73a16f8315dd4427559ff9f9eed3716ae7` 및 측정 leaf `35184c63becab5c16393a02886d0da681e4e1f1a5ed7d6bd8af31cbdc18aacbb`에 귀속한다.

| 본 시험 판정 | 관측 |
| --- | --- |
| 480분 및 500분 경과 | Ready `2026-12-20T17:38:59.109Z`, STOP `2026-12-21T01:58:58.979Z`. `metrics.jsonl`의 단조 `elapsedMs` 차이는 **30,000,005ms**, UTC 벽시계 차이는 29,999,870ms, 마지막 완료 표본까지의 단조 하한은 29,998,022ms로 모두 28,800,000ms를 넘는다. 별도 runner 집계는 30,000,004ms였으며 500분 판정은 단조시계와 `durationReached`를 사용했다. |
| 무결성 | 5,798사이클, 이벤트 57,980건, SSE 5,798프레임, 마지막 seq 57,980. 누락·중복·잘못된 키·역순·seq 불일치·출력 불일치가 각각 0건이다. |
| 종료 | `requested-duration-reached`, `durationReached:true`, 한도 중단 0건. Runner와 leaf 종료 코드 0이며 마지막 표본·drain·close 계수와 leaf 종료 영수증이 일치했다. VM 종료와 소유 프로세스·포트 반환을 확인했다. |
| 최대 지연 | RSS 생성 간격 3,500.006ms. `metrics.jsonl`의 연속 sample 기록 간격 9,265ms(runner 단조 `elapsedMs` 기준), `timing.json`의 `longestFrames.sample` 생성 간격 9,268.921ms(leaf 단조시계 기준). 완료 호출 가운데 SQLite `COMMIT` 1,374ms. |

시험 출력을 보존한 시점의 SHA-256이다.

| 산출물 | SHA-256 |
| --- | --- |
| `summary.json` | `3f0c9c41e15131c7920d893ebbd07a509d0989917924776a43057d199bc461c5` |
| `metrics.jsonl` | `f074a2f84cab1c4558b131bca79640b97cffd31a5a4f33bbd287652bb7cc1f18` |
| `leaf-result.json` | `545bf150ff01455c43a750f887836a5888a2ed934dec5f73ac3901724fa770f7` |
| `timing.json` | `bb6361e4e57c4854686d7fdc5a3099d0288434695aa1464af49e699c99742485` |

Runner의 `longAcceptance:false`와 `actualJobAcceptance:false`는 보호 Job 측정이 없는 합성 leaf의 출력 범위를 나타낸다. 격리 VM 장시간 수용은 위 사용자 기준으로 판정한다. 실제 Windows Job 집행 및 실기 수용은 별도이며 U009의 나머지 범위는 [기준별 대조](../IMPROVEMENT_CHECKLIST.md#u009-기준별-대조)를 따른다.

## U009 #407 별도 자기 Job 소속 읽기 검사기

soak-self-inspection.cs의 명시 native 선언·호출은 GetCurrentProcess와 IsProcessInJob 두 개뿐이다. 외부 PID·Job 이름·process 열거 입력은 없으며 pseudo current handle과 null Job만 사용한다. GetCurrentProcess의 pseudo handle은 닫거나 외부로 전달하지 않는다. 무인수/--plan 경로는 API를 호출하지 않고, 정확한 단일 --self-query만 자기 소속을 한 번 조회한다. API 실패·예외·기대하지 않은 handle은 absent로 간주하지 않고 unknown이다. [GetCurrentProcess](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getcurrentprocess)와 [IsProcessInJob](https://learn.microsoft.com/en-us/windows/win32/api/jobapi/nf-jobapi-isprocessinjob)의 공식 계약을 따른다.

compile-soak-self-inspection.mjs의 기본 실행은 컴파일만 한다. 고정 csc 경로의 version/SHA, 동결 source 사본·mscorlib reference·출력 EXE SHA, Node/OS와 각 phase의 명시 argv·timeout·출력 상한을 UUID receipt에 남긴다. compiler-version 10초/128KiB, compile 30초/128KiB, 선택적 self-query 5초/4KiB이며 shell·환경/PID/임의 program 인수는 받지 않는다. 출력은 정확한 UTF-8 JSON 허용 필드만 수용하고 오류 원문은 receipt/기본 로그로 복사하지 않는다. 검토용 fake runtime은 synthetic:true로 구분하고 실제 실행 경로와 같은 parser·argv·상한·실패/변조 거절을 검사한다.

2026-11-22 root 독립 코드 검토 뒤 관련 검사와 clean source commit을 선행한 자기 조회 정확히 1회만 별도로 승인됐다. 초기 default compile-only는 EXE를 실행하지 않고 성공했다. 이어 타입/가짜 회귀6개를 통과하고 clean commit 3578724에서 승인된 1회를 실행했다. UUID 846838f4-0598-41e3-84d1-f3d6a2b69c53의 결과는 querySucceeded:true, membership:present이며 exit0이었다. 추가 조회는 실행하지 않았다. 400 모델 Main·native controller·기존/다른 Job은 변경하지 않는다. 명시 Job mutation·타 process 조회·8시간 시험은 계속 실행하지 않는다.

해당 조회 receipt의 source SHA는 11efbd20884e3427d82ec50c48f5e018ccb0698fa198e03250b4d4454cc544b3(raw LF와 Git blob 일치), 명시 Csc 4.8.9221.0/SHA46809206887326d2d24db1eff1f3064de972c3451abe766b49111450a5e08e00, 조회 EXE SHA a331fd2745003acdaf8952f12e6bf422d479a9ea19835da14dde3ae88663103d다. Node24.16.0/Windows10.0.26320/x64에서 얻은 단일 표본이다. 소유 UUID receipt는 output/soak-self-inspection-407 아래에 보존하며 compile-only와 query stage를 구분한다. 현 보수 controller plan의 inherited-Job 거절 조건이 이 검사기에서 관측됐고, 이를 이유로 breakaway/nested 지원을 자동 확대하지 않는다. 실패/unknown일 때도 같은 조건의 의미 없는 재시도는 하지 않는다.

present/absent/unknown은 그 순간 새 검사기 자신의 소속 관측이다. caller App/PTY·ancestor·향후 controller의 소속/권한·부모 Job 상속 정책이나 전체 host의 준비 완료를 인증하지 않는다. 컴파일/해시도 모든 runtime/DLL·서명/권리·동시 교체의 원자적 실행 인증이 아니다. Node execFile의 deadline/output 한도는 해당 생성 자식에 적용하며 별도 PID/Job 종료 기능은 없다. 모든 결과에 osAdmission:false, longAcceptance:false를 유지하고 원래 #332의 hard/soft 보호 한도를 낮추지 않는다.


### #421 U008 보드 응답·생성 재시도 캡처 유지 경계

이 절은 위 #332/U009 결함 재현 기록을 지우거나 장시간 수용으로 승격하지 않는다. 과거 board-create-retry-fixture 직접 실행과 URL의 token/proofOut/baseline 입력은 보존된 역사적 명령이며 현재 직접 실행은 거절한다. 현재 진입점은 node --import tsx scripts/run-board-receipt-capture.mjs --root <현재 linked worktree> --cli <명시 기존 CLI>다. 새 설치·브라우저 탐색·모델 실행은 없다.

호출 시에만 새 run 소유 SQLite/loopback 서버를 만들고, 중첩 응답 5종×PC/390px와 생성 재시도 4종×PC/390px의 원래18개 표본을 유지한다. 실제 임시 DB commit 후 응답만 합성 변조하며 잘못된 중첩 표시 응답·유실/JSON 오류·정상 ack 뒤 refresh 실패·닫은 폼의 늦은 ack를 구분한다. UI의 초안 보존·stale revision409·명시 새 초안만 revision1 사용·한 번 저장·관측 seq/session 불변을 대조한다. 보드 데이터는 원래 합성 fixture이며 실제 네트워크/OS 저장 실패·사용자 기록·실기기/IME·장시간 시험이 아니다.

기존 검토된 single CLI adapter의 소유 빈 global/session registry·child allowlist environment·명시 chrome/headless/isolated·launch/global 설정 및 선택 CLI source의 전후 해시 검사를 재사용한다. IPC/외부 PID 제어 없이 같은 Node의 소유 fixture만 닫고, Store close와 TCP 거절을 확인한다. 기존 공통 한도 안에서 선택한 source/build 입력과 end SHA를 비교한다. 정확한18개 PNG capability·파일별16MiB/총128MiB·viewport 폭·전체 PNG decode를 검사하고,18개 결과/DB 표본 또는 종료/근거가 빠지면 성공 sidecar를 만들지 않는다. 출력은 새 UUID staging이며 docs/public 자동 쓰기는 없다. runtime browser binary 귀속·전체 dependency closure·그림 권리·전체 시각 QA는 미확인이다.

2026-11-22 실제 1회는 source ccc7abe2829fa55374955ce141d12f3b14fc1709(clean, main d5345f6의 공통 bounded read 통합)의 run b6939e56-6595-425a-8b56-780a3d3e5424다. sidecar는 file-integrity-only valid/86files, 선택63입력/endMatched, nested10/retry8/DB18표본/PNG18개4,625,886B 전체 decode를 확인했다. 원래 잘못된 중첩 응답8개는 초안과 stale409를, 정상2개는 종료를 유지한다. abort/JSON의 재시도 요청 revision은0/0/0/1이며 명시 새 초안만 두 번째 task를 만든다. ack-refresh와 detached-ack는 요청1회/task1개이며 추가 자동 저장이 없다. CLI·fixture·Store 종료와 listener거절이 확인됐고 errors[]·model/provider0이다. PC와390px 대표2장은 직접 열람했으나 전체 시각 QA·실기기·원래 권리·8시간 수용은 미확인이다. CLI0.1.25/선택driver1.66.0-alpha-2026-11-18의5source SHA·child 환경/launch/global 설정 전후 검사를 기록했고 실제 browser binary 귀속은 unknown이다.

동일 실제 source의 관련18/0fail0skip(49.36s), type/build38.32s(Vite18.70s), remote18, docs898/링크2340을 확인했다. 초기 import무효과 시험의 Node strip-only 로더 누락 실패는 명시 TSX loader로 교정하고 관련 전체를 다시 통과했다. 본 실행 뒤 EOF 기록 추가는 코드·실제 실행의 재검증으로 표시하지 않는다. 개별 전체 suite 반복은 생략하며 관제의 family 통합 전체 회귀와 구분한다. hosted CI는 필수 gate가 아니며 계정 사유의 실행 전 중단을 수동 재실행하거나 한도를 변경하지 않는다.

실제 ccc7abe의 stateProof=true와18case count는 검사 당시의 일관성 결과이며, 당시 case별 numeric DB trace는 원86파일 sidecar 밖의 fixture-state에만 남았다. 후속 runner는 sanitizeBoardReceiptFixtureProof가 투영한18행 case/family/mobile/mode/seq/sessionCount/taskCount/notifications/requesttuples를 fixture-proof.json으로 sidecar에 추가한다. 이 후속 출력을 과거 UI 실행이 이미 생성한 근거로 표시하지 않는다.

기존 보관 자료는 별도 명시 node --import tsx scripts/record-board-receipt-proof.mjs --root <현재 worktree> --run <원UUID> --source <원40자리SHA>로 읽는다. 원 sidecar/run/source/시각·UI 요약과18raw JSON의 같은 FD 제한 읽기·SHA/숫자 tuple을 대조하여 전혀 새 UUID에 입력 사본과 파생 fixture-proof를 기록한다. 원 UI/DB/sidecar는 재실행·덮어쓰기하지 않는다. 파생 observedAt은 현재 읽은 시각이며 원 실행 순간부터 raw18이 변조되지 않았다는 소급 불변/출처 인증은 불가능하다. 실제 생성과 현재 사후 읽기·투영 수용은 별개다.

사후 읽기 1회는 source92b5f4bfb15eeebd2a1e70d513c4c330327aa90f에서 observedAt2026-11-22T03:38:13.621Z, 새 run88802c06-0bb0-465b-aeab-4cb3cf24d815/record22b856ee-7cc3-4f8f-ae6e-c6e5e7e2880e로 기록했다. file-integrity-only valid/33files(입력30·request/report·출력1), 원raw18개20,065B의 SHA·정제18행 tuple과 원sourceccc7abe/runb693/recorde8d8e1ce를 연결한다. 원 sidecar SHA는273dd45ff70c110be845db9473a5fdf6c88d5c465282d676c0dd70ec408acaa6이며 UI/browser/model 재실행0이다. 원86파일 sidecar와18PNG는 수정하지 않았다. 이는 현재 사후 읽기의 일관성 증거이며 원 실행 시각부터의 불변 인증이 아니다.

후속source92b5f4b는 관련19/0fail0skip71.56s·타입build33.53s(Vite16.56s)·remote18·docs898/링크2340을 통과했다. 파생시험의 초기 자기참조 sidecar hash 요구 오류는 payload hash 결합을 유지하고 sidecar 자체는 새 input으로 별도 기록하도록 수정 후 관련 전체를 다시 통과했다. future fixture-proof 출력은 실제 합성DB+fake browser로 검증했고, 원 ccc7abe의 실제 UI가 이미 새 출력을 만들었다고 주장하지 않는다. 이후 EOF 실행 기록만 덧붙인 head와 실행 source를 구분한다.


## U008 보드 동시 편집의 명시 staging (#481)

현재 `node --import tsx scripts/run-board-maintenance-capture.mjs --root <전용 워크트리> --cli <명시 기존 CLI> --case editing`만 지원한다. 기존 createBoardReceiptFixture/newcase를 그대로 재사용하며 421의18case/기존 sanitizer/factory/API/제품은 바꾸지 않는다. 원 `verify-board-editing.js`의 고정4312/직접 PNG쓰기는 명시 adapter로 연결한다. legacy script는 viewport를 지정하지 않았으므로1440×1000/DPR1은 현재 명시 선택이며 과거 규격 인증이 아니다.

원 primary+peer 두 탭과 실제 수동POST/SSE, unrelated변경의 초안/저장가능 보존·같은카드충돌/저장차단·명시reload/정상save·submit직전peer변경으로409·삭제후초안보존/저장차단·cancel→빈neweditor·새저장/최종tasks0을 유지한다. PNG는 같은카드SSE충돌 뒤 명시reload 전 fullPage1장이다. 실DOM전체치수를 먼저 검사하고1440폭/높이1000~16000·16Mp·PNG16MiB와 decode치수가 맞아야 한다. crop/자동retry/단일CLI120초 증대는 없다.

의도된 manual변경이므로 nonGET0이나 board전체불변은 oracle이 아니다. 소스 예상 성공9/409거절1, 실제 브라우저 primary/peer 발행/response, 실제 handler의 before/requestRevision/after/status·notifications/boardrevision은 별도 계층으로 정제기록한다. 기대 횟수와 다르다는 이유만으로 새 count AC를 만들지 않는다. 소유 newcase POST1은 UI 변경과 별도 setup이고 sessions/seq0은 합성 fixture 범위다. 원 초기tasks/collaborations0·최종tasks0와 각 초안/가드 단언을 그대로 사용한다.

선택 source28개는 기존 source-role boundedpack, 현재 build/index/프로젝트 입력과 함께64개/개별16MiB/합64MiB pre-read와 actualsize end재읽기를 유지한다. 같은 run의 원fixture case JSON(최종빈board/빈directory·numeric trace만 허용)·정제projection·정리 확인을 보관하고 reader는 해당 동일Buffer 지문/재투영, fullreported-request-index-original-SHA-capture join·PNG전체decode·각owner독립boundedcleanup을 확인한다. 과거421사후읽기나원production시험을 이 실행으로 대체하지 않으며 실제 실행 source/run은 후속 결과로 구분한다. 운영 DB/provider/실기기·권리·장시간/전체U008 수용이 아니다.

후속 미구현: task-evidence 재현은 현재top-level Git/DB/server 시작을 guarded factory로 추출하고 새자기repo/실등록linkedWT·Git환경/기한/소유정리를 별도 검토해야 한다. 이번 entry는 evidence case를 실행 전 거부하며 해당파일/fixture/샘플/기존 검증을 변경하거나 실행하지 않는다.


#481 실제 수용은 clean `2112fd3f06bb2fc2599e60d5ce54f5dd18c70bed` / run `c7536e84-dc8a-4b45-bb10-94fe55761075` / record `b3d3e22a-b1fc-483e-926b-c9ccb664543f`에서08:36:04.591–08:36:33.127 UTC(28.536초)에 한 번 진행했다. 이전f477 source는 실제0이며 supported entry6args 명령기록 교정/실entry tryblock VM교차검사 뒤 위source에서만실행했다. 입력36개/1,394,981B·source28개·출력10개/sidecar48개와 fullPage1440×6675/355,812B를 same-buffer reader로 수용했다. 이는 현재선택1440×1000/DPR1의 실DOM전체치수이며 옛script의 미지정viewport 인증이 아니다. PNG는 원reload전충돌banner/초안/비활성save·두카드 시점이다. 도구표시는높이6000으로축소됐고 모든텍스트/미술/연결상태의 전수시각수용은 아니다.

원7checkpoint·peer/context/CLI/writer/fixtureStore/TCP·source/end를 확인했다. 실제 browser logicalPOST10(primary3/peer7)/response200×9·409×1과 handler10개tuple·notifications9를 별도기록했고 기대9/1을새gate로쓰지않았다. 레이스는 primary가revision5로먼저발행했지만 peer의commit(5→6) 뒤 handler가before6/request5/after6/409를기록했다. setupnewcase POST1은그10건과별도다. 초기boardr0→최종r9로의도대로바뀌고최종tasks/collaborations0, 합성sessions/events/seq0을확인했다. 전후board hash가다른것은실패가아니며전체불변을주장하지않는다. fixture case원본1375B/SHA `2f5161cc8830300ec3b8f3a02d8b6b22d07d48c6c3ad09f806256aa9fd6ae6b9`와정제proof/정리파일을같은run으로묶었다. 수정source의고유9개·타입/build37.74초가통과했고직전관련22/remote18/docs898·2384는UI변경없이별도범위다. 운영DB/실provider/모델/apply/OS다운로드0, 추가촬영0이며 후속문서·통합head는원실행source와구분한다. 전체U008·실기기/권리/장시간 수용은유지보류다.
