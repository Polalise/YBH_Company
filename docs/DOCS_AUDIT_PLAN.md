# docs 본문·코드 대조 조사와 정리 계획

조사일: 2026-10-29 (한국 시간). 기준: main `f2c15a8` / PR #152까지. 이슈 #153. 조사와 후속 정리 계획이며 기존 연구·검증 원문을 일괄 수정하거나 기능을 변경하지 않았다.

[전체 파일 관리 대장](DOCUMENT_REGISTER.md) · [파일별 조사 스냅샷](DOCS_AUDIT_EVIDENCE.json) · [문서 안내](README.md)

## 1. 결론과 조사 범위

우선순위는 **과거 조회의 Hooks 제외 경계 명시 → 현재 제품·공간·모바일 계약 정리 → 과거 문서의 시점 표시 → 연구·시안의 보존 관계 정리**다. 기능을 구현했다고 원래 연구 제안 전체를 완료 처리하거나, 과거의 테스트 개수를 최신 개수로 덮어쓰지 않는다.

기준 대장의 852개를 모두 조사 범위에 넣었다. Markdown 83개, TXT 88개, HTML 9개, JSON 171개는 전체 텍스트를 읽어 제목·상태/수치/경로 주장 후보·링크·중복을 기계 조사했다. 그중 코드 관련 주요 주장과 문서 간 충돌 후보를 현재 구현·설정·테스트 본문에 대조한 결과와 처분은 §2·§5에 기록한다. PDF 1개는 42쪽 전체 텍스트를 추출해 가상 설정과 구현 대상을 구분했다. 이미지·WebP·영상 500개는 기존 설명·파일 해시·출처 연결·보존 관계를 조사했다.

**이것은 모든 문장의 진실성 인증이 아니다.** 긴 연구 문서는 저장소와 접하는 범위·현재 상태·제안/가상 데이터 구분을 대조했다. 논문·외부 제품·모델 성능·라이선스·URL의 최신성, 모든 이미지/영상의 픽셀과 동작, PDF 레이아웃, 실제 운영·휴대폰 인증은 재검증하지 않았다. TXT 생성 프롬프트의 의도를 실제 앱 계약으로 취급하지 않는다. JSON의 파싱 성공과 과거 검증 수치를 현재 실행 성공으로 취급하지 않는다.

조사 스냅샷은 **기준 852개 자료**를 고정한다. 이번 보고서·증거 JSON이 추가되어 이후 전체 관리 대장 파일 수는 늘어난다. 기준 자료 수와 현재 저장소 파일 수를 혼동하지 않는다. 자동 조사 원문은 로컬 `output/docs-audit/scan.json`, PDF 추출문은 `output/docs-audit/settingbook.txt`이며 개인정보·설정 비밀을 새로 수집하지 않았다.

## 2. 확인한 불일치와 처리 판단

### A01. 과거 조회·인계는 Hooks 사건을 제외한다 — P1, 구현 경계/통합 후속

- 문서 근거: [HOOK_OBSERVER.md](design/HOOK_OBSERVER.md)의 마지막 인계 절은 3순위 이력 DTO·source/kind 허용 목록에 두 hook 종류를 연결해야 한다고 남겼다. [PRIORITY_RELEASE.md](design/PRIORITY_RELEASE.md)의 통합 조정은 공유 계약의 Hooks kind/source 지원과 각 기능의 통합을 설명한다. **일반 Observation 지원을 History DTO 지원으로 읽으면 안 된다.** 현재 문서가 Hooks 이력 지원 완료를 직접 보장한다고 단정하지 않는다.
- 코드 근거: [server/history.ts](../server/history.ts) 10행 kinds는 6종만 허용하고, 48행은 source를 rollout/claude로 제한한다. [shared/history.ts](../shared/history.ts) 7행 source도 두 종류다. 반면 [shared/contracts.ts](../shared/contracts.ts) 14행과 [server/hooks.ts](../server/hooks.ts) 29행은 permission.requested/session.ended 및 hook source를 지원한다. [tests/history.test.ts](../tests/history.test.ts)에는 두 hook 종류의 조회·인계 사례가 없다.
- 합성 재현: 메모리 DB의 snapshot용 근거에는 `baseline`, `permission`, `ended` 3건이 저장됐지만 HistoryReader 결과는 `baseline` 1건, skipped=2였다. 운영 DB·수집기·모델을 사용하지 않았다.
- 계획: HISTORY_HANDOFF·HOOK_OBSERVER·통합 안내에 현재 제외 범위를 먼저 명시한다. 이어 **별도 코드 작업**으로 hook source/kind·정확한 결과 문구·인계 직렬화·재시작/필터 회귀를 함께 지원할지 결정한다. 문구만 ‘지원’으로 바꾸지 않는다.

### A02. 최상위 확정 범위 안에 초기 제품 상태가 남아 있다 — P1, 현재 기준과 과거 로드맵 분리

- [확정 범위·로드맵](관찰기_확정범위_Claude_휴대폰_로드맵.md) 8행은 Nest/Loop만 등록 대상으로 서술하고, 47행은 provider 구분·rollout 외 evidence 부재, 70행은 Claude 어댑터 미구현, 78행은 snapshot/SSE·GET/HEAD뿐이라고 서술한다. 끝의 8~10순위 추가 승인과 첫 절의 Hooks 갱신은 존재하므로 파일 전체가 미갱신인 것은 아니다.
- [config/projects.json](../config/projects.json)은 office까지 3개 프로젝트, [server/claude.ts](../server/claude.ts)는 제공자별 ID·정규화, [server/collector.ts](../server/collector.ts)는 Claude/Hooks 수집을 가진다. [server/http.ts](../server/http.ts) 77~99행에는 실행·회의·보드·directory의 제한된 로컬 POST가 있다. 관측 서버의 loopback 제한과 원격 중계기의 GET/HEAD 정책은 여전히 유효하다.
- 계획: 파일 앞에 현재 지원 표와 현재 제외 표를 한 번 둔다. 2026-10-21 조사 절은 ‘당시 상태’로 보존하고 기존 승인 원문·날짜를 바꾸지 않는다. 로컬 쓰기와 외부 조회 전용 정책을 별도 열로 정리한다.

### A03. NAVIGATION·검증 평면의 방 크기/가구 설명은 현행 값이 아니다 — P1, 현재 계약 추출

- [NAVIGATION.md](design/NAVIGATION.md) 17·33·63행의 ‘가구 배경 위에 직원’, ‘동일 4×4 격자’, ‘10개 방이 한 장 조립 가구’ 설명, [VERIFICATION_LAYOUT.md](design/VERIFICATION_LAYOUT.md) 9행의 서버실8×6.5/나머지4×4 설명은 후속 공유 배치와 다르다.
- 현행 [room-designs.json](../src/office/room-designs.json)은 12개 방의 서로 다른 크기(자료실7.5×6.5, 개발실7.2×5.8, 서버실8×6.8 등)를 가진다. [design-furniture.ts](../src/office/design-furniture.ts) 5~16행은 공통 Study의 개별 item 변환을 사용한다. [layout.ts](../src/office/layout.ts) 12~45행은 공통 자리·방 크기·탭별 평면을 사용한다.
- 계획: 현행 방 크기·탭별 원점·정원·렌더링 경계의 기준을 한 문서에 추출한다. 이 두 파일의 기존 측정·변경 전 설명은 날짜별 검증 이력으로 보존한다. 과거 캡처를 최신 평면 증거로 재사용하지 않는다.

### A04. FULL_OFFICE의 대표 좌석·고정 좌표·상태점 정책은 단계 이력이다 — P1, 최신 진입점 교체

- [FULL_OFFICE.md](design/FULL_OFFICE.md) 9~11행은 같은 고정 좌표와 방당 대표 작업석1+대기3을 설명하며, 후속 #41 절에는 최대3 말풍선·말풍선 모서리 상태점 설명이 있다. 상단 경고는 주로 재도색 변경만 안내한다. [FULL_IMPLEMENTATION.md](design/FULL_IMPLEMENTATION.md)·[LIBRARY_RUNTIME.md](design/LIBRARY_RUNTIME.md)도 이전 단계의 제한을 가진다.
- 현행 [layout.ts](../src/office/layout.ts) 12~19행은 모든 authored station을 사용하고 서버실6/나머지4를 적용한다. [Office.tsx](../src/Office.tsx) 139행은 상태점을 캐릭터 옆 별도 dotAnchor에 고정한다. 렌더링·좌표는 A03의 공통 배치를 따른다.
- 계획: FULL_OFFICE는 초기 통합 이력으로 명시하고 현재 사용법의 기본 링크는 새 현행 공간 계약으로 전환한다. 기존 프레임 수·에셋 수·테스트 수·성능 측정은 원래 시점으로 남긴다.

### A05. 모바일 초기 문서의 3개 작업실·별도 장면 설명이 남아 있다 — P1, 모바일 현재 기준 통합

- [mobile-runtime/README.md](design/mobile-runtime/README.md) 7행은 작업실 최대3곳의 간략 Canvas, 13행은420ms 프레임 예약을 설명한다. [room-ergonomics/README.md](design/room-ergonomics/README.md)의 한계, [contact-poses/README.md](design/contact-poses/README.md)의 표현 범위, [action-cycles/README.md](design/action-cycles/README.md)의 마지막 부분은 모바일을 별도 간략 장면/미반영이라고 설명한다.
- 현행 [MobileScene.tsx](../src/mobile/MobileScene.tsx) 5·14~28행은 12개 방 선택, sceneSessions, 공유 Office 렌더러와 seatedCycles를 사용한다. [mobile-room-interactions/README.md](design/mobile-room-interactions/README.md)와 [contact-surfaces/README.md](design/contact-surfaces/README.md)는 이 후속 반영을 설명한다. 기존420ms 설명을 공유 Office의 모든 애니메이션 주기로 사용하면 안 된다.
- 계획: mobile-runtime 안내를 현행 상위 진입점으로 갱신하되 최초3종 작업석·회전 결함·검증 개수는 당시 이력 절에 남긴다. 나머지 세 문서의 ‘모바일 미반영’은 후속 적용 링크로 경계를 표시한다.

### A06. 정적 시안 JSON과 현재 공통 배치 원본을 구분해야 한다 — P2, 보존+참조 정리

- [room-studies-v2](design/room-studies-v2/README.md)는 38개 접근점·뒤쪽 착석 미제작을 기록하고, [office-proposal](design/office-proposal/README.md)은 합성24명·38목적점·오프라인 실행을 기록한다. 당시 시안 설명으로는 유효하다.
- 현행 원본은 [room-designs.json](../src/office/room-designs.json)이며 총40개의 authored station을 가진다. [room-design.ts](../src/office/room-design.ts) 1~12행에서 읽고, [scripts/room-studies-v2-layout.ts](../scripts/room-studies-v2-layout.ts)는 호환 re-export다. [LAYOUT_EDITOR.md](design/LAYOUT_EDITOR.md)는 이 관계를 이미 정확히 설명한다.
- 계획: layout.json/floor-plan.json을 현재 런타임 원본처럼 취급하지 않는다. 시안 숫자38을40으로 치환하지 말고 스냅샷의 적용 시점과 후속 원본 링크를 추가한다. 재생성 명령이 현행 공통 데이터를 사용하면 당시 스냅샷과 다른 결과가 될 수 있음을 안내한다.

### A07. 기능 문서의 통합 전 인계와 현재 사용법이 섞여 있다 — P2, 계약/검증/인계 절 분리

- HISTORY_HANDOFF·STAFF_PROFILES·LAYOUT_EDITOR·USAGE_EVIDENCE·OWNED_EXECUTION·MEMORY_RETRIEVAL·REVIEW_MEETINGS에는 ‘운영 반영 기록 아님’, 예전 main SHA, 다른 우선순위 PR을 합치지 않았다는 기록이 있다. HOOK_OBSERVER에는 2→3→4 통합 시 해야 할 일도 남아 있다.
- 현행 [server/index.ts](../server/index.ts) 25·32행은 기능들을 함께 연결한다. baseline Git 이력에는 PR #150·#152가 있다. **main 포함은 실제 운영 배포·opt-in 활성화의 증거가 아니다.** 과거 ‘이 구현 작업에서 운영 미변경’도 거짓으로 고칠 이유가 없다.
- 계획: 각 기능의 사용법·설정·제한을 현행 계약 절로 유지하고, 당시 기준 SHA·테스트 수·독립 브랜치 인계를 dated 기록으로 내린다. 통합 완료/남은 공통 경계는 PRIORITY_RELEASE 한 곳에서 연결한다. A01을 누락된 통합 후속으로 명시한다.

### A08. Hooks 권한 요청은 주의 사건 알림과 같은 기능이 아니다 — P2, 기능 간 경계 명시

- [ATTENTION.md](design/ATTENTION.md) 20행과 [attention-state.ts](../src/attention-state.ts) 30~34행은 input tool.started와 failed tool.completed만 사건으로 만든다. 별도 permission.requested는 이 분류기에 없다. Hooks는 해당 사건을 저장하지만 입력 대기 phase나 승인 응답으로 승격하지 않는다.
- 이것은 문서의 직접적인 거짓 약속이나 결함으로 확정하지 않는다. 제목·상위 안내만 보고 ‘권한 요청 hook이면 모두 주의 목록/알림에 뜬다’고 확대 해석하기 쉬운 통합 경계다.
- 계획: ATTENTION·HOOK_OBSERVER의 지원 표를 연결하고 이력/목록/알림/phase를 각각 표시한다. hook 알림을 추가하려면 별도 요구사항과 replay·중복·권한 세부 분류 테스트가 필요하다.

### A09. 연구의 기억·인격·자동화 설계는 현행 기능과 동의어가 아니다 — P2, 원문 보존

- 로컬 LLM 분담·성격/관계/기억·공간확장·초기3종 설계·웹 조사·보존 연구3종·PDF 설정집에는 목표 모델·상태기계·DB·역할·자동 회의·기억 구조가 있다. 실제 계약으로 채택한 범위와 연구 제안 전체가 다르다.
- 현행 [shared/directory.ts](../shared/directory.ts)·[server/directory.ts](../server/directory.ts)는 수동 프로필/노트, [shared/memory.ts](../shared/memory.ts) 2~30행은 NFKC 일치 검색·최대20결과/5선택·규칙 제안이다. [server/execution.ts](../server/execution.ts)·[server/meetings.ts](../server/meetings.ts)는 사용자 시작·두 역할 한정 실행이며, 스케줄러·자율 생활·벡터 DB·직원 감정/관계 엔진을 구현한 것이 아니다.
- 계획: 연구·가상 인물 원문은 유지하고 문서 밖에 ‘구현됨 / 제한된 첫 범위 / 미도입’ 대응표를 둔다. 보존 연구3개는 사용자의 원문 보존 의도를 유지한다. 연구 중복을 이유로 삭제하거나 현재 코드에 맞춰 논문·가상 예시를 개작하지 않는다. 외부 원문의 최신성 조사는 별도 범위다.

### A10. 누적 검증 문서의 현재형·중간 심사 판정은 시점 오해를 만든다 — P2, 검증 이력 보존

- [구현·검증 이력](구현_검증이력_관찰한계.md) 64·80~97행에는 ‘읽기 API만’, ‘현재9개’, ‘production 실행 중’, Hooks 미구현이 있다. 뒤쪽에는 수동 보드·Work·진행 요약 등 후속 기록이 추가되어 있다.
- [mobile-runtime/ui-review.md](design/mobile-runtime/ui-review.md)는 첫 판정 fix 이후 해결·브라우저 확인을 같은 파일 뒤에 기록한다. 기존 검토 자체는 모순이 아니라 시간 순 이력이다. 현재 MobileScene은 A05처럼 교체되어 과거 라벨 계산식도 현행 코드 설명이 아니다.
- 계획: 이력 문서 앞에 기준 시점·범위·최종 확인 절 링크를 둔다. 중간 fix/ship을 삭제하지 않고 해당 버전의 판정으로 남긴다. 테스트9/111/173/248/356 같은 과거 수치를 최신 수치로 일괄 치환하지 않는다. 현재 운영 여부는 실시간 근거 없이는 기입하지 않는다.

### A11. 도구·재생성·성능 예산은 설치/측정 시점과 현재 계약을 나눠야 한다 — P2

- TOOLCHAIN·IMPLEMENTATION_PLAN의 도구 실패/설치 경로, ASSETS/FULL_OFFICE의 에셋 개수와 작업집합 추산은 당시 자료다. 구현 계획 안에는 ‘아직 생성하지 않은 제안 경로’와 후속 구현 결과가 공존한다.
- 현행 [package.json](../package.json)은 React19·Canvas 기반 의존성을 유지하며 Pixi/Three runtime은 없다. 현재 full-v3 catalog는431항목으로 contact-surfaces의 최신 수치와 맞는다. [arm-rig.ts](../src/office/arm-rig.ts) 4행의 .18/.17u도 최신 팔 문서와 맞는다. 과거278/310/347항목은 과거 이력으로 보존한다.
- 계획: 재현 절은 입력 원본·기준 버전·실행 환경과 생성 대상 덮어쓰기 순서를 적고, 실패/성능 추산은 당시 환경으로 명시한다. 오래된 prepare-seated-back을 최신 골반 등록 뒤에 실행하면 덮어쓴다는 경고는 유지한다. 도구 재설치·모델 호출·운영 실행은 이번 조사로 승인하거나 재현하지 않는다.

### A12. 경로 검사 후보3개는 실제 깨진 저장소 참조가 아니다 — P3, 오탐 제외

- OWNED_EXECUTION·REVIEW_MEETINGS의 `config/execution.local.json` 2건은 사용자 로컬 생성·Git 제외 파일이며 [execution.example.json](../config/execution.example.json)·[execution-config.ts](../server/execution-config.ts)가 계약을 제공한다.
- [참조 출처 목록](참조저장소_자료_출처목록.md) 45행의 `src/server/codex.ts`는 외부 basriayaz/pixel-office의 경로다. 내부 파일을 만들거나 링크 오류로 수정하지 않는다.
- 전체 Markdown/TXT/HTML의 로컬 Markdown 파일 링크는 자동 조사에서 누락0이었다. 이는 외부 링크·절 anchor·코드블록 내 모든 경로의 최신성 검증을 뜻하지 않는다.

## 3. 중복·보존 판단

| 묶음 | 확인 결과 | 계획 |
| --- | --- | --- |
| 전체 Markdown 본문 | 파일 전체 해시가 같은 Markdown 0쌍. 140자 이상 동일 산문은 초기4문서 상단의 공통 우선순위 안내1묶음 | 공통 안내는 의도된 중복으로 유지. 파일 삭제 근거가 아님 |
| action-cycles/contact-poses 캡처 | editing/meeting/planning/quota의 PNG4쌍 동일 | 변경되지 않은 장면을 단계별 증거로 재사용한 것으로 해석 가능. 출처·버전 링크를 먼저 보완하고 바이트 같다는 이유만으로 지우지 않음 |
| interactions PNG sidecar |85개 JSON이 같은 출처 메타데이터 | 공통 생성 출처 설명. 미래에는 폴더 공통 manifest+개별 참조로 줄일 수 있으나 기존 이미지 연결·프롬프트 보존을 확인한 뒤 변경 |
| layout-phase1 PNG sidecar |21개 JSON 동일 | 위와 같은 보존 원칙 적용 |
| mobile-layout-fix regression / mobile-runtime functional | JSON2개 동일, 모두 동일5개 검사 문구·canvasDrawsPer2Seconds=6 | 같은 결과만으로 새 실행/독립 재검증 여부를 입증할 수 없음. 각각의 실행 SHA·시각·명령/원 로그를 연결하거나 ‘동일 회귀 결과 참조’로 명시. 복사 조작이나 미실행으로 단정하지 않음 |
| mobile-runtime error 캡처 | error-decode/error-image PNG2개 동일 | 같은 오류 UI일 수 있음. 다른 오류를 주입한 검사는 JSON/스크립트로 구분. 화면만으로 원인 분리가 검증됐다고 주장하지 않음 |
| 연구·기획·시안 간 주제 중복 | 보존 연구3종, 초기 설계3종, 웹 조사·출처목록, 방 시안v1/v2/오프라인 시안이 같은 주제를 반복 | 연구·비교·이력·현재 계약의 역할을 분리하고 링크로 통합. 고유 출처·한계·승인 원문을 보존 |

정확히 같은 파일은 **8묶음·118파일(추가 사본110개)**이다. 이는 삭제 추천 수가 아니다. 같은 카탈로그/장면 설명도 계약과 당시 증거가 다르면 두 자료가 필요하다. 시안52개/수정전16개, 프롬프트87개와 추가 후보1개, PDF 가상 설정은 모두 보존한다.

## 4. 후속 실행 순서와 완료 조건

| 단계 | 변경 범위 | 구체적 작업 | 완료 조건 |
| --- | --- | --- | --- |
| 1. 통합 경계 명시 | A01·A08, HISTORY_HANDOFF/HOOK_OBSERVER/ATTENTION/PRIORITY_RELEASE | 현행 지원·제외 표 연결. Hooks 이력 코드 보완 여부를 별도 작업으로 분리 | 저장·snapshot·과거조회·인계·알림의 각 범위가 서로 구분됨. 코드 보완 시 hook 두 종류의 요청→저장→조회→인계 회귀가 새로 통과 |
| 2. 현행 기준 정리 | A02~A05, 범위·공간·모바일 문서 | 현행 요약을 앞에 두고 과거 절은 dated 기록으로 이동. 공간 계약은 한 곳에 방 크기·정원·공통 원본·상태점/접점/모바일 공유를 정리 | 핵심 값과 코드가 일치하고 INDEX·루트README·docs/README가 최신 진입점 하나를 가리킴 |
| 3. 기능별 계약 분리 | A06·A07·A11 | 사용법/설정/제한과 과거검증/통합전 인계를 나눔. 스냅샷 재생성·덮어쓰기 경계 표시 | 예제는 안전한 별도worktree·포트·DB로 재현 가능. 과거 숫자는 버전에 귀속되고 운영 상태와 혼동되지 않음 |
| 4. 연구·이력 보존 정리 | A09·A10, 연구·시안·심사 자료 | 이동보다 상단 상태/후속링크를 우선. 연구 대응표와 검증 버전 관계 추가 | 보존 원문의 본문·출처·예외 손실0. 초기/수정전 시안과 각 심사 판정 유지. 장기 제안이 현행 구현으로 표시되지 않음 |
| 5. 중복·검증 출처 정비 | §3 | 실행 SHA·시각·명령·원로그/공통 manifest 연결. 반복 운영 메모·한도예약 인계는 제품 계약과 분리 | 같은 결과를 두 독립 실행의 증거로 세지 않음. 파일을 통합할 때 출처·sidecar·참조·갤러리 링크 보존 |
| 6. 대장·링크 검증 | 모든 변경 | 파일별 처분 갱신·대장 재생성·내부 링크/정규화 해시·기존 검사 | `node scripts/docs-register.mjs --check`, diff 점검 통과. 코드 변경이 있으면 관련 테스트와 전체 타입·빌드 통과 |

각 단계는 별도 이슈·worktree·PR로 진행한다. 이번 계획에서 기존 원문 이동·삭제나 Hooks 코드 보완을 실행하지 않았다. main의 기존 사용자 첨부·운영 서버·DB·인증/로컬 실행 설정은 변경하지 않는다. 이미 보존한 원문3개는 별도 삭제 결정 없이 통합 삭제하지 않는다.

## 5. 기준 Markdown83개 문서별 처분표

‘갱신’은 후속 작업 계획이다. ‘유지’도 본문의 모든 문장·외부 출처가 영구적으로 옳다는 인증이 아니다. 코드 대조 범위는 해당 행과 A항목에 한정한다. 연구·심사·시안은 전체 텍스트 조사 뒤 코드와 접하는 범위를 분류했으며 외부 사실/픽셀의 전수 검증을 대신하지 않는다.

<!-- DOCUMENT_DECISIONS:BEGIN -->
| 문서 | 처분 계획 | 코드·자료 대조 범위 | 근거와 필요한 정리 |
| --- | --- | --- | --- |
| [docs/AI직원_로컬LLM_Codex_분담설계_조사.md](<AI직원_로컬LLM_Codex_분담설계_조사.md>) | 연구 보존 | [server/execution.ts](<../server/execution.ts>) · [shared/memory.ts](<../shared/memory.ts>) | A09: 로컬모델 분담·자원 설계는 미도입. 소유 실행과 수동 검색만 대응표로 연결 |
| [docs/AI직원_성격_관계_기억_연구설계.md](<AI직원_성격_관계_기억_연구설계.md>) | 연구 보존 | [shared/directory.ts](<../shared/directory.ts>) · [shared/memory.ts](<../shared/memory.ts>) | A09: 인격·감정·관계·성장과 수동 프로필/노트 구분. 연구 태그·출처 유지 |
| [docs/DOCUMENT_REGISTER.md](<DOCUMENT_REGISTER.md>) | 관리 갱신 | [scripts/docs-register.mjs](<../scripts/docs-register.mjs>) | 현재 대장 역할 유지. 이번 본문 대조의 범위·보고서 링크를 별도 제공하고 전행 최신성 인증으로 바꾸지 않음 |
| [docs/README.md](<README.md>) | 현행 안내 갱신 | [server/index.ts](<../server/index.ts>) · [src/office/layout.ts](<../src/office/layout.ts>) | A02~A07: 최신 계약/초기 구현/연구의 진입점을 구분하고 이번 조사 연결 |
| [docs/REMOTE_ACCESS.md](<REMOTE_ACCESS.md>) | 현행 유지 | [scripts/remote-gateway.mjs](<../scripts/remote-gateway.mjs>) · [scripts/remote-gateway.test.mjs](<../scripts/remote-gateway.test.mjs>) | GET/HEAD·15초·4310/4311·실행/회의 차단은 코드와 부합. 운영 설치/인증 상태는 실시간 검증 없이 갱신하지 않음 |
| [docs/YBH_Company_AI_Agent_Office_Research.md](<YBH_Company_AI_Agent_Office_Research.md>) | 보존 원문 유지 | [server/collector.ts](<../server/collector.ts>) · [server/work.ts](<../server/work.ts>) | A09: 공식수집/공개프로젝트 조사와 현재 JSONL/Work 메타데이터 경로 구분. 별도 웹조사 대응표 연결 |
| [docs/YBH_Company_Integrated_Research_2026-10-28.md](<YBH_Company_Integrated_Research_2026-10-28.md>) | 보존 원문 유지 | [server/execution.ts](<../server/execution.ts>) · [server/meetings.ts](<../server/meetings.ts>) · [shared/memory.ts](<../shared/memory.ts>) | A09: 01~10 장기 기술 설계와 제한된 단일실행/두역할/검색을 구분. 구조·모델·예시수치는 미채택 연구 |
| [docs/YBH_Company_Pre10_Research_2026-10-28.md](<YBH_Company_Pre10_Research_2026-10-28.md>) | 보존 원문 유지 | [shared/contracts.ts](<../shared/contracts.ts>) · [src/rooms.ts](<../src/rooms.ts>) | A09: 초기 목표·결론 이력. 활동·수동단계·실행 소유권의 현재 계약과 대조표만 외부에 추가 |
| [docs/design/2026-10-23-room-concepts/README.md](<design/2026-10-23-room-concepts/README.md>) | 시안·제작 이력 보존 | [src/rooms.ts](<../src/rooms.ts>) · [src/Office.tsx](<../src/Office.tsx>) | 원래8콘셉트·예시직원/상태는 운영관측이 아님. 상위목록·프롬프트·이동 경로 유지 |
| [docs/design/ASSETS.md](<design/ASSETS.md>) | 제작·검증 이력 보존 | [scripts/prepare-office-assets.mjs](<../scripts/prepare-office-assets.mjs>) · [src/office/full-assets.ts](<../src/office/full-assets.ts>) | A11: 첫두공간 정적후보/원본 규격과 후속카탈로그 구분. 당시 수량 유지 |
| [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) | 검증 이력 보존 | [src/asset-lab/AssetLab.tsx](<../src/asset-lab/AssetLab.tsx>) · [scripts/verify-asset-lab.js](<../scripts/verify-asset-lab.js>) | A11: 고정예시·비운영 검증실과 실제App 연결을 구분. 과거96테스트/프레임한계 유지 |
| [docs/design/ATTENTION.md](<design/ATTENTION.md>) | 현행 경계 갱신+검증 보존 | [src/attention-state.ts](<../src/attention-state.ts>) · [src/use-attention.ts](<../src/use-attention.ts>) | A08:200/2000/2분·전경알림 계약은 부합. Hooks권한요청 제외와 서버과거조회가 별도임을 연결 |
| [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) | 현행 계약 추출+이력 보존 | [src/office/floor-plan.ts](<../src/office/floor-plan.ts>) · [src/office/architecture.ts](<../src/office/architecture.ts>) · [src/office/layout.ts](<../src/office/layout.ts>) | A03·A07: 연결형층·벽/문 공통계약 유지. 초기원본/배포미반영·검증은 dated 기록 |
| [docs/design/FLOOR_ASSETS.md](<design/FLOOR_ASSETS.md>) | 제작 후보·이력 보존 | [scripts/prepare-floor-assets.mjs](<../scripts/prepare-floor-assets.mjs>) · [src/office/architecture.ts](<../src/office/architecture.ts>) | 후보원본13종과 런타임재질등록을 구분. 후보 생성 완료를 앱완료로 바꾸지 않음 |
| [docs/design/FULL_IMPLEMENTATION.md](<design/FULL_IMPLEMENTATION.md>) | 초기 구현 이력 보존 | [src/office/layout.ts](<../src/office/layout.ts>) · [src/office/runtime.ts](<../src/office/runtime.ts>) | A04: 방당4명·대표좌석은 과거. FULL_OFFICE 이후 최신공간기준으로 연결 |
| [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) | 초기 통합 이력 보존 | [src/office/layout.ts](<../src/office/layout.ts>) · [src/Office.tsx](<../src/Office.tsx>) · [src/office/design-furniture.ts](<../src/office/design-furniture.ts>) | A04: 대표1좌석·고정좌표·상태점 경고 보완; 원본프레임수/성능측정/검증개수 유지 |
| [docs/design/GITHUB_STATUS.md](<design/GITHUB_STATUS.md>) | 현행 유지+검증 절 분리 | [server/github.ts](<../server/github.ts>) · [shared/github.ts](<../shared/github.ts>) · [tests/github.test.ts](<../tests/github.test.ts>) | A07: 명시URL·origin대조·100개·캐시/조회간격과 code 부합. 당시281테스트/PR124 확인은 이력 |
| [docs/design/HISTORY_HANDOFF.md](<design/HISTORY_HANDOFF.md>) | 현행 지원범위 갱신 | [server/history.ts](<../server/history.ts>) · [shared/history.ts](<../shared/history.ts>) · [tests/history.test.ts](<../tests/history.test.ts>) | A01:30일/50건/5000후보/500화면/100선택은 부합. hook source/kind 제외 명시와 보완 분리 |
| [docs/design/HOOK_OBSERVER.md](<design/HOOK_OBSERVER.md>) | 현행 통합경계 갱신+이력 보존 | [server/hooks.ts](<../server/hooks.ts>) · [server/collector.ts](<../server/collector.ts>) · [scripts/manage-office-hooks.mjs](<../scripts/manage-office-hooks.mjs>) | A01·A07·A08: 제한두사건·JSONL유지·기본꺼짐은 부합. 남은 이력/알림 연결을 명시 |
| [docs/design/IMPLEMENTATION_PLAN.md](<design/IMPLEMENTATION_PLAN.md>) | 계획·진행 이력 보존 | [package.json](<../package.json>) · [src/office/full-assets.ts](<../src/office/full-assets.ts>) · [scripts/prepare-contact-surfaces.mjs](<../scripts/prepare-contact-surfaces.mjs>) | A11: 아직없는 제안경로/프레임예산과 완료단계를 분리. 제작방법·도구실패를 현재 보증으로 읽지 않음 |
| [docs/design/LAYOUT_EDITOR.md](<design/LAYOUT_EDITOR.md>) | 현행 유지+통합 전 인계 분리 | [src/office/room-design.ts](<../src/office/room-design.ts>) · [src/layout-editor/validation.ts](<../src/layout-editor/validation.ts>) · [scripts/apply-room-layout.ts](<../scripts/apply-room-layout.ts>) | A06·A07: 공통JSON·256KiB·파일적용/별도worktree/검증기준은 부합. 고정baseSha는 예시임을 유지 |
| [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) | 초기 적용 이력 보존 | [src/Office.tsx](<../src/Office.tsx>) · [src/office/runtime.ts](<../src/office/runtime.ts>) | A04:4종/자료실만/서있는포즈는 최초단계. 현행16종·12방 진입점 연결 |
| [docs/design/MEMORY_RETRIEVAL.md](<design/MEMORY_RETRIEVAL.md>) | 현행 유지+검증 절 분리 | [shared/memory.ts](<../shared/memory.ts>) · [src/MemoryPanel.tsx](<../src/MemoryPanel.tsx>) · [tests/memory.test.ts](<../tests/memory.test.ts>) | A09:200자/8단어/20결과/5선택/90일·규칙검색은 부합. AI/벡터 도입으로 확대하지 않음 |
| [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) | 제작·초기조합 이력 보존 | [src/mobile/picture.tsx](<../src/mobile/picture.tsx>) · [scripts/prepare-mobile-assets.mjs](<../scripts/prepare-mobile-assets.mjs>) | A05:4종초상/작업석 에셋과 실제Office공유를 구분. mobile-runtime/room-interactions 후속 연결 |
| [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) | 현행 계약 추출+이력 보존 | [src/office/layout.ts](<../src/office/layout.ts>) · [src/office/design-furniture.ts](<../src/office/design-furniture.ts>) · [src/Office.tsx](<../src/Office.tsx>) | A03:4×4/조립가구/전경한계가 단계별 이력. 충돌샘플링·mixed50 측정과 현재기준 분리 |
| [docs/design/OWNED_EXECUTION.md](<design/OWNED_EXECUTION.md>) | 현행 유지+검증 절 분리 | [server/execution.ts](<../server/execution.ts>) · [server/execution-config.ts](<../server/execution-config.ts>) · [server/codex-driver.ts](<../server/codex-driver.ts>) | A07·A12:읽기전용·2분중단요청/15분준비·기본꺼짐/별도worktree는 부합. local설정 부재는 정상 |
| [docs/design/PRIORITY_RELEASE.md](<design/PRIORITY_RELEASE.md>) | 통합 이력 갱신 | [server/index.ts](<../server/index.ts>) · [server/history.ts](<../server/history.ts>) · [shared/history.ts](<../shared/history.ts>) | A01·A07:일반공유계약과History DTO의 지원 차이 표시. 머지·배포절차·실제운영결과는 별개 |
| [docs/design/README.md](<design/README.md>) | 시안 관리 유지+현재링크 정리 | [scripts/docs-register.mjs](<../scripts/docs-register.mjs>) · [src/rooms.ts](<../src/rooms.ts>) | 시안18장과프롬프트목록은 유지. 최신공간/모바일계약을 초기구현 링크보다 우선 안내 |
| [docs/design/REVIEW_MEETINGS.md](<design/REVIEW_MEETINGS.md>) | 현행 유지+검증 절 분리 | [server/meeting-source.ts](<../server/meeting-source.ts>) · [server/meetings.ts](<../server/meetings.ts>) · [server/meeting-lock.ts](<../server/meeting-lock.ts>) | A07·A09·A12:32KiB/1500줄·두순차역할·slot·수동결론은 부합. 실제모델2턴 검증은 이력 |
| [docs/design/STAFF_PROFILES.md](<design/STAFF_PROFILES.md>) | 현행 유지+검증 절 분리 | [server/directory.ts](<../server/directory.ts>) · [shared/directory.ts](<../shared/directory.ts>) · [src/use-directory.ts](<../src/use-directory.ts>) | A07·A09:수동ID/노트·100/1000/200·512KiB·Work연결제외·revision은 부합. 인격기억과 구분 |
| [docs/design/THOUGHT_PROGRESS.md](<design/THOUGHT_PROGRESS.md>) | 현행 계약 추출+계획 이력 보존 | [server/progress.ts](<../server/progress.ts>) · [server/store.ts](<../server/store.ts>) · [src/ThoughtDetails.tsx](<../src/ThoughtDetails.tsx>) | A07·A10:공개요약/10개이력·비공개분석제외는 유지. 구현전 버림/PR51 미반영은 dated 기록 |
| [docs/design/TOOLCHAIN.md](<design/TOOLCHAIN.md>) | 설치·실행 검사 이력 보존 | [scripts/check-design-toolchain.mjs](<../scripts/check-design-toolchain.mjs>) · [scripts/design-tools.lock.json](<../scripts/design-tools.lock.json>) | A11:2026-10-25 실패·버전·PC경로는 당시기록. 현재도 실패한다고 갱신하지 않음 |
| [docs/design/USAGE_EVIDENCE.md](<design/USAGE_EVIDENCE.md>) | 현행 유지+검증 절 분리 | [server/usage.ts](<../server/usage.ts>) · [src/usage-state.ts](<../src/usage-state.ts>) · [tests/usage.test.ts](<../tests/usage.test.ts>) | A07:rollout표본·5분신선도·계정모델미확인·충전실미활성은 부합. 오래된 단독브랜치 인계는 이력 |
| [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) | 현행 기준 갱신+검증 보존 | [src/office/layout.ts](<../src/office/layout.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | A03:8×6.5/나머지4×4/다른방기물후속은 과거. 정원6/4·L자탭은 유지 |
| [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) | 현행 계약 유지+후속경계 갱신 | [src/office/action-cycle.ts](<../src/office/action-cycle.ts>) · [src/office/action-drawing.ts](<../src/office/action-drawing.ts>) | A05·A11:기물7종/관측자격·상태흐름은 유지. 모바일미반영·정적접점은 후속링크로 경계표시 |
| [docs/design/close-reach/README.md](<design/close-reach/README.md>) | 현행 팔 계약 유지+변경 이력 보존 | [src/office/arm-rig.ts](<../src/office/arm-rig.ts>) · [tests/arm-rig.test.ts](<../tests/arm-rig.test.ts>) | A11:.18/.17u·최대.345u는 부합. 초기접점거리/수치/캡처는 contact-surfaces 이전 이력 |
| [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) | 현행 경계 갱신+제작 이력 보존 | [src/office/contact-rig.ts](<../src/office/contact-rig.ts>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) · [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) | A05:착석등록 원칙은 유지. 모바일별도간략·원본손목덧그림은 공유Office/팔없는몸통 후속과 분리 |
| [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) | 현행 유지+검증 이력 분리 | [src/office/material-hands.ts](<../src/office/material-hands.ts>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) · [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) | A05·A11:431에셋/공유Office/고정팔·표면접촉은 현행과 부합. 알파·160조합 검사는 당시범위 |
| [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) | 시안·검토 이력 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [src/office/contact-rig.ts](<../src/office/contact-rig.ts>) | 자료실 A/B/C/D 선택본·의자/책상 차이 유지. 현행독서접점/골반원본과 분리 |
| [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) | 시안·검토 이력 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) | 개발실 선택본·책상가구 확대/전신직원 비율은 제안. 현재컴퓨터석 계약과 분리 |
| [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) | 시안·검토 이력 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [src/rooms.ts](<../src/rooms.ts>) | 사용자자리 보드·방문좌석·입력대기 예시와 실제input활동 의미 구분 |
| [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) | 시안·검토 이력 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [src/office/station-model.ts](<../src/office/station-model.ts>) | 회의실 원탁2안·A/C/D 배치검토는 원문 유지. 현재4좌석/활동표현과 구분 |
| [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) | 시안·검토 이력 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [src/office/contact-rig.ts](<../src/office/contact-rig.ts>) | 정보검색 키오스크/공유자료 예시와 현재낮은화면/측면접근 접점은 다른단계 |
| [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) | 시안·검토 이력 보존 | [src/office/layout.ts](<../src/office/layout.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | 서버실 랙/착석 시안은 현행6작업점·8×6.8의 치수원본 아님 |
| [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) | 시안·검토 이력 보존 | [src/rooms.ts](<../src/rooms.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | 검사실 검토자좌석·작업대 수 차이와 선택버전 보존. 성공상태는 예시 |
| [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) | 시안·검토 이력 보존 | [src/rooms.ts](<../src/rooms.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | 실험실 기기 수·시나리오보드·상태 예시 보존. 실제테스트성공의근거 아님 |
| [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) | 시안·검토 이력 보존 | [server/meetings.ts](<../server/meetings.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | 동물직원 참석예시와 실제두AI역할 검토는 다른계약. 산출물버전 표현의 원안 유지 |
| [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) | 시안·검토 이력 보존 | [src/rooms.ts](<../src/rooms.ts>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) | 제작도구·프리뷰는 시각제안. 실제production단계/펜접점은 현행계약으로 연결 |
| [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) | 시안·검토 이력 보존 | [src/rooms.ts](<../src/rooms.ts>) · [src/office/runtime.ts](<../src/office/runtime.ts>) | 휴식·커피 장면은 합성예시. 침묵을 실제휴식/업무중단으로 추정하지 않는 현행경계 유지 |
| [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) | 시안·검토 이력 보존 | [src/usage-state.ts](<../src/usage-state.ts>) · [src/rooms.ts](<../src/rooms.ts>) | 한도·재개상태 디자인은 제안. 현재계정/모델범위미확인과 충전실비활성화 명시적연결 |
| [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) | 시안·검토 이력 보존 | [src/office/floor-plan.ts](<../src/office/floor-plan.ts>) · [src/office/layout.ts](<../src/office/layout.ts>) | 층번호·넓은조감도·가구축소는 원안. 현재방좌표·치수·문/충돌 원본으로 사용하지 않음 |
| [docs/design/details/COMMON.md](<design/details/COMMON.md>) | 시안 제작 기준 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [src/office/arm-rig.ts](<../src/office/arm-rig.ts>) | A06:제안비율/52장목표·실제CSS/물리구분 유지. 현재공통배치 치수로 덮어쓰지 않음 |
| [docs/design/details/README.md](<design/details/README.md>) | 시안 선택목록 보존 | [src/office/room-designs.json](<../src/office/room-designs.json>) · [docs/design/details/manifest.json](<design/details/manifest.json>) | 52선택본+수정전16을 유지. 현재런타임과 시각원본의 차이는 별도 대응표 |
| [docs/design/details/VERIFICATION.md](<design/details/VERIFICATION.md>) | 시안 검증 이력 보존 | [docs/design/details/manifest.json](<design/details/manifest.json>) · [docs/design/details/verification.json](<design/details/verification.json>) | 파일/참조/선택본 완성판정과 실제App 접점검증을 분리. 과거판정 유지 |
| [docs/design/interactions/README.md](<design/interactions/README.md>) | 구현 이력 보존+후속링크 | [src/office/station-model.ts](<../src/office/station-model.ts>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) | A04·A05:앞두좌석/키보드트레이/뒤쪽대기 제한은 후속에서 대체. 기존176조합 아닌 당시검사 범위 유지 |
| [docs/design/interactions/REVIEW.md](<design/interactions/REVIEW.md>) | 심사 이력 보존 | [src/office/contact-rig.ts](<../src/office/contact-rig.ts>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) | A10:당시 fix→보완 심사와 제한된ship 범위 유지. 현행전체 승인으로 바꾸지 않음 |
| [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) | 첫 배치 반영 이력 보존 | [src/office/design-furniture.ts](<../src/office/design-furniture.ts>) · [src/office/room-design.ts](<../src/office/room-design.ts>) | A06:공유개별가구 반영은 계속 유효. 최초배치·손접점후속 제한은 이후문서에 연결 |
| [docs/design/layout-phase1/REVIEW.md](<design/layout-phase1/REVIEW.md>) | 심사 이력 보존 | [src/office/design-furniture.ts](<../src/office/design-furniture.ts>) | A10:1차 배치 구현 범위의ship이며 현재모든물리/업무성공 인증 아님 |
| [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) | 현행 유지+증거 출처 보완 | [src/mobile/style.css](<../src/mobile/style.css>) · [src/mobile/use-mobile.ts](<../src/mobile/use-mobile.ts>) | A10·중복§3:카드정렬/가로필터 동작은 유지. 동일회귀JSON의 실행출처를 구분 |
| [docs/design/mobile-layout-fix/finish-review.md](<design/mobile-layout-fix/finish-review.md>) | 심사 이력 보존 | [src/mobile/style.css](<../src/mobile/style.css>) · [src/mobile/use-mobile.ts](<../src/mobile/use-mobile.ts>) | A10:좁은기존UI보완 ship. 데스크톱 캡처를 자산충실도 인증으로 승격하지 않음 |
| [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) | 현행 모바일 기준 유지 | [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) · [src/Office.tsx](<../src/Office.tsx>) · [scripts/verify-mobile-rooms.js](<../scripts/verify-mobile-rooms.js>) | A05:12방·서버6/다른4·공유기물과팔·선택관측불변은 코드와 부합. 기존전후영상 보존 |
| [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) | 현행 기준 갱신+초기검증 보존 | [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) · [src/mobile/use-mobile.ts](<../src/mobile/use-mobile.ts>) · [src/App.tsx](<../src/App.tsx>) | A05:3작업실/420ms/초기작업석 설명을 현행공유Office로 갱신. Activity/초안/SSE경계는 유지 |
| [docs/design/mobile-runtime/code-review.md](<design/mobile-runtime/code-review.md>) | 심사 이력 보존 | [src/App.tsx](<../src/App.tsx>) · [src/mobile/MobileOffice.tsx](<../src/mobile/MobileOffice.tsx>) | A10:대칭Activity·초안보존 검토는 당시diff별 기록. 과거상태와 최종확인 시점 표시 |
| [docs/design/mobile-runtime/ui-review.md](<design/mobile-runtime/ui-review.md>) | 심사 이력 보존+최종절 연결 | [src/mobile/style.css](<../src/mobile/style.css>) · [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) | A10:처음fix 이후 해결/경계검사가 존재. 삭제대신 상단에 당시최종절/후속장면교체 링크 |
| [docs/design/mobile-v1/review.md](<design/mobile-v1/review.md>) | 에셋 시안 심사 보존 | [src/mobile-proof/main.tsx](<../src/mobile-proof/main.tsx>) · [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) | A05·A10:모바일합성시안의resolved 판정은 현재App 전체검증이 아님 |
| [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) | 현행 유지+검증 절 분리 | [src/mobile/state.ts](<../src/mobile/state.ts>) · [src/mobile/WaitingPortrait.tsx](<../src/mobile/WaitingPortrait.tsx>) · [src/App.tsx](<../src/App.tsx>) | 선택우선최대3 대기직원/10초GET→SSE·Work미배치/초안보존은 현재 방장면 최대인원과 별도 |
| [docs/design/mobile-waiting/finish-review.md](<design/mobile-waiting/finish-review.md>) | 심사 이력 보존 | [src/mobile/WaitingPortrait.tsx](<../src/mobile/WaitingPortrait.tsx>) · [src/mobile/MobileOffice.tsx](<../src/mobile/MobileOffice.tsx>) | A10:제공캡처·코드범위 ship. 독립브라우저 재실행/물리휴대폰 검증 아님 |
| [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) | 실행 가능한 시안 보존 | [src/proposal/layout.ts](<../src/proposal/layout.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | A06:38목적점·24합성직원/오프라인HTML은 당시시안. SSE연결완료와 구분 |
| [docs/design/office-proposal/REVIEW.md](<design/office-proposal/REVIEW.md>) | 시안 심사 이력 보존 | [src/proposal/scene.ts](<../src/proposal/scene.ts>) · [src/proposal/layout.ts](<../src/proposal/layout.ts>) | A10:시안화면의 fix→ship과 모바일보완만 유지. 현행운영 검증으로 승격하지 않음 |
| [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) | 후속경계 갱신+검증 보존 | [src/office/station-model.ts](<../src/office/station-model.ts>) · [src/office/desk-drawing.ts](<../src/office/desk-drawing.ts>) · [src/mobile/MobileScene.tsx](<../src/mobile/MobileScene.tsx>) | A04·A05:40작업점/원탁4석 유지. 정적뒤쪽한프레임·모바일미반영은 이후대체 |
| [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) | 시안·검증 보존+원본관계 표시 | [scripts/room-studies-v2-layout.ts](<../scripts/room-studies-v2-layout.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | A06:38접근점/뒤쪽프레임미제작은 당시. 공통원본은 현재src JSON이며 재생성결과가 달라질 수 있음 |
| [docs/design/room-studies/README.md](<design/room-studies/README.md>) | 이전 비교 시안 보존 | [scripts/room-studies-scene.ts](<../scripts/room-studies-scene.ts>) · [src/office/room-designs.json](<../src/office/room-designs.json>) | A06:24장/28이미지 조합·미해결문제·v2링크 유지. 물리/좌석성공 인증 아님 |
| [docs/공간확장_작업분해_공동검토_GitHub_설계제안.md](<공간확장_작업분해_공동검토_GitHub_설계제안.md>) | 연구·제안 보존 | [server/board.ts](<../server/board.ts>) · [server/github.ts](<../server/github.ts>) · [server/meetings.ts](<../server/meetings.ts>) | A09: 수동보드·PR읽기·제한회의 도입을 전체 자동협업 완료로 승격하지 않음 |
| [docs/공개구현_비교_초기설계_조사.md](<공개구현_비교_초기설계_조사.md>) | 연구 보존 | [package.json](<../package.json>) · [server/collector.ts](<../server/collector.ts>) | 초기 외부구현·렌더러·프로토콜 비교. 현행 Canvas/JSONL과 채택여부 연결; 외부 성능 주장은 재검증 제외 |
| [docs/관찰기_확정범위_Claude_휴대폰_로드맵.md](<관찰기_확정범위_Claude_휴대폰_로드맵.md>) | 현행 기준 갱신+과거 절 보존 | [shared/contracts.ts](<../shared/contracts.ts>) · [server/http.ts](<../server/http.ts>) · [server/claude.ts](<../server/claude.ts>) · [config/projects.json](<../config/projects.json>) | A02: 제공자/쓰기API/등록3프로젝트 현행표와 초기 로드맵 분리 |
| [docs/구현_검증이력_관찰한계.md](<구현_검증이력_관찰한계.md>) | 이력 보존+시점 표시 | [server/http.ts](<../server/http.ts>) · [server/hooks.ts](<../server/hooks.ts>) · [server/progress.ts](<../server/progress.ts>) | A10: 현재9테스트/실행중/읽기전용/Hooks미구현의 당시 시점 명시. 누적 본문과 과거 증거 유지 |
| [docs/동물직원_미니어처사무실_디자인제안.md](<동물직원_미니어처사무실_디자인제안.md>) | 연구·제안 보존 | [src/office/appearance.ts](<../src/office/appearance.ts>) · [src/office/full-assets.ts](<../src/office/full-assets.ts>) | A09·A11: 초기 도형/4종 진단과 현행16종 제작을 구분. 원래 개선 방향·출처 유지 |
| [docs/렌더링_실행관리_협업_구조조사.md](<렌더링_실행관리_협업_구조조사.md>) | 연구 보존 | [package.json](<../package.json>) · [server/execution.ts](<../server/execution.ts>) · [shared/contracts.ts](<../shared/contracts.ts>) | A09: 제안 렌더러·worktree·실행관리 구조를 현행 구현 명세로 전용하지 않음 |
| [docs/미도입기능_우선순위_도입제안.md](<미도입기능_우선순위_도입제안.md>) | 제안 보존+상태표 갱신 | [server/index.ts](<../server/index.ts>) · [shared/memory.ts](<../shared/memory.ts>) · [server/meetings.ts](<../server/meetings.ts>) | A07·A09: 1~10 제한 첫구현/미도입 잔여/각 전용계약을 분리. 우선순위 원안과 판단 근거 유지 |
| [docs/아이소메트릭_화면_공간_행동_기준.md](<아이소메트릭_화면_공간_행동_기준.md>) | 현행 원칙 추출+연구 보존 | [src/rooms.ts](<../src/rooms.ts>) · [src/office/layout.ts](<../src/office/layout.ts>) · [src/Office.tsx](<../src/Office.tsx>) | A03~A05: 관측 의미·스타일 원칙은 유지하고 초기6공간/치수/좌표·가림 설명을 당시 설계로 분리 |
| [docs/에이전트세션_가상사무실_웹조사_통합로드맵.md](<에이전트세션_가상사무실_웹조사_통합로드맵.md>) | 연구 보존+대응표 갱신 | [server/collector.ts](<../server/collector.ts>) · [server/hooks.ts](<../server/hooks.ts>) · [server/work.ts](<../server/work.ts>) · [server/execution.ts](<../server/execution.ts>) | A09: 관찰 JSONL·보완Hooks·소유AppServer를 분리. 단계별 도입조건은 제안으로 유지 |
| [docs/이벤트_복구_실행관리_설계제안.md](<이벤트_복구_실행관리_설계제안.md>) | 연구·제안 보존 | [shared/contracts.ts](<../shared/contracts.ts>) · [server/store.ts](<../server/store.ts>) · [server/execution.ts](<../server/execution.ts>) | A09: Event/Run/승인/스케줄러의 제안 타입을 현행 Observation/수동보드/소유Run과 구분 |
| [docs/참조저장소_자료_출처목록.md](<참조저장소_자료_출처목록.md>) | 연구 진입점 유지 | [package.json](<../package.json>) · [server/work.ts](<../server/work.ts>) · [src/Office.tsx](<../src/Office.tsx>) | A12: 외부 src/server/codex.ts는 내부 누락 아님. 참고·실제도입 구분 유지; 최신성 재검증 제외 |
<!-- DOCUMENT_DECISIONS:END -->

## 6. Markdown 외769개 자료의 처분

| 자료 | 수 | 조사와 계획 |
| --- | ---: | --- |
| TXT |88|87개 생성·편집 프롬프트/시안 목표 원문과 추가동물후보1개. 실제 파일별 해시를 증거 JSON에 남김. 디자인 의도·승인 원문으로 보존하고 현재 기능/치수 확정 근거로 사용하지 않음 |
| PDF |1|회사설정집42쪽. 가상직원10명·관계·생활·구조화 설정은 현행 수동프로필/노트와 다른 장기 목표. 본문 보존, 현행 구현 대응표만 외부에 추가 |
| HTML |9|에셋·방v1/v2·모바일v1·접점 갤러리·오프라인 시안·모의화면. 실제 App과 분리하여 보존. 코드와 맞지 않는 고정 배치/문구는 당시 시안 범위로 표시 |
| JSON |171|모두 파싱·해시·중복/연결 검사. 결과/측정/출처/정적배치로 보존. 현재 데이터 원본은 src/office/room-designs.json이며 문서의 정적사본으로 대체하지 않음. 동일 결과2건은 §3 출처 후속 확인 |
| PNG |417|시안·전후비교·검증 캡처. 원문 이미지 보존, 현행 화면 인증으로 재분류하지 않음 |
| WebP |63|mobile-room-interactions의 접점·영상 필름스트립 등 기록. 해당 당시 렌더러/종별범위에 연결해 보존 |
| WebM |20|데스크톱7·모바일13개 동작 검사 영상. 당시 합성fixture의 검증 이력으로 보존. 실제 업무성과·모든기기의 현재동작 증거 아님 |

각 경로는 [조사 스냅샷 entries](DOCS_AUDIT_EVIDENCE.json)와 [관리 대장](DOCUMENT_REGISTER.md)에서 1:1로 찾을 수 있다. 폴더 묶음만으로 파일을 누락하지 않았다.

## 7. 재현·검증·남은 한계

`node --import tsx scripts/audit-docs.mjs --probe-history --publish`는 기준 commit의 텍스트를 Git blob에서 읽어 전수 조사하고, 메모리 DB에서 A01을 재현한 뒤 조사 스냅샷을 저장한다. PDF 추출은 bundled Python의 pypdf를 사용했으며 텍스트 추출이지 페이지 시각 검토가 아니다. 원본 scan은 자동 후보 목록이며 결함 판정은 이 문서에 기록한다.

이번 작업에서 기존 테스트356개·원격 중계 테스트7개·타입 검사·production build가 통과했다. A01의 합성재현은 별도 메모리DB 관찰 결과이며 기존 테스트가 그 통합 경계를 검증했다는 뜻은 아니다. 대장854개와 본 보고서의 로컬파일링크335개도 확인했다. 이 조사에서 유료 모델 호출·외부 알림 전송·실사용 Hooks 등록·운영 재기동은 하지 않았다. 실제 사용자 문서의 단어별 전수 사실 검증, 모든 외부 연구의 최신성·라이선스, 과거 결과2건의 독립 실행 여부는 남은 확인 범위다. 근거가 없는 부분은 검증 완료로 표시하지 않는다.

한도 조회의 secondary/적용 모델 범위가 null이어서 모든 초기화 조건을 식별하지 못했다. 이번 작업의 한도 재개 heartbeat는 등록하지 않았고 실제 한도 중단 오류도 관측하지 않았다.
