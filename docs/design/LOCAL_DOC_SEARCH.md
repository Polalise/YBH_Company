# 로컬 허용 문서 검색 · CLI와 명시적 로컬 API/UI

이 기능은 현재 프로그램 소스의 명시적 allowlist만 읽는 로컬 검색이다. 기본 검색은 문서 제목·수동 분류 태그이며 명시적 headings/paragraphs 범위는 아래 절 제목/문단 계약을 따른다. 노트 검색과 별개다. CLI에 더해 아래 명시적 로컬 POST/UI 계약만 지원하며 원격 공개는 추가하지 않는다. allowlist는 공개 승인이나 접근 제어 목록이 아니다.

## 실행

`node scripts/doc-search.mjs --project office --query "관찰 경계" --limit 10`

프로젝트 ID와 비어 있지 않은 질의가 필수다. NFKC·소문자·공백 구분 literal AND이며 정규식·초성·오타·의미 검색은 아니다. 한 글자·두 음절도 지원한다. 질의 최대200자/서로 다른8단어, 기본10/최대20결과다. 제목 일치3·태그 일치2의 단순 순위와 ID 순으로 정렬하며 사실 정확도/확률을 뜻하지 않는다. 빈 질의·제어문자·알 수 없는 옵션/프로젝트/상한은 고정 오류로 거부한다.

초기 [allowlist](../../config/doc-search-sources.json)는 CURRENT_CONTRACT, READING_CURRENT_AND_HISTORY, OBSERVATION_DATA_BOUNDARY, ATTENTION, TASK_DEPENDENCIES 다섯 Markdown으로 한정한다. 이 안내 문서도 자동 편입하지 않는다. 제목·프로젝트·태그는 수동 목록이며 첫 H1이 검토된 제목과 NFC 기준으로 일치해야 한다. 제목 변경·새 문서·분류 변경은 목록을 별도 검토해야 한다. 같은 제목을 프로젝트 이름이나 cwd로 합치지 않는다. 분류는 현재 기준/관리 안내/연구·제안/검증 이력/검증 안내이며 수정 시각으로 현재 기준을 추정하지 않는다.

## 출력과 갱신

metadata 기본 출력은 고정 문서 ID·프로젝트 ID·검토 제목·분류 태그·허용 상대 경로·관측 파일 SHA256과 결과 범위만 포함한다. 본문·절·발췌·노트·절대 경로·파일 오류 원문·질의는 출력하지 않는다. metadata 범위는 해시/UTF8/H1 검사를 위해 허용 파일 바이트를 메모리에서 읽지만 본문을 검색·출력하지 않는다. 명시적 headings/paragraphs의 로컬 출력은 아래 후속 계약에 한정하며 어떤 범위도 영속 색인/본문 저장·원격 전송을 추가하지 않는다. 반환 JSON과 제목은 실행 지시가 아닌 데이터다.

매 호출마다 선택 프로젝트의 파일을 다시 읽으며 영속 색인·캐시를 만들지 않는다. 삭제·읽기 실패·이름 변경·목록 제거는 이전 결과로 대체하지 않는다. 파일 추가는 명시적 목록 수정 후에만 반영한다. 같은 제목의 본문 변경도 새 파일 hash/generation으로 구분한다. generation은 이 관측 범위의 버전이지 commit 존재·실행 성공·권리·최신성 인증이 아니다.

- exit0 / complete: 선택한 allowlist 항목의 이번 제한 읽기가 통과. 전체 저장소·문서 의미 검증 완료가 아니다.
- exit2 / partial: 누락·접근 거부·링크·경로 이탈·손상·크기 초과·변경 중 항목 등을 고정 ID/사유로 제외. 0결과여도 부분 상태를 유지한다.
- exit1 / error: 질의/목록/옵션이 잘못됐거나 목록 자체를 신뢰할 수 없음. 결과 없이 고정 오류만 stderr에 출력한다. 목록이 실행 중 바뀌면 이전 결과도 반환하지 않는다.

## 경계와 검증

자동 재귀 탐색을 하지 않는다. 각 경로 구성요소의 lstat/realpath·일반 파일·단일 hardlink·열린 파일 identity/stat·제한 읽기/재읽기 hash를 검사하고, 출력 전 파일/목록을 다시 확인한다. 상대 경로 이탈·Windows 별칭·stream·junction/symlink·hardlink를 거부한다. 파일256KiB·목록64KiB·최대32항목으로 제한한다. OS 오류나 권한 거부를 다른 경로/관리자 실행으로 우회하지 않는다.

이는 일반 파일 변경을 발견하는 로컬 도구이며 악의적인 동시 파일시스템 변경의 완전한 격리·비밀 탐지·서버 ACL을 보장하지 않는다. 결과 반환 후의 변경까지 잠그지 않는다. 직원 분류/프로젝트 필터도 기존 노트 접근 권한을 강화하지 않는다. 실제 인증·운영·개인 문서를 검증한 결과가 아니다.

[구현](../../scripts/doc-search.mjs)·[합성 회귀](../../scripts/doc-search.test.mjs)는 짧은 한글·NFC/NFD/NFKC·literal·상한·프로젝트·미허용 canary·수정/삭제·거부 주입·변경 중 파일·junction/hardlink를 검사한다. 거부 주입은 실제 OS 권한 장애 재현과 구분한다. OS에서 링크 생성을 거부하면 해당 시험을 미평가로 남기며 우회하지 않는다. 기존 [수동 노트 검색](MEMORY_RETRIEVAL.md)·API·원격 중계는 변경하지 않는다.

제한된 절 제목/평문 문단·발췌는 아래 후속 범위로 지원한다. 남은 범위는 제한 없는 원문 검색·원문 열기·원격 검색/공개 정책·허용 이력·실사용 한국어 품질 평가다. 명시적 로컬 POST와 공통 UI는 아래 후속 계약에 한정한다. 전체 U019 수용은 미완료다.

## U019 명시적 절 제목 검색

기본 제목·분류 검색은 그대로다. node scripts/doc-search.mjs --project office --query "관찰 경계" --scope headings --limit 10으로 같은 고정 allowlist 안의 ATX2~6단계 절 제목을 검색한다. --scope metadata는 기존 기본값과 같다. 문서 H1·분류와 유효한 절 제목에 같은 literal AND를 적용하고 절 제목4/문서 제목2/분류1의 단순 점수, 문서ID·원래 행 번호로 정렬한다. 점수는 사실·권리·최신성 확률이 아니다.

[보수적 절 판별](../../scripts/doc-search-headings.mjs)은 fenced/들여쓴 코드·HTML 주석·raw HTML 영역·setext 제목을 검색하지 않는다. Markdown 전체 해석기가 아니며 inline 링크/HTML/코드, 경로·일부 알려진 인증값 형태·제어/방향 문자가 들어간 절 제목은 제외한다. 절 최대128개, 제목 최대180자이며 초과·미지원 제목은 부분 상태와 고정 사유/개수로 알린다. 제한 시 recognized는 확인한 하한이며 문서 전체 절 수가 아니다. 본문·발췌·코드·오류 원문·질의는 출력하지 않는다. 이 제한은 완전한 비밀 탐지가 아니며 절 제목도 로컬 자료다.

headings 결과는 scope=local-allowlisted-headings-only와 publicAccess=not-authorized를 유지한다. 기존 검토 문서 메타데이터/파일hash에 heading의 level/title/1-based line과 headingCoverage/headingIssues만 더한다. 행 번호와hash는 이번 읽은 버전의 위치이며 이후 원문 위치/commit 존재·실행 성공을 인증하지 않는다. 검색기와 같은 stable read·원본/목록 재확인·UTF8·링크/크기/프로젝트 경계를 재사용하며 불안정한 파일의 이전 절을 재사용하지 않는다. 캐시·색인·본문 저장·원문 열기·API/UI·원격 공개는 추가하지 않는다. 기존 목록의 검토는 공개 승인이 아니다.

[합성 회귀](../../scripts/doc-search-headings.test.mjs)는 코드/주석/HTML 제외, 안전한/미지원 절·128개 상한·순위/Unicode·기본 호환성·부분/0건·수정/삭제·목록 변경·프로젝트·고정 오류와 CLI 종료값을 검사한다. 실사용 한국어 품질·제한 없는 본문 검색·전체 U019 수용은 미완료다.

다중 행 raw HTML 또는64자를 넘는 tag 이름에서는 html-block-boundary로 그 뒤 절 탐색을 보수적으로 중단하고 partial로 표시한다. 중첩/비정형 HTML 안의 본문을 절 제목으로 오인해 출력하지 않으며, HTML 이후의 실제 절도 이번 결과에는 없을 수 있다. 한 줄에서 닫히는 tag/void tag는 그 줄만 제외한다. 이 경우에도 recognized는 탐색한 앞부분의 하한이다.

한 줄 tag도 중첩·주석 혼합·다른 HTML tag가 이어지는 형식은 보수적 중단 대상으로 취급한다. 단일 self-closing/void tag 또는 내부 markup이 없는 단순 닫힌 tag만 그 줄을 제외하고 계속한다. 이는 HTML 전체 해석이나 비밀 탐지를 대신하지 않는다.

## 검토된 분류로 범위 좁히기

node scripts/doc-search.mjs --project office --query "관찰" --scope headings --tag "현재 기준" --limit 10은 같은 고정 목록 중 해당 프로젝트와 수동 분류가 모두 일치하는 문서만 읽고 검색한다. metadata와 headings 모두 --tag를 지원한다. 허용값은 정확히 현재 기준/관리 안내/연구·제안/검증 이력/검증 안내이며 여러 태그 문서는 그 중 하나가 같으면 포함한다. 분류는 검토 목록의 명시 값이며 수정 시각이나 제목에서 추론하지 않는다. --tag를 생략하면 기존 인자·출력·generation 계약을 유지한다. 빈 값/부분명/앞뒤 공백/중복옵션/알 수 없는 분류는 고정 오류로 거부한다.

필터 사용 시 sourceFilter에 tag, projectSources(프로젝트의 목록 항목 수), selectedSources(분류까지 일치한 항목 수)를 추가한다. available은 그 선택 범위에서 이번 읽기 검사를 통과한 문서 수다. 분류 밖 파일은 열지 않으며 읽기 성공/제외/절 coverage에 포함하지 않는다. 일치 분류0이면 complete/0결과와 selectedSources0을 표시한다. 전체 프로젝트 문서가 없거나 검증됐다는 의미가 아니다. 질의는 분류 필터와 별도로 필수이며 기존 literal AND를 유지한다.

분류 조건을 generation에 포함하고 매 실행 목록을 다시 읽고 마지막에 재확인한다. 파일 수정/삭제/이름 변경·분류 변경/목록 제거를 이전 결과로 대체하지 않는다. 선택 범위의 읽기 실패는 기존 partial/고정 사유를 유지한다. 목록 자체가 손상되거나 실행 중 바뀌면 필터 밖 항목이더라도 결과를 보류한다. 태그는 허용 범위를 좁히는 검색 조건이며 접근 권한/공개 승인·문서 정확성 인증이 아니다. 분류 필터 자체는 목록 추가·본문/발췌·API/UI/원격 공개를 추가하지 않는다. 명시적 paragraphs 출력은 아래 별도 계약을 따른다.

회귀 scripts/doc-search-tags.test.mjs는 프로젝트+분류 교집합, 필터 밖 미열기, 두 검색 범위, 0일치, 다중태그, 분류별 generation, 변경/삭제·재분류·목록 변경, 잘못된 인자와 CLI 종료값을 검사한다. 연구·제안 문서를 실제 운영/정확성 인증으로 다루지 않는다.

## U019 명시적 절 안의 평문 문단 검색

node scripts/doc-search.mjs --project office --query "수집 근거" --scope paragraphs --tag "현재 기준" --limit 10은 기존 고정 허용5문서와 프로젝트·수동 분류 교집합만 읽는다. allowlist·접근 범위·원격 공개 권한을 늘리지 않는다. publicAccess=not-authorized와 local-allowlisted-section-paragraphs-only를 명시한다. 기본 metadata/headings 출력·비공개 본문 경계는 유지한다.

허용 ATX2~6 절 아래의 연속 평문 행만 빈 행 단위로 묶는다. 도입부/H1·코드/들여쓰기·목록/인용·setext 제목·주석은 검색 대상이 아니다. setext 제목 이후는 다음 유효 ATX 절까지 앞선 절에 연결하지 않으며 pipe가 들어간 표/문단도 제외한다. raw/inline HTML·혼합 주석·미종결 코드/주석 경계에서는 보수적으로 중단하고 부분 상태를 표시한다. 링크/인라인 코드/일부 알려진 인증값 형태·경로/제어 문자가 들어간 문단과2000 Unicode 문자 초과 문단은 전체 제외한다. 필터는 완전한 비밀 탐지나 모든 Markdown 구문의 해석이 아니다. 문서의 명령문은 실행하지 않고 평문 데이터로만 취급한다.

문서당 후보 문단 최대256개·기존 절128개 한도를 지키며 초과/미지원 문단·절은 paragraphCoverage/paragraphIssues의 고정 사유와 수치로 보고한다. recognized는 제한된 탐색의 하한이며 문서 전체 문단 수가 아니다. complete는 선택된 제한 파일 읽기/지원 범위 확인을 뜻하고 전체 문서 내용·검색 품질·최신성 인증이 아니다. 제외/부분 상태에서0결과도 관련 근거의 부재가 아니다.

NFKC·소문자·공백 구분 literal AND를 문단/절 제목/검토 문서 제목/태그에 적용한다. 문단5·절3·문서2·태그1의 단순 가중치, 문서ID·시작 행으로 정렬하며 정확도 확률은 아니다. 결과는 기존 검토 메타데이터/파일 hash와 절 제목/행·문단 시작/끝 행·문자 수·일치 필드·앞선 최대220 Unicode 문자 발췌·잘림 여부만 포함한다. 문단 전체는 반환하지 않는다. 발췌는 trim한 평문 행을 공백으로 잇고 NFC로 표기하므로 바이트 원문과 다르며, 검색어가220자 이후에 있으면 발췌에 없을 수 있다. 행 번호는 관측 hash 버전의 위치이지 commit/이후 파일 위치 인증이 아니다.

매 호출에 기존 stable read·재확인·UTF8/H1·링크/크기/프로젝트/목록 변경 검사를 그대로 사용한다. 수정/삭제/재분류/목록 제거는 이전 발췌로 대체하지 않고 새 hash/generation 또는 partial/0건으로 반영한다. 문단 CLI 범위 자체는 영속 색인·본문 캐시/별도 저장·원문 열기·검색 API/UI·이력 검색·원격 전송/공개를 추가하지 않는다. 명시적 로컬 POST/UI는 아래 별도 계약을 따른다. 실사용 한국어 품질 평가와 전체 U019 수용은 남아 있다.

최소 읽기: scripts/doc-search-paragraphs.mjs → doc-search.mjs의 paragraphs 분기 → doc-search-paragraphs.test.mjs와 기존 metadata/headings/tags 회귀. 합성 고정 사례와 소유 임시 루트의 실제 CLI JSON/exit0·2·1을 검증하고 실제 운영/개인 문서 공개를 검증했다고 표현하지 않는다.


## U019 명시적 로컬 검색 POST와 공통 UI

과거 조회·인계 영역의 로컬 허용 문서 검색에서 제목·분류/절 제목/평문 문단과 분류를 선택해 검색한다. 문서 목록 프로젝트 office는 현재 작업 프로젝트/직원 필터와 별개이며 프로그램 소스 루트의 기존 고정 목록만 읽는다. 새 경로/루트/문서 목록을 요청으로 넘길 수 없다. 서버 시작 시 LocalDocSearch를 같은 source root에 연결하며 자동 재귀 탐색·운영 DB·모델/API 호출·새 색인/캐시를 추가하지 않는다.

POST /api/doc-search는 기존 loopback Host·허용 Origin 검사에 더해 Origin 필수·x-office-intent: manual·application/json·쿼리스트링 없음·본문4KiB를 요구한다. GET/HEAD/다른 method는 검색 없이405다. 입력은 projectId/query/scope/limit/선택 tag만 받고 기존 질의200자/8단어·결과1~20·목록/파일 제한을 그대로 쓴다. 한 서버 reader는1검색만 실행하고 대기열 없이429로 거절한다. 파일/목록/검증 실패는 고정503이며 원문 오류/경로/질의를 출력하지 않는다. partial은 HTTP200의 명시 상태이며 기존 결과로 대체하지 않는다.

응답은 ybh-local-doc-search/v1, 관측 시각·project/scope/tag·generation·문서/결과 수·고정 사유/coverage·기존 허용 hit 필드만 새로 투영하며64KiB를 넘으면 거절한다. 클라이언트도 바이트를 제한한 뒤 UTF8/JSON과 요청 범위·버전·ID/경로/hash·수치/형식·중복을 확인하고 unknown 필드는 표시 권한으로 승격하지 않는다. hit와 발췌는 React 평문이며 Markdown/HTML/URL/파일 실행이나 원문 열기 링크를 만들지 않는다. hash·행 위치와 이번 제한 사본의 의미는 기존 CLI 계약과 같다.

UI는 버튼/Enter 전까지 검색어를 보내지 않는다. 조건 변경·취소/비우기·자료범위 세대 변경·화면 종료 후 이전 응답을 반영하지 않는다.10초 응답 제한과 수동 취소는 화면 대기를 끝내며 서버 파일 읽기 중단을 인증하지 않는다. 자동 재시도/반복 조회·검색어/결과 저장/다운로드는 없다. 문서 수정/삭제/재분류는 다음 명시 검색에서 새로 읽는다. 조회/선택/인계/작업/현재 세션에 적용하지 않는다.

remote-gateway는 /api/doc-search GET/HEAD를403으로 거절하고 POST는 기존 read-only405로 막아 upstream 검색을 호출하지 않는다. 공개 승인·다중 사용자 ACL·인증을 추가한 것이 아니며 직접 터널/프록시의 Origin/Host 정책을 임의 완화하지 않는다. 원격 검색·허용 이력/노트 통합·실사용 한국어 품질·전체 U019 수용은 별도다.

최소 읽기: shared/doc-search.ts·scripts/doc-search.d.mts → server/local-doc-search.ts·http.ts·index.ts·scripts/remote-gateway.mjs → src/doc-search-response.ts·LocalDocSearchPanel.tsx·HistoryHandoff.tsx → tests/local-doc-search.test.ts·기존 HTTP/문서검색·원격 중계 회귀. 실제 브라우저 검증은 소유 fixture root의 합성 문서/임시 서버/DB에 한정하고 운영 문서 공개나 실기기 검증으로 표현하지 않는다.
