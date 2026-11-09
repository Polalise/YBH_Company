# 현재 안내·연구·검증 이력의 읽기 경계

2026-11-01 · 병합 후 관리 안내 · 이슈 #164 · 코드 기준 main `becd25b`

현재 사용법은 [제품·접근·공간 계약](CURRENT_CONTRACT.md) → 기능별 설정·제한 절 → 실제 코드 순서로 확인한다. 이 문서는 감사 [A07·A09·A10](DOCS_AUDIT_PLAN.md)의 처분을 적용하기 위한 읽기 경계다. 연구 원문·승인 기록·과거 SHA/수치/fix·ship 판정을 최신 상태로 개작하지 않는다.

## A07: 기능 계약과 통합 전 인계

| 문서 | 현재 계약으로 읽는 부분 | 이력으로 읽는 부분 |
| --- | --- | --- |
| [History](design/HISTORY_HANDOFF.md) | 사용법·조회/보관 제한 | 구현 당시 시험 수·단독 PR 인계는 이력으로 보존. 현재 main은 PR #168의 Hook 조회·v2 인계 포함 |
| [Hooks](design/HOOK_OBSERVER.md) | 지원 신호·opt-in·정확한 식별·정보 최소화·해제 | 당시 설치 버전·합성 시험·통합 인계 |
| [직원](design/STAFF_PROFILES.md) | 수동 프로필/노트·연결·revision | 당시 검증·독립 구현 시점의 main SHA |
| [배치](design/LAYOUT_EDITOR.md) | 공통 Study 입력/출력·검증·미리보기 | 도구 첫 구현·당시 시각 결과 |
| [사용량](design/USAGE_EVIDENCE.md) | 출처·적용 범위·미확인 값 | 당시 제공자 표본·시험 수 |
| [소유 실행](design/OWNED_EXECUTION.md) | 사용자 시작·소유권·읽기 전용·동시 1개·취소/종료 구분 | 실제 턴 1개·당시 CLI schema·명령/응답 해시 검증 |
| [기억 검색](design/MEMORY_RETRIEVAL.md) | 수동 노트 검색·규칙 제안·출처·수정/삭제 반영 | 당시 평가 세트·개별 시험 |
| [두 역할 회의](design/REVIEW_MEETINGS.md) | 한 파일·두 역할·두 순차 발언·수동 결론 | 당시 구현·실험 수치·독립 PR 인계 |

기준 main에는 이 기능들이 통합돼 있다. 과거 “이번 작업에서 운영 미변경”은 그 작업의 사실이며 삭제하지 않는다. main 포함은 운영 배포·기능 활성화의 증거가 아니다. 통합 이력과 절차는 [PRIORITY_RELEASE](design/PRIORITY_RELEASE.md)를 참조한다. 운영 절차를 새 실행 지시로 해석하지 않는다.

## A09: 연구와 실제 채택 범위

| 연구·원문 | 제한된 실제 기반 | 현재 코드에 없는 전체 제안 |
| --- | --- | --- |
| [로컬 모델 분담](AI직원_로컬LLM_Codex_분담설계_조사.md)·[성격/관계/기억](AI직원_성격_관계_기억_연구설계.md) | 수동 직원 프로필·명시적 연결·프로젝트 노트와 규칙 기반 검색 | 지속 인지·감정·관계·자동 기억·벡터 DB·모델 서버의 포괄적 운영 |
| [공간/협업 제안](공간확장_작업분해_공동검토_GitHub_설계제안.md) | 수동 보드·검토 연결·명시적 PR 상태 조회·제한된 두 역할 실험 | 자동 배정·무제한 회의·외부 부작용 자동화 |
| [보존 Office 연구](YBH_Company_AI_Agent_Office_Research.md)·[통합 연구](YBH_Company_Integrated_Research_2026-10-28.md)·[Pre10 연구](YBH_Company_Pre10_Research_2026-10-28.md) | 해당 코드/전용 계약으로 확인되는 범위만 | 원문 전체·가상 예시·목표 수치가 구현/벤치마크 완료라는 주장 |

보존 연구 3개와 고정 감사 증거는 이번 문서 정비에서 바꾸지 않는다. 초기 계획에 “미구현”이라고 적힌 내용이 후속 채택돼도, 연구 원문을 현재형 기능 설명으로 다시 쓰지 않고 이 대응표에서 연결한다. 원문의 외부 링크 최신성·권리·실행 결과는 별도 조사 대상이다.

## A10: 검증·심사 기록의 시점

- [구현·검증 누적 이력](구현_검증이력_관찰한계.md#validation-history)에는 여러 시점의 추가 기록이 있다. 과거 9/111/173/248/356 같은 수치는 해당 시험의 수이며 현재 전체 테스트 수로 치환하지 않는다.
- [모바일 UI 검토](design/mobile-runtime/ui-review.md#validation-history)의 fix와 후속 수정/브라우저 판정은 시간 순 이력이다. 앞의 판정을 삭제하거나 뒤의 판정을 모든 버전의 ship 승인으로 확대하지 않는다.
- 실제 검증을 새로 수행했다면 별도 run·commit·환경·명령·fixture·산출물·생략 범위를 기록한다. 같은 결과를 다시 링크한 것은 독립 실행 1회가 아니다.
- 새 PR이 main에 없으면 현재 main 계약과 분리한다. [PR #168](https://github.com/Polalise/YBH_Company/pull/168)은 2026-11-01 main에 병합됐다. 해당 HEAD의 로컬 366개 시험·합성 브라우저 결과는 그 검증 시점의 근거다. PR #169를 합친 tree도 전체 366개·출처 14개·타입/빌드·원격 7개를 별도 검증했으나 실제 기기·운영 배포·원격 CI 성공은 아니다.

## 이번 처분과 남은 일

기능 문서 8개의 도입부에서 계약 절과 당시 검증/통합 인계의 읽기 경계를 구분하고, 누적 이력 2개에 안정적인 이력 링크를 연결했다. 초기 확정범위 문서는 원래 승인·연구 내용을 보존한 채 현행 진입점을 분리했다. sourceManifest 대상인 그 문서의 기존 대응 ID·표·후속 범위 절을 유지했음을 검토한 후 LF 정규화 hash만 갱신한다.

이 처분은 83개 문서 전체 문장·외부 주장·모든 캡처를 새로 검증한 결과가 아니다. U008의 모든 반입/재생성 출처 적용과 공통 sidecar 도구는 남아 있다. 체크리스트 항목은 전체 완료 기준을 검토하기 전까지 미체크로 유지한다.

## 재개 후 검증 상태와 기능 작업의 순서

2026-11-08 결과 전달 시점의 범위별 기록이다. 아래 결과는 이번 문서 편집에서 실행한 검사가 아니며 서로 합산하지 않는다. 진행 중인 타입·빌드 등의 후속 결과는 확인 전까지 추가하지 않는다.

| 범위 | 확인된 결과·출처 | 미완료·해석 경계 |
| --- | --- | --- |
| 별도 관찰 계약 후보 | 조정 담당이 전달한 evidence/unit.result.json은 exitCode 0, endedAt 2026-11-08T16:09:52.2345939Z. unit.stdout.log는 순수 테스트9개 pass9/fail0 | 해당 후보의 타입검사 결과는 없으며 저장소 통합도 미완료다. 이 문서 세션은 결과 파일을 직접 재검증하지 않았다. 현재 main 전체의 검증 결과가 아니다 |
| U004 건강도 격리 수정 후보 | 전용 기능 워크트리의 VALIDATION.md·SUMMARY.json 확인: 기존 2개 변경을 유지한 채 전체 프로젝트 tsc --noEmit·Vite 빌드·관련 4파일37/37·git diff --check 통과. 설치 exit 0이며 선택 cpu-features 컴파일러 탐지 실패·peer 경고는 남음. 앞선 수정 전 새 회귀5개 실패/수정 후32개 통과와는 별도 검증 범위 | 미커밋·미통합이며 현재 main 동작 변경이 아니다. 전체 테스트·브라우저는 미실행. 이전 독립 관찰9개 후보의 타입검사 미실행 기록과 구분한다 |
| 이전 보호 순수 모델 | [#332의 기존 결과 기록](https://github.com/Polalise/YBH_Company/issues/332)에 순수 검증268개 통과가 보존돼 있음 | 과거 별도 모델 범위. 이번 재개 회차는 CPU 보호로 코드변경 전에 중단됐으며 실제 OS 안전성 검증이 아니다 |
| 후속 Job 수명 순수 모델 | [#332](https://github.com/Polalise/YBH_Company/issues/332)에 1회 컴파일·168개 순수 검증 통과가 기록됨 | 위268개나 관찰9개와 다른 범위다. 실제 Job 생성·편입·종료·미확인 구성원 영향·OS 정리 안전성은 미검증이다 |
| 장시간 관찰·시험 장치 | 기존 중단 기록을 #332에서 보존 | 8시간 수용 미완료. 기존 기능 목표 달성 이후의 후속이며 모든 기능 개발을 막는 선행 조건이 아니다 |
| 문서 초안 편집 시점(검사 전) | origin/main 30dbd06의 기존 계약·이력·출처 안내와 이전 독립 제안문을 텍스트로 대조 | 테스트·타입검사·빌드·대장 검사·브라우저 검증을 실행하지 않았다. 문서 편집을 기능 통합이나 검증 통과로 세지 않는다 |

우선순위는 관찰 기능 개발과 해당 범위의 단기 검증 → 문서·정보 경계의 병행 정비 → 기존 기능 목표 달성 후 #332의 장시간/시험 장치 검증이다. 기존 자원 보호와 위험한 실제 조작의 제외 범위는 유지한다.

재개 상태는 기준 코드의 통합 범위와 별도 후보를 대조해 판단한다. 이전 초안의 Hook 조회 미지원·U005~U008 전체 미구현 설명은 기준 origin/main 30dbd06에 적용하지 않는다. 현재 계약·읽기 경계·출처 안내를 재사용하고 과거 제안·안전성·중단 증거는 그대로 보존한다.

### 2026-11-08 정적 결합 후보의 별도 상태

위 표는 문서 후보 작성 당시 이력이며 이번 결합본의 통과 결과가 아니다. 같은 기준 30dbd06의 별도 후보 7개를 새 격리 워크트리에만 결합했다. 공유 main·기존 후보·열린 PR에는 반영하지 않았다. 실행 검증 없이 소스 대조·파일 해시·git diff --check만 수행했으므로 기능 수용·통합 회귀·운영 반영은 미완료다.

U004의 후속 원본 기록(output/playwright/health-ownership-20261108/VALIDATION.md)은 변경 없는 해당 후보에서 관련 9파일 98/98 및 합성 PC·모바일 12흐름을 기록한다. 위의 37/37·당시 브라우저 미실행 이력은 보존하며 이 수치를 합산하거나 이번 결합본의 성공으로 옮기지 않는다. 인계 맥락32, 호출 식별51, 세션 조회56, 주의 범위47의 이전 통과도 각각의 별도 후보 범위다. 주의 범위의 최초 UI는 exit 0·4개 캡처가 있으나 별도 구조화 결과 JSON은 없으며 후속 관측기 쓰기 실패는 미해결이다. 수신 유형 후보의 작성된 회귀 6건은 전부 미실행이다.

결합본에는 세션 조회 인덱스 생성과 사용 변경을 함께 포함한다. 실제 DB의 최초 인덱스 생성 비용·잠금·복구는 미확인이다. #329의 저장 건강도 변경, #167과 두 F 격리 작업의 문서 변경은 포함하지 않았으며 이후 반영 시 각 소유자의 변경과 다시 조율해야 한다. 현재 실행 보류와 #332의 장시간·장치 안전 후속 우선순위를 구분한다.

## 2026-11-09 파일별 읽기·보존 처분

기준30dbd060의 감사 원문은 수정하지 않는다. 아래는 원래 U006/U007의 auditDocument 경로 각각에 대해 현재 독자가 따라야 할 외부 읽기 경계를 적용한 대응표다. 감사의 파일별 처분과 코드 대조 경로를 그대로 연결한다. 연구·심사·승인·수치 원문은 보존하며, 링크된 코드의 존재가 연구 전체 채택·성능·운영 검증을 뜻하지 않는다. 각 코드의 실제 계약은 CURRENT_CONTRACT 및 기능별 최신 계약을 우선한다.

이 표의 경로 포괄 검사는 누락/중복을 잡지만 모든 문장·외부 출처·스크린샷·fragment를 인증하지 않는다. U006의 직접 모순은 개별 문서의 날짜 경계와 현재 진입점에서 수정하며, 이 표만으로 U006/U007 전체 완료 체크를 하지 않는다. A09의 보호 연구는 본문을 바꾸지 않고 이 대응표를 외부에 둔다. A10의 ship/fix·시험 수는 각 파일 당시 범위이며 현재 결과로 합산하지 않는다.

### U006 원래 파일 범위 23개

<!-- doc-dispositions:U006:start -->
| 원본 파일 | 보존·읽기 처분 | 현재 대조 경로와 해석 경계 |
| --- | --- | --- |
| [docs/README.md](README.md) | 현행 안내 갱신 · 원문 시점 보존 | [server/index.ts](../server/index.ts) · [src/office/layout.ts](../src/office/layout.ts)<br>A02~A07: 최신 계약/초기 구현/연구의 진입점을 구분하고 이번 조사 연결 |
| [docs/아이소메트릭_화면_공간_행동_기준.md](아이소메트릭_화면_공간_행동_기준.md) | 현행 원칙 추출+연구 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/office/layout.ts](../src/office/layout.ts) · [src/Office.tsx](../src/Office.tsx)<br>A03~A05: 관측 의미·스타일 원칙은 유지하고 초기6공간/치수/좌표·가림 설명을 당시 설계로 분리 |
| [docs/design/CONNECTED_FLOOR.md](design/CONNECTED_FLOOR.md) | 현행 계약 추출+이력 보존 · 원문 시점 보존 | [src/office/floor-plan.ts](../src/office/floor-plan.ts) · [src/office/architecture.ts](../src/office/architecture.ts) · [src/office/layout.ts](../src/office/layout.ts)<br>A03·A07: 연결형층·벽/문 공통계약 유지. 초기원본/배포미반영·검증은 dated 기록 |
| [docs/design/FULL_IMPLEMENTATION.md](design/FULL_IMPLEMENTATION.md) | 초기 구현 이력 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/office/runtime.ts](../src/office/runtime.ts)<br>A04: 방당4명·대표좌석은 과거. FULL_OFFICE 이후 최신공간기준으로 연결 |
| [docs/design/FULL_OFFICE.md](design/FULL_OFFICE.md) | 초기 통합 이력 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/Office.tsx](../src/Office.tsx) · [src/office/design-furniture.ts](../src/office/design-furniture.ts)<br>A04: 대표1좌석·고정좌표·상태점 경고 보완; 원본프레임수/성능측정/검증개수 유지 |
| [docs/design/LAYOUT_EDITOR.md](design/LAYOUT_EDITOR.md) | 현행 유지+통합 전 인계 분리 · 원문 시점 보존 | [src/office/room-design.ts](../src/office/room-design.ts) · [src/layout-editor/validation.ts](../src/layout-editor/validation.ts) · [scripts/apply-room-layout.ts](../scripts/apply-room-layout.ts)<br>A06·A07: 공통JSON·256KiB·파일적용/별도worktree/검증기준은 부합. 고정baseSha는 예시임을 유지 |
| [docs/design/LIBRARY_RUNTIME.md](design/LIBRARY_RUNTIME.md) | 초기 적용 이력 보존 · 원문 시점 보존 | [src/Office.tsx](../src/Office.tsx) · [src/office/runtime.ts](../src/office/runtime.ts)<br>A04:4종/자료실만/서있는포즈는 최초단계. 현행16종·12방 진입점 연결 |
| [docs/design/MOBILE_ASSETS.md](design/MOBILE_ASSETS.md) | 제작·초기조합 이력 보존 · 원문 시점 보존 | [src/mobile/picture.tsx](../src/mobile/picture.tsx) · [scripts/prepare-mobile-assets.mjs](../scripts/prepare-mobile-assets.mjs)<br>A05:4종초상/작업석 에셋과 실제Office공유를 구분. mobile-runtime/room-interactions 후속 연결 |
| [docs/design/NAVIGATION.md](design/NAVIGATION.md) | 현행 계약 추출+이력 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/office/design-furniture.ts](../src/office/design-furniture.ts) · [src/Office.tsx](../src/Office.tsx)<br>A03:4×4/조립가구/전경한계가 단계별 이력. 충돌샘플링·mixed50 측정과 현재기준 분리 |
| [docs/design/VERIFICATION_LAYOUT.md](design/VERIFICATION_LAYOUT.md) | 현행 기준 갱신+검증 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>A03:8×6.5/나머지4×4/다른방기물후속은 과거. 정원6/4·L자탭은 유지 |
| [docs/design/action-cycles/README.md](design/action-cycles/README.md) | 현행 계약 유지+후속경계 갱신 · 원문 시점 보존 | [src/office/action-cycle.ts](../src/office/action-cycle.ts) · [src/office/action-drawing.ts](../src/office/action-drawing.ts)<br>A05·A11:기물7종/관측자격·상태흐름은 유지. 모바일미반영·정적접점은 후속링크로 경계표시 |
| [docs/design/contact-poses/README.md](design/contact-poses/README.md) | 현행 경계 갱신+제작 이력 보존 · 원문 시점 보존 | [src/office/contact-rig.ts](../src/office/contact-rig.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A05:착석등록 원칙은 유지. 모바일별도간략·원본손목덧그림은 공유Office/팔없는몸통 후속과 분리 |
| [docs/design/contact-surfaces/README.md](design/contact-surfaces/README.md) | 현행 유지+검증 이력 분리 · 원문 시점 보존 | [src/office/material-hands.ts](../src/office/material-hands.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A05·A11:431에셋/공유Office/고정팔·표면접촉은 현행과 부합. 알파·160조합 검사는 당시범위 |
| [docs/design/details/COMMON.md](design/details/COMMON.md) | 시안 제작 기준 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [src/office/arm-rig.ts](../src/office/arm-rig.ts)<br>A06:제안비율/52장목표·실제CSS/물리구분 유지. 현재공통배치 치수로 덮어쓰지 않음 |
| [docs/design/interactions/README.md](design/interactions/README.md) | 구현 이력 보존+후속링크 · 원문 시점 보존 | [src/office/station-model.ts](../src/office/station-model.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts)<br>A04·A05:앞두좌석/키보드트레이/뒤쪽대기 제한은 후속에서 대체. 기존176조합 아닌 당시검사 범위 유지 |
| [docs/design/layout-phase1/README.md](design/layout-phase1/README.md) | 첫 배치 반영 이력 보존 · 원문 시점 보존 | [src/office/design-furniture.ts](../src/office/design-furniture.ts) · [src/office/room-design.ts](../src/office/room-design.ts)<br>A06:공유개별가구 반영은 계속 유효. 최초배치·손접점후속 제한은 이후문서에 연결 |
| [docs/design/mobile-room-interactions/README.md](design/mobile-room-interactions/README.md) | 현행 모바일 기준 유지 · 원문 시점 보존 | [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx) · [src/Office.tsx](../src/Office.tsx) · [scripts/verify-mobile-rooms.js](../scripts/verify-mobile-rooms.js)<br>A05:12방·서버6/다른4·공유기물과팔·선택관측불변은 코드와 부합. 기존전후영상 보존 |
| [docs/design/mobile-runtime/README.md](design/mobile-runtime/README.md) | 현행 기준 갱신+초기검증 보존 · 원문 시점 보존 | [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx) · [src/mobile/use-mobile.ts](../src/mobile/use-mobile.ts) · [src/App.tsx](../src/App.tsx)<br>A05:3작업실/420ms/초기작업석 설명을 현행공유Office로 갱신. Activity/초안/SSE경계는 유지 |
| [docs/design/mobile-v1/review.md](design/mobile-v1/review.md) | 에셋 시안 심사 보존 · 원문 시점 보존 | [src/mobile-proof/main.tsx](../src/mobile-proof/main.tsx) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A05·A10:모바일합성시안의resolved 판정은 현재App 전체검증이 아님 |
| [docs/design/office-proposal/README.md](design/office-proposal/README.md) | 실행 가능한 시안 보존 · 원문 시점 보존 | [src/proposal/layout.ts](../src/proposal/layout.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>A06:38목적점·24합성직원/오프라인HTML은 당시시안. SSE연결완료와 구분 |
| [docs/design/room-ergonomics/README.md](design/room-ergonomics/README.md) | 후속경계 갱신+검증 보존 · 원문 시점 보존 | [src/office/station-model.ts](../src/office/station-model.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A04·A05:40작업점/원탁4석 유지. 정적뒤쪽한프레임·모바일미반영은 이후대체 |
| [docs/design/room-studies-v2/README.md](design/room-studies-v2/README.md) | 시안·검증 보존+원본관계 표시 · 원문 시점 보존 | [scripts/room-studies-v2-layout.ts](../scripts/room-studies-v2-layout.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>A06:38접근점/뒤쪽프레임미제작은 당시. 공통원본은 현재src JSON이며 재생성결과가 달라질 수 있음 |
| [docs/design/room-studies/README.md](design/room-studies/README.md) | 이전 비교 시안 보존 · 원문 시점 보존 | [scripts/room-studies-scene.ts](../scripts/room-studies-scene.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>A06:24장/28이미지 조합·미해결문제·v2링크 유지. 물리/좌석성공 인증 아님 |
<!-- doc-dispositions:U006:end -->

### U007 원래 파일 범위 60개

<!-- doc-dispositions:U007:start -->
| 원본 파일 | 보존·읽기 처분 | 현재 대조 경로와 해석 경계 |
| --- | --- | --- |
| [docs/AI직원_로컬LLM_Codex_분담설계_조사.md](AI직원_로컬LLM_Codex_분담설계_조사.md) | 연구 보존 · 원문 시점 보존 | [server/execution.ts](../server/execution.ts) · [shared/memory.ts](../shared/memory.ts)<br>A09: 로컬모델 분담·자원 설계는 미도입. 소유 실행과 수동 검색만 대응표로 연결 |
| [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md) | 연구 보존 · 원문 시점 보존 | [shared/directory.ts](../shared/directory.ts) · [shared/memory.ts](../shared/memory.ts)<br>A09: 인격·감정·관계·성장과 수동 프로필/노트 구분. 연구 태그·출처 유지 |
| [docs/README.md](README.md) | 현행 안내 갱신 · 원문 시점 보존 | [server/index.ts](../server/index.ts) · [src/office/layout.ts](../src/office/layout.ts)<br>A02~A07: 최신 계약/초기 구현/연구의 진입점을 구분하고 이번 조사 연결 |
| [docs/YBH_Company_AI_Agent_Office_Research.md](YBH_Company_AI_Agent_Office_Research.md) | 보존 원문 유지 · 원문 시점 보존 | [server/collector.ts](../server/collector.ts) · [server/work.ts](../server/work.ts)<br>A09: 공식수집/공개프로젝트 조사와 현재 JSONL/Work 메타데이터 경로 구분. 별도 웹조사 대응표 연결 |
| [docs/YBH_Company_Integrated_Research_2026-10-28.md](YBH_Company_Integrated_Research_2026-10-28.md) | 보존 원문 유지 · 원문 시점 보존 | [server/execution.ts](../server/execution.ts) · [server/meetings.ts](../server/meetings.ts) · [shared/memory.ts](../shared/memory.ts)<br>A09: 01~10 장기 기술 설계와 제한된 단일실행/두역할/검색을 구분. 구조·모델·예시수치는 미채택 연구 |
| [docs/YBH_Company_Pre10_Research_2026-10-28.md](YBH_Company_Pre10_Research_2026-10-28.md) | 보존 원문 유지 · 원문 시점 보존 | [shared/contracts.ts](../shared/contracts.ts) · [src/rooms.ts](../src/rooms.ts)<br>A09: 초기 목표·결론 이력. 활동·수동단계·실행 소유권의 현재 계약과 대조표만 외부에 추가 |
| [docs/공간확장_작업분해_공동검토_GitHub_설계제안.md](공간확장_작업분해_공동검토_GitHub_설계제안.md) | 연구·제안 보존 · 원문 시점 보존 | [server/board.ts](../server/board.ts) · [server/github.ts](../server/github.ts) · [server/meetings.ts](../server/meetings.ts)<br>A09: 수동보드·PR읽기·제한회의 도입을 전체 자동협업 완료로 승격하지 않음 |
| [docs/공개구현_비교_초기설계_조사.md](공개구현_비교_초기설계_조사.md) | 연구 보존 · 원문 시점 보존 | [package.json](../package.json) · [server/collector.ts](../server/collector.ts)<br>초기 외부구현·렌더러·프로토콜 비교. 현행 Canvas/JSONL과 채택여부 연결; 외부 성능 주장은 재검증 제외 |
| [docs/구현_검증이력_관찰한계.md](구현_검증이력_관찰한계.md) | 이력 보존+시점 표시 · 원문 시점 보존 | [server/http.ts](../server/http.ts) · [server/hooks.ts](../server/hooks.ts) · [server/progress.ts](../server/progress.ts)<br>A10: 현재9테스트/실행중/읽기전용/Hooks미구현의 당시 시점 명시. 누적 본문과 과거 증거 유지 |
| [docs/동물직원_미니어처사무실_디자인제안.md](동물직원_미니어처사무실_디자인제안.md) | 연구·제안 보존 · 원문 시점 보존 | [src/office/appearance.ts](../src/office/appearance.ts) · [src/office/full-assets.ts](../src/office/full-assets.ts)<br>A09·A11: 초기 도형/4종 진단과 현행16종 제작을 구분. 원래 개선 방향·출처 유지 |
| [docs/렌더링_실행관리_협업_구조조사.md](렌더링_실행관리_협업_구조조사.md) | 연구 보존 · 원문 시점 보존 | [package.json](../package.json) · [server/execution.ts](../server/execution.ts) · [shared/contracts.ts](../shared/contracts.ts)<br>A09: 제안 렌더러·worktree·실행관리 구조를 현행 구현 명세로 전용하지 않음 |
| [docs/미도입기능_우선순위_도입제안.md](미도입기능_우선순위_도입제안.md) | 제안 보존+상태표 갱신 · 원문 시점 보존 | [server/index.ts](../server/index.ts) · [shared/memory.ts](../shared/memory.ts) · [server/meetings.ts](../server/meetings.ts)<br>A07·A09: 1~10 제한 첫구현/미도입 잔여/각 전용계약을 분리. 우선순위 원안과 판단 근거 유지 |
| [docs/아이소메트릭_화면_공간_행동_기준.md](아이소메트릭_화면_공간_행동_기준.md) | 현행 원칙 추출+연구 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/office/layout.ts](../src/office/layout.ts) · [src/Office.tsx](../src/Office.tsx)<br>A03~A05: 관측 의미·스타일 원칙은 유지하고 초기6공간/치수/좌표·가림 설명을 당시 설계로 분리 |
| [docs/에이전트세션_가상사무실_웹조사_통합로드맵.md](에이전트세션_가상사무실_웹조사_통합로드맵.md) | 연구 보존+대응표 갱신 · 원문 시점 보존 | [server/collector.ts](../server/collector.ts) · [server/hooks.ts](../server/hooks.ts) · [server/work.ts](../server/work.ts) · [server/execution.ts](../server/execution.ts)<br>A09: 관찰 JSONL·보완Hooks·소유AppServer를 분리. 단계별 도입조건은 제안으로 유지 |
| [docs/이벤트_복구_실행관리_설계제안.md](이벤트_복구_실행관리_설계제안.md) | 연구·제안 보존 · 원문 시점 보존 | [shared/contracts.ts](../shared/contracts.ts) · [server/store.ts](../server/store.ts) · [server/execution.ts](../server/execution.ts)<br>A09: Event/Run/승인/스케줄러의 제안 타입을 현행 Observation/수동보드/소유Run과 구분 |
| [docs/참조저장소_자료_출처목록.md](참조저장소_자료_출처목록.md) | 연구 진입점 유지 · 원문 시점 보존 | [package.json](../package.json) · [server/work.ts](../server/work.ts) · [src/Office.tsx](../src/Office.tsx)<br>A12: 외부 src/server/codex.ts는 내부 누락 아님. 참고·실제도입 구분 유지; 최신성 재검증 제외 |
| [docs/design/2026-10-23-room-concepts/README.md](design/2026-10-23-room-concepts/README.md) | 시안·제작 이력 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/Office.tsx](../src/Office.tsx)<br>원래8콘셉트·예시직원/상태는 운영관측이 아님. 상위목록·프롬프트·이동 경로 유지 |
| [docs/design/CONNECTED_FLOOR.md](design/CONNECTED_FLOOR.md) | 현행 계약 추출+이력 보존 · 원문 시점 보존 | [src/office/floor-plan.ts](../src/office/floor-plan.ts) · [src/office/architecture.ts](../src/office/architecture.ts) · [src/office/layout.ts](../src/office/layout.ts)<br>A03·A07: 연결형층·벽/문 공통계약 유지. 초기원본/배포미반영·검증은 dated 기록 |
| [docs/design/FLOOR_ASSETS.md](design/FLOOR_ASSETS.md) | 제작 후보·이력 보존 · 원문 시점 보존 | [scripts/prepare-floor-assets.mjs](../scripts/prepare-floor-assets.mjs) · [src/office/architecture.ts](../src/office/architecture.ts)<br>후보원본13종과 런타임재질등록을 구분. 후보 생성 완료를 앱완료로 바꾸지 않음 |
| [docs/design/FULL_IMPLEMENTATION.md](design/FULL_IMPLEMENTATION.md) | 초기 구현 이력 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/office/runtime.ts](../src/office/runtime.ts)<br>A04: 방당4명·대표좌석은 과거. FULL_OFFICE 이후 최신공간기준으로 연결 |
| [docs/design/FULL_OFFICE.md](design/FULL_OFFICE.md) | 초기 통합 이력 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/Office.tsx](../src/Office.tsx) · [src/office/design-furniture.ts](../src/office/design-furniture.ts)<br>A04: 대표1좌석·고정좌표·상태점 경고 보완; 원본프레임수/성능측정/검증개수 유지 |
| [docs/design/GITHUB_STATUS.md](design/GITHUB_STATUS.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [server/github.ts](../server/github.ts) · [shared/github.ts](../shared/github.ts) · [tests/github.test.ts](../tests/github.test.ts)<br>A07: 명시URL·origin대조·100개·캐시/조회간격과 code 부합. 당시281테스트/PR124 확인은 이력 |
| [docs/design/HOOK_OBSERVER.md](design/HOOK_OBSERVER.md) | 현행 통합경계 갱신+이력 보존 · 원문 시점 보존 | [server/hooks.ts](../server/hooks.ts) · [server/collector.ts](../server/collector.ts) · [scripts/manage-office-hooks.mjs](../scripts/manage-office-hooks.mjs)<br>A01·A07·A08: 제한두사건·JSONL유지·기본꺼짐은 부합. 남은 이력/알림 연결을 명시 |
| [docs/design/LAYOUT_EDITOR.md](design/LAYOUT_EDITOR.md) | 현행 유지+통합 전 인계 분리 · 원문 시점 보존 | [src/office/room-design.ts](../src/office/room-design.ts) · [src/layout-editor/validation.ts](../src/layout-editor/validation.ts) · [scripts/apply-room-layout.ts](../scripts/apply-room-layout.ts)<br>A06·A07: 공통JSON·256KiB·파일적용/별도worktree/검증기준은 부합. 고정baseSha는 예시임을 유지 |
| [docs/design/LIBRARY_RUNTIME.md](design/LIBRARY_RUNTIME.md) | 초기 적용 이력 보존 · 원문 시점 보존 | [src/Office.tsx](../src/Office.tsx) · [src/office/runtime.ts](../src/office/runtime.ts)<br>A04:4종/자료실만/서있는포즈는 최초단계. 현행16종·12방 진입점 연결 |
| [docs/design/MEMORY_RETRIEVAL.md](design/MEMORY_RETRIEVAL.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [shared/memory.ts](../shared/memory.ts) · [src/MemoryPanel.tsx](../src/MemoryPanel.tsx) · [tests/memory.test.ts](../tests/memory.test.ts)<br>A09:200자/8단어/20결과/5선택/90일·규칙검색은 부합. AI/벡터 도입으로 확대하지 않음 |
| [docs/design/OWNED_EXECUTION.md](design/OWNED_EXECUTION.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [server/execution.ts](../server/execution.ts) · [server/execution-config.ts](../server/execution-config.ts) · [server/codex-driver.ts](../server/codex-driver.ts)<br>A07·A12:읽기전용·2분중단요청/15분준비·기본꺼짐/별도worktree는 부합. local설정 부재는 정상 |
| [docs/design/PRIORITY_RELEASE.md](design/PRIORITY_RELEASE.md) | 통합 이력 갱신 · 원문 시점 보존 | [server/index.ts](../server/index.ts) · [server/history.ts](../server/history.ts) · [shared/history.ts](../shared/history.ts)<br>A01·A07:일반공유계약과History DTO의 지원 차이 표시. 머지·배포절차·실제운영결과는 별개 |
| [docs/design/README.md](design/README.md) | 시안 관리 유지+현재링크 정리 · 원문 시점 보존 | [scripts/docs-register.mjs](../scripts/docs-register.mjs) · [src/rooms.ts](../src/rooms.ts)<br>시안18장과프롬프트목록은 유지. 최신공간/모바일계약을 초기구현 링크보다 우선 안내 |
| [docs/design/REVIEW_MEETINGS.md](design/REVIEW_MEETINGS.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [server/meeting-source.ts](../server/meeting-source.ts) · [server/meetings.ts](../server/meetings.ts) · [server/meeting-lock.ts](../server/meeting-lock.ts)<br>A07·A09·A12:32KiB/1500줄·두순차역할·slot·수동결론은 부합. 실제모델2턴 검증은 이력 |
| [docs/design/STAFF_PROFILES.md](design/STAFF_PROFILES.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [server/directory.ts](../server/directory.ts) · [shared/directory.ts](../shared/directory.ts) · [src/use-directory.ts](../src/use-directory.ts)<br>A07·A09:수동ID/노트·100/1000/200·512KiB·Work연결제외·revision은 부합. 인격기억과 구분 |
| [docs/design/THOUGHT_PROGRESS.md](design/THOUGHT_PROGRESS.md) | 현행 계약 추출+계획 이력 보존 · 원문 시점 보존 | [server/progress.ts](../server/progress.ts) · [server/store.ts](../server/store.ts) · [src/ThoughtDetails.tsx](../src/ThoughtDetails.tsx)<br>A07·A10:공개요약/10개이력·비공개분석제외는 유지. 구현전 버림/PR51 미반영은 dated 기록 |
| [docs/design/USAGE_EVIDENCE.md](design/USAGE_EVIDENCE.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [server/usage.ts](../server/usage.ts) · [src/usage-state.ts](../src/usage-state.ts) · [tests/usage.test.ts](../tests/usage.test.ts)<br>A07:rollout표본·5분신선도·계정모델미확인·충전실미활성은 부합. 오래된 단독브랜치 인계는 이력 |
| [docs/design/details/README.md](design/details/README.md) | 시안 선택목록 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [docs/design/details/manifest.json](../docs/design/details/manifest.json)<br>52선택본+수정전16을 유지. 현재런타임과 시각원본의 차이는 별도 대응표 |
| [docs/design/details/VERIFICATION.md](design/details/VERIFICATION.md) | 시안 검증 이력 보존 · 원문 시점 보존 | [docs/design/details/manifest.json](../docs/design/details/manifest.json) · [docs/design/details/verification.json](../docs/design/details/verification.json)<br>파일/참조/선택본 완성판정과 실제App 접점검증을 분리. 과거판정 유지 |
| [docs/design/interactions/README.md](design/interactions/README.md) | 구현 이력 보존+후속링크 · 원문 시점 보존 | [src/office/station-model.ts](../src/office/station-model.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts)<br>A04·A05:앞두좌석/키보드트레이/뒤쪽대기 제한은 후속에서 대체. 기존176조합 아닌 당시검사 범위 유지 |
| [docs/design/interactions/REVIEW.md](design/interactions/REVIEW.md) | 심사 이력 보존 · 원문 시점 보존 | [src/office/contact-rig.ts](../src/office/contact-rig.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts)<br>A10:당시 fix→보완 심사와 제한된ship 범위 유지. 현행전체 승인으로 바꾸지 않음 |
| [docs/design/layout-phase1/REVIEW.md](design/layout-phase1/REVIEW.md) | 심사 이력 보존 · 원문 시점 보존 | [src/office/design-furniture.ts](../src/office/design-furniture.ts)<br>A10:1차 배치 구현 범위의ship이며 현재모든물리/업무성공 인증 아님 |
| [docs/design/mobile-layout-fix/README.md](design/mobile-layout-fix/README.md) | 현행 유지+증거 출처 보완 · 원문 시점 보존 | [src/mobile/style.css](../src/mobile/style.css) · [src/mobile/use-mobile.ts](../src/mobile/use-mobile.ts)<br>A10·중복§3:카드정렬/가로필터 동작은 유지. 동일회귀JSON의 실행출처를 구분 |
| [docs/design/mobile-layout-fix/finish-review.md](design/mobile-layout-fix/finish-review.md) | 심사 이력 보존 · 원문 시점 보존 | [src/mobile/style.css](../src/mobile/style.css) · [src/mobile/use-mobile.ts](../src/mobile/use-mobile.ts)<br>A10:좁은기존UI보완 ship. 데스크톱 캡처를 자산충실도 인증으로 승격하지 않음 |
| [docs/design/mobile-runtime/code-review.md](design/mobile-runtime/code-review.md) | 심사 이력 보존 · 원문 시점 보존 | [src/App.tsx](../src/App.tsx) · [src/mobile/MobileOffice.tsx](../src/mobile/MobileOffice.tsx)<br>A10:대칭Activity·초안보존 검토는 당시diff별 기록. 과거상태와 최종확인 시점 표시 |
| [docs/design/mobile-runtime/ui-review.md](design/mobile-runtime/ui-review.md) | 심사 이력 보존+최종절 연결 · 원문 시점 보존 | [src/mobile/style.css](../src/mobile/style.css) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A10:처음fix 이후 해결/경계검사가 존재. 삭제대신 상단에 당시최종절/후속장면교체 링크 |
| [docs/design/mobile-v1/review.md](design/mobile-v1/review.md) | 에셋 시안 심사 보존 · 원문 시점 보존 | [src/mobile-proof/main.tsx](../src/mobile-proof/main.tsx) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A05·A10:모바일합성시안의resolved 판정은 현재App 전체검증이 아님 |
| [docs/design/mobile-waiting/README.md](design/mobile-waiting/README.md) | 현행 유지+검증 절 분리 · 원문 시점 보존 | [src/mobile/state.ts](../src/mobile/state.ts) · [src/mobile/WaitingPortrait.tsx](../src/mobile/WaitingPortrait.tsx) · [src/App.tsx](../src/App.tsx)<br>선택우선최대3 대기직원/10초GET→SSE·Work미배치/초안보존은 현재 방장면 최대인원과 별도 |
| [docs/design/mobile-waiting/finish-review.md](design/mobile-waiting/finish-review.md) | 심사 이력 보존 · 원문 시점 보존 | [src/mobile/WaitingPortrait.tsx](../src/mobile/WaitingPortrait.tsx) · [src/mobile/MobileOffice.tsx](../src/mobile/MobileOffice.tsx)<br>A10:제공캡처·코드범위 ship. 독립브라우저 재실행/물리휴대폰 검증 아님 |
| [docs/design/office-proposal/REVIEW.md](design/office-proposal/REVIEW.md) | 시안 심사 이력 보존 · 원문 시점 보존 | [src/proposal/scene.ts](../src/proposal/scene.ts) · [src/proposal/layout.ts](../src/proposal/layout.ts)<br>A10:시안화면의 fix→ship과 모바일보완만 유지. 현행운영 검증으로 승격하지 않음 |
| [docs/design/room-ergonomics/README.md](design/room-ergonomics/README.md) | 후속경계 갱신+검증 보존 · 원문 시점 보존 | [src/office/station-model.ts](../src/office/station-model.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx)<br>A04·A05:40작업점/원탁4석 유지. 정적뒤쪽한프레임·모바일미반영은 이후대체 |
| [docs/design/details/01-library/README.md](design/details/01-library/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [src/office/contact-rig.ts](../src/office/contact-rig.ts)<br>자료실 A/B/C/D 선택본·의자/책상 차이 유지. 현행독서접점/골반원본과 분리 |
| [docs/design/details/02-development/README.md](design/details/02-development/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts)<br>개발실 선택본·책상가구 확대/전신직원 비율은 제안. 현재컴퓨터석 계약과 분리 |
| [docs/design/details/03-user-briefing/README.md](design/details/03-user-briefing/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [src/rooms.ts](../src/rooms.ts)<br>사용자자리 보드·방문좌석·입력대기 예시와 실제input활동 의미 구분 |
| [docs/design/details/04-planning-room/README.md](design/details/04-planning-room/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [src/office/station-model.ts](../src/office/station-model.ts)<br>회의실 원탁2안·A/C/D 배치검토는 원문 유지. 현재4좌석/활동표현과 구분 |
| [docs/design/details/05-information-search/README.md](design/details/05-information-search/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/room-designs.json](../src/office/room-designs.json) · [src/office/contact-rig.ts](../src/office/contact-rig.ts)<br>정보검색 키오스크/공유자료 예시와 현재낮은화면/측면접근 접점은 다른단계 |
| [docs/design/details/06-server-room/README.md](design/details/06-server-room/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/layout.ts](../src/office/layout.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>서버실 랙/착석 시안은 현행6작업점·8×6.8의 치수원본 아님 |
| [docs/design/details/07-inspection-room/README.md](design/details/07-inspection-room/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>검사실 검토자좌석·작업대 수 차이와 선택버전 보존. 성공상태는 예시 |
| [docs/design/details/08-testing-room/README.md](design/details/08-testing-room/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>실험실 기기 수·시나리오보드·상태 예시 보존. 실제테스트성공의근거 아님 |
| [docs/design/details/09-shared-review/README.md](design/details/09-shared-review/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [server/meetings.ts](../server/meetings.ts) · [src/office/room-designs.json](../src/office/room-designs.json)<br>동물직원 참석예시와 실제두AI역할 검토는 다른계약. 산출물버전 표현의 원안 유지 |
| [docs/design/details/10-production-studio/README.md](design/details/10-production-studio/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/office/desk-drawing.ts](../src/office/desk-drawing.ts)<br>제작도구·프리뷰는 시각제안. 실제production단계/펜접점은 현행계약으로 연결 |
| [docs/design/details/11-break-lounge/README.md](design/details/11-break-lounge/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/rooms.ts](../src/rooms.ts) · [src/office/runtime.ts](../src/office/runtime.ts)<br>휴식·커피 장면은 합성예시. 침묵을 실제휴식/업무중단으로 추정하지 않는 현행경계 유지 |
| [docs/design/details/12-quota-waiting/README.md](design/details/12-quota-waiting/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/usage-state.ts](../src/usage-state.ts) · [src/rooms.ts](../src/rooms.ts)<br>한도·재개상태 디자인은 제안. 현재계정/모델범위미확인과 충전실비활성화 명시적연결 |
| [docs/design/details/13-floor-layout/README.md](design/details/13-floor-layout/README.md) | 시안·검토 이력 보존 · 원문 시점 보존 | [src/office/floor-plan.ts](../src/office/floor-plan.ts) · [src/office/layout.ts](../src/office/layout.ts)<br>층번호·넓은조감도·가구축소는 원안. 현재방좌표·치수·문/충돌 원본으로 사용하지 않음 |
<!-- doc-dispositions:U007:end -->

대응표 검사: `node scripts/check-doc-dispositions.mjs`. 보호 원문/sourceManifest와88개 항목의 무결성은 `node scripts/improvement-backlog.mjs --check`로 별도 확인한다.

대응표 회귀는 `node --test --test-isolation=none --test-concurrency=1 tests/doc-dispositions.test.mjs`로 직접 실행한다. 기존 yarn test의 tests/*.test.ts 선택에는 이 .mjs 파일이 포함되지 않는다.
