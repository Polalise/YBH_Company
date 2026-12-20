# 비모달 탐색·키보드 도움 (U017 첫 단위)

## U017 현재 수용 · #352

기존 탐색 도움5동작·받은 프로젝트/현재 목록 세션 빠른 찾기·Ctrl/Cmd+K native dialog 팔레트를 재사용한다. 팔레트는 프로젝트/세션 결과와 고정5동작을 찾으며 입력 Enter는 실행하지 않는다. Tab/Shift+Tab으로 native 버튼을 고르고 Enter/Space로 명시 활성화한다. Escape는 유효한 이전 초점으로 닫고 편집 입력·IME·다른 모달에서는 전역 단축키를 가로채지 않는다. 받은 범위를 넓히거나 실행/모델 호출을 하지 않는다. 기존 텍스트 세션 목록·상세와 움직임 줄이기는 캔버스와 별도로 사용할 수 있다.

[격리 실제 브라우저 검증](../../scripts/verify-navigation-completion.js)은 PC/390px 터치 화면에서 Ctrl+K·입력 Enter 보류·Escape 복원·편집 입력 보존과 기존 사건 키보드 이동을 확인한다. 관련 순수/SSR 회귀는 기존 navigation·command-palette·quick-find 검사와 함께 유지한다. 아래 첫 단위별 전체 팔레트 미완료 표시는 당시 이력이다. 실제 NVDA/VoiceOver·물리 장치·실제 한국어 IME 실행·전체 접근성 인증을 가장하지 않는다.

native details/summary에서 명시 버튼으로 기존 프로젝트 선택 제어 또는 세션 검색 입력에 초점만 옮긴다. 프로젝트·세션 선택·검색어·편집 초안·현재 화면 탭은 변경하지 않는다. 모바일은 필요한 필터만 펼친다. 검색 범위·공개 정보·권한을 넓히지 않으며 새 API/DB/외부 호출·도구/회의/실행·GitHub 조회는 없다.

PC 프로젝트 대상은 현재 선택 프로젝트의 기존 탐색 버튼이고 모바일은 기존 프로젝트 select다. 세션 검색은 각 표면의 기존 입력이다. 고정 표식이 정확히 하나이며 올바른 native 제어일 때만 요청한다. 누락·중복·교체·비활성/inert·aria-hidden·가시 모달·IME 조합 중이면 취소하고 대체 제어로 이동하지 않는다.

최대 두 렌더 프레임 안에서 동일 대상·가시성·현재 활성 표면·문서 초점을 재검사한다. 사용자 포인터·다른 초점·input/beforeinput·compositionstart·resize·창 초점 상실·가시성 변경이 발생하면 취소한다. 새 전역 키 리스너·사용자 정의 combobox/tree/menu·모달·초점 가두기·자동 복원은 없다. 조합 상태 추적은 App 수명에 걸친 공유 compositionstart/end만 이용하며 실제 IME/보조기술 수용을 인증하지 않는다.

Tab/Enter/Space와 터치를 그대로 사용한다. 기존 N/P는 주의 사건의 이전/다음 버튼에 초점이 있을 때만 동작하고 입력·IME·수정 키는 제외한다. 기존 움직임 줄이기와 OS 설정을 안내하며 애니메이션·관측 상태를 바꾸지 않는다. UI 탐색은 외부 실행 권한이나 승인 행위가 아니다.

[공통 도움](../../src/NavigationHelp.tsx)·[초점 가드](../../src/navigation-focus.ts)·[합성 회귀](../../tests/navigation-help.test.ts)는 순수 가드/SSR와 PC·모바일 브라우저 검증을 구분한다. 실제 IME·NVDA·실기기·장시간·전체 검색 팔레트/전역 호출·전체 U017은 미완료다.

## U017 현재 보이는 작업 보드로 초점 이동

도움의 명시 버튼으로 현재 활성 PC/모바일 표면에 CSS상 표시된 기존 수동 작업 보드 section으로만 초점을 옮긴다. 뷰포트 아래에 있어도 표시된 보드면 기존 가드 후 가까운 위치로 스크롤한다. 같은 표면에 표식이 정확히 하나이며 class=task-board인 native section·tabindex=-1일 때만 허용한다. 대상은 기존 aria-labelledby로 보드 제목과 연결되고 공통 data-navigation-target 초점 표시를 사용한다. 새 Tab 정지점은 추가하지 않는다.

모바일 작업 탭을 방문하지 않아 보드가 없거나 다른 탭에서 숨겨졌으면 요청을 거부한다. 프로젝트/검색 제어의 기존 필터 펼침 준비도 호출하지 않으며 탭·필터·검색·선택·초안·상태·권한·통신/저장을 변경하지 않는다. 요청 시점과 최종 프레임 모두 보드가 표시돼야 하고 숨김·교체·중복·inert/모달·IME·다른 사용자 초점/입력/포인터·표면/창 변경이면 취소한다. 뒤늦게 보드를 표시해도 자동 재개하거나 다른 표면/목표로 대체하지 않는다.

이전 프로젝트/검색의 두 프레임 필터 펼침과 취소 정책은 유지한다. 자동 실행·도구/회의/GitHub 조회·모델 호출·접근 확대·전역 단축키·추가 타이머/이벤트 종류는 없다. 실기기/IME/NVDA·장시간·전체 팔레트와 U017 수용은 미완료다. [작업 보드 대상·취소 회귀](../../tests/navigation-board-focus.test.ts)를 따른다.

## U017 보관 주의 사건 영역으로 초점 이동

도움의 명시 버튼으로 활성 표면의 현재 표시된 기존 주의 사건 section에 초점만 옮긴다. class=attention-panel·tabindex=-1인 native section의 표식이 정확히 하나여야 하며 기존 주의 사건 목록 aria-label과 공통 초점 표시를 유지한다. 사건이 없거나 내부 목록이 접혀 있어도 표시된 영역 자체에 접근할 수 있으며 목록·알림 설정을 자동으로 펼치지 않는다. 새 Tab 정지점 없이 이후 Tab은 기존 주의함 제어로 진행한다.

작업 보드와 같은 표시 영역 가드를 재사용해 요청 시점/최종 프레임 표시·유일성·동일 DOM 대상·활성 표면/문서 초점·차단/모달·사용자 입력/초점·IME·크기/창 변경을 재검사한다. 숨김/부재/교체/모호성은 취소하고 다른 영역을 대신 고르거나 나중에 자동 재개하지 않는다. 모바일 탭·필터 펼침 준비 함수를 호출하지 않는다. 기존 프로젝트/검색·작업 보드 이동은 유지한다.

보관 사건/확인 여부·필터·목록 펼침·설정·인계/작업 초안·세션/사건 선택·카메라·실행·브라우저 알림 권한·알림/소리를 변경하지 않는다. 보관 관측을 현재 활동·대기·실패/완료로 승격하지 않으며 새 조회/저장·API/DB/DTO·권한·전역 키/이벤트 종류·타이머는 없다. 실제 IME/NVDA·기기·장시간·전체 팔레트와 U016/U017 수용은 미완료다. [주의함 표시 영역 가드·SSR 회귀](../../tests/navigation-attention-focus.test.ts)를 따른다.

## U017 현재 보이는 과거 활동 조회·인계 영역으로 초점 이동

도움의 명시 버튼으로 활성 PC/모바일 표면에 현재 표시된 기존 과거 활동 조회·인계 section으로 초점만 옮긴다. data-navigation-target=history-region, class=history-handoff, tabindex=-1인 native section이 정확히 하나여야 하며 기존 aria-label과 공통 초점 표시를 사용한다. 새 Tab 정지점은 추가하지 않는다. section 내부 details가 접혀 있어도 영역은 표시돼 있으므로 초점을 옮길 수 있고 접힌 내용은 열지 않는다. 이후 Tab은 기존 summary부터 이어진다.

작업 보드·주의함과 같은 표시 영역 가드를 재사용한다. 요청 시점과 최종 프레임에 표시·유일성·동일 대상·native 타입·활성 표면/문서 초점·차단/모달·사용자 입력/초점·IME·크기/창 상태를 재검사하고 변경이면 취소한다. 숨겨진 모바일 기록 탭은 열지 않고 필터 준비 함수를 호출하지 않으며, 나중에 보여도 자동 재개하지 않는다. 기존 history-session 제어 이동의 명시 범위 설정·탭 표시 계약은 별도 유지한다.

조회 조건/적용 범위·읽기 대기·결과·선택·고정 검토·작업/인계 초안·세션 선택·보드·관측 상태를 변경하지 않는다. 새 조회/저장·API/DB/DTO·권한·전역 키/이벤트 종류·타이머·모델 호출은 없다. 실제 IME/NVDA·실기기·전체 팔레트와 U017 및 #167 수용은 미완료다. tests/navigation-history-focus.test.ts와 scripts/verify-history-region-focus.js는 합성 가드/SSR 및 격리 PC·모바일 브라우저 검증이며 실제 보조기술 수용과 구분한다.
## U017 탐색 동작 찾기

도움 안의 native search 입력은 기존 고정 초점 이동5개(프로젝트·세션 검색·작업 보드·주의함·과거 활동 영역)만 좁힌다. 명시 동작 ID/한국어 이름/고정 한국어·영어 별칭을 사용하며 NFC·대소문자 정규화 후 공백으로 나눈 모든 단어의 literal 포함을 검사한다. 최대80 UTF-16자이며 손상·초과·제어 문자 입력은 모든 동작/실행으로 fallback하지 않는다. 빈 검색은 기존 순서의5개, 무일치는0개와 안내를 표시한다. 외부 명령/프로젝트/세션/이력/파일/원문 검색이 아니다.

입력·Enter·일치 하나만으로 자동 이동하지 않는다. native Tab으로 버튼에 접근해 명시 활성화하면 기존 queueNavigationFocus와 원래 목표별 준비/표시/취소 검사를 그대로 거친다. 검색 변경은 진행 중 초점 요청을 취소하고 도움 안의 notice만 비운다. 새 전역 키/이벤트·타이머·모달·사용자 정의 combobox/menu/초점 가두기는 없다. 검색 필터는 각 표면 도움의 화면 메모리에만 있고 닫기/펼치기 동안 유지하며 저장/동기화하지 않는다. 사무실 필터·선택·이력 조건/결과·초안·DB·권한은 바꾸지 않는다.

현재 결과 수는 입력의 aria-describedby와 연결된 일반 텍스트이며 live/status 알림은 추가하지 않는다. 실제 IME/NVDA·실기기·전역 호출·프로젝트/세션 결과 팔레트·전체 U017 및 #167 수용은 미완료다. src/navigation-action-search.ts·tests/navigation-action-search.test.ts 및 scripts/verify-navigation-action-search.js의 고정 동작 판별·SSR·격리 PC/모바일 검증과 구분한다.
동작 검색 재현은 기존 scripts/tool-request-summary-probe.ts의 새 합성 DB·격리 빌드/증거 폴더·임의 loopback 서버를 사용하며 전용 Playwright CLI 세션에서 scripts/verify-navigation-action-search.js를 실행한다. TEMP/TMP와 프로필을 분리하고 browser-ready.json 소유 토큰의 POST /__stop으로 정상 종료해 합성 근거를 보존한다.

## U017 현재 목록 세션 빠른 찾기

고정 동작 검색과 별도인 native disclosure/검색은 현재 프로젝트·사무실 검색·목록 공급자 조건에 포함되어 이미 받은 세션만 찾는다. 모바일 카드의 첫8개 등 화면 렌더 분량 밖도 같은 받은 목록 조건 안이면 후보가 될 수 있다. source/listed 각5000개, 검색80 UTF-16자, 결과10개의 상한과 전체/확인 후보/미확인 제외/검색 일치/표시/생략 수를 구분한다. 이름 앞100자·명시 ID·공급자·프로젝트 ID에 NFC/대소문자와 literal AND를 적용하며 경로·요약·도구/이력 본문은 검색하거나 표시하지 않는다. 전체 세션/이력 검색이나 접근 범위 확대가 아니다.

전체 받은 source에서 ID가 유일하고 현재 listed와 공급자/프로젝트/표시 이름이 대응해야 한다. 중복 ID·현재 목록 밖·지원 공급자 미확인·손상 참조/이름은 선택 후보에서 제외한다. 현재 workspace/project/officeQuery/listProvider 범위를 target에 보관하고 클릭 때 최신 자료·범위·연결·IME·활성 표면을 검사한다. 같은 제목도 순번/공급자/프로젝트/ID와 펼칠 수 있는 전체 식별자로 확인한다. Work 선택은 목록 메타데이터 상세이며 실제 실행 상태 인증이 아니다.

입력·Enter·일치 하나로 선택하지 않는다. 명시 native 버튼은 유효한 해당 세션 선택·PC 상세 열기 또는 모바일 직원 탭 열기를 적용하고 기존 주의 사건의 로컬 초점 고정만 해제한다. 주의 사건 확인/보관·사무실 필터·작업/인계 초안·DB·관측 상태·실행/권한은 바꾸지 않는다. 그 뒤 최대2프레임 동안 같은 scope/ID/provider/project/name·선택·연결/활성 표면·가시 native 상세와 문서 초점을 재확인한다. 바뀐 자료·대상 교체/중복·사용자 입력/다른 초점·IME·resize/blur/visibility 변경은 이후 초점만 취소한다. 선택은 자동 복원하지 않고 다른 후보로 fallback하지 않는다. 새 전역 이벤트 종류·타이머·API/DB/DTO·조회/저장·외부 호출은 없다.

각 표면의 화면 메모리 검색이며 저장/동기화하지 않는다. 실제 IME/NVDA·실기기·전역 팔레트·전체 U017 및 #167 수용은 미완료다. src/session-quick-find.ts → SessionQuickFind.tsx·quick-session-focus.ts → tests/session-quick-find.test.ts·quick-session-focus.test.ts와 격리 브라우저 검증 순서로 확인한다.
빠른 찾기 재현은 scripts/session-quick-find-probe.ts의 새 증거 폴더·격리 빌드 폴더·새 합성 DB·임의 loopback 포트와 scripts/verify-session-quick-find.js의 전용 Playwright CLI 세션을 사용한다. TEMP/TMP·프로필을 분리하고 browser-ready.json 소유 토큰의 POST /__stop으로 정상 종료해 근거를 보존한다. 합성 composition/EventSource 오류는 실제 IME/통신망 장애 수용과 구분한다.

## U015 프로젝트 탐색 중 작업 초안 유지

TaskBoard의 새 작업/카드 편집 폼은 보기 projectId를 key로 사용하지 않는다. 새 작성 때 대상 프로젝트를 현재 보기(전체면 기존 선택/첫 프로젝트)로 고정하고, 편집은 열었던 카드의 projectId/revision을 유지한다. 보기만 바꾸면 같은 form DOM을 유지해 모든 입력과 creationRevisions의 최초 저장 시도 기준을 보존한다. 새 작업의 내부 프로젝트 select는 전체 보기에서의 명시 대상 변경이며 보기 이동과 구분한다.

현재 프로젝트/보기 ID가 registry에서 유일하고 작성 대상과 같거나 전체 보기일 때만 저장한다. 대상/보기 손상·중복·삭제 또는 다른 프로젝트 보기는 입력을 유지하고 저장 버튼/submit을 막는다. 원래 대상이나 전체 보기로 돌아오면 그대로 검토할 수 있다. 카드 편집의 최신 revision 충돌/삭제와 명시 최신 내용 열기, 취소/작성 닫기/다른 카드 열기의 입력 버림은 기존 계약을 유지한다. 취소나 새 폼을 열기 전에는 SSE로 더 최신 board.revision을 받아도 같은 새 폼의 재시도 기준을 자동 올리지 않는다.

PC/모바일 runtime은 기존 snapshot.workspaceRoot를 frontend workspaceScope prop으로 전달하고 초안을 열 때 문자열 범위를 묶는다. 변경/손상 범위는 보류하며 root/이름으로 다른 프로젝트나 머신을 추정하지 않는다. scope 미전달의 standalone legacy 소비자는 컴포넌트 수명 로컬 범위이고 runtime의 workspace 인증/호스트 식별을 뜻하지 않는다. 이전 범위의 저장 ACK가 도착해도 현재 범위가 달라졌으면 초안을 닫지 않고 원래 범위와 대조하도록 안내한다. 실제 취소 RPC/저장 장애/운영 네트워크 수용을 인증하지 않는다.

입력은 현재 컴포넌트 화면 메모리이며 새로고침/탭 닫기 내구 저장·다른 탭/장치 동기화·IndexedDB 캐시는 아니다. 새 API/DB/DTO·자동 저장/조회·실행/회의·권한 확대·모델 호출은 없다. 기존 명시 저장/서버 CAS와 수동 상태/관측 분리를 유지한다. src/task-draft-scope.ts·TaskBoard.tsx 및 tests/task-draft-scope.test.ts/격리 브라우저 검증을 따른다. 전체 U015/U023·실기기/IME/NVDA와 #167 gate는 미완료다.
초안 탐색 재현은 scripts/task-draft-navigation-probe.ts의 새 증거/격리 빌드 폴더·새 합성 DB·임의 loopback 서버와 scripts/verify-task-draft-navigation.js의 전용 Playwright CLI 세션을 사용한다. fixtureToken은 소유 browser-ready.json에서만 읽어 초기 URL로 전달한다. 관측 자료는 불변이며 격리 수동 보드에만 명시 저장/합성 ACK 유실·동시 편집을 시험한다. POST /__fixture/stop 소유 토큰으로 정상 종료하고 모든 case DB/근거를 보존한다. 실제 provider/통신망/저장장애 수용과 구분한다.


## U017 받은 프로젝트 빠른 찾기

현재 workspaceRoot의 받은 등록 프로젝트만 이름 앞100자·명시 ID로 NFC/대소문자/literal AND 검색한다. source1000개·검색80 UTF-16자·결과10개 상한, 받은/확인 후보/미확인 제외/일치/표시/생략 수를 구분한다. 경로·세션 본문·폴더/다른 머신 검색이나 API 조회는 없다. 전체 registry의 중복 ID, 예약 all ID, disabled·손상 이름/경로/범위는 제외하며 동일 이름은 전체 ID로 구분한다. exists=false의 과거 등록 프로젝트는 탐색할 수 있으나 경로 존재·실행을 인증하지 않는다.

입력·Enter·단일 일치로 전환하지 않는다. 명시 결과 버튼은 기존 프로젝트 전환처럼 세션 선택·사무실 검색어를 비우며 목록 공급자·작업/인계 초안·History 조건/결과를 유지한다. 클릭 시 workspace/원래 보기/정확 ID·전체 이름·root/연결/IME·활성 표면을 검증한다. 모바일은 기존 프로젝트 select가 든 필터를 열고, 최대2프레임 내 전환된 프로젝트의 유일한 기존 제어(PC 버튼/모바일 select)에 초점만 이동한다. 자료·범위·선택·표면 변경, 사용자 입력/다른 초점/IME·resize/blur/visibility는 이후 초점을 취소하며 프로젝트를 자동 복원하거나 다른 대상으로 대체하지 않는다. 이 frontend root 비교는 호스트 인증이 아니다.

src/project-quick-find.ts → ProjectQuickFind.tsx·quick-project-focus.ts → tests/project-quick-find.test.ts·quick-project-focus.test.ts 순서로 확인한다. scripts/project-quick-find-probe.ts의 새 증거/격리 build/SQLite·임의 loopback 서버에서 scripts/verify-project-quick-find.js를 전용 Playwright CLI로 실행하며 소유 browser-ready.json token의 POST /__stop으로 종료한다. 실제 IME/NVDA·물리 장치·전체 머신/이력 검색·전역 팔레트 및 전체 U017/#167 gate는 미완료다. 새 API/DB/DTO·저장/실행/승인·모델 호출은 없다.


## U015/U017 받은 작업 카드 빠른 찾기

TaskBoard 안에서 이미 받은 최대500개 수동 카드의 현재 프로젝트 보기만 찾는다. 제목(최대300자)·카드/프로젝트 명시 ID·기존 수동 상태/단계의 이름과 코드를 NFC/대소문자·공백 literal AND로 검색한다. 검색80 UTF-16자·결과10개 상한과 받은/현재 보기/확인 후보/미확인 제외/일치/표시/생략 수를 구분한다. 수동 완료 기록도 실제 업무 검증 완료가 아니다. 카드 본문/기준/메모·산출물·URL/경로·담당 세션·관측 활동은 검색하지 않고 추가 조회는 없다.

전체 받은 보드에서 카드 ID가 유일하고 manual source·유효 board/task revision·ID/제목/상태/단계가 확인되어야 한다. 중복 ID는 다른 프로젝트에 있어도 제외한다. 검색 결과는 workspace/view/idPrefix·보드/카드 버전·프로젝트/제목/수동 상태/단계를 묶으며 클릭 시 최신 frontend ref와 다시 비교한다. 현재 컴포넌트의 기존 DOM 카드가 유일하고 실제 ID/버전/board revision/보기와 대응할 때만 article로 동기 초점을 옮긴다. CSS에 ID를 보간하지 않고 자료를 비교한다. 문서/표면·trigger/카드 가시성·inert/대화상자·수정 키·공유 IME ref·저장 중 가드는 보류하며 다른 대상으로 fallback하지 않는다. native article에 초점 표시와80px scroll margin을 둔다.

입력·Enter·일치 하나만으로 이동하지 않는다. 결과 버튼은 기존 카드로 초점만 옮기며 편집 열기/작성 닫기·세션/프로젝트/탭 선택·카드 목록 필터·수동 상태/초안·History 조건/선택/인계/고정 검토 사본을 바꾸지 않는다. 지연 프레임/타이머/초점 복원·새 global listener·API/DTO/DB·저장/실행은 없다. 이미 받은 보드의 읽기 탐색이므로 연결 미확인에도 같은 마지막 받은 카드로 초점을 옮길 수 있지만 최신성/현재 상태/호스트 인증/권한을 뜻하지 않는다. 기존 standalone workspace 미전달은 컴포넌트 수명 legacy 로컬 범위이며 runtime은 workspaceScope와 기존 navigationComposition ref를 전달한다.

검색어와 notice는 화면 메모리이고 내구 캐시·장치 동기화·전역 명령 팔레트가 아니다. U015 통합 작업대·U017 전역 접근·U023 영구 캐시, 실제 IME/NVDA·기기·장기 성능 및 #167 U008/U009/U011 gate는 미완료다. src/task-quick-find.ts·quick-task-focus.ts·TaskQuickFind.tsx·TaskBoard.tsx → tests/task-quick-find.test.ts·quick-task-focus.test.ts → scripts/task-quick-find-probe.ts·verify-task-quick-find.js 순서로 확인한다. 새 SQLite/격리 build·임의 loopback 포트와 전용 Playwright CLI/TEMP/TMP/프로필을 사용하고 browser-ready.json 소유 token의 POST /__stop으로 정상 종료해 DB·원본·초기 실패 로그도 보존한다.


## U017 전역 명령 찾기

별도 명령 찾기 버튼과 Ctrl+K / Cmd+K는 활성 화면의 네이티브 dialog를 연다. 기존 비모달 도움은 그대로 유지한다. 등록 프로젝트·현재 목록 조건의 세션·고정 화면 이동5개를 한 검색 입력에서 찾는다. 프로젝트/세션은 각각 최대10개, 검색어80자이며 경로·본문·요약·도구 명령을 검색하지 않는다.

Tab/Shift+Tab과 결과 버튼 Enter/Space 또는 터치로 명시 선택한다. 검색 입력 Enter는 실행하지 않는다. 입력/편집·IME·다른 대화상자·비활성/연결 미확인 화면에서는 전역 키를 가로채지 않는다. Esc는 IME 중에는 닫지 않고, 일반 닫기는 이전 초점이 같은 활성 표면에서 안전하게 남아 있을 때만 복귀한다.

실행은 dialog를 닫고 활성 표면의 지속되는 실행 버튼에 초점을 둔 다음 기존 프로젝트/세션/화면 이동 가드를 사용한다. 성공한 이동 뒤 dialog 닫기 콜백이 목적지 초점을 되가져오지 않는다. 변경된 자료·범위 등으로 거절하면 이동하지 않았다는 안내를 표시한다. 프로젝트 선택의 기존 검색어/선택 초기화는 유지하며 세션 선택은 현재 조건을 넓히지 않는다. 보드·인계 초안을 제출하거나 새 조회를 실행하지 않는다.

구현: src/CommandPalette.tsx·command-palette.ts. 회귀: tests/command-palette.test.ts 및 기존 project/session-quick-find 테스트. 실제 브라우저 검사는 합성 자료의 desktop/mobile emulation이며 실제 IME·보조공학·물리 휴대폰·전체 U017 수용을 뜻하지 않는다.

## #384 한국어 IME·NVDA 수용 감사 (2026-12-21)

[U017 원문](https://github.com/Polalise/YBH_Company/blob/6606108e36fba2fa8702e2d83b0a12d46558cdae/docs/IMPROVEMENT_BACKLOG.json#L604-L621)의 완료 기준은 “주요 관제 동작을 키보드/터치로 수행하고 장면만 보지 않아도 상태 확인”이다. [체크리스트 U017](../IMPROVEMENT_CHECKLIST.md)의 기능 완료 판정은 유지한다. [#384](https://github.com/Polalise/YBH_Company/issues/384)는 설치·도구를 확인하고 합성 시험과 실제 입력·낭독을 구분하는 별도 감사다. **실제 한국어 조합과 NVDA 낭독은 모두 미검증이다.**

| 대조 항목 | 확인한 근거 | 실측 판정 |
| --- | --- | --- |
| 프로젝트·세션 검색, 단축키와 조합 중 초점 보호 | [팔레트 단위 시험](https://github.com/Polalise/YBH_Company/blob/6606108e36fba2fa8702e2d83b0a12d46558cdae/tests/command-palette.test.ts)은 `isComposing`·229·조합 플래그로 Ctrl/Cmd+K와 Escape를 검사한다. 아래 #417·#452·#461 검색 검사는 `CompositionEvent`를 주입한다. | 합성 시험만 통과. 실제 한글 확정·취소와 키 전달 순서는 미검증 |
| 키보드·터치, 도움·초점·움직임 줄이기 | [#357](https://github.com/Polalise/YBH_Company/pull/357)의 PC·390px 터치 모사에서 Ctrl+K, 검색어 채우기, Enter 보류, Escape 복귀, 움직임 줄이기 체크 상태를 확인했다. [도움 시험](../../tests/navigation-help.test.ts)은 서버 렌더링으로 버튼 5개와 안내를 확인한다. | 브라우저 동작과 마크업 근거만 있음. 사람의 IME 입력·보조기술 사용은 미검증 |
| 레이블과 장면 밖 상태 접근 | [팔레트](../../src/CommandPalette.tsx)의 대화상자 이름·설명과 검색 레이블, [#364](https://github.com/Polalise/YBH_Company/pull/364)의 작업대 5영역 초점·관계·카드 왕복은 DOM에서 확인할 수 있다. [#390](https://github.com/Polalise/YBH_Company/pull/390)도 NVDA 수용을 유보했다. | ARIA·DOM 근거만 있음. 실제 발화 내용·순서·누락은 미검증 |

[#383](https://github.com/Polalise/YBH_Company/pull/383)의 고정 head `6606108`(머지 `5c9fd09`)은 원본 검사·진단 변경이다. [해당 CI 로그](https://github.com/Polalise/YBH_Company/actions/runs/44952393292/job/136992963876)에서 팔레트 조합·서버 렌더링을 포함한 단위 1,755건과 원격 게이트웨이 17건이 통과했다. 조회된 첨부 결과물은 0개다. [#384 시도 기록](https://github.com/Polalise/YBH_Company/issues/384#issuecomment-7069769201)의 소스는 별도 main `d2dc7c2`다. 두 커밋의 팔레트 구현·단위 시험은 같지만 App·MobileOffice는 다르다. 전용 Edge 전경 창의 소유 확인에 실패해 키 입력·IME 조합·NVDA 실행 및 출력 측정은 각 0회였다. 당시 portable NVDA 2026.3.1과 NoSpeech 준비로는 낭독을 판정할 수 없다.

이번 PC의 읽기 전용 조회에서 한국어 Microsoft IME(0412) 사용자 등록·활성화와 `imkrtip.dll` 10.0.26100.9871, Edge 160.0.4443.27, Windows UI Automation 구성 요소를 확인했다. NVDA는 설치 등록·표준 경로·PATH에서 확인되지 않았다. 휴대용 사본의 현재 가용성과 실제 입력·음성 동작은 확인하지 않았다.

### 별도 승인 뒤 필요한 실측

1. 총괄 담당자(root)의 격리·복구 계획 검토와 별도 입력·음성·초점 사용 승인 뒤에만 진행한다. 합성 프로젝트·세션, 운영 포트와 분리한 루프백 서버와 임시 DB, 새 브라우저 프로필과 독립 NVDA 설정을 사용한다. 소스 SHA·OS·IME·브라우저·NVDA 버전과 시험 전 상태를 기록한다. 입력 직전마다 전경 창이 시험용 프로세스 소유인지 확인하고 불명확하면 강제 전환이나 재실행 없이 중단한다.
2. 사람이 팔레트와 프로젝트·세션 찾기에 한글을 직접 조합한다. 편집·조합 중 Ctrl+K 가로채기, Enter 확정 시 오선택, Escape 취소 시 조기 닫힘, 글자 유실·중복 여부를 확인한다. 조합 후에는 명시한 결과만 Enter/Space로 선택되고 일반 Escape가 유효한 이전 초점으로 돌아가는지 기록한다.
3. 사람이 NVDA 음성을 들으며 Tab/Shift+Tab으로 대화상자·검색 입력·도움·결과를 순회한다. 이름·역할·검색 범위와 선택 후 초점, 캔버스 없이 읽은 세션 상태·사건 근거를 합성 정답과 대조하고 누락·중복·오독을 기록한다. 자동 발화와 사용자가 직접 탐색해 들은 내용을 구분한다.
4. 성공·중단 모두 시험용 브라우저·NVDA·서버만 종료하고 해당 포트의 리스너가 사라졌는지 확인한다. 사용자 설정은 바꾸지 않고 입력·음성·초점의 원상 복귀를 확인한다. 다른 창 조작·개인 자료·운영 서버/DB·모델 호출은 제외한다. 기존 증거를 보존하고 새 기록에는 시험 환경과 합성 사례별 기대값·관측값·중단 사유·복구 결과를 남긴다.

## #417 프로젝트 빠른 찾기 캡처 staging

`node scripts/run-project-quick-find-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로>`는 현재 프로젝트 빠른 찾기 검사를 전용 합성 fixture·고유 CLI 세션으로 실행하고 새 UUID staging에만 기록한다. 이전 `verify-project-quick-find.js` 직접 run-code는 명시 adapter 없이 브라우저/파일을 건드리기 전에 이 대체 명령을 안내하고 거절한다. 제품 탐색 기능·TSX·기존 UI assertion을 바꾸는 작업이 아니다. 기존 PNG/과거 run/docs/public은 덮어쓰지 않는다.

기존 probe의15프로젝트·31세션·80사건과 실제 임시 SQLite/HTTP/History, 동일 이름/명시 ID·표시10개/생략5개·초안/History 유지·Enter/포커스/합성IME/연결 보류 검사를 재사용한다. `createProjectQuickFindFixture` import는 DB/listen/write/환경 변경을 하지 않고 호출마다 새 state/DB/port0/token을 소유한다. identity/proof는 소유 token을 요구하며4310/4311·외부 주소·실제 snapshot을 받지 않는다. 기존 fixture CLI의 명시 output/build 진입은 유지하되 이 수동 fixture만으로 staging 수용을 뜻하지 않는다. ready 파일의 wx 충돌도 이미 연 서버/Store를 닫고 원 ready/부분 state를 보존하며 cleanup 결과를 남긴다.

성공 이미지3개는 `images/project-find-desktop.png`1360×950, `project-find-mobile.png`390×844, `project-find-mobile-landscape.png`740×390이다. 실패 진단2개는 desktop-failure/mobile-failure의 별도 이름이며 성공 필수3개와 합산하지 않는다. 모바일 실패는 당시390×844 또는740×390만 허용한다. 각 PNG는8MiB·총40MiB 상한, 이름/폭/높이·전체 decode·중복/경로·token을 확인한다. 성공은 기존 PC/모바일 결과 전체와 필수3PNG·오류 없음·선택 입력 전후 SHA·fixture/writer listener 및 고유 CLI 종료가 모두 확인돼야 sidecar를 쓴다. 실패 시 부분 이미지·정제 보고서를 남기고 원문 예외/HTML/token/실제 경로를 보고서에 복사하지 않는다.

code/build 선택은 커밋한 현재 clean source와 `visual-build.json`의 source/inputDigest·배포 JS/CSS SHA를 대조하며64개/합계64MiB·개당16MiB 안에서 원본을 복사한다. 선택 source·JS/CSS 범위의 추적이며 전체 의존성·원본 에셋 보관을 뜻하지 않는다. 각 run의 요청에는 명령·Node/platform/arch·선택 입력 SHA가 있고 source/config trace는 CLI0.1.25 및 driver1.66.0-alpha-2026-11-18의 지원 metadata/source SHA와 명시 설정을 연결한다. 다른 버전/driver shadow는 추정 지원하지 않고 거절한다.

공통 CLI와 #414의 환경/명시 config pure wrapper만 읽기 재사용한다. 전용 빈 global config·session registry와 child allowlist를 open/close/소유 cleanup probe 모두에 적용하고 부모/사용자 설정은 바꾸지 않는다. 명시 browserName chromium/channel chrome/headless/isolated·serviceWorkers block과 자기 loopback만 허용하는 새 context를 사용한다. 실행 파일은 선택하지 않았으므로 processImage/binaryBinding unknown, declared-channel-only이며 CDP/설치/다운로드/모델 호출을 하지 않는다. 과거5개 고정 PNG가 이WT에 없다는 관찰을 과거 수용 부재나 부모 SHA 인증으로 해석하지 않고 parent unknown을 유지한다.

fixture의 정상 IPC 종료도 기존 token stop처럼 before/after proof와 cleanup 파일을 보존한다. 공개 staging에는 원 proof 본문 대신 전후 digest·동일 여부만 기록하고 nonce 소유 채널의 종료 응답 및 listener 종료와 연결한다. 회귀의 명시 synthetic unit build/fake browser는 이 host 경로·유효 sidecar·부분 실패 보존만 검증하며 실제 빌드 UI/브라우저 수용으로 세지 않는다. 실제 runner는 외부 build 옵션 없이 현재 clean source의 프로젝트 dist를 사용한다.

clean source `d42109983670e1f8efeb5b6fcbec0ebb5e9ada52`와 같은 sourceCommit/inputDigest의 실제 dist에서 캡처1회를 실행했다. run `215f037a-6479-4204-b6f0-b6860d034763`, 실제 시각 `2026-11-22T02:26:23.386Z`~`2026-11-22T02:26:38.379Z`, 보고 browser version `157.0.8103.80`이다. 기존34개 UI assertion의 AST가 원 main098e254와 같고 실제 PC·touch 모바일 결과가 전부 통과했다. 성공 PNG3개(1360×950/390×844/740×390)의 전체 decode/원 SHA와 sidecar70개 file integrity가 유효했으며 실패 PNG는0개였다. 실패2개는 별도의 허용 진단 이름/단위회귀 범위이고 실제 성공3개에 합산하지 않는다.

선택 입력60개는 원본 SHA와 다시 일치했고 fixture 전후 proof digest·code/config support 전후 대조·고유 CLI(named registry/socket)/writer TCP/fixture TCP/Store 종료가 모두 확인됐다. 정제 JSON에 원문 예외/실제 경로/token이 없음을 대조했고 실제 이미지3개도 직접 확인했다. 로컬 근거는 `output/capture-staging/run-215f037a-6479-4204-b6f0-b6860d034763` 및 `output/mobile-runtime-capture/project-find-{actual-result,actual-audit,assertions-audit}.json`이다. 선언 channel만 선택했으므로 binaryBinding/processImage/과거 parent·권리는 unknown이며 실제IME/기기/네트워크 장애/보조기술 수용으로 확대하지 않는다. 추가 browser 실행은 하지 않았다.

이후 코드 불변의 회귀·문서 갱신 head와 위 d421 실제 source를 구분한다. GitHub CI는 별도 계정 결제/지출 한도 annotation으로 시작 불가가 관측돼 새 PR/CI 시도와 merge를 보류한다. 로컬 검사와 검토용 branch/본문·compare URL은 준비하되 CI 성공이나 전체 U008 완료로 표현하지 않는다. 재개 조건은 계정의 CI 시작 가용 상태 변화이며 결제·증액·계정 전환·[skip ci]·workflow/base 우회는 하지 않는다.

후속 독립 검토 보완은 PNG/UI 재실행과 구분한다. 명시 launch config는 open 전·실제 open 명령 직전·삭제 전에 bounded/noalias로 재읽고 선언 SHA와 비교하며, 전용 global config의 빈 값과 UUID 디렉터리 정체성도 확인한다. 변경/별칭이면 실행·matched 판정을 거절하고 다른 target을 unlink하지 않는다. trace의 선언 SHA·open 전 실파일 SHA·삭제 전 SHA와 configFileComparison을 분리하며, 이 대조는 각 검사 시점의 무결성이지 원자적 실행 인증이 아니다.

또한 factory await 전에 sticky stop/disconnect를 등록하고 생성 후 소유 연결을 다시 검사한다. startup 중 소유권 상실 또는 ready 전송 callback 오류는 생성된 listener/Store를 닫으며 ready 성공으로 노출하지 않는다. 회귀는 소유 child의 실제 listen callback에서 stop/IPC 손실과 ready callback 오류를 재현해 cleanup/Store 해제/TCP 종료를 확인한다. 확인되지 않은 startup 정리는 true로 대체하지 않는다. 수정 전 동결9a의 local 전체1899/remote18 통과는 그 이전 source 범위로만 보존하고, 수정 뒤 별도 foreground 전체 검사는 반복하지 않는다. 최종 통합 local 전체 수용과 필수 GitHub CI도 서로 다른 근거다.


## #452 명시 실행별 캡처 경계

현재 탐색 동작 검색 검증은 `node scripts/run-nav-summary-capture.mjs --case action-search --root <현재 linked worktree> --cli <명시 기존 playwright-cli.js>`를 사용한다. runner는 먼저 tsx loader를 등록하므로 bare Node와 `node --import tsx` 진입을 지원한다. 인자 없는 legacy run-code는 브라우저·네트워크·고정 PNG 쓰기 전에 거절한다. 제품 동작과 원 assertions는 유지하며 이 절은 새로운 UI 기능이나 실제 IME·보조기술·기기 수용을 추가하지 않는다.

두 case는 기존 `project-quick-find-probe.ts --capture-owned`를 수정 없이 재사용한다. 실제 식별은 `ybh-project-find-fixture/v1`/SQLite 합성/15프로젝트·31세션·80이벤트이며 새 캡처 family(`action-search`/`tool-summary`)와 구분한다. 이전 tool-request-summary-probe의 top-level 서버를 import하거나 운영4310/4311·DB·provider·모델에 접속하지 않는다. 격리 child는 token/nonce·ready IPC·소유 stop·proof 전후 digest·listener 종료를 확인한다. CLI는 기존 projectFindCliSession의 child allowlist·빈 global·고유 session·명시 headless/isolated Chrome channel·SW block 및 실제 config 파일 전후 SHA 검사를 그대로 사용한다. 이 설정은 실행 binary 귀속 인증이 아니며 processImage/binaryBinding·권리는 unknown이다.

각 실행은 고유 UUID의 inputs/staging에 선택28 source와 project4파일, build metadata/index 및 최대30 JS/CSS/worker를 보존한다(전체64파일, 파일16MiB·총64MiB 읽기 전 예산). source clean/commit/digest와 선택 파일 SHA를 종료 시 다시 대조한다. 전체 의존성·원본 자산 archive라고 주장하지 않는다. typed report·fixture identity/proof·source/config trace·실제 소유 close flags와 PNG 전체 decode를 같은 sidecar로 확인하며 실패 실행은 성공 sidecar 없이 보존한다. 기존 문서 이미지와 이전 run은 덮어쓰지 않는다. strict reader는 `readNavSummaryResult`다.

원 PC→mobile 순서와 성공3 PNG(desktop1360×950, mobile390×844, landscape740×390)를 유지한다. 실패 이름은 desktop/mobile 두 종류이며 실패한 실제 viewport로 PNG를 검증한다. 실패 PNG2장을 강제로 만들지 않는다. viewport마다 명시 history 조회1회·application write0·source/manual proof 동일 및 작업/인계 초안·선택 근거 보존을 원 assertions로 확인한다. 원 촬영 시점은 합성 composition guard 뒤이며 실제 IME 검증으로 표현하지 않는다.

이 절 작성 시 실제 capture는 아직 실행하지 않았다. 실제 source/run 수용은 추후 고정 source별로 별도 기록한다.

#452 실제 수용: source `9e4b0ad37149c0bbc16f7d4f6b9e213774d5564d` / case `action-search` / run `681d4df6-5382-4f83-a2e5-85b4e82f83a8`에서 소유 CLI 실제1회가 성공했다. strict reader가 동일Buffer의62입력·72sidecar파일·성공3PNG 전체 decode를 수용했고 start/end clean·commit/digest·선택SHA와 config전후 일치, fixture/proof·writer/TCP·named CLI 종료를 확인했다. 보고된 browser.version은157.0.8103.80이며 processImage/binaryBinding/권리는 unknown이다. 두 case 전체 실제2회 외 추가 capture는 없다. 이 source는 최신main c628aba 통합본이고, 이후 이 수용 문장 추가는 doc-only로 구분한다. 앞선 7b/36bd fake reader 실패와 e958 정제 교정·ac127 source-join/일관해시변조8종 거절, 최종union의 진입점/원assert AST·타입/build 수용을 실제 OS 실행과 합산하지 않는다.


## #461 현재 목록 세션 빠른 찾기 명시 캡처

세션 빠른 찾기의 현재 격리 실행은 `node scripts/run-nav-summary-capture.mjs --case session-quick-find --root <현재 linked worktree> --cli <명시 기존 playwright-cli.js>`다. 기존 action-search/tool-summary 두 case의 상수·이미지·선택28 source 계약은 유지하고, session case만 별도 정적28 source/report/이미지·reader 분기를 사용한다. bare Node의 tsx bootstrap과 고유 child/global/session·명시 headless/isolated Chrome channel·SW block·실제 config 파일 전후 SHA는 기존 runner/CLI 규격을 재사용한다. 직접 legacy verifier는 명시 adapter/identity 검증 전 브라우저·네트워크·고정 경로 쓰기를 거절한다.

이번 재사용 fixture는 기존 `createProjectQuickFindFixture`/소유 IPC entry 그대로이며 실제 identity는 project-find/15프로젝트·31세션·80이벤트·SQLite·빈 수동 보드 revision7이다. 옛 session-quick-find-probe의3프로젝트를 그대로 실행했다고 주장하지 않는다. 특히 실제 p1/p2 이름은 모두 `동일 프로젝트`다. 따라서 옛 PC breadcrumb의 `합성 프로젝트 1` 기대1개를 실제 p1명과의 비교로 적응하고, 선택된 기존 프로젝트 제어의 `data-project-id`가 정확히 p1인지 추가 확인한다. 이름만 치환해 p2 오선택을 통과시키지 않는다. 나머지 원 assert 표현과 순서는 유지하며 이 한 기대 적응/ID 추가는 AST 회귀에서 분리한다. old top-level probe를 import/시작하거나 factory/HTTP/API/제품 동작을 수정하지 않는다.

원 PC→mobile 흐름의 결과10·미확인 제외1·표시 밖20·모바일 첫8카드 밖 선택·동일제목codex5/6 정확ID·office/provider/project 필터·Work 목록 의미·native Tab/Enter/포인터·입력Enter 비선택·late input의 초점만 취소·합성IME/수정키 보류·합성SSE 오류 뒤 선택 보류를 유지한다. 작업/인계 초안·근거 선택·이력 조건·서버 관측/수동 proof는 전후 동일하며 viewport당 명시 History1회/application write0를 확인한다. snapshot/SSE 횟수처럼 원 verifier에 없는 새 count AC는 만들지 않는다. source/listed 중복ID 제외는 기존 순수/SSR 회귀의 별도 범위이며 이 browser가 중복 source를 주입했다고 주장하지 않는다.

`quick-find-desktop.png`1360×950 → `quick-find-mobile.png`390×844 → `quick-find-mobile-landscape.png`740×390의 원 성공3장과 촬영 시점(잘못된 검색어 확인 뒤 비움, 합성SSE 오류 전)을 유지한다. desktop/mobile failure 두 이름은 실패한 실제 viewport로 전체 decode하고 필요한 실패 그림만 보존한다. 실행별 UUID inputs/staging·선택source28/총64파일·파일16MiB/총64MiB 읽기 전 예산·clean source/end commit/digest·선택 SHA·typed/idempotent report·원본/request/capture/sidecar 연결과 각 소유 fixture/Store/listener·writer·named CLI 종료는 기존 경계를 그대로 적용한다. processImage/binaryBinding/권리·실제IME/보조기술/기기/망 수용은 unknown 또는 미수용이다.

작업 카드 빠른 찾기의 별도24카드·보드/카드 revision·실제 카드 초점/초안 DOM·연결 미확인 시 마지막 보드 탐색 조건은 이번 session case로 수용하지 않는다. 이 절 작성 시 session 실제 capture는 아직0회이며 고정 source별 수용은 별도 기록한다.


#461 실제 수용: clean source `a40bdede20b9483dabfda6526855e1aff5ffb3bf` / run `46d31c5e-77c4-4938-9c9d-1793322e71c3`에서 session case의 소유 CLI 실제1회가 성공했다. 같은 strict reader가62입력·72sidecar파일·원 성공3PNG 전체 decode, 실제 project-find15/31/80 identity·p1 실제명/정확ID·viewport당history1/application write0·source/end clean/commit/digest/선택SHA·config전후·proof불변과 fixture/Store/listener·writer·named CLI 종료를 재확인했다. PNG3은 합성SSEerror 전 원시점이고 최종 선택 보류/초안 보존 검사 결과와 구분한다. 보고 browser.version157.0.8103.80은 binary/process 귀속이나 권리 승인 근거가 아니다. 옛3프로젝트 fixture·작업24카드·중복 source 주입·실제 IME/기기/망 수용으로 확대하지 않는다.

실제 source는00f033d 구현에 root51e0c5a의 중앙3문서/self-eol1행만 의존 통합한 a40이다. 기존14 small/3 sourceClean 입구 거절과 LF 정상화 뒤3 fake pipeline 통과·pure/focus13·remote18, unionbootstrap/기존2상수/원AST/session적응AST4·타입/freshbuild32.96초·clean final-files62입력 검증은 실제1회와 합산하지 않는다. 초기 sourceCleanfalse 빌드는 실제 수용 근거에서 제외하고 보존했다. 이후 이 문장 추가는 doc-only이며 추가 capture는0이다.


## #466 받은 작업 카드 빠른 찾기 명시 캡처

현재 task 검증은 `node scripts/run-nav-summary-capture.mjs --case task-quick-find --root <현재 linked worktree> --cli <명시 기존 playwright-cli.js>`를 사용한다. 기존 NAV 두 case와 session case의 상수·선택source·이미지·report/reader/factory는 유지하고 task 전용 helper/identity/typed reader로 분기한다. 직접 legacy verifier는 명시 adapter/identity 검증 전 브라우저·네트워크·고정 PNG 쓰기를 거절한다.

기존 task-quick-find-probe의 원 seed를 import 비활성 `createTaskQuickFindFixture` 안으로 옮겼다. 실제 데이터는3프로젝트(p0/p1/p2)·31세션·80이벤트·24manual카드, board7/taskrevision1·동명task5/6·task9 owner·완료기록6개 그대로다. 다른 factory에 카드를 주입하거나 project-find15프로젝트를 이 데이터라고 표시하지 않는다. 원 project/session/task seed 및 verifier assert 표현·순서는 AST로 비교한다. 제품 API·DTO·HTTP handler·제품 TSX·기존 factory는 수정하지 않는다.

factory import는 argv 검사·DB/파일·listen·환경 변경을 일으키지 않는다. 새 capture-owned 모드는 자기 부모의 nonce IPC/새 UUID·Bearer·정확 loopback host/origin/identity에 묶고 외부 backend를 선택하지 않는다. 기존2위치인자 legacy-ready 진입의 ready 필드·UUID token·proof/replay/token POST stop은 보존하되 새 캡처와 구분한다. capture-owned는 proof와 API에도 Bearer를 요구한다. ready 실패/ownerloss를 시작 전부터 기록하고 ready callback 오류·종료 proof 오류에도 SSE client/server/listener/Store를 독립 정리한다. proof 전후 digest·실 TCP·닫힘 flags와 실패 근거는 보존하며 닫힘 미확인을 성공으로 표시하지 않는다.

원 결과10/표시 밖14·실 카드24·task23·동명5/6 정확ID·수동 상태6·native Tab/Enter/포인터/mobile tap·입력Enter 비이동, stale card/board revision·duplicate DOM·hidden/inert/modal·modifier/합성IME 보류를 유지한다. 새/편집 form DOM과 입력·p1 보기 밖 기존 draft 저장 보류/돌아오면 해제·기존 session/project/tab/filter·인계/이력 scope/고정 검토 사본·서버 proof는 그대로 보존한다. 합성SSEerror 뒤에도 마지막 받은 보드의 원 카드로 초점을 옮길 수 있다는 원 조건을 유지한다. viewport당 명시 history GET1/application write0이며 편집 열기는 저장이 아니다. capture writer POST와 nonce stop은 제품 API 쓰기와 구분하고 원래 없던 snapshot/SSE 횟수 AC를 만들지 않는다. source 중복ID 제외의 순수/SSR 근거와 browser DOM clone 검사도 구분한다.

성공3PNG는 task-find-desktop1360×950 → mobile390×844 → landscape740×390이며 동명 검색 화면·합성SSEerror 전 원 촬영 시점을 유지한다. 모바일은 촬영 뒤390×844로 돌아와 offline-focus 조건을 확인한다. 실패는 desktop/mobile 두 이름 중 해당 실제 viewport의 PNG만 전체 decode하며 raw 오류·본문 대신 고정 실패코드를 기록한다. 기존 문서 이미지·이전 run은 덮어쓰지 않는다.

선택source28/project4/build metadata·index2/최대30chunks로 전체64파일, 파일16MiB·합계64MiB를 읽기 전 잔여 예산으로 제한한다. 선택 원본 SHA·UUID archive·request.original/inputs/reported·capture.request/inputs/outputs·report/sidecar 및 종료 source clean/commit/digest를 연결하고 typed/idempotent reader가 동일Buffer/PNG 전체 decode와 소유 CLI/config/fixture·writer 종료를 확인한다. 전체dependency/original-asset archive·binary/process 귀속·권리 승인·실제 IME/기기/망 수용이 아니며 U008 전체 완료로 표시하지 않는다. 이 절 작성 시 task actual은0회이고 고정 source별 수용은 별도로 기록한다.


#466 실제 수용: clean source `eb857667c6613fe2aa54888197bb653d59932946` / run `4e535b41-5a26-479f-bb75-194139378637`의 task-quick-find 소유 CLI 실제1회가 성공했다. 같은 `readTaskFindResult`/`TASK_FIND_CASE`가62입력(1,587,114B)·72sidecar파일·8출력(성공3PNG+5JSON), PNG113,256B(desktop52,392/mobile37,609/landscape23,255)의 전체 decode를 재수용했다. 원3/31/80/24/board7 identity·revision/초안DOM/필터/최종offline-focus·고정 검토/서버proof·viewport당history1/application write0가 확인됐다. source/end clean·commit/digest·선택SHA·config전후가 일치하고 fixture/writer/namedCLI 종료와 Store/client/server/listener/proof/record flags 모두 true였다. PNG3은 합성SSEerror 전 원시점으로 최종 오류 뒤 초점 검사와 구분한다. 보고 browser157.0.8103.80은 binary/process/권리·실제 IME/기기/망 수용이 아니며 U008 전체 완료로 표시하지 않는다.

5ddd723의관련9(실SSE close·ready/ownerloss/proof fault·원seed/모든assert/기존factory불변·실VM·typedreport·fakepipeline/일관SHA변조4종)와 main31efc 문서3개만 통합한 eb857667의 pure task/focus9·기존3case/bootstrap/AST4·remote18·문서898/2378·타입/freshbuild35.62초는 실제1회와 별도 근거다. 선택28 source/최대64파일은 전체 fixture-state·dependency/original-asset archive가 아니다. 이후 이 문장 추가는 doc-only이며 추가 capture는0이다.


## #472 작업 초안 탐색 캡처 경계

현재 명시 실행은 `node scripts/run-task-draft-capture.mjs --root <현재 linked worktree> --cli <명시 기존 playwright-cli.js>`다. 별도 import-inactive factory/helper/runner/typed reader를 사용하며 기존 NAV/session/task-find/cancel/loaded/shared core·제품 HTTP/API/TSX를 수정하지 않는다. 직접 legacy verifier는 adapter/ownidentity 검증 전 브라우저·네트워크·고정 PNG 쓰기를 거절하고, 원2인자 probe ready/stats/control/archive wire는 legacy-ready로 보존한다. 새 capture-owned만 UUID/Bearer·정확 loopback Host/Origin·nonce IPC ready/stop/ownerloss와 닫힘 관측을 더한다.

원 seed는2프로젝트·2세션·2이벤트, 새 SQLite마다 board7/seed-p0·seed-p1이다. bootstrap DB1+PC2+mobile3의 실제 case3개를 구분한다. snapshot은 원래처럼 historyVersion을 생략하므로 `snapshot-version-omitted; compatibility-scope-only`로만 기록하고 #471의 현재 real-version 수용과 섞지 않는다. 이 경로의 source proof는 sessions/events/seq/directory를 비교하며 의도된 수동 board 변경·합성 workspace/registry 변경을 source불변에 넣지 않는다.

각 화면에서 실제 UI boardPOST5를 원순서대로 검증한다: 요청 revision[7,7,8,10,10]/응답[200,409,200,200,409]·최종11. 첫 실제200 commit의 응답만 route mock으로 유실시키고 같은 form DOM/모든 값/대상p0·다른 보기 submit0·원revision 재시도를 보존한다. 명시 새 p1 작성·seed-p0 편집/동시 편집 뒤 입력 유지·명시 최신 교체·scope-change/empty/restore·registry remove/restore·실제 commit 뒤 late ACK가 다른 범위의 폼을 닫지 못함·복귀409를 그대로 확인한다. controlled concurrent-edit의9→10은 별도 실제관측 trace이며 UI API5와 합산하지 않는다. fixture control/stats·writer POST/IPC도 제품 boardPOST5와 구분한다. 모든 원 assert 표현/순서 및 originalCLI120초 제한을 유지한다.

성공3PNG는 editValues를 가진 다른 프로젝트 보기 PC1360×950/mobile390×844(동시 편집 전), 마지막 late-ACK/retry 상태의 mobilelandscape740×390이다. 실패2개 이름은 해당 실제 viewport만 전체 decode하며 raw 오류/본문 대신 고정 실패코드를 쓴다. ACK gate는 정상 시 원시점에 해제하고 실패 finally에서도 남은 gate를 해제한 뒤 context를 닫는다. ready/startup ownerloss/ACK callback/archive 실패에도 Store·SSE·서버·TCP·writer·고유 CLI를 독립 정리하며 원실패 자료를 보존한다. 원 before/after archive는 합성 case 전용 상태 폴더에 남기고 공개 typed report의 DB 표시는 owned-case-2/3으로 정제한다.

선택source28/project4/build metadata·index2/최대30chunks를 UUID별로 보존한다. 입력64개·개별16MiB·합계64MiB는 읽기 전 잔여 예산으로 제한하고 관측 실제 bytes를 기록하여 종료 재읽기의 상한으로 쓴다. reported inputs/request.original/archive index/category/logical/bytes/SHA·capture.request/inputs/outputs·report/sidecar와 종료 source clean/commit/digest를 완전 연결한다. case별 source 전후 hash와 실제 API revision/status·concurrent edit·최종 board를 각각 연결한다. 전체 dependency/fixture-state/original-asset archive·권리·실행 image 귀속·실제 IME/기기/망 수용 또는 U008 전체 완료를 뜻하지 않는다. 이 절 작성 시 draft actual은0회이며 고정source별 실제수용은 별도 기록한다.


#472 실제 수용: clean source `fe566631579d1c1618b36cecf6b865b11ee9d948` / run `762aa9e4-7d01-422a-90c2-e75cf36c2b2e`에서 원CLI120초 제한의 소유 실제1run이 성공했다. 동일 strict reader가62입력(1,567,408B)·72sidecar파일·8출력(성공3PNG+5JSON), PNG133,276B(PC77,878/mobile29,975/landscape25,423)를 전체 decode하고 archived build metadata/roster/SHA/bytes와 실제 입력 집합을 정확히 대조했다. bootstrap case1은board7/API0, PC2/mobile3은 각각 실제API5·status[200,409,200,200,409]/basis[7,7,8,10,10]·별도 concurrent9→10·최종11이며 각 case source 전후 hash는 같다. source/end clean·commit/digest·선택actualbytes/SHA·config가 일치하고 3Store/client/server/TCP/archive/record·writer·namedCLI 종료가 확인됐다. 원3PNG의 편집/late-ACK 시점은 유지한다.

이 수용은 `snapshot-version-omitted; compatibility-scope-only`이며 #471 현재real-version 수용·실제 망/IME/기기·실행 image/권리 승인 또는 U008 전체 완료가 아니다. 보고 browser.version은157.0.8103.80이다. 원 작은7건+manual-header harness 교정1건, 오류 family label 교정과 fake roundtrip, 마지막 metadata1MiB·roster·count·SHA/bytes·실제size endbound와 일관해시변조9종 거절/원복수용은 source별로 보존한다. 마지막fe566 타입/freshbuild32.22초, 기존scope/board recovery/revisions14·remote18·문서898/2378은 실제1run과 별도 근거다. 이후 EOF 또는 최신main 통합은 후속범위이며 추가 capture는0이다.


#472 후속 통합 범위: 원 실제fe566 이후 수용문장54585c6과 mainad174c1(중앙3docs·474/475 고유script/EOF)만 통합한 ac24e9d는 제품/ownruntime 변경0이다. 최종 union build 전 원source28/project4/buildmetadata·index·28chunks의62관측 bytes/SHA를 직접 모두 대조해 일치했다. union 타입/build30.95초·문서898/2384를 통과했고 새 metadata는ac24 clean/final-files를 가리키며 index+28chunks29개·source/project32개의 bytes/SHA는 원실행과 같다. 이 metadata header 차이는 실제source fe566과 구분하고 현재 문장만의 후속head에 추가capture를 귀속하지 않는다. 원run과 실패·교정 근거를 모두 보존하며 재촬영은0이다.


#472 보완 전 실패 로그 분류: 최초 작은 검사7pass/1fail은 Node 가짜 API 요청에 브라우저의 Origin/manual-intent 헤더가 빠져403을 받은 harness 원인이며 해당1건을 교정 후 재수용했다. 505 fake1fail은 bytes 변조를 올바르게 거절한 뒤 복제원 Task-find 오류명과 Task-draft 기대가 달랐던 label 원인이며6eda에서 교정했다. 별도로 root 읽기에서 발견한 build roster 연결 누락은 fe566의 정확집합/SHA/bytes·metadata 타입/1MiB bound와 정상 재수용·일관해시9반례로 보완했다. 이 로그들은 원래대로 보존하고 fe566 실제1run 성공과 구분한다.

#472의 보고 명령 후속 정정 (#477): `run-task-draft-capture.mjs`의 실제 entry는 `--root <현재 워크트리> --cli <기존 CLI>` 네 인자만 받는다. 새 producer 기록에서 지원하지 않는 `--case task-draft-navigation`을 제거하고 case는 기존 fixture/report 필드에 유지한다. 경로를 가린 지원 옵션 기록이며 실제 OS argv의 독립 인증은 아니다.

기존 source `fe566631`/run `762aa9e4-7d01-422a-90c2-e75cf36c2b2e`의 보관 manifest에는 논리 case를 argv처럼 확장한 `--case`가 남아 있다. 실행자는 당시 네 인자 entry를 사용했다고 확인했으며, 보관 stdout 자체에는 outer argv가 없다. 원 manifest/로그/PNG는 수정하지 않고 원 UI·소유 종료 수용과 보고 명령의 이 한계를 구분한다. 새 회귀는 실제 producer의 fake staging 기록을 실제 entry의 인자 처리 코드에 통과시켜 지원 옵션을 확인하고, 이전 논리 case 옵션은 진입 전에 거절됨을 확인한다. 새 브라우저 실행으로 과거 기록을 대체하지 않는다.
