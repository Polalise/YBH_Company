# 선택 세션의 수동 지정 카드 (U015 첫 단위)

## U015/U048 통합 작업대와 근거 분리 · #358

`ProjectWorkbench`는 현재 프로젝트·검색·공급자 목록의 세션 참조에서 선택 상세로 연결한다. 명시 수동/명령 단계의 검사·실험/통합·빌드/제작/결과·인계, 마지막 실패 기록, Work 목록별로 좁힐 수 있다. 제목·요약으로 단계·장소·실제 장애/가용성을 추정하지 않는다. 중앙 선택은 기존 quick-session 검증/초점 취소를 재사용하며 현재 목록 밖으로 범위를 넓히지 않는다.

PC와 모바일의 `SessionWorkbench`는 같은 선택 ID·공급자·프로젝트를 기준으로 문맥/업무 상태, 부모/자식/클러스터, 도구/공개 진행, 수동 작업/결과/인계, 파일/관측/이력의5영역을 조합한다. 기존 모델/브랜치·시각·부분 자료·도구 표식·사용량·공개 진행·관계·파일 한계·관찰 출처를 재사용한다. native 버튼은 해당 영역에만 초점 이동하며 관측/수동 상태를 바꾸지 않는다. 기존 수동 담당/완료 카드 이동은 PC의 같은 화이트보드 카드와 모바일 작업 탭의 같은 카드/버전으로 연결한다. 이력 버튼은 조건 준비이며 자동 조회하지 않는다. Work는 목록 범위와 미지원/미관측 항목을 유지한다.

`SessionSpatialEvidence`는 활동, 수동/명령 업무 단계, 턴 상태, 공간 표현, 가용성/자식 수명을 분리한다. 가용성과 자식 수명의 실제 신호가 없어 미확인으로 표시한다. 받은 세션 종료 Hook이 있어도 마지막 신호만 표시하며 현재 수명/완료로 승격하지 않는다. 사람 수는 미확인, 선택 세션 참조는1개이며 수동 담당 작업 카드 수·수동 완료 기록 수·받은 도구 요청 표식 수를 별도로 표시한다. 숫자 합계를 사람/동시 실행/성공률로 사용하지 않는다.

수동 검토/미팅 명단은 정확한 카드/연결 ID·프로젝트·참가자 참조·산출물 버전 문자열을 대조한다. 현재 카드 버전과 다른 연결은 다름으로 남기고 팀/실시간 참석/메시지 전송으로 추정하지 않는다. 업무 공간은 기존12방 의미와 동일한 명시 단계/활동 표현이며 시각 이동은 실제 업무 단계 전환이 아니다. Work 제목으로 자리를 추정하지 않으며 PC/mobile 장면의 전역 중복 ID는 어느 사본도 캐릭터로 배치하지 않는다.

`tests/session-spatial-evidence.test.ts`는 수동 완료 비승격·명단/버전 모호성·Work 제목 무시·작업/도구/사람 분리·중복 ID 배치 거부를 검사한다. `scripts/mobile-runtime-probe.ts`의 workbench-seed와 `scripts/verify-relation-workbench.js`는 실제 빌드/HTTP/SSE의 PC/390px touch에서5영역·깊은 관계·진행/완료 카드 왕복·이력 준비만 수행·Work 미관측을 검증하며 상태 변경 HTTP를 보내지 않는다. 실기기/실제 IME/NVDA·운영 provider 실행·전체 이력·파일 동일성 인증·장시간 수용은 이 검증과 구분한다. 아래 첫 단위의 전체 작업대 미완료 표시는 당시 이력이다.

선택 세션에서 받은 보드 버전의 명시적 담당 카드를 조회한다. 유일한 session ID·같은 프로젝트·ownerSessionId·유효한 보드/카드 revision을 확인하며 active/blocked 카드가 하나이면 기존 단일 제목·수동 상태·revision과 이동 버튼을 표시한다. 여러 개이면 받은 보드 순서대로 최대10개의 명시적 담당 카드를 대안 목록으로 표시하고 전체·표시·미표시 수를 구분한다. 각 카드의 이름이 붙은 버튼으로 사용자가 직접 이동하며 하나를 자동 선택하거나 실제 진행 작업으로 승격하지 않는다. stage.taskId·이름·관측 요약은 연결 근거가 아니다.

해당 카드가 없으면 이 보드 버전의 진행/차단 지정 없음으로만 표현한다. 유휴·완료나 실제 작업 상태를 뜻하지 않는다. 중복 ID·다른 프로젝트 담당·손상된 revision/제목은 연결 미확인이다. 여러 지정은 실제 작업의 모호성을 유지하며, 화면 밖 카드에도 같은 입력 검사를 적용한다. 표시하지 않은 카드는 상세에서 자동 이동하지 않고 기존 작업 보드에서 확인한다. pending/completed는 현재 지정 카드로 표시하지 않으며 관측 phase나 수동 상태를 바꾸지 않는다. 다른 프로젝트 제목은 이 패널에 출력하지 않는다.

클릭 때와 지연 초점 이동 직전에 선택 세션·프로젝트 필터·명시적 담당·보드/카드 revision을 다시 확인한다. 바뀌면 이동을 취소하며 다른 카드를 대신 열지 않는다. PC는 기존 카드로, 모바일은 기존 작업 탭의 카드로 명시적으로 이동한다. 최대 두 렌더 프레임만 기다리고 새 키/포인터/다른 초점 이동·뷰포트 변경·문서 초점 상실은 취소한다. 편집기와 작성 초안은 초기화하지 않는다.

[판별](../../src/session-task-links.ts)·[공통 표시](../../src/SessionTaskLinks.tsx)·[초점 이동](../../src/task-card-navigation.ts)은 기존 snapshot만 이용한다. 새 API/DB·파일 접근·GitHub 자동 조회·회의/실행·알림·상태 변경은 없다. 최신 서버 상태나 실제 완료·권한을 인증하지 않는다.

[판별/SSR 회귀](../../tests/session-task-links.test.ts)와 [초점 회귀](../../tests/task-card-navigation.test.ts)는 모호성·버전 교체·프로젝트 경계·지연 취소·상태 불변을 합성 자료로 검증한다. 실제 기기·NVDA·장시간·전체 U015 작업대/자동화 수용은 미완료다.


복수 지정 재현은 scripts/session-card-choices-probe.ts의 합성 서버(새 증거 폴더·격리 빌드 폴더 인자)와 scripts/verify-session-card-choices.js의 Playwright CLI 시나리오를 사용한다. TEMP/TMP와 브라우저 프로필은 전용 시험 경로를 사용하며 임의 loopback 포트에만 바인딩한다. browser-ready.json의 소유 토큰을 사용한 POST /__stop으로 정상 종료하고 합성 DB·전후 근거를 보존한다. 실제 공급자·기기·IME/NVDA·장시간·전체 U015 수용은 별도다.

같은 제목의 카드도 받은 목록의 순번과 버튼의 접근성 이름으로 구분한다. 이 순번은 표시 위치이며 우선순위·실행 순서가 아니다. 명시적으로 고른 카드 ID와 버전만 이동에 사용한다.

관측 단계 불변의 tests/manual-stage-identity.test.ts는 실제 합성 collector→JSON/SSE→공통 SSR에서 복수 수동 대안을 표시해도 관측 testing 단계·방·phase·도구·원본 세션/사건/보드/seq가 바뀌지 않는지 확인한다. 명시적인 수동 제목은 대안 영역에 표시하지만 비공개 명령 출력 canary는 계속 제외한다. 이전 단일 지정 UI의 제목/버튼 숨김 기대와 새 명시적 대안 표시를 구분한다.


## U008 관계 작업대의 명시 staging 경로 (#475)

현재 재현은 `node --import tsx scripts/run-relation-workbench-capture.mjs --root <전용 워크트리> --cli <명시 선택한 기존 CLI>`를 사용한다. 원 `verify-relation-workbench.js`의 고정4391/직접 PNG쓰기를 고유 adapter로 바꾸며, 기존 exported memory fixture와 capture identity/workbench-seed를 재사용한다. factory/API/기존 모바일 profile·executionRoot·합성 Git은 바꾸지 않는다. 위의 첫 단위/과거 output/playwright 검증 기록은 해당 당시 이력으로 보존한다.

원 PC1360×950와390×844 touch 두 단계, 50→65 관계·wb63 깊은 선택·5영역 native 초점·수동 active/completed 카드 왕복·이력 준비만(조회0)·Work 위치 미관측/이력 미지원/단계필터 제외·Claude 문맥·sessions/board 불변·화면 nonGET0을 유지한다. 각 단계의 마지막 provider all→wb0 복귀 뒤 fullPage PNG를 한 장씩 기록한다. 실제 DOM 전체 치수를 먼저 검사하고 기존 page PNG 한도(높이16000, PC16M/mobile8M pixels, 개별16MiB)와 decode 치수가 맞아야 한다. 크기 초과 시 잘라내거나 timeout을 늘리지 않고 실패를 보존한다.

합성 reset/workbench-seed GET2는 화면 변경 요청과 별도의 소유 setup이다. 받은 전체68세션(Codex65/Claude2/Work1)과 탐색65를 구분하며 실제 event count/seq와 수동 board revision4/card2/명단1은 정제한 전후 지문으로 기록한다. snapshot/SSE 요청 수는 브라우저 발행 진단이며 서버 처리·패킷 수·새 성공 AC로 사용하지 않는다. 원래 sessions/board 불변 단언을 보존하고 이벤트 수/seq를 사람/동시 작업이나 성공률로 바꾸지 않는다.

선택 source44개는 기존 source 역할의 고정 pack, 빌드/entry/프로젝트 설정은 직접 입력으로 묶는다. 최대64개/개별16MiB/합64MiB를 읽기 전에 제한하며 end 재확인은 기록한 actual size를 상한으로 한다. reader는 pack·직접 입력의 정확한 순서/원 logical/category→reported.inputs→request original/path/index/SHA→sidecar→capture.inputs와 검증한 동일 JSON/PNG Buffer를 연결한다. context2/CLI/writer/fixture·SSE/server/Store와 TCP 종료가 확인돼야 성공을 수용한다. 단일 CLI120초, 자동 재시도/자동 분할은 없다. 전체 의존성 archive·실제 팀/수명·실기기/IME/NVDA·권리·운영 provider·장시간 수용은 아니다. 실제 촬영 결과는 고정 source/run별로 후속 기록하며 구현만으로 현재 성공이나 U008 전체 완료를 선언하지 않는다.


#475 실제 source `fc4fa997d6bc0c4f0934cdf30bd1462a916b6355` / run `e57f3fa3-3053-45db-bb55-a183c1c25775`는19.616초 한 번의PC/mobile 실행에서 원래 카드 왕복·5영역/관계·Work/Claude·이력조회0·UI nonGET0와sessions/board동일을 통과했다. 입력36/출력10/sidecar48와 원시점fullPage PNG2를 같은reader로 수용했다. 상세 치수·바이트·전체68/탐색65·events67/화면별seq88·169·setup/UI요청 구분과 한계는 SESSION_RELATIONS.md #475 실제 수용 절을 따른다. 새 실행의 소유 종료·출처 기록이며 실제 작업 성공·팀/참석·provider·실기기·원본 권리나 전체 U008 완료 인증은 아니다.
## 복수 수동 담당 카드의 격리 캡처 (#474)

현재 캡처 명령은 `node --import tsx scripts/run-session-card-choices-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js>`다. 원 probe는 import 때 서버·DB를 만들지 않는 공유 factory로 추출했다. 직접 legacy argv/output의 browser-ready·proof/replay/stop과 버전 미제공 snapshot은 호환 분기에 유지하며, 실제 캡처는 별도 소유 IPC·보호 identity/proof와 그 Store의 실제 stable `historyVersion`을 사용한다. 버전 전환 자체의 별도 수용은 #465이며 이 단위에서 추정 토큰이나 두 DB 동일 버전을 만들지 않는다.

원 seed는 프로젝트3/세션31/사건80·보드 revision7/카드13이다. codex-0/p0에 active/blocked 대안12개를 부여하고10개만 표시·2개 생략하며, 동명 카드2/3은 ID/revision과 순번 접근성 이름으로 구분한다. 타깃2/3/10의 명시 키보드/터치 이동 뒤 정확한 카드 초점, 작업/인계 초안·조회 조건·선택1 보존을 유지한다. History는 화면별 명시1조회이며 앱 POST0이다. 캡처 전용 clock 조건은 minute 정밀도의 조회 종료를 now+60초로 채워 최근 seed80사건을 조회 범위에 넣는 것이며 검사·시간 상한 완화가 아니다. 입력한 종료 값도 이동 뒤 보존 검사에 포함한다.

성공 PNG4개는 PC1360×950 상세(초안 생성 후 첫 이동 전)/타깃(10번 이동 후), 모바일390×844 상세/740×390 마지막 타깃이다. 가로 회전 뒤 작성 초안과 overflow를 확인한다. PNG가 모든12개 대안·수동 메모·선택을 한 프레임에서 동시에 보여 준다는 뜻은 아니며 각각의 DOM 단언/근거와 구분한다. 원 실패 화면은 부분실패 staging에만 보존한다. 원 관측/수동 상태의 전후 digest, 실제 stable version과 소유 child/SSE/listener/Store·writer/CLI 정리를 확인하며 공개 고정 이미지에 쓰지 않는다. 실제 공급자/모델·시스템 clipboard·장치·IME/NVDA·실제 작업 상태/권한·권리/바이너리 귀속 인증은 범위 밖이다.

#474 실제 수용은 source `ae0cd911ffbc1129884fa1e9bb31d1ef0e772550` / run `b80d998e-ec88-4622-8f18-e3bee29c4a88`, 2026-11-22T07:59:13.078Z~07:59:29.640Z의 원 CLI120초 안 한 번이다. 명시12/10/2·동명2/3·타깃2/3/10의 정확한 초점/초안·선택 보존, 화면별 History1(합2)과 별도 handler수신2·앱 쓰기0, 실 stable Store 버전과 전후 digest·소유 정리를 확인하고 같은 strict reader/독립 관제 reader가 수용했다. 원4PNG는 PCdetail95378B/PCtarget44638B/mobileDetail28399B/mobileTarget20749B다. PC target은10번 카드 초점을 보여 주며 detail은 대안목록 일부를 보여 준다. 원 순서대로 회전한 mobile target에는 reflow 뒤 foreign-card가 보이고10번 카드는 프레임 밖이다. 정확한 타깃 초점은 회전 전 DOM, 회전 후는 초안·overflow 검사이며 이 PNG를 모든 타깃의 동시 시각 수용으로 해석하지 않는다. 다른 프로젝트 제목 제외는 선택 세션의 대안 영역에 한정하며 전체 보드 DOM에서 제목을 제거했다는 뜻이 아니다. 원 run/PNG는 보존했고 추가 framing 교정·촬영은 하지 않았다. 이후 수용/중앙 문서만의 변경은 실제 source와 구분한다.
