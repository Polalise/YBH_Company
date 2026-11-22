# 과거 활동 조회와 근거 인계

> 읽는 기준 (#164): 설정·사용법·제한은 [현재 제품 계약](../CURRENT_CONTRACT.md)과 코드에 대조한다. 아래 검증 수·SHA·설치 버전·독립 브랜치 인계·“이번 작업에서 운영 미변경”은 원문 작성 시점의 이력이며 현재 배포/활성화 성공이 아니다. [계약과 이력의 구분](../READING_CURRENT_AND_HISTORY.md)을 따른다.

2026-10-28 · 도입 제안 3순위 · 이슈 #129. 구현 브랜치의 사용법과 검증 범위이며 운영 반영 기록은 아니다.

## 사용법

데스크톱 상단의 **과거 활동 조회 · 인계 만들기**, 모바일 **기록** 탭에서 연다. 사무실의 프로젝트·직원 검색과 별도로 조회 프로젝트, 정확한 세션 ID(비우면 전체), 시작·종료 시각, 실패 기록 여부를 적용한다. 현재 목록에서 사라진 세션도 ID로 조회할 수 있다. 시각 입력·표시는 브라우저 현지 시간, API와 내보내기의 시각은 UTC다.

조회된 사건을 선택한 뒤 **선택 근거로 인계 초안 만들기**를 누른다. 작업 목적·수동 메모·미확인 사항·다음 확인 항목을 편집하고 미리보기와 대조한다. 관측 근거는 따로 고정하며 메모에 “성공했다”고 써도 관측된 실패나 결과 미확인 표시는 바뀌지 않는다. 파일·웹 대상과 사건별 프로젝트·세션·발생/수신 시각·출처 종류·파일명·byte 위치·이벤트 키/순번을 함께 제공한다.

**인계 복사**, **텍스트 내보내기**, **JSON 내보내기**는 적용된 필터 안의 선택 근거만 포함한다. 텍스트 복사·파일은 미리보기와 같은 내용이다. JSON은 같은 근거와 수동 입력을 구조화한다. 자동 복사가 거절되면 미리보기 텍스트를 직접 선택할 수 있다. 파일 저장은 브라우저 다운로드다. 추가 모델 호출·대화 전송·원래 작업 재실행은 없다.

초안은 브라우저 메모리에만 있다. 화면 크기 전환에는 유지되지만 새로고침·종료 시 사라진다. 편집한 초안을 새 조회·근거 변경·새 초안으로 버릴 때 확인한다. 필터를 바꾸고 아직 적용하지 않았으면 선택·인계·내보내기를 막는다. 조회 실패는 이전 결과와 초안을 유지하고 오류를 표시한다.

## 조회·보관 경계

정확한 세션 ID를 입력하면 해당 세션 안에서 시간순 후보를 찾는다. 다른 세션의 기록이 많아도 먼저 그 기록으로 페이지 후보 한도를 소진하지 않는다. 프로젝트를 함께 선택하면 프로젝트와 세션을 모두 제한한다. 세션 ID를 비우면 기존 프로젝트/전체 조회를 유지한다. 등록 프로젝트 검증, 사건과 저장 행의 세션 ID 일치, 50건/5,000후보/10페이지 한도, 커서 anchor와 정보 최소화는 그대로다. 선택 세션 자체에 제외 대상 기록이 많으면 빈 페이지와 다음 구간이 여전히 가능하다.

이 경로는 `events_history_session_time`과 `events_history_project_session_time` 인덱스를 사용한다. 신규/기존 DB의 Store 생성 시 없는 인덱스만 추가하며 사건·세션 데이터를 변경하지 않는다. 큰 운영 DB의 최초 인덱스 생성 시간·추가 저장 용량은 별도 측정이 필요하다. #163 후속의 현재 검증은 합성 메모리/임시 DB이며 운영 DB를 열거나 변경하지 않았다.

| 항목 | 제한과 의미 |
| --- | --- |
| 기간 | 최근 30일 안에서 한 번에 최대 30일. 부분 중첩은 실제 적용 기간을 제한해 표시하며 완전히 벗어나면 오류 |
| 페이지 | 최대 50건, 시간·순번 내림차순. 한 페이지 후보 검사 최대 5,000건. 다른 프로젝트·진행 요약이 많으면 결과 0건이어도 다음 구간 존재 가능 |
| 화면·선택 | 최대 10페이지(500건), 인계 선택 최대 100건. 더 필요하면 기간을 좁혀 새 조회 |
| 크기 | 페이지 근거 직렬화 최대 512 KiB, 내보내기 최대 1 MiB, 수동 입력 항목별 5,000자 |
| 커서 | 서버 서명, 10분 유효. 필터·등록 프로젝트 범위 변경, 서버 재시작, 저장소 순번 초기화 시 새 조회 필요 |
| 동시 수집 | 최초 조회 순번 이후 새 사건은 해당 페이지 묶음에서 제외. 기존 사건의 수집기 정정까지 동결하는 DB 스냅샷은 아님 |
| 원본 보관 | 기존 SQLite 이벤트를 읽으며 새 장기 아카이브·초안 저장소·본문 복사본을 만들지 않음. 30일은 이 API의 열람 한계이며 DB에서 30일 뒤 삭제한다는 정책이 아님 |

수집 시작 전, 초기 읽기 범위 밖, 조회 기간 밖, 누락·삭제된 원본은 복구하거나 존재 여부를 단정하지 않는다. 세션 메타데이터가 없거나 일부 수집된 세션은 부분 이력으로 표시한다. 결과가 없다는 사실은 과거 업무가 없다는 증거가 아니다. 다음 구간이 남거나 제한으로 제외된 근거가 있으면 인계에도 한계를 남긴다.

`tool.started`는 요청 관측이며 성공 미확인이다. `tool.completed`의 성공은 해당 도구 결과이고 전체 업무 완료와 별도다. `turn.returned`는 응답 반환이고 검증 완료가 아니다. 원문 summary, 진행 텍스트, prompt, diff, 도구 출력은 DTO에 포함하지 않는다. 알려진 비밀 문자열 정제, 절대 경로의 파일명 축약, 웹 URL의 인증 정보 제외·query/fragment 제거를 적용한다. 수동 입력은 사용자가 작성한 내용 그대로 내보내므로 관측 근거 정제와 구분한다.

등록·활성 프로젝트의 Codex/Claude 근거만 지원한다. Work는 대화 목록 관측 범위를 유지하며 도구 이력에 포함하지 않는다. 일반 snapshot의 세션별 35개 근거·10개 진행 요약, 재연결 `after` 상한, SSE 전송 형식은 바꾸지 않는다. `/api/history`는 기존 loopback Host·Origin 검증 뒤 GET/HEAD만 받고 `no-store`로 응답한다. HEAD는 조회를 실행하지 않는다.

## 구현과 검증

최소 읽기: [계약·인계 직렬화](../../shared/history.ts) → [조회기](../../server/history.ts) → [화면 상태](../../src/use-history-handoff.ts)·[공유 화면](../../src/HistoryHandoff.tsx) → [단위 테스트](../../tests/history.test.ts)·[실제 앱 검증](../../scripts/verify-history.js).

`yarn test` 270개, `yarn build`의 타입 검사·Vite 빌드가 통과했다. [검증 결과](history-handoff-proof.json)에 환경과 확인 항목을 기록했다. 최초 기동에는 기존 이벤트의 시간·순번 조회 인덱스를 추가하며, 데이터 크기에 따른 인덱스 생성 시간은 별도 성능 측정하지 않았다.

격리된 `mobile-runtime-probe.ts`의 메모리 DB와 포트 4358에서 합성 자료로 검증했다. 운영 4310과 운영 DB는 사용하지 않았다. 데스크톱 1360×950, 터치 모바일 390×844, 터치 가로 740×390에서 50→100건 페이지 추가, 선택 3건, 수동 주장과 관측 불일치, 복사·거절 대체, TXT/JSON 내용·출처 일치, 변경 필터 내보내기 차단, 초안 폐기 취소, 새 조회 초기화, 오류 시 이전 결과 보존과 가로 넘침을 확인했다. 브라우저 런타임 오류는 없었다. 합성 브라우저 검증은 실제 휴대폰·운영 데이터의 전수 검증이나 장기 사용성 평가가 아니다.

2순위는 별도 [PR #128](https://github.com/Polalise/YBH_Company/pull/128)이다. 이 변경은 현재 main에서 독립 구현했으므로 두 PR을 합칠 때 `server/http.ts`, `server/index.ts`, 문서의 양쪽 연결을 보존해야 한다. 현재 작업은 #128의 반영·머지를 수행하지 않는다.

## U023 불러온 근거의 표시 개수

서버의 50건/페이지·10페이지·최근30일·선택100건 계약은 그대로다. 이미 불러온 page.records를 기존 순서 그대로 처음10건부터 10건씩 더 표시하거나 처음10건으로 접는다. 현재 불러온/표시/접힌 수와 표시 밖 선택 수를 구분하며, 숨겨진 선택을 해제하거나 인계/고정 검토 사본을 바꾸지 않는다. 선택 식별이 모호하면 표시 밖 선택 수는 미확인이다. 목록 식별자 중복/손상·기존500건 상한 초과는 표시 범위 미확인으로 두고 선택이나 초안을 자동 보정하지 않는다.

새 서버 조회·IndexedDB/localStorage·보관 정책·데이터 캐시는 추가하지 않는다. 표시 개수 숫자만 현재 화면 메모리에 유지하며 새 응답은 현재 page.records만 렌더한다. 조회/필터/페이지의 기존 선택/초안/검토 무효화 정책은 바꾸지 않는다. 조회 중·조건 변경·오류 상태에서는 표시 제어를 중지한다. 원래 근거의 출처/복원/부분 표식과 기존 선택 체크박스·명시적 인계 내보내기는 유지한다.

두 native 버튼은 경계에서도 aria-disabled와 실행 가드로 초점을 유지한다. 명시적 접기로 제거될 행에 초점이 남아 있을 때만 활성화한 접기 버튼으로 동기 이동한다. 다른 입력의 초점을 빼앗거나 전역 키/타이머/반복 낭독/알림/상태 변경은 추가하지 않는다. 이 표시 범위는 전체 이력 완전성·실제 삭제/보관 수용이나 성능 목표 달성을 인증하지 않는다. 대량 import·색인/집계·선택 캐시/삭제 전파·실기기/NVDA·장시간·전체 U023은 미완료다.

[표시 개수 순수 판별](../../src/history-record-window.ts)·[공통 목록](../../src/HistoryRecordList.tsx)·[회귀](../../tests/history-record-window.test.ts)를 따른다.

## U023 불러온 근거의 종류별 표시

이미 받은 page.records 안에서만 사건 종류를 선택해 표시한다. 서버 조회의 프로젝트/세션/기간/실패 조건·페이지·커서는 바꾸지 않는다. 전체 보기는 기존 표시 계약을 유지하며, 종류별 보기는 전체 불러온 목록의 식별자와 지원 kind/source를 먼저 확인한다. 손상·중복·미지원 종류/출처가 있으면 종류별 표시 범위를 미확인으로 두며0건으로 채우지 않는다.

불러온 전체·종류 일치·종류 조건 제외·일치 중 접힌 수를 구분한다. 원래 조회 결과 순서와 순번 위치를 유지하며 각 종류도10건씩 표시한다. 종류 변경은 표시 개수를 처음10건으로 돌리고 목록 내부 스크롤만 맨 위로 옮겨 현재 받은 데이터에서 다시 판별한다. 표시 밖 선택에는 종류 조건 밖 선택도 포함한다. 가려진 선택을 해제하지 않고 인계/고정 검토 사본·초안·원래 historical/부분 표식을 바꾸지 않는다. 일치0건은 받은 목록의 표시 조건일 뿐 다음 구간·전체 이력·현재 활동 부재를 뜻하지 않는다.

새 조회/페이지/조건 변경/실패의 기존 선택·초안·고정 검토 무효화 정책은 유지한다. 새 조회·저장·캐시·알림·자동 선택은 없다. native 종류 선택은 편집/조회 폼 밖에 있고 잠긴 표시 상태에서는 중지한다. 명시적 종류 변경으로 숨겨질 행에 초점이 있을 때만 종류 선택 제어로 동기 이동하며 다른 입력 초점은 가져오지 않는다. 실제 종류/출처 수집 완전성·전체 U023·실기기/IME/NVDA·장시간 수용은 미완료다. [종류별 범위 판별](../../src/history-kind-window.ts)·[회귀](../../tests/history-kind-window.test.ts)를 따른다.

## U009/U023 크기 제한 페이지의 핵심 불변 검증

`tests/history-page-invariants.test.ts`는 시간 동률·시간 분산·역순 삽입 세 배치와 전체/실패 조건의6개 합성 시나리오를 사용한다. 각 임시 SQLite에는 유효한 큰 metadata80건과 다른 프로젝트5001건이 있다. 첫5000건에서 일치0건이어도 커서를 유지하고, UTF-8 근거 배열이 실제512KiB 제한으로 잘리는 분기를 통과한 뒤 원래 key/순번·시간/출처를 독립 fixture 원장과 비교한다. 제한은 HTTP 응답 전체가 아닌 위 계약의 페이지 근거 배열 바이트다.

동시 새 수신과 과거 시각 backfill은 기존 anchor 밖으로 유지되고 새 조회에서만 반영되어야 한다. 제한으로 뒤로 미룬 근거가 누락/중복되지 않고 커서가 순환하지 않으며, 조회 자체가 세션/이벤트/수동 보드를 바꾸지 않는지 확인한다. 고정 인계 사본은 유지하며 크기 제한·다음 구간·부분 이력 표식을 보존한다. controlled DB close/reopen 뒤 과거 커서는 거부하고 새 조회는 내구 자료를 다시 읽는다.

별도의7번째 시험은 동일 key의 결과 정정에서 최초 수신/복원 표식과 순번을 보존하고, 합성 내부 행의 논리 삭제가 새 조회와 재시작 뒤에도 반영되는지 확인한다. 이미 캡처한 근거/인계 사본은 과거 사본으로 유지되며 새 조회의 최신 내용으로 자동 승격하지 않는다. 커서가 기존 행의 정정까지 동결하는 DB snapshot이라고 주장하지 않는다.

재현: `node --import tsx --test --test-concurrency=1 tests/history-page-invariants.test.ts`. 성공/실패의 임시 DB와 결과를 보존하고 자동 삭제하지 않는다. 실제 사용자 기록·원본 파일·운영 DB·서버·외부 서비스는 사용하지 않는다. 새 API/DB schema·캐시·보관/삭제 정책·장기 archive·제품 코드는 추가하지 않는다. 실제 저장장애/물리 삭제(WAL·백업 포함)·성능 SLA·전체 이력·10/30명·8/24시간·실기기 및 전체 U009/U023 수용은 미완료다.


## U009/U023 수신 coverage와 페이지 합산

조회 응답의 coverage는 기존30일·50건/페이지·5,000건 scan 계약과 안전한 0 이상 정수 scanned/skipped, 명시적 boolean 제한 표식을 확인한 후 채택한다. skipped는 scanned 이내이며 한 페이지 records는50건과 scanned 이내다. 문자열·음수·분수·손상·범위 초과는 숫자0이나 반올림으로 보정하지 않고 고정 응답 오류로 거절한다. 오류면 이전 page·선택·인계 초안은 유지하며, 시도한 조회가 기존 고정 검토를 중단하는 정책은 유지한다. 자동 재조회·수정·저장은 없다.

다음 구간은 기존 anchor/필터 대응을 유지하고 확인된 숫자만 합산한다. 누적 scan은 실제 불러온 페이지 수×5,000, 최대10페이지 50,000 범위다. periodClamped/partialSession/byteLimited는 앞 페이지의 제한을 OR로 보존한다. 기존 중복 근거의 합치기와 순서는 유지한다. 이 검사는 coverage·외형에 한정하며 모든 records 내용·출처 진위나 원본 완전성을 인증하지 않는다. 서버/DTO/API/DB·보관 정책·캐시·권한을 변경하지 않는다. 실제 장애·삭제/보관 전파·성능·실기기·IME/NVDA·장시간 및 전체 U009/U023/#167 수용은 미완료다.


## U009 History 표시 수신 경계

수신된 History 페이지는 coverage와 함께 현재 표시에서 쓰는 헤더·시각·근거/출처/작업 대상의 필수 타입·상한·지원 kind/source 조합을 확인한 후 채택한다. 객체형 표시 이름/출처와 null 작업 대상 목록 등은 화면 렌더링 전에 고정 응답 오류로 거절한다. 근거의 순번·키는 안전하고 유일해야 하며 같은 복합 키의 기존 페이지 병합은 유지하되 서로 다른 행의 순번/키 재사용은 미확인으로 거절한다. 정상 한글·긴 식별자·기존 시각 문자열과 unknown outcome/복원·부분 표식을 보정·정렬·재해석하지 않는다.

손상 첫/다음 페이지는 이전 목록·선택·수동 인계 초안·조회 조건을 유지하고 자동 재조회하지 않는다. 조회를 시도하면 고정 검토를 중단하는 기존 정책은 유지한다. 서버·수집·DTO·DB·권한·추가 통신/저장·알림은 변경하지 않는다. 이 검사는 필수 표시 형태이며 모든 추가 필드의 공개 승인·출처/커서/파일/시각 진위·사건 인과 순서나 전체 자료 완전성을 인증하지 않는다. 실제 장애·보관/물리 삭제·성능·실기기·IME/NVDA·장시간 및 전체 U009/U020/U023/#167 수용은 별도다.


## U010/U021 인계 출력 allowlist

새 v2 인계 묶음은 기존 HistoryEvidence 계약의 필드와 source/targets의 명시 필드만 새 객체로 복사한다. filters는 projectId/sessionId/from/to/failuresOnly, 사용자 manual은 purpose/notes/unknowns/nextSteps만 포함한다. 수신 객체의 추가 속성·원문·숨은 메타데이터는 수신/표시 가능 여부만으로 JSON 내보내기 권한이 되지 않으며 자동 복사하지 않는다. 추가 속성의 getter·함수·순환 참조를 읽거나 복제하지 않는다.

기존 알려진 문자열·선택·정렬·수동 입력의 바이트·출처/복원/부분 표식·선택/필터/크기 한계는 유지한다. 형식은 v2 그대로이며 기존 v1 텍스트 렌더링을 변경하지 않는다. 출력 사본의 변경은 원본·수동 초안·조회·현재 세션 상태를 변경하지 않는다. 모델/파일 접근·자동 복사·다운로드·새 조회·서버/API/DB/권한을 추가하지 않는다.

이는 알려진 필드 값 자체의 비밀 정제·출처/파일/커서 진위 인증이나 과거 묶음 복구가 아니다. 명시한 사용자 수동 본문은 자동 재작성하지 않는다. 알려진 값의 서버 정제와 현재 수신 표시 검사는 별도 기존 경계이며 실제 OS 클립보드·실기기·IME/NVDA·장시간·전체 U010/U021/#167 수용은 미완료다.


## 저장 출처의 복원 플래그가 미확인인 행

HistoryEvidence.source.historical은 명시적 boolean 계약이다. HistoryReader는 rollout/claude/hook의 저장 evidence.historical이 true 또는 false일 때만 기존 복원/수신 표시로 내보낸다. 누락·null·문자열·숫자·배열·객체는 false로 보정하지 않고 기존 형식 오류 제외 정책으로 건너뛰며 coverage.skipped에 센다. 개별 제외 사유나 새로운 상태 필드는 추가하지 않는다. 미확인 행이 제외되어도 원본 사건·세션·수동 보드/직원 자료를 수정·삭제·자동 복구하지 않는다. 구형 플래그 부재도 비복원 수신의 근거가 아니며, 조회에서 안 보인다는 사실은 원본 부재나 현재 활동 없음의 증거가 아니다.

정상 true/false·순번·키·시각·출처·필터·anchor와 인계 v2 형식은 유지한다. 제외된 행은 선택/인계에 새로 들어오지 않으며, 기존 수동 입력·이미 고정한 사본을 서버가 자동 교체하지 않는다. 형식/크기 제외가 있다는 기존 인계 한계 문구로 누락을 알린다. 이 수정은 플래그 타입의 근거만 확인하며 출처 진위·로그 전체·실제 비복원 수신 시점이나 업무 상태를 인증하지 않는다.

검증: node --import tsx --test tests/history-provenance.test.ts. 임시 SQLite의 세 출처별 손상/정상 플래그, 원본 행 JSON 해시·다른 상태 불변·재열기, 5,000건 제외 창 뒤 다음 커서/제외 합산을 확인한다. 별도의 소유 localhost 서버에서 실제 History HTTP 응답→기존 클라이언트 검증→공통 목록 SSR/인계를 검사한다. SSR은 PC/모바일 공통 컴포넌트 표본이며 실제 브라우저·기기 수용이 아니다. DB 사본·합성 원본/로그는 보존한다. 구형 원본 복구·전체 손상 조합·실제 장애·장시간·실기기·IME/NVDA·전체 U009/U020/U023/#167 수용은 미완료다. 검토는 동일 에이전트의 별도 관점으로 외부 독립 승인·CI와 구분한다.


## 저장 사건 시각의 표시 형태 경계

HistoryReader는 기존 클라이언트와 같은 사건 시각 형태를 확인한다. occurredAt/observedAt은 비어 있지 않은 40자 이하 문자열이고 Date.parse 결과가 유한할 때만 내보낸다. 숫자·배열을 날짜 문자열로 강제 변환하지 않으며, parse 가능해도 상한을 넘은 문자열은 기존 coverage.skipped에 센다. 한 행의 손상 시각이 정상 행을 포함한 페이지 전체를 클라이언트에서 거절시키던 공백을 막는다. 개별 제외 사유·새 DTO/API/DB schema는 추가하지 않는다.

정상 UTC·offset·구형 parse 가능 문자열과 40자 경계의 원래 바이트를 바꾸지 않는다. UTC로 정규화하거나 사건/수신 시각의 대소·지연·시계차·현재 활동·진위를 추정하지 않으며 기존 SQL 정렬·필터·anchor/커서 의미도 유지한다. 고정 수동 검토는 기존의 더 엄격한 canonical UTC 계약을 그대로 사용하므로 legacy 문자열을 새로 허용하지 않는다. 원본 행·세션·수동 보드/직원 자료·인계 초안은 수정·삭제·복구하지 않는다. 제외한 행 때문에 전체 이력이 없거나 완전하다고 주장하지 않는다.

검증: node --import tsx --test tests/history-time-shapes.test.ts. 수정 전 숫자·배열 및 긴 legacy 문자열이 서버 응답에 남아 클라이언트 페이지 수신을 실패시키는 현상을 별도 임시 DB로 기록했다. 회귀는 rollout/claude/hook의 정상/손상 행, 구형·offset·40자 경계 바이트 보존, canonical-only 실제 조회의 고정 검토, 5,000건 제외 창의 다음 커서/집계, 원본 JSON 해시·재열기를 검사한다. 소유 localhost 서버의 실제 HTTP→기존 클라이언트 수신→PC/모바일 공통 목록 SSR/인계 표본을 확인하며 실제 브라우저 수용으로 표현하지 않는다. 준비 과정의 인용 오류·잘못된 시험 import 실행 실패와 수정 로그도 보존한다. 구형 자료 복구·전체 시각/손상 조합·실제 장애·장시간·실기기·IME/NVDA·전체 U009/U020/U023/#167 수용은 미완료다.


## 선택 세션 상세에서 조회 조건 준비 (U015)

PC·모바일 선택 상세의 **이 세션의 과거 조회 준비**는 받은 snapshot에서 유일한 Codex/Claude 세션과 활성 등록 프로젝트 ID만 사용한다. 이름·경로로 연결하지 않고 Work·누락/중복·긴/손상 ID는 준비하지 않는다. 프로젝트/세션 조건만 바꾸며 기간·실패 필터·불러온 결과·근거 선택·인계 초안을 보존한다. 조건이 달라지면 기존 선택/인계 사용은 기존 changed 정책으로 중단되고, 실제 조회는 사용자가 **조회 적용**을 눌러야 시작된다. 다른 조건의 고정 검토 중이거나 조회 중이면 준비를 거절한다. 동일 조건의 검토는 유지한다.

명시적 버튼 동작으로 History를 펼치며 모바일은 기록 탭으로 이동한다. 조회 세션 입력으로 이동할 초점은 같은 화면·유일한 대상·세션/프로젝트/공급자·준비한 조건·연결·모달/IME/사용자 입력을 다시 확인하고 달라지면 취소한다. 모바일 탭 전환 자체로 숨겨진 시작 버튼이 body로 흐려지는 경우만 허용하며 새 사용자 초점을 복원하거나 빼앗지 않는다. 기존 사무실 필터·선택/카메라·수동 보드·주의 확인·알림·실행·저장/네트워크 범위는 바꾸지 않는다. 전체 과거 이력·실제 작업/출처 진위를 인증하지 않으며 실제 기기·IME/NVDA·장시간·전체 U015/U017/#167 수용은 별도다.


## 이전 적용 조건으로 돌아가기 (U015)

성공적으로 받은 조회 결과가 있으면 공통 PC/모바일 History에서 **이전 적용 조건으로 돌아가기**를 사용할 수 있다. 마지막 성공 응답에 대응하는 원래 프로젝트·세션·현지 시각 입력·실패 필터만 복원하고 추가 조회·페이지 이동·저장·사건 선택 변경은 하지 않는다. 기존 결과·선택·인계 초안을 유지하여 변경된 조건 때문에 중단됐던 사용을 재개할 수 있다. 현재 원본/서버의 최신 상태를 재확인한 의미가 아니다. 고정 검토는 자동으로 재개하지 않는다.

조회 중·결과 없음·이미 같은 조건일 때는 동작하지 않는다. aria-disabled 버튼은 포커스를 빼앗거나 사라지지 않으며 실제 동작도 컨트롤러에서 거절한다. 실패한 새 조회 후에도 마지막 성공 조건만 복원하고 그 새 조회의 오류 안내를 철회하며, 기존 초안 근거 오류는 별도로 유지한다. 새 조회를 적용해 성공하면 복귀 기준도 그 응답의 입력으로 바뀐다. 실제 기기·IME/NVDA·장시간·전체 U015/U023/#167 수용 및 원본 복구는 별도다.


## U023 조회 대기 취소

PC·모바일 공통 History의 **조회 대기 취소**는 첫 조회와 다음 구간 조회의 클라이언트 응답 대기를 명시적으로 끝낸다. 진행 중인 요청의 채택 권한을 먼저 무효화하고 AbortSignal을 전달한다. 취소 전에 받은 결과·페이지/커서·선택·수동 인계 초안·현재 입력 조건은 유지한다. 대기하지 않을 때는 실행하지 않으며 버튼은 aria-disabled와 실행 가드로 초점을 유지한다. 취소 직후 새 조회를 명시적으로 적용할 수 있다. 취소된 응답이 늦게 성공하거나 실패해도 새 결과·오류·busy 상태를 덮어쓰지 않는다.

조회 시도 때 중단된 고정 검토는 취소 후 자동 재개하지 않는다. 취소만으로 서버 SQL·공급자·원래 작업의 중단을 확인하지 않으며 서버 취소 API·자동 재조회·저장·캐시·자료 삭제를 추가하지 않는다. 전체 U015/U023·실제 장애/기기·IME/NVDA·장시간·과거 자료 복구 및 #167 수용은 별도다. `scripts/verify-history-cancel.js`는 격리 합성 앱에서 초기/다음 페이지 취소·Abort를 무시하는 늦은 성공/실패·새 조회와 초안 보존을 검사한다.

재현용 합성 서버는 저장소 루트에서 `node node_modules/tsx/dist/cli.mjs scripts/history-cancel-probe.ts <새 증거 폴더> <격리 빌드 폴더>`로 시작한다. TEMP/TMP는 전용 시험 경로로 지정하고 증거 폴더는 먼저 만든다. browser-ready.json의 임의 loopback 주소를 전용 Playwright CLI 세션으로 연 뒤 verify-history-cancel.js를 run-code로 실행한다. 종료는 같은 ready 파일의 토큰을 사용한 POST /__stop으로 소유 fixture만 정상 종료한다. 실제 공급자·운영 DB·4310은 사용하지 않으며 합성 DB·전후 자료를 보존한다.


## U023 불러온 근거의 메타데이터 검색

기존 성공한 조회에서 받은 최대500건(페이지10×50)만 화면 메모리에서 검색한다. 검색80 UTF-16자, NFC/대소문자 정규화와 공백 literal AND를 적용한다. 프로젝트/세션 이름·명시 ID, 종류·결과의 기존 표시 문구, 도구·대상 이름만 검색한다. source.file/byteOffset·target URL·key/toolId·원문 경로·명령·입출력/추론 본문·시각은 검색하지 않고 새 정보를 표시하지 않는다. 받은 범위 밖·다음 페이지·원본 파일·DB/API 검색은 아니다.

기존 종류 필터와 교집합을 만들고 기존 결과 순서에서10건씩 표시한다. 종류 일치·검색 일치·종류 제외·검색 제외·접힌 수와 표시 밖 선택/조건 밖 선택을 구분한다. 비어 있거나 공백만인 유효 검색어는 기존 종류 필터와 동일하다. query 형식/검색 필드의 타입·상한/종류·출처/기존 seq/key 중복과500건/표시 상한을 검증하고 손상은 넓은 목록으로 fallback하지 않는다. 값의 진실성·출처 인증이나 전체 이력 완전성을 검증하는 기능은 아니다.

입력·Enter는 로컬 표시만 바꾸며 조회·선택·인계 초안·고정 검토 사본/위치를 바꾸지 않는다. 가려진 선택도 기존 인계/고정 검토에 포함되며 검색을 비우면 다시 표시한다. 실제 선택 변경·새 조회·페이지는 기존 검토 무효화를 유지한다. 로컬 종류/검색 변경은 표시10건으로 접고, 그 동작이 현재 초점이 있는 기록을 가릴 때만 해당 native 제어로 초점을 옮긴다. 기록 순번 대신 원래 받은 목록의 표시 위치를 유지하며 시간/인과 순서 인증이 아니다.

조회 중·적용 조건 변경·오류에는 기존 locked 계약으로 검색을 비활성화하고 이벤트 가드로 표시 변경을 거부한다. 검색어/표시 개수는 컴포넌트 메모리이며 새로고침/다른 장치 영구 캐시나 동기화가 아니다. 새 API/DTO/DB·자동 조회/선택/저장/알림/실행은 없다. 입력의 설명은 일반 텍스트와 연결하며 typing live 알림은 추가하지 않는다. 실제 IME/NVDA·실기기·대량 장기 성능·영구 캐시·전체 U023 및 #167 gate는 미완료다.

검증 경로는 src/history-text-window.ts·HistoryRecordList.tsx → tests/history-text-window.test.ts·history-kind-window.test.ts·history-record-window.test.ts → scripts/history-loaded-search-probe.ts·verify-history-loaded-search.js다. 새 격리 SQLite/빌드·임의 loopback 서버·전용 Playwright CLI/TEMP/TMP/프로필을 사용하고 browser-ready.json 소유 token의 POST /__stop으로 종료해 최초 로그·DB·근거를 보존한다.


## U009/U023 수락한 workspace 범위와 이력 메모리 분리

App의 수락한 초기 JSON·후속 SSE·보드 갱신 snapshot은 setData 전에 기존 workspaceRoot를 이력 컨트롤러에 전달한다. 범위는 최대4096자의 비어 있지 않은 앞뒤 공백/Cc/Cf 없는 문자열을 그대로 비교하는 opaque 값이다. 경로 canonicalization·프로젝트 이름/ID·사건 anchor/seq로 같은 host/DB를 추정하지 않는다. 누락/손상 범위는 unknown이며 조회를 시작하지 않는다. 기존 standalone 훅은 명시 범위 전달이 없는 컴포넌트 로컬 legacy 모드이고 runtime은 requireWorkspaceScope=true다.

범위가 달라질 때 세대를 증가시키고 pending AbortController·요청 세대·검토 token을 즉시 무효화한다. 성공한 page와 scope/세대 receipt는 하나의 cache tuple에 묶는다. 추가 페이지·선택·초안 생성·고정 검토·복사/다운로드는 현재 live receipt와 실제 적용 입력을 다시 검사한다. 응답 적용/오류 표시도 요청 세대와 범위 receipt를 확인하고 이전 finally가 새 요청 busy를 해제하지 않는다. 같은 snapshot 범위 반복은 세대를 바꾸지 않는다. A→B→A 또는 known→unknown→known도 이전 receipt를 다시 유효하게 만들지 않으며 새 명시 조회가 필요하다.

이전 결과·선택·수동 메모는 삭제하지 않고 읽기 보관한다. 화면은 보류를 표시하고 기존 검토는 종료하며 내보내기 미리보기/제어·추가 페이지·로컬 표시/선택 변경을 잠근다. 수동 메모 입력은 보존하며 자동 전송/내보내기는 없다. 이전 적용 입력 복원은 form만 복원하고 자료 범위를 재연결하지 않는다. 현재 알려진 범위의 새 조회는 기존 edited draft 확인을 거쳐 성공한 경우에만 기존 page/선택/초안을 교체한다. 확인 취소·조회 실패·늦은 이전 응답은 기존 자료를 유지한다. 같은 범위의 정상 다음 페이지는 기존 선택/초안과 함께 확장하고 검토 무효화는 유지한다. 이미 시작한 native clipboard/download 작업을 취소한다고 주장하지 않으며 늦은 clipboard 완료 피드백만 다른 범위에 표시하지 않는다.

새 API/DTO/DB·영구 캐시·원본/캐시 삭제·물리 소거·host 인증은 없다. snapshot에서 관측하기 전의 실제 backend 변경이나 같은 workspaceRoot를 사용하는 다른 host/DB는 인증하지 못한다. 실제 원격 전환/통신망·clipboard 권한·기기/IME/NVDA·장기 메모리/물리 소거·전체 U009/U023/U010과 #167 gate는 미완료다. 수동 메모 보존은 내구 저장/다른 장치 동기화가 아니다.

검증: src/history-workspace-scope.ts·use-history-handoff.ts·App.tsx·HistoryHandoff.tsx → tests/history-workspace-scope.test.ts → scripts/history-workspace-scope-probe.ts·verify-history-workspace-scope.js. 두 개의 신규 SQLite A/B는 프로젝트/세션/사건 ID·anchor를 의도적으로 같게 하고 이름/본문만 구분한다. 전용 loopback/Playwright CLI·격리 build/TEMP/TMP/프로필에서 동일 범위 유지·왕복/unknown 보류·신규 조회 확인 취소/승인·지연 응답/새 요청 busy·보관/내보내기 제어를 검사한다. fixture fetch/clipboard 지연은 합성이며 실제 취소 RPC/시스템 clipboard·서버 인증 수용과 구분한다. browser-ready.json 소유 token의 POST /__fixture/stop으로 종료하고 양쪽 DB·before/after·요청·최초 로그를 보존한다.


## 저장 정정·보관과 무효화 (#349)

`Snapshot.historyVersion`과 HistoryPage.sourceVersion은 앱 소유 events 정정/삭제/과거 삽입 범위의 무효화 토큰이다. 평범한 append는 이전 커서를 보존한다. 기존 seq 수정·삭제·충돌 또는 과거 삽입은 SQLite trigger로 버전을 바꾸고 이전 커서는 고정 409 history-changed를 반환한다. 버전은 협상 SSE delta에도 전달한다. 이력 페이지·선택/검토·재생/비교·검색/원문·export가 이전 응답을 다시 적용하지 않으며 수동 인계 메모는 보존한다. 버전은 외부 DB 직접 변조 탐지·자료 인증·물리 소거 증명이 아니다.

자동 만료 없이 기본 보존한다. 로컬 POST `/api/history/retention`의 preview/apply는 선택 프로젝트의 30일보다 오래된 관측 사건 최대10,000건만 대상으로 한다. 60초 서명 preview의 버전·anchor·대상 seq를 쓰기 transaction에서 재확인하고 manual intent·명시 확인 없이는 삭제하지 않는다. 세션·보드·직원/노트·소유 실행과 연결 thread 근거·백업은 연쇄 삭제하지 않는다. WAL/빈 페이지/백업의 물리 소거는 보장하지 않는다. 실제 운영 DB에서는 검증 삭제를 수행하지 않는다.

버전 trigger 구현/설치·재개방·동시 읽기 회귀는 미병합 후보 PR335의 a65dbc051911e01cc956c01133ad56dd1787d3b9에서 history-revision.ts와 전용 테스트만 재사용했다. 후보 전체 기능을 병합하거나 검증 완료로 간주하지 않는다. IndexedDB 캐시·대량 import·일별 집계·물리 소거는 이 단위에 포함되지 않는다.
## 구형 DB의 자료 버전 초기화 잠금 경계 (#359)

이력 revision 표식/trigger가 없는 구형 DB에 다른 쓰기 연결이 잠금을 가진 경우 관찰 서버 시작 자체는 허용한다. 그동안 snapshot의 `historyVersion`은 미확인이며 유효한 버전을 만들거나 0으로 채우지 않는다. 명시 History 작업대 API는 `historyVersion()` 확보 전 실패하고, activity append도 trigger 설치 전 사건을 변경하지 않아 기존 tailer 재시도에 맡긴다. 잠금이 풀리면 표식을 설치하고 수정/삭제 무효화를 다시 확인한다. 기존 표식이 있는 DB 재시작은 설치 쓰기 없이 읽는다. 이는 관찰 가용성과 버전 없는 조회/삭제 거부를 분리한 경계이며 물리 DB 복구 성공·완전한 외부 쓰기 격리는 아니다. 회귀는 `tests/history-legacy-lock.test.ts`다.


## 명시 선택 native 과거 자료 변환과 수동 사본 열기 (#375)

`node --import tsx scripts/import-native-history.ts --provider codex --project <등록ID> --input <선택JSONL> --session <원본세션ID> --out <새출력폴더>`로 선택한 Codex/Claude JSONL만 streaming 변환한다. 여러 입력은 `--input`과 해당 `--session` 쌍을 반복한다. `--registry`는 명시 등록 목록이며 기본은 프로젝트 config/projects.json이다. 이전 checkout 자료는 `--source-cwd <원본의 명시절대경로>` 선언과 비교할 수 있으나 이 선언이나 등록 일치가 파일 진위를 인증하지 않는다. 전체 홈/공급자 저장소 탐색·설정 migration·실제 events/session 주입은 없다.

provider·등록 project·파일의 cwd/session 형식을 대조한다. 최대20파일/파일64MiB/전체256MiB/행256KiB/파일200,000처리행/전체64,000사건, 도구 상태1,000개, 100사건마다 yield를 적용한다. 손상 UTF8/JSON·긴 행·시각 없는 사건·지원 밖 표식·범위 불일치·상한 뒤 제외·동일 원본 바이트 중복을 coverage에 남긴다. 실제 turn ID가 확인된 시작 전이나 손상/상태 상한 뒤의 논리 상태는 null이다. Claude 원본에 turn ID가 없으면 사건 표식만 남기며 ID를 합성하지 않는다. 첫 확인 시작의 원래 시각부터 기존 normalizer/reducer의 논리 규칙을 쓰고 1,000사건마다 앞 조각 기준선 출처를 표시해 나눈다. 재시도·업무 성공·실제 동시 실행 인증이 아니다.

새 고유 staging에는 변환 entry의 공개 로컬 code import closure, 정제 metadata reports, manifest만 쓴다. 정적 import/export·import type·literal/const-string 동적 import와 로컬 .d.* 동반 선언을 추적한다. Git index stage0 regular mode로 등록된 scripts/server/shared/src 코드만 허용하고, 상대 경로 모든 segment의 hidden/private/secret/credential/token/attachment 및 state/output/cache/local/fixture 경계를 거절한다. node_modules·저장소 밖·untracked·Git symlink/gitlink·실제 ancestor/file alias·비코드 모듈·미해결 동적 경로는 코드 바이트 읽기/아카이브 전에 거절한다. 공개 package.json/yarn.lock은 별도 명시 허용하며 index mode/blob SHA와 실제 working-tree 바이트 SHA를 함께 기록한다. 등록된 파일의 미커밋 공개 수정은 기록할 수 있으나 Git 추적 자체를 공개 권한/출처 인증으로 확대하지 않는다. Git index 조회는 GIT_* 외부 환경을 제거하고 global/system 설정·fsmonitor·replace objects·lazy fetch·prompt·optional locks·원격 protocol을 비활성화해 다른 repo/index 주입을 추적 근거로 쓰지 않는다. 공개 package.json/yarn.lock 원본과 hash, Node/platform/arch/V8 및 직접 bare import/tsx loader의 실제 설치 버전·manifest/entry hash를 함께 기록한다. 외부 package 전체 트리·바이너리·전체 타입체커 환경·원래 실행 진위를 인증하지 않는다. 고정 설치/lock과 현재 설치 entry의 관계도 기록된 바이트 근거이며 전체 의존성 설치 검증으로 확대하지 않는다. 선택 native 파일은 archive inputs에 복사하지 않는다. 동일 FD의 전후 size/dev/ino/birth/mtime/ctime와 최초 선택 stat을 대조한 streaming SHA/바이트수/안정성/제외 집계만 hash-only external proof로 남기고 원본 경로·원래 argv·prompt·명령·추론·progress 본문은 복사/출력하지 않는다. 기록 argv는 선택 개수/모드를 나타내는 경로 정제 표현이며 전체 원래 명령 인증이 아니다. 원본/코드/등록 목록 hash는 바이트 주장과 변경 비교용이며 사용자 권한·출처 진위 인증이 아니다. observedAt은 변환 시각이고 원래 수신 시각은 미확인이다. 실패 staging이나 불완전 입력을 전체 import 성공으로 표현하지 않는다.

PC/모바일 공통 작업대의 수동 사본 열기는 변환 `reports/*.json` 또는 앱 재생 JSON만 받는다. 최대64파일/파일1MiB/입력합64MiB/정제합16MiB/64,000사건을 확인하고 metadata whitelist를 재구성하며 동일 파일 바이트 hash 중복을 제외한다. 파일명·원문 JSONL·manifest는 화면 자료로 채택하지 않는다. 프로젝트/기간/버전/hash는 작성자의 미인증 주장이다. 조각별 한 위치만 표시하고 진행/취소·이전/다음/되감기·표시 사본 비우기를 제공한다. 전체 입력 coverage는 같은 입력의 여러 조각에서 합산하지 않는다. 범위/자료 버전 변경·unmount는 진행 응답과 사본 표시를 폐기한다. 취소는 사본 채택 권한을 무효화하며 이미 시작한 File.arrayBuffer/OS I/O의 중단을 보장하지 않는다. 디스크·IndexedDB·서버에는 저장/전송하지 않으며 수동 인계 메모는 별도 보존한다. 이미 선택한 원본 파일의 물리 삭제를 의미하지 않는다.

이 단위는 U023 native 과거 일괄 자료 입구·배치 탐색만 보완한다. 선택 IndexedDB 캐시·일별 집계·장기/실기기 성능 및 물리 소거는 별도 기준으로 남는다. 회귀는 tests/native-history-import.test.ts·history-import-state.test.ts와 기존 recorded-replay 회귀를 따른다.


380 strict 로컬 선택은 native-local-file.ts를 공유한다. source/등록 목록/output의 UNC·device·ADS 추가 colon·Windows 예약 장치명·control·보호자료 경로를 FS 확인 전에 거절하고 정상 Windows drive colon은 허용한다. 각 ancestor를 lstat해 junction/symlink를 따라가기 전에 차단하며 regular 파일을 연 같은 FD의 최초 stat/dev/ino/birth/size/mtime/ctime를 대조한 뒤 바이트를 읽는다. source FD는 선택부터 변환 끝까지 유지하고 모든 성공/실패 경로에서 닫는다. 등록 목록은 같은 FD에서 제한 읽기와 끝 stat을 확인한다. 명시 sourceCwd는 과거 metadata 대조 선언일 뿐 그 경로를 탐색/실행하지 않는다. 제공자 .codex/.claude 디렉터리 자체는 명시 선택 대상에서 제외하지 않으며 자동 홈 탐색은 없다. 로컬 drive/mount의 실제 네트워크성·소유권/권한·privileged filesystem 변조 전체는 인증하지 않는다. 기존 doctor --file의 별도 명시 alias 허용과 이 strict import 선택 계약은 구분한다. 회귀는 native-local-file.test.ts의 pure 비탐색 UNC/device/ADS 및 소유 임시 실제 junction/stream, native-import-code.test.ts의 Git tracked/untracked/private/alias canary, native-history-import.test.ts의 source/registry alias·mtime 복원 반례다. 실제 망/사용자 자료는 반례 시험에 사용하지 않는다.


## U023 선택 페이지 캐시와 제한 일별 집계 (#381)

이 절은 이전 #349 단위의 IndexedDB/일별 집계 미포함을 후속 보완한다. 기본은 꺼짐이며 선택 전 IndexedDB를 열거나 페이지를 저장하지 않는다. 선택하면 origin 로컬의 정제 HistoryPage만 최대10개/JSON payload 합8MiB, 생성 후10분/최근 사용 LRU로 보관한다. 5분 유휴에는 페이지를 비운다. 실제 event loop/OS 동결 동안 즉시 실행이나 디스크 물리 소거는 보장하지 않으며, 다음 접근 때 TTL과 서버 검증을 다시 적용한다. 수동 인계 메모·수동 노트 본문·원본·native import 사본은 이 캐시에 저장하지 않는다.

GET /api/history는 명시 cache=1 때만 optional cacheReceipt를 추가한다. 기존 비선택 응답·필터·커서·append 계약은 유지한다. 서명은 서버 instance, 정제 페이지 전체 digest, sourceVersion, anchor, 기간/등록 workspace·project scope, 표시 project/session label·owner/provider/부분표식을 묶는다. 새 초기 조회 cache는 anchor가 현재 seq와 같아야 하며, 명시 cursor 조회는 기존 anchor를 유지해 정상 append 뒤에도 읽을 수 있다. 정정/삭제/backfill은 revision으로 무효화하고 동일 중복/no-op는 유지한다. 서명/버전은 접근 권한·원본 진위·물리 소거 인증이 아니다.

재사용 전마다 로컬 manual POST /api/history/cache-check가 현재 marker·instance·version·scope·기간·labels·실제 cache body digest를 다시 확인한다. marker 미확인에는 형식상 가짜 token도 권한을 얻지 못한다. remote gateway는 GET/HEAD부터 cache-check와 daily를 upstream 전에 차단한다. 새 POST는 Origin/intent/JSON과 cache-check262144B·daily8192B 상한을 따른다. 불일치는 캐시를 비우고 현재 조회를 한 번 적용하며, 검증503/연결 실패에는 이전 사본을 새 조회로 채택하거나 primary GET을 반복하지 않는다. 미지원 연결/IndexedDB 실패는 보존 자료를 사용하지 않고 기존 네트워크 조회를 사용할 수 있다. quota/write 실패는 성공한 현재 조회를 지우지 않는다.

IDB pages/meta 같은 transaction의 지속 random epoch와 scope/version을 요청 전 포착하고 put 때 다시 대조한다. source 변경/명시 비우기/서버 거절/유휴는 pages clear와 epoch 회전을 함께 수행한다. 다른 탭의 늦은 put도 이전 epoch로는 저장할 수 없고 BroadcastChannel이 없는 writer도 같은 경계를 따른다. 클라이언트 nonce·기존 요청 generation/AbortSignal·수락한 Snapshot scope/version을 별도로 대조한다. 다른 탭 알림은 버전/권한을 승인하지 않는다. workspace A-B-A도 새 epoch로 처리하고 미확인 범위를 예전 범위로 복원하지 않는다. 캐시 비우기는 별도 수동 메모를 보존한다. 조회 대기 중 메모가 새로 편집되면 도착한 새 조회 결과의 채택을 보류해 메모/기존 근거를 지우지 않는다. append는 기존 메모 보존 계약을 유지한다.

로컬 manual POST /api/history/daily는 기존 project/session/time SQLite index로 활성 등록 범위를 LIMIT10001 전에 적용하고 최대10000 후보의 제한 metadata만 읽는다. summary/progress/본문을 Node 응답에 불러오지 않는다. canonical UTC clock의 유효 kind/source/ID/receipt 표식만 최대31개의 희소 UTC 날짜로 세고 제외·지원 밖 clock·Work·미제공/손상 outcome·뒤 후보·기간 보정을 표시한다. 자료 없는 날은 0으로 채우지 않는다. 이는 정규화되어 보관된 timestamp/도구 결과 표식이며 제공자 원래 clock·실제 활동량/성공률·사용량 원장·전체 이력을 인증하지 않는다. 세션별로 잘린/누락된 구간은 복원하지 않는다. expectedVersion을 일관된 read transaction에서 강제하고 stale409는 이전 작업대/페이지 근거를 비운다. 기간/필터/버전 변경 뒤 늦은 report는 채택하지 않는다. 보드/직원/노트/소유 실행/usage ledger의 저장/삭제·collector/App/Snapshot 필드는 추가하지 않는다.

검증: tests/history-page-cache.test.ts·history-daily.test.ts·history-cache-http.test.ts·history-legacy-lock.test.ts 및 remote-gateway.test.mjs. 실제 격리 PC1440/mobile390에서 기본off·서버 재검증 hit·daily·memo/notes 미캐시/보존을 확인했다. 실제2탭에서 BroadcastChannel 없는 이전 writer가 clear 후 put을 복원하지 못했고 LRU10/TTL 경계를 확인했다. 실제5분 timer는 300003ms에 entries1→0을 관측했다. 실제 메모리 SQLite의 같은 seq 정정/retention과 SSE로 늦은 기존 valid cache 응답/이전 source 자료를 폐기했다. Directory note revision만 변경한 삭제 뒤 늦은 검색 응답도 폐기했고 별도 메모/노트는 보존했다. quota/HTTP503/표시 body tamper는 명시 fault injection이며 실제 장애·실기기·장시간 수용을 대신하지 않는다. 원래 조회 대기 중 새 메모가 사라지는 재현은 diagnostic 로그로 분리했고 수정 뒤 같은 지연 흐름에서 메모 보존을 재검증했다. 세부 소유 fixture/CLI·로그/스크린샷은 해당 세션 output/observer-completion과 output/playwright/cache-381에 보존한다.

## 422: 불러온 History 검색의 소유 캡처

현재 검색 회귀의 50건 범위·literal/종류 교집합·숨은 선택·작업/인계 초안·고정 검토 위치·실제 조회 조건 변경 시 잠금/무효화·추가 조회/쓰기 없음 검사를 보존하며, 고정 PNG 경로 대신 명시 실행의 staging에 데스크톱/모바일/모바일 가로 PNG 3개를 기록한다. 실행은 `node scripts/run-history-search-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js>`만 허용한다. 무인자 과거 probe/verifier 진입은 서버·고정 파일 쓰기 전에 거절한다.

전용 nonce IPC로 시작/종료하는 새 임시 SQLite와 실제 HTTP History 조회를 사용한다. 토큰은 IPC/해당 소유 브라우저에만 전달하며 ready 파일·원시 세션/DB 내용은 archive하지 않는다. 상태 불변은 수/해시로만 보고하며, 24개 선택 소스·빌드 입력과 시작/종료 해시를 묶는다(전체 전이 의존성 인증 아님). 기존 격리 CLI 도우미를 읽기 재사용해 내부 `asset-lab-cli` 저장 namespace를 유지하지만 출처 family는 `history-loaded-search`로 명시한다. 실제 브라우저 실행 파일 binding은 미확인이다.

수용기는 같은 run/source의 고정 이미지·역할·경로·완결/종료 상태와 파일별/합산 상한을 검증한다. JSON은 bounded reader가 해시를 확인한 동일 버퍼만 해석하고 PNG 재읽기는 sidecar SHA와 대조한 뒤 전체 디코딩한다. 실제 IME/보조기술/물리 기기/장기 성능·실제 공급자·권리 승인을 인증하지 않는다. hosted CI가 실행 전 계정 사유로 실패하면 재시도하지 않고 그 사실을 로컬 검증과 분리한다.

## #454 조회 대기 취소의 소유 캡처

`node --import tsx scripts/run-history-search-capture.mjs --root <등록-linked-worktree> --cli <기존-playwright-cli.js> --case cancel`은 기본 loaded-search 실행/exports를 유지하는 별도 정적 case다. 기존 `createHistorySearchFixture`의 실제 identity(fresh-owned-sqlite, 공급자/모델0)·31합성 세션/80사건·stable historyVersion과 인증 loopback/IPC 종료를 재사용하며 이전 top-level cancel probe를 import하거나 시작하지 않는다. factory/API/제품 계약을 바꾸지 않는다.

초기/다음 페이지 취소·AbortSignal·키보드/터치 초점·늦은 성공/실패·새 busy 권한·결과/선택/초안/입력 보존·명시 새 조회의 확인 후 초기화와 화면별 논리 조회6회를 원 검증 그대로 확인한다. 브라우저 native 전달 횟수는 브라우저 계층 진단이고 fixture handler 수신 수는 별도 계층 메타데이터다. 둘을 SQL/실 backend/공급자 처리 완료·중단 인증으로 승격하거나 새 고정 count AC로 삼지 않는다.

성공 PNG2장은 최종 새 조회 성공 후 idle 취소 제어 시점의 PC1360×950와 모바일 가로740×390이다. 앞선 모바일 행동은390×844 터치 viewport로 검사하며 최종 PNG를 세로 화면으로 설명하지 않는다. 별도고정 writer는8MiB/장·16MiB합계·1360×950 pixelcap/full PNG decode로 제한하고 기존 search fixture의3이미지 허용 목록을 넓히지 않는다. 독립 writer/CLI/fixture/SQLite·TCP 종료와 hash/count proof·선택 source/end·동일 검증 JSON/PNG reader를 확인하며 자료는 보존한다. raw snapshot/경로/초안/토큰·원문은 report에 복사하지 않는다. 일부 실패는 고정 step/오류와 partial staging으로 보존하며 전체 성공으로 설명하지 않는다.

작업공간 A/B 검증은 별개다. 이전 scope-only probe의 historyVersion 생략과 현재 source-version 변경 무효화의 우선순위를 후속 설계에서 대조한다. 버전을 같게 위조하거나 원 보관 assertion을 낮추지 않는다. 취소는 응답 채택 권한의 종료이며 실제 SQL/공급자 중단·실기기·물리 삭제·장기보관·전체 U008/U023 수용을 인증하지 않는다.

#454의 조회 종료는 기존 loaded-search 검증처럼 최초 취소 전에 UI에서 현재보다1분 뒤의 분정밀도 시각으로 명시한다. 화면 기본값의 분절삭 때문에 now-10초 합성 사건을 우연히 제외하지 않게 하는 fixture 조회 전제이며 timeout·제품 기본값·원6회 논리조회 AC는 바꾸지 않는다. 이후 입력 보존 검사도 이 명시 값을 그대로 대조한다.

## Workspace 범위와 자료 버전의 동시 변경 (#465)

2026-11-22 판정: 앞의 workspace 범위 보류 계약은 **자료 버전이 달라지지 않는 scope-only 전환**에서 결과·선택·수동 메모를 읽기 보관한다. 수락한 snapshot의 `historyVersion`도 동시에 달라지면 후속 #349의 자료 버전 무효화가 우선한다. 이전 결과·선택·검토·커서 사용을 무효화하고 수동 인계 메모는 보존한다. 원래 범위/버전으로 돌아와도 삭제된 근거를 자동 복원하지 않으며 명시 조회와 기존 초안 교체 확인이 필요하다. 이 판정은 기존 삭제/Abort/세대/보호 동작을 바꾸지 않고, 동시 전환 뒤 잘못 나왔던 “결과·선택 보존” 안내를 실제 버전 무효화 안내와 일치시킨다. 버전은 DB/호스트 진위나 물리 소거 인증이 아니다.

`node --import tsx scripts/run-history-search-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js> --case workspace-scope`는 한 고유 staging run 안에 미리 정한 legacy/versioned 두 단계를 순차 기록한다. 각 단계는 별도 소유 child/stateRoot와 신규 SQLite A/B 두 개를 사용하고 프로젝트/세션/사건 ID·anchor는 같게, 표시 이름/근거는 다르게 만든다. 기존 loaded-search 기본 경로와 cancel case는 유지한다. 단계별 CLI 호출은 기존 120초 상한이며 실패 뒤 자동 분할·재시도·시간 증액을 하지 않는다.

legacy 단계는 snapshot 버전 미제공의 **명시적 과거 호환 검증**이다. 원 scope-only의 보존/잠금/확인 취소·승인/늦은 응답·busy/왕복·unknown/정상 다음 구간 단언과 화면별 명시 조회4회를 유지한다. 현재 버전 있는 두 DB 전환 수용으로 해석하지 않는다. versioned 단계는 두 SQLite에서 실제 얻은 서로 다른 버전을 snapshot과 History 응답에 그대로 사용하며 같게 만들거나 생략하지 않는다. 버전 전환의 결과·선택 무효화/메모 보존·정확한 안내, 같은 ID의 근거 혼입 방지, 늦은 이전 응답/clipboard 피드백 거절, A-B-A·unknown와 정상 같은 버전 append를 별도로 확인한다. 브라우저 논리 조회 수와 fixture handler 수신 수는 별도 계층이다.

성공 PNG는 단계별 PC1360×950/모바일390×844/모바일 가로740×390의 총6개다. legacy는 마지막 B known 복귀 뒤 80건 보류·선택/메모 보존 시점이고, versioned는 B80건 뒤 실제 A 버전 전환으로 근거가 비워지고 B 메모만 보존된 시점이다. 실패 PNG는 단계/화면별 격리 진단에만 남으며 성공 reader가 채택하지 않는다. 양쪽 DB별 전후 digest/version·source/end·선택 입력의 일대일 대응과 검증한 동일 JSON bytes/PNG hash·decode·소유 정리를 확인한다. 실제 원격 호스트/통신 취소/시스템 clipboard·장치·IME/보조기술·원본 진위·전체 의존성/브라우저 실행 파일 귀속·장시간 수용은 범위 밖이다.

#465 실제 수용 범위: source `d34ba2c84f61bd917d2f17125d2b993586711cd1`, run `0114d014-e5f9-45c9-ab53-d41bbd44940c`는 2026-11-22T07:30:00.746Z~07:30:32.280Z의 사전 계획 두 단계 한 실행이며 단계마다 PC/모바일 명시 논리조회4+4회와 handler수신8회를 별도 확인했다. 입력60개·성공6PNG·각 단계 DB2개의 전후 digest/version·소유 정리·동일 reader 수용을 확인했다. legacy는 원 scope-only 보관 호환, versioned는 실제 서로 다른 두 DB 버전의 별도 수용이다. 메모 보존/History 목록0·선택0은 DOM 단언 근거이며 versioned PNG는 최종 버전 안내를 보여 준다. 수동 메모는 프레임 위쪽이고 아래 현재 활동 목록이 함께 보이므로 PNG만으로 이 모든 DOM 상태를 동시에 시각 입증했다고 하지 않는다. legacy landscape도 보류 안내 중심이며 80건/선택1은 PC/portrait 표시와 DOM 단언을 구분한다. 이후 이 수용 문구 추가는 문서만 변경했으며 실제 source/run에 소급하지 않는다.
