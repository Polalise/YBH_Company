# 로컬 허용 문서 제목·분류 검색 (U019 첫 단위)

이 도구는 현재 저장소의 명시적 allowlist만 읽는 CLI다. 문서 제목·수동 분류 태그만 검색하며 노트 검색과 별개다. API·앱 UI·원격 공개를 추가하지 않으며 allowlist는 공개 승인이나 접근 제어 목록이 아니다.

## 실행

`node scripts/doc-search.mjs --project office --query "관찰 경계" --limit 10`

프로젝트 ID와 비어 있지 않은 질의가 필수다. NFKC·소문자·공백 구분 literal AND이며 정규식·초성·오타·의미 검색은 아니다. 한 글자·두 음절도 지원한다. 질의 최대200자/서로 다른8단어, 기본10/최대20결과다. 제목 일치3·태그 일치2의 단순 순위와 ID 순으로 정렬하며 사실 정확도/확률을 뜻하지 않는다. 빈 질의·제어문자·알 수 없는 옵션/프로젝트/상한은 고정 오류로 거부한다.

초기 [allowlist](../../config/doc-search-sources.json)는 CURRENT_CONTRACT, READING_CURRENT_AND_HISTORY, OBSERVATION_DATA_BOUNDARY, ATTENTION, TASK_DEPENDENCIES 다섯 Markdown으로 한정한다. 이 안내 문서도 자동 편입하지 않는다. 제목·프로젝트·태그는 수동 목록이며 첫 H1이 검토된 제목과 NFC 기준으로 일치해야 한다. 제목 변경·새 문서·분류 변경은 목록을 별도 검토해야 한다. 같은 제목을 프로젝트 이름이나 cwd로 합치지 않는다. 분류는 현재 기준/관리 안내/연구·제안/검증 이력/검증 안내이며 수정 시각으로 현재 기준을 추정하지 않는다.

## 출력과 갱신

출력은 고정 문서 ID·프로젝트 ID·검토 제목·분류 태그·허용 상대 경로·관측 파일 SHA256과 결과 범위만 포함한다. 본문·절·발췌·노트·절대 경로·파일 오류 원문·질의는 출력하지 않는다. 해시/UTF8/H1 검사를 위해 허용 파일 바이트를 메모리에서 읽지만 본문 검색/색인/저장/전송은 하지 않는다. 반환 JSON과 제목은 실행 지시가 아닌 데이터다.

매 호출마다 선택 프로젝트의 파일을 다시 읽으며 영속 색인·캐시를 만들지 않는다. 삭제·읽기 실패·이름 변경·목록 제거는 이전 결과로 대체하지 않는다. 파일 추가는 명시적 목록 수정 후에만 반영한다. 같은 제목의 본문 변경도 새 파일 hash/generation으로 구분한다. generation은 이 관측 범위의 버전이지 commit 존재·실행 성공·권리·최신성 인증이 아니다.

- exit0 / complete: 선택한 allowlist 항목의 이번 제한 읽기가 통과. 전체 저장소·문서 의미 검증 완료가 아니다.
- exit2 / partial: 누락·접근 거부·링크·경로 이탈·손상·크기 초과·변경 중 항목 등을 고정 ID/사유로 제외. 0결과여도 부분 상태를 유지한다.
- exit1 / error: 질의/목록/옵션이 잘못됐거나 목록 자체를 신뢰할 수 없음. 결과 없이 고정 오류만 stderr에 출력한다. 목록이 실행 중 바뀌면 이전 결과도 반환하지 않는다.

## 경계와 검증

자동 재귀 탐색을 하지 않는다. 각 경로 구성요소의 lstat/realpath·일반 파일·단일 hardlink·열린 파일 identity/stat·제한 읽기/재읽기 hash를 검사하고, 출력 전 파일/목록을 다시 확인한다. 상대 경로 이탈·Windows 별칭·stream·junction/symlink·hardlink를 거부한다. 파일256KiB·목록64KiB·최대32항목으로 제한한다. OS 오류나 권한 거부를 다른 경로/관리자 실행으로 우회하지 않는다.

이는 일반 파일 변경을 발견하는 로컬 도구이며 악의적인 동시 파일시스템 변경의 완전한 격리·비밀 탐지·서버 ACL을 보장하지 않는다. 결과 반환 후의 변경까지 잠그지 않는다. 직원 분류/프로젝트 필터도 기존 노트 접근 권한을 강화하지 않는다. 실제 인증·운영·개인 문서를 검증한 결과가 아니다.

[구현](../../scripts/doc-search.mjs)·[합성 회귀](../../scripts/doc-search.test.mjs)는 짧은 한글·NFC/NFD/NFKC·literal·상한·프로젝트·미허용 canary·수정/삭제·거부 주입·변경 중 파일·junction/hardlink를 검사한다. 거부 주입은 실제 OS 권한 장애 재현과 구분한다. OS에서 링크 생성을 거부하면 해당 시험을 미평가로 남기며 우회하지 않는다. 기존 [수동 노트 검색](MEMORY_RETRIEVAL.md)·API·원격 중계는 변경하지 않는다.

남은 범위는 본문/절 검색·발췌·원문 열기·검색 API/UI·원격 공개 정책·허용 이력·실사용 한국어 품질 평가다. 전체 U019 수용은 미완료다.

## U019 명시적 절 제목 검색

기본 제목·분류 검색은 그대로다. node scripts/doc-search.mjs --project office --query "관찰 경계" --scope headings --limit 10으로 같은 고정 allowlist 안의 ATX2~6단계 절 제목을 검색한다. --scope metadata는 기존 기본값과 같다. 문서 H1·분류와 유효한 절 제목에 같은 literal AND를 적용하고 절 제목4/문서 제목2/분류1의 단순 점수, 문서ID·원래 행 번호로 정렬한다. 점수는 사실·권리·최신성 확률이 아니다.

[보수적 절 판별](../../scripts/doc-search-headings.mjs)은 fenced/들여쓴 코드·HTML 주석·raw HTML 영역·setext 제목을 검색하지 않는다. Markdown 전체 해석기가 아니며 inline 링크/HTML/코드, 경로·일부 알려진 인증값 형태·제어/방향 문자가 들어간 절 제목은 제외한다. 절 최대128개, 제목 최대180자이며 초과·미지원 제목은 부분 상태와 고정 사유/개수로 알린다. 제한 시 recognized는 확인한 하한이며 문서 전체 절 수가 아니다. 본문·발췌·코드·오류 원문·질의는 출력하지 않는다. 이 제한은 완전한 비밀 탐지가 아니며 절 제목도 로컬 자료다.

headings 결과는 scope=local-allowlisted-headings-only와 publicAccess=not-authorized를 유지한다. 기존 검토 문서 메타데이터/파일hash에 heading의 level/title/1-based line과 headingCoverage/headingIssues만 더한다. 행 번호와hash는 이번 읽은 버전의 위치이며 이후 원문 위치/commit 존재·실행 성공을 인증하지 않는다. 검색기와 같은 stable read·원본/목록 재확인·UTF8·링크/크기/프로젝트 경계를 재사용하며 불안정한 파일의 이전 절을 재사용하지 않는다. 캐시·색인·본문 저장·원문 열기·API/UI·원격 공개는 추가하지 않는다. 기존 목록의 검토는 공개 승인이 아니다.

[합성 회귀](../../scripts/doc-search-headings.test.mjs)는 코드/주석/HTML 제외, 안전한/미지원 절·128개 상한·순위/Unicode·기본 호환성·부분/0건·수정/삭제·목록 변경·프로젝트·고정 오류와 CLI 종료값을 검사한다. 실사용 한국어 품질·본문 검색·전체 U019 수용은 미완료다.

다중 행 raw HTML 또는64자를 넘는 tag 이름에서는 html-block-boundary로 그 뒤 절 탐색을 보수적으로 중단하고 partial로 표시한다. 중첩/비정형 HTML 안의 본문을 절 제목으로 오인해 출력하지 않으며, HTML 이후의 실제 절도 이번 결과에는 없을 수 있다. 한 줄에서 닫히는 tag/void tag는 그 줄만 제외한다. 이 경우에도 recognized는 탐색한 앞부분의 하한이다.

한 줄 tag도 중첩·주석 혼합·다른 HTML tag가 이어지는 형식은 보수적 중단 대상으로 취급한다. 단일 self-closing/void tag 또는 내부 markup이 없는 단순 닫힌 tag만 그 줄을 제외하고 계속한다. 이는 HTML 전체 해석이나 비밀 탐지를 대신하지 않는다.
