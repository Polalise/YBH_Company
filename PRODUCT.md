# DevSpace Office

<!-- impeccable:product-schema 1 -->

## Platform
web

## Stack
React + TypeScript + Vite, local Node.js bridge, SQLite, Yarn. 로컬 서버 바인딩과 별도 조회 전용 원격 중계의 경계는 현재 계약을 따른다.

## Users

사용자가 대표이사이자 최종 결정자다. 목표와 프로젝트 방향, 주요 의사결정, 예산과 권한을 정한다.

## Product Purpose

YBH_Company는 사용자가 운영하는 AI 에이전트·세션·Orca Bot·자율 개발 업무를 함께 관찰하고 관리하는 가상 AI 회사이자 통합 관제 시스템을 지향한다. 한 관측 기록을 두 독립 화면에서 읽는다.

- **A · Session Observatory**에서 운영자는 실행을 추적한다. 세션, 사건 시각, 출처와 실패 원인을 표에서 좁혀 본다.
- **B · Virtual Company**에서 대표는 책임과 협업을 살핀다. 부서, 직원, 사무 공간에서 같은 사건을 찾아 결정한다.

[모드별 명세와 공통 모델](OBSERVATORY.md)은 목표 설계다. 오늘 사용할 기능·설정은 [현재 계약](docs/CURRENT_CONTRACT.md)과 코드에서 확인한다. 이 개편은 개발 방향만 확정한다.

### 두 화면에서 답할 질문

1. 어떤 AI가 지금 실행 중인가? 어느 프로젝트에서 무슨 업무를 맡았나?
2. 무엇이 멈췄나? 원인은 무엇이고 어느 결정이 사용자를 기다리나?
3. 어느 세션이 누구를 생성했나? 어떤 Bot이 무슨 일을 지시했나? AI와 Bot은 어떻게 연결되나?
4. 부서와 프로젝트가 각각 무엇을 진행하나? 남은 자원은 얼마인가?
5. 어떤 장애와 실패가 있었나? 실제 프로젝트 목표에 얼마나 도달했나?

목표별로 합의한 완료 기준과 통과 증거를 연결한다. 기준 전체와 검증 범위를 알 때만 통과 건수와 분모를 함께 표시한다. 활동량·체류 시간·수동 완료 표시로 진척률을 만들지 않는다.

## Operating Context

관측은 읽기 전용이다. 기존 로컬 작업판·직원 기록과 사용자가 따로 시작하는 소유 실행은 아래 제약을 유지한다. 등록 저장소의 linked worktree는 위치와 무관하게 같은 프로젝트로 묶고 개별 checkout을 보존한다.

## 차이 분석

기준은 2026-12-29 원격 main `b160fd86c9c9cd606a38e9032f91e6d340aad224`다. 별도 GOAL 파일은 없었다. 기존 PRODUCT의 목적과 INDEX·문서 안내의 우선 규칙을 여기서 통합한다. 다음 처분은 향후 이관 방향이며 코드와 기록은 보존한다.

| 기존 문장 또는 기능 | 처분과 이유 | 기준 파일 |
|---|---|---|
| “Each project is a floor; actual Codex sessions and subagents are actors.” | REPLACE · 프로젝트 층은 B의 한 보기로 둔다. 독립 세션과 겸직을 지원하도록 세션과 직원을 분리한다. | PRODUCT.md, src/App.tsx |
| “제품 범위는 관제 계획”, “제품 범위가 충돌하면 이 문서 우선” | ARCHIVE · 초기 연결 순서와 승인 내용은 당시 이력으로 읽는다. 새 목표는 이 문서가 맡는다. | INDEX.md, docs/README.md, docs/관찰기_확정범위_Claude_휴대폰_로드맵.md |
| “기존 관제 기능 개발을 우선한다.” | REPLACE · 아래 Phase 순서로 바꾼다. #332 분리와 기존 수용 조건은 유지한다. | INDEX.md, docs/CURRENT_CONTRACT.md |
| 사무실 중심 구성과 아이소메트릭 연구 | KEEP · B의 시각 정체성과 작업점 검증을 재사용한다. A에 공간 배치를 강제하지 않는다. | DESIGN.md, docs/design/FULL_OFFICE.md, docs/U011_VISUAL_REVIEW_2026-11-01.md |
| 로컬 HTTP·snapshot/SSE·SQLite, 원격 제한 | KEEP · 조회와 저장 경계를 유지한다. | server/index.ts, server/http.ts, server/store.ts, scripts/remote-gateway.mjs |
| Codex·Claude·Hooks·Work 수집과 상태 계산 | REFACTOR · 기존 파서는 유지하고 입력 능력과 신뢰도 판정을 분리한다. | server/collector.ts, server/normalize.ts, server/claude.ts, server/hooks.ts, server/work.ts |
| 프로젝트 설정과 수동 작업·직원 연결 | EXTEND · 로컬 식별자를 유지하고 외부 참조와 기간별 배정을 추가한다. | config/projects.json, shared/contracts.ts, shared/directory.ts |
| Orca 로컬 목록 | KEEP · 별도 제한 조회를 유지한다. [3.1 OBSERVE](OBSERVATORY.md#orca-31-경계)의 `office-view`는 세 범위의 장부 단계별 7개 필드 읽기만 허용됐다. 수집기·화면은 Phase 5에서 구현한다. 전체 투영은 제외되며 세션·Worker 키가 없어 Codex와 병합하지 않는다. | shared/orca-sessions.ts, server/orca-sessions-reader.ts |
| 탐색·주의·관계·이력·사용량 | EXTEND · [화면별 근거](OBSERVATORY.md#화면별-명세)에 맞춰 공통 선택과 집계를 추가한다. | src/App.tsx, src/SessionWorkbench.tsx, server/usage-ledger.ts |
| 사무실·캐릭터·동작·방·가구 | KEEP · 기존 렌더링과 자산을 쓰고 조직 배정만 별도 투영한다. | src/Office.tsx, src/office/runtime.ts, sprites.ts·action-cycle.ts·room-designs.json·design-furniture.ts (같은 폴더) |
| 실행·검토 회의·GitHub 조회 | KEEP · 관측만으로 시작하거나 작업을 완료하지 않는다. | server/execution-config.ts, server/execution.ts, server/meetings.ts, server/github.ts |

## 개발 순서

각 행은 직전 단계의 수용을 전제로 한다. 기존 기능은 별도 범위에서 재사용한다. 아래 수치는 다음 변경의 합격선이다. Phase 1~5는 합성 자료로 회귀를 검사하고 실제 연동은 별도 승인된 환경에서 확인한다.

| Phase와 선행 | 재사용 → 남은 범위 | 완료를 확인하는 방법 |
|---|---|---|
| 0 현행 분석 · 원격 기준 고정 | 기존 계약·대장 → 목표, 처분, 지침 정렬 | PR의 13항목 모두 대응, Mermaid SVG 2개 렌더, 문서 검사 오류와 제품 코드 변경 각 0 |
| 1 공통 관측 · 0 | 수집기·사건 저장 → 중립 입력, 식별, 상태와 활동, 신뢰도 | [네 후속 시험](docs/IMPROVEMENT_CHECKLIST.md#공통-관측-후속)을 통과한다. 유일하게 연결된 합성 실행을 정순·역순·중복으로 재생할 때마다 작업 1건·시도 1회와 두 출처가 남는다. |
| 2 세션 관제 · 1 | 목록·상세·이력 → A의 7화면 | 아래 정상 자료에서 화면별 기대값 7개를 확인한다. 각 근거만 제거한 7건은 해당 값이 미확인으로 바뀐다. 총 14건 모두 일치해야 한다. |
| 3 조직 기반 · 2 | 직원·연결 → 부서·직책·직급·조직도 | 조직도에 직원 1명, 연결 세션 2개, 겸직 2개가 각각 지정한 부서·직책으로 보인다. 직급을 사원에서 선임으로 바꾸면 선임이 표시된다. 권한 차이·개인 세션 편입·템플릿 실행은 각 0건이다. |
| 4 가상 회사 · 3 | Office·프로필 → B의 6화면과 부서 공간 | 아래 배정 전후 기대값 12건이 일치한다. 사무실에서 검토 대기→인계 이동→검증 실패 표시를 순서대로 확인한다. 허구 사건 저장과 연출용 모델 호출은 각 0건이다. |
| 5 통합·확장 · 4 | 기존 선택·제한 조회 → 모드 전환과 외부 연동 | [전환](OBSERVATORY.md#전환) 5경로 모두 지정한 대상으로 이동하고 왕복 후 선택·필터가 복원된다. 아래 연동·제어 조건까지 충족해야 수용한다. |

### 화면별 합성 시험

- **Phase 2**에서 프로젝트에 연결된 부모·자식 세션과 미배정 세션을 하나씩 넣는다. 개요는 관측 3건, 목록의 미배정 필터는 1건, 상세는 지정 Bot과 승인 사유, 관계도는 부모→자식 간선 1개, 이력은 실패→복구 2건, 자원은 입력한 토큰 10개, 장애는 연결 단절 1건을 해당 원본 참조와 함께 보여야 한다.
- **Phase 4**에서 한 프로젝트의 업무 1건에 검토 요청과 허용 문서 참조를 하나씩 연결한다. 배정 후 경영 화면은 해당 부서 업무 1건, 조직도는 담당 직원 1명과 프로젝트 연결, 프로필과 부서 화면은 각각 해당 업무 1건, 회의실은 검토 1건, 자료실은 문서 1건을 보여야 한다. 배정 전에는 경영 화면에 미배정 1건, 조직도에 담당 없음, 프로필과 부서에 해당 업무 0건, 회의실과 자료실에는 각각 원래 참조 1건이 남아야 한다.

### Phase 5 연동 시험

1. 합성 입력으로 `office-view`의 DONE 단계 1행, 프로젝트 지식 참조 1개, 신규 공급자와 원격 Agent의 독립 세션 각 1개를 같은 프로젝트에 넣는다. A 프로젝트 상세와 B 프로젝트 업무 보기에서 입력한 프로젝트·담당 Bot·단계 근거·지식 참조가 각각 1개씩 일치해야 한다. 양쪽 프로젝트 세션 목록에 입력한 세션 2개가 각각 한 번씩 나타나며 장부 단계와의 세션 연결은 0건이다. 단계 완료 1건, 세션 완료 0건이며 동일 사본 재수신 뒤에도 같다.
2. 각 입력을 차례로 끊으면 양쪽에 단절과 마지막 성공 시각·STALE이 보인다. 첫 수신 전이면 UNKNOWN이다. 미지원 버전 또는 버전 없는 투영의 비호환 형식은 양쪽에 지원 불가로 표시하고 새 값을 반영하지 않는다. 기존 독립 관측은 유지하고 무단 쓰기는 0건이어야 한다.
3. 별도 승인된 제어는 격리된 정상 대상에서 최초 요청의 실제 효과 정확히 1회, 같은 키 재전송의 추가 효과 0회를 대상 상태와 실행 기록으로 확인한다. 접수만으로 통과하지 않는다. 미승인 제어는 비활성 상태와 효과 0회를 확인한다.
4. 합성 통과와 실제 연동 수용을 구분한다. 필수 읽기 연동(Orca `office-view`·Knowledge Hub·신규 공급자·원격 Agent) 중 하나라도 미허용·미검증이면 해당 항목과 Phase 5 전체 수용을 보류한다. 별도 승인 전 제어는 수용 범위에서 제외하며 성공으로 집계하지 않는다.

[기존 88개 대장](docs/IMPROVEMENT_BACKLOG.md)의 P0~P4는 항목별 의존성과 조건을 보존한다. U027의 연구 단계와 이번 Phase를 동일시하지 않는다. [미완료 항목과 열린 작업](docs/IMPROVEMENT_CHECKLIST.md#공통-관측-후속)을 함께 확인한다.

## Capabilities and Constraints

아래 순위와 첫 출시 표현은 기존 승인 단위를 가리킨다. 신규 개발 순서는 위 Phase를 따른다.
The first release observes activity, session relationships, evidence, and connection quality. The observer does not dispatch tasks or answer approvals. Automatic worktree creation and application-runtime instrumentation remain outside scope. Missing evidence remains unknown. App UI movement does not invoke a model. The approved space expansion adds local manual task cards, version-scoped handoff records, and studio seat assignments; these records never dispatch work or assert observed execution/attendance.

The approved attention feature collects observed input requests, explicit tool failures, and local observer connection transitions. Acknowledgements and opt-in foreground notifications are browser-local and never answer, execute, or change session state. Initial/replayed history remains quiet.

The approved GitHub observation feature links explicit PR URLs to registered project origins and reads head/check/review/merge evidence using server-local GitHub CLI authentication. Remote evidence never completes manual tasks or infers deployment. Polling is opt-in and bounded; credentials stay on the server.

The user-authorized eighth priority adds a separate, opt-in Windows Codex executor: one explicit read-only run at a time in a registered linked worktree, with review before start, durable IDs, cancellation and restart quarantine. It owns only newly created threads, never controls observed sessions, and does not complete manual cards. Runtime read-only access is not restricted to the chosen folder; the review states this limit. It is disabled by default and uses no automatic retries or scheduling.

The ninth-priority first stage retrieves manual project notes with explicit project/employee filters and source/version checks. Controlled review templates remain suggestions, not inferred truth or automatic actions. No model calls, vector store, automatic prompt context, or task dispatch is added. Changes and deletion revoke derived proposals.

The tenth-priority experiment adds separately opt-in review meetings: one versioned text file, two sequential owned AI roles, at most two turns, shared execution reservation and explicit termination. Source preview and transfer confirmation precede start. Self-reported agreement, partial failure and manual conclusions remain distinct from task completion; observed sessions are never messaged. Full 3D and automatic assignment remain deferred. See docs/design/REVIEW_MEETINGS.md.

과거 활동 조회와 선택 근거 인계는 추가 모델 호출 없이 제공한다. 수동 메모와 관측 사실, 도구 요청·결과·응답 반환을 구분한다. [구현 범위](docs/design/HISTORY_HANDOFF.md).

직원 프로필과 수동 프로젝트 노트는 서버에 보관하며 관측 세션과 명시적으로 연결한다. 수동 이름·역할·기록을 실제 업무 경험이나 모델 기억으로 바꾸지 않는다. [구현 범위](docs/design/STAFF_PROFILES.md).

소유자는 직원의 성격·말투를 선택적으로 작성할 수 있다. 자유 서술은 PC·모바일의 로컬 직원 상세에 **가상 설정**으로 표시한다. 원격 화면, 모델 입력, 기억 경로와 세션 자동 연결에는 전달하지 않는다.

[페르소나 3단계 보고 말투 실험 계약](docs/design/OWNED_EXECUTION.md#페르소나-3단계-보고-말투-실험)은 기본 꺼짐이다. 로컬 사용자가 직원과 새 읽기 전용 단일 소유 실행을 직접 선택하고 실제 전송 문구를 확인해 시작하면 서버는 선택한 고정 한국어 문구만 보고 지침으로 추가한다. 작업 목표·완료 기준·근거 판정과 실행 권한은 기존 계약을 따르며 결과는 **생성된 보고**로 표시한다.

## Brand Commitments
Virtual Company의 사무실 기준은 다음 자료를 따른다. docs/아이소메트릭_화면_공간_행동_기준.md. Bright isometric miniature office, office-centered composition, narrow project navigation and evidence inspector, Korean interface.

## Evidence on Hand
Four source reports in docs/. Actual local rollout schema must be inspected and supported as a version-specific adapter, not claimed as a stable protocol. A historical record is not proof of a currently running process.

## Product Principles
Project identity survives checkout and session changes. Observation and animation are independent. Evidence precedes state claims. 프로젝트 연결은 설정으로 관리한다.
