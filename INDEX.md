# Agent 자료 Index

기존 관제 기능 개발을 우선한다. U009 장시간 지속시험·시험 장치 안전 종료는 [#332 후속](https://github.com/Polalise/YBH_Company/issues/332)으로 분리해 기존 기능 목표 달성 뒤 진행하며, 모든 기능 개발의 선행 조건으로 삼지 않는다.

runtime-v1 원본 7파일의 제한적 legacy 반입과 unknown 항목은 [출처 기록](docs/ARTIFACT_PROVENANCE.md)의 runtime-v1 절을 참고한다.

U008 모바일 아이콘 내보내기는 [출처·staging 절차](docs/ARTIFACT_PROVENANCE.md)의 명시적 격리 명령만 사용한다. 고정 공개 경로 쓰기는 차단됐다.

U011 합성 12방의 자동 검사·직접 이미지 검토와 미완료 범위는 [시각 검토 기록](docs/U011_VISUAL_REVIEW_2026-11-01.md)을 참고한다.

U008 실행별 캡처 staging·Office 합성 fixture/CLI 연결과 시각 미검증 한계는 [공통 검증 자료 기록](docs/ARTIFACT_PROVENANCE.md)의 staging 절을 따른다.

U001 관찰 메타데이터와 U004 건강도의 공개 허용 필드·로컬/원격 표면은 [관찰 데이터 경계](docs/design/OBSERVATION_DATA_BOUNDARY.md)를 따른다.

U004의 건강도 상태·시도/완료/성공 시각과 명시적 snapshot doctor는 [관찰 건강도](docs/design/OBSERVER_HEALTH.md)를 따른다.
U004 비복원 수신 시각의 미확인 사유는 같은 계약의 보관 범위 절 → shared/observer-health.mjs·src/ObserverHealthPanel.tsx → tests/observer-receipt-status.test.ts·observer-receipt-status-view.test.ts를 따른다. 시계차·지연 측정이나 전체 U004 완료는 아니다.

U008 자료 기록 형식·해시 검사·기존 자료 반입의 한계는 [공통 검증 자료 기록](docs/ARTIFACT_PROVENANCE.md)을 따른다.

현재 지원·접근·12방/40 작업점·모바일은 [현재 제품 계약](docs/CURRENT_CONTRACT.md), 연구·검증·인계의 시점 구분은 [읽기 경계](docs/READING_CURRENT_AND_HISTORY.md)를 먼저 확인한다.

개선 실행의 체크 상태·작업 메모는 [우선순위별 88개 체크리스트](docs/IMPROVEMENT_CHECKLIST.md)에 기록한다. 각 항목은 통합 대장의 ID·선행·완료 기준을 유지하며, 대장 재생성은 체크 상태를 덮어쓰지 않는다.

지금까지의 개선 제안과 적용 순서는 [통합 개선 대장](docs/IMPROVEMENT_BACKLOG.md)을 우선한다. 감사·18개 후보·73개 참고자료·통합 연구·기존 로드맵을 88개 적용 항목으로 중복 통합했으며, [JSON](docs/IMPROVEMENT_BACKLOG.json)에 원본 항목 대응·선행 조건·완료 기준을 보존한다. `node scripts/improvement-backlog.mjs --check`로 대응 누락·의존성·출처 변경·생성 문서를 검사한다. 과거 조사와 제한된 첫 구현을 보존하며 우선순위는 구현 승인과 구분한다.

탐색 구조 확인일: 2026-10-29. [docs 전체 파일 관리 대장](docs/DOCUMENT_REGISTER.md)은 모든 문서·프롬프트·JSON·이미지·영상의 역할, 현재 기준·검증 이력·연구·제안 구분과 적용 한계를 제공한다. 전체 문서 정비는 대장 → [문서 안내](docs/README.md) → 대상 원문 순으로 진행한다. 목록·분류 확인과 본문 최신성 검증은 구분한다.

[본문·코드 대조 조사와 정리 계획](docs/DOCS_AUDIT_PLAN.md)은 main f2c15a8의852개 자료를 기준으로 오래된 설명·기능 간 경계·중복, Markdown83개별 갱신/보존 계획과 근거를 기록한다. 실제 본문 정리·Hooks 이력 보완은 후속 작업이다.

2~10순위 통합·배포는 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md) → server/index.ts·http.ts·collector.ts → src/App.tsx·mobile/MobileOffice.tsx·TaskBoard.tsx 순서다. 개별 순위의 계약과 opt-in은 유지한다.

사용량·한도 근거 표시는 [지원 범위·검증](docs/design/USAGE_EVIDENCE.md) → shared/usage.ts·server/usage.ts → server/normalize.ts·collector.ts·store.ts → src/UsageDetails.tsx·usage-state.ts → tests/usage.test.ts·scripts/verify-usage.js 순서다. 계정·모델 범위 미확인으로 충전실 이동은 보류한다. U024의 같은 표본 캐시/입력·추론/출력 숫자 대조도 이 경로를 따르며 누계 합산·청구 인증은 하지 않는다.

자동 검토 회의는 [두 역할 제한 실험](docs/design/REVIEW_MEETINGS.md) → shared/meetings.ts·server/meeting-source.ts·meetings.ts → server/execution.ts·meeting-lock.ts → src/MeetingPanel.tsx → tests/meetings.test.ts 순서다. 8순위 소유 실행 기반의 opt-in 두 발언이며 전면 3D는 계속 보류한다.

사용자가 시작하는 단일 실행은 [소유권·권한·복구 계약](docs/design/OWNED_EXECUTION.md) → shared/execution.ts·server/execution-config.ts → server/execution.ts·codex-driver.ts·scripts/codex-job.ps1 → server/http.ts·src/ExecutionPanel.tsx → tests/execution.test.ts·scripts/verify-execution.js 순서다. 기존 관찰 세션을 제어하지 않으며 기본값은 꺼짐이다.

프로젝트 기억 검색·확인 제안은 [지원 범위·평가·검증](docs/design/MEMORY_RETRIEVAL.md) → shared/directory.ts·shared/memory.ts → src/MemoryPanel.tsx·use-directory.ts → tests/memory.test.ts·scripts/evaluate-memory.ts·verify-memory.js 순서다. 5순위 수동 원문에 의존하며 모델 주입·자동 실행은 없다.

에이전트 세션 가상 사무실의 외부 구현·공식 수집 경로를 비교할 때는 [광범위 웹 조사와 통합 로드맵](docs/에이전트세션_가상사무실_웹조사_통합로드맵.md) §1~4 → 공급자별 §5~6 → 현재 코드 대응·단계별 완료 조건 §11~12 순으로 확인한다. 2026-10-28에 선별한 공개 저장소 28개와 핵심 소스 6개의 고정 커밋을 포함하며, 외부 문서 확인과 실제 실행 검증·후속 제안을 구분한다.

프로젝트를 만들며 참고한 외부 저장소·게시물·공식 문서·디자인·연구 자료는 [참조 저장소·자료 출처 목록](docs/참조저장소_자료_출처목록.md)에서 찾는다. 핵심 출처는 §1, 비교 저장소는 §2, 연결 계약은 §3, 시각/제작 자료는 §4~5, 후속 직원 연구는 §6을 읽는다. 조사 참고와 실제 코드·자산 도입은 구분한다.

방 배치 편집·접점 검증은 [개발 도구 계약](docs/design/LAYOUT_EDITOR.md) → src/office/room-designs.json·room-design.ts·station-model.ts → src/layout-editor/validation.ts·transforms.ts → tests/layout-editor.test.ts·scripts/verify-layout-editor.js 순서다. scripts/room-studies-v2-layout.ts는 공통 계약의 호환 진입점이다.

과거 활동 조회·인계는 [사용법과 조회 한계](docs/design/HISTORY_HANDOFF.md) → `shared/history.ts`·`server/history.ts` → `src/use-history-handoff.ts`·`src/HistoryHandoff.tsx` → `tests/history.test.ts`·`scripts/verify-history.js` 순서로 확인한다. 원본 전체 이력이나 업무 완료 자동 판정과 구분한다. 불러온 근거의 종류별 표시도 같은 조회 한계 안에서만 동작하며 선택·인계 범위를 자동 변경하지 않는다.
호출 ID의 TXT·화면 공통 표시 범위와 ID 검증은 `shared/history-call-identity.ts` → `src/HistoryCallIdentity.tsx`·`src/HistoryRecordList.tsx` → `tests/history-call-scope.test.ts` 순서로 확인한다.

선택적 Hooks 관찰은 [지원·등록·복구와 한계](docs/design/HOOK_OBSERVER.md) → `scripts/office-hook.mjs`·`server/hooks.ts` → `server/collector.ts`·`server/normalize.ts` → `tests/hooks.test.ts`·`scripts/verify-hooks.js` 순서로 확인한다. 기본 꺼짐이며 런타임 등록은 별도다.


직원 프로필·수동 프로젝트 노트는 [저장·연결·충돌·검증 계약](docs/design/STAFF_PROFILES.md) → shared/directory.ts·server/directory.ts → src/use-directory.ts·src/StaffPanel.tsx → tests/directory.test.ts·scripts/verify-staff.js 순서로 확인한다. 서버 수동 기록과 원본 관측 상태·브라우저 외형 설정을 구분한다.

2026-10-28 #119: 실제 표면 접촉·키오스크 측면 접근·서가/컵 가림·팔 없는 착석 몸통과 재질 손의 최신 기준은 `docs/design/contact-surfaces/README.md` → `material-hands.ts`·`desk-drawing.ts`·`action-drawing.ts` → `tests/surface-contact.test.ts`를 따른다. #114의 고정 팔 길이와 관측 경계는 유지한다.


모바일 방별 가구·직원 상호작용의 최신 기준은 [모바일 방 점검·반영](docs/design/mobile-room-interactions/README.md) → `src/mobile/MobileScene.tsx`·`src/Office.tsx` → `scripts/verify-mobile-rooms.js` 순서다. #117은 3종 고정 작업석 대신 12개 방의 공유 배치/접점을 사용하며 16종 외형과 실제 관측 경계를 유지한다.

운영 DB 자동 백업·무결성 점검·복구 절차는 [README](README.md)의 `DB 백업과 복구` → `server/db-backup.ts`·`server/db-backup-worker.mjs` → `tests/db-backup.test.ts` 순으로 확인한다. 합성 DB 검증이며 실제 디스크 장애 수용과 구분한다.

개인 휴대폰 ngrok 관제·전송량·운영 갱신은 [외부 관제 운영](docs/REMOTE_ACCESS.md) → `scripts/remote-gateway.mjs`·`install-remote-gateway.ps1`·`remote-run.ps1` → `scripts/remote-gateway.test.mjs` 순으로 확인한다. Google 단일 계정·조회 전용 정책은 로컬 비밀 설정이며, 4310 운영 서버와 4311 중계기를 구분한다.

2026-10-28 #114: 기물에 더 가까운 작업 위치와 고정 길이 상완·전완/팔꿈치, 어깨를 통과하지 않는 원호 경로는 `docs/design/close-reach/README.md` → `src/office/arm-rig.ts`·`action-drawing.ts` → `tests/arm-rig.test.ts`를 따른다. 기존 몸통·신체 비율과 착석 등록을 유지한다.


기물의 대기·열람·조작과 반복 동작의 최신 기준은 [기물별 상태·동작](docs/design/action-cycles/README.md) → `src/office/action-cycle.ts`·`action-drawing.ts`·`src/Office.tsx` → `tests/action-cycle.test.ts`·`scripts/verify-action-cycles.js` 순서다. #111은 정적 팔 뻗기 대신 손 떼기/확인과 기물 반응을 구현한다. 팔 합성용 몸통과 빈 커피 머신의 원본은 `assets/design-source/action-cycles/`, 재생성은 `prepare-action-cycles.mjs`다.

착석·손목/도구 접점의 현재 경로는 [접촉 표면](docs/design/contact-surfaces/README.md) → src/office/contact-rig.ts·action-drawing.ts·desk-drawing.ts·Office.tsx다. [#108 착석과 도구별 상호작용](docs/design/contact-poses/README.md)은 당시 손목/자세 개선 이력이며 원본·재생성 절차도 해당 버전에 한정한다.

방별 배치의 현재 크기·작업점은 [공통 공간 계약](docs/CURRENT_CONTRACT.md)과 src/office/room-designs.json을 따른다. [#104 가구 배치 개선](docs/design/room-ergonomics/README.md)의 뒤쪽 정적 착석·재현은 당시 이력이며, [#108 접점](docs/design/contact-poses/README.md)과 [후속 접촉 표면](docs/design/contact-surfaces/README.md)을 구분한다.

최종 mixed 50 재질 투영·충돌 샘플링 성능 보완은 [NAVIGATION](docs/design/NAVIGATION.md)의 `최종 mixed 50 성능 보완` → `src/office/architecture.ts`·`layout.ts` → `tests/material-projection.test.ts`·`tests/segment-culling.test.ts`를 확인한다. 합성 부하의 단일 비교와 일반 성능 보장을 구분한다.

현재 착석·기물 접점은 [접촉 표면](docs/design/contact-surfaces/README.md)과 [모바일 공통 방](docs/design/mobile-room-interactions/README.md), [공통 공간 계약](docs/CURRENT_CONTRACT.md)을 먼저 확인한다. [초기 상호작용 검증](docs/design/interactions/README.md)의 두 작업석·트레이 설명과 시험 수는 당시 이력이다.

시안 배치의 실제 관측 화면 1차 반영은 [구현·검증 기록](docs/design/layout-phase1/README.md)을 먼저 확인한다. 전체 12개 방의 원점·크기·개별 가구를 시안과 공유하며, 행동 확장과 운영 서버 반영은 구분한다.

이 인덱스의 목적은 작업에 필요한 문서의 **절과 코드 경로를 선택**하는 것이다. 이 파일은 기존 문서의 본문·결정·구현 계약을 대체하지 않는다. 개별 연구·검증의 시점은 각 원문을 따른다.

`docs` 파일명은 내용 중심으로 정리했으며, 페르소나 보고서 2개와 공간 확장 보고서 3개는 각각 하나로 통합했다. 전체 자료와 통합 기준은 [문서 안내](docs/README.md)를 참조한다.

## 1. 처음 들어온 Agent의 읽기 순서

검증 전용 평면·서버실 다중 작업 지점은 [현재 결과](docs/design/VERIFICATION_LAYOUT.md) → `src/office/layout.ts`·`server-room.ts`·`navigation.ts` → `src/Office.tsx`·`rooms.ts`·`runtime.ts` → `tests/office-layout.test.ts`·`scripts/verify-verification-layout.js` 순으로 확인한다. 서버실6명/다른 방4명, 탭별 원점·카메라 유지가 기존 고정 좌표 문서보다 우선한다. 전체 층 시안과 다른 방의 다중 기물에 관한 당시 후속 범위는 이력이다. 현재12방·40작업점은 공통 공간 계약과 room-designs.json을 따른다.

착석 잘림·화면 안정성·이미지 오류·연결 끊김·복도·카메라는 [현재 보완 결과](docs/design/NAVIGATION.md) → `src/office/use-full-assets.ts`·`asset-batches.ts`·`sprites.ts`·`navigation.ts`·`src/Office.tsx` → `tests/asset-batches.test.ts`·`tests/corridor.test.ts`·`tests/scene-compositing.test.ts`·`scripts/verify-desktop-resilience.js`·`scripts/verify-office-camera.js`·`scripts/verify-scene-alignment.js`를 먼저 확인한다. 2026-10-26 후속은 NAVIGATION의 `사용자 첨부 화면 후속 수정` 절에 방 이름 고정·벽/가구 깊이·방별 착석 좌표와 검증 한계를 기록했다.

1. 적용되는 Agent 지침을 먼저 따른 뒤 이 Index에서 작업 행을 고른다.
2. 제품을 바꾸는 작업은 [관제 계획](docs/관찰기_확정범위_Claude_휴대폰_로드맵.md)의 `확정한 범위`, `첫 구현`, `후속 범위`를 읽는다. 단순 문구·링크 수정에는 전체 기획서를 읽지 않는다.
3. 아래 표의 **먼저 읽을 범위**와 해당 코드만 읽는다. 문서는 제목 목록을 먼저 검색하고, 선택한 제목부터 다음 같은 수준 또는 상위 제목 전까지 읽는다. 코드 블록 안의 제목은 제외한다.
4. 영향받는 동작·제약·계약·검증 방법을 확인했으면 읽기를 멈추고 작업한다. 값의 정의나 예외가 빠졌을 때만 참조 문서와 호출 경로를 따라 확장한다.
5. 인계에는 `작업 / 읽은 파일·절 / 확인한 사실 / 미확인 사항 / 다음에 읽을 조건`을 남긴다. 이미 확인한 자료는 변경되었거나 새 의문이 생겼을 때 다시 읽는다.

문서 전체 읽기를 요구하는 상위 지침은 이 절약 절차보다 우선한다. 아래의 여러 행이 실제로 겹치는 작업에서만 경로를 합친다.

## 2. 작업별 최소 읽기 경로

| 작업·질문 | 먼저 읽을 범위 | 이어서 확인할 코드·테스트 | 추가로 읽을 조건 |
| --- | --- | --- | --- |
| docs 전체 문서·첨부 조사·분류·정비 | [전체 파일 관리 대장](docs/DOCUMENT_REGISTER.md)의 범위·구분·적용 한계 → [문서 안내](docs/README.md) | `scripts/docs-register.mjs`, 대상 원문·관련 안내 | 파일·역할 변경 후 대장 재생성 및 `node scripts/docs-register.mjs --check`. 연구·제안을 현재 구현으로 승격하지 않음 |
| 작업 카드의 GitHub PR·검사·리뷰 관측 | [사용법·계약](docs/design/GITHUB_STATUS.md) | `server/github.ts`, `shared/github.ts`, `src/PullRequestStatus.tsx`, `tests/github.test.ts` | 저장 검증·HTTP는 `server/board.ts`, `server/http.ts`; 수동 완료·검사·머지·배포를 구분 | 수신 검사 목록의 10개씩 표시도 같은 계약을 따르며 판정·조회 범위를 바꾸지 않는다.
| 입력·권한 요청 Hook·실패 사건과 선택 알림 | [사용법·판정·검증](docs/design/ATTENTION.md) | `src/attention-state.ts`, `src/permission-attention.ts`, `src/use-attention.ts`, `src/AttentionPanel.tsx`, `tests/attention.test.ts`, `tests/permission-attention.test.ts` | SSE 연결부 변경은 `src/App.tsx`와 `scripts/verify-attention.js`. 과거 기록·확인 여부와 실행 상태를 구분 |
| 미도입 기능의 추천·우선순위 | [통합 개선 대장](docs/IMPROVEMENT_BACKLOG.md)의 P0~P4와 선행 조건 | `docs/IMPROVEMENT_BACKLOG.json`, `scripts/improvement-backlog.mjs`, 현재 기능은 해당 계약·코드와 대조 | 과거 [10순위 제안](docs/미도입기능_우선순위_도입제안.md)은 첫 구현/당시 순위의 이력. source 대응을 확인하고 제안을 구현 승인으로 쓰지 않음 |
| 설치·실행·빌드 | [README](README.md) `실행` | [package.json](package.json), [vite.config.ts](vite.config.ts) | 실행 실패나 포트·서빙 변경일 때 `server/index.ts` |
| 현재 되는 것·안 되는 것 | [README](README.md) `현재 범위`, `Claude Code 함께 관찰하기`, `Codex 로컬 작업과 Work 구분` | [구현 현황](docs/구현_검증이력_관찰한계.md)의 해당 기능 절 | 검증 근거가 필요하면 그 절에서 가리키는 `output/` 결과만 확인 |
| 제품 범위·새 기능 판단 | [관제 계획](docs/관찰기_확정범위_Claude_휴대폰_로드맵.md) `확정한 범위`~`후속 범위`, [PRODUCT](PRODUCT.md) `Capabilities and Constraints`, `Product Principles` | 해당 기능의 실제 코드 | Claude·휴대폰·실행형 제안은 계획의 해당 로드맵만 추가. 제안 자체를 구현 승인으로 쓰지 않음 |
| 프로젝트·층·외부 worktree 매핑 | [README](README.md) `프로젝트 등록` | [설정](config/projects.json), [registry](server/registry.ts), [수집기](server/collector.ts), [observer 테스트](tests/observer.test.ts) | 세션 누락이면 현황의 `세션이 한 명만 보이고 움직이지 않는 문제` |
| Codex 기록 수집·초기 복구·누락 | [README](README.md) `관찰 방식과 데이터`, `Codex 로컬 작업과 Work 구분` | [collector](server/collector.ts), [tailer](server/tailer.ts), [normalize](server/normalize.ts), [collector 테스트](tests/collector.test.ts), [복구 테스트](tests/codex-recovery.test.ts) | 시작 누락은 현황의 `Codex 시작 기록 누락 복구`; 재연결·중복 설계는 구현 명세 §12 |
| 도구 분류·턴 상태·실패 판정 | [README](README.md) `상태를 읽는 방법`, [레퍼런스](docs/아이소메트릭_화면_공간_행동_기준.md) §5 | [계약](shared/contracts.ts), [normalize](server/normalize.ts), [래퍼 분석](server/codex-wrapper.ts), [래퍼 테스트](tests/codex-wrapper.test.ts), `tests/collector.test.ts` | 다른 제공자까지 바꾸면 `server/claude.ts`; 화면 표시까지 바꾸면 `src/office-state.ts` |
| Claude Code 관찰 | [README](README.md) `Claude Code 함께 관찰하기` | [Claude 어댑터](server/claude.ts), `server/collector.ts`, `shared/contracts.ts`, [Claude 테스트](tests/claude.test.ts) | 훅·실행 제어를 새로 설계할 때만 관제 계획의 Claude 로드맵. 그 절의 미구현 설명은 작성 당시 상태 |
| ChatGPT Work 목록·지원 경계 | [README](README.md) `Codex 로컬 작업과 Work 구분`, `ChatGPT Work 대화 목록` | [Work 목록](server/work.ts), `shared/contracts.ts`, `src/App.tsx`, `src/office-state.ts`, [Work 테스트](tests/work.test.ts) | 목록 갱신이 활동으로 오인되면 [화면 상태 테스트](tests/office-state.test.ts). 목록 메타데이터와 실제 실행 이벤트를 구분 |
| 자료 제목·링크·파일 대상 표시 | [README](README.md) `어떤 자료와 파일을 다루는지 확인` | [대상 추출](server/work-detail.ts), `server/codex-wrapper.ts`, `shared/contracts.ts`, `src/App.tsx`, [대상 테스트](tests/work-detail.test.ts) | 제공자별 누락이면 해당 normalize/Claude 어댑터; 검증 이력은 현황의 `추가 모델 호출 없는 자료와 개발 대상 표시` |
| SQLite·snapshot·SSE·재연결 | [README](README.md) `관찰 방식과 데이터`, [구현 명세](docs/이벤트_복구_실행관리_설계제안.md) §12 | [store](server/store.ts), [HTTP 서버](server/index.ts), `server/collector.ts`, `src/App.tsx`, `src/snapshot-order.ts`, `tests/observer.test.ts`, `tests/snapshot-order.test.ts`, `scripts/verify-snapshot-order.js` | 스키마 변경 시 `shared/contracts.ts`와 저장·복원 호출부를 함께 확인 |
| 사무실·캐릭터·방 이동·모션 | [레퍼런스](docs/아이소메트릭_화면_공간_행동_기준.md) §5~7, [DESIGN](DESIGN.md) `Overview`, `Isometric Office` | [Canvas](src/Office.tsx), [화면 상태](src/office-state.ts), `src/style.css`, `tests/office-state.test.ts` | 실제 이동 검증 이력은 현황의 `실제 세션 기반 이동 검증`과 `실제 화면 후속 검증`; 미술 방향 탐색일 때만 귀여운 사무실 조사 |
| UI·반응형·접근성·색상 | [DESIGN](DESIGN.md)의 변경할 항목: `Typography`, `Layout`, `Components`, `Do's and Don'ts` | [App](src/App.tsx), [CSS](src/style.css), 장면 변경 시 `src/Office.tsx` | 색·크기 변경 시 DESIGN 상단 토큰과 `Functional palette review`도 확인 |
| 상세 시안 실제 반영·에셋 제작 준비 | [반영 실행 계획](docs/design/IMPLEMENTATION_PLAN.md) §2~6, [도구 설치·검증](docs/design/TOOLCHAIN.md) | `scripts/design-tools.lock.json`, `scripts/install-design-tools.ps1`, `scripts/check-design-toolchain.mjs`, `src/Office.tsx`, `src/rooms.ts` | Blender·Firefox는 실행 차단 기록이 있어 파일 설치와 사용 가능 여부를 구분. 앱 본 구현/제작 자산 완성으로 해석하지 않음 |
| HTTP 경계·개인 휴대폰 관제 | [관제 계획](docs/관찰기_확정범위_Claude_휴대폰_로드맵.md) `개인 휴대폰 관제 검토 및 제안 로드맵`의 현재 상태·단계·한계 | `server/index.ts`, `src/App.tsx`, `tests/observer.test.ts` | 원격 접속·PWA는 제안 단계. 실제 기능·권한·기기 검증을 별도 확인 |
| 로컬 LLM과 Codex 실행 분담 | [분담 조사](docs/AI직원_로컬LLM_Codex_분담설계_조사.md) §01, §03~04, §23~24 | 기존 관찰기와 접점이 생기면 `shared/contracts.ts`, `server/collector.ts` | 실행 연동 §12~16, 저장·복구 §21~22, 장비·비용 §18~20 중 필요한 묶음만 추가 |
| 직원 성격·관계·기억·성장 설계 | [페르소나 연구·설계](docs/AI직원_성격_관계_기억_연구설계.md) `읽는 방법`, §01, §22.3 | §04~06 성격 / §07~08 감정·관계 / §09 기억 / §10~11 자발성·성장 중 해당 절 | 저장·출력 §15~16, 업무 연결 §17, 자원 §18, 평가·단계 §20~21. 연구·예시를 구현 완료로 해석하지 않음 |
| 공간 확장·작업 분해·공동 검토 | [공간 확장 제안](docs/공간확장_작업분해_공동검토_GitHub_설계제안.md) §1~2, §12 | 공간 §4~7 / 공동 검토 §8 / Work 연결 §9 / 데이터 §10 중 해당 절 | 레이아웃은 §11, GitHub PR·CI·머지 표현은 §14. 현재 구현과 확장 제안을 구분하고 구현 전 승인 범위 확인 |
| 한도 대기·충전실·오피스 소식 설계 | [공간 확장 제안](docs/공간확장_작업분해_공동검토_GitHub_설계제안.md) §5.1, §7.3, §11.2 | 검토 보류 §8.3 / 추가 기록 §10.1 / 검증 §12 중 해당 절 | 한도 회복 예정·실제 재개·예약 확인을 구분. 설계 문서 자체는 한도 수집이나 자동 재개 실행이 아님 |
| 회사·직원·생활 설정 예시 | [회사 설정집](docs/AI직원_회사_조직_인물_설정집_v1.0.pdf) 목차 p.2와 목표 p.3 | 회사·조직 p.3~9 / 관계·기억 p.10~18 / 직원 프로필 p.19~28 중 필요한 쪽 | 생활·갈등 예시 p.29~33, 로컬 활동·데이터·지침 p.34~38. 가상 설정을 실제 경험·권한으로 쓰지 않음 |

생각·진행 요약은 [계획과 검증](docs/design/THOUGHT_PROGRESS.md) → `server/progress.ts`, `server/normalize.ts`, `server/claude.ts`, `server/store.ts`, `shared/contracts.ts` → `src/ThoughtDetails.tsx`, `src/progress-state.ts` → `tests/progress.test.ts`, `scripts/verify-thought-progress.js` 순으로 확인한다. 공개 진행 설명/제공 요약과 비공개 분석의 제외 경계를 구분한다.

## 3. 문서별 역할과 충돌 판단

처리 말풍선의 고정 위치·클릭 상세·모바일 키보드 이동 검증은 `src/Office.tsx`, `src/App.tsx`, `scripts/verify-status-bubbles.js`를 확인한다. 말풍선은 주변 캐릭터와 무관하게 소유 캐릭터의 월드 좌표에 고정한다. 초록/회색/실패 상태점도 말풍선과 분리한 캐릭터 옆 고정 좌표를 쓰며 `scripts/verify-status-dots.js`로 도구/처리 전환·선택·포즈·주변 이동·모바일을 확인한다. 비공개 분석은 수집하지 않으며 클릭 시 생각·진행 요약으로 이동한다.

도구 사이 요청 처리 표시를 바꿀 때는 `src/office-state.ts`의 `processingState`·`processingMotion`, `tests/office-state.test.ts`, 격리 서버용 `scripts/verify-processing-motion.js`를 함께 확인한다.

시각 검토 자료는 [디자인 시안 통합 목록](docs/design/README.md)에서 찾는다. 기존 캐릭터 비교표 4장과 공간·배치 콘셉트 14장은 `docs/design/` 바로 아래에서 관리한다. [장소별 상세 시안 52종](docs/design/details/README.md)은 `docs/design/details/`에서 이미지·프롬프트·검토 기록·출처 해시를 함께 관리한다. 실제 구현이나 확정 디자인 기준이 아니다. 기존 `output/design`과 생성 도구 폴더는 통합 이전 복사본·백업이다.

문서마다 답하는 질문이 다르다. 파일명·수정 시각·문서 길이만으로 우선순위를 정하지 않는다.

| 자료 | 역할·우선하는 영역 | 기본 읽기 범위·생략 조건 |
| --- | --- | --- |
| [README.md](README.md) | 실행 방법, 현재 사용법과 지원 경계 | 작업 관련 절만. 명령은 `package.json`, 실제 동작은 코드와 대조 |
| [PRODUCT.md](PRODUCT.md) | 짧은 제품 배경·원칙 | 제품 목적을 모를 때 읽음. 상세 범위는 관제 계획으로 확인 |
| [미도입기능_우선순위_도입제안.md](docs/미도입기능_우선순위_도입제안.md) | 미도입 기능의 추천 순서·이유·최소 범위·완료 조건 | §1~2로 현재 기능과 후보 구분, P1은 §3, 조건부 확장은 §4~6. 기능 구현 승인이나 현재 명세가 아님 |
| [DESIGN.md](DESIGN.md) | 현재 디자인 토큰·컴포넌트 규칙 | UI 작업에만 관련 절과 토큰. 시각 방향의 근거는 레퍼런스 §5~7 |
| [docs/README.md](docs/README.md) | 기존 문서 우선순위 안내 | 전체 보고서 일괄 읽기 지시로 해석하지 않고 아래 우선순위 확인에 사용 |
| [관찰기_확정범위_Claude_휴대폰_로드맵.md](docs/관찰기_확정범위_Claude_휴대폰_로드맵.md) | 현재 사용자 결정과 범위. 제품 범위 충돌 시 우선 | 기본 범위와 후속 범위만 먼저. Claude·휴대폰 로드맵은 관련 작업에만 |
| [아이소메트릭_화면_공간_행동_기준.md](docs/아이소메트릭_화면_공간_행동_기준.md) | 밝은 아이소메트릭 화면·방·행동 기준 | §5~7. 외부 레포 비교가 필요할 때만 §9~11 |
| [이벤트_복구_실행관리_설계제안.md](docs/이벤트_복구_실행관리_설계제안.md) | 증거·이벤트·중복·복구 설계 원칙, 향후 실행형 제안 | 이벤트 §6, 복구 §12, 운영 경계 §14. Task/Run/Approval/Scheduler 전체를 현재 범위로 가져오지 않음 |
| [구현_검증이력_관찰한계.md](docs/구현_검증이력_관찰한계.md) | 기능별 구현·검증 이력과 한계 | 증상·기능명으로 해당 절 선택. 날짜·검증 범위를 함께 확인. 문서 위치만으로 최신 여부를 판단하지 않음 |
| [렌더링_실행관리_협업_구조조사.md](docs/렌더링_실행관리_협업_구조조사.md) | 초기 심층 조사·렌더러·맵·실행형 확장 참고 | 렌더링 §4, 협업 §9, worktree §10, 에셋 §12. 현재 구현 수정에는 보통 생략 |
| [공개구현_비교_초기설계_조사.md](docs/공개구현_비교_초기설계_조사.md) | 초기 대안·레포·픽셀 렌더러·자산 조사 | 비교 §3, 렌더러 §10, 자산 §11만 필요할 때. 현재 시각 기준을 덮어쓰지 않음 |
| [동물직원_미니어처사무실_디자인제안.md](docs/동물직원_미니어처사무실_디자인제안.md) | 후속 캐릭터·따뜻한 사무실 개선 제안 | `권장 캐릭터 방향`, `권장 사무실 방향`, `제작 방식과 적용 순서`. 확정 디자인 규칙 아님 |
| [공간확장_작업분해_공동검토_GitHub_설계제안.md](docs/공간확장_작업분해_공동검토_GitHub_설계제안.md) | 공간·작업 분해·공동 검토·Work·GitHub 연동, 충전실·사용량 한도 대기·오피스 소식의 확장 제안 | §1~2와 §12로 범위 파악. 충전실 §5.1, 한도 상태 §7.3, 안내 카드 §11.2, GitHub §14. 구현 완료 문서 아님 |
| [AI직원_로컬LLM_Codex_분담설계_조사.md](docs/AI직원_로컬LLM_Codex_분담설계_조사.md) | 향후 로컬 모델·Codex 분담 조사와 설계 제안 | §01~04로 개념 파악 후 작업별 묶음. 모델 설치·속도·실행 연동 완료의 근거 아님 |
| [AI직원_성격_관계_기억_연구설계.md](docs/AI직원_성격_관계_기억_연구설계.md) | 향후 직원 인격·관계·기억·평가 연구와 설계 제안 | 위 작업 표의 필요한 절만. `연구 확인`·`설계 제안`·`예시` 구분 유지 |
| [사무실_화면콘셉트_3종_모의데이터.html](docs/사무실_화면콘셉트_3종_모의데이터.html) | 초기 화면 콘셉트 HTML | 시각 대안 검토에만. 실제 앱·실제 활동 검증 근거로 사용하지 않음 |
| [AI직원_회사_조직_인물_설정집_v1.0.pdf](docs/AI직원_회사_조직_인물_설정집_v1.0.pdf) | AI 직원 회사 설정집: YBH Works의 회사 문화·가상 직원 10명·관계·기억·생활·데이터 예시 | 42쪽. 목차 p.2에서 필요한 쪽 선택. 기술 연구 보고서와 구분하며 가상 경력·수치를 실측으로 해석하지 않음 |

**충돌 시:** 현재 사용자 지시와 적용 지침을 우선한다. 제품 범위는 관제 계획, 시각 방향은 레퍼런스, 현재 타입·API·실행 방법은 실제 코드·설정과 루트 README를 기준으로 한다. 검증 이력은 그 당시 확인한 범위이며 현재 서버 가동·현재 테스트 통과의 증거가 아니다. 제안과 구현이 다르면 차이를 보고하고 승인된 범위를 임의로 넓히지 않는다.

확인된 시점 차이: 관제 계획의 Claude 로드맵에는 어댑터 미구현 설명이 있지만 현재 README와 `server/claude.ts`에는 JSONL 관찰 구현이 있다. Work 역시 실행 이벤트 미지원과 `server/work.ts`의 대화 목록 조회를 구분해야 한다.

## 4. 코드·설정·검증 자료 지도

| 경로 | 찾을 내용 | 읽을 단위 |
| --- | --- | --- |
| `server/` | 제공자별 입력 → 정규화·상태 → 저장 → HTTP/SSE | 작업 표의 모듈과 직접 호출·참조하는 계약부터 |
| [shared/contracts.ts](shared/contracts.ts) | Activity, Phase, Observation, Session, Snapshot 등 현재 공통 타입 | 변경 대상 타입과 생산·소비 경로 |
| `src/` | `App.tsx` 탐색·상세·SSE, `Office.tsx` Canvas, `office-state.ts` 표시·모션, `style.css` 스타일 | 수정 대상 화면·상태 함수부터 |
| [config/projects.json](config/projects.json) | 프로젝트 경로·층·관찰 설정 | Work 연결은 README의 `ChatGPT Work 대화 목록`과 `server/config.ts`; 사용자 로컬 설정으로 분리 |
| `tests/` | 모듈별 회귀 사례 | 관련 테스트부터. 전체 검증 명령은 `package.json`과 README |
| [scripts/inspect-runtime.mjs](scripts/inspect-runtime.mjs) | 로컬 rollout 표본의 형식·키 점검 | 이벤트 형식 진단이 필요할 때만 스크립트 내용을 먼저 확인 |
| [scripts/observe-live.mjs](scripts/observe-live.mjs) | 기존 검증 세션의 snapshot 관측 | `output/live-probe/session.json`에 의존하는 과거 검증 보조 스크립트 |
| [scripts/live-probe.mjs](scripts/live-probe.mjs) | 실제 Codex 실행·재개를 만드는 검증 | 실행 전 권한·작업 경로·비용 확인 필요. 일반 문서 확인이나 기본 테스트로 실행하지 않음 |
| [scripts/office-server.ps1](scripts/office-server.ps1) | 이 checkout의 운영 서버 `start`·`stop`·`restart`·`status`(Windows PowerShell 5.1). 명령 처리와 흐름(서버 기동·종료 단계, 로그 순환, job 밖 분리 실행, 런처 기록 `output/office-server.launcher.json` 쓰기). 프로세스·포트·상태 판정은 `office-server-lib.ps1`. 종료 코드 0/1/2/3 | 서버 기동·종료 동작을 바꾸거나 서버 실행 여부를 확인할 때(`status`). README '운영 서버 시작·종료'와 함께 |
| [scripts/office-server-lib.ps1](scripts/office-server-lib.ps1) | `office-server.ps1`이 dot-source하는 판정 라이브러리. 상위 런처 판정(`Get-LauncherKind`)·서버 트리·포트 소유 PID·런처 기록 신원 확인(`Get-LiveLauncher`)·상태 계산·job 판정. 회귀 테스트 `tests/office-server-script.test.ts`(Windows 전용)가 이 파일을 직접 불러 검증 | 서버·런처 프로세스 판정 규칙을 바꿀 때. 명령 처리·흐름은 `office-server.ps1` |
| [scripts/server-start.cmd](scripts/server-start.cmd) | 탐색기 더블클릭용 래퍼. `office-server.ps1 start` 호출. ASCII 전용, `/nopause`로 마지막 대기 생략 | 사용자가 서버를 켜는 경로를 확인할 때 |
| [scripts/server-stop.cmd](scripts/server-stop.cmd) | 탐색기 더블클릭용 래퍼. `office-server.ps1 stop` 호출. ASCII 전용, `/nopause` 지원 | 사용자가 서버를 끄는 경로를 확인할 때 |
| `output/` | 기능별 JSON·스크린샷 등 로컬 검증 증거, Git 제외 | 구현 현황이 지목한 결과만. 다른 checkout에는 없을 수 있음 |
| `.office/` | 관찰 SQLite 등 런타임 데이터, Git 제외 | 저장·복구 진단 때만. 일반 자료 탐색 대상에서 제외 |
| `.impeccable/` | 디자인 도구 설정·sidecar | 디자인 도구·토큰 정합성 작업에만 |
| `.claude/settings.local.json` | 로컬 도구 설정 | 해당 설정 자체를 다룰 때만. 프로젝트 공통 기준으로 일반화하지 않음 |

`node_modules/`, `dist/`, `yarn.lock`, `.git/`, `.playwright-cli/`는 일반 자료 읽기에서 제외한다. 의존성·빌드 산출물·Git 이력·브라우저 진단 자체가 작업 대상일 때만 필요한 파일을 확인한다.

## 5. 검색·인계·유지 규칙

2026-10-27 실제 모바일 UI는 [구현·검증](docs/design/mobile-runtime/README.md) → `src/App.tsx`·`src/mobile/DESIGN.md` → `src/mobile/` → `tests/mobile-state.test.ts`·`scripts/verify-mobile-runtime*.js`·`verify-mobile-pending.js` 순으로 확인한다. 앱 루트에서 실제 snapshot/SSE를 사용한다. 운영 서버 재시작·실기기 접속 완료와 구분한다. 이전 에셋 제작·합성 시안은 [에셋 결과](docs/design/MOBILE_ASSETS.md) → `assets/design-source/mobile-v1/manifest.json`·`public/office-assets/mobile-v1/catalog.json` → `src/mobile-proof/` 순으로 확인한다.
실제 에셋 기반 **연결된 사무실 구현 시안**은 [실행 가능한 시안](docs/design/office-proposal/README.md) → `src/proposal/layout.ts`·`scene.ts`·`assets.ts` → `src/office-proposal.tsx` → `tests/office-proposal.test.ts`·`scripts/verify-office-proposal.mjs` 순으로 확인한다. 오프라인 `preview.html`, 전체 층·12개 방·38개 경로와 합성 이동 예시이며 운영 관측 화면 반영과 구분한다.

방별 시안의 최신 수정본은 [독립 가구·착석·접근 경로 v2](docs/design/room-studies-v2/README.md) → `scripts/room-studies-v2-layout.ts`·`room-studies-v2-scene.ts` → `tests/room-studies.test.ts`·`scripts/verify-room-studies-v2.mjs` 순으로 확인한다. 새 에셋 5종과 12개 방의 36장, 38개 작업점 제안이다. 선언된 점유 영역의 경로 검사와 실제 앱의 물리/예약 통합을 구분한다.

2026-10-26 실제 에셋 기반 방별 재설계 시안은 [12개 방 배치 시안](docs/design/room-studies/README.md) → `docs/design/room-studies/layout.json` → `scripts/room-studies-scene.ts`·`scripts/render-room-studies.mjs` 순으로 확인한다. 배포 PNG 28종을 합성한 가구/직원 비교 24장이며 현재 앱의 방 좌표·좌석·충돌·이동 계약을 변경하지 않는다.

2026-10-26 전체 층 시안 구현은 [연결형 전체 층](docs/design/CONNECTED_FLOOR.md) → `src/office/floor-plan.ts`·`layout.ts`·`architecture.ts` → `Office.tsx`·`sprites.ts` 순으로 확인한다. #53 공통 API와 서버실/검증 평면을 먼저 조율·통합했다. 경로/가림은 `tests/floor-layout.test.ts`·`tests/scene-compositing.test.ts`, 격리 App 검사는 `scripts/verify-connected-floor.js`를 따른다. 원본 후보의 생성 완료와 실제 등록 결과를 구분한다.

2026-10-26 연결형 플로어 추가 에셋은 [제작 기록](docs/design/FLOOR_ASSETS.md) → [밝은/어두운 배경 갤러리](docs/design/FLOOR_ASSET_GALLERY.html) → `assets/design-source/floor-v4/manifest.json` 순으로 확인한다. 별도 원본 13종이며 외곽 알파·이음매·좌석/충돌 보정 전 후보다. 현재 앱 반영·시안 평면 재현 완료로 해석하지 않는다. 재현/파일 검사는 `scripts/prepare-floor-assets.mjs`, `scripts/verify-floor-assets.mjs`를 따른다.

전체 디자인의 현재 원본·정원은 [공통 공간 계약](docs/CURRENT_CONTRACT.md)을 따른다. [초기12방·16종 구현 결과](docs/design/FULL_OFFICE.md)의 대표 작업석·두 명 보행·시험 수는 2026-10-25 단계다. 현재 접점과 모바일은 후속 contact-surfaces/mobile-room-interactions 계약을 확인하며 모든 장식 의자·군중 동시 보행·3D 리그 완료를 뜻하지 않는다.

실제 관측 화면의 자료실·고양이/강아지/곰/토끼 적용은 [실제 적용 결과](docs/design/LIBRARY_RUNTIME.md) → `src/Office.tsx`·`src/office/runtime.ts`·`sprites.ts` → `tests/library-runtime.test.ts`·`scripts/verify-library-runtime.js` 순으로 확인한다. 서 있는 포즈 적용이며 범용 착석·보행 프레임 완료와 구분한다.

이전 캐릭터·공간·가구 사용 소규모 구현은 [검증실 결과](docs/design/ASSET_LAB.md) → `src/office/` → `src/asset-lab/` → `tests/office-assets.test.ts`·`scripts/verify-asset-lab.js` 순으로 확인한다. 검증실 자체를 실제 관측 화면 적용이나 범용 착석 완료로 해석하지 않는다.

첫 두 공간 제작 이미지: [에셋 안내](docs/design/ASSETS.md) → [갤러리](docs/design/ASSET_GALLERY.html) → `assets/design-source/manifest.json`·`reviews.json` → `public/office-assets/v1/catalog.json` 순으로 확인한다. 정적 키 포즈 후보이며 연속 애니메이션·장면 가림 검증과 구분한다.

2026-10-25 P3 보완 확인 경로: 보드 UTF-8 상한·형식 문자 정리·no-op 알림·이력 제외 표시는 `server/board.ts`, `shared/contracts.ts`, `src/TaskBoard.tsx`, `src/board-api.ts`, `tests/board.test.ts`, `tests/http.test.ts`; 실제 폼의 POST 본문·동시 편집·이력 표시는 `scripts/verify-p3-editing.js`; 저장 응답 후 목록 갱신 실패·중복 재시도 방지는 `scripts/verify-board-save-refresh.js`; 순차 유지보수는 `server/maintenance.ts`, `server/store.ts`, `tests/maintenance.test.ts`; Work 로컬 설정은 `server/config.ts`, `scripts/migrate-work-config.mjs`, `tests/config.test.ts`; 카탈로그 읽기 격리·예산은 `server/work.ts`, `server/work-reader.mjs`, `tests/work.test.ts`; 래퍼 예산은 `server/codex-wrapper.ts`, `tests/codex-wrapper.test.ts`; 실제 HMR 바인딩 검증은 `tests/vite.test.ts`를 확인한다.

2026-10-25 안정성 보완 확인 경로: Work 이전 데이터 정리·기동 실패는 `server/store.ts`, `server/collector.ts`, `tests/work.test.ts`; 레코드 저장 재시도·건너뛰기는 `tests/collector.test.ts`; SSE 클라이언트별 실패 격리는 `tests/http.test.ts`; Work 마지막 정상 목록·갱신 실패 표시는 README의 `ChatGPT Work 대화 목록`, `server/work.ts`, `server/collector.ts`, `shared/contracts.ts`, `src/App.tsx`, `tests/work.test.ts`를 확인한다. `office_maintenance_pending`은 미완료 바이트 정리만 표시하며 관측 이벤트·Work 제목을 저장하지 않는다.

PowerShell의 경로 glob 대신 rg의 파일 필터를 사용한다.

```powershell
# 전체 본문 대신 제목과 관련 위치부터 찾기
rg -n '^#{1,4} ' docs -g '*.md'
rg -n 'SSE|재연결|중복' docs/구현_검증이력_관찰한계.md server/store.ts server/index.ts
rg -n 'readWorkCatalog|normalizeClaude|wrapperActivity' server tests
```

- 위 검색은 후보 위치를 고르는 용도다. 실제 판단 전에는 해당 절·함수의 조건과 예외까지 읽는다.
- 외부 링크는 조사 당시 출처다. 현재 버전·가격·정책·호환성 판단이 필요할 때만 공식 원문을 새로 확인한다.
- 새 문서·모듈 추가, 문서 제목·절 변경, 제안의 승인·구현 전환 시 해당 작업 행과 자료 역할을 함께 갱신한다.
- docs 파일 추가·이동·삭제 또는 역할 변경 시 [관리 대장](docs/DOCUMENT_REGISTER.md)과 `scripts/docs-register.mjs`의 분류를 함께 갱신하고 `node scripts/docs-register.mjs --check`로 누락을 검사한다. 전체 파일 목록은 대장에 유지하고 이 인덱스에는 읽기 경로를 유지한다.
- 파일명이나 섹션이 없으면 추측하지 말고 `rg --files`와 제목 검색으로 위치를 확인한다.
- 인계 예: `작업: Work 표시 수정 / 읽음: README의 Work 구분, server/work.ts, tests/work.test.ts / 확인: 목록 메타데이터만 제공 / 미확인: 실제 실행 이벤트 / 확장 조건: 실행 이벤트 연결 요청 시 별도 계약 검토`.


## 공간 확장 구현 — 2026-10-21

사용자가 v2 공간 확장 보고서를 읽고 진행하도록 요청하여, 실험실·검사실 → 수동 작업 카드 → 버전별 검토 의뢰함/공동 미팅룸 → 제작 스튜디오를 구현했다. 통합된 [공간 확장 제안](docs/공간확장_작업분해_공동검토_GitHub_설계제안.md)의 향후 실행형·자동 이벤트 연결·인격 기능까지 구현한 것은 아니다.

최소 읽기: README의 `공간 확장과 수동 작업 보드` → `shared/contracts.ts`의 WorkStage/OfficeTask/Collaboration → `server/board.ts`, `server/store.ts`, `server/index.ts` → `src/rooms.ts`, `src/Office.tsx`, `src/TaskBoard.tsx`, `src/App.tsx` → `tests/expansion.test.ts`. 명령 목적 추출 변경 때는 `server/work-detail.ts`, `server/normalize.ts`도 확인한다. 실제 검증은 `docs/구현_검증이력_관찰한계.md`의 `공간 확장·수동 작업·검토 인계`를 참조한다.

동시 편집 초안 보존·충돌 검증은 `scripts/verify-board-editing.js`를 참조한다. README의 실행 방법에 따라 4312 포트와 별도의 빈 DB를 사용하며, 두 탭의 SSE 변경·삭제 및 저장 직전 409를 확인한다. 산출물 삭제 후 기존 연결 종료의 회귀 사례는 `tests/expansion.test.ts`에 있다.

2026-10-28 모바일 연결 갱신·생각/대기 자리는 [구현·에셋·검증](docs/design/mobile-waiting/README.md) → `src/App.tsx`·`src/mobile/WaitingPortrait.tsx`·`MobileOffice.tsx`·`state.ts` → `tests/mobile-waiting.test.ts`·`scripts/verify-mobile-waiting*.js` 순으로 확인한다. 작업 위치 미확인 표시와 실제 방/휴식/내부 추론을 구분하며, 연결 버튼은 서버 재시작이 아닌 snapshot/SSE 교체다.

2026-10-28 모바일 카드 상단 정렬·가로 필터 접기는 [보완·검증 결과](docs/design/mobile-layout-fix/README.md) → `src/mobile/MobileOffice.tsx`·`use-mobile.ts`·`style.css` → `scripts/verify-mobile-layout-fix.js` 순으로 확인한다. 세로 입력·회전/재활성화 상태 보존과 740/568 가로 본문 노출을 포함한다.

## 보존 연구 원문 3개 — 2026-10-29

사용자 요청으로 미추적 연구 문서 3개를 원문 그대로 보존했다. 현재 구현·확정 요구사항·검증 완료 기록의 기준은 기존 문서와 코드이며, 아래 자료는 과거 연구·설계 제안이다. 원문에 있는 출처·모델·수치의 최신성을 이번 보존 작업에서 재검증하지 않았다.

- 공개 가상 사무실·관제 도구 비교: [AI 에이전트 사무실 참고자료 원문](docs/YBH_Company_AI_Agent_Office_Research.md) §1~4. 현재 코드 대응과 검증한 외부 근거는 기존 [웹 조사·통합 로드맵](docs/에이전트세션_가상사무실_웹조사_통합로드맵.md)을 먼저 읽는다.
- 장기 기술 설계: [통합 기술 연구 원문](docs/YBH_Company_Integrated_Research_2026-10-28.md) §1~2로 범위를 확인한 뒤 관측·렌더링·협업·인지·기억·관계·사회·로컬 모델·평가 중 필요한 절만 읽는다. 전체 로드맵을 구현 승인으로 취급하지 않는다.
- 초기 기획 이력: [초기 조사·기획 통합 원문](docs/YBH_Company_Pre10_Research_2026-10-28.md) §1~2에서 시점·역할을 확인하고 관련 주제만 읽는다. 과거 문서명은 현재 경로의 존재를 보장하지 않는다.

U008 full-v3 bounded legacy import: [scope and unknowns](docs/ARTIFACT_PROVENANCE.md#full-v3-bounded-legacy-import), with 108 preserved files and 28 unresolved native names.

U008 root design-source legacy import: [bounded scope and unknown originals](docs/ARTIFACT_PROVENANCE.md#root-design-source-bounded-legacy-import).

U008 floor-v4 historical review exports and current bounded inventory: [scope and remaining unknowns](docs/ARTIFACT_PROVENANCE.md#floor-v4-existing-review-export-supplement).

U008 mobile-v1 record extracted independently from Draft #167: [preserved history, bounded coverage and remaining unknowns](docs/ARTIFACT_PROVENANCE.md#independent-mobile-v1-legacy-extraction).

U008 unresolved originals/proof: [bounded classification and user decisions](docs/ARTIFACT_PROVENANCE.md#unresolved-reference-classification).

U012 기록상 직접 부모·자식 관계의 범위·제한 하위 목록 펼침/접기와 PC/모바일 선택은 [관계 조회 계약](docs/design/SESSION_RELATIONS.md) → src/session-relations.ts·SessionRelations.tsx → tests/session-relations.test.ts·session-relations-view.test.ts 순서로 확인한다.

U026의 수동 선행 상태·연결 미확인과 revision 범위는 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md) → src/task-dependencies.ts·TaskDependencyPreview.tsx를 따른다. 실제 완료·실행 허가는 판정하지 않는다. 수동 미완료·미확인 직접 선행만 최대20개 표시하는 보기 또한 이 계약을 따른다.

U019의 허용5문서 제목·분류 로컬 CLI와 공개/미완료 경계는 [로컬 문서 검색](docs/design/LOCAL_DOC_SEARCH.md) → scripts/doc-search.mjs·doc-search.test.mjs를 따른다. 노트/API/UI/원격 공개는 확장하지 않는다.

U014의 파일 대상 표시/사건 checkout/구간 미확인과 겹침 미평가 경계는 [파일 식별 한계](docs/design/FILE_IDENTITY_LIMITS.md) → src/file-identity-diagnostic.ts·FileIdentityDiagnostic.tsx를 따른다.

U015 선택 세션→명시적 수동 카드 연결과 한계는 [수동 카드 연결](docs/design/SESSION_TASK_LINKS.md)을 따른다.

U018 현재 탭의 프로젝트 핀과 연결/범위 무효화는 [프로젝트 핀](docs/design/PROJECT_PINS.md)을 따른다. 지속 저장·머신 식별은 포함하지 않는다. 현재 표시 패널의 핀 후보 이름·ID 검색도 이 계약을 따르며 현재 프로젝트 필터나 핀을 자동 변경하지 않는다.

U017 기존 프로젝트/세션 검색 제어·표시된 작업 보드/보관 주의 사건 영역의 비모달 초점 진입점은 [탐색·키보드 도움](docs/design/NAVIGATION_HELP.md)을 따른다. 자동 선택·실행·전역 호출은 포함하지 않는다.

U021 선택 과거 근거의 수동 단계 검토·처음/마지막·숫자 위치·선택 사본 실패 표식 명시 이동은 [고정 사본·무효화 계약](docs/design/HISTORY_REVIEW.md)을 따른다. 실제 세션 재생·새 export는 미완료다. U022의 같은 고정 사본 두 세션 ID 묶음별 결과 건수도 이 계약을 따르며 실제 세션 동일성·공정한 비교·성공률을 인증하지 않는다.

U020 공개 진행 요약의 턴 표시는 [보관 ID 대조](docs/design/THOUGHT_PROGRESS.md)의 일치/다름/미확인을 따른다. 시각으로 귀속·현재 상태를 추정하지 않는다.

U009 고정 seed 회복 시험의 main 독립 범위·직렬 명령·실패 seed/DB 보존은 [통합 기준](docs/design/PRIORITY_RELEASE.md)의 2026-11-02 독립 범위 절 → tests/p0-seeded-recovery.test.ts를 따른다. 미병합 #167 runner·전체 수용/운영 반영은 포함하지 않는다.

U009/U023의 UTF-8 크기 제한 페이지·동시 수신 anchor·새 조회의 정정/논리 삭제 검증은 [이력 조회 경계](docs/design/HISTORY_HANDOFF.md)의 핵심 불변 검증 절 → tests/history-page-invariants.test.ts를 따른다. 실제 보관 정책·물리 삭제·전체 수용과 구분한다.

U009/U020 공급자 형식 로그의 호출 ID 격리·부분 기록/저장 실패·재시작·History/인계 검증은 [공개 진행/턴 계약](docs/design/THOUGHT_PROGRESS.md)의 공급자 회복 검증 절 → tests/provider-history-recovery.test.ts를 따른다. 고정 합성 schema이며 실제 공급자 호출·전체 수용과 구분한다.

U009 합성 로그 수집 중 임시 SQLite의 실제 writer lock·6회 대기·동일 수집기/controlled 재시작 복구는 [통합 검증 기준](docs/design/PRIORITY_RELEASE.md)의 SQLite 경합 절 → tests/collector-sqlite-contention.test.ts를 따른다. 합성 예외·실제 물리 장애·전체 수용을 구분한다.

U009 시험 소유 Node 자식의 committed/열린 transaction 강제 종료·SQLite 복구와 crash-copy 보존은 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 독립 종료 시험 절 및 tests/owned-process-recovery.test.ts·tests/fixtures/owned-sqlite-worker.ts를 따른다. #167 전체 gate·실제 장치 장애·장시간 수용은 별개다.

U009 Codex/Claude 합성 소스 축소·동일 inode/head/크기 재작성 후 투영/최초 근거·History/인계 보존은 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 소스 회복 절과 tests/collector-source-rewrite.test.ts를 따른다. 실제 rotation·장애·전체 수용은 별개다.

U009/U010 실제 Collector·임시 DB→격리 loopback HTTP/gateway의 identity/gzip/Brotli 재접속·503 주입·History/인계 보존은 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 HTTP/SSE 회복 절과 tests/collector-http-reconnect.test.ts를 따른다. 외부 인증·실제 망 장애·전체 수용은 별개다.

U009 임시 SQLite page quota의 native SQLITE_FULL 재시도·한도 해제 복구와 자동 rollback 뒤 원래 오류 보존 수정은 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 용량 한도 절, tests/collector-sqlite-capacity.test.ts 및 server/store.ts를 따른다. 실제 디스크 장애·전체 수용은 별개다.

U002/U009 지원 Hook3조합의 native SQLite writer 잠금 중 큐 바이트/ack/최초 근거 보존과 재전달·재시작·선택 인계는 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 Hook 저장 회복 절 및 tests/collector-hook-storage.test.ts를 따른다. 실제 등록·알림·전체 수용은 별개다.

U009 수동 보드의 revision 검사/저장 사이 peer 변경 유실 방지와 기존409·캐시 불변은 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 원자 저장 절, tests/board-write-interleaving.test.ts 및 server/board.ts·store.ts를 따른다. 협조적 교차 실행 표본이며 실제 병렬 부하·전체 수용은 별개다.

U009 디렉터리 native 페이지 한도/rollback·손상 revision 거절과 기존 수동 노트의 저장 실패/수정/논리 삭제·검색/선택 불변은 [우선 검증 범위](docs/design/PRIORITY_RELEASE.md)의 디렉터리 회복 절, tests/directory-storage-recovery.test.ts 및 server/directory.ts를 따른다. 실제 장애·문서 공개·전체 수용은 별개다.

U009 수동 노트 저장 완료 뒤 응답 reset/부분 유실·명시적 재조회 회복 검증은 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md)의 HTTP 응답 유실 절과 tests/directory-response-recovery.test.ts를 따른다.

U009 수동 노트 writer 잠금·동료 commit/rollback 뒤 HTTP 수정/논리 삭제 회복 검증은 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md)의 writer 잠금 절과 tests/directory-contention-recovery.test.ts를 따른다.

U009/U026 수동 선행 완료/되돌림 commit 뒤 응답 reset/부분 유실과 명시적 snapshot 재조회 회복은 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md)의 수동 선행 응답 유실 절과 tests/board-response-recovery.test.ts를 따른다.

U009/U013/U026 검토 전달 저장 직전 동료의 수동 산출물 ID/버전 변경·제거와 오래된 이력 거절은 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md)의 수동 검토 표기 경쟁 절과 tests/review-version-race.test.ts를 따른다.

U009/U026 개별 수동 카드·검토 revision의 누락/손상/증분 초과 거절과 원본 보존은 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md)의 개별 기록 revision 절과 server/board.ts·tests/board-record-revisions.test.ts를 따른다.

U009/U023 수동 인계 이력의 문자열 연결·미확인 누락 수 정규화·안전 합산 초과 방지는 [통합 기준과 검증](docs/design/PRIORITY_RELEASE.md)의 누락 수 무결성 절과 server/board.ts·tests/board-history-omission.test.ts를 따른다.

- 수동 인계 보관 수의 유효 숫자·미확인 표시 경계: [우선순위 릴리스 범위](docs/design/PRIORITY_RELEASE.md#u023-수동-인계-보관-수-표시-경계).

- Hook commit 뒤 큐 확인 전 합성 실패와 재시도·재시작 6조합: [제한 회복 시험](docs/design/PRIORITY_RELEASE.md#u002u009-hook-commit-뒤-큐-확인-전-실패의-제한-회복-시험).

- 모호한 수동 보드 ID로 인한 교체·삭제 방지: [U009/U026 원본 보존](docs/design/PRIORITY_RELEASE.md#u009u026-모호한-수동-보드-id의-원본-보존).

- 직원·노트·세션 연결의 중복 식별자 변경 거절과 원본 보존: [U009/U019 범위](docs/design/PRIORITY_RELEASE.md#u009u019-직원노트-저장소-식별자-원본-보존).

- 기존 수동 검토 연결의 프로젝트·산출물 표기 자동 대체 방지: [U009/U013/U026 근거 보존](docs/design/PRIORITY_RELEASE.md#u009u013u026-기존-수동-검토-근거의-자동-대체-방지).

- 중복·손상 직원 연결의 첫 프로필 선택과 stale 표시 방지: [U009 읽기 근거](docs/design/PRIORITY_RELEASE.md#u009-수동-프로필-읽기-근거의-모호성-차단).

- 노트 검색·선택 확인의 중복 식별자/손상 버전 차단: [U009/U019 검색 근거 보호](docs/design/PRIORITY_RELEASE.md#u009u019-노트-검색선택-근거-식별자-보호).

- 손상된 직원·노트 수신 자료의 관리 화면 중단 방지와 초안/검색 범위 보존: [U009 표시 보호](docs/design/PRIORITY_RELEASE.md#u009-직원노트-수신-자료의-렌더링-보호).

U009 수동 직원·노트 응답의 표시 안전성 확인·불확실 저장 보존은 [통합 검증 계약](docs/design/PRIORITY_RELEASE.md)의 수신 응답 절과 `src/directory-state.ts`·`src/use-directory.ts`·`tests/directory-receipt.test.ts`를 따른다.

U009 저장 응답의 generation/revision 대응과 기존 연결 no-op 호환은 [통합 검증 계약](docs/design/PRIORITY_RELEASE.md)의 응답 버전 절, `src/directory-state.ts`·`src/use-directory.ts`·`tests/directory-version-receipt.test.ts`를 따른다.

U009/U023 History 수신 페이지의 숫자·부분성 합산 경계는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 coverage 절, `src/history-page.ts`·`src/use-history-handoff.ts`·`tests/history-coverage-receipt.test.ts`를 따른다.

U009 History 수신 표시 형태·헤더/근거 식별자 검사와 손상 응답 보존은 [History 계약](docs/design/HISTORY_HANDOFF.md)의 표시 수신 경계 절, `src/history-page.ts`·`tests/history-display-receipt.test.ts`를 따른다.

U010/U021 인계 v2 JSON의 명시적 출력 필드와 추가 필드 제외는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 인계 출력 allowlist 절, `shared/history.ts`·`tests/handoff-export-allowlist.test.ts`를 따른다.

U009 새 카드 초안의 응답 유실 뒤 중복 재시도 방지는 [통합 검증 계약](docs/design/PRIORITY_RELEASE.md)의 새 카드 재시도 절, `src/TaskBoard.tsx`·`scripts/board-create-retry-fixture.ts`·`scripts/verify-board-create-retry.js`를 따른다.

U009 보드 저장 응답의 revision 대응과 초안 보존은 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 수동 보드 저장 응답 절 및 src/board-api.ts · tests/board-receipt.test.ts · scripts/verify-board-receipt.js를 참조한다.

U009 검토 연결 생성의 응답 유실 뒤 재시도·새 초안 정책은 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 검토 연결 생성 절 및 src/TaskBoard.tsx · scripts/board-link-retry-fixture.ts · scripts/verify-link-create-retry.js를 참조한다.

U009 별도 소유 writer 두 프로세스의 보드 CAS·명시적 재시도 검증은 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 소유 두 프로세스 절 및 tests/board-multiprocess.test.ts · tests/fixtures/board-writer.worker.ts를 참조한다.

U009 노트 생성/수정 commit 경계의 소유 자식 종료·재개 검증은 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 노트 writer 소유 자식 절 및 tests/directory-owned-recovery.test.ts · tests/fixtures/directory-owned-worker.ts를 참조한다.

U020 Codex 호출 ID의 비문자열 문자열화·충돌 방지는 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 Codex 호출 ID 절 및 server/normalize.ts · tests/codex-tool-identity.test.ts를 참조한다.

U020 상속 이름 도구 ID의 자체 key 저장·대응과 잘못된 activity 방지는 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 pending 도구 ID 절 및 server/normalize.ts · server/collector.ts · tests/tool-own-keys.test.ts를 참조한다.

U020 native item의 정확한 status/exit_code 결과와 미확인 구분은 [우선 출시 범위](docs/design/PRIORITY_RELEASE.md)의 native item 결과 절 및 server/normalize.ts · tests/item-outcome-evidence.test.ts를 참조한다.

U009 독립 노트 writer 프로세스의 같은 revision 경쟁·명시적 재시도와 제한은 [우선 도입 설계](docs/design/PRIORITY_RELEASE.md)의 해당 절을 따른다.

U002/U009 Hook commit 후 큐 ACK 전 시험 소유 collector 종료·재시작 검증과 제한은 [우선 도입 설계](docs/design/PRIORITY_RELEASE.md)의 해당 절을 따른다.

U009/U020/U023 History의 손상·누락 historical 플래그 제외와 원본 보존·페이지 검증은 [History·인계 계약](docs/design/HISTORY_HANDOFF.md)의 저장 출처 플래그 절을 따른다.

U009/U023 손상된 저장 사건 시각의 행 단위 제외·구형 바이트 보존·페이지 수신 회귀는 [History·인계 계약](docs/design/HISTORY_HANDOFF.md)의 사건 시각 형태 절을 따른다.

U009/U015/U026 수동 담당 카드의 정체성·revision·단계 투영과 관측 상태 불변은 [우선 도입 설계](docs/design/PRIORITY_RELEASE.md)의 유일한 담당 근거 절을 따른다.

U009 보드 저장 성공 응답의 중첩 표시 형태·초안 보존·PC/모바일 합성 응답 검증은 [우선 도입 설계](docs/design/PRIORITY_RELEASE.md)의 보드 저장 응답 절을 따른다.

U020 Codex 비객체 인자의 호출 누락 방지·명시 호출 보존과 합성 수집기 회귀는 [우선 도입 설계](docs/design/PRIORITY_RELEASE.md)의 인자 컨테이너 절을 따른다.

U020 native parsed_cmd 손상 목록의 명령 대체·호출/결과 보존과 합성 회귀는 [우선 도입 설계](docs/design/PRIORITY_RELEASE.md)의 native parsed_cmd 절을 따른다.

U002/U009 Hook 수신 시각의 문자열 타입·기존 거절 정책·합성 재시작/인계 회귀는 [Hooks 관찰 계약](docs/design/HOOK_OBSERVER.md)의 수신 시각 절을 따른다.

U009 Hook 큐의 파일 I/O 오류 보존·Windows 시험 소유 공유 잠금·JSONL 지속/재시작 회귀는 [Hooks 관찰 계약](docs/design/HOOK_OBSERVER.md)의 파일 읽기 오류 절을 따른다.

U009 실제 Windows Hook ACK 삭제 거절의 commit/재개/중복 불변 시험은 [Hooks 관찰 계약](docs/design/HOOK_OBSERVER.md)의 ACK 삭제 거절 절을 따른다.

U009 같은 Hook packet을 읽은 독립 두 수신기의 저장·ACK 경쟁과 재개 근거는 [Hooks 관찰 계약](docs/design/HOOK_OBSERVER.md)의 두 수신기 경쟁 절을 따른다.

U020 Claude 배열/숫자 시각의 사건·프로젝트 라우팅 오채택 방지는 [진행 근거 계약](docs/design/THOUGHT_PROGRESS.md)의 timestamp type evidence와 tests/claude-time-types.test.ts를 참고한다. 실제 시각·공급자 진위나 전체 수용을 인증하지 않는다.

U009 complete-JSONL UTF-8 validation, byte-offset/retry and Codex/Claude recovery limits: [priority and regression scope](docs/design/PRIORITY_RELEASE.md), tests/jsonl-utf8-integrity.test.ts. Raw source files and existing DBs are preserved.

U009/U004 JSONL metadata I/O denial, fixed health diagnostics and owned Windows recovery samples: [observer health](docs/design/OBSERVER_HEALTH.md), tests/jsonl-read-recovery.test.ts. No DB repair or operating setting change.

U020 Codex folder-routing timestamp type boundary for turn_context and thread_settings_applied: [progress/evidence contract](docs/design/THOUGHT_PROGRESS.md), tests/codex-routing-time-types.test.ts. Existing event-time fallback and DB data are unchanged.

U009/U010 Hook stdin·큐의 손상 UTF-8 거절과 정상 문자·I/O 재시도 경계는 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 UTF-8 절과 `tests/hook-utf8-integrity.test.ts`에서 확인한다. 합성 표본이며 실제 runtime·장애·전체 수용을 대신하지 않는다.

U024/U009 Codex 사용량·한도 메타데이터의 문자열 시각 근거와 이전 표본 보존·일반 사건 fallback 경계는 [사용량 계약](docs/design/USAGE_EVIDENCE.md)의 문자열 시각 절과 `tests/usage-time-types.test.ts`에서 확인한다.

U009/U004 손상 Hook packet의 실제 Windows 삭제 거절·pending·혼합 큐 회복 경계는 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 형식 손상 삭제 절과 `tests/hook-reject-ack-sharing.test.ts`에서 확인한다. 전체 I/O·실제 장애 수용을 대신하지 않는다.

U009/U004 Hook packet 읽기 I/O 실패 뒤 정상 큐 진행·보존 경계는 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 읽기 불가 packet 절과 `tests/hook-read-progress.test.ts`에서 확인한다. 실제 Windows 공유 거절의 제한 표본이다.

U009/U004 commit 후 Hook ACK 삭제 거절의 배치 진행과 append 실패 중단 경계는 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 commit 후 ACK 절과 `tests/hook-ack-progress.test.ts`에서 확인한다. 실제 Windows 삭제 거절과 합성 append 실패를 구분한다.

U009 Hook 100개 배치 상한·218개 미연결/정상/거절 혼합 큐의 논리 재시작 검증은 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 backlog 검증 절과 `tests/hook-batch-backlog.test.ts`에서 확인한다. 제품 변경·실제 에이전트 부하 시험은 아니다.

U002/U009 합성 Hook backlog의 실제 Collector→소유 loopback JSON/SSE·History/인계 논리 회복 검증은 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 Collector 조합 검증 절과 `tests/collector-hook-http.test.ts`에서 확인한다. identity SSE 표본이며 외부 인증·브라우저·실제 장애 수용은 아니다.

U002/U009/U010 합성 snapshot503 중 Hook 수신·identity/gzip/Brotli 중계 재접속 검증은 [Hook 관찰 계약](docs/design/HOOK_OBSERVER.md)의 합성503 절과 `tests/collector-hook-http.test.ts`를 따른다. 실제 망 장애·외부 인증·기기 수용은 아니다.

U009 소유 소스의 다른 inode·같은 head/크기 rename 교체와 미완성 UTF-8 조각 폐기 검증은 [통합 검증 기준](docs/design/PRIORITY_RELEASE.md)의 소유 파일 rename 절과 tests/collector-source-rewrite.test.ts를 따른다. 설치 공급자 rotation·동시 writer·실제 장애 수용은 아니다.

U009/U004 하위 폴더 열거 오류의 정상 형제 후보 보존은 [수집 건강도](docs/design/OBSERVER_HEALTH.md)의 형제 격리 절과 tests/discovery-sibling-recovery.test.ts를 따른다. EACCES 합성 주입이며 실제 OS 권한·전체 장애 수용이 아니다.

U020 일반 Codex 사건의 비문자열 시각 강제 변환 방지와 기존 관측 fallback 유지: [공개 진행/턴 계약](docs/design/THOUGHT_PROGRESS.md)의 primitive 타입 경계 절, tests/codex-event-time-types.test.ts 및 tests/collector.test.ts의 합성 예외 연속성 회귀. 메타데이터 거절·과거 DB 복구·실제 발생 시각 인증과 구분한다.

U009/U010 중계 snapshot JSON/SSE의 손상 UTF8 거절·정상 Unicode/binary 보존과 명시 재접속은 [원격 관제 계약](docs/REMOTE_ACCESS.md)의 바이트 경계 절 및 scripts/remote-gateway.test.mjs를 따른다. 합성 loopback 표본이며 인증/운영/실기기 수용은 아니다.

U009/U010 수동 POST JSON의 UTF8 바이트 무결성과 보드/노트 원본·콜백 보존은 [통합 검증 기준](docs/design/PRIORITY_RELEASE.md)의 수동 HTTP 입력 절과 tests/manual-json-utf8.test.ts를 따른다. 실행/회의는 spy 경계이며 실제 실행·모델·기기 수용은 아니다.

U009 미완성 UTF-8 JSONL 행의 실제 시험 소유 수집기 종료·회복 4조합은 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)의 해당 절과 `tests/partial-owned-recovery.test.ts`를 참고한다. 실제 공급자·물리 장애·장시간 전체 수용과 구분한다.

U009 독립 사건 writer 두 프로세스의 동일 키 사전 확인 교차 실행 3표본은 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)와 `tests/event-writer-race.test.ts`를 참고한다. commit 순서를 통제하며 전체 수집기/부하 수용과 구분한다.

U010 표시용 파일 대상·웹 제목/링크의 공통 자격증명 정제와 합성 회귀 범위는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md) 및 `server/work-detail.ts`·`tests/target-redaction.test.ts`를 참고한다. 모든 비밀 탐지나 기존 자료 자동 복구를 보장하지 않는다.
표시 정제와 URL 길이 검사는 `server/progress.ts`의 공통 정제 본문을 재사용하되 표시 자르기와 분리한다.

U009/U001 손상된 선택적 CLI 버전 타입의 오표시·형제 세션 수집 중단 방지는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)와 `server/collector.ts`·`tests/version-metadata.test.ts`를 참고한다. 설치 버전 진위나 기존 DB 복구와 구분한다.

U009 원본 공급자 값에 의한 상한 우회·수집 중단 방지는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)와 `server/collector.ts`·`tests/provider-quota.test.ts`를 참고한다. 기존 공급자 판별을 재사용하며 성능·전체 동시성 수용과 구분한다.

U009/U020 동일 공개 ID에 혼합 공급자 출처가 있는 경우의 미확인·원본 보존·명시적 재탐색 회복은 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)와 `server/collector.ts`·`tests/provider-collision.test.ts`를 참고한다. 기존 DB 자동 복구나 공급자 진위 인증과 구분한다.

U009 수동 save의 잘못된 선택적 ID가 신규 생성으로 바뀌지 않도록 하는 타입 보호와 HTTP 회귀는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)·`server/board.ts`·`server/directory.ts`·`tests/manual-request-id.test.ts`를 참고한다. 요청 진위/전역 중복 방지와 구분한다.

U009/U013 잘못된 산출물 타입이 표기 제거로 저장되지 않도록 하는 보호와 HTTP 회귀는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)·`server/board.ts`·`tests/artifact-input.test.ts`를 참고한다. 기존 UI 제거 방식은 유지하며 실제 산출물 진위나 과거 DB 복구와 구분한다.

U009/U019 수동 노트의 잘못된 직원 분류 입력 거절·기존 해제 호환성은 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/directory.ts·tests/note-employee-input.test.ts를 따른다.

U023 단일 프로젝트 History 후보 색인과 대규모 이력 페이지 경계는 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/store.ts·server/history.ts·tests/history-project-index.test.ts를 따른다. 보관·성능·전체 재생 수용과 구분한다.

U021 명시적 로컬 DB의 제한적 논리 재계산/되감기는 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/recorded-replay.ts·recorded-replay-source.ts·scripts/replay-session.ts → tests/recorded-replay*.test.ts를 따른다. 원본/현재 상태 인증이나 UI 재생과 구분한다.

U020 Claude 턴 근거 조사와 보관된 호출 ID 표기 대응은 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/recorded-tool-pairs.ts·scripts/inspect-tool-pairs.ts·tests/recorded-tool-pairs.test.ts를 따른다. Claude 턴 재생이나 실제 인과 인증과 구분한다.

U018 중첩 등록 비Git 프로젝트의 세션 귀속은 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/registry.ts·tests/project-root-routing.test.ts를 따른다. Git common-dir 묶기와 기존 저장 원본은 유지한다.

U009 10/30세션의 실제 수집→SQLite→JSON/SSE→History/인계·재시작 제한 시험은 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)의 해당 절과 `tests/multisession-observation.test.ts`를 따른다. 짧은 합성 정합성과 실제 공급자·장시간·실기기 수용을 구분한다.

U018 PC/모바일 세션 목록의 정확한 공급자 필터는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)의 해당 절 → `src/session-provider-filter.ts`·`SessionProviderFilterControl.tsx` → `App.tsx`·`mobile/MobileOffice.tsx`를 따른다. 목록 탐색과 선택/장면·접근 권한을 구분한다.

U009 JSONL open 경계의 파일 식별·크기 일치는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/tailer.ts·tests/tailer-open-identity.test.ts를 따른다. 제어된 rename 재현과 실제 공급자·전체 동시성 수용을 구분한다.

U009 탐색 세션의 저장 후 표시와 귀속 변경 재시도는 [통합 검증 범위](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/collector.ts·tests/discovery-commit-order.test.ts를 따른다. 제어된 SQLite 잠금과 전체 장애/지속 수용을 구분한다.

U004 탐색 메타데이터 저장 실패의 건강도 분류·회복은 [관찰 건강도](docs/design/OBSERVER_HEALTH.md)의 해당 절 → server/collector.ts·tests/discovery-commit-order.test.ts를 따른다. 기존 storage-retry를 재사용하며 원인 인증과 전체 수용을 구분한다.

U015 선택 세션 상세→과거 조회 조건 준비는 [History 사용·경계](docs/design/HISTORY_HANDOFF.md)의 해당 절 → src/SessionHistoryLink.tsx·session-history-scope.ts·use-history-handoff.ts·navigation-focus.ts를 따른다. 자동 조회 없이 기존 결과·선택·인계와 기간을 보존한다.

U015 History 마지막 성공 조회의 입력 조건 복귀는 [History 사용·경계](docs/design/HISTORY_HANDOFF.md)의 해당 절 → src/history-applied-form.ts·use-history-handoff.ts·HistoryHandoff.tsx를 따른다. 재조회 없이 기존 선택·초안을 유지하고 고정 검토는 자동 재개하지 않는다.


U023 History 조회 대기 취소는 [History 사용·경계](docs/design/HISTORY_HANDOFF.md)의 해당 절 → src/use-history-handoff.ts·HistoryHandoff.tsx·scripts/verify-history-cancel.js를 따른다. 기존 결과·선택·초안을 보존하며 서버 처리 중단 확인과 구분한다.


U015 복수 수동 담당 카드의 명시적 이동은 [수동 지정 카드](docs/design/SESSION_TASK_LINKS.md) → src/session-task-links.ts·SessionTaskLinks.tsx·task-card-navigation.ts를 따른다. 최대10개 대안과 미표시 수를 구분하며 실제 작업 자동 선택·상태 변경은 없다.

U015 도구 요청 표식의 받은 구성은 [도구 요청 구성](docs/design/TOOL_REQUEST_SUMMARY.md) → src/tool-request-summary.ts·ToolRequestSummary.tsx를 따른다. 실제 동시 실행·전체 호출 수와 구분한다.

U017의 현재 표시된 과거 활동 조회·인계 영역 초점 이동은 [탐색 도움 계약](docs/design/NAVIGATION_HELP.md)을 따른다. 숨겨진 탭·접힌 내용·조회 조건·초안은 바꾸지 않는다.

U015 턴 시작·사건·수신과 Work 목록 시각은 [받은 시각 정보 계약](docs/design/SESSION_TIMES.md) → src/session-times.ts·SessionTimes.tsx → tests/session-times.test.ts·session-times-integration.test.ts 순서로 확인한다. 실제 작업 시간·완료 판정과 구분한다.

U017 고정 탐색 동작5개의 검색은 [탐색 도움 계약](docs/design/NAVIGATION_HELP.md)의 '탐색 동작 찾기' → src/navigation-action-search.ts·NavigationHelp.tsx → tests/navigation-action-search.test.ts 순서로 확인한다. 입력은 동작 버튼만 좁히고 실제 이동은 명시 버튼과 기존 가드를 사용한다.

U017 현재 목록 조건 안의 세션 빠른 찾기는 [탐색 도움 계약](docs/design/NAVIGATION_HELP.md)의 해당 절 → src/session-quick-find.ts·SessionQuickFind.tsx·quick-session-focus.ts를 따른다. 받은 목록 밖으로 조회/조건을 넓히지 않고 명시 선택 뒤 초점을 검증한다.

U015 프로젝트 보기 이동 중 작업 폼 입력·최초 저장 기준 유지는 [탐색 도움 계약](docs/design/NAVIGATION_HELP.md)의 해당 절 → src/task-draft-scope.ts·TaskBoard.tsx를 따른다. 작성 대상/자료 범위를 고정하고 다른 보기에서는 저장을 보류한다.

U017 받은 프로젝트 이름·ID 검색과 기존 프로젝트 제어 초점 이동은 [탐색 도움 계약](docs/design/NAVIGATION_HELP.md)의 받은 프로젝트 빠른 찾기 절 → src/project-quick-find.ts·ProjectQuickFind.tsx·quick-project-focus.ts를 따른다. 명시 전환은 기존 세션 선택·검색어 초기화를 사용하며 작업/인계 초안은 유지한다.

U015 Codex·Claude 기록 모델·브랜치는 [문맥 메타데이터 계약](docs/design/SESSION_CONTEXT.md) → shared/session-context.mjs·server/collector.ts·server/claude.ts·shared/observation-boundary.mjs → src/SessionContextDetails.tsx 순서다. 현재 실행 모델/Git 브랜치나 비용·완료 인증과 구분한다.

U023 받은 이력500건의 로컬 메타데이터 검색은 [History 계약](docs/design/HISTORY_HANDOFF.md)의 해당 절 → src/history-text-window.ts·HistoryRecordList.tsx → tests/history-text-window.test.ts를 따른다. 종류/표시 조건만 좁히고 숨은 선택·인계 초안·고정 검토 사본은 유지하며 추가 조회는 하지 않는다.

U015/U017 받은 수동 작업 카드 찾기는 [탐색 도움 계약](docs/design/NAVIGATION_HELP.md)의 해당 절 → src/task-quick-find.ts·TaskQuickFind.tsx·quick-task-focus.ts·TaskBoard.tsx를 따른다. 현재 보기/범위/버전을 확인해 기존 카드로만 즉시 초점을 옮기며 편집·선택·초안·조회는 바꾸지 않는다.

U009/U023 수락한 workspace 범위 전환의 이력 메모리/늦은 응답 가드는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 해당 절 → src/history-workspace-scope.ts·use-history-handoff.ts·App.tsx → tests/history-workspace-scope.test.ts를 따른다. 기존 결과·선택·메모는 보관하고 새 명시 조회 전까지 추가 페이지/검토/내보내기를 보류하며 host/DB 인증과 구분한다.

U015 새 검토 연결 초안의 범위·대상 버전·참여자 보호와 최초 재시도 기준은 [우선 출시 계약](docs/design/PRIORITY_RELEASE.md)의 해당 절 → src/LinkCreateForm.tsx·link-draft-policy.ts·TaskBoard.tsx를 따른다. 범위 전환 시 입력은 보존하고 명시 새 작성 전까지 저장을 보류한다.

U015 기존 검토 연결 편집·삭제의 맥락 고정, 입력 보존과 명시 현재 자료 복귀는 [우선 출시 계약](docs/design/PRIORITY_RELEASE.md)의 해당 절 → src/ReviewLinkRow.tsx·review-link-policy.ts·TaskBoard.tsx를 따른다. 보관한 초안 닫기와 실제 서버 삭제를 구분한다.

U016 선택 위치 카메라: [전체 사무실 계약](docs/design/FULL_OFFICE.md) → src/office/selection-camera.ts·Office.tsx → tests/selection-camera.test.ts. 자동 추적 없이 사용자가 요청한 현재 선택 위치만 이동한다.

U006 옛 모바일·좌표 기록은 mobile-runtime·room-studies-v2·office-proposal·layout-phase1·action-cycles·contact-poses·room-ergonomics 각 README의 현재 읽기 경계를 먼저 따른다. 과거 수치·승인·시안은 보존하고 현재 공통 원본과 분리한다.

U017 전역 명령 찾기는 NAVIGATION_HELP.md의 전역 명령 찾기 절 → src/CommandPalette.tsx·command-palette.ts → tests/command-palette.test.ts를 따른다. Ctrl/Cmd+K와 명시 결과 선택이며 기존5동작 도움과 구분한다.

U006/U007 원래23/60개 파일의 외부 읽기·보존 대응표는 [읽기 경계](docs/READING_CURRENT_AND_HISTORY.md)의 파일별 처분 절을 따른다. scripts/check-doc-dispositions.mjs는 정확한 경로 포괄만 검사하며 의미·운영 인증이 아니다.

U012 기록상 상위 연결3단계는 SESSION_RELATIONS.md의 상위 연결 절 → src/session-relations.ts·SessionAncestorTrail.tsx → tests/session-ancestor-trail.test.ts를 따른다. 직접 부모를 중복 표시하지 않으며 보기 밖/모호한 관계에서 멈춘다.

- 수동 완료 기록 카드 연결: [공통 상세 판정](src/session-result-links.ts)과 [상세 UI](src/SessionResultLinks.tsx)는 받은 보드의 명시적 담당·완료 기록만 연결합니다. 실제 성공이나 최신 결과를 판정하지 않습니다.

U015 선택 상세의 받은 호출 근거는 [도구 요청 구성](docs/design/TOOL_REQUEST_SUMMARY.md)의 후속 절 → src/session-call-evidence.ts·SessionCallEvidence.tsx → tests/session-call-evidence.test.ts를 따른다. 받은 배열 최대10개이며 호출 연결·현재 실행·전체 이력을 추정하지 않는다.

U001 관측 요약과 상세의 실제 달력 시각 판별은 [관찰 데이터 경계](docs/design/OBSERVATION_DATA_BOUNDARY.md)의 후속 절 → shared/observation-support.ts·src/ObservationEvidence.tsx → tests/observation-support.test.ts를 따른다. 불가능한 날짜를 수신 근거로 보정하지 않는다.

U012 같은 부모 ID의 다른 세션 탐색은 [관계 계약](docs/design/SESSION_RELATIONS.md)의 후속 절 → src/session-relations.ts·SessionSameParentLinks.tsx → tests/session-same-parent.test.ts를 따른다. 현재 보기의 확인된 부모를 경유하며 팀·위임을 추정하지 않는다.

U023 History 선택 근거만 표시는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 후속 절 → src/history-selected-window.ts·HistoryRecordList.tsx → tests/history-selected-window.test.ts를 따른다. 종류·검색·선택의 교집합이며 선택/인계/조회는 바꾸지 않는다.

U019 등록 문서의 명시적 절 제목 검색은 [로컬 문서 검색](docs/design/LOCAL_DOC_SEARCH.md)의 후속 절 → scripts/doc-search-headings.mjs·doc-search.mjs → scripts/doc-search-headings.test.mjs를 따른다. --scope headings만 ATX 절을 검색하며 API/UI·원격 공개는 추가하지 않는다.

U020 선택 상세의 공개 요약 프로젝트·제공자/출처 경계와 시각 미확인은 [공개 진행 계약](docs/design/THOUGHT_PROGRESS.md)의 후속 절 → src/progress-state.ts·ThoughtDetails.tsx → tests/progress-view-boundary.test.ts를 따른다. 다른 프로젝트 본문을 현재 세션으로 표시하지 않는다.

U001 공급자·기록 버전 미확인 표시는 [출시 검증 계약](docs/design/PRIORITY_RELEASE.md)의 해당 절 → src/session-provider-metadata.ts → App.tsx·mobile/state.ts·MobileOffice.tsx → tests/provider-metadata-view.test.ts를 따른다. 지원 입력 계열과 실제 관측 수신 근거를 구분한다.

U004 진단의 공급자 확인/미확인 개수는 [출시 검증 계약](docs/design/PRIORITY_RELEASE.md)의 해당 절 → shared/observer-health.mjs·src/ObserverHealthPanel.tsx → tests/observer-health-provider.test.ts를 따른다.

U015 최근 작업 대상 범위·시각 선택은 [출시 검증 계약](docs/design/PRIORITY_RELEASE.md)의 해당 절 → src/latest-session-work.ts → App.tsx·mobile/state.ts·MobileOffice.tsx → tests/latest-session-work.test.ts를 따른다.

U015 일반 표시 타임라인·대상 label 검색의 현재 소유 범위는 [출시 검증 계약](docs/design/PRIORITY_RELEASE.md)의 해당 절 → src/session-event-scope.ts → App.tsx·mobile/MobileOffice.tsx → tests/session-event-scope.test.ts를 따른다. snapshot과 History는 재작성하지 않는다.

U015 PC·모바일의 사건 시각순 최대35개 표시 창은 src/session-event-window.ts → App.tsx·mobile/MobileOffice.tsx → tests/session-event-window.test.ts와 [출시 검증 계약](docs/design/PRIORITY_RELEASE.md)의 후속 절을 따른다.

U003/U016 일반 입력·실패 사건의 명시 소유/프로젝트/출처·순번과 재전달 억제는 [주의 사건 계약](docs/design/ATTENTION.md)의 후속 절 → src/tool-attention.ts·attention-state.ts → tests/tool-attention-scope.test.ts를 따른다.

U016 보관 사건의 실제 달력·ID·근거 형식은 [주의 사건 계약](docs/design/ATTENTION.md)의 후속 절 → src/attention-retained.ts → attention-state.ts·attention-summary.ts → tests/attention-retained-boundary.test.ts를 따른다.

U016 보관 사건과 현재 공급자/출처의 이동 대응은 [주의 사건 계약](docs/design/ATTENTION.md)의 후속 절 → src/attention-navigation.ts → tests/attention-owner-navigation.test.ts를 따른다. 대응 부재 때 다른 사건/세션을 자동 선택하지 않는다.

U026 확인된 직접 선행의 기존 카드로 명시 초점 이동은 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md)의 후속 절 → src/dependency-card-targets.ts·dependency-card-focus.ts → TaskDependencyPreview.tsx·TaskBoard.tsx → tests/dependency-card-focus.test.ts를 따른다. 실행·선택·초안·보기 변경은 하지 않는다.

U026 같은 프로젝트에서 이 카드를 선행으로 적은 다른 수동 카드 표시는 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md)의 후속 절 → src/task-dependent-references.ts·TaskDependentReferences.tsx → TaskDependencyPreview.tsx → tests/task-dependent-references.test.ts를 따른다. 간접 관계·전체 그래프/실행 gate를 추정하지 않는다.

U026 명시 역참조의 기존 카드로 초점 이동은 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md)의 후속 절 → src/dependent-card-focus.ts → TaskDependentReferences.tsx·TaskBoard.tsx → tests/dependent-card-focus.test.ts를 따른다. 직접 기입을 읽는 이동이며 전체 그래프/실행 gate는 아니다.

U020 같은 호출 ID·복원 분류의 받은 요청/결과 개수는 [도구 요청 구성](docs/design/TOOL_REQUEST_SUMMARY.md)의 수신 구성 절 → src/session-call-evidence.ts·SessionCallEvidence.tsx → tests/session-call-groups.test.ts를 따른다. 실제 짝·현재 실행·성공 판정은 하지 않는다.

U020 받은 호출 ID 정확히 찾기는 같은 수신 구성 절과 sessionCallOverview의 query 인자를 따른다. 현재 받은 전체 묶음에서 정확 ID로 좁히며 개별 근거·추가 조회·실행을 바꾸지 않는다.

U019 고정 허용 문서의 수동 분류 필터는 [로컬 문서 검색](docs/design/LOCAL_DOC_SEARCH.md)의 분류 절 → scripts/doc-search.mjs --tag → scripts/doc-search-tags.test.mjs를 따른다. 같은 프로젝트·분류 교집합만 읽으며 공개 권한은 확장하지 않는다.

U020 찾은 호출 ID의 개별 도구 근거는 같은 도구 요청 구성 계약 → sessionCallOverview.lookup·CallLookupEvidence → tests/session-call-lookup-evidence.test.ts를 따른다. 원래 목록 밖의 일치 기록을 받은 순서 최대10개 표시하며 권한 Hook·성공 판정은 제외한다.

U026 카드별 수동 검토 연결·산출물 표기 대조/미확인·인계상태 요약은 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md)의 후속 절 → src/task-review-links.ts·TaskReviewLinksSummary.tsx → tests/task-review-links.test.ts를 따른다. 실제 검토 통과·실행 gate는 판정하지 않는다.

U026 다른 표기·미확인 검토 연결만 보기는 같은 카드별 검토 요약 계약 → taskReviewLinks의 issuesOnly → TaskReviewLinksSummary·tests/task-review-links.test.ts를 따른다. 전체 집계와 초안은 유지하며 받은 목록만 좁힌다.

U022 같은 고정 검토 사본의 세션 ID가3개 이상일 때 두 묶음 고르기는 [고정 사본 계약](docs/design/HISTORY_REVIEW.md) → reviewSessionCandidates·compareSelectedReviewSessions·ReviewSessionSummary → tests/history-review-session-choice.test.ts를 따른다. 새 조회·선택 근거·검토 위치·초안은 바꾸지 않는다.

U026/U017 현재 보기의 검토 표기 차이·미확인 카드 모아보기와 명시 기존 카드 초점 이동은 [선행/검토 계약](docs/design/TASK_DEPENDENCIES.md) → review-issue-cards.ts·TaskReviewIssueCards.tsx → tests/review-issue-cards.test.ts를 따른다. 현재 검토 집계를 재검증하고 선택·초안·실행은 바꾸지 않는다.

U023 화면 이력 자료 비우기는 [History 계약](docs/design/HISTORY_HANDOFF.md) → HistoryScopeGuard.invalidateReceipts·use-history-handoff.clearMemory·HistoryHandoff → tests/history-clear-memory.test.ts를 따른다. 서버/원문/이미 복사·내보낸 자료는 삭제하지 않으며 이전 응답·사본·작업 세대를 무효화한다.


U026 첫 미확인 선행 경로 설명은 [선행 계약](docs/design/TASK_DEPENDENCIES.md)의 해당 절 → taskDependencyTrace·TaskDependencyTrace·TaskDependencyPreview → tests/task-dependency-trace.test.ts를 따른다. 같은 프로젝트의 확인된 수동 카드만 앞8개 표시하며 새 조회·편집·실행은 없다.


U026 명시 수동 사전점검 사본은 [선행 계약](docs/design/TASK_DEPENDENCIES.md)의 해당 절 → task-preflight.ts·TaskPreflight.tsx·TaskBoard.tsx → tests/task-preflight.test.ts를 따른다. 바뀐 보드/카드/연결/보기/자료 범위는 사본을 보류하며 원복해도 자동 재사용하지 않는다.


U020 불러온 호출 ID 정확 일치 찾기는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 해당 절 → history-call-lookup.ts·HistoryCallLookup·HistoryRecordList → tests/history-call-lookup.test.ts를 따른다. 최대500건에서 원래 위치 기본10개부터 명시적으로 더 펼칠 수 있으며 세션간 대응/결합·추가조회는 하지 않는다.


U001/U024 사용량 공급자/원수집 출처 경계는 [사용량 계약](docs/design/USAGE_EVIDENCE.md)의 후속 절 → UsageDetails·usage-state·sessionProvider → tests/usage-provider-boundary.test.ts를 따른다. 미확인/미지원 공급자와 출처를 Codex 표본으로 표시하지 않고 정확한 지원 오류 코드만 사용한다.


U024 같은 표본의 입력+출력/보고합계 숫자 대조는 [사용량 계약](docs/design/USAGE_EVIDENCE.md)의 후속 절 → token-total-relation·TokenTotalRelation·UsageDetails → tests/token-total-relation.test.ts를 따른다. 캐시/추론을 다시 더하지 않고 누락/정수범위초과는 미확인으로 두며 원래 값을 보정하지 않는다.


U021/U023 선택 근거 모두 해제는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 후속 절 → use-history-handoff.clearSelection·HistoryHandoff → tests/history-clear-selection.test.ts를 따른다. 편집 초안 확인 취소는 보존하고 수락 시 선택/초안/검토만 정리하며 조회·표시 조건과 다른 작업은 유지한다.


U021 Markdown 인계 내보내기는 [History 계약](docs/design/HISTORY_HANDOFF.md)의 후속 절 → shared/history-markdown·use-history-handoff.download·HistoryHandoff → tests/handoff-markdown.test.ts를 따른다. 동일 TXT본문을 안전한 가변 코드블록으로 보존하고 wrapper포함1MiB/현재범위 가드를 적용하며 자동 열기/공유는 하지 않는다.

U021 실제 내보내기 저장 검증은 [History 계약](docs/design/HISTORY_HANDOFF.md)의 2026-11-09 후속 native 검증을 따른다. Windows 정규화 CDP 경로로 독립 PC/모바일 합성 화면의 .md/TXT/JSON 파일 저장을 확인했으며 이전 취소 기록과 외부 뷰어 검증 한계는 보존한다.

U015 받은 활동 근거 종류별 보기는 [세션 상세 계약](docs/design/SESSION_CONTEXT.md)의 후속 절 → session-event-kind-window·SessionEventKindControl → PC 상세/모바일 기록 순서로 확인한다. 기존 범위 검증 후 종류를 고르고35개를 표시하며 조회·선택·인계·모바일 홈은 유지한다.

U021 현재 표시된 근거 모두 선택은 [History 계약](docs/design/HISTORY_HANDOFF.md)의 후속 절 → history-visible-selection·use-history-handoff.selectVisible·HistoryRecordList를 따른다. 펼쳐진 표시 ID만 추가하고 숨은 선택·편집 초안 확인·100건 상한을 유지한다.

U021 고정 사본의 현재 세션 ID 묶음 이동은 [수동 근거 검토](docs/design/HISTORY_REVIEW.md) 후속 절 → history-review-session-navigation·ReviewSessionNavigation → HistoryReviewPanel을 따른다. 같은 프로젝트·ID 및 명확한 비Hook 출처에서만 이전/다음 위치를 찾고 실제 동일성·귀속을 추정하지 않는다.

U021 선택 사본의 출처·복원 구성은 [수동 근거 검토](docs/design/HISTORY_REVIEW.md) 후속 절 → history-review-provenance·ReviewProvenanceSummary를 따른다. 선택 사본만 집계하고 표식 부재를 최신성·전체 이력 완전성으로 바꾸지 않는다.

U020 같은 호출 ID 찾기 결과 더 표시는 [History 계약](docs/design/HISTORY_HANDOFF.md) 후속 절 → history-call-lookup·HistoryCallLookup을 따른다. 이미 받은 일치를10건씩 펼치며 입력/목록 교체는10건으로 초기화하고 선택·인계·조회는 유지한다.

U020/U021 호출 ID 찾기 결과의1건 추가 선택은 [History 계약](docs/design/HISTORY_HANDOFF.md) 후속 절 → HistoryCallLookup·HistoryRecordList → 기존 selectVisible 가드를 따른다. 숨은 선택·100건 상한·편집 초안 확인을 유지하고 같은ID 다른기록을 자동 선택하지 않는다.

U026 받은 수동 검토 연결 더 표시는 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md) 후속 절 → task-review-links·TaskReviewLinksSummary를 따른다. 받은 연결만20건씩 펼치며 전체 집계·초안을 유지하고 표시조건/버전 교체는20건으로 초기화한다.

U026 검토 표기 카드 목록 더 표시는 [선행 미리보기 계약](docs/design/TASK_DEPENDENCIES.md) 후속 절 → review-issue-cards·TaskReviewIssueCards를 따른다. 받은 현재보기만10개씩 펼치고 추가 카드의 이동도 기존 최신 집계/범위/DOM 가드를 재사용한다.

U013의 명시적 로컬 파일·checkout/common Git·SHA256/HEAD 근거와 U014 파일 식별 기반은 [GitHub 근거 계약](docs/design/GITHUB_STATUS.md)의 해당 절 → src/TaskFileEvidencePanel.tsx·server/task-file-evidence.ts·server/artifact-file-evidence.ts·scripts/artifact-file-evidence.ts → tests/task-file-evidence.test.ts·artifact-file-evidence.test.ts를 따른다. 전체 PR/CI 연결·시간 구간 기반 충돌 안내는 후속이다.

U013의 파일·PR head 동시 확인은 같은 근거 계약의 명시적 동시 대조 절 → server/task-file-evidence.ts·shared/file-pr-evidence.ts → tests/task-file-evidence.test.ts·file-pr-evidence.test.ts를 따른다. 양쪽 origin·전후 파일/HEAD를 확인하며 CI 결론·annotations·diff 왕복은 후속이다.

U013 선택 파일의 명시적 로컬 버전별 변경 구간은 같은 근거 계약의 해당 절 → server/artifact-file-diff.ts·shared/artifact-file-diff.ts·src/ArtifactFileDiffView.tsx → tests/artifact-file-diff.test.ts를 따른다. 단일 로컬 공통 조상·같은 head 바이트·제한된 줄 위치만 연결하며 CI annotations·원격 diff 인증은 후속이다.

U013 선택 파일의 head 검사 주석 위치는 같은 근거 계약의 CI 주석 절 → server/check-annotations.ts·shared/file-check-annotations.ts·src/FileCheckAnnotationsView.tsx → tests/check-annotations.test.ts를 따른다. 체크당 앞5개·파일당 최대20개 위치만 정확한 head/바이트/경로에 연결하며 본문·전체 CI·완료 인증은 제외한다.

U014의 최근 명시 Claude 편집 대상 정규 ID 수집 기반은 GitHub 근거 계약의 U014 절 → server/file-operation-identity.ts·shared/file-operation-identity.mjs·collector.ts·store.ts → tests/file-operation-identity.test.ts를 따른다. 실시간 원본 cwd/file_path만 해석하며 수동 수신 구간 비교는 같은 계약의 다음 절을 따른다. 제한적 Codex 절대 경로 지원은 같은 계약의 후속 절을 따르며 실제 실행 구간 증명은 미완료이고 잠금·자동 중단은 지원하지 않는다.

U014 수동 최근 파일 요청–결과 수신 구간 비교는 GitHub 근거 계약의 해당 절 → src/file-overlap-model.ts·FileOverlapAdvisory.tsx·collector.ts·Store → tests/file-overlap-model.test.ts·file-operation-identity.test.ts를 따른다. 원본 세대/호출 대응·정규 ID·60초 수신 사본만 비교하고 실제 동시 실행·충돌 없음 판정을 만들지 않는다.

U014 Codex 명시 절대 경로 FileChange/직접 patch는 같은 계약의 Codex 절 → server/codex-file-operands.ts·file-operation-identity.ts·file-overlap-model.ts → tests/codex-file-operation.test.ts를 따른다. 상대 경로/셸/래퍼 추정을 하지 않고 다중 파일 일부 확인은 구간 비교에서 보류한다.

U021 제한 기록의 순번별 JSON/Markdown/CSV stdout 내보내기는 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → server/recorded-replay-export.ts·scripts/export-replay.ts·tests/recorded-replay-export.test.ts를 따른다. 실제 baseline/현재 상태 인증이나 UI 재생과 구분한다.

U021 로컬 재생 JSON 수동 UI와 미확인 초기값·입력 형식/세대 경계는 [통합 검증](docs/design/PRIORITY_RELEASE.md)의 해당 절 → src/replay-import.ts·ReplayImportPanel.tsx·HistoryHandoff → tests/replay-import.test.ts를 따른다. 가져온 상태의 원본 정확성/출처 인증이나 실제 초기 상태 복원과 구분한다.

U019 고정 허용 문서의 명시적 평문 문단 검색·220자 발췌/행/hash·부분 범위는 [로컬 문서 검색](docs/design/LOCAL_DOC_SEARCH.md)의 문단 절 → scripts/doc-search-paragraphs.mjs·doc-search.mjs → scripts/doc-search-paragraphs.test.mjs를 따른다. 기본 제목/절 검색과 API/UI·원격 공개 경계는 유지한다.

U019 명시적 로컬 문서 검색 POST와 공통 PC/모바일 UI·원격 중계 차단은 [로컬 검색 계약](docs/design/LOCAL_DOC_SEARCH.md)의 후속 절 → shared/doc-search.ts·server/local-doc-search.ts·http.ts·LocalDocSearchPanel.tsx → tests/local-doc-search.test.ts를 따른다. 문서 목록 프로젝트와 현재 작업 범위·원격 공개 권한을 구분한다.

U023 정정·삭제/충돌·과거 순번 복원의 SQLite 세대와 History 다음 페이지409·이전 사본 capability 보류는 [이력 계약](docs/design/HISTORY_HANDOFF.md)의 후속 절 → server/history-revision.ts·store.ts·history.ts·use-history-handoff.ts → tests/history-revision.test.ts를 따른다. 자동 최신화·전체 캐시/보관 수용·과거 baseline 인증은 아니다.

U022 명시 로컬 두 세션의 공통 기간·읽기 스냅샷 호출 건수 대조는 [수동 검토 계약](docs/design/HISTORY_REVIEW.md)의 해당 절 → recorded-replay-source·recorded-tool-comparison·scripts/compare-tool-pairs → tests/recorded-tool-comparison.test.ts를 따른다. 세션 사이 호출을 합치거나 성공률/복구·업무 완료를 판정하지 않는다.

U022/U023 명시 대조 기간의 UTC 일별 도구 결과 표식 집계는 [수동 검토 계약](docs/design/HISTORY_REVIEW.md)의 해당 절 → recorded-tool-days·recorded-tool-comparison → tests/recorded-tool-days.test.ts를 따른다. 관측 결과 행만 세며 빈 날짜·호출 수·실패율·복구 판정을 만들지 않는다.

U022 저장 파일 ID별 편집 요청 집중도는 [수동 검토 계약](docs/design/HISTORY_REVIEW.md)의 해당 절 → recorded-file-concentration·recorded-tool-comparison → tests/recorded-file-concentration.test.ts를 따른다. 원래 수신 receipt만 사용하고 실제 수정량·현재 파일 상태·작업 완료를 추정하지 않는다.

U020 로컬 분석 v2의 저장 수집 세대 모순/손상 보류는 [수동 검토 계약](docs/design/HISTORY_REVIEW.md)의 해당 절 → recorded-tool-pairs·recorded-tool-comparison → tests/recorded-tool-streams.test.ts를 따른다. 구형 세대 부재는 명시 미확인으로 유지하며 동일 호출 ID/세대/순번을 실제 실행 인증으로 바꾸지 않는다.

U020 v2의 기간 밖 알려진 같은 호출 모호성 전파·실제 소비 경로와 CLI 조기 인자 검증은 [수동 검토 계약](docs/design/HISTORY_REVIEW.md)의 마지막 절 → recorded-tool-pairs.inspectRecordedToolPeriod·recorded-tool-comparison·scripts/compare-tool-pairs → tests/recorded-tool-consumers.test.ts를 따른다. 다른 UI/재생 계약까지 같은 판정으로 확대하지 않는다.
