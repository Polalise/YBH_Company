# 두 관제 모드의 기능과 데이터 설계

[공식 목표와 개발 순서](PRODUCT.md)에서 정한 도착점이다. 현행 열은 [현재 계약](docs/CURRENT_CONTRACT.md)과 main `b160fd86c9c9cd606a38e9032f91e6d340aad224`의 정적 코드 대조다. 구현됨은 적힌 좁은 범위에만 적용한다. 부분은 재사용할 기능과 부족한 기능이 함께 있다는 뜻이다. 없음은 해당 전용 화면이나 경로가 현행 계약에 없다. 실제 설치·가동이나 공급자 능력을 확인할 수 없으면 UNKNOWN이다. 경로는 저장소 루트 기준이다.

## 관측 범위

| 대상 | 현행 판정과 근거 | 사각지대와 목표 처리 |
|---|---|---|
| Codex Desktop·CLI, 등록된 독립 프로젝트 | 부분 · server/collector.ts, server/normalize.ts, shared/declared-surface.mjs에서 지원 rollout과 선언 표면을 읽는다. server/registry.ts는 common Git directory를 비교한다. | 누락된 버전·표면, 수집 상한 밖, 현재 프로세스는 불명이다. 출처별 한계와 마지막 수신을 보인다. |
| 미지정·등록 밖 Codex | 없음 · server/collector.ts의 프로젝트 매칭 실패 시 건너뛴다. | 허용된 입력에 한해 미배정으로 받는다. 미관측 개수를 0으로 표시하지 않는다. |
| Codex Worker·Subagent | 부분 · server/collector.ts의 candidateSubagent와 shared/contracts.ts의 parentSessionId | 부모 기록 누락이나 다른 공급자의 위임은 별도다. 자식 관계로 Bot 지시를 추측하지 않는다. |
| Claude Code와 관련 지원 세션 | 부분 · server/claude.ts의 JSONL·하위 연결, server/hooks.ts의 선택 요청·종료 | 지원 외 환경은 UNKNOWN이다. 권한 요청 이후 응답이나 성공을 추정하지 않는다. |
| ChatGPT Work | 구현됨 · 명시 연결 목록만 server/work.ts, src/App.tsx | 동기화 메타데이터로 실행·도구 사용을 판정할 수 없다. |
| Orca Desktop·Bot·Worker | 부분 · server/orca-sessions-reader.ts의 schema 2 Bot·로컬 dispatch, server/orca-sessions.ts와 shared/orca-sessions.ts의 별도 목록 | 종류·공급자·생성/갱신 시각만 제공한다. 등록 밖도 포함할 수 있다. 개별 연결 키, 전체 Desktop 상태, 대화, 실제 지시는 제공하지 않는다. |
| 예약 작업·다중 AI 협업 | 예약 관측 없음, 협업 부분 · shared/contracts.ts의 수동 Collaboration, server/meetings.ts의 별도 소유 회의 | 실행 이력과 예정 시각을 분리한다. 수동 연결만으로 실제 위임이나 참석을 만들지 않는다. |
| Gemini·지원 Google Agent, 추가 외부 Agent, 원격 서버 Agent | 전용 입력 없음 · shared/contracts.ts의 Session 공급자 범위 밖 | 공식 읽기 지원과 실제 가용성은 UNKNOWN이다. Orca의 other나 휴대폰 중계를 공급자 연결로 세지 않는다. |

**미배정과 개인 범위**를 별도 축으로 둔다. 프로젝트가 없으면 projectId=null로 두고 허용된 로컬 미배정 목록에 남긴다. 개인 여부가 불분명하면 비공개를 기본으로 한다. 개인 세션은 본인이 선택한 개인 공간에서만 보이며 회사 집계·직원 연결·원격 노출에서 제외한다. 프로젝트를 나중에 연결해도 공개 동의나 직원 배정으로 간주하지 않는다.

## 화면별 명세

A는 대량 세션을 키보드로 좁히는 고밀도 표, 관계 그래프, 실시간 사건과 선택 상세를 우선한다. B는 구별되는 캐릭터와 직책, 부서 공간, 자연스러운 움직임으로 업무 관계를 보여 준다. 색 외에 상태명·출처·시각을 함께 쓴다. **목표 열 전체를 구현했다고 해석하지 않는다.**

| A 화면과 질문 | 필요한 데이터와 조작 | 근거 공백 | 현행 판정과 재사용 근거 |
|---|---|---|---|
| Global Overview · 지금 어디에 개입할까? | 관측 전체·실행·유휴 세션과 대기·승인·실패 작업을 프로젝트·공급자별로 집계한다. 자원과 관측 누락을 병기한다. | 범위 밖과 집계 제외 사유 표시 | 부분 · src/App.tsx의 프로젝트 현황, src/ObserverHealthPanel.tsx의 건강도 |
| Live Sessions · 특정 실행을 어떻게 찾나? | 실시간 목록에서 프로젝트·공급자·상태 필터와 그룹, 최근 활동순 정렬, 검색·고정 | 마지막 수신과 오래됨, 목록 전용 표시 | 부분 · src/App.tsx, src/SessionQuickFind.tsx, src/ProjectPins.tsx의 필터·찾기·북마크 |
| Session Inspector · 무엇을 왜 기다리나? | 선택 ID에서 목표·업무·이력, 도구 요약, 파일·저장소, 부모·자식, Bot·프로젝트, 실패·승인 사유와 원 근거로 이동 | 사유 미제공과 이력 일부를 구별 | 부분 · src/SessionWorkbench.tsx, src/SessionContextDetails.tsx, src/AttentionPanel.tsx의 관계·도구·문맥·주의 |
| Session Relationship Graph · 누가 누구에게 맡겼나? | 생성, 위임, Bot–Worker, 인계, 작업 의존, 자원 점유, 프로젝트 간 협업을 다른 간선으로 표시 | 모호한 대상에서 탐색 중단. 파일 중첩은 점유 미확인 | 부분 · src/SessionRelations.tsx, shared/file-work.ts, shared/contracts.ts의 부모·겹침·수동 의존 |
| Timeline · 실패 전후에 무엇이 달라졌나? | 프로젝트별 생성·종료, 작업 시작·완료, 상태 변화, 승인 요청, 실패·복구·재시도, PR·병합 사건을 시각순으로 조회 | 누락 구간과 수신 시각 대체 표시 | 부분 · server/history.ts, server/github.ts의 사건 조회와 PR 상태는 별도 |
| Resource Monitor · 무엇이 얼마나 남았나? | 측정 범위별 CPU·RAM·GPU·VRAM·디스크, AI별 토큰·호출·예산·한도 도달. 같은 단위와 기간의 총량·사용량으로만 잔여 계산 | 미측정, 귀속 불명, 추정 비용을 분리 | 부분 · server/usage-ledger.ts, server/usage-efficiency.ts, server/owned-budget.ts의 사용 기록과 소유 예산 |
| Incident Center · 무엇을 먼저 확인할까? | 반복 실패·중복 후보·정체 시간·충돌·검증 실패·결과 미확인·승인 대기·연결 장애를 근거별 분류 | 의심과 확인을 분리하고 관측 장애를 작업 실패에서 제외 | 부분 · src/AttentionPanel.tsx, server/task-evidence.ts, server/history-workbench.ts의 주의·검사·기록 분석 |

| B 화면과 질문 | 필요한 데이터와 조작 | 근거 공백 | 현행 판정과 재사용 근거 |
|---|---|---|---|
| Executive Dashboard · 대표가 결정할 일은? | 회사 업무, 프로젝트 목표, 부서 업무량, 중대 장애, 결정 대기, 자원과 최근 검증 성과 | 미검증 성과와 분모 불명 표시 | 없음 · src/App.tsx의 프로젝트 현황은 부서 집계 전 단계 |
| Organization Chart · 누가 누구에게 보고하나? | 부서·팀·직급·직책·직원, 보고·협업, 참여 프로젝트와 겸직·임시 배정 | 공석·예정·미확인 분리 | 없음 · shared/directory.ts에는 수동 직원과 연결만 있다. |
| Employee Profile · 누가 어떤 능력으로 일했나? | 이름·캐릭터·소속·직급·역할, AI·세션, 현재 업무·프로젝트·최근 이력, 가용 Skill·검증 성과 | 설정과 실제 사용 구분. 실적은 검증 전 미확인 | 부분 · src/StaffPanel.tsx, shared/employee-profile.ts, shared/directory.ts의 수동 프로필·연결 |
| Department View · 어디가 막혔나? | 소속 직원·업무·프로젝트·대기열·병목·자원 충돌·타 부서 협업 | 미배정은 부서 통계에서 분리 | 없음 · src/TaskBoard.tsx의 프로젝트 보드는 부서 조직을 모른다. |
| Meeting Room · 어떤 검토와 인계가 남았나? | 실제 협업·검토 요청·결정·전달 사건과 관련 Bot·세션 | 수동 기록·소유 회의·참석 불명을 구분 | 부분 · src/MeetingPanel.tsx, src/TaskBoard.tsx, server/meetings.ts의 검토와 수동 연결 |
| Knowledge Library · 어느 근거를 재사용할까? | 프로젝트별 허용 기술 문서·설계·결정·디자인/시각 자산·실패와 해결 사례 검색, Knowledge Hub 참조 | 미연동·접근 제한·버전 만료 표시 | 부분 · server/history-workbench.ts, config/doc-search-sources.json의 허용 문서 검색 |
| 가상 사무실 · 어느 자리에서 무엇을 하나? | 배정·업무 단계·활동·검토 사건을 공간과 동작에 연결 | 미배정 공간과 상태 불명 표시 | 부분 · src/Office.tsx, src/office-state.ts, src/office/runtime.ts의 세션 배치·활동 |

## 공통 데이터 흐름

```mermaid
flowchart TD
    adapters["Provider Adapters"] --> collect["Event Collection"]
    collect --> normalize["Normalization"]
    normalize --> resolve["Identity Resolution"]
    resolve --> sessions["Session Registry"]
    resolve --> tasks["Task Registry"]
    resolve --> bots["Bot Registry"]
    projects["Project Registry 연동"] --> mapping["Organization Mapping"]
    sessions --> mapping
    tasks --> mapping
    bots --> mapping
    mapping --> projection["State Projection"]
    projection --> presentation["Presentation Layer"]
    presentation --> technical["A · Session Observatory"]
    presentation --> company["B · Virtual Company"]
```

어댑터는 공식 인터페이스, 허용된 로컬 상태·로그·실행 메타데이터, 사용자 관리 연동 코드의 지원 신호만 선언한다. 인증 우회·권한 확대·비공개 내부 정보 추출을 금한다. 수집 시 허용 필드를 선별하고 개인 데이터와 민감한 대화는 격리·가림 처리한다. 사건 발생과 수신 시각을 분리하고 출처 범위·스트림·사건 키로 재전송을 제거한다. 정규화한 사건에서 식별자를 해석한 뒤 레지스트리의 참조를 조합한다. 조직 연결이 비어도 세션 투영은 남는다. 같은 시점·접근 범위의 두 화면은 같은 버전의 상태만 읽는다.

### Session Registry 대응

목표 필드는 모두 미제공 시 null 또는 UNKNOWN이다. 현재 타입은 shared/contracts.ts, 저장은 server/store.ts 기준이다. 아래 묶음은 읽기 모델이며 기존 저장 형식을 즉시 바꾸지 않는다.

| 목표 필드 | 현행 출처와 차이 |
|---|---|
| sessionId, providerSessionId, provider, model, sessionType | sessions의 Session.id·provider·context.model, shared/session-context.d.mts의 기록 모델. 내부 키와 공급자 키, 유형을 분리한다. |
| projectId, botId, workerId, parentSessionId, childSessionIds | Session.projectId·parentSessionId에서 역방향 자식을 찾는다. Bot·Worker 키는 OrcaObservedSession에 없다. |
| taskId, goalId, currentStage | office_board의 OfficeTask.id·ownerSessionId·stage, Session.stage. 여러 작업은 연결 목록으로 두고 유일한 현재 작업만 단수로 표시한다. Goal 연결은 추가 대상이다. |
| currentStatus, currentActivity, approvalState, errorInformation | Session.phase·activity·lastOutcome·quotaError, events의 Observation.kind·outcome. 요청 기록만으로 현재 승인 결과를 알 수 없다. |
| startedAt, lastActivity, endedAt, runtime | Session.turnStartedAt·lastEventAt, session.ended 사건은 각기 다른 범위다. 세션 시작·종료와 실제 가동 구간이 확인돼야 runtime을 합산한다. |
| workingDirectory, repository, branch, worktree | Session.checkout·context.branch, server/registry.ts의 프로젝트와 Git 공통 경로. 현재 브랜치와 정확한 작업 트리 식별은 별도 확인한다. |
| resourceUsage, tokenUsage, costInformation | Session.usage와 server/usage-ledger.ts의 usage_samples. 기기 자원·실청구·계정 잔여를 대신하지 않는다. |
| evidenceReference, observationSource, observationConfidence, lastObservedAt | events의 Observation.key·evidence·observedAt, Session.observation·lastObservedAt. 필드 단위 신뢰도와 안전한 참조를 추가한다. |

Task는 수동 office_board와 외부 업무의 출처를 구분한다. office_directory의 Employee·EmployeeLink는 표시 연결이다. office_runs와 office_meetings는 별도 소유 기록이다(server/execution.ts, server/meetings.ts). 외부 Bot이나 관측 세션의 실행 원장으로 재사용하지 않는다.

### 식별과 집계

1. 허용된 원키를 출처·호스트 범위·공급자·원 세션 ID와 함께 격리 보존한다. 외부에 내보낼 때는 허용된 불투명 참조만 쓴다. 내부 sessionId와 작업·시도 키를 분리한다.
2. 같은 범위에서 신뢰할 수 있는 위임 기록이 Orca Worker의 특정 시도를 Codex 원 세션과 해당 작업에 유일하게 연결하면 두 출처를 한 실행에 연결한다. 양쪽 근거는 남기고 작업 1건, 해당 시도 1회로 센다. 같은 사용량 표본도 한 번만 센다. 재시도는 같은 작업 아래 별도 시도다.
3. 이름·시각·경로·모델 일치만으로 합치지 않는다. 키 누락은 UNKNOWN, 상충은 CONFLICT로 둔다. 관측 행은 각각 보존하되 중복 가능 묶음은 확정 작업 합계에서 빼고 제외 수를 보인다. 현재 Orca 목록과 [3.1 OBSERVE 투영](#orca-31-경계) 모두 이 연결을 증명하지 못한다. session_id·worker_id가 없는 단계 행과 Codex 세션은 병합 금지다. 근거가 정정되면 해당 연결과 파생 합계를 다시 계산한다.

### 상태와 신뢰도

- **실행 상태**는 STARTING, RUNNING, WAITING, WAITING_USER, BLOCKED, BLOCKED_QUOTA, PAUSED, IDLE, COMPLETED, FAILED, DISCONNECTED, UNKNOWN을 구분한다. 명시적 사용자 응답 요청과 한도 차단은 해당 시도에서 유효할 때만 세분한다. 연결 손실은 마지막 확인 상태와 별도로 표시한다.
- **현재 활동**은 RESEARCHING, PLANNING, IMPLEMENTING, TESTING, REVIEWING, UNKNOWN 등이다. 예를 들어 실행 상태가 RUNNING인 채로 구현에서 시험으로 바뀐다. 대기 중에는 마지막 활동의 시각을 남기고 현재 활동을 임의로 이어 가지 않는다. 업무 단계는 별도다.
- 열린 창은 실행 증거가 아니다. 침묵만으로 유휴·종료·실패를 확정하지 않는다. 프로세스 종료·턴 반환·도구 성공은 업무 완료가 아니다. 완료와 실패에는 해당 범위의 명시적 결과가 필요하다. 수집 실패 시 마지막 관측 시각을 갱신하지 않는다.

| 필드 신뢰도 | 판정과 표시 |
|---|---|
| VERIFIED | 같은 대상·버전의 권위 있는 결과로 검증했다. 검증 참조를 연다. |
| OBSERVED | 허용된 출처에서 직접 읽었다. 해당 기록 범위만 표시한다. |
| INFERRED | 규칙으로 추정했다. 규칙과 원 관측을 표시하고 확정 집계에서 뺀다. |
| STALE | 출처별 유효 기간 경과 또는 갱신 실패다. 이전 값과 수신 시각을 보인다. |
| UNKNOWN | 미지원·누락·권한 제한이다. 원인을 허용 범위에서만 보인다. |
| CONFLICT | 같은 대상·시점의 근거가 충돌한다. 양쪽 참조를 남기고 선택을 보류한다. |

각 값에 출처·마지막 관측 시각·근거를 붙인다. 충돌이 풀리기 전에는 최신 수신만으로 덮지 않는다. 오래된 검증도 현재 값으로 확정하지 않는다.

## 조직과 배정

개수는 같은 시점의 제약이다. 아래 관계는 표시용이며 운영 권한을 부여하지 않는다.

| 관계 | 제약 |
|---|---|
| Organization → Department → Team | 각 부모에 하위 0개 이상, 하위마다 상위 1개. 조직별 Employee 0명 이상, 직원별 조직 1개 |
| Employee ↔ Department·Team·Project | 양쪽 0개 이상. 기간·주 소속·겸직·임시 여부가 있는 배정으로 연결한다. 주 소속은 최대 1개다. |
| Rank·Position | 조직별 직급·직책 정의 0개 이상. 직원별 현 직급 0~1개, 배정별 직책 0~1개. 직책별 여러 직원 허용. 직속 보고 대상은 배정별 최대 1명이며 순환을 막는다. 협업은 다대다다. |
| Employee ↔ Bot → Session | 직원별 Bot 0개 이상, Bot별 대표 직원 0~1명. Bot별 세션 0개 이상, 세션별 소유 Bot 0~1개. 지시한 Bot은 별도 위임 관계다. |
| Worker ↔ Session·Task | Worker는 시도별 실행 주체다. 시도당 Worker 0~1개, Worker별 세션 0개 이상, 세션은 여러 시도에 재사용 가능하다. Task별 시도 0개 이상, 식별된 시도는 작업 1개에 귀속한다. |
| Employee ↔ Session ↔ Model | 직원별 세션 0개 이상, 세션별 표시 직원 0~1명. 세션별 여러 모델 사용 이력을 두며 사건당 모델 0~1개다. 직원과 모델은 다대다다. |
| Provider → Model·Session | 공급자별 모델·세션 0개 이상. 모델 키는 공급자 1개 범위다. 세션 공급자는 미확인 포함 0~1개다. |
| Project → Task·Session | 프로젝트별 작업·세션 0개 이상. 각각 주 프로젝트 0~1개. 다른 프로젝트와의 협업은 별도 연결이다. Task와 Session은 다대다다. |

지속적인 Bot 역할은 고정 직원으로 연결할 수 있다. 일시적 Worker와 세션은 계약직·임시 인력·외부 전문가 또는 작업 단위로 둔다. 세션 생성만으로 채용하지 않는다. 직급 후보는 대표이사·임원·본부장·부서장·팀장·책임·선임·사원·연구원·전문위원·계약직·외부 자문이다. 직책은 담당 업무와 책임에 맞게 지정한다. 둘 다 승인된 변경의 버전과 적용 기간을 보존하는 설정이다. 모델 종류·가격으로 정하지 않으며 승진해도 실행 권한은 그대로다.

### 초기 조직도

2026-12-29 등록 확인 자료에서 Bot 7개를 확인했다. 가동 상태와 실행 권한은 모두 UNKNOWN이다. 선은 제안한 표시 관계다. 등록만으로 보고 체계나 직원 배정을 확정하지 않는다. 예정 자리는 미등록 템플릿으로 두고 인원 집계와 자동 생성에서 제외한다.

```mermaid
flowchart TD
    owner["대표이사 · 사용자"] --> executive["등록 · Executive Boss"]
    owner -.-> personal["개인 전용 독립 영역"]
    executive --> engineering["등록 · Engineering Boss"]
    executive --> design["등록 · Head of Design"]
    executive --> quality["등록 · Quality Boss"]
    executive --> support["등록 · Computer Cleaner"]
    engineering --> company["등록 · Company Boss"]
    engineering --> loop["등록 · Loop Boss"]
    engineering -.-> nest["예정 · Nest 전담팀"]
    executive -.-> research["예정 · Rael"]
    design -.-> designers["예정 · 디자인 세부 담당"]
    quality -.-> reviewers["예정 · 품질 세부 담당"]
    support -.-> wiki["예정 · Wiki Manager"]
    support -.-> infra["예정 · Infrastructure Manager"]
```

| 표시 조직 | 등록 확인 | 제안한 책임 | 예정 템플릿 |
|---|---|---|---|
| 경영진 | Executive Boss | 우선순위·자원 배분·주요 문제 취합 | — |
| 개발본부 | Engineering Boss, Company Boss, Loop Boss | 각각 기술 총괄, YBH 팀장, Loop 팀장 | Nest 전담팀·추가 프로젝트팀 |
| 디자인본부 | Head of Design | 디자인 총괄 | UI/UX·그래픽·시각화·프로토타입 담당 |
| 품질관리본부 | Quality Boss | 품질 총괄 | QA·시험·독립 검토 담당 |
| 경영지원본부 | Computer Cleaner | 자산관리팀장 | Wiki Manager·Infrastructure Manager |
| 연구개발 | — | 기술 조사와 실험 | Rael, Nest 전담팀과의 협업 |

### 공간과 행동

기존 12방·40작업점의 [공간 계약](docs/CURRENT_CONTRACT.md#공간작업점모바일)을 먼저 사용한다. 대표이사실과 경영진 사무실, 개발본부와 프로젝트팀, 디자인 스튜디오·품질검사실·연구개발실을 기존 공간에 순차 배정한다. 회의실·자료실 겸 Wiki Library·서버실·경영지원 공간·휴게실·미배정 공간은 공유할 수 있다. 프로젝트 추가·중단·완료 시 배정 기간을 변경하고 과거 기록은 보존한다. 수요와 렌더 성능을 확인한 뒤 방을 늘린다.

시작 사건은 출근 연출, 개발은 착석, 자료 조사·문서 작성·디자인은 해당 작업점으로 연결한다. 검토 요청은 검토 대기, 실제 리뷰·시험은 해당 활동, 검증 실패는 문제 표시로 구분한다. 인계 사건은 이동이나 메시지로 표현한다. 회의는 실제 참여 근거가 있을 때만 표시한다. 승인 요청·작업 대기·완료·휴면은 각각 확인한 상태로 표시한다. 연출은 업무 기록을 쓰지 않는다. 대화나 회의를 지어내지 않고 애니메이션용 AI 호출도 하지 않는다.

## 전환

같은 자료 범위와 버전에서 선택 키·프로젝트·필터·시간 구간·복귀 위치를 보존한다. 세션 → 직원, 직원 → 실제 연결 세션, 프로젝트 → 부서·작업자, 장애 → 담당 Bot·세션, 조직도 팀 → A의 세션 목록을 지원한다. 여러 후보는 선택하게 한다. 연결 없음·권한 제한·버전 변경 시 이동을 멈추고 이유를 보인다. 조건을 몰래 넓히지 않는다.

## Orca 3.1 경계

2027-01-01 소유자가 Orca 3.1 **OBSERVE**의 읽기 전용 명령 `office-view`를 허용하고 직접 적용했다. YBH_Company의 수집기와 화면은 아직 없으며 Phase 5에서 구현한다. 기존 로컬 세션 목록과는 별개다. 쓰기·배정·제어 권한은 부여되지 않았다. 배정·재개·병합은 기존 운영 경로가 맡는다.

### Phase 5 읽기 계약

범위는 Company, Loop, PC 관리(`infrastructure`) 세 곳으로 한정한다. 개인 영역과 그 밖의 프로젝트는 제외한다. 확인 당시 PC 관리의 장부 행은 0건이었지만 작업이 없었다고 판단할 수 없다.

최상위 필드는 `schema`(`orca-office-view/v1`), `observed_at`(관측 시각), `dispatch`(항상 `false`), `counts`(범위별 행 수), `rows`다. `rows`의 한 행은 장부의 **작업 단계 하나**이며 다음 7개 필드만 담는다.

| 필드 | 의미 |
|---|---|
| `project_id` | 프로젝트 식별자 |
| `task` | 장부의 작업 |
| `stage` | 작업 단계 |
| `status` | 해당 단계의 장부 상태 |
| `assigned_bot` | 담당 Bot 표시 이름. 실제 실행자를 확정하지 않는다. |
| `last_activity` | 장부의 마지막 활동 시각 |
| `progress_evidence` | 정수 사건 번호 목록. 진척률로 해석하지 않는다. |

출력에는 세션·Worker·공급자·모델·사용량·시작 시각·부모와 자식 세션·부서·역할·보고 관계가 없다. Codex 세션과 연결할 키가 없으므로 단계 행을 세션과 병합하지 않는다.

### OBSERVE 필드 대응

아래 전체 투영(기본 19개와 보조 2개)은 이번 허용 범위에서 제외된 참고 설계다. 항상 null인 9개와 누락 값은 원래 공백을 유지하고 UNKNOWN으로 표시한다.

| 원 필드 | YBH 대응 | 해석 |
|---|---|---|
| project_id | projectRef | 원 프로젝트 참조. 명시 연결 전 로컬 프로젝트와 분리 |
| bot_id | assignedBotRef | 담당 Bot 참조. 지시자나 실행자 확정 금지 |
| session_id | providerSessionId | 항상 null |
| worker_id | workerId | 항상 null |
| provider | provider | 항상 null |
| model | model | 항상 null |
| task | taskRef | 장부 업무 참조. 세션 키로 사용 금지 |
| goal | goalId | 항상 null |
| stage | ledgerStage | 장부의 작업 단계 |
| status | ledgerStatus | 해당 단계의 장부 상태 |
| resource_usage | resourceUsage | 항상 null |
| started_at | startedAt | 항상 null |
| last_activity | ledgerLastActivity | 장부 활동 시각. 세션 실행 근거에서 제외 |
| progress_evidence | evidenceReferences | 장부 사건 번호 목록. 진척률이나 사건 본문으로 해석 금지 |
| parent_session | parentSessionId | 항상 null |
| child_sessions | childSessionIds | 항상 null. 자식 0명으로 확정 금지 |
| department | departmentHint | 고정 규칙값. 조직 근거에서 제외 |
| role | roleHint | 표시 역할. 권한 판정 금지 |
| reports_to | reportsToHint | 고정 규칙값. 보고 관계 근거에서 제외 |
| legacy_run (보조) | legacyRunRef | 기존 운영 실행 참조. 세션 병합 키로 사용 금지 |
| usage_reason (보조) | usageReason | UNOBSERVED는 UNKNOWN으로 처리한다. 사용량 0으로 집계하지 않는다. |

- 장부 상태는 CLAIMED, RUNNING, VERIFYING, DONE, FIX_REQUIRED, PARK, WAITING_USER, USER_HOLD, BLOCKED_QUOTA, CANCELLED, UNKNOWN이다. DONE은 그 단계의 완료만 뜻한다. 같은 이름이라도 세션 실행 상태를 바꾸지 않는다.
- 별도 프로젝트 수명 상태는 IDEA, PLANNING, INITIALIZING, ACTIVE, PAUSING, PAUSED, RESTORING, REVIEW, COMPLETED, MAINTENANCE, CANCELLED, ARCHIVED다. 변경마다 증가하는 정수 버전은 프로젝트 수명에만 적용한다. 단계 순서나 스키마 버전으로 쓰지 않는다.
- 관측 시각은 스냅샷 단위다. 스키마 버전·개별 사건 전달·사건 키·갱신 주기 보장이 없다. 확인한 필드와 유형만 읽고 동일 범위의 최신 유효 사본을 교체한다. 재수신을 사건으로 누적하지 않는다. 누락된 키와 시각을 만들지 않는다. 호환되지 않는 입력은 거절한다. 갱신 실패 시 마지막 사본은 STALE, 사본이 없으면 UNKNOWN으로 둔다. 무소식만으로 종료나 장애를 판정하지 않는다.

### 향후 읽기 계약

아래 방향과 버전 규약은 YBH의 제안이다. OBSERVE 스냅샷에 이 필드가 있다고 가정하지 않는다.

| 데이터 | 원본 소유와 방향 | 미연동 시 |
|---|---|---|
| Orca 프로젝트·Bot·운영 역할 | Orca → YBH 참조 캐시 | 기존 로컬 프로젝트와 표시 템플릿만 유지 |
| 세션·작업·사건·위임 | Orca 관리분은 Orca → YBH, 독립 기록은 공급자 → YBH | 독립 관측 유지. 외부 관계 불명 |
| 승인 대기·검증 결과 | 실행 관리 주체 → YBH | 응답·통과를 추정하지 않음 |
| 자원 사용량 | 측정 주체 → YBH | 미측정 처리 |
| 지식 참조 | Knowledge Hub → YBH 허용 참조만 | 로컬 허용 검색만 유지 |
| 조직 표시 역할·배정, 관측 이력·시각 상태 | YBH 내부 전용 | 운영 역할과 분리해 유지 |

제안 봉투 `ybh-observation/v1`은 schemaVersion, source, scope, entityType, sourceId, revision, eventId, occurredAt, observedAt, evidenceRef, payload를 담는다. 허용 유형과 필드만 받고 범위·출처·사건 키가 같은 재전송은 한 번 반영한다. 같은 버전의 다른 내용은 CONFLICT, 버전 공백은 STALE로 두고 재동기화 전 확정하지 않는다. 미지원 형식은 거절하고 마지막 성공을 표시한다. 접근 철회 시 해당 참조와 파생 표시를 차단한다. Orca 원장을 복제해 독립 수정하거나 운영 파일을 공동 편집하지 않는다.

**향후 제어**는 별도 계약으로 둔다. 일시 중지·재개·취소·우선순위 변경·세션 열기·Bot 요청·인계·실패 재검토는 공식 지원과 사용자 권한, 별도 활성화와 명시 확인이 모두 필요하다. 대상 버전과 요청 키를 고정하고 접수와 실제 효과를 별도 기록한다. 결과 불명 시 재전송을 막고 다시 조회한다. 기존 관측 세션에 명령을 보내지 않는다. 원격은 조회 전용이다. [기본 꺼짐과 로컬 제한](docs/CURRENT_CONTRACT.md)은 유지한다.

## 소유자 결정

미지정 세션과 Bot 연결은 2026-12-29, Orca 읽기 범위는 2027-01-01 기준이다. 단계는 [개발 순서](PRODUCT.md#개발-순서)를 따른다.

| 대상 | 결정 | 현재 상태 | 관련 Phase |
|---|---|---|---|
| 미지정 세션 | 개인 공간에만 표시한다. 직접 선택해도 회사 화면에 표시하지 않으며 회사 집계·직원 연결·원격 노출에서 제외한다. | 개인 공간 표시 미구현 | Phase 2 세션 관제 · Phase 3 조직 기반 |
| 등록이 확인된 Bot 7개 | 명부로 일괄 연결하지 않고 하나씩 확인해 직원과 수동으로 연결한다. 개별 확인 전에는 등록만 표시한다. 연결해도 실행 권한은 바뀌지 않는다. | Bot과 직원의 연결 기능 미구현. 실제 연결 0건. 예정 자리는 미배정이다. | Phase 3 조직 기반 |
| Orca 읽기 범위 | [`office-view` 읽기 계약](#phase-5-읽기-계약)의 세 범위와 단계별 7개 필드만 허용한다. 전체 투영은 제외한다. | 소유자가 명령을 직접 적용했다. YBH_Company 수집기·화면은 미구현이다. | Phase 5 통합·확장 |
