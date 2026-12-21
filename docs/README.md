# DevSpace Office 문서 안내: 기준·검증 이력·연구·설계 제안

기존 관제 기능 개발을 우선한다. U009 장시간 지속시험·시험 장치 안전 종료는 [#332 후속](https://github.com/Polalise/YBH_Company/issues/332)으로 분리해 기존 기능 목표 달성 뒤 진행하며, 모든 기능 개발의 선행 조건으로 삼지 않는다.

U009의 후속 동결 native/Node 배선과 읽기 전용 진입 검사는 [통합 검증 #503](design/PRIORITY_RELEASE.md#u009-503-native-배선과-진입-검사)을 따른다. 구현·컴파일/모델·OS admission·실제 Job 집행·8–24시간은 별도 판정이며 원 보호 수치를 유지한다.

runtime-v1 원본 7파일의 제한적 legacy 반입과 unknown 항목은 [출처 기록](ARTIFACT_PROVENANCE.md)의 runtime-v1 절을 참고한다.

U008 모바일 아이콘 내보내기는 [출처·staging 절차](ARTIFACT_PROVENANCE.md)의 명시적 격리 명령만 사용한다. 고정 공개 경로 쓰기는 차단됐다.

U047 명시 설치 도구의 버전·파일/라이선스·native/CLI 분리와 미확인 실행 귀속은 [도구 증빙 receipt](provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md)를 따른다. 현재 설치 읽기와 실제 실행/권리 승인은 별개다.

U008 기계적 변환의 현재 등록31개 recipe와 `design:assets:prepare/pack/verify`는 [공통 출처 기록](ARTIFACT_PROVENANCE.md)의 기계적 변환 절을 따른다. 새 UUID의 입력/출력 snapshot·도구 버전을 남기며 공개 자동 채택·전체 이관/권리 완료와 구분한다.

별도4명 모바일 조합 시안은 [MOBILE_ASSETS #408](design/MOBILE_ASSETS.md)의 명시 `run-mobile-proof-capture.mjs`를 사용한다. 현재 App의 snapshot/SSE를 사용하는 [모바일 검증](design/mobile-runtime/README.md)과 별도 표면이다. 고정 docs PNG를 쓰던 직접 legacy verifier 호출은 거부하며 기존 산출물은 과거 기록으로 유지한다.

현재 Chrome의 명시 파일 선택/소유 smoke는 [설치 도구 증빙 #412](provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md)의 `run-browser-pin.mjs`를 따른다. 기본은 읽기 전용이고 실제 실행은 expected pin·등록 worktree가 필요하다. 실제1회 보고 버전과 파일/설정 SHA는 과거 캡처·전체 browser/DLL·권리 인증을 뜻하지 않는다.

후속 진입점은 [사무실 시안 #413](design/office-proposal/README.md), [에셋 실험실 #415](design/ASSET_LAB.md), [프로젝트 탐색 #417](design/NAVIGATION_HELP.md)의 명시 runner다. 각 문서는 실제 캡처 source와 후속 경계 수정의 검증 범위를 분리한다. `design:lab:verify`는 기존 CLI의 `--root`/`--cli`를 요구하며 설치를 실행하지 않는다. GitHub CI 상태·실제 머지와 항목 완료 판정은 [체크리스트](IMPROVEMENT_CHECKLIST.md)를 따른다.

U011 합성 12방의 자동 검사·직접 이미지 검토와 미완료 범위는 [시각 검토 기록](U011_VISUAL_REVIEW_2026-11-01.md)을 참고한다.

U008 실행별 캡처 staging·Office 합성 fixture/CLI 연결과 시각 미검증 한계는 [공통 검증 자료 기록](ARTIFACT_PROVENANCE.md)의 staging 절을 따른다.

이력 취소는 [이력 계약 #454](design/HISTORY_HANDOFF.md)의 `run-history-search-capture.mjs --case cancel`을 사용한다. 논리 조회·브라우저 전달·handler 수신을 구분하며 source80사건과 취소 뒤 보이는50건을 혼동하지 않는다.

세션 빠른 찾기는 [탐색 도움 #461](design/NAVIGATION_HELP.md)의 `run-nav-summary-capture.mjs --case session-quick-find`를 사용한다. 기존15프로젝트 fixture의 표시명과 정확한 프로젝트ID를 함께 대조하며 task24카드 검증은 별도다.

작업 카드 빠른 찾기는 같은 [탐색 도움 #466](design/NAVIGATION_HELP.md)의 `run-nav-summary-capture.mjs --case task-quick-find`다. 원3프로젝트/31세션/80사건/24카드·board7 전용 fixture이며 기존 세션 찾기와 identity를 혼합하지 않는다.

선택 세션의 연결 카드 대안은 [세션·작업 연결 #474](design/SESSION_TASK_LINKS.md)의 `node --import tsx scripts/run-session-card-choices-capture.mjs`로 검증한다. 총13카드 중 해당 세션의 대안12/표시10/생략2와 명시2/3/10 이동을 검사하며, 모바일 회전 전 DOM 초점과 회전 뒤 PNG의 보이는 범위를 구분한다.

관계 작업대는 [세션 관계 #475](design/SESSION_RELATIONS.md)의 `node --import tsx scripts/run-relation-workbench-capture.mjs`로 검증한다. 원65관계·5영역과 마지막 전체 페이지 PNG2를 유지하며 전체68세션/67사건·단계별 seq·소유 reset/seed GET과 화면 요청을 구분한다.

탐색 중 작업 초안은 [탐색 도움 #472](design/NAVIGATION_HELP.md)의 `node scripts/run-task-draft-capture.mjs`로 검증한다. 원2프로젝트/2세션/2사건·화면별 저장 요청5회와 늦은 응답·범위 보류를 유지하며 버전 미제공 scope-only 호환임을 밝힌다. 현재 실제 버전 전환 수용은 #465와 별개다.

이력의 범위·버전 전환은 [이력 계약 #465](design/HISTORY_HANDOFF.md)의 `run-history-search-capture.mjs --case workspace-scope`를 사용한다. 버전 미제공 legacy 호환과 실제 서로 다른 두 DB 버전의 무효화를 별도 단계로 검증하며 수동 메모 보존과 이전 결과·선택 초기화를 구분한다.

배치 편집기 검증은 [개발 도구 계약 #467](design/LAYOUT_EDITOR.md)의 `node --import tsx scripts/run-layout-editor-capture.mjs`다. UI export4개·원본 복원 뒤 PNG2장을 고유 run에 묶고 실제 Web Locks의 두 탭 경합을 검사한다. 운영 JSON/apply·DB는 변경하지 않는다.

GitHub 화면의 합성 검증은 [GitHub 계약 #460](design/GITHUB_STATUS.md)의 `run-mobile-runtime-capture.mjs --case github`다. fixture에 repository/read/clock을 주입하며 실제 gh/origin/API·계정을 조회하지 않는다.

`yarn design:check`는 무인자/`--plan`일 때 실행 없는 계획만 출력한다. Windows x64에서 `--execute full --tools <절대경로> --output <절대경로>`로 전체 11건을, `full` 대신 `sxs`를 지정하면 Blender·Playwright Firefox 3건을 검사한다. [실행 방법과 #28 수용 결과](design/TOOLCHAIN.md)를 참고한다.

탐색 동작 검색·도구 요청 요약은 [탐색 도움 #452](design/NAVIGATION_HELP.md)과 [도구 요청 구성 #452](design/TOOL_REQUEST_SUMMARY.md)의 `run-nav-summary-capture.mjs`의 `--case action-search` 또는 `--case tool-summary`를 사용한다. 재사용 project-find fixture의 실제15프로젝트/31세션/80이벤트와 새 검증 family를 구분한다.

소유 실행 예산의 합성 검증은 [소유 실행 #449](design/OWNED_EXECUTION.md)의 명시 `run-mobile-runtime-capture --case owned-budget`를 사용한다. 이 case만 별도 합성 저장소/실등록 linked checkout을 쓰며 실제 모델·계정 금액 강제를 검증하지 않는다.

새13개 Canvas 동작 영상 생산은 [모바일 동작 #443](design/mobile-room-interactions/README.md)의 명시 `run-mobile-cycle-capture.mjs`를 사용한다. 기존 보관영상 디코딩 #437과 별개이며 고정 출력 legacy cycles 직접 쓰기는 거절한다.

모바일 복귀 회귀의 메타데이터 기록은 [모바일 실행 #447](design/mobile-runtime/README.md)의 `run-light-lifecycle-capture --case resume`을 사용한다. 기본 캐시 case는 유지하며 복귀 성공은 이미지 없이 JSON으로 기록한다.

U039 Android 준비·CDP/PWA 연결은 같은 [모바일 실행 #503](design/mobile-runtime/README.md)의 `android-owned-probe.mjs`·`android-cdp.mjs`·`android-pwa-runtime.mjs --plan`을 따른다. F 전용 SDK/AVD·private ADB의 OS probe는 소유 런처 준비를 확인한다. Chrome 전경 관측, 합성 protocol 검사, 실제 PWA 추가 검증과 원 실기 수용은 각각 판정한다. 새 SDK 약관 수락은 사용자 결정 뒤 진행한다.

기억 검색·제안의 격리 캡처는 [기억 계약 #446](design/MEMORY_RETRIEVAL.md)의 명시 `--case memory`를 사용한다. 두 reset/seed 단계와 수동 저장·클립보드 stub 검증을 구분한다.

U008 직원 프로필·수동 노트/링크는 [직원 계약 #433/#442](design/STAFF_PROFILES.md)의 employee-profile/staff case를 사용한다. 보관13영상의 현재 디코딩·합성은 [모바일 동작 #437](design/mobile-room-interactions/README.md), PWA 캐시의 소유 브라우저 검증은 [모바일 실행 #436](design/mobile-runtime/README.md)의 명시 runner를 따른다. 실제 source별 실행·사후 처리·후속 코드 검증을 구분하며 실기기·원 생성/권리 완료로 세지 않는다.

U003의 명시적 권한 요청 Hook·기본 꺼짐 알림·재생/중복/정보 최소화 계약은 [주의 사건·선택 알림](design/ATTENTION.md)을 따른다.

U001 관찰 메타데이터와 U004 건강도의 공개 허용 필드·로컬/원격 표면은 [관찰 데이터 경계](design/OBSERVATION_DATA_BOUNDARY.md)를 따른다.

Orca Bot 대화와 디스패치 작업자의 로컬 목록은 [사용 안내](../README.md#이-pc의-orca-bot작업자-세션)와 [현재 제품 계약](CURRENT_CONTRACT.md#프로젝트와-관찰)을 참고한다.

U004의 건강도 상태·시도/완료/성공 시각과 명시적 snapshot doctor는 [관찰 건강도](design/OBSERVER_HEALTH.md)를 따른다.
명시 제공자/최대3파일의 제한 버전 관측은 같은 문서의 #377 절을 따른다. 자동 home 탐색·설치/실행 귀속 인증은 하지 않는다. U023의 native JSONL 정제 변환·여러 읽기 전용 사본은 [이력 계약](design/HISTORY_HANDOFF.md)의 #375 절을 따르며 원문 보관·서버 이력 주입·전체 캐시 수용과 구분한다.
비복원 수신 시각의 고정 판단 코드와 미확인 사유도 같은 계약의 보관 범위 절을 따른다. 원문 오류·시계차 측정·실제 활동 판정과 구분한다.

U008 자료 기록 형식·해시 검사·기존 자료 반입의 한계는 [공통 검증 자료 기록](ARTIFACT_PROVENANCE.md)을 따른다.

[P0 회귀 범위](P0_REGRESSION_SCOPE.md)는 순차 검사·실행 증빙과 두 Hook 역순 수신·삭제 오류 복구 시험을 설명한다. 기준 검사 통과만으로 #166을 완료 처리하지 않는다.

현재 지원·접근·12방/40 작업점·모바일은 [현재 제품 계약](CURRENT_CONTRACT.md), 연구·검증·인계의 시점 구분은 [읽기 경계](READING_CURRENT_AND_HISTORY.md)를 먼저 확인한다.

[U027 단계 합격표](U027_STAGE_ACCEPTANCE.md)는 원문 4단계·최초 POC 3개·지표 15개별 근거와 미측정 범위를 정리한다. 허가·구현·배포·성능, 합격표 작성과 실제 단계 수용을 구분한다. `node scripts/docs-register.mjs --check`로 원문 대응과 판정·링크를 검사한다.

[전체 개선 적용 체크리스트](IMPROVEMENT_CHECKLIST.md): P0~P4의 88개 항목을 관리한다. 2026-11-23 사용자 생성 확인·PR #499 현재 참조 매핑 및 기존 main 9cf0956 대조와 PR #346/#350/#351/#357/#360/#361/#364/#366/#370/#372/#373/#367/#378/#376/#382/#390/#392/#389 및 원본 AC 재대조 및 PR #405 보완을 반영해 완료35개(U001/U002/U003/U004/U005/U006/U007/U008/U010/U011/U012/U013/U014/U015/U016/U017/U018/U019/U020/U021/U022/U023/U024/U025/U026/U029/U030/U031/U032/U033/U041/U042/U047/U048/U050)·부분2개·미착수4개·조건부47개로 구분했다. 최초 부분33개 완료 관제는 #344에서 진행한다. 각 항목의 날짜별 판정·구현 근거·잔여 작업을 최신 상태로 읽으며, 통합 대장의 작성 당시 범위·이유·선행·완료 기준·원문 출처는 보존한다. `node scripts/improvement-backlog.mjs --check`로 기준 데이터와 ID·내용·순서 일치를 검사한다. 현재 원래 부분33개는31완료/2부분(U009/U039)이며 #497 후속 판정을 따른다.

**개선 적용 순서의 현재 진입점:** [통합 개선 대장](IMPROVEMENT_BACKLOG.md). 문서 감사·18개 기능 후보·73개 URL의 활용점·통합 연구·기존 로드맵을 88개 적용 항목으로 통합하고 P0~P4·현행 범위·선행 조건·완료 기준을 정리했다. [JSON](IMPROVEMENT_BACKLOG.json)이 기준 데이터이며 `node scripts/improvement-backlog.mjs --check`로 출처/대응/생성 문서를 검사한다. 신규 기능 수나 구현 승인으로 사용하지 않는다.

통합에 사용한 원문은 [문서 감사](DOCS_AUDIT_PLAN.md), [기능 후보 18개](FEATURE_ADOPTION_RESEARCH.md), [참고자료 73개](AI_OFFICE_REFERENCE_CENSUS.md), [통합 연구 138개 정리 단위](INTEGRATED_IMPLEMENTATION_REGISTER.md)다. 각 조사 당시 범위·검증 이력은 보존하며 최신 적용 판단은 통합 대장을 우선한다.

문서 안내 구조 확인일: 2026-10-29. **[docs 전체 파일 관리 대장](DOCUMENT_REGISTER.md)**에서 모든 본문·프롬프트·데이터·이미지·영상의 개별 경로, 역할, 자료 구분과 적용 한계를 확인한다. 이 안내는 주요 주제별 진입점이며 전체 목록은 대장에 유지한다. 기존 연구·검증의 날짜와 사실을 이번 안내 점검만으로 갱신하지 않는다.

[본문·코드 대조 조사와 정리 계획](DOCS_AUDIT_PLAN.md): 기준852개 자료의 오래된 상태 설명·모순 후보·중복 조사, Markdown83개별 현행 갱신/연구·이력 보존 계획. [조사 스냅샷](DOCS_AUDIT_EVIDENCE.json)은 파일별 해시·범위와 Hooks 과거 조회의 합성 재현 결과를 고정한다. 이 계획을 기존 원문 정리 완료나 전체 문장·외부 출처 재검증으로 해석하지 않는다.

자료는 **현재 기준 / 검증 이력 / 연구 / 제안 / 관리 안내**로 구분하고 복합 문서는 함께 표시한다. 현재 기준은 해당 범위의 계약, 검증 이력은 당시 근거, 연구는 조사 당시 자료, 제안은 후속 설계·시안·가상 예시다. 본문의 범위와 최신 코드·루트 README를 함께 확인한다. 기능 도입 이후에도 원래 연구·제안 전체를 구현 완료로 해석하지 않는다.

[2~10순위 통합 기준과 검증](design/PRIORITY_RELEASE.md): 원본 PR head 보존, 서버/화면 조합, 전체 검증, 운영 갱신·개별 opt-in·후속 범위 구분.

[사용량·한도 근거 표시](design/USAGE_EVIDENCE.md): 7순위의 지원 가능한 rollout 수치·출처·시각 표시, 오류 연결과 미확인 범위, 충전실 판정 보류·검증 경계.

[Codex 디스크 설정 비교](design/USAGE_EVIDENCE.md#u046-codex-디스크-설정-비교)는 Windows 로컬 App Server와 등록 프로젝트에서 두 시점을 조회하는 CLI의 사용법과 검증 범위를 설명한다.

[두 역할 자동 검토 회의](design/REVIEW_MEETINGS.md): 10순위 첫 실험. 한 파일 버전·두 순차 발언·명시적 종료·미합의/부분 실패·수동 결론, 8순위 실행 슬롯 재사용. 전면 3D는 보류.

주의·회의의 현재 합성 캡처는 [주의 #483](design/ATTENTION.md)·[회의 #483](design/REVIEW_MEETINGS.md)의 `run-attention-meetings-capture.mjs`를 따른다. 각 고정 case는 별도 run이며 원 PNG 시점·실패 기록·현재/과거 사건 구분과 소유 종료를 보존한다.

[사용자 시작형 Codex 단일 실행](design/OWNED_EXECUTION.md): 8순위의 Windows 읽기 전용 소유 실행·실행 전 확인·중복/동시 1개·취소/복구·결과 연결과 검증 범위.

[프로젝트 기억 검색과 확인 제안](design/MEMORY_RETRIEVAL.md): 9순위 첫 범위. 프로젝트별 수동 노트·출처 검색, 버전 확인·수정/삭제 반영, 규칙 기반 검토 제안과 기준선 평가.

[에이전트 세션 가상 사무실 웹 조사와 통합 로드맵](에이전트세션_가상사무실_웹조사_통합로드맵.md): 2026-10-28 외부 원문 조사. 공개 저장소 28개, Codex·Claude·ChatGPT Work의 공식 관측 경로와 한계, 수집·복구·디자인·라이선스 및 현재 코드에 맞춘 단계별 도입 조건을 정리한다. 핵심 6개 소스의 커밋을 고정했으며 외부 실행 검증이나 기능 구현 완료 문서가 아니다.

[참조 저장소·자료 출처 목록](참조저장소_자료_출처목록.md): 프로젝트 제작 중 검토한 외부 저장소·Threads·공식 문서·시각 자료·직원 연구를 한곳에서 찾는 진입점. 참고 내용과 내부 근거, 현재 구현과의 관계를 정리하며 조사 후보·실제 도구 사용·확인된 외부 자산 도입을 구분한다.

[방 배치 편집과 접점 검증](design/LAYOUT_EDITOR.md): 6순위 개발 도구. 공통 Study JSON·묶음 이동/반전·경로와 고정 팔 검증·파일 왕복·개발 worktree 적용 절차와 한계.

[작업 카드의 GitHub PR·검사·리뷰 관측](design/GITHUB_STATUS.md): 도입 제안 2순위의 구현. 등록 origin과 명시적인 PR URL의 대조, 검증 SHA·리뷰·머지 구분, 오류·캐시·조회 예산·검증 경계를 설명한다.

[과거 활동 조회와 근거 인계](design/HISTORY_HANDOFF.md): 도입 제안 3순위 구현. 최근 30일 조회·페이지 제한, 선택 근거와 수동 메모, 편집·복사·TXT/JSON, 보관·관측 한계와 검증.

[선택적 Hooks 관찰](design/HOOK_OBSERVER.md): 4순위 첫 구현. 제공자별 제한, 로컬 수신함·기존 JSONL 경계, 선택 등록/원본 복구·검증·미확인 사항.


[직원 프로필과 수동 프로젝트 노트](design/STAFF_PROFILES.md): 5순위 구현. 명시적 세션 연결·외형 공유·노트 출처와 수정일·동시 편집 충돌·외부 조회 전용 및 검증 기록.

[입력 요청·실패 사건 목록과 선택 알림](design/ATTENTION.md): 도입 제안 1순위의 구현. 전체 프로젝트 사건·확인 처리·전경 선택 알림과 과거/중복 억제, 브라우저별 보관·실패 대체·검증 범위를 설명한다.

모바일 12개 방의 가구·상호작용·종별 검증과 기존 간략 작업석의 문제는 [모바일 방 점검·반영](design/mobile-room-interactions/README.md)을 따른다.

운영 DB 자동 백업·무결성 점검과 복구 절차는 [README](../README.md)의 `DB 백업과 복구`를 따른다.

개인 휴대폰 ngrok 연결·무료 전송량 절감·운영 소스 갱신 후 확인은 [외부 관제 운영](REMOTE_ACCESS.md)을 따른다. 로컬 관제 서버를 유지하는 별도 중계기이며 클라우드 배포나 외부 쓰기 API가 아니다.

서가·랙·키오스크·보드·정비대·콘솔·커피의 대기/열람/조작 구분은 [기물별 상태·동작](design/action-cycles/README.md)을 확인한다. #111의 몸통/팔 분리, 손 떼기·확인 흐름, 선택/호버 동사와 7개 실제 Canvas 기록 영상을 포함한다.

현재 접점은 [접촉 표면](design/contact-surfaces/README.md)을 따른다. [#108 착석과 도구별 상호작용](design/contact-poses/README.md)의 176개 검증과 새 작업 자세는 당시 범위의 기록이다.

모바일 연결 갱신·생각/대기 자리와 앉은 자세 에셋의 현재 구현 및 검증은 [모바일 갱신·대기 자리 결과](design/mobile-waiting/README.md)를 확인한다. 실제 방·휴식·내부 추론과 구분하는 표시 계약 및 실패/재시도 범위를 포함한다.

작업점·정원의 현재 기준은 [공통 공간 계약](CURRENT_CONTRACT.md)이다. [#104 방별 가구 배치 개선](design/room-ergonomics/README.md)은 고정 원점·트레이·뒤쪽 착석을 보완한 당시 이력이며 후속 접점 계약과 구분한다.

현재 착석·기물 접점은 [접촉 표면](design/contact-surfaces/README.md)과 [모바일 공통 방](design/mobile-room-interactions/README.md), [공통 공간 계약](CURRENT_CONTRACT.md)을 먼저 확인한다. [초기 상호작용 검증](design/interactions/README.md)의 두 작업석·트레이 설명과 시험 수는 당시 이력이다.

시안 배치의 실제 관측 화면 1차 반영은 [구현·검증 기록](design/layout-phase1/README.md)을 먼저 확인한다. 전체 12개 방의 원점·크기·개별 가구를 시안과 공유하며, 행동 확장과 운영 서버 반영은 구분한다.

Agent는 먼저 [루트 INDEX.md](../INDEX.md)에서 작업별로 필요한 절과 코드 경로를 선택한다. 아래 목록은 문서의 역할과 우선순위이며, 모든 보고서를 매번 전체 읽으라는 뜻은 아니다.

[연결된 사무실 구현 시안](design/office-proposal/README.md)은 실제 에셋을 한 층에 배치한 실행 가능한 오프라인 HTML과 전체/방 확대·경로 검증 자료다. 운영 앱의 관측·예약 연결을 적용한 결과는 아니다.

방별 구현 시안의 최신본은 [독립 가구·착석·접근 경로 v2](design/room-studies-v2/README.md)다. 기존 24장의 지적을 보완한 36장과 새 에셋·작업점 검사를 포함하며 운영 앱 반영과 구분한다.

[실제 에셋 기반 방별 구현 시안](design/room-studies/README.md)은 12개 방의 실제 PNG 합성 배치·직원 크기 비교·좌표·출처 목록이다. 현재 앱 구현이나 좌석/이동 검증 완료와 구분한다.

1. **관찰기_확정범위_Claude_휴대폰_로드맵.md**: 현재 사용자 결정, 범위, Nest → Loop 연결과 완료 조건. Claude Code 연결 및 개인 휴대폰 관제의 가능성 조사·단계별 제안도 포함한다. 제품 범위가 충돌하면 이 문서 우선하며, 조사 제안과 확정 범위는 구분한다.
2. **아이소메트릭_화면_공간_행동_기준.md**: 아이소메트릭 화면·방·행동의 기준.
3. **이벤트_복구_실행관리_설계제안.md**: 이벤트 증거·중복·복구 원칙. Task/Run/Approval/Scheduler 전체를 초기 범위로 가져오지 않는다.
4. **렌더링_실행관리_협업_구조조사.md**: 렌더러·맵·향후 실행형 확장 참고.
5. **공개구현_비교_초기설계_조사.md**: 대안 비교 및 에셋 조사 자료.

기존 네 보고서는 조사 원문으로 보존한다. 공통 타입과 실행 방법은 실제 코드 및 루트 README를 기준으로 한다.

생각·진행 요약의 확장 범위·구현 계획·검증은 [생각·진행 요약 계획](design/THOUGHT_PROGRESS.md)과 루트 README의 해당 절을 확인한다.

## 현재 기준과 검증 이력

[모바일 간략·상세 에셋과 조합 검증](design/MOBILE_ASSETS.md): 직원4종·카드 배경4종·64동작프레임·작업석과 독립 모바일 화면의 합성/반응형 검증. 운영 UI 반영 및 실제 휴대폰 접속과 구분한다.

[검증 전용 평면과 서버실 다중 작업 지점](design/VERIFICATION_LAYOUT.md)은 서버실8×6.5 등 당시 좌표·6작업점 검증 이력을 기록한다. 현재 서버실은 공통 원본의8×6.8이며 방별 크기·작업점·표시 상한은 [제품 계약](CURRENT_CONTRACT.md)을 따른다. 과거 시험을 최신 평면/운영 검증으로 재해석하지 않는다.

Work 연결 ID의 현재 저장 위치·이관 규칙, 보드 크기·이력·초안 보존과 P3 검증 방법은 [루트 README](../README.md)의 `ChatGPT Work 대화 목록`·`공간 확장과 수동 작업 보드`를 따른다. `config/projects.json`에 사용자 Work 연결 ID를 다시 넣지 않는다.

| 문서 제목 | 성격·찾을 내용 |
| --- | --- |
| [DevSpace Office 관찰기 확정 범위와 Claude Code·휴대폰 확장 로드맵](관찰기_확정범위_Claude_휴대폰_로드맵.md) | 확정 범위와 후속 제안을 구분하는 기준. Claude·휴대폰 절의 구현 상태는 작성 당시 설명이므로 현재 코드·루트 README와 대조 |
| [DevSpace Office 아이소메트릭 화면·방·행동 기준과 레퍼런스 조사](아이소메트릭_화면_공간_행동_기준.md) | 화면의 중심, 여섯 공간, 활동별 행동, 이동과 복구 원칙. 수치·후속 연출 제안과 실제 구현을 구분 |
| [DevSpace Office 구현·검증 이력과 관찰 한계](구현_검증이력_관찰한계.md) | 기능별 수정·검증 근거와 미확인 범위. 과거 실행 기록을 현재 서버 가동이나 현재 테스트 성공으로 해석하지 않음 |

## 초기 조사와 기술 설계 제안

| 문서 제목 | 성격·찾을 내용 |
| --- | --- |
| [Codex 가상 사무실: 이벤트·복구·실행 관리 설계 제안](이벤트_복구_실행관리_설계제안.md) | 이벤트 계약·중복·저장·재연결, 향후 실행·승인·협업 설계. 완성된 앱의 현재 명세가 아님 |
| [Codex 가상 사무실: 렌더링·실행 관리·협업 구조 조사와 설계 제안](렌더링_실행관리_협업_구조조사.md) | 렌더러·맵·에셋·데이터 모델·실행 관리·worktree·협업의 초기 심층 조사 |
| [Codex 가상 사무실: 공개 구현 비교와 초기 제품·시각 설계 제안](공개구현_비교_초기설계_조사.md) | 공개 레포 비교, 관찰형·실행형 구분, 시각 대안, 픽셀 렌더러·자산 후보 |
| [Codex 사무실 화면 콘셉트 3종 — 모의 데이터](사무실_화면콘셉트_3종_모의데이터.html) | 초기 화면 비교용 HTML. 현재 앱이나 실제 연결 검증 자료가 아님 |

## 후속 디자인·공간·협업 제안

[미도입 기능 우선순위와 도입 제안](미도입기능_우선순위_도입제안.md): 현재 관찰기·수동 보드와 구분한 후속 기능 10개 묶음의 추천 순서·이유·최소 범위·완료 조건. 주의 사건 목록 → PR·CI 연결 → 근거 인계를 우선하며, 자동 실행·AI 기억·3D의 선행 조건과 보류 이유를 설명한다. 각 순위의 도입 전 제안과 후속 구현 상태를 구분한다. 현재 사용법은 연결된 구현 문서를 따른다.

[연결형 전체 층 구현](design/CONNECTED_FLOOR.md): #53과 사전 조율 후 중앙 미팅 공간·주변 방·복도·입구를 실제 전체 탭에 적용한 결과. 서버실/검증 탭 계약, 후보 원본과 런타임 자산, 시각·기능 검사 및 배포 경계를 구분한다.

[연결형 플로어 추가 에셋](design/FLOOR_ASSETS.md): 시안 기준 벽·문·바닥·엘리베이터·분리 가구 원본 13종과 프롬프트·검토·출처 해시. 외곽 알파/이음매/배치 보정 전 후보이며 실제 앱 구현 완료가 아니다. [갤러리](design/FLOOR_ASSET_GALLERY.html)에서 비교한다.

[실제 디자인 반영 실행 계획](design/IMPLEMENTATION_PLAN.md)은 투영·에셋 규격, 12개 공간/16종 제작 묶음과 초기 구현 계획을 다룬다. [도구 설치·검증](design/TOOLCHAIN.md)과 [검사 결과](design/toolchain-verification.json)는 2026-12-21 전체 11건 통과와 2026-10-25 Blender·Firefox 실패 이력을 구분한다. 이후 앱 구현은 [전체 공간 구현 결과](design/FULL_OFFICE.md)와 그 문서가 연결하는 배치·착석·접점 보완 문서를 따른다.

[디자인 시안 통합 목록](design/README.md): 기존 캐릭터 비교표 4장(동물 16종), 공간·배치 콘셉트 14장과 원본 생성 프롬프트 18개. [장소별 상세 시안 52종](design/details/README.md)은 하위 `details/`에 공간별로 모으고, 프롬프트·선택 버전·시각 검토·참조 해시를 함께 기록한다. 실제 구현·확정 치수·실제 활동의 근거는 아니다. [2026-10-23 제작 묶음의 설명](design/2026-10-23-room-concepts/README.md)도 보존한다.

| 문서 제목 | 성격·찾을 내용 |
| --- | --- |
| [DevSpace Office 동물 직원·미니어처 사무실 디자인 조사와 개선 제안](동물직원_미니어처사무실_디자인제안.md) | 동물 캐릭터, 가구·소품, 자체 스프라이트, 제작 순서. 현재 DESIGN.md를 바꾸는 확정안이 아님 |
| [DevSpace Office 공간 확장·작업 분해·공동 검토·GitHub 연동 설계 제안](공간확장_작업분해_공동검토_GitHub_설계제안.md) | 검사실·실험실·미팅룸·스튜디오와 Work 연결, 충전실·한도 대기(§5.1·7.3), 검토 보류(§8.3), 오피스 소식 카드(§11.2), PR·CI·머지(§14) |

## 지속적인 AI 직원: 연구·실행 분담·설정집

| 문서 제목 | 성격·찾을 내용 |
| --- | --- |
| [AI 직원의 로컬 LLM·Codex 분담: 기억·실행 연동·자원 설계 조사](AI직원_로컬LLM_Codex_분담설계_조사.md) | 직원 상태·기억의 로컬 소유, 행동 판단과 실제 업무의 분담, 실행 연결·출력 검증·복구·자원 계획 |
| [AI 직원의 성격·관계·기억 지속성: 연구 조사와 설계 제안](AI직원_성격_관계_기억_연구설계.md) | 성격을 행동에 반영하는 규칙, 감정·관계·기억·성장, 저장·평가 설계. 연구 확인·설계 제안·예시를 구분 |
| [AI 직원 회사 설정집 — YBH Works v1.0](AI직원_회사_조직_인물_설정집_v1.0.pdf) | 42쪽의 회사·가상 직원 10명·관계·생활·기억 설정 예시. 회사·조직 p.3~9, 관계·기억 p.10~18, 직원 프로필 p.19~28, 활동 정책·구조화 설정 p.34~38. 실제 구현·모델 성능이나 실행 권한의 근거가 아님 |

## 파일명과 통합 원칙

파일명은 `주제_세부내용_문서성격.확장자` 형태로 작성한다. 기준·이력·조사·설계제안·설정집·모의데이터를 구분하고, 파일명에 공간이 필요하면 밑줄을 사용한다. 문서 진입점인 `README.md`는 유지한다. 버전 번호는 실제 버전 의미가 있을 때만 붙인다.

내용이 같거나 다른 파일에 완전히 포함되는 문서는 하나로 통합한다. 고유한 본문·출처·예외·검증 한계가 있는 문서는 주제가 겹치더라도 역할별로 유지하고 Index에서 필요한 절로 안내한다. 파일명 변경·통합 시 루트 Index, 이 안내, 다른 문서·설정의 참조를 함께 수정한다.

docs 파일 추가·이동·삭제·역할 변경 시 [관리 대장](DOCUMENT_REGISTER.md)의 [분류·생성 스크립트](../scripts/docs-register.mjs)도 함께 갱신한다. `node scripts/docs-register.mjs`로 대장을 재생성하고 `node scripts/docs-register.mjs --check`로 실제 파일과의 일치를 확인한다. 새 본문 문서는 역할과 적용 한계를 명시적으로 등록하며, 이미지는 관련 주제의 안내와 함께 해석한다. 검증 이력의 fix/ship 또는 성공 수치를 현재 전체 제품의 판정으로 전용하지 않는다.

2026-10-21 정리: 성격·관계·기억 보고서 2개는 본문 동일성을 확인해 [하나의 연구·설계 문서](AI직원_성격_관계_기억_연구설계.md)로 통합했다. 공간 확장 보고서 3개는 기본 본문과 GitHub 추가 절의 포함 관계를 확인해 [GitHub 설계까지 포함한 통합본](공간확장_작업분해_공동검토_GitHub_설계제안.md)으로 정리했다. 두 통합 모두 고유 본문 손실 없이 중복 사본만 제거했다. 초기 조사 3종과 시각 기준은 각각 공개 구현 비교, 렌더링·협업 구조, 이벤트·복구 계약, 화면·행동 기준을 담당하므로 별도로 유지한다.

공간 확장 구현은 [루트 README](../README.md)의 `공간 확장과 수동 작업 보드` 및 [구현·검증 이력](구현_검증이력_관찰한계.md)의 해당 절을 따른다. 연구 보고서의 자동 실행·참석·이벤트 연결 제안과, 이번에 구현한 수동 관제 범위를 구분한다.

모바일 상세 카드 정렬과 가로 화면의 필터/본문 배치 보완은 [모바일 레이아웃 보완](design/mobile-layout-fix/README.md)에 기록한다.

기물 작업 거리·팔 비율 후속 보완(#114)은 [가까운 작업과 고정 길이 팔](design/close-reach/README.md)을 따른다. #111 상태/반복 동작을 유지하며 접근 위치와 팔꿈치 경로를 보완한다.

실제 표면 접촉·손/소품 가림 후속(#119)은 [구현·에셋·검증](design/contact-surfaces/README.md)을 따른다. 300% 확대 감사의 보드/서가 투명 접점과 머리 가림, 착석 손 합성을 보완한 최신 기준이다.

## 보존 연구 원문 3개 — 2026-10-29

아래 문서는 사용자 요청으로 원문을 보존한 연구·이력 자료다. 현재 구현·확정 요구사항을 대체하지 않으며 출처·모델·예시 수치의 최신성을 이번 작업에서 재검증하지 않았다.

| 원문 | 역할과 읽는 범위 |
| --- | --- |
| [AI 에이전트 사무실 참고자료 조사](YBH_Company_AI_Agent_Office_Research.md) | 공개 구현체·공식 수집 경로·아키텍처 후보. §1~4를 필요한 경우 확인하며, 현재 프로젝트 대응은 기존 웹 조사·통합 로드맵을 우선한다. |
| [통합 기술 연구 및 구현 설계서](YBH_Company_Integrated_Research_2026-10-28.md) | 관측부터 협업·인지·기억·관계·사회 시뮬레이션까지의 장기 설계 참고. §1~2 이후 필요한 기술 절만 읽는다. |
| [초기 조사·기획·레퍼런스 통합 문서](YBH_Company_Pre10_Research_2026-10-28.md) | 2026-10-20~21 전후 구상의 이력·결론. §1~2에서 시점을 확인하고 관련 절만 읽는다. |

세 원문의 주제 중복은 보존을 위해 유지했다. 보존 자체는 후속 기능 도입·외부 프로그램 설치·운영 변경 승인이 아니다.

U008 full-v3 legacy records: [bounded import and limitations](ARTIFACT_PROVENANCE.md#full-v3-bounded-legacy-import).

U008 root design-source legacy import: [scope and unresolved originals](ARTIFACT_PROVENANCE.md#root-design-source-bounded-legacy-import).

U008 floor-v4 review export supplement: [bounded inventory and incomplete migration](ARTIFACT_PROVENANCE.md#floor-v4-existing-review-export-supplement).

U008 independent mobile-v1 legacy extraction: [exact history and incomplete acceptance](ARTIFACT_PROVENANCE.md#independent-mobile-v1-legacy-extraction).

U008 unresolved references: [existing proof, absent tracked basenames and limits](ARTIFACT_PROVENANCE.md#unresolved-reference-classification).

U012 직접 관계 조회·선택: [기록상 관계와 미관측/보기 밖의 경계](design/SESSION_RELATIONS.md). 실제 위임·팀·수명·완료 인증은 아니다.

U026의 제한된 수동 선행 상태 미리보기는 [계약과 미완료 범위](design/TASK_DEPENDENCIES.md)를 따른다.

U019 첫 단위의 제목·분류 로컬 검색은 [허용 범위와 실행](design/LOCAL_DOC_SEARCH.md)을 따른다. 전체 본문 검색이 아니다.

U014의 실제 충돌 탐지 전 [선택 세션 파일 식별 한계](design/FILE_IDENTITY_LIMITS.md)는 기존 표시 자료만 설명한다.

U015 선택 세션→명시적 수동 카드 연결과 한계는 [수동 카드 연결](design/SESSION_TASK_LINKS.md)을 따른다.

U018 origin/workspace/자료세대별 지속 핀·세션 북마크·개인 이름/색과 연결/범위 무효화는 [프로젝트 핀](design/PROJECT_PINS.md)을 따른다. 검증된 머신 식별·서버/장치 동기화는 포함하지 않는다.

U017 기존 프로젝트/세션 검색 제어의 비모달 진입점은 [탐색·키보드 도움](design/NAVIGATION_HELP.md)을 따른다. 자동 선택·실행·전역 호출은 포함하지 않는다.

U021 선택 과거 근거의 수동 단계 검토는 [고정 사본·무효화 계약](design/HISTORY_REVIEW.md)을 따른다. 후속 저장순번 논리 타임라인·7형식 export는 같은 문서의 #349/#362 절을 따른다. 실제 Office 과거 화면 복원·도구 재실행은 아니다.

U020 공개 진행 요약의 턴 표시는 [보관 ID 대조](design/THOUGHT_PROGRESS.md)의 일치/다름/미확인을 따른다. 시각으로 귀속·현재 상태를 추정하지 않는다.

U015 PC·모바일 상세의 수신 도구 요청 표식과 미확인 경계는 [도구 요청 구성](design/TOOL_REQUEST_SUMMARY.md)을 따른다.

U017의 현재 표시된 과거 활동 조회·인계 영역 초점 이동은 [탐색 도움 계약](design/NAVIGATION_HELP.md)을 따른다. 숨겨진 탭·접힌 내용·조회 조건·초안은 바꾸지 않는다.

U015 턴 시작·사건·수신과 Work 목록 시각은 [받은 시각 정보 계약](design/SESSION_TIMES.md) → src/session-times.ts·SessionTimes.tsx → tests/session-times.test.ts·session-times-integration.test.ts 순서로 확인한다. 실제 작업 시간·완료 판정과 구분한다.

U017 고정 탐색 동작5개의 검색은 [탐색 도움 계약](design/NAVIGATION_HELP.md)의 '탐색 동작 찾기' → src/navigation-action-search.ts·NavigationHelp.tsx → tests/navigation-action-search.test.ts 순서로 확인한다. 입력은 동작 버튼만 좁히고 실제 이동은 명시 버튼과 기존 가드를 사용한다.

U017 현재 목록 조건 안의 세션 빠른 찾기는 [탐색 도움 계약](design/NAVIGATION_HELP.md)의 해당 절 → src/session-quick-find.ts·SessionQuickFind.tsx·quick-session-focus.ts를 따른다. 받은 목록 밖으로 조회/조건을 넓히지 않고 명시 선택 뒤 초점을 검증한다.

U015 프로젝트 보기 이동 중 작업 폼 입력·최초 저장 기준 유지는 [탐색 도움 계약](design/NAVIGATION_HELP.md)의 해당 절 → src/task-draft-scope.ts·TaskBoard.tsx를 따른다. 작성 대상/자료 범위를 고정하고 다른 보기에서는 저장을 보류한다.

U017 받은 프로젝트 이름·ID 검색과 기존 프로젝트 제어 초점 이동은 [탐색 도움 계약](design/NAVIGATION_HELP.md)의 받은 프로젝트 빠른 찾기 절 → src/project-quick-find.ts·ProjectQuickFind.tsx·quick-project-focus.ts를 따른다. 명시 전환은 기존 세션 선택·검색어 초기화를 사용하며 작업/인계 초안은 유지한다.

U015 Codex·Claude 기록 모델·브랜치는 [문맥 메타데이터 계약](design/SESSION_CONTEXT.md) → shared/session-context.mjs·server/collector.ts·server/claude.ts·shared/observation-boundary.mjs → src/SessionContextDetails.tsx 순서다. 현재 실행 모델/Git 브랜치나 비용·완료 인증과 구분한다.

문맥·시각의 현재 합성 캡처는 [문맥 계약 #480](design/SESSION_CONTEXT.md)·[시각 계약 #480](design/SESSION_TIMES.md)의 `run-session-metadata-capture.mjs`에서 고정 case 하나씩 실행한다. 세 독립 실행의 메타데이터·History 수치와 PNG 시점을 실제 공급자/시계/실기기 수용과 구분한다.

보드 편집은 [통합 검증 #481](design/PRIORITY_RELEASE.md)의 `run-board-maintenance-capture.mjs --case editing`을 사용한다. 원 편집/동시 충돌과 handler 집계·최종 빈 보드·충돌 직후 PNG를 유지하며 작업 증빙 검증은 별도다.

작업 파일 증빙의 현재 합성 캡처는 [파일 근거 #487](design/GITHUB_STATUS.md)의 `run-task-evidence-capture.mjs`다. tsx bootstrap과 root/CLI 네 인자를 명시하고, 옛 probe의 직접 시작은 사용하지 않는다. 성공 화면은 파일·카드 변경 전이며 이후 근거 무효화와 각 화면7POST를 별도 기록한다.

U023 받은 이력500건의 로컬 메타데이터 검색은 [History 계약](design/HISTORY_HANDOFF.md)의 해당 절 → src/history-text-window.ts·HistoryRecordList.tsx → tests/history-text-window.test.ts를 따른다. 종류/표시 조건만 좁히고 숨은 선택·인계 초안·고정 검토 사본은 유지하며 추가 조회는 하지 않는다.

U015/U017 받은 수동 작업 카드 찾기는 [탐색 도움 계약](design/NAVIGATION_HELP.md)의 해당 절 → src/task-quick-find.ts·TaskQuickFind.tsx·quick-task-focus.ts·TaskBoard.tsx를 따른다. 현재 보기/범위/버전을 확인해 기존 카드로만 즉시 초점을 옮기며 편집·선택·초안·조회는 바꾸지 않는다.

U009/U023 수락한 workspace 범위 전환의 이력 메모리/늦은 응답 가드는 [History 계약](design/HISTORY_HANDOFF.md)의 해당 절 → src/history-workspace-scope.ts·use-history-handoff.ts·App.tsx → tests/history-workspace-scope.test.ts를 따른다. 기존 결과·선택·메모는 보관하고 새 명시 조회 전까지 추가 페이지/검토/내보내기를 보류하며 host/DB 인증과 구분한다.

U015 새 검토 연결 초안의 범위·대상 버전·참여자 보호와 최초 재시도 기준은 [우선 출시 계약](design/PRIORITY_RELEASE.md)의 해당 절 → src/LinkCreateForm.tsx·link-draft-policy.ts·TaskBoard.tsx를 따른다. 범위 전환 시 입력은 보존하고 명시 새 작성 전까지 저장을 보류한다.

U015 기존 검토 연결 편집·삭제의 맥락 고정, 입력 보존과 명시 현재 자료 복귀는 [우선 출시 계약](design/PRIORITY_RELEASE.md)의 해당 절 → src/ReviewLinkRow.tsx·review-link-policy.ts·TaskBoard.tsx를 따른다. 보관한 초안 닫기와 실제 서버 삭제를 구분한다.

U016 선택 위치 카메라: [전체 사무실 계약](design/FULL_OFFICE.md) → src/office/selection-camera.ts·Office.tsx → tests/selection-camera.test.ts. 자동 추적 없이 사용자가 요청한 현재 선택 위치만 이동한다.

U006 옛 모바일·좌표 기록은 mobile-runtime·room-studies-v2·office-proposal·layout-phase1·action-cycles·contact-poses·room-ergonomics 각 README의 현재 읽기 경계를 먼저 따른다. 과거 수치·승인·시안은 보존하고 현재 공통 원본과 분리한다.

U017 전역 명령 찾기는 NAVIGATION_HELP.md의 전역 명령 찾기 절 → src/CommandPalette.tsx·command-palette.ts → tests/command-palette.test.ts를 따른다. Ctrl/Cmd+K와 명시 결과 선택이며 기존5동작 도움과 구분한다.

U006/U007 파일별 읽기·보존은 [외부 대응표](READING_CURRENT_AND_HISTORY.md)를 따른다. 원래23/60개 경로와 보호 원문을 유지하며 연구·심사 수치를 현재 통과로 합산하지 않는다.

U012 기록상 상위 연결3단계는 SESSION_RELATIONS.md의 상위 연결 절 → src/session-relations.ts·SessionAncestorTrail.tsx → tests/session-ancestor-trail.test.ts를 따른다. 직접 부모를 중복 표시하지 않으며 보기 밖/모호한 관계에서 멈춘다.

- 수동 완료 기록 카드 연결: [공통 상세 판정](../src/session-result-links.ts)과 [상세 UI](../src/SessionResultLinks.tsx)는 받은 보드의 명시적 담당·완료 기록만 연결합니다. 실제 성공이나 최신 결과를 판정하지 않습니다.

U013/U014/U026 선택 파일의 물리 ID/해시·HEAD blob·검사/수동 검토·실행 dry-run/선택 게이트는 [파일 근거 계약](design/GITHUB_STATUS.md)과 TASK_DEPENDENCIES.md·FILE_IDENTITY_LIMITS.md를 따른다. 실제 편집 구간/충돌·필수 검사 전체 인증과 기록상 advisory를 구분한다. U024 기간별 별도 원장과 사용자 요율 시나리오는 [사용량 계약](design/USAGE_EVIDENCE.md)의 #359 절 → shared/usage-ledger.ts·server/usage-ledger.ts·src/UsageLedgerPanel.tsx를 따른다. 실제 청구/실한도/금액 강제상한이 아니다.

U012/U015/U048 받은 관계 최대5000개 전체 탐색·동일 부모 cluster·공통5영역 작업대·업무/수동 협업/가용성 경계는 [관계 계약](design/SESSION_RELATIONS.md)과 SESSION_TASK_LINKS.md → src/SessionWorkbench.tsx·relation-explorer.ts·session-spatial-evidence.ts를 따른다. U019 별도 본문 허용 검색·명시 원문, U021 논리 타임라인/PNG·GIF·JSON·TXT·MD·CSV·HTML과 삭제 후 버전 무효화는 LOCAL_DOC_SEARCH.md·HISTORY_REVIEW.md·HISTORY_HANDOFF.md의 후속 절을 따른다.

U011 고정 환경 캡처·직접 검토/배타 baseline 승인·차이 판정과 U050 민감 로그 없는12방 시연은 [시각 회귀·합성 시연 계약](design/VISUAL_REGRESSION.md)을 따른다. 시연은 실제 관측/권리/실기기 증거가 아니다.


보드 중첩 응답·재시도와 History 불러온50건 검색의 현재 격리 캡처는 각각 [통합 검증 #421](design/PRIORITY_RELEASE.md), [이력 계약 #422](design/HISTORY_HANDOFF.md)에서 명시 runner와 범위를 확인한다. 보드의 원 UI 실행과 별도 사후 읽기 기록은 서로 다른 source/run이다. [공통 출처 기록 #425](ARTIFACT_PROVENANCE.md)의 읽기 상한 보강은 원 생성·권리 인증을 확대하지 않는다.


관측 선언의 새 정적 capture case와 Office 카메라의 명시 Node+tsx 진입은 [관찰 경계 #430](design/OBSERVATION_DATA_BOUNDARY.md), [탐색 계약 #424](design/NAVIGATION.md)을 따른다. 보관7영상의 현재42프레임 디코딩과 별도 필름스트립 합성은 [동작 자료 #431](design/action-cycles/README.md)의 서로 다른 source/run 기록을 확인한다.
