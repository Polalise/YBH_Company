# 작업 카드의 GitHub PR 검사와 리뷰 관측

> 2026-11-09 읽기 경계: 설정·명시 URL·조회 제한은 본 계약과 [server/github.ts](../../server/github.ts)를 대조한다. 아래281개 시험·PR124 및 당시 실행 결과는 그 시점의 검증이며 현재 전체 시험·원격 상태·승인/병합 성공이 아니다.

2026-10-28 · #127 · 도입 우선순위 2

작업 카드에 명시적으로 연결한 GitHub PR의 head SHA·검사·리뷰·머지 여부를 읽는다. 외부 관측 결과는 수동 완료 기록·산출물 버전·세션 활동과 독립적이며 자동 댓글·승인·머지·실행을 수행하지 않는다.

## 사용 방법

1. 작업 추가·수정에서 **GitHub PR URL**을 입력한다. `https://github.com/owner/repo/pull/번호` 형식을 지원하며 쿼리와 fragment는 제거한다. 비우고 저장하면 연결을 해제한다.
2. 서버는 해당 프로젝트의 등록된 root에서 `origin`을 읽고 PR의 대상 저장소와 대조한다. fork PR도 대상 저장소가 등록 origin과 같으면 연결할 수 있다. 브랜치명·제목·세션 이름으로 PR을 자동 연결하지 않는다.
3. 카드의 **GitHub 상태 새로고침**으로 조회한다. 아직 조회하지 않은 카드는 결과를 만들어 표시하지 않는다. 필요하면 **화면이 보일 때 60초마다 조회**를 켠다. 선택은 현재 화면에서 유지하며 기본 꺼짐이다.
4. **검사별 결론과 검증 SHA**에서 head와 가상 merge commit의 검사·원문 링크를 구분해 확인한다. 리뷰의 GitHub 판정과 현재/이전 커밋의 개별 승인 기록을 함께 본다.

GitHub 연결 URL만 보드에 저장한다. 조회 결과는 서버 메모리 캐시에 보관하며 서버 재시작 후에는 다시 읽어야 한다. 조회·새 커밋·검사 통과·리뷰 승인·머지로 수동 작업 상태나 완료 근거를 덮어쓰지 않는다. 배포는 항상 **연동 없음 · 머지와 별도**로 표시한다.

## 서버 인증과 접근 범위

서버의 기존 GitHub CLI(`gh`) 인증을 사용한다. 서버는 `gh api graphql --hostname github.com --input -`로 고정된 읽기 query만 실행하고 owner/repository/PR 번호를 JSON 변수로 보낸다. 토큰을 출력·복사하거나 브라우저에 전달하지 않는다. 기존 자격 증명 자체의 권한을 변경하지 않는다.

현재 지원 범위는 GitHub.com이다. GitHub Enterprise·GitLab, 새 로그인 UI, 인증 토큰 발급·공유, 웹훅과 자동 PR 검색은 포함하지 않는다. CLI 미설치·인증/권한 부족·조회 시간 초과·API 제한은 정제한 오류로 표시하고 원문 CLI stderr나 GraphQL 오류 본문을 반환하지 않는다.

등록 프로젝트의 origin이 확인되지 않거나 대상 저장소가 다르면 연결 저장을 거절한다. 이미 연결한 뒤 origin이 바뀌어도 조회 때 다시 대조하고 해당 연결의 캐시를 숨긴다. 다른 프로젝트·URL의 이전 결과를 대신 보여주지 않는다.

## 관측 계약

| 정보 | 표시 근거 | 미확인 처리 |
| --- | --- | --- |
| PR 상태 | `state`, `isDraft`, `merged`, `mergedAt`, `mergeCommit.oid` | 닫힘만으로 머지를 추정하지 않음 |
| head/base | `headRefOid`, `baseRefOid`, 브랜치 이름 | 확인 시각 기준 SHA이며 현재 시점과 차이 날 수 있음 |
| head 검사 | PR 마지막 commit의 rollup과 commit OID | PR head와 OID가 다르면 검사 미확인 |
| 가상 merge 검사 | `potentialMergeCommit`과 부모 두 SHA | 현재 head와 base의 부모 관계가 확인되지 않으면 검사 미확인 |
| 검사 결론 | CheckRun status/conclusion 또는 legacy StatusContext state | completed와 성공을 구분. skipped·neutral은 실행 통과로 합치지 않음 |
| 리뷰 판정 | GitHub `reviewDecision` | null이면 필수 승인 충족을 추정하지 않음 |
| 개별 리뷰 | 사용자별 최신 의견 리뷰와 대상 commit OID, 요청 수 | 현재 head 승인과 이전 커밋 승인을 구분. 재승인 시 최신 의견을 사용 |
| 조회 시각 | 마지막 성공 시각과 마지막 시도 시각 | 오류 때 성공 시각을 새 시각으로 바꾸지 않음 |

한 번의 조회에서 head 검사 최대 100개, 가상 merge 검사 최대 100개, 최신 의견 리뷰 최대 100개를 읽는다. 부분 응답·알 수 없는 상태·검증 SHA 관계 불명확은 전체 통과로 표시하지 않는다. 이는 수집한 검사 결과이며 필수 검사 전체의 충족이나 merge queue 통과를 증명하지 않는다. merge queue·실행 attempt별 로그·배포 상태는 후속 범위다.

새 head를 확인하면 새 SHA와 그 조회의 검사 결과로 교체한다. 예전 성공 결과를 새 head의 성공으로 재사용하지 않는다. API 조회 실패 시 마지막 성공 결과가 있으면 **마지막 확인 결과 · 최신 상태 미확인**, 검사·리뷰에는 **이전 조회**를 붙인다. 조회 중에도 기존 결과는 이전 조회로 표시하며 성공 시각이 60초 이상 지났으면 오래된 결과로 표시한다.

## 조회 간격과 HTTP 경계

- 초기 연결만으로 원격 조회하지 않는다. 수동 조회 또는 자동 조회 선택으로 시작한다.
- 정상 결과 캐시 60초, 같은 PR의 수동 강제 조회도 최소 10초 간격이다. 동시 같은 URL 조회는 하나로 합친다.
- 전체 서버에서 새 query 시작 간격 최소 2초, 동시 query 최대 2개다. 한도에 걸린 요청은 이전 결과·대기 안내를 반환하며 무제한 큐에 쌓지 않는다. API 한도 오류는 최소 5분 기다린다. GitHub의 실제 제한이 더 길면 다음 조회도 계속 실패할 수 있다.
- 캐시 최대 100개, CLI 출력 최대 1 MiB·시간 10초, origin 조회 최대 3초다. 서버는 상시 polling 작업을 만들지 않는다. 보이는 화면에서 선택한 PR만 60초 간격으로 요청한다.
- `GET /api/github?taskId=<저장된 작업 ID>&refresh=1`은 연결된 작업만 조회한다. 임의 URL·저장소·명령을 받지 않는다. HEAD는 원격 query를 실행하지 않는다. 기존 Host·Origin·GET/HEAD 제한과 no-store 정책을 유지한다.
- 보드 저장의 비동기 origin 검증 이후에도 기존 revision 검사를 수행한다. 조회 중 PR 연결이 바뀌거나 삭제되면 늦게 도착한 결과를 해당 작업의 새 결과로 반환하지 않는다.

개인 휴대폰 중계기는 기존 GET 전달 경로를 사용한다. 연결 URL의 보드 저장은 기존 로컬 수동 쓰기 정책을 따르며 외부 중계기를 쓰기 가능하게 바꾸지 않는다.

## 코드와 검증

| 책임 | 코드 |
| --- | --- |
| URL·관측 타입 | [shared/github.ts](../../shared/github.ts) |
| origin 대조·고정 query·정규화·캐시·예산 | [server/github.ts](../../server/github.ts) |
| URL 보관·비동기 저장 검증·읽기 API | [board.ts](../../server/board.ts), [http.ts](../../server/http.ts), [index.ts](../../server/index.ts) |
| 수동 카드와 별도 관측 UI | [TaskBoard.tsx](../../src/TaskBoard.tsx), [PullRequestStatus.tsx](../../src/PullRequestStatus.tsx) |
| 회귀 사례 | [github.test.ts](../../tests/github.test.ts), [http.test.ts](../../tests/http.test.ts) |
| 합성 GitHub 경계와 실제 앱 검증 | [github-fixture.ts](../../scripts/github-fixture.ts), [verify-github.js](../../scripts/verify-github.js) |

브라우저 검증은 `OFFICE_PORT=4357`과 별도 `OFFICE_STATE_FILE`을 지정한 `scripts/mobile-runtime-probe.ts`의 메모리 DB를 사용한다. 해당 주소를 Playwright CLI로 연 뒤 `run-code --filename scripts/verify-github.js`를 실행하고 서버를 종료한다. 합성 GitHub query 경계·진행시킨 캐시 시계·제어한 화면 가시성/주기 콜백을 사용하므로 원격 CI를 실제 실행한 결과로 해석하지 않는다. 실제 GitHub 읽기는 기존 PR #124를 읽어 별도로 확인하며 외부 쓰기는 하지 않는다.

[검증 결과](github-verification.json): 전체 테스트 **281개**(GitHub 판정·캐시 17개와 새 HTTP 경계 3개 포함), 타입 검사·Vite 빌드, 실제 빌드 앱의 데스크톱·휴대폰 세로·가로 기능 검사, 기존 보드 저장/목록 갱신 회귀 **10항목**을 통과했다. 보드 회귀 스크립트의 오래된 모바일 연결 문구 선택자는 현재 `연결됨`에 맞췄다. 실제 기존 PR #124의 머지 여부·head·검사 없음·리뷰 요청 수 0을 읽었으며 원격 쓰기는 하지 않았다.

운영 서버·운영 DB·기존 카드의 PR 연결은 이 구현 작업에서 변경하지 않았다.

공식 계약: [GitHub PR GraphQL 필드](https://docs.github.com/en/graphql/reference/pulls), [GitHub CLI API와 표준 입력](https://cli.github.com/manual/gh_api).

## 수동 산출물 버전과 확인한 head의 문자열 대조 (U013 첫 단위)

> 2026-11-22 후속: 아래 문자열 대조는 기존 표시 계약으로 보존한다. 실제 파일/commit·검사 주석·diff 연결은 문서 끝의 U013 파일 근거 절을 우선한다. 과거 첫 단위의 미구현 목록을 후속 구현 부재로 읽지 않는다.

작업 카드에 수동 기록한 artifact.version과 사용자가 기존 버튼으로 명시적으로 조회한 PR head를 대조한다. 양쪽 모두 정확히40자리16진 Git SHA일 때만 대소문자를 정규화하여 일치/다름을 표시한다. 공백·약식 SHA·문서 버전·64자리 hash·손상·누락은 미확인이다. 조회 전에는 일치/불일치를 만들지 않는다. 연결 URL이 현재 카드·관측·관측 데이터에서 다르면 대조하지 않는다. 카드 PR 연결 변경은 기존 key로 조회 상태를 초기화하고, 버전만 변경하면 새 조회 없이 현재 기록과 재대조한다.

조회 중·실패·stale·성공 시각 부재/손상·미래 시각·60초 이상 경과한 결과는 이전 조회와의 대조이며 최신 상태 미확인이라고 표시한다. 새 head 조회 후에는 새 문자열로 계산한다. 일치는 파일/commit 존재·동일 저장소·조상 관계·산출물 내용/hash·출처·권리·검증 성공·수동 완료·배포를 인증하지 않는다. GitHub 검사/리뷰 판정과 독립된 안내이며 카드·revision·검토 연결을 변경하지 않는다.

PC/모바일은 같은 TaskBoard/PR 패널·순수 비교 함수를 사용한다. 새 API·DB·수집·자동 조회·외부 호출을 추가하지 않는다. U001/U008 현재 계약을 참조할 뿐 전체 출처 이관·원본/권리 입증을 완료했다고 표시하지 않는다. 정규 파일 식별·실제 artifact/hash/commit 증거 연결·CI annotations·diff 왕복 및 U013 전체 수용은 후속이다.

조회 버튼은 native button을 유지하고 조회 중 aria-disabled/aria-busy와 진행 문구를 표시한다. native disabled는 Enter 조회 직후 초점을 잃게 하므로 사용하지 않는다. 모든 수동/주기 호출은 기존 동기 loading ref에서 중복을 막는다. 조회 완료·실패 때 focus()를 호출하지 않아 버튼의 초점은 유지하되 사용자가 옮긴 초점은 되가져오지 않는다. 실제 스크린리더 발화·실기기 수용과 일반적인 전체 접근성 인증은 별도다.

## 수동 버전과 검사 대상 head의 문자열 대응 (U013 후속)

기존 검사 상세에서만 수동 버전과 검사 대상의 대응을 표시한다. 현재 명시적 PR URL/관측/응답의 연결과40자리 SHA 대조를 통과하고, head 대상이 정확히 하나이며 verified===true, 대상 SHA와 관측 head의40자리 문자열이 대소문자 정규화 후 같을 때만 수동 버전과 같은/다른 head 대상이라고 표시한다. 누락·손상·중복 head·미확인 연결·검증 플래그 부재/거짓·대상 SHA 불일치는 미확인이다. 새 head에서 옛 검사 SHA가 남으면 같은 대상으로 연결하지 않는다.

가상 merge는 수동 버전 문자열이 그 SHA와 같아도 직접 산출물 검사로 연결하지 않는다. stale·조회 중·실패·시각 미확인은 이전 조회와의 대조이며 최신 상태 미확인이다. 부분 검사·빈 검사·skipped/neutral·개별 결론과 기존 전체 판정은 변경하지 않는다. 대상 문자열 일치는 산출물 검증 통과·파일/commit 존재·동일 저장소/조상·권리·수동 완료를 인증하지 않는다.

기존 관측 자료만 사용하는 순수 함수와 PC/모바일 공통 상세 문구이며 새 API·DB·수집·네트워크·자동 조회·파일 탐색은 추가하지 않는다. 수동 상태·revision·검토 연결과 native 상세 펼침·키보드 초점은 유지한다. U013 전체 파일/hash/검증 근거 연결과 실제 기기·스크린리더·장시간 수용은 미완료다.

## U013 수신 검사 목록의 표시 개수

head/가상 merge의 이미 받은 검사 목록을 각각 처음10개부터10개씩 펼치거나 처음10개로 접는다. 대상당 기존 수신 상한100개를 유지하고 수신/표시/접힌 개수만 구분한다. 이름이 같은 검사도 합치거나 정렬하지 않는다. 전체 목록의 형식·상한·기존 정제 필드/링크 경계를 확인하지 못하면 표시 범위를 미확인으로 두고 일부나0개로 채우지 않는다.

기존 집계·SHA 연결·부분 검사·skipped/neutral·빈 검사·이전 조회 표식을 변경하지 않으며 표시한10개로 전체 통과를 다시 계산하지 않는다. 현재 PR 연결/대상 SHA/성공 조회 시각이 바뀌면 해당 목록의 표시 개수를 초기화한다. 조회 중에는 이전 사본으로 표시하고 새 결과를 자동으로 선택·실행하지 않는다. 오류/오래된 결과도 현재 상태로 승격하지 않는다.

두 native 버튼은 경계에서 aria-disabled와 실행 가드로 초점을 유지한다. 명시적 접기로 제거될 행의 검사 링크에 초점이 있을 때만 접기 버튼으로 동기 이동하며 다른 입력의 초점은 가져오지 않는다. 새 조회/저장·알림·타이머·반복 낭독·체크 승인/상태/수동 카드 변경·외부 호출은 없다. 기존 명시적 조회·옵트인 주기는 유지한다. 전체 U013 파일/검증 근거 연결·실기기/IME/NVDA·장시간 수용은 미완료다. [표시 범위](../../src/check-entry-window.ts)·[공통 목록](../../src/CheckEntryList.tsx)·[회귀](../../tests/check-entry-window.test.ts)를 따른다.

## U013 명시적 파일·commit·검사 근거 연결 (#343)

작업 카드의 **파일·검증 근거와 실행 미리보기**를 열고 산출물 ID/버전을 저장한 뒤, 같은 프로젝트의 지정 세션 checkout과 상대 파일을 명시적으로 고른다. 서버는 등록 프로젝트와 checkout의 common Git directory를 대조하고 일반 파일의 물리 세대 ID(dev/ino/birthtime)·SHA-256·바이트 수·실제 Git HEAD/blob 대응을 확인한다. common directory 일치는 저장소 묶음이며 같은 파일이나 같은 working tree를 뜻하지 않는다. 같은 이름의 다른 checkout 파일은 서로 다른 물리 ID다.

파일은 최대20개·각1MiB·합계4MiB다. 상대 경로 이탈·절대 경로 입력·ADS/장치 별칭·예약 이름·`.git` 내부·symlink/junction을 거부하고 하나의 열린 파일 descriptor의 전후 identity/stat와 경로를 확인한다. 내용은 해시 계산에만 사용하고 DB/API에 보관하지 않는다. Git blob의 원래 바이트와 비교하며 외부 diff/textconv/filter를 실행하거나 CRLF를 같은 바이트로 정규화하지 않는다. untracked·삭제·blob 부재·다른 바이트는 미확인/다름이다. 적대적인 동시 파일시스템 변경을 격리하거나 이후 변경을 잠근다는 보장은 아니다.

파일 근거는 카드 revision·수동 artifact ID/버전·checkout·HEAD·선택 파일 hash를 묶는다. 재확인 시 파일·카드·산출물·근거·세션/실행 범위가 달라지면 이전 성공을 새 성공으로 사용하지 않는다. 수동 artifact 문자열·수동 완료 기록·파일 바이트·외부 CI는 각각 별도 근거다. 파일을 다시 캡처하면 새 근거 ID가 생기고 기존 수동 검토 연결 확인은 사라진다.

명시적 재확인은 기존 GitHubObserver의 조회/캐시/예산을 사용한다. 최신60초 안의 ready/non-stale 응답에서 정확히 하나인 verified head 대상, 같은 실제 HEAD, 선택 파일의 HEAD blob 바이트 일치와 수집 검사 전체 passed를 확인한 경우에만 **같은 commit의 수집 검사 통과**다. merge 대상·이전 head·부분/빈/생략 검사·오래된/실패 응답은 통과로 만들지 않는다. GitHub 필수 검사 전체·실제 업무/배포 성공의 인증은 아니다.

기존 고정 읽기 query는 CheckRun마다 주석 최대20개의 path·level·시작/끝 line만 읽는다. message/rawDetails/로그·소스 본문은 요청하지 않는다. 누락·손상·추가 페이지는 주석 일부/미확인으로 표시한다. 소스 링크는 검사 대상의 고정 commit과 검증된 상대 경로/행으로 구성하며, PR의 `/files` 링크와 함께 원래 관제 탭을 유지한 채 확인할 수 있다. 주석의 수나 표시 범위가 검사 판정을 바꾸지 않는다. 필드 근거는 [GitHub GraphQL Checks 공식 schema](https://docs.github.com/en/graphql/reference/checks)다.

`/api/task-evidence`는 **로컬 전용**이다. GET/HEAD는 보관 메타데이터만 읽고 파일/GitHub를 새로 조회하지 않는다. 파일 확인·다시 확인·검토 연결·게이트 설정·수동 구간·명시 삭제는 Origin·JSON·`X-Office-Intent: manual`이 맞는 POST(최대32KiB)로만 수행한다. 서버 전체 동시에2개·같은 작업1개의 근거 요청만 처리하며 자동 재시도하지 않는다. 개인 원격 중계는 이 경로의 조회도 upstream 전달 전에 차단한다. source 파일 경로/원문 오류는 예외 응답에 싣지 않는다.

근거는 SQLite의 별도 표에 작업당 현재 사본1개·최대500작업, 수동 구간 최대1000개로 보관한다. 명시 삭제는 해당 근거·선택 게이트·수동 구간을 지우며 원본 파일/카드/관찰 사건은 바꾸지 않는다. DB 백업·잔여 바이트의 물리 소거를 보장하지 않는다. [실행 미리보기/게이트](TASK_DEPENDENCIES.md#u026-현재-파일검토검사선행슬롯-dry-run-343)와 [기록상 파일 구간](FILE_IDENTITY_LIMITS.md#u014-선택-파일과-기록상-도구-구간-343)은 별도 계약이다.

코드: [task-evidence DTO](../../shared/task-evidence.ts) → [로컬 근거 관리자](../../server/task-evidence.ts)·[HTTP](../../server/http.ts) → [공통 패널](../../src/TaskEvidencePanel.tsx). 회귀: [실제 임시 Git worktree/파일/버전/게이트](../../tests/task-evidence.test.ts), [GitHub 주석 정규화](../../tests/github.test.ts), [원격 차단](../../scripts/remote-gateway.test.mjs). 합성 PC/모바일 브라우저는 [전용 fixture](../../scripts/task-evidence-probe.ts)와 [CLI 검증](../../scripts/verify-task-evidence.js)을 사용한다. 실제 기기·보조기술·장시간·운영 배포를 합성 검증으로 대신하지 않는다.

Git 읽기는 상속된 `GIT_*` 환경을 제거하고 등록 origin은 `config --local`에서 읽는다. 일반 환경과 GH 인증은 유지한다. replace object·프로토콜·lazy fetch를 차단하고 partial/promisor clone은 근거 미확인으로 거부한다. PR335 후보 `a65dbc051911e01cc956c01133ad56dd1787d3b9`의 `server/artifact-file-evidence.ts`·`server/artifact-file-diff.ts`를 대조해 이 격리 원칙을 적용했으며 후보 전체 구현을 병합하지 않았다. [환경 오염 회귀](../../tests/git-read-environment.test.ts)는 다른 Git directory와 config 주입이 등록 origin을 바꾸지 못하는지 검사한다.

## #460 합성 GitHub PR 관측의 현재 staging 경계

현재 명시 진입점은 `node --import tsx scripts/run-mobile-runtime-capture.mjs --root <등록-linked-worktree> --cli <명시 기존 CLI> --case github`다. `verify-github.js`는 adapter 없는 직접 callback을 context/브라우저/고정 PNG 쓰기 전에 거절한다. 기존11profile의 선택명·기본 명령·촬영 규격은 바꾸지 않는다. 원281시험·실PR124조회·과거 github-verification.json은 검증 이력이며 재실행하거나 현재 네트워크 인증으로 바꾸지 않는다.

기존 factory의 `githubFixture`는 fetch mock이 아니라 `repository/read/now` 함수 주입이다. board URL 검증과 GitHubObserver 둘 다 이 경계를 사용하므로 Git origin 읽기·gh/API/계정/토큰 조회는 실행하지 않는다. scenario가 합성 시계를60,001ms씩 진행시키며 실제 대기/원격 제한 측정과 구분한다. GitHub fixture와 메모리 App/HTTP/SSE/factory/API/제품 코드는 변경하지 않는다. 이 case는 수동 카드의 PR 표시와 보드 불변을 검사하고 실제 파일·commit을 읽는 별도 U013 task-evidence/linked-worktree 전제를 요구하지 않는다.

원 결과의8flag에 기존 `queries===0` opt-in 단언을 별도 flag로 명시해9×2를 기록한다. 잘못된 origin URL400/미저장→정규URL저장, head교체·이전성공 제거, 실패의 stale/checkedAt 보존·복구, 변경요청 후 재승인·현재/이전 SHA 승인 분리, closed/merged/배포 미연동, 수동 완료·board revision 불변, hidden polling 중지/visible 복귀와 overflow 단언을 유지한다. 각 reset 단계의 POST2회(거절400 한 번/정상저장 한 번), UI GitHub GET11회/주입read9회·SSE1개를 수치로 대조한다. 실제 필수검사/merge queue/업무/배포 성공은 인증하지 않는다.

PNG3장은 PC1360×950·mobile390×844·가로740×390이다. merge 관측과 foreground polling 재개/해제 뒤 SHA세부를 연 시점의 수동 completed/board revision1을 기록하며 서로 다른 크기를 같은 기기로 소급하지 않는다. per-case context는 SWblock·외부origin abort·다운로드 거절·동일 token 인증을 적용하고 숨김/60000ms timer override를 finally 복원한다. 기존 격리 CLI/environment/registry·소유 writer/child/listener 종료·선택 source/build/end·3PNG 전체decode/같은 검증Buffer의 JSON/해시 bijection을 연결한다. raw 오류/응답/토큰·snapshot은 report에 복사하지 않고 partial 단계와 고정 오류만 보존한다. 입력64개/64MiB와 기존 출력 한도는 유지한다. 실GitHub·원격 인증·실기기·브라우저 실행 image·권리·과거 귀속 unknown은 해소하지 않는다.

실제 source는 clean `fa55d543755234708987775550ae50078b0eb9bf`, run `3693f07f-3069-466e-a099-362f30947efd`/record `35c81729-1aca-4fa0-b064-0610cc88e469`다. 2026-11-22T06:45:58.747Z–06:46:17.432Z의1회/18.685초에 완료했고 추가 촬영은 없다. 입력64개/1,595,650B·출력7개·sidecar73파일, PC/mobile 각9check·각POST2(2001/4001)·loopback GitHub GET11/주입read9·SSE1·manual completed/board revision1과 원sessions/events/seq 불변을 확인했다. hidden/timer 복원true/contextclose2, fixture/listener/writer/CLI 종료·child 출력 상한·source/end clean 동일이 모두true, errors는 빈 배열이며model0이다. 실제 GitHub/gh/origin/API/account/token 조회는 하지 않았다.

동일 strict reader가 실제 저장 JSON/PNG의 허용 역할·SHA·bijection과 같은 검증 Buffer의 parse/fullDecode를 재수용했다. PNG는1360×950/85,156B,390×844/35,741B,740×390/23,795B이며 직접3장도 열람했다. 원 script의 heading scroll 위치를 유지해 수동 카드/PR heading·조회 control을 보여주며 모든 PR 세부 facts를 같은 화면에 담은 전체 시각 수용은 아니다. 산출물 버전은 미기록이고, 미래로 진행시킨 합성 clock 때문에 별도 artifact 문자열 대조의 ‘이전 조회·최신 미확인’ 표시도 유지된다. 이를 실제 파일/원격 CI나 현재 wall-clock 인증으로 바꾸지 않는다.

초기 작은 ready 검사에서 테스트 요청이 `revision` 대신 다른 필드를 보내409를 받은 실패는 보존했다. 현재 API 필드로 테스트만 교정한 뒤 mock/ready 전제를 확인했으며 원 UI 단언을 약화하지 않았다. bare Node/tsx bootstrap FIRST·실 raw callback의 pre-UI/첫 navigation 실패 `{report}`/close·mock 조회 경계·기존11profile·reader 거절을 포함한 관련25개는 source `d9db9cf`에서42.32초에 통과했다. 이후 source `fa55d54`의 변경은 verifier trailing whitespace 제거와 실제 init의 hidden/timer 복원 VM 반례뿐이며 해당1검사·타입/fresh build31.07초·remote18·문서898/2366을 통과했다. 검사 수를 같은 source의 새 전체26개 결과로 합산하지 않는다. 수용 요약은 소유 output/github-capture-460/ACCEPTANCE.json에 보존하고 이후 문서 기록을 실제 source의 재실행으로 세지 않는다. 실기기·실계정·브라우저 binary·권리 unknown과 원281시험/PR124 검증 이력은 그대로다.

후속 main e8d2585 통합 head `c83a768`은 실제 source와 별도다. ARTIFACT의 #454/#460 EOF 충돌은 두 원문 절을 모두 보존해 해결했다. 선택30개(verifier+29source)와 제품 src/shared/public/server의 Git diff가 없고 새 build의28개 배포 파일 SHA/바이트가 실제 fa55 기록과 모두 같음을 확인했다. 통합 뒤 영향6검사2.227초·타입/fresh build30.72초·remote18·문서898/2366을 통과했으며 실제 브라우저를 다시 실행하지 않았다. 이후 변경은 이 결과 문단뿐이다.

수치 명칭 주의: 보관 phase의 `hiddenQueries:10`은 원 verifier의 `const count` 즉 **숨김 진입 전 누적 조회수10**이다. 숨김 중10회가 발생했다는 뜻이 아니다. 원 단언 `queries===count`로 숨김 신호/주입 timer 동안 증분0을 확인했고, visible 복귀 뒤 누적은11이었다. 원 fa55 run/정제 JSON·코드는 변경하지 않고 이 의미를 별도로 명시한다.


## task-evidence 현재 재현의 격리 staging (#487)

현재 명시 명령은 `node --import tsx scripts/run-task-evidence-capture.mjs --root <등록된 전용 워크트리> --cli <기존 명시 CLI>`의4개 옵션 인자뿐이다. 과거 task-evidence-probe의 top-level Git/DB/server 시작은 guarded exported factory로 바꾸고 직접 진입은 시작 전 거절한다. entry의 실제 tryblock과 Node argv를 통해 보고 명령을 교차검사하며 논리 case/owned-session을 실행 옵션인 것처럼 기록하지 않는다. 이전343 검증은 당시 이력으로 보존한다.

매 runUUID/fixture-state 아래 새 독립 repository와 probe branch의 실등록 checkout·emptyconfig/template/hooks만 만든다. 상속 GIT_*·global/system 설정/속성/제외파일·프로토콜/replace/fsmonitor/gpg/자동maintenance를 격리하고 Git명령은10초/128KiB로 제한한다. UNC/device/relative/alias·기존 state 재사용을 거절하고 예상 gitdir pointer를 follow 전에 대조·backlink/실등록을 Store/listener 전 확인한다. 자기 Git/DB 자료는 삭제하지 않고 운영/사용자/YBH Git·예산helper·제품/API를 변경하지 않는다.

원 sample/session1/task1/review1·실 TaskEvidenceManager·HEAD/blob/hash와 synthetic GitHub 함수/실행 view-only403을 유지한다. PC1440×1000/mobile390×844 touch/isMobile/reduced 두 단계의 원단언을 그대로 수행한다. 원PNG2는 검토연결/게이트/수동구간 종료 표시 뒤 **file/card변경 전** viewport 시점이다. 이후 file-change의 오래된 성공 무효화·cardr2의 명시 차단·executionPOST0을 검사한다. capture/review/gate/interval-start/interval-end/refresh/refresh의7POST/단계와 reset/change/card-change 소유제어·before/captured/after 진단GET·handler 기록을 분리하고 새 count AC/전체불변을 추정하지 않는다. 새12초 wait override 없이 원래 Playwright대기와 CLI120초를 유지하며 실패는 고유 partialPNG/고정오류로 보존하고 자동retry/fallback/시간증대하지 않는다.

선택source38개는기존source-role boundedpack,build/index/project는직접입력으로64개/16MiB개별/64MiB합계 pre-read·actualsize end/fullmetadata roster·reported/request/index-original-SHA/capturejoin을사용한다. runtime Git HEAD/blob/파일SHA/버전·phaseproof6/handler closure는실행중관측 output이며초기input으로소급하지않는다. .git/SQLite/샘플본문을sidecar에복제하지않고정확allowlist/해시·정제metadata와같은Buffer JSON/PNG전체decode·Store/SSE/server/context/CLI/writer독립정리를연결한다. 성공은2PNG+phaseproof6+metadata7의15outputs이며실제결과는해당source/run으로후속기록한다. 실제GitHub/CI/모델/권한·물리파일의미래불변·바이너리귀속·전체dependency/권리/실기기/장시간/전체U008 인증이아니다.


#487 실제1회는 clean `71773dde61a525901e8822a4176bae868e19eec7`, run `2668bee7-c1c2-4648-bf71-da8e6470d818`/record `32c5dc31-a3cc-417e-a40f-36b495ab0c6e`에서2026-11-22T09:27:02.394Z–09:27:33.167Z(30.773초)에 완료했다. 입력36개/1,439,054B·선택source38·출력15개·sidecar53파일이며 원변경전 PNG는1440×1000/126,154B·390×844/56,560B다. 동일/관제 strict reader의 해시/전체decode와 두 이미지 직접 열람을 확인했고 추가 촬영하지 않았다. desktop은SHA/HEADblob·검토/게이트·종료interval를 보여주고 mobile은ready/hash/review/gate·구간설명까지 보여주며 종료interval은 하단프레임 밖이다. 원viewport/스크롤시점은 그대로이며 모든DOM상태의 화면전체 동시시각수용이 아니다. 구간종료는 DOM단언/정제proof와 구분한다.

각phase의 UI7POST/200과handler총14개·reset/change/card-change6개·before/captured/after6진단은 별도 기록이다. 파일변경 뒤 fresh/eligible false, 카드r2 뒤 명시 task/artifact/files/review 차단을 확인했다. 마지막refresh도HTTP200과차단근거이며409가 아니다. 각단계의session1/event0/seq0은 이 합성fixture의 측정값이며 모든현실관측의 불변을 뜻하지 않는다. 독립Git/등록WT와27B샘플의 SHA/HEADblob 일치를 확인한 뒤 수동검토/게이트·종료구간을 연결했다. 마지막샘플은 의도된18B변경으로 남고 board/task revision2·eligiblefalse이며, 이소유Git/SQLite는 삭제하지 않았다. executionPOST/모델/provider/실GitHub/gh/origin/API조회0,contextclose2와Store/fixture/SSE/TCP/writer/CLI종료·source/end가 모두true다. 실제브라우저 함수는 합성GitHub/review/403실행표면과 실로컬파일·Git근거의 조합이며 실CI·실행권한·원본권리·실기기 인증으로 바꾸지 않는다.

작은검증은 factory4(불변1d2116d)·capture6(546a83b, 후속타입주석만변경)·기존근거/Git환경15, 타입/freshbuild17.79초·remote18·문서898/2390을 통과했다. 초기 fake의 고정샘플bytes25와 실제27 불일치로 브라우저 전 실패한자료는 그대로 보존했고 fake가 실제Git값을 사용하도록 교정했다. 이어 테스트타입 두곳을 보완했다. 이실패를 실제UI실패로 세거나 서로 다른source의 검사를 새전체결과로 합산하지 않는다. 신규12초 대기override는 실제실행 전에 제거해 원대기/CLI120초를 유지했다.


후속 main `b9a53b6`의 attention/meetings staging 통합은 원실행과 별도다. union `d989dbd5a37fdc70eb98eb9204349f1c664a00ef`에서 원 actual archive를 다시 decode해 선택source38개, project4개, index+배포28개(합29)의 현재bytes/SHA가 모두 같음을 확인했다. source identity를 담은 visual-build.json은 이 바이트동일 비교에서 제외하고 새commit/inputDigest·final-files28 일치를 별도 확인했다. 통합 타입/freshbuild16.07초·문서898/2390을 통과했고 helper/factory변경·fake/full중복·UI재실행은 없다. 이후 변경은 이결과 문단뿐이며 원717/run2668의 재실행이나 전체dependency/실GitHub/권리 수용으로 설명하지 않는다.
