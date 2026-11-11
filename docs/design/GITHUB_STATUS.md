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


## PR 패널과 산출물 대조의 확인 시각 판정

상단 검사·리뷰, 검사 목록과 산출물 대조는 같은 확인 시각 판정을 사용한다. 조회 중·오류·stale 또는 성공 시각 누락/손상/미래·현재 시각 미확인·60초 이상 경과는 이전 조회이며 최신 상태 미확인으로 표시한다. 확인 시각이 손상되거나 미래인 응답을 최신 검사 통과로 표시하지 않는다. 기존 조회 주기·원격 요청·수동 기록과 검사 집계는 유지한다. 이 판정은 받은 시각 값의 일관성 검사이며 서버 시계 동기화 인증이 아니다.

## U013 명시적 로컬 파일·버전 근거 (U014 식별 기반)

로컬 루트에서 yarn inspect:artifact --project <등록 ID> --checkout <절대 경로> --file <상대 경로> [--version <전체 commit SHA>]를 명시적으로 실행한다. config/projects.json의 활성 프로젝트 하나만 선택하며 읽기 전용으로 로드한다. 기존 로컬 Work 매핑 이관·설정 쓰기를 실행하지 않는다. HTTP·원격 중계·보드/수집·상시 탐색·네트워크 호출은 추가하지 않는다. 출력에는 로컬 절대 경로가 있으므로 공개 자료로 자동 발행하지 않는다.

[검사기](../../server/artifact-file-evidence.ts)는 선택 checkout이 실제 Git 최상위이고 등록 프로젝트와 같은 common Git directory인지 확인한다. [기존 텍스트 정책](../../server/meeting-source.ts)의 명시 상대 경로·확장자·숨김/설정/의존성 제외·32 KiB/1500줄/유효 UTF-8 상한을 재사용한다. 파일 경로의 symlink 구성요소를 거부하고 정규 경로·checkout·공통 Git·SHA256·전체 HEAD 및 HEAD blob의 실제 바이트 대조를 반환한다. working tree의 CRLF를 LF로 바꾸거나 dirty/untracked 파일을 commit 파일로 인증하지 않는다. Git 자식은 상속 GIT_* 지정을 제거하고 고정 읽기 명령·3초/64 KiB 제한을 사용한다. partial/promisor clone 설정은 object 조회 전에 거부하고 자동 object fetch를 시도하지 않는다.

fileId는 정규 경로, repositoryFileId는 공통 Git directory와 저장소 상대 경로로 만든 별도 SHA256 식별자다. 같은 이름/다른 디렉터리는 둘 다 다르고 linked checkout의 같은 저장소 상대 파일은 실제 fileId가 다르며 repositoryFileId만 공유한다. Git 상대 경로의 대소문자를 합치지 않는다. 검사 앞뒤 파일 hash·경로·HEAD·공통 Git을 다시 대조하나 원자적 파일시스템 snapshot이나 모든 alias/hardlink 탐지는 아니다. 수신 사건 당시의 파일 ID·최근 작업 구간을 추정하지 않으며 U014 충돌 안내·잠금·소유권·자동 중단을 구현한 것으로 표현하지 않는다.

선택 version이 전체40/64자리 commit SHA일 때만 이번 로컬 HEAD와 문자열 대조한다. 현재 PR head·origin·CI annotation·diff·수동 작업 완료와 연결된 인증은 아니다. 이후 새 commit/파일 변경이 생겨도 기존 영수증을 최신 근거로 자동 승격하지 않는다. U013의 UI/작업 연결·현재 PR/검사·diff 왕복 및 U014 최근 구간 기반 advisory는 후속이다.

[타입](../../shared/artifact-file-evidence.ts)·[CLI](../../scripts/artifact-file-evidence.ts)·[회귀](../../tests/artifact-file-evidence.test.ts)는 시험 소유 임시 Git/linked worktree로 tracked/dirty/untracked·줄바꿈·동명 파일·설정/경로/용량 거부·새 commit·CLI·상속 Git 오지정을 검증한다. 운영 DB/저장소를 바꾸거나 실제 공급자/CI를 실행하지 않는다.

### 작업 카드의 명시 파일 확인

작업 카드의 로컬 파일 근거 확인은 입력한 checkout·상대 경로만 수동 POST /api/artifact-file로 확인한다. 서버가 현재 보드/카드 revision·프로젝트·산출물 ID/이름/버전·PR 연결을 복사하고 파일 확인 전후 같은지 재대조한다. 입력한 선택 경로도 응답 binding에 포함한다. 변경·삭제·중복·누락은409, 동시 확인은503으로 거부하며 큐/자동 재시도·보드/DB 저장을 만들지 않는다.

Host/Origin/manual intent·JSON/유효 UTF-8·16 KiB 한도를 검사한다. GET/HEAD는 파일을 읽지 않으며 원격 중계는 GET/HEAD도 upstream 전에 차단한다. 응답은 no-store이며 snapshot/SSE에 복사하지 않는다. 로컬 UI에만 절대 경로를 보여 준다.

PC·모바일 공통 카드에서 요청 시점 scope와 입력을 대조하고 지연 응답·입력 변경/복귀·기록 비우기 후 옛 응답을 채택하지 않는다. 다른 workspace는 기록을 재사용하지 않는다. 같은 기록도 파일/HEAD를 자동 추적하는 현재 인증이 아니며, 다시 확인한 dirty 바이트와 같은 로컬 HEAD 문자열을 별개로 표시한다. 새 카드/파일 변화는 직접 다시 확인한다. PR/CI·diff 왕복과 U014 사건 시점/최근 구간 advisory는 계속 후속이다.

### 파일 확인과 PR head의 명시적 동시 대조

작업 카드에서 연결한 PR head도 함께 확인을 선택한 뒤 확인 버튼을 누를 때만 기존 GitHubObserver의 읽기 예산/캐시로 PR을 조회한다. 선택하지 않으면 origin/PR 조회를 추가하지 않는다. selected checkout과 등록 프로젝트 root의 origin이 연결한 PR 저장소와 모두 같아야 한다. origin은 GIT_* 환경 오지정을 제거한 고정 로컬 config 읽기로 확인하며 raw remote URL을 반환하지 않는다.

PR 조회 전후 파일·checkout/common Git·바이트 hash·HEAD/blob 및 양쪽 origin과 작업 바인딩을 다시 확인한다. 중간 변경은409이며 결과를 다른 파일·새 버전에 붙이지 않는다. 같은 common Git이라도 worktree별 origin이 다르면 거부한다. 기존 PR 조회 실패/오래된 캐시·시각 손상/미래·60초 경과는 이전 조회로 표시한다.

공개하는 추가 결과는 정규 PR URL/저장소·확인한 head/시각·이전 조회 여부·로컬 HEAD 문자열 대조·정확한 단일 verified head 검사 대상의 연결 여부뿐이다. check 원문·annotations·결론·raw 오류를 복사하거나 새 통과 판정을 만들지 않는다. merge 대상은 파일 head 검사로 바꾸지 않으며 새 로컬 commit에 옛 검사 대상을 연결하지 않는다. dirty/untracked 바이트와 같은 HEAD 문자열도 별개다. 이는 파일 확인 기록과 PR 조회 기록의 제한적 연결이며 CI annotations/diff 왕복·원자적 snapshot·실제 완료·전체 U013/U014 수용은 후속이다.

origin 확인 뒤에도 같은 작업 바인딩인지 검사한 후 요청한 PR URL/프로젝트를 GitHubObserver에 전달한다. 관측기는 현재 카드와 이 기대 범위를 조회 전에 대조하고 프로젝트 ID를 문자열로 고정해 await 뒤 가변 카드 객체의 변경을 따라가지 않는다. 범위 변경은409이며 다른 PR로 query를 옮기거나 응답을 채택하지 않는다.

파일 HEAD의 검사 대상 연결은 선택 파일이 HEAD에 있는 일반 파일이고 실제 바이트가 같을 때만 허용한다. dirty·미추적·지원하지 않는 mode는 로컬/PR HEAD 문자열이 같아도 검사 대상 연결을 미확인으로 둔다. 선택 바이트가 HEAD에 없는 경우의 회귀는 tests/file-pr-evidence.test.ts·task-file-evidence.test.ts·task-file-evidence-state.test.ts를 따른다.

### 선택 파일의 로컬 버전별 변경 구간

PR head 동시 대조를 선택한 뒤 선택 파일의 버전별 변경 구간도 확인을 별도로 선택해야 diff를 읽는다. 선택하지 않으면 기존 파일/PR 확인만 수행한다. compareDiff는 comparePr가 true인 경우에만 허용하며 선택 플래그·작업/보드/입력 범위를 응답과 대조한다. 확인 중 선택 변경·기록 비우기는 늦은 응답을 채택하지 않는다.

선택 바이트가 일반 HEAD blob과 같고 조회한 PR head가 같은 전체 SHA이며 PR 조회가 이전 자료가 아닐 때만 대조한다. 조회한 base/head가 로컬에 있고 공통 조상이 정확히 하나인 경우 그 공통 조상에서 head까지 선택한 동일 상대 경로를 비교한다. base 브랜치의 이후 변경을 선택 파일의 이전 버전으로 섞지 않는다. shallow/partial/promisor clone·부족한 이력·모호한 공통 조상·dirty/untracked 파일은 미확인으로 둔다. 자동 fetch·rename 추정·체크아웃 변경은 없다.

각 blob은 일반 파일·유효 UTF-8·32 KiB/1500줄 이하만 읽는다. Git diff는 고정 SHA/리터럴 경로·0줄 문맥·외부 diff/textconv/색상/rename 비활성화·3초/64 KiB 제한으로 실행한다. replacement ref와 pager를 사용하지 않는다. 최대50개 hunk의 이전/이후 줄 위치만 공개하고 본문·함수명·raw 오류는 버린다. 상한 초과·잘린 결과는 일부만 성공한 것으로 표시하지 않는다. 파일·HEAD·origin·작업 바인딩을 diff 이후 다시 확인한다.

PC/모바일 공통 화면에서 변경 구간의 이전/이후 줄을 고정 commit SHA의 GitHub blob 링크로 연다. 추가/삭제 쪽에 실제 줄이 없으면 해당 링크를 만들지 않는다. 링크를 여는 것은 사용자의 명시 동작이며 자동 외부 이동은 없다. 경로 구성요소를 개별 인코딩하고 새 탭에 noopener/noreferrer/no-referrer를 적용한다. 이는 로컬 Git 이력의 제한된 대조이며 GitHub 화면의 diff 재현·CI annotations·검사/리뷰 통과·현재 원격 파일·수동 완료 인증이나 전체 U013/U014 수용은 아니다.

구현은 shared/artifact-file-diff.ts·server/artifact-file-diff.ts·src/ArtifactFileDiffView.tsx와 기존 작업 범위 검사기를 따른다. tests/artifact-file-diff.test.ts는 시험 소유 Git 저장소에서 실제 공통 조상·추가 파일·변경 구간·이력/바이트 불일치·외부 명령/replacement ref·상한·응답/작업 범위 변경을 확인한다. 운영 DB·실제 CI/공급자를 사용하지 않는다.

### 선택 파일과 같은 head의 CI 주석 위치 연결

기존 명시적 PR 조회/선택한 조회 주기는 CheckRun마다 앞5개 annotation의 경로·줄 범위·심각도와 checkSuite commit SHA를 읽는다. 메시지·제목·rawDetails·annotation URL은 query에 넣지 않는다. head/merge 각100개 검사·CLI10초/1MiB·조회 간격/캐시/전역 예산을 유지하고 추가 페이지·별도 query·타이머는 만들지 않는다. 주석 부분 수신은 기존 검사 결론과 별개이며 aggregateChecks 판정을 바꾸지 않는다.

정규화는 CheckRun suite commit이 대상 전체40/64자리 SHA와 같을 때만 주석 메타데이터를 공개한다. 상대 경로·300자·제어/방향 문자·역슬래시/콜론/traversal·공개 redactor·정수 줄 범위·NOTICE/WARNING/FAILURE를 검사한다. 손상된 연결은 미제공이고 제외된 행·5개 초과·페이지 잔여·수신/전체 개수 차이는 일부 수신으로 유지한다. 같은 검사 이름/주석을 합치지 않는다.

로컬 파일 패널에서 PR 동시 확인을 선택한 요청만 최종 파일·HEAD·origin·작업 바인딩 확인 뒤 선택 파일 주석을 연결한다. 현재 조회 시각·정확한 단일 verified head·같은 일반 HEAD blob 바이트·선택 상대 경로의 대소문자까지 정확한 일치가 필요하다. merge/옛 run SHA·dirty/untracked·이전 조회는 연결하지 않는다. 앞100개 검사에서 선택 파일에 맞는 줄 위치를 최대20개 반환하고 파일 줄 밖/누락·미지원 metadata/더 많은 일치는 일부 또는 미확인이다. 주석이0개인 수신 결과를 전체 annotation 부재나 검사 통과로 바꾸지 않는다.

PC/모바일 공통 패널은 검사 이름·심각도·고정 head SHA의 파일 줄 링크만 표시한다. 주석 본문 수집·CI 재실행·수동 완료 인증·전체 CI/attempt/log/merge queue 수용은 후속이다. 기존 캐시에 주석이 없으면 미확인으로 유지하며 자동 강제 갱신하지 않는다. 서버 query/투영/client/실제 React 렌더 검증은 tests/check-annotations.test.ts를 따른다. 이 단위는 가벼운 검증으로 한정하며 새 production 빌드·브라우저/실기기·실제 GitHub 주석 조회는 수행하지 않은 것으로 별도 인계한다.

공식 필드 계약: [GitHub CheckRun·CheckSuite·CheckAnnotation](https://docs.github.com/en/graphql/reference/checks). 구현은 server/check-annotations.ts·shared/file-check-annotations.ts·src/FileCheckAnnotationsView.tsx다.

### U014의 최근 명시 편집 대상 식별 수집 기반

첫 단위는 실시간 Claude Edit/Write/MultiEdit 요청의 명시 file_path만 대상으로 한다. 같은 원본 기록에 문자열 sessionId·절대 cwd·실제 발생 시각이 있어야 하며 원본 cwd 없이 현재 Session.checkout/표시 이름/도구 결과/셸 문장에서 경로를 복구하지 않는다. 현재 checkout/등록 root는 읽기 허용 경계로만 사용한다. 명시 cwd가 이 경계와 다르거나 Git 최상위가 아니면 미확인이다. Hook·Work 및 Claude subagent ID 형식의 확장은 이 식별 기반 단위에 없다. 제한적 Codex 절대 경로 후속은 아래 절을 따른다.

발생→수신→해석 시각 순서와 발생 후30초/수신 후5초의 입장 조건을 확인하고 historical:false에만 해석을 시도한다. 처음 불러온 이력·재시작 복원·오래되거나 미래/누락 시각은 새 정규 ID를 만들지 않는다. 한 원본 기록의 최대3개 편집 요청만 해석하며 더 많으면 일부 표식이다. 단일 작업자·큐 없음·500ms 응답 상한을 둔다. 취소할 수 없는 FS 대기가 남으면 완료까지 작업자 슬롯을 유지하고 이후 입장을 거절하며, 기한 뒤 새 읽기는 시작하지 않는다.

서버는 파일 본문·HEAD/object·명령 실행 없이 경로와 작은 Git 식별 메타데이터만 읽는다. .git/commondir 텍스트는 각각4KiB 이하로 제한하고 등록 프로젝트와 common Git directory가 같은지 앞뒤 확인한다. 경로 깊이32·숨김/설정/의존성·외부 경로·symlink 구성요소·디렉터리·없거나 아직 생성되지 않은 파일·hardlink는 미확인이다. 정규 실제 경로 SHA256 fileId, 공통 Git+저장소 상대 경로 SHA256 repositoryFileId, checkout SHA256만 보존한다. linked checkout의 같은 상대 경로는 논리 ID만 같고 물리 fileId/checkoutId는 다르다. 다른 디렉터리의 동명 파일은 둘 다 다르다.

fileOperationIdentity의 basis는 explicit-record-path-at-ingest다. 이는 수신 처리 때 확인한 경로 근거이며 실행 당시 파일/inode·원자적 snapshot·전체 alias 검증을 인증하지 않는다. 해시도 비밀 토큰이나 권한 증명이 아니다. 첫 영속 기록의 ID·해석 시각은 같은 사건의 재정규화/복원 업데이트 때 덮어쓰거나 과거 자료에 소급 생성하지 않는다.

로컬 snapshot·SSE 초기 observation/후속 snapshot과 원격 JSON/SSE는 같은 새 필드 projector를 사용한다. schema/basis·원래 사건 key/session/project·편집 요청/source/live·시각 관계·1~3개64자리 ID를 확인한 뒤 허용 필드만 새 객체로 만든다. 알 수 없는 경로/본문/raw 오류 필드는 전달하지 않는다. 기존 History/인계 export allowlist는 확장하지 않는다.

구현은 server/file-operation-identity.ts·shared/file-operation-identity.mjs·collector.ts·store.ts·observation-boundary.mjs·http.ts다. tests/file-operation-identity.test.ts는 시험 소유 실제 Git/linked checkout과 메모리 DB/loopback HTTP에서 식별·과거/시각·소스/경로/상한·타임아웃·영속 보존·재시작·공개 canary를 확인한다. 사용자/운영 DB·실제 공급자 기록은 읽거나 바꾸지 않는다.

위 절은 식별 수집 기반의 범위다. 후속 수동 수신 구간 비교는 아래 절을 따른다. 도구 요청을 실제 편집 실행/성공·동시 실행·파일 잠금·소유권·자동 중단으로 바꾸지 않는다. 후속 advisory는 현재 세션 소유 범위·정확한 사건/호출 대응·유효한 최근 구간·기록 일부/보관 경계를 다시 검증해야 한다. 전체 U014 체크는 미완료로 유지한다.

### U014 수동 수신 요청–결과 구간 겹침 안내

PC/모바일 세션 상세의 받은 사본의 파일 구간 비교 버튼은 추가 조회/파일 읽기 없이 같은 workspace·선택 세션·현재 받은 snapshot을 수동 분석한다. 분석 시각 직전60초의 받은 자료만 보며, 새 자료·선택·연결·workspace가 바뀌면 기존 결과를 이전 수동 사본으로 표시한다. 시계가 지나도 자동 현재 인증·알림·타이머를 만들지 않는다. 직접 다시 비교하거나 사본을 비울 수 있고 비우기 뒤 원래 비교 버튼 초점을 유지한다.

앞선 정규 ID가 있는 Claude Edit/Write/MultiEdit와 아래 Codex 절의 명시 apply_patch 요청만 시작점이다. 수집기는 새 live Codex/Claude tool 요청/결과에 원본 경로·tailer 파일 identity·로컬 수신 세대를 묶은64자리 sourceStreamId를 보존한다. 재작성 reset 성공과 Collector 재시작은 새 세대다. 최초 영속 stream ID를 재분류/복원으로 바꾸거나 과거 행에 소급 생성하지 않는다. 기존 .jsonl basename이나 세션의 현재 checkout으로 원본 동일성을 추정하지 않는다. sourceStreamId도 해시/열거 source/live/tool-kind/시각 허용 필드 검사로 로컬 JSON/초기 SSE/후속 snapshot과 원격 JSON/SSE를 통과한다.

같은 선택 프로젝트의 현재 유일한 Codex/Claude 세션 소유 및 공급자-source 일치 범위를 확인하고 세션+stream+호출 ID가 같은 정확히1개 요청과1개 결과만 대응한다. 중복 key/seq, 재사용/복수 호출, 누락/과거/미지원/다른 stream, 불완전 정규 ID, 역전/미래/손상 시각과 요청 뒤 순번이 아닌 결과는 미확인이다. 양쪽 source 발생·수신 시각과 파일 해석 시각의 순서를 검사하고 양수 길이의 요청–결과 수신 구간만 만든다. 결과 없는 요청, 현재 active phase, turn 종료는 실제 작업 구간/계속 실행의 근거로 바꾸지 않는다. source clock/클라이언트 시각이 맞지 않으면 미확인이다.

서로 다른 세션의 구간이 양수 길이로 겹치고 fileId와 저장소/checkout 식별이 일관될 때만 동일 파일의 관측 구간 겹침 가능성으로 표시한다. 다른 checkout의 같은 repositoryFileId는 다른 물리 fileId로 구분해 이 수에서 제외한다. 같은 파일명/표시 경로·현재 checkout·content hash로 대신 결합하지 않는다. 식별 조합이 모순이면 해당 ID를 보류한다. 도구 결과 succeeded/failed/unknown은 원래 기록대로 표시하며 실제 파일 변경 성공·동시 실행·충돌 발생을 인증하지 않는다.

수신 events10,000·sessions5,000·유효 구간300 상한을 넘으면 전체 분석을 미확인으로 두고 일부만 성공으로 계산하지 않는다. 원래 받은 이력은 세션별 제한과 보관 범위가 있어 항상 partial이다. 최대20개 행만 메모리에 유지·표시하고 전체 비교 건수/생략을 구분한다. 0건은 분석 가능한 수신 사본에서 일치를 못 찾았다는 뜻이며 충돌 없음/안전/전체 작업 파악이 아니다. 분석 모델은 순수 함수이고 보드/세션/수집/선택/초안·원본 데이터·파일·잠금·소유권·자동 중단을 바꾸지 않는다.

구현은 src/file-overlap-model.ts·FileOverlapAdvisory.tsx와 App·MobileOffice의 독립 공통 표면이다. 기존 FileIdentityDiagnostic은 비대화형 진단으로 유지한다. tests/file-overlap-model.test.ts, 실제 수집기/원본 세대/파일 ID 연결 시험, 원격 중계 경계를 따른다. 별도 격리 React 컴포넌트의 PC 키보드/모바일 터치 확인은 전체 production App 빌드·실기기·실제 공급자 작업 수용과 구분한다. 미지원 Codex 셸/래퍼·상대 경로와 추가 subagent/subdir 입력, 실제 실행 시간/열린 요청 구간/전체 alias·전체 이력 인증은 미완료이며 U014 전체 체크를 완료로 바꾸지 않는다.

### U014 Codex의 명시 절대 경로 편집 요청

Codex rollout은 원본 item_started/FileChange의 명시 문자열 id와 changes[절대 경로].type=update, 또는 직접 functions/기본 namespace apply_patch function/custom_tool_call의 명시 호출 ID와 완결된 patch Update File 절대 경로 헤더만 지원한다. 현재 세션 cwd로 상대 경로를 채우지 않으며 셸·exec 래퍼·MCP alias·출력/완료 기록·누락/비문자 ID에서 새 파일 근거를 만들지 않는다. move/add/delete·중복 헤더·혼합 상대 경로·알 수 없는 namespace·100개 초과 경로는 미확인이다. patch 입력은64Ki 문자로 제한하며 본문은 저장하지 않는다.

Windows는 드라이브를 명시한 절대 경로, POSIX는 절대 경로만 지원한다. 원본의 . 또는 .. 구성요소는 추측 정규화하지 않으며 Claude 경로에도 같은 거부를 적용한다. 등록 프로젝트 또는 현재 checkout은 읽기 입장 경계로만 쓰고, 실제 Git root는 명시 절대 대상의 파일시스템 경로에서 최대32단계로 찾는다. symlink·숨김/설정/의존성·외부 파일·다른 common Git·없거나 regular가 아닌 파일은 계속 미확인이다. 파일 본문·HEAD/object·shell/Git 명령·네트워크를 실행하지 않고 기존500ms 단일 작업자/4KiB Git 식별 메타데이터 제한을 재사용한다.

같은 요청의 최대3개 파일 ID를 하나의 receipt에 보존한다. 일부 경로 실패/3개 초과는 limited=true이며 수동 구간 비교에서 제외한다. 확인한 마지막 한 파일로 앞 파일들을 덮어쓰지 않는다. rollout tool 요청/결과의 sourceStreamId도 최초 저장·재작성/재시작 경계와 공개 whitelist를 따르며, 구간 모델은 현재 세션 공급자와 source를 각각 codex/rollout·claude/claude로 확인해 같은 프로젝트의 교차 공급자 구간을 비교한다.

이것은 지원되는 원본 구조의 요청 대상과 수신 구간이다. 실제 Codex 실행·작성 성공·모든 도구/래퍼·전체 기록·실행 시점 inode를 인증하지 않는다. tests/codex-file-operation.test.ts는 시험 소유 Git/linked checkout·다중 파일·직접 patch·경로/ID/clock 거부·실제 수집기의 Codex–Claude 연결과 파일 본문 불변을 확인한다. 새 원본 추출기는 server/codex-file-operands.ts다. 실제 공급자 런타임 로그 수용은 별도이며 U014 전체 체크는 유지한다.
