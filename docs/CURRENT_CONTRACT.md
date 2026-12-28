# 현재 제품·접근·공간 계약

제품 목표와 개발 순서는 [PRODUCT.md](../PRODUCT.md)의 두 관제 모드와 Phase 0~5를 따른다. 목표만으로 기능 구현이나 권한 확대를 승인하지 않는다.

2026-11-22 · 코드·설정 재대조 · 기준 main `d5f89c3` + 기계 변환 staging #379 변경 · 이슈 #344. U005 최초 정비: `9cf0956` 대조/PR #346. 이후 관찰 진단·직원·배치·즐겨찾기·파일/검토 게이트와 PR #361/#364/#366 검색/논리 재생·공통 작업대, #378 시각/시연·#376 공개 호출/턴·#382 경량/자원/모바일 복귀·#380 native 정제 사본·#383 명시 파일 진단을 반영했다. 이전 대조: 2026-11-08 `30dbd06`, 최초 병합 후 대조: 2026-11-01 `becd25b`.

이 문서는 해당 기준의 지원·설정·제한을 설명한다. 기능 구현, 기본 활성화, 실제 운영 성공은 서로 다른 판단이다. 과거 승인과 당시 실행 결과는 [현재 안내와 이력의 읽기 경계](READING_CURRENT_AND_HISTORY.md)에 따라 보존한다. 이 문서 작성은 서버 실행·배포·외부 인증 성공의 증거가 아니다.

## 프로젝트와 관찰

`config/projects.json`은 Nest(nest)·Loop(loop)·DevSpace Office(office) 세 프로젝트를 등록한다. `workspaceRoot`는 관제 범위 표시이고 임의 명령의 작업 경로나 폴더 자동 등록 기준이 아니다. linked worktree는 Git common directory로 같은 프로젝트에 묶지만 checkout과 세션은 구분한다.

| 입력 경로 | 기준 코드의 지원·제한 | 설정·확인 경계 | 근거 |
| --- | --- | --- | --- |
| Codex 로컬 기록 | rollout의 지원되는 세션·턴·도구 사건과 제한된 메타데이터. CLI/앱 전체 버전의 완전 지원은 보장하지 않음 | 관찰 대상 프로젝트 수정 없이 기록 읽기. 실제 원본 버전과 부분/과거 기록을 구분. 첫 owner session_meta의 명시 app/CLI 조합만 기록상 표면으로 표시하고 누락/충돌·설치본 연결은 unknown/unverified 유지 | [collector](../server/collector.ts), [normalize](../server/normalize.ts) |
| Claude Code 기록 | JSONL 도구 요청·결과·턴과 부모/하위 세션 연결 | 제공자별 정확한 출처와 등록 checkout으로 연결 | [Claude 어댑터](../server/claude.ts) |
| Orca 로컬 세션 목록 | Orca가 이 PC의 네이티브 세션으로 기록한 Bot 대화와 디스패치 작업자. 등록 프로젝트 밖, 다른 공급자 home, native 로그가 아직 없는 structured 세션도 지원되는 Orca 목록에 있으면 표시 | Orca schema 2의 명시 Bot 연결 또는 로컬 dispatch 연결. 유형·공급자·기록 시각만 조회. 실행 상태·도구 활동·대화 원문은 목록에 넣지 않음 | [Orca 목록 어댑터](../server/orca-sessions.ts) |
| 선택 Hooks | Claude 권한 요청·세션 종료, Codex 메인 세션 종료 | 기본 꺼짐. 도구 활동은 기존 JSONL을 유지. 요청은 승인·실행 증거가 아니고 종료는 업무 완료가 아님 | [Hooks 계약](design/HOOK_OBSERVER.md), [수신함](../server/hooks.ts) |
| Hooks 과거 조회 | permission.requested·session.ended를 저장→snapshot→History→TXT/JSON v2 인계에 연결. 기존 프로젝트·기간·커서·크기 제한 유지 | [PR #168](https://github.com/Polalise/YBH_Company/pull/168) 병합 반영. v1 텍스트 읽기 호환을 유지하나 외부 JSON 소비자는 별도 확인. 배포/실사용 등록 완료가 아님 | [HistoryReader](../server/history.ts), [History DTO](../shared/history.ts) |
| ChatGPT Work | 로컬 동기화 목록 메타데이터와 명시적 연결 | 본문·도구 이력·실행 상태를 관찰한다고 해석하지 않음. 마지막 성공과 stale을 구분 | [Work 어댑터](../server/work.ts) |
| 사용량·한도 | 로컬 수치·별도 원장의 인접 누계 차이·명시 버전 요율의 API 환산 시나리오 | 누계/마지막 요청·부모/자식 비용 중복 합산 금지. 미배분/계정/청구/실한도·금액 강제상한은 미확인 | [사용량 계약](design/USAGE_EVIDENCE.md) |
| 관찰 출처·건강도 | 공급자/경로/신호별 지원, 기록 생성기 버전 최대5개·과거/새 수신/목록 근거와 local/Hook/Work/storage 상태. poll 신선도·최근20개 고정 오류·단계 처리 소요 | 버전 메타데이터는 실제 설치/호환 인증이 아님. 자료 없음·원인/사건 시계 미확인은 정상/0ms로 채우지 않음. 명시 loopback doctor는 선택 snapshot 진단 | [지원 생성](../shared/observation-support.ts), [건강도](design/OBSERVER_HEALTH.md), [공개 경계](design/OBSERVATION_DATA_BOUNDARY.md) |
| 세션 탐색·수동 근거 | 관계·모델/브랜치·수동 카드·선택 파일 물리 ID/hash/HEAD blob·PR 검사/주석·수동 검토·dry-run/선택 게이트 | 기록/명시 선택 범위. 실제 쓰기/편집 시간·충돌·필수 검사 전체·자동 배정/완료를 인증하지 않음 | [관계](design/SESSION_RELATIONS.md), [상세](design/SESSION_CONTEXT.md), [파일 식별 한계](design/FILE_IDENTITY_LIMITS.md) |

원문 prompt·비공개 추론·도구 출력·인증값을 기본 수집하지 않는다. 공개 진행 요약의 제한적 정제는 모든 민감정보 탐지를 보장하지 않는다. 기록이 없다는 사실을 성공·완료·정상 지연 0ms로 바꾸지 않는다.

## 설정·기본값·적용 범위

아래는 이 기준에서 구현된 설정 위치와 활성화 경계다. 로컬 파일의 비밀/사용자 연결 ID나 실제 실행 상태를 이 문서에 복사하지 않는다. 관제 프로젝트의 개발 승인과 제품이 외부 작업을 실행할 권한은 별개다.

| 기능/설정 | 위치·기본값 | 허용 범위·변경/보관 경계 |
| --- | --- | --- |
| 서버 포트·DB | `OFFICE_PORT=4310`, `OFFICE_STATE_FILE` 미지정 시 checkout의 `.office/office.sqlite` | 포트 정수1024–65535·loopback. 검증은 다른 포트·임시 DB를 사용하고 운영4310/중계4311을 변경하지 않음 |
| 관찰 모드·간격 | `config/projects.json`의 `observer.mode=rollout`, 현재 `pollMs=1000`, `discoveryMs=15000` | poll250–2,147,483,647ms, discovery0–2,147,483,647ms. discovery0은 매 poll 탐색. 문자열 숫자·잘못된 범위는 시작 시 거부 |
| 세션·초기 읽기 상한 | 현재 `maxSessionsPerProject=12`, `maxInitialBytes=2097152` | 최상위 세션 프로젝트/공급자별1–100, 초기 바이트1–16MiB. 작업 완료/실행 동시성 설정이 아님 |
| 하위 세션 상한 | `maxSubagentSessionsPerProject` 생략 시8 | 프로젝트/공급자별0–100. 0은 하위 관측 제외. 최상위 한도와 분리해 자식이 부모를 밀어내지 않음 |
| DB 무결성·백업 | `observer.backup` 생략 시 활성·24시간·7세대 | `enabled=false`는 점검/백업 모두 끔. interval60,000–2,147,483,647ms·keep1–1000. `:memory:`는 비활성. 상태/복구는 아래 저장 계약 참조 |
| Work 연결 | CODEX_HOME의 workspace별 로컬 `projects.local.json` | `config/projects.json`에 사용자 연결 ID를 새로 넣지 않음. 기존 local 값 우선·자동 이관은 덮어쓰지 않음. 목록 메타데이터 조회만 함 |
| Orca 세션 목록 | `ORCA_USER_DATA_PATH` 또는 Windows 기본 `%APPDATA%/orca`. 세션과 orchestration 메타데이터 DB의 고정 경로만 사용 | 로컬 목록을 열거나 페이지·새로고침을 요청할 때 읽기 전용 조회. 정상 로컬 연결과 유효 시각이 있는 행을 최신 갱신순 50개씩 표시. 릴레이된 로컬 작업자도 포함. 원격·WSL·미확인 출처, 없는 파일·링크·지원 밖 형식은 사용하지 않음 |
| 선택 Hooks | [등록/복구 도구](../scripts/manage-office-hooks.mjs)로 제공자 설정에 명시 등록, 기본 꺼짐 | 기존 설정 보존·원본 복구. Hook 수신과 실제 설치본 등록/발생 검증은 별개이며 도구 JSONL을 대체하지 않음 |
| 파일 작업 근거 | `OFFICE_FILE_WORK=1`, 기본 꺼짐. [저장소별 파일 ID](design/FILE_IDENTITY_LIMITS.md)는 추가로 해당 프로젝트의 `repositoryFileIdentity: true`가 필요 | 등록 checkout의 명시적 최근 편집 요청만 수신 시점 메타데이터로 보강. 파일 내용을 읽지 않으며 snapshot/SSE·History·인계에서 보강 필드를 제거한다. [로컬 이력 비교](design/HISTORY_REVIEW.md)는 저장소별 ID를 공개하지 않고 연결이 모순된 요청을 물리 파일 집계에서 제외한다. |
| 지속 즐겨찾기 | 브라우저 localStorage, origin/workspace/자료세대별 핀20·북마크30·개인 표시100개/64KiB | 손상 저장은 덮어쓰지 않고 메모리로 대체. 이름만으로 다른 범위를 합치지 않으며 머신 인증/서버·장치 동기화 아님 |
| 주의 사건·알림 | 브라우저별 원장, 종류별 browser/sound 기본 꺼짐 | 권한 요청도 별도 꺼짐. 전경 새 사건 후보만 전달·과거/재연결/복귀 중복 억제. 원장 확인은 실행 승인 응답이 아님 |
| GitHub 상태 | 수동 PR URL과 서버의 기존 gh 인증 | 명시 조회·화면이 보일 때60초 polling은 기본 꺼짐. 대상 origin을 재확인하고 결과는 메모리 캐시. 사용자 토큰/권한을 새로 만들지 않음 |
| 직원·노트/기억 검색 | 서버 directory의 명시 수동 기록, 선택 profile의 서버 발급 version·원칙/약속/경험/출처, 선택적 노트 유형·확인 상태·날짜·정정 이력 | 자유 서술 성격·말투는 로컬 PC·모바일 직원 상세의 가상 설정에만 표시한다. 모델 입력과 기억 생성·검색에서 제외하며 관측 사실이나 세션 연결에 사용하지 않는다. 저장 시 generation/revision을 확인한다. |
| 소유 실행 | Git 제외 `config/execution.local.json`, `enabled` 기본 false | 등록된 별도 linked worktree·Windows native Codex·read-only·networkAccess=false·approvalPolicy=never·동시1개. 준비15분·연결 포함120초 뒤 중단 요청은 금액 상한이 아님 |
| [페르소나 3단계 보고 말투 실험](design/OWNED_EXECUTION.md#페르소나-3단계-보고-말투-실험) | 실행 설정의 `reportStyleEnabled=true`, 기본 꺼짐 | 로컬에서 카드·worktree·직원·실험 모드를 직접 선택한다. 정확한 고정 문구와 직원 ID·프로필 버전을 미리 보고 확인과 시작을 한 번에 수행한다. 서버는 Start가 제출한 확인값을 준비 ID·미리보기 버전·지침 digest와 대조한 뒤 예약한다. 확인값 누락·불일치 또는 예약 전 15분 만료 시 예산·슬롯을 예약하거나 모델을 호출하지 않는다. 값·버전·카드 revision·worktree·모델 선택 방식이 달라지거나 준비가 만료되면 새로 준비하고 확인한다. |
| 두 역할 회의 | 같은 실행 설정의 `meetingsEnabled=true`, 기본 꺼짐 | 한 파일 버전·두 순차 발언·기존 소유 실행 slot·수동 결론. 실시간 관찰 세션을 제어하지 않음 |
| 배치 편집·시연 | [개발 도구](design/LAYOUT_EDITOR.md)의 파일/합성 미리보기·진단 레이어·undo/redo·프리셋5개/필드diff | 운영/DB와 분리·검증 후 JSON 왕복/적용. 같은 origin+공통 SHA의 참여 탭/CLI lock 충돌 거부이며 worktree 인증/비협력 쓰기 원자 차단은 아님. 합성은 업무 근거가 아님 |
| 개인 휴대폰 중계 | Git 제외 로컬 ngrok 설정과 별도4311 중계 | 단일 계정 인증은 외부 계층. GET/HEAD·공개 allowlist만, 실행/회의 조회도 차단. 설치·로그인·실기 연결 성공은 별도 검증 |

근거: [설정 검증/로컬 경로](../server/config.ts) · [서버 시작](../server/index.ts) · [실행 설정](../server/execution-config.ts) · [주의 사건 계약](design/ATTENTION.md) · [GitHub 계약](design/GITHUB_STATUS.md) · [직원 계약](design/STAFF_PROFILES.md) · [기억 검색](design/MEMORY_RETRIEVAL.md) · [원격 운영](REMOTE_ACCESS.md).

세션 활동 줄과 입력 요청 우선 목록은 명시적으로 연결된 직원의 역할이 있을 때 직원 이름과 함께 `설정 역할`로 표시하며, 관측 상태는 기존 근거를 그대로 표시한다.

## 로컬 API와 원격 경계

서버는 `127.0.0.1`에 바인딩한다. Host/Origin 검사는 로컬 앱 경계이며 사용자별 인증 체계나 읽기 격리의 보장이 아니다. [HTTP 핸들러](../server/http.ts)와 [서버 시작](../server/index.ts)을 기준으로 한다.

| 기능 | 로컬 동작 | 별도 조건·제한 |
| --- | --- | --- |
| snapshot·SSE·History·GitHub 상태·directory | 조회 | 지원 경로/조회 상한 적용. PR 상태 관찰은 PR 작성·승인·병합 기능이 아님 |
| Orca 세션 목록 `/api/orca-sessions` | 로컬 화면 GET과 HEAD. 유형(`kind=all` 기본, `bot`, `worker`)과 공급자(`provider=all` 기본, `codex`, `claude`, `other`)를 함께 적용한 뒤 50개씩 표시. 조건 변경 시 첫 페이지부터 조회하며 다른 조건의 탐색 스냅숏은 거부 | Orca 세션·dispatch의 메타데이터 읽기 전용. 스냅숏·SSE·History·운영 SQLite에 추가하지 않으며 원격 중계는 차단 |
| 작업 보드 `/api/board` | 수동 POST 편집 | Origin·`X-Office-Intent: manual`·JSON·본문 상한·revision 등 입력 검사 |
| 직원/노트 `/api/directory` | 로컬 수동 POST 편집. 성격·말투는 [확장 응답 버전](design/STAFF_PROFILES.md#성격말투의-가상-설정-565)을 요청한 로컬 화면에 제공한다. | 원격 GET·snapshot·SSE는 공개 노트만 반환하며 직원 프로필에서 성격·말투를 제외한다. 직원별 기억 조회는 명시 프로젝트와 직원 연결을 사용한다. [접근·삭제·보존 정책](design/MEMORY_RETRIEVAL.md#u044-접근과-보존) |
| 소유 실행 `/api/execution` | 조회와 prepare/start/cancel POST. 실험 미리보기와 **생성된 보고**는 로컬 no-store 응답으로만 제공 | 기본 꺼짐·사용자 확인·별도 linked worktree·읽기 전용·동시 1개. 중계기는 GET/HEAD/POST를 차단한다. 실험 지침과 보고는 snapshot/delta/SSE, 관측 세션, 회의, 기억에 전달하지 않는다. |
| 검토 회의 `/api/meetings` | 제한된 조회·사용자 시작 POST | 별도 opt-in·한 파일 버전·두 역할/두 순차 발언·수동 결론 |
| 파일 근거 `/api/task-evidence` | 로컬 조회와 명시 POST | 파일20개/각1MiB/합계4MiB·선택 checkout/hash·수동 검토·dry-run/선택적 새 실행 게이트. 원격 차단 |
| 기간 사용량 `/api/usage-ledger` | 로컬 수동 intent POST 조회 | 최대366일/10,000표본·별도100,000행 원장·사용자 요율 시나리오. 활동 seq 불변·원격 차단·실청구/금액 강제상한 미확인 |
| 선택 이력 캐시·일별 집계 `/api/history/cache-check`, `/api/history/daily` | 로컬 수동 intent POST 조회 | 기본-off IndexedDB10페이지/8MiB/TTL10분·LRU/유휴5분·서버 HMAC 재검증. 일별 최대31일/10000후보·누락일/부분 범위 표시. 노트/보관/수정/삭제 버전 전파·새 메모 보존. 원격 차단·물리 소거/실기기·장시간 미인증 |
| 출처/논리 재생/보관 `/api/source-search`, `/api/history/replay`, `/api/history/retention` | 로컬 수동 intent POST | 별도 허용 본문·수동 노트·정제 이력, 자료 버전·제한 논리 프레임/보고서·7형식 export. 보관은 기본 유지·30일보다 오래된 명시 프로젝트/최대10000건 preview/apply·보드/노트/실행 thread/백업 보존. 원격 차단 |

개인 휴대폰 조회는 별도 [원격 중계기](../scripts/remote-gateway.mjs)와 [운영 안내](REMOTE_ACCESS.md)를 따른다. 중계기는 GET/HEAD만 허용하고 `/api/orca-sessions`·`/api/execution`·`/api/meetings`·`/api/task-evidence`·`/api/usage-ledger`·`/api/source-search`·`/api/history/replay`·`/api/history/retention`·`/api/history/cache-check`·`/api/history/daily`는 조회도 차단한다. 외부 인증은 ngrok 계층 담당이며 이 문서만으로 실제 로그인 성공을 주장하지 않는다. 새 API를 추가하면 원격 공개 범위를 별도 분류해야 한다.

PR #389 이후 모든 수동 JSON API는 Content-Type 한 필드의 application/json(선택 UTF-8)만 받는다. 중복/접두형식/다른 charset·손상 UTF8·외부 Origin은 콜백 전에 거절한다. 공개 Project는 선언 필드만 재구성하고 기본 오류 진단은 원문/임의 오류코드 대신 고정 범주만 기록한다. 실행 checkout은 실제 Git 등록·별도 common/git directory·역방향 연결을 확인하며 관찰 메타데이터만으로 실행 권한을 얻지 않는다.

[소유 실행](design/OWNED_EXECUTION.md)의 read-only·networkAccess=false·approvalPolicy=never와 외부 도구 차단은 기존 범위다. 선택 worktree 밖 읽기까지 격리된다는 뜻은 아니다. 사용자의 이 저장소 개발 승인과 제품의 실행 권한·운영 배포 승인은 별개다.

## 전송·수신 순서와 저장 건강도

로컬 앱은 `/api/events?delta=1`을 요청한다. 연결마다 전체 `baseline`과 stream revision을 받고 이후 변경된 최상위 영역/선택 영역 삭제만 `delta`로 받는다. 기준 revision이 일치하지 않거나 workspace가 바뀌는 손상 delta는 기존 상태에 억지로 합치지 않고 재연결해 새 baseline을 받는다. 원격 중계와 delta를 요청하지 않은 소비자는 기존 전체 `snapshot` 이벤트를 유지한다. 관측 replay는 최대1000개이며 초기 전체 상태보다 먼저 전달한다. stream revision은 저장 사건 seq·보드 revision과 다른 전송 기준이다.

느린 SSE 소비자별로 전송 중 frame과 아직 전송하지 않은 최신 snapshot 참조만 유지한다. write 버퍼 예산1MiB·진행 없는 stall5초·heartbeat15초를 적용하며 replay 순서를 보존한다. 이것은 메모리/전송 경계이고 소비자가 모든 중간 snapshot을 수신했다는 보장은 아니다. 재연결은 현재 전체 상태로 복구한다.

보드/초기/재접속 GET은 요청 이후 다른 snapshot을 받거나 더 늦은 GET을 시작했으면 화면 적용을 거부한다. seq/보드 revision이 같아도 Work·건강도 상태가 달라질 수 있고 재시작 뒤 낮은 seq도 유효하므로 클라이언트 수신/요청 순서를 별도로 사용한다. 이 보호를 서버 전체 상태의 전역 버전·원격 전송 인증으로 확대하지 않는다.

DB 저장 건강도는 관찰 local/Hook/Work와 분리된 `storage` 상태다. 시작 무결성 점검과 백업은 별도 worker에서 수행하고 실패해도 수집을 중단하지 않는다. 재시작만으로 세대를 소비하지 않으며 새 DB 크기가 기존 최대 세대의50% 미만이면 `backup-shrunk`로 큰 세대 보존을 우선한다. 복원·보류 해제·세대 삭제의 정확한 절차는 [루트 README의 DB 백업과 복구](../README.md#db-백업과-복구)를 따른다. 관제 앱은 실제 디스크/전원 장애 안전성을 이 합성 검증만으로 인증하지 않는다.

근거: [HTTP](../server/http.ts) · [publication](../server/snapshot-publisher.ts) · [SSE writer](../server/sse-client.ts) · [delta 수신](../shared/snapshot-delta.ts) · [수신 순서](../src/snapshot-order.ts) · [백업](../server/db-backup.ts). 관련 회귀는 [HTTP](../tests/http.test.ts), [전송](../tests/sse-client.test.ts), [delta](../tests/snapshot-delta.test.ts), [수신 순서](../tests/snapshot-order.test.ts), [설정](../tests/config.test.ts), [백업](../tests/db-backup.test.ts), [원격 중계](../scripts/remote-gateway.test.mjs)를 따른다.

## 공간·작업점·모바일

공통 배치 원본은 [room-designs.json](../src/office/room-designs.json)이며 [room-design.ts](../src/office/room-design.ts)가 Study로 읽는다. 아래 크기는 그 로컬 평면 단위다. **작업점 합계 40개는 표시 정원이나 동시에 실행 가능한 작업 수가 아니다.** 정원은 [layout.ts](../src/office/layout.ts)의 roomCapacity, 실제 표시 대상은 [runtime.ts](../src/office/runtime.ts)의 sceneSessions를 따른다.

<!-- room-contract:start -->
| ID | 방 | 크기 | 작업점 | 방 표시 상한 |
| --- | --- | --- | ---: | ---: |
| reading | 자료실 | 7.5 × 6.5 | 3 | 4 |
| editing | 개발실 | 7.2 × 5.8 | 2 | 4 |
| input | 사용자 자리 | 6.5 × 5.8 | 2 | 4 |
| planning | 회의실 | 6.8 × 6.4 | 5 | 4 |
| searching | 정보검색실 | 6.5 × 5.8 | 2 | 4 |
| executing | 서버실 | 8 × 6.8 | 6 | 6 |
| review | 검사실 | 6.3 × 5.6 | 2 | 4 |
| testing | 실험실 | 7.7 × 6.4 | 4 | 4 |
| meeting | 공동 미팅룸 | 7.2 × 6.8 | 5 | 4 |
| production | 제작 스튜디오 | 6.8 × 5.8 | 2 | 4 |
| lounge | 휴게실 | 6 × 5.6 | 3 | 4 |
| quota | 충전실 | 5.5 × 5.2 | 4 | 4 |
<!-- room-contract:end -->

12방·작업점 40개. 전체/작업 등 묶음 뷰는 최대 24명을 표시하며, 방별 상한과 선택 세션 우선 대체를 함께 적용한다. 상태점·말풍선·외형·착석 연출은 실제 업무 성공의 근거가 아니다. 현재 좌석·접근점·장애물·접점은 공통 room-designs.json과 [접촉 표면](design/contact-surfaces/README.md), [배치 편집](design/LAYOUT_EDITOR.md)을 따른다. 상태점은 [Office](../src/Office.tsx)의 독립 dotAnchor에 붙으며 선택·말풍선·이웃 배치나 sprite 경계에 따라 모서리로 옮기지 않는다. [초기 전체 공간](design/FULL_OFFICE.md)과 [당시 검증 평면](design/VERIFICATION_LAYOUT.md)의 좌표·대표 좌석·말풍선 모서리 정책은 작성 시점의 이력으로 구분한다.

모바일 [MobileScene](../src/mobile/MobileScene.tsx)은 데스크톱과 같은 [Office](../src/Office.tsx) 렌더러·12방 정의를 사용한다. 과거 3방 모바일 시안은 현재 구현 범위가 아니다. 화면 전환 조건은 [useMobileViewport](../src/mobile/use-mobile.ts)의 너비 680px 이하 또는 터치/거친 포인터에서 1024px 이하이며, 방 선택은 관측된 활동을 바꾸지 않는다.

PC/모바일의 [표시 설정](../src/DisplayControls.tsx)은 같은 수신 기록·선택을 사용하는 full/light/widget과 절전 표시를 제공한다. 작은 관제는 앱 내부 영역이며 OS 위젯이 아니다. 장면/에셋 owner 정리·숨김 canvas1×1·상한과 복귀 단일 snapshot/SSE는 [모바일 수명 계약](design/mobile-runtime/README.md)을 따른다. 유한 반복에서 전체 JS heap 증가가 남았으므로 장기 누수0·실기 배터리/FPS를 보장하지 않는다. 설치 manifest·명시 opt-in 정적 캐시는 고정 offline 안내를 제공하며 API/SSE/인증 HTML을 보관하지 않는다. 실기 설치·Wi-Fi/LTE·잠금/재부팅 수용은 미확인이다.

## 기준 검사의 의미

`node scripts/check-current-contracts.mjs`는 공통 방 원본·정원 코드와 이 표, 프로젝트 등록 목록 및 주요 로컬 링크를 검사한다. HTTP/정책 동작은 기존 HTTP·원격 테스트로 별도 확인해야 한다. 표 일치는 실행·화면·외부 자료·실제 기기·운영 상태 검증을 대신하지 않는다.

U008의 [공통 출처 sidecar](ARTIFACT_PROVENANCE.md)는 형식·검사기·실행별 staging과 floor-v4/root/full-v3/mobile-v1/runtime-v1 등의 제한 legacy 반입을 제공한다. 미해결 native 참조와 권리/과거 실행 unknown을 보존하며 전체 이관·모든 재생성의 자동 실행 기록은 후속이다. 이 문서를 과거 캡처 전체의 출처 검증 완료로 사용하지 않는다.

검토된31개 기계 변환 recipe와 `design:assets:prepare/pack/verify`는 [격리 실행기](../scripts/run-asset-stage.mjs)를 사용한다. 원본 입력·실제 도구 버전/해시·새 UUID 출력 snapshot을 기록하고 공개 자산 자동 채택/원본 삭제를 제공하지 않는다. 등록하지 않은 legacy 경로·원본/권리 unknown은 남아 있으며 OS sandbox나 전체 U008/U047 완료가 아니다.

## 기능 개발과 후속 검증

U009의 [격리 VM 500분 합성 수용](IMPROVEMENT_CHECKLIST.md#u009-기준별-대조)과 잔여 장애·시험 장치 검증을 구분한다. [#332 후속](https://github.com/Polalise/YBH_Company/issues/332)은 기존 기능 목표 달성 뒤 진행하며 모든 기능의 선행 조건으로 삼지 않는다. 현재 통합된 동작과 별도 후보의 검증·통합 상태는 [검증 이력의 읽기 경계](READING_CURRENT_AND_HISTORY.md#재개-후-검증-상태와-기능-작업의-순서)에서 구분한다.

## 합성 시연·고정 시각 검증

`/demo.html`은 실제 로그/API/SSE/DB/모델과 분리된12방 고정 합성 시연이며 PC/모바일 링크로 연다. 페이지·canvas 접근성 설명·연결 표시·부모/자식 발언·토큰·brief JSON/TXT 모두 합성으로 표시한다. 시간 압축은 실제 작업 시간/품질 증거가 아니다. [고정 환경 검증 계약](design/VISUAL_REGRESSION.md)의 Windows/Chromium·폰트 SHA·DPR2·UTC controlled clock에서 새 UUID 캡처/직접 검토/배타 기준 승인/정확 RGBA 차이를 분리한다. 서로 다른 환경은 비교 통과가 아니며 기준 자동 덮어쓰기는 없다.

PR #372의 입력 진단은 선택 설정 파일의 값 없는 출처/정의와 구조화 요청 표식을 대조한다. 실제 적용/모델 변경/정의 로드는 미확인이다. 기존 callback wire v1을 유지하고 v2는 명시 opt-in이다. PR #373의 같은 버전/기간 이력 분석은 명시 결과 분모·미확인·UTC 밀도/후속 요청·기록 pending·물리 세대 언급을 표시하며 실제 인과/업무 복구/동시 실행/파일 변경량을 인증하지 않는다.

PR #367의 선택 소유 예산은 UTC 일별 새 실행0–500회·회의0–200회·예약0–86400초·발언/실행1–120초 정책이다. 두 회의 역할은 같은 예약을 사용하고 취소/종료/사용량을 분리한다. 선택 원장이나 복구 쓰기가 잠기면 관제 조회는 유지하고 예산 미확인·새 실행 차단으로 표시한다. prepare/start는 재확인하며 금액 강제상한은 제공자 enforcement가 없어 보장하지 않는다.

## 개발 정적 파일 경계 보완 (2026-11-22, PR #405)

합성 private canary로 발견한 개발 정적 파일 노출은 PR #405에서 보완했다. Office 개발 middleware와 독립 Vite 진입점에 경로·별칭·symlink/junction 검사를 적용하고, production 정적 경로와 원격 중계에도 공통 요청 경계를 적용했다. 고정 head `10a802e`의 CI·로컬 전체1848개/원격18개·관련32개·실제7개 진입점 검증 후 `a7ff8c1`로 머지했다. 합성 비밀 원문 반환과 우회 회귀의 수용이며 실제 운영 비밀 노출 조사·모든 문자열의 비밀 탐지·물리 소거 인증은 아니다. U010은 이 보완 근거로 완료로 복구한다.
