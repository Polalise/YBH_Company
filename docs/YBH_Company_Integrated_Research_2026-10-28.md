# YBH_Company 통합 기술 연구 및 구현 설계서

> **버전:** 1.0  
> **정리일:** 2026-10-28  
> **범위:** AI 작업 관찰 → 업무 자동화 → AI 직원 협업 → 인지·감정·관계 → 자율 사회  
> **문서 성격:** 기존 대화에서 작성된 4개 심층 연구 보고서를 통합·재구성한 설계 참고서. 실제 저장소 검사, 모델 벤치마크, 구현 검증 결과는 포함하지 않음.

---

## 문서 안내

이 문서는 YBH_Company 프로젝트에서 지금까지 논의한 연구를 한곳에 모아, 다른 AI 개발 에이전트(Codex/Claude 등)가 구현을 위한 **기술 검토 자료**로 활용할 수 있도록 구성했다. 이전 응답의 권고를 사실처럼 단정하지 않도록 다음 구분을 적용한다.

- **[연구]** 공개 논문·공식 기술 문서·공개 프로젝트가 제시한 개념 또는 방법.
- **[제안]** YBH_Company에 적용하기 위해 설계한 시스템·규칙·데이터 모델.
- **[검증 필요]** 현재 저장소·실행 환경·하드웨어에서 확인되지 않은 기능이나 성능.
- **[가상 수치]** 실제 측정이 아닌 파일럿을 위한 목표 및 예시 값.

**중요한 한계:** 본 문서의 출처 URL과 연구 요약은 이전 대화에서 수집한 자료를 재정리한 것이다. 문서 작성 시점에 모든 외부 링크·최신 API 버전·라이선스를 별도로 재검증한 것은 아니다. 프로젝트에 도입하기 전 공식 문서와 실제 환경을 다시 확인해야 한다.

### 목차

1. 프로젝트 비전과 단계별 목표
2. 공통 설계 원칙과 통합 아키텍처
3. 01 Agent Observability
4. 02 Virtual Office Engine
5. 03 Agent Orchestration
6. 04 Multi-Agent Communication
7. 05 Cognitive Architecture
8. 06 Memory Architecture
9. 07 Emotion & Relationship
10. 08 Social Simulation
11. 09 Local Model Strategy
12. 10 Evaluation & Safety
13. 전체 데이터·이벤트 계약
14. 단계별 구현 로드맵 및 완료 조건
15. 통합 검증 계획과 실험 지표
16. 위험·비용·운영 전략
17. 논문·공식 문서·GitHub 참고 자료
18. 후속 조사 및 미결정 사항

---

# 1. 비전과 단계별 목표

## 1.1 최종 비전

**YBH_Company는 AI 에이전트의 실제 작업을 가상 사무실에 시각화하는 데서 출발하여, AI 직원들이 업무를 분담하고, 소통하며, 각자의 정체성·기억·목표·감정·사회적 관계를 갖고 장기간 상호작용하는 가상 회사·사회로 발전하는 플랫폼이다.**

단순한 애니메이션이나 역할극이 아닌, 실제 업무 이벤트와 결과물이 검증 가능해야 한다. AI의 감정·자아·의식에 대한 묘사는 계산적 시뮬레이션일 뿐 실제 주관적 경험의 증거로 취급하지 않는다.

## 1.2 여섯 단계

| 단계 | 명칭 | 목표 | 핵심 연구 |
|---|---|---|---|
| 1 | 관찰 가능한 사무실 | 작업 이벤트 수집·상태 판별·캐릭터 시각화 | 01, 02, 10 |
| 2 | 업무 수행 시스템 | 작업 분해·배정·실행·검증·복구 | 03, 10 |
| 3 | 협업하는 AI 조직 | 직원 간 요청·리뷰·회의·협상·인계 | 04, 06 |
| 4 | 개성을 가진 AI 직원 | 정체성·성격·목표·신념·기억·감정 | 05, 06, 07, 09 |
| 5 | 관계가 형성되는 사회 | 신뢰·호감·존경·갈등·사회적 기억 | 07, 08 |
| 6 | 지속적으로 변화하는 세계 | 자율 활동·시간·집단 행동·조직 문화·재현 실험 | 08, 06, 10 |

단계를 순차 구현하되 **기억, ID, 이벤트, 정책 경계는 초기부터 확장 가능하도록 설계**한다.

## 1.3 연구 번호 매핑

- **01** Agent Observability: 세션·이벤트 수집, 정규화, 상태 판별.
- **02** Virtual Office Engine: 캐릭터·공간·이동·애니메이션·UI.
- **03** Agent Orchestration: 작업 DAG, 스케줄링, 실행, 재시도, 승인.
- **04** Multi-Agent Communication: 메시징, 협업, 회의, A2A/MCP 경계.
- **05** Cognitive Architecture: CoALA, BDI, 행동 결정, 인격 일관성.
- **06** Memory Architecture: 개인·공유·사회 기억, 출처와 시간 유효성.
- **07** Emotion & Relationship: OCC, PAD, Big Five, 관계 그래프.
- **08** Social Simulation: ABM, 세계 엔진, 자율 활동, 정보 확산.
- **09** Local Model Strategy: 현재 하드웨어에 맞는 로컬 모델 및 스케줄링.
- **10** Evaluation & Safety: 신뢰성, 평가 실험, 재현성, 권한, 보안.

---

# 2. 공통 설계 원칙과 통합 아키텍처

## 2.1 필수 원칙

1. **관측과 표현 분리:** 실제 AI 이벤트가 원천 데이터이며 캐릭터 애니메이션은 파생 표현이다.
2. **직원과 실행 세션 분리:** `employeeId`는 장기 정체성, `sessionId`는 일시적인 실행 단위다.
3. **결정적 운영과 생성형 판단 분리:** 작업 의존성·권한·승인·세계의 사실은 코드와 DB가 관리한다.
4. **실제 사건과 개인의 해석 분리:** 세계에서 발생한 사건, 직원이 관찰한 정보, 직원의 믿음·성찰은 다른 데이터다.
5. **업무 메시지와 사회적 대화 분리:** 협업 프로토콜은 자유로운 채팅과 동일하지 않다.
6. **LLM과 직원 정체성 분리:** 모델은 교체 가능하며 개인 기억·관계·목표는 외부 저장소에 유지된다.
7. **장기 지속성과 재생:** 이벤트 로그·체크포인트·스냅샷으로 중단을 복구한다.
8. **최소 권한과 사용자 통제:** 자율성은 무제한 도구 권한이 아니다.
9. **원천 확인:** PR 생성, 파일 변경, 테스트 통과 등은 실제 시스템에서 확인한다.
10. **측정과 반증:** 그럴듯한 행동이 아니라 재현 가능하고 인과적인 개선을 검증한다.

## 2.2 통합 흐름

```mermaid
flowchart TD
  U[사용자/관리자] --> O[Company Orchestrator]
  O --> TS[Task Planner / DAG / Scheduler]
  TS --> R[Agent Runtime Adapters]
  R --> CX[Codex / Claude / Local LLM / APIs]
  R --> OBS[Observability / Event Ingestion]
  CX --> OBS
  TS <--> MSG[Message Bus / Meetings]
  TS <--> MEM[Memory Service]
  MSG <--> COG[Cognitive & Social Agents]
  MEM <--> COG
  COG --> P[Policy Enforcement]
  P --> W[World Simulation Engine]
  W --> EVENTS[World Event Store / Snapshots]
  EVENTS --> MEM
  OBS --> VIEW[Virtual Office Projection]
  W --> VIEW
  VIEW --> UI[React + 2D Renderer]
  TS --> APPROVAL[Human Approval / CI / Validation]
  APPROVAL --> GIT[GitHub / Tools]
```

**[제안]** 회사 운영 엔진은 실제 업무 권한을 갖고, 세계 엔진은 가상 시간·장소·사회적 행동을 처리한다. 두 엔진은 이벤트를 공유하되 권한을 혼합하지 않는다.

## 2.3 계층별 책임

| 계층 | 책임 | 대표 도구/방식 |
|---|---|---|
| Agent Adapters | 실행 환경 연결과 이벤트 해석 | Codex App Server, Claude Hooks, CLI 기록 |
| Observability | 정규화·순서·중복·상태 투영 | TypeScript 이벤트 처리, OpenTelemetry 호환 |
| Orchestrator | DAG·배정·재시도·승인·복구 | LangGraph/자체 워크플로, 필요시 Temporal |
| Communication | 메시지 라우팅·인계·회의·결정 | 내부 Message Bus, A2A 어댑터 |
| Memory | 출처·유효성·권한을 보존한 기억 | 관계형 DB + 검색 계층 |
| Cognition | 신념·목표·행동 후보 | CoALA/BDI 아이디어, LLM+규칙 |
| Emotion/Relationship | 사건 평가·PAD·다차원 관계 | OCC+PAD, 방향성 그래프 |
| World | 가상 시각·공간·사건·규칙 | Event-driven ABM, Game Master 패턴 |
| Presentation | 가상 사무실·상태·히스토리 | React + PixiJS 또는 기존 엔진 |
| Evaluation/Safety | 테스트·재생·권한·감사 | Playwright, fast-check, 정책 엔진 |

---

# 3. 01 Agent Observability

## 3.1 목적

실제 AI가 **누가, 언제, 어떤 세션에서, 무엇을, 어떤 근거로** 수행하는지 추적한다. AI가 조용하다는 사실만으로 대기/한도 도달/완료를 추정하지 않는다.

## 3.2 수집원별 설계

### Codex

- 공식 App Server의 JSON-RPC 스레드/턴/항목 이벤트를 **직접 관리하는 세션**에 우선 활용.
- 대표 이벤트: `turn/started`, `turn/plan/updated`, `item/started`, `item/completed`, `turn/diff/updated`, `turn/completed`, `thread/tokenUsage/updated`, `thread/status/changed`.
- 항목 종류: 명령 실행, 파일 변경, 웹 검색, 리뷰 모드 등.
- 기존 Codex CLI 로컬 기록은 보조·히스토리 수집원으로 사용.
- **[검증 필요]** Codex 네이티브 앱과 ChatGPT Work의 임의 기존 세션이 App Server로 동일하게 노출되는지는 가정하지 않는다. 제품·버전·권한별 POC 필요.

### Claude Code

- Hooks (`SessionStart`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `Stop`, `PreCompact` 등)를 이벤트 수집의 기본 경로로 검토.
- JSONL 세션 기록은 이력 복원·세부 문맥 분석에 활용.
- Hooks가 사전에 활성화되지 않은 과거의 모든 이벤트를 복원할 수 있다고 가정하지 않는다.

### 다른 공급자/로컬 모델

- 내부 도구 호출, 작업 ID, API 수명주기를 동일한 표준 이벤트로 매핑.
- 공식 수집 인터페이스가 없는 경우에는 `unsupported`/`unknown`을 명시.

## 3.3 공통 이벤트 스키마

```typescript
type Provider = "codex" | "claude" | "work" | "local";
type Activity = "planning" | "coding" | "researching" |
  "testing" | "reviewing" | "communicating" |
  "waiting_approval" | "idle" | "unknown";

interface OfficeEvent {
  eventId: string;
  schemaVersion: number;
  provider: Provider;
  sessionId: string;
  turnId?: string;
  itemId?: string;
  sourceEventType: string;
  activity?: Activity;
  occurredAt: string;
  observedAt: string;
  sourceSequence?: number;
  confidence: "direct" | "inferred" | "unknown";
  payload: Record<string, unknown>;
}
```

**[제안]** 원본 이벤트를 보존하되 화면에는 마스킹·정규화된 값만 제공한다. `eventId`로 중복 제거, 소스별 시퀀스로 순서 확인, `occurredAt`/`observedAt`으로 수집 지연을 측정한다.

## 3.4 상태 판별 정책

- 중요·직접 신호(`waiting_approval`, 명시적 실패/한도)는 추정보다 우선.
- 명령 실행이 있다고 무조건 테스트로 분류하지 않는다. 테스트 명령 및 문맥 근거 필요.
- 턴 종료는 프로젝트 완료와 다르다.
- 수신 중단은 `stale`/`unknown` 또는 `disconnected`; 명시적인 제한 응답이 없으면 `rate_limited`로 표시하지 않는다.
- 이동 연출은 짧은 상태 전환에 과민 반응하지 않도록 안정화 시간을 둔다. 반면 중요한 승인/오류는 즉시 UI에 표시한다.

## 3.5 연구와 구현 참고

- Codex App Server: https://learn.chatgpt.com/docs/app-server
- Codex 저장소: https://github.com/openai/codex
- Claude Hooks: https://claude.com/resources/articles/how-to-configure-hooks
- OpenTelemetry GenAI 규약: https://github.com/open-telemetry/semantic-conventions-genai
- AgentTelemetry — Agent observability/fault detection: https://doi.org/10.1145/3805760.3814931
- Trial by Trace (2026 프리프린트): https://arxiv.org/abs/2610.32285  
  **[주의]** 게시·서지·결과 및 현재 접근 가능 여부를 채택 전 재확인.

## 3.6 기술적 한계

- 세션의 외부 관찰 범위가 제품/런타임마다 다름.
- 로그 포맷 변경·부분 쓰기·역순 도착·중복 기록.
- 활동 추론의 오탐과 미탐.
- 내용 유출 위험(프롬프트, API 키, 파일 경로).

## 3.7 검증

- `OBS-01`: 파일 변경 → Coding 상태 매핑.
- `OBS-02`: 검색, 빌드, 테스트, 리뷰 구분.
- `OBS-03`: 승인 대기와 사용량 제한/네트워크 단절 구분.
- `OBS-04`: 이벤트 중복·부분 JSONL·역순 수신 내성.
- `OBS-05`: Codex App Server/CLI/GUI/Work별 실제 접근 가능 범위 표 작성.
- `OBS-06`: 세션 재접속 후 상태 일관성.

**[가상 목표]** 활동 분류 Macro F1 ≥ 0.95; 로컬 이벤트 UI 반영 p95 ≤ 500ms. 실제 구현 환경에서 실측 후 조정.

---

# 4. 02 Virtual Office Engine

## 4.1 목적

작업 이벤트와 회사·세계 상태를 **사무실 공간, 캐릭터, 이동, 애니메이션, 카드**로 표현한다. 보이는 행동은 실제 이벤트나 명시적인 시뮬레이션 상태를 근거로 한다.

## 4.2 엔진 비교

| 엔진 | 강점 | 제한 | 권장 |
|---|---|---|---|
| PixiJS | 빠른 2D 렌더링, React 통합, UI 조합 | 길 찾기·게임 로직 별도 | 우선 후보 |
| Phaser | 타일맵·카메라·애니메이션·게임 기능 | 기존 React 구조 통합 고려 | 복잡한 게임형 대안 |
| React DOM | 대시보드·컨트롤에 적합 | 다수 스프라이트/이동에 비효율 | 상태 패널 |

**[제안]** React는 UI, PixiJS는 사무실 캔버스. 이미 프로젝트가 다른 엔진을 사용 중이면 실제 코드를 확인하고 교체 비용을 평가한다.

## 4.3 상태 분리

1. **Agent State:** coding, testing, reviewing, waiting 등 실제 업무 활동.
2. **Navigation State:** 현재 위치, 목적지, 경로, 이동 상태.
3. **Animation State:** sitting, walking, typing, reading, waiting 등 화면 표현.

```typescript
type RoomId = "development" | "research" | "testing" |
  "review" | "meeting" | "lounge";

const activityToRoom = {
  coding: "development",
  researching: "research",
  testing: "testing",
  reviewing: "review",
  communicating: "meeting",
  idle: "lounge",
  unknown: null
} as const;
```

방에는 `roomId`, `bounds`, `entrances`, `workstations`, `capacity`, `allowedActions`를 부여한다. 캐릭터를 하드코딩된 좌표로 순간이동시키는 방식은 피한다.

## 4.4 이동 정책

- 초반: Waypoint 그래프 기반 이동.
- 장애물이 복잡해지면 A* 또는 navmesh.
- 다른 작업 이벤트가 이동 중 발생하면 경로 갱신/중단.
- 책상/회의실 점유와 방 정원 검증.
- 짧은 이벤트마다 방을 왕복하지 않도록 안정화·히스테리시스.

## 4.5 UI 정보 계층

- **방 내부 카드:** 현재 공간 업무, 대기·오류·사용량 신호.
- **캐릭터 위 표시:** 개인 상태, 중요한 알림.
- **전체 관리 패널:** 세션 연결, 진행도, 승인, 이벤트 기록.
- `rate_limited`는 명시적 공급자 신호에서만 표시.
- 가상 사회 모드에서는 실제 업무와 시뮬레이션 자율 행동을 시각적으로 구분.

## 4.6 성능 원칙

- 정적 배경/동적 캐릭터 레이어 분리.
- 스프라이트 시트와 텍스처 공유.
- 매 프레임 React State 갱신 금지(엔진 내부 위치 관리).
- 독립 타이머 대신 통합 Ticker.
- 화면 비활성 상태에서는 애니메이션 부하 축소.
- 리스너·Ticker·텍스처 리소스의 명시적 정리.

## 4.7 참고

- PixiJS: https://github.com/pixijs/pixijs
- Pixi React: https://github.com/pixijs/pixi-react
- Phaser: https://phaser.io/oss/docs

## 4.8 검증

- `VIZ-01`: 동일 이벤트 재생에 대한 캐릭터 행동 일관성.
- `VIZ-02`: 방 변경 도중 상태 변경·경로 재계산.
- `VIZ-03`: 직원 10명 정상 동작, 30명 부하 측정.
- `VIZ-04`: Playwright 고정 프레임 스크린샷 회귀 테스트.
- `VIZ-05`: 새로고침·재연결 시 위치·세션 매칭 복구.
- `VIZ-06`: 8시간 실행에서 메모리 증가·리스너 누수 확인.

**[가상 목표]** 60FPS 목표, 재연결 후 상태 복원 3초 이내. 측정이 필요함.

---

# 5. 03 Agent Orchestration

## 5.1 목적

사용자 목표를 검증 가능한 작업 단위로 분해하고, 의존성 DAG에 따라 AI 직원에게 배정하며, 결과를 테스트·리뷰·승인하고 실패 시 복구한다.

## 5.2 프레임워크 비교

| 도구 | 강점 | 고려점 |
|---|---|---|
| LangGraph | 그래프 워크플로, 체크포인트, Human-in-the-loop | 상태·노드 설계 필요 |
| OpenAI Agents SDK | handoff, agents-as-tools, guardrails, tracing | 해당 실행 환경과 통합 필요 |
| Microsoft Agent Framework | 멀티 에이전트·워크플로 구성 | 기존 AutoGen 예제와 구분 |
| Temporal | 장기 지속 실행과 재시도·복구 | 인프라 운영 복잡도 |
| 자체 오케스트레이터 | 도메인 정합성·정책 통제 | 구현·검증 책임 증가 |

**[제안]** 초기에는 중앙 오케스트레이터가 업무 상태를 책임지고 전문 직원이 실행 방식을 선택하도록 한다. 업무 복구 요구가 커지면 Temporal을 평가한다. LangGraph의 Checkpointer와 Store는 각각 실행 상태와 장기 데이터를 구분하는 사례.

## 5.3 작업 DAG와 상태

`DRAFT → READY → ASSIGNED → RUNNING → VALIDATING → COMPLETED`, 부가 상태 `BLOCKED`, `WAITING_APPROVAL`, `RETRY_PENDING`, `FAILED`, `CANCELLED`.

작업 완료는 AI가 '끝났다'고 말하는 시점이 아니라 **검증을 통과한 시점**으로 정의한다.

```typescript
interface CompanyTask {
  taskId: string;
  projectId: string;
  parentTaskId?: string;
  dependencyIds: string[];
  title: string;
  objective: string;
  acceptanceCriteria: string[];
  assigneeEmployeeId?: string;
  status: string;
  attempt: number;
  maxAttempts: number;
  executionId?: string;
  idempotencyKey: string;
  inputArtifactIds: string[];
  outputArtifactIds: string[];
  requiredCapabilities: string[];
}
```

## 5.4 실행·병렬화·복구

- 독립 모듈·파일: 병렬 실행 가능.
- 선행 의존성: 순차 실행.
- 같은 파일: 기본 직렬화 또는 분리 Worktree + 명시적 병합 정책.
- 리뷰는 서로 독립적으로 수행한 뒤 근거 비교 가능.
- GitHub PR/Issue 생성은 **멱등 키 + 외부 결과 조회**로 중복 방지.
- API 오류는 제한 재시도, 사용자 승인은 대기 상태, 실제 한도는 명시적으로 기록.
- 위험한 PR 병합과 배포는 정책 검사 및 승인 경계 통과.

## 5.5 핵심 논문·참고

- AutoGen: https://arxiv.org/abs/2308.08155
- ChatDev: https://arxiv.org/abs/2307.07924
- ChatDev 구현: https://github.com/OpenBMB/ChatDev
- LangGraph: https://github.com/langchain-ai/langgraph
- Microsoft Agent Framework: https://github.com/microsoft/agent-framework
- Temporal 예제: https://github.com/temporalio/samples-typescript
- OpenAI Agents orchestration: https://developers.openai.com/api/docs/guides/agents/orchestration

## 5.6 한계와 검증

- LLM 계획은 반드시 정확하지 않음.
- 작업 분할이 지나치면 오버헤드·충돌·비용 증가.
- 체크포인트가 외부 부작용을 자동 롤백하지는 않음.
- GUI 에이전트의 자유로운 외부 제어는 공식 API 여부에 의존.

실험: 작업 DAG 순서 보장, 독립 작업 병렬 성능, 테스트 실패 후 수정, 중단·재개, PR 응답 유실 후 중복 생성 방지, 승인 이전 외부 변경 차단.

---

# 6. 04 Multi-Agent Communication

## 6.1 세 가지 통신 수준

1. **업무 메시징:** 요청, 결과, 상태, 파일·아티팩트 전달.
2. **공동 의사결정:** 토론, 반론, 증거, 결정, 후속 조치.
3. **사회적 대화:** 관계, 친밀감, 일상 행동(후속 사회 단계에서 확장).

## 6.2 내부 Message Bus

직원들이 서로의 내부 런타임을 직접 호출하기보다 중앙 Message Bus를 사용한다. 메시지 내구성, 권한, 수신 확인, 순서, 중복, 추적 ID를 관리한다.

```typescript
type MessageType = "task_request" | "task_response" |
  "review_request" | "review_result" | "question" |
  "proposal" | "objection" | "decision" |
  "handoff" | "social";

interface AgentMessage {
  messageId: string;
  conversationId: string;
  senderEmployeeId: string;
  recipientEmployeeIds: string[];
  type: MessageType;
  taskId?: string;
  replyToMessageId?: string;
  correlationId?: string;
  content: string;
  artifactIds: string[];
  createdAt: string;
  expiresAt?: string;
  requiresResponse: boolean;
}
```

실제 구현에는 `schemaVersion`, 인증된 발신 주체, 공개 범위, 민감도, 전달 상태, 재시도 정보를 추가한다. 메시지 본문에 쓰인 이름은 발신자 인증 수단이 아니다.

## 6.3 A2A, MCP, 내부 버스의 경계

- **A2A:** 외부·이기종 에이전트 사이의 Task/Message/Artifact/Agent Card 통신.
- **MCP:** 모델/에이전트가 도구나 리소스를 사용할 수 있도록 연결.
- **내부 버스:** YBH_Company 도메인에 특화된 직원·업무·회의 메시징.

A2A 지원은 기존 Codex/Claude GUI가 자동으로 외부 제어 인터페이스를 제공한다는 뜻이 아니다.

## 6.4 회의 프로토콜

1. 의제와 의사결정 권한 확정.
2. 참가자별 독립 의견 생성.
3. 증거·산출물 교환.
4. 반론·위험 분석.
5. 합의 또는 책임자 결정.
6. 결정과 후속 작업 기록.

회의에는 최대 턴, 예산, 종료 조건이 있어야 한다. **다중 AI 토론이 언제나 단일 AI보다 낫다고 가정하지 않는다.** 비슷한 모델이 동일한 오류에 동조할 수도 있다.

## 6.5 참고

- A2A 공식: https://a2a-protocol.org/
- A2A GitHub: https://github.com/a2aproject/A2A
- A2A TypeScript: https://github.com/a2aproject/a2a-js
- Multi-Agent Debate (ICML 2024): https://proceedings.mlr.press/v235/smit24a.html
- Multi-LLM Debate (NeurIPS 2024): https://proceedings.neurips.cc/paper_files/paper/2024/hash/32e07a110c6c6acf1afbf2bf82b614ad-Abstract-Conference.html

## 6.6 검증

메시지 수신/응답 연결, 오프라인 큐, 중복 수신 시 중복 작업 방지, 발신자 사칭 차단, 회의 결과 추적, 무한 토론 종료, 동일 업무의 단일/다중 AI 품질·비용 비교.

---

# 7. 05 Cognitive Architecture

## 7.1 목표

직원에게 단순한 성격 프롬프트가 아니라 **장기 정체성, 신념, 목표, 의도, 기억, 의사결정**을 부여한다. 동일한 사건에서도 직원별 성향·목표·경험에 따라 행동이 달라져야 한다.

## 7.2 연구 기반

- **CoALA:** 기억, 내적/외적 행동 공간, 의사결정 모듈을 분리하는 LLM 에이전트 인지 아키텍처 관점.
- **BDI:** Belief(믿음), Desire(목표/욕구), Intention(채택된 목표/계획)을 구분하는 추론 모델.
- **Generative Agents:** 관찰→기억→성찰→계획을 통한 행동 생성.
- **Concordia:** 에이전트 판단과 세계 관리자(Game Master)의 상태 전이를 구분.
- **Big Five:** 성격 차원을 소프트웨어 행동 파라미터로 해석할 수 있으나 인간 행동을 정확히 예측하는 공식으로 사용하지 않는다.

## 7.3 추천 인지 루프

```mermaid
flowchart LR
  A[Perception] --> B[Memory/Belief Retrieval]
  B --> C[Appraisal]
  C --> D[Goals & Intentions]
  D --> E[Action Candidates]
  E --> F[Policy Filter]
  F --> G[Action Selection]
  G --> H[Execution]
  H --> I[Observation & Learning]
  I --> B
```

LLM은 상황 해석·행동 후보·언어 생성 등에 사용하지만, 실제 실행 권한을 자동으로 갖지는 않는다.

## 7.4 성격과 상태 분리

- **Stable Traits:** Big Five 기반 장기 성향.
- **Learned Preferences:** 경험으로 형성된 선호.
- **Transient State:** 현재 감정, 주의, 상황 상태.
- **Beliefs:** 사실 또는 믿음의 확신도·근거·유효성.
- **Goals/Intentions:** 장기 목표와 현재 실행 의도.

행동 선택 예시(검증 전 설계 가설):

\[
U(a)=w_gG(a)+w_pP(a)+w_rR(a)+w_cC(a)-w_kK(a)
\]

목표 기여, 성향 적합성, 관계, 상황, 비용/위험을 고려하되 **정책 필터를 통과한 후보만** 평가한다.

## 7.5 주요 한계

Persona drift, 잘못된 믿음, 목표 충돌, LLM의 사후 합리화, 직원 간 성격 획일화, 불필요한 자율 활동. 행동 결정의 실제 입력·후보·점수·정책 판단을 기록해 사후 설명의 근거로 삼는다.

## 7.6 참고

- CoALA: https://mlanthology.org/tmlr/2024/sumers2024tmlr-cognitive/
- Jason BDI: https://github.com/jason-lang/jason
- Generative Agents: https://github.com/joonspk-research/generative_agents
- Concordia: https://github.com/google-deepmind/concordia
- PersonaGym: https://aclanthology.org/2025.findings-emnlp.368/

## 7.7 검증

같은 사건·다른 성격/목표의 행동 차이, 장기 세션의 정체성 유지, 오류 믿음의 정정, 세션 재시작 후 복원, 모델 교체 이후 직원 ID/기억 유지, 권한 위반 제안 차단. 성격 프롬프트만 있는 통제군과 비교.

---

# 8. 06 Memory Architecture

## 8.1 기억 분류

| 유형 | 의미 | 예시 |
|---|---|---|
| Working | 현재 실행 문맥 | 수정 파일, 활성 PR |
| Episodic | 경험·사건 | 지난 리뷰에서 발견한 버그 |
| Semantic | 검증된 사실·개념 | 현재 인증 아키텍처 |
| Procedural | 업무 절차 | 테스트 실행과 PR 작성 방식 |
| Shared Organizational | 회사 공식 지식 | 설계 결정·정책 |
| Social | 직원 간 경험 | 과거 도움과 갈등 이력 |

회사 업무의 **원천 사실**은 DB, GitHub, 실제 테스트 결과에서 확인해야 하며 기억 추출 결과와 동일시하지 않는다.

## 8.2 사회 확장을 위한 4계층

1. **World Event:** 실제로 발생한 사건의 권위 있는 기록.
2. **Individual Perception:** 직원이 직접 보거나 정당하게 전달받은 내용.
3. **Interpretation/Reflection:** 직원의 추론·믿음·교훈(미검증 포함).
4. **Derived Social State:** 관계 점수, 신뢰, 사회적 연결의 파생 상태.

같은 사건이라도 직원마다 다른 관점/해석을 가질 수 있으나, 허용되지 않은 정보를 자동으로 아는 것으로 처리하지 않는다.

## 8.3 저장과 검색 파이프라인

`Event → Candidate Extraction → Provenance/Access Validation → Classification → Persistent Store → Retrieval/Context Builder`

- 짧은 상태 메시지를 무조건 장기기억으로 저장하지 않는다.
- 회사 공식 정책은 검증/승인 후 등록.
- 기억은 출처·유효 시작/종료·정정·논란 상태를 유지.
- 검색은 의미 유사도 + 키워드 + 최신성 + 검증 여부 + 프로젝트 범위 + 권한.
- 중요 사건 누적, 모순, 프로젝트 완료 시 Reflection 생성.
- 기억을 삭제하지 않고 요약만 하는 정책은 개인정보 삭제·보존 요구와 충돌할 수 있으므로 별도 처리.

## 8.4 데이터 모델

```typescript
type KnowledgeStatus = "observed" | "reported" | "inferred" |
  "verified" | "disputed" | "superseded";

interface SocialMemory {
  memoryId: string;
  employeeId: string;
  sourceEventIds: string[];
  sourceEmployeeId?: string;
  subjectId: string;
  predicate: string;
  objectValue: string;
  status: KnowledgeStatus;
  confidence: number;
  occurredAt: string;
  learnedAt: string;
  validFrom?: string;
  validUntil?: string;
  supersededBy?: string;
  visibility: "private" | "team" | "public";
}
```

시간 필드 `occurredAt`과 `learnedAt`을 구분하고, 소문(`reported`)이 자동으로 확인된 사실(`verified`)로 승격되지 않도록 한다.

## 8.5 연구·프레임워크 비교

| 자료 | 핵심 아이디어 | 주의점 |
|---|---|---|
| MemGPT/Letta | 외부 기억 계층과 영속 에이전트 | 기억 검색·해석 오류 가능 |
| Mem0 | 기억 추출·관리·검색 | 관리형과 OSS 성능을 혼동하지 않음 |
| LangGraph Store | 스레드 밖 장기 데이터 | 회사 공식 DB 대체 여부 별도 판단 |
| Graphiti/Zep | 시간 인식 지식 그래프 | LLM 추출과 그래프 운영 복잡도 |
| LoCoMo | 장기 대화 기억 평가 | 단기 평가만으로 장기 효과 판단 금지 |
| MemoryAgentBench | 회수·학습·장기 이해·망각 | 모델/벤치마크에 따른 편차 |

**[제안]** 우선 관계형 DB + 검색 계층으로 시작하고, 시간·관계 질의가 복잡해지면 Graphiti를 검토한다.

## 8.6 참고

- MemGPT: https://arxiv.org/abs/2310.08560
- Letta: https://github.com/letta-ai/letta-code
- Mem0: https://github.com/mem0ai/mem0
- LangGraph: https://github.com/langchain-ai/langgraph
- LoCoMo: https://aclanthology.org/2024.acl-long.747/
- LoCoMo 코드: https://github.com/snap-research/locomo
- MemoryAgentBench: https://arxiv.org/abs/2507.05257
- Graphiti: https://github.com/getzep/graphiti
- Zep Temporal Memory: https://arxiv.org/abs/2501.13956

## 8.7 검증

- 필요한 기억 Recall@K 및 출처 정합성.
- 모순·폐기 기억보다 최신 검증 사실 우선.
- 직원별 비공개 기억 분리.
- 기억 요약 후 사실 보존율.
- 세션 재시작·모델 교체 후 회수 성능.
- 소문/추론/사실의 상태 변화 정확성.
- 악성 기억의 지시문 실행 차단.
- 선택적 망각·보존 정책 준수.

---

# 9. 07 Emotion & Relationship

## 9.1 목표

감정 표정과 말투에 그치지 않고 **사건 평가가 행동 선택·의사소통·기억 중요도·사회적 관계에 영향을 주는 기능적 시뮬레이션**을 구현한다.

## 9.2 OCC + PAD

- **OCC(Appraisal):** 사건/행위/대상이 목표·기대·규범에 어떤 의미인지 평가.
- **PAD:** Pleasure, Arousal, Dominance의 연속적 상태 표현.
- **Personality:** 반응 민감도와 해석 차이.
- **Memory/Relationship:** 과거 사건이 현재 평가에 주는 영향.

감정 수치의 의미, 반응 속도, 안정 상태, 감쇠를 명시해야 한다. 제안용 갱신식:

\[
E_{t+1}=\mathrm{clip}(\lambda E_t+\alpha A_t+B,-1,1)
\]

이는 검증된 보편 공식이 아닌 실험용 설계식이다. 시간이 흐른 간격에 따른 감쇠와 사건의 중요도를 별도 반영한다.

## 9.3 다차원·방향성 관계

| 차원 | 의미 |
|---|---|
| Trust | 약속·행동의 신뢰성 |
| Affinity | 긍정적 선호 |
| Respect | 능력과 판단에 대한 존중 |
| Familiarity | 함께한 경험과 친숙함 |
| Conflict | 해결되지 않은 갈등 |
| Reciprocity | 주고받은 도움의 균형 |

A→B와 B→A는 같을 필요가 없다. 리뷰 반려 같은 사건은 단기 정서에는 부정적이어도 전문적 신뢰는 높일 수 있다. 단일 '호감도'로 모든 반응을 단순화하지 않는다.

```typescript
interface RelationshipState {
  sourceEmployeeId: string;
  targetEmployeeId: string;
  trust: number;
  affinity: number;
  respect: number;
  familiarity: number;
  conflict: number;
  reciprocity: number;
  lastInteractionAt: string;
  updatedAt: string;
  version: number;
}
```

관계 점수의 변경 근거를 사건과 연결하고, 감정·관계가 실제 업무의 승인·테스트·권한을 우회하지 못하게 한다.

## 9.4 연구·한계

- OCC 관련 사건 평가·감정 논리 연구: https://doi.org/10.1016/j.cogsys.2024.101281
- 감정 평가 확장 가이드 연구(2026): https://doi.org/10.1016/j.cogsys.2026.101442
- Appraisal·Coping 연구: https://doi.org/10.1016/j.cogsys.2004.02.002
- SOTOPIA: https://arxiv.org/abs/2310.11667
- SOTOPIA-π: https://arxiv.org/abs/2403.08715

한계: 관계 점수 가중치의 임의성, 과도한 의인화, 직원들의 관계가 동일하게 수렴, 최근 사건 편향, 사회적 무한 대화.

## 9.5 검증

동일 사건에 대한 성격별 반응 차이, 시간 감쇠, 반복 도움→신뢰 변화, 정확한 비판의 복합 효과, 비대칭 관계, 갈등 해소, 재시작 후 관계 유지. 감정·관계 모듈을 제거한 ablation 비교. 관계가 바뀌었는데 실제 행동이 변하지 않으면 기능적 개선으로 보지 않는다.

---

# 10. 08 Social Simulation

## 10.1 목표와 원칙

**공유된 세계에서 독립적인 에이전트가 서로 다른 관찰·기억·목표를 바탕으로 행동하고, 그 결과로 상호작용·집단적 패턴이 나타나는 구조.** 여러 에이전트가 채팅한다는 사실만으로 사회가 구현된 것은 아니다.

ABM(Agent-Based Modeling)을 바탕으로 `Agents`, `Environment`, `Actions`, `Interactions`, `Institutions`, `History`를 정의한다.

## 10.2 연구 비교

| 자료 | 주된 기여 | YBH_Company 적용 |
|---|---|---|
| Generative Agents | 관찰·성찰·계획과 소규모 가상 마을 | 생활 행동과 개인 경험 |
| Concordia | Game Master와 에이전트 분리 | 세계 상태/규칙의 권위 분리 |
| AgentSociety | 대규모 사회·집단 행동 연구 | 규모 확장 및 분석 참고 |
| OASIS | 정보 확산, 소셜 네트워크 시뮬레이션 | 소문·게시·집단 상호작용 |
| Mesa | 정량적 ABM 실행/분석 | 반복 시뮬레이션·대조 실험 |

## 10.3 World Engine의 권한

- **직원:** 이동, 대화, 도움 요청 등 행동을 제안.
- **World Engine:** 시간·공간·충돌·가상 사건의 결과를 판정.
- **Company Orchestrator:** 실제 코드·GitHub·업무 승인 등 현실 세계 영향을 관리.

한 직원이 '동료에게 권한을 넘긴다'고 대화하더라도 실제 권한 변경은 발생하지 않는다.

## 10.4 시간 모델

- `realTime`: 실제 시간·이벤트 수신.
- `simulationTime`: 가상 세계의 시간.
- `agentSchedule`: 직원별 약속·활동 예정.

운영 모드:

1. **실시간:** 실제 시간에 맞춘 사회적 이벤트 처리.
2. **가속:** 30일 등의 장기 실험(실제 외부 변경 도구는 기본 차단).
3. **일시정지:** 세계 상태를 동결하고 사건을 검사.

매 프레임 모든 직원이 LLM을 호출하는 구조는 피한다. 일정·직접 메시지·중요 사건 등에서만 인지 루프 활성화.

## 10.5 인식과 정보 전파

새 정보를 발견한 직원 A의 기억은 B·C에게 자동 공유되지 않는다. 직접 관찰, 접근 가능한 공식 문서, 직원 간 메시지 등 **정보 전달 경로**가 있어야 한다.

정보 기록: 최초 출처, 전달자·수신자, 수신 시각, 사실/소문/추론 상태, 내용 변형, 공식 승인 여부.

## 10.6 예상 집단 현상

- 비공식 전문가 형성.
- 협력 관계망 및 소집단.
- 정보 병목과 특정 직원에 대한 의존.
- 소문 확산 및 정정.
- 관행 형성(단, 공식 정책과 분리).

**주의:** 패턴이 관찰되더라도 실제 창발 메커니즘의 증거인지, 프롬프트 편향·난수·버그인지 대조 실험으로 구분한다.

## 10.7 구현 구조

```mermaid
flowchart TD
  W[World Event Log] --> PR[Perception Router]
  PR --> A[Employee Cognitive Runtime]
  A <--> M[Personal & Social Memory]
  A --> AC[Action Proposal]
  AC --> POLICY[Policy / World Rules]
  POLICY --> WT[World State Transition]
  WT --> W
  W --> UI[Virtual Office]
```

## 10.8 참고

- Generative Agents 논문: https://doi.org/10.1145/3586183.3606763
- Generative Agents 코드: https://github.com/joonspk-research/generative_agents
- Concordia: https://github.com/google-deepmind/concordia
- AgentSociety: https://arxiv.org/abs/2502.08691
- OASIS: https://github.com/camel-ai/oasis
- Mesa: https://mesa.readthedocs.io/latest/
- ODD Protocol: https://doi.org/10.18564/jasss.4259

## 10.9 검증

직원 5명 가상 30일 파일럿으로 장소·정보 전달·관계 형성·자율 대화·집단 네트워크를 추적. 모델 변경, 난수 시드, 성격/기억/감정 모듈 제거에 따른 행동 분포 변화 측정. 외부 효과가 있는 행동은 모의 실행.

---

# 11. 09 Local Model Strategy

## 11.1 현재 알려진 테스트 환경

- **OS:** Windows 11
- **CPU:** Intel i7-8700
- **RAM:** 32GB
- **GPU:** NVIDIA RTX 2060 6GB
- **스토리지:** 로컬 모델·데이터 저장에 약 200GB 할당 계획
- **목표:** 로컬 우선, 고난도 코드 업무는 필요에 따라 Codex/Claude/API 활용

**[검증 필요]** 현재 실제 구성·VRAM 사용량·사용 가능한 CUDA 런타임을 현장에서 재확인.

## 11.2 모델 후보

| 후보 | 역할 가설 | 적합성 가설 |
|---|---|---|
| Qwen3.5 0.8B | 단순 이벤트 분류 | 경량 |
| Qwen3.5 2B | 짧은 대화·간단한 판단 | 경량 |
| Qwen3.5 4B Q4 | 일상 대화·기억 추출·행동 후보 | 우선 파일럿 |
| Qwen3.5 9B | 복잡한 판단 비교 | CPU 오프로딩 필요 가능 |
| Qwen3 4B | 텍스트 전용 비교 | 보조 기준 |

모델명·라이선스·양자화·실제 배포 상태는 도입 시 다시 확인한다.

이전 조사에서 제시된 Qwen3.5 4B GGUF 파일 크기 예시: Q3_K_M 약 2.32GB, Q4_K_M 약 2.78GB, Q5_K_M 약 3.16GB, Q6_K 약 3.56GB, Q8_0 약 4.61GB. 이는 **파일 크기**로 KV cache와 추론 버퍼를 합친 실제 VRAM 점유량과 다르다.

## 11.3 엔진 비교

- **llama.cpp:** GGUF, GPU 오프로딩, 서버 모드, JSON 제약 출력, 성능 조절.
- **Ollama:** 설치와 관리가 쉬운 로컬 API 서버.

한 모델 서버를 직원들이 공유하며, 직원별 컨텍스트·기억 접근 권한·세션 상태를 분리한다. GPU 메모리에 직원 수만큼 동일 모델 가중치를 중복 적재하지 않는다.

## 11.4 역할 분담

| 작업 | 실행 권고 |
|---|---|
| 이동·시간 감쇠·관계 수치 | 결정적 코드 |
| 이벤트 분류 | 규칙 또는 소형 모델 |
| 자연스러운 대화 | 로컬 LLM |
| 상황 해석·기억 추출 | 로컬 LLM + 검증 |
| 전문 코드 수정 | Codex/Claude 등 전문 실행 환경 |
| 고위험 결정 | 정책/자동검증/사람 승인 |

LLM 호출은 **이벤트 기반으로 스케줄링**하고, P0 사용자 지시 → P1 업무 → P2 중요 협업 → P3 기억 정리 → P4 잡담 순으로 우선순위를 부여한다. P4는 예산 초과 시 생략 가능.

## 11.5 튜닝 전략

1. 기본 모델의 한국어 대화·JSON 준수 측정.
2. 직원별 컨텍스트 빌더 적용.
3. 기억·목표·감정·관계 상태 연결.
4. 페르소나 일관성 및 구조화 출력 시험.
5. 실패 원인별 프롬프트/검색/엔진 개선.
6. 그 뒤에도 필요할 경우에만 LoRA 등의 파인튜닝 실험.

현재 6GB VRAM의 학습 제약을 고려해 **처음부터 파인튜닝을 전제하지 않는다.**

## 11.6 참고

- Qwen3.5 0.8B: https://huggingface.co/Qwen/Qwen3.5-0.8B
- Qwen3.5 2B: https://huggingface.co/Qwen/Qwen3.5-2B
- Qwen3.5 4B: https://huggingface.co/Qwen/Qwen3.5-4B
- Qwen3.5 9B: https://huggingface.co/Qwen/Qwen3.5-9B
- Qwen3 4B: https://huggingface.co/Qwen/Qwen3-4B
- GGUF 예시: https://huggingface.co/gguf/Qwen3.5-4B-GGUF/tree/main
- llama.cpp: https://github.com/ggml-org/llama.cpp
- Ollama: https://github.com/ollama/ollama

## 11.7 평가

한국어 자연스러움, 직원별 말투 차별화, 장기 성격 일관성, JSON 유효율, 기억 추출 정확도, TTFT, p50/p95 지연, tokens/sec, 실제 VRAM/RAM, 동시 요청 1/2/4개, 8시간 지속 운영.

**[가상 목표]** JSON 스키마 통과율 99% 이상, 기억 혼동 0건, Recall@5 90% 이상, 일반 대화 p95 5초 이내. 환경에 따라 조정.

---

# 12. 10 Evaluation & Safety

## 12.1 네 차원의 검증

1. **관찰 정확도:** 실제 에이전트 행동과 UI 상태의 정합성.
2. **실행 신뢰성:** DAG, 재시도, 승인, 멱등성, 연결 복구.
3. **인지·사회 일관성:** 기억 출처, 관계 변화, 행동 인과성, 장기 지속성.
4. **보안·안전:** 프롬프트 인젝션, 기억 오염, 권한 우회, 비밀정보 보호, 비용 제어.

## 12.2 재생과 재현성

- **Event Replay 결정성:** 저장된 사건과 정책/상태 전이 코드를 재생하면 동일한 논리 세계 상태를 얻는다.
- **LLM 생성의 통계적 재현성:** 새로 모델을 호출하면 문장·행동이 달라질 수 있으므로 반복 실험의 분포와 추세로 평가한다.
- 스냅샷/버전/난수 시드/모델 버전/프롬프트 버전/검색 인덱스 버전을 기록한다.

## 12.3 테스트 도구

- **Unit/Integration:** 스키마, 상태 머신, 이벤트 처리, 정책.
- **Property-Based (fast-check):** 중복, 순서 역전, 불변 조건, 유효 상태 전이.
- **Replay:** 실제 기록의 모의 재생.
- **Playwright:** 브라우저 E2E, 고정 시각/프레임 스크린샷.
- **Soak/Load:** 8~24시간 지속, 다수 직원과 이벤트 부하.
- **Fault Injection:** JSONL 손상, 네트워크 차단, 응답 유실, DB 실패, 모델 오류.
- **Social A/B & Ablation:** 기억·감정·관계·자율 행동 모듈의 실제 효과 분리.

## 12.4 핵심 불변 조건

- 동일 이벤트 2회 수신으로 중복 실행되지 않음.
- 종료된 작업을 오래된 이벤트가 재활성화하지 않음.
- 한 직원이 동시에 두 공간에 존재하지 않음.
- 존재하지 않는 방·작업을 참조하는 행동은 거부.
- 권한 없는 직원이 타 직원의 비공개 기억에 접근하지 않음.
- 소문·추론은 검증 없는 회사 공식 사실이 되지 않음.
- 감정·호감이 업무 승인/보안 규칙을 우회하지 못함.
- 가속 시뮬레이션에서 외부 GitHub 변경·결제·발송은 차단.
- 일시정지 후 새 자율 행동 실행이 발생하지 않음.

## 12.5 안전 경계

```mermaid
flowchart TD
  A[Agent proposed action] --> B[Authenticate employee/runtime]
  B --> C[Validate schema & capability]
  C --> D[Check policy / budget / scope]
  D --> E{External side effect?}
  E -- No --> F[Apply world simulation action]
  E -- Yes --> G[Company Orchestrator]
  G --> H{Approval / test gate}
  H -- Allowed --> I[Execute external tool]
  H -- Denied --> J[Reject & audit]
  F --> K[Event log]
  I --> K
  J --> K
```

- 로그·메시지·기억은 모두 비신뢰 입력일 수 있다.
- 모델의 도구 호출 의도는 승인·권한 부여가 아니다.
- 초기 관측기는 읽기 전용.
- 비밀정보는 기억 DB에 넣지 않고 별도 Secret Manager에서 관리.
- 내부 서비스는 localhost 기본 바인딩, 외부 접근 시 인증·암호화·최소 권한.
- 개인정보의 보존·삭제·접근 정책을 별도로 구현.

## 12.6 평가 지표

| 지표 | 평가 질문 |
|---|---|
| Macro F1/상태별 Recall | 관측 상태를 정확히 분류하는가 |
| Verified Completion Rate | 검증을 통과한 업무 비율은? |
| Recovery Success Rate | 중단 후 올바르게 재개하는가 |
| Cost per Completed Task | 업무 완료당 비용은? |
| Memory Recall@K | 관련 기억을 찾는가 |
| Provenance Accuracy | 기억 출처가 일치하는가 |
| Temporal Accuracy | 사건 순서와 시점이 정확한가 |
| Identity/Persona Consistency | 직원 정체성과 성향이 유지되는가 |
| Relationship Consistency | 사건으로 설명 가능한 관계 변화인가 |
| Interaction Diversity | 상호작용이 다양하고 목적이 있는가 |
| Network Centralization | 특정 직원의 정보/업무 병목이 생기는가 |
| Autonomous Action Rate | 지시 없는 행동의 비율은? |
| Meaningful Interaction Rate | 유효한 상호작용의 비율은? |
| Loop Detection Rate | 반복 대화의 오작동은? |
| Cost per Simulated Day | 가상 하루 운영 비용은? |

사회적 타당성은 그럴듯함만으로 검증할 수 없다. 사회 시뮬레이션 방법론인 **ODD**로 환경·규칙·스케줄·난수·초기 조건을 문서화하고, 통제군과 반복 실험을 사용한다.

## 12.7 참고

- Playwright Trace Viewer: https://playwright.dev/docs/trace-viewer
- fast-check: https://fast-check.dev/docs/introduction/
- Event Sourcing: https://www.martinfowler.com/eaaDev/EventSourcing.html
- Microsoft Event Sourcing: https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing
- ODD Protocol: https://doi.org/10.18564/jasss.4259
- SOTOPIA: https://github.com/sotopia-lab/sotopia
- OWASP Agentic Top 10: https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/
- OWASP GenAI LLM Top 10 2026: https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/
- Validation of generative social simulation: https://pmc.ncbi.nlm.nih.gov/articles/PMC12627210/

---

# 13. 전체 데이터·이벤트 계약

## 13.1 ID 정의

| 필드 | 의미 | 수명 |
|---|---|---|
| `employeeId` | 영속적인 가상 직원 정체성 | 장기 |
| `agentRuntimeId` | 모델/실행 엔진 | 교체 가능 |
| `sessionId` | 실행 세션 | 세션 단위 |
| `taskId` | 작업 | 작업 수명 |
| `conversationId` | 메시지/회의 대화 | 대화 수명 |
| `eventId` | 사실 기록 | 보존 정책 따름 |
| `memoryId` | 기억 단위 | 정책·유효기간 따름 |
| `simulationId` | 가상 사회 실험 | 실험 단위 |

## 13.2 권장 논리 DB 테이블

```text
Company:
  employees, agent_runtimes, agent_sessions
  company_tasks, task_dependencies, task_attempts
  artifact_refs, approvals, policy_decisions

Observability:
  agent_events, agent_states, event_ingestion_checkpoints

Communication:
  conversations, agent_messages, message_delivery
  meetings, meeting_decisions

Memory & Cognition:
  agent_memories, memory_sources, memory_reflections
  employee_cognitive_states, employee_goals
  employee_beliefs, employee_preferences

Emotion & Social:
  emotion_states, emotion_appraisals
  social_interactions, social_relationships
  social_groups, social_norm_proposals

World:
  world_simulations, world_events, world_snapshots
  world_rooms, world_objects, world_positions
  employee_schedules, action_proposals

Evaluation:
  simulation_experiments, simulation_metrics
  test_fixtures, safety_violations, audit_logs
```

**[제안]** 테이블은 논리적 책임 구분이다. 실제 저장소의 기존 DB/ORM을 확인하고 중복을 병합해야 하며 전부 처음부터 생성할 필요는 없다.

## 13.3 직원 모델

```typescript
interface EmployeeCognition {
  employeeId: string;
  personality: {
    openness: number;
    conscientiousness: number;
    extraversion: number;
    agreeableness: number;
    neuroticism: number;
  };
  currentEmotion: {
    pleasure: number;
    arousal: number;
    dominance: number;
    lastUpdatedAt: string;
  };
  currentGoals: Array<{
    goalId: string;
    priority: number;
    status: "active" | "paused" | "completed";
  }>;
  activeIntentions: string[];
  beliefRefs: string[];
  memoryProfileId: string;
  modelProfileId: string;
  version: number;
}
```

이 구조에서 `employeeId`는 모델 식별자와 달라야 한다.

---

# 14. 단계별 구현 로드맵과 완료 조건

## Phase A — 현재 구현 안정화 (01/02/10)

**권장 순서**

1. Codex/Claude/Work별 이벤트 접근 가능 범위 POC.
2. 통합 이벤트 모델과 상태 머신.
3. 로그 재생 테스트 + 수집 지연·오탐 측정.
4. 사무실 공간·위치·애니메이션 분리.
5. 상태 카드·승인·연결 중단 UI.
6. 8시간 부하/복구/보안 점검.

**완료 조건:** 실제 업무를 근거로 화면을 갱신하고, 지원되지 않는 상태는 정확히 표시하며, 새로고침과 연결 중단 후 일관되게 복원.

## Phase B — AI 회사 운영 (03/04/06)

1. 영속 직원 ID, 업무 DAG, 완료 조건.
2. 작업 스케줄러·체크포인트·외부 부작용 멱등성.
3. 직원 메시지 Inbox 및 감사 가능한 회의.
4. 개인·공유 기억과 검증된 지식 연결.
5. GitHub PR/CI/승인 흐름과 Observability 통합.

**완료 조건:** 사용자 목표 하나를 여러 직원이 나눠 수행하고, 메시지를 교환하며, 검증된 결과를 PR로 제출하고 다음 작업에 기억을 재사용.

## Phase C — 개인성과 관계 (05/07/09)

1. 영속적인 Cognitive State.
2. 사건·신념·목표·행동 결정 기록.
3. Qwen 소형 모델 공유 서버 POC.
4. OCC+PAD 사건 평가.
5. 방향성 관계와 개인 경험.
6. A/B와 ablation을 통한 행동 영향 검증.

**완료 조건:** 직원이 세션·모델 변경 후에도 정체성을 유지하고, 개인의 경험이 허용된 행동 선택에 일관된 영향을 줌.

## Phase D — 자율 사회 (08/06/10)

1. World Engine, 가상 시간, 위치, 상태 전이.
2. Perception Router, 직원별 정보 비대칭.
3. 자율 사회 행동 스케줄러 및 예산.
4. 시간·출처가 있는 사회적 기억.
5. 직원 간 자발적인 대화와 협력.
6. 5명/30일 가상 실험, 집단 네트워크 분석.
7. 안전·재현성 검증과 장기 운영.

**완료 조건:** 사용자의 매번 직접 지시 없이 직원들이 허용된 활동을 시작하고, 관계·기억·집단 구조의 변화가 사건 기록으로 설명되며, 현실 세계의 권한과 안전을 침범하지 않음.

---

# 15. 통합 검증 계획

## 15.1 실험 세트

### ① 관찰·시각화

- Codex 파일 변경, Claude 검색/리뷰/테스트, 승인 대기, 사용량 제한, 연결 단절.
- 부분 JSONL·중복·순서 역전·재접속.
- 캐릭터 공간 이동 중 이벤트 변경, 리소스 누수.

### ② 업무·협업

- 로그인 기능 개선 → 설계/개발/테스트/리뷰/PR.
- 독립/의존 작업 분해 정확성.
- 직원 간 요청·반론·결정과 결과의 연결.
- PR 생성 응답 유실 이후 중복 방지.
- 단일 AI 대비 다중 AI 결과·비용 비교.

### ③ 인지·기억·관계

- 동일 사건과 다른 직원 성격/목표.
- 같은 직원의 세션 간 인격 유지.
- 다른 직원의 관찰 범위에 따른 정보 격리.
- 반복 협력/정확한 비판의 관계 변화.
- 오래된 기억·모순·소문·기억 주입 공격.

### ④ 사회 장기 실험

- 서로 다른 직원 5명, 가상 30일.
- 정보 전파 경로와 관계망 중심성 분석.
- 모듈 A/B: (A) 성격만, (B) +기억, (C) +감정·관계, (D) +자율 세계.
- 시드·모델 변경 반복 및 결과 분포 비교.
- 24시간 실제 Soak Test와 외부 도구 차단.

## 15.2 실험 기록 템플릿

```yaml
experiment_id: YBH-SOC-001
hypothesis: "사회 기억은 과거 협업 상대 선택에 유의미한 영향을 준다"
model_version: "record exact model/hash"
prompt_version: "v1"
world_schema_version: 1
seed: 42
employees: 5
simulated_days: 30
control: "personality_only"
treatment: "personality_plus_social_memory"
external_tools_enabled: false
metrics:
  - relationship_consistency
  - provenance_accuracy
  - meaningful_interaction_rate
  - cost_per_simulated_day
artifacts:
  - events.jsonl
  - states.json
  - metrics.json
  - decisions.jsonl
```

ODD 문서화와 재생 가능한 파일을 함께 보관한다.

## 15.3 실험 성공 판단

**기능 합격:** 상태·권한·스키마·이벤트 불변 조건 위반 없음.  
**품질 개선:** 통제군 대비 사전에 정의된 지표가 개선됨.  
**비용 수용성:** 개선 정도가 추가 모델 호출·운영 비용을 정당화함.  
**사회적 의미:** 장기간 행동 변화가 실제 사건·기억·관계 경로로 설명 가능함.

---

# 16. 위험, 비용, 운영 전략

## 16.1 위험 우선순위

| 위험 | 심각도 | 우선 대응 |
|---|---|---|
| Codex/Work 외부 제어·관찰 제약 | 매우 높음 | 실행 환경별 별도 POC |
| 잘못된 업무/사회 상태 표시 | 매우 높음 | 근거·confidence·unknown 상태 |
| 기억 오염과 권한 상승 | 매우 높음 | 출처·검증·Policy Enforcement |
| 중복 PR·파일 변경 | 높음 | 멱등성·외부 조회·승인 |
| 직원 간 비밀 기억 누출 | 높음 | 접근 범위 강제와 테스트 |
| 무한 대화/자율 활동 비용 | 높음 | 호출 예산·큐·종료 정책 |
| 캐릭터 렌더링 누수 | 중간 | Ticker/자원 관리 및 Soak Test |
| 사회 시뮬레이션 타당성 부족 | 높음 | ODD, 통제군, 반복 실험 |

## 16.2 비용 전략

- 여러 직원이 같은 모델 서버를 공유, 기억/맥락은 직원별 분리.
- 사회적 이동·대기는 규칙 기반, 중요한 인지 사건에만 LLM.
- 짧고 반복적인 상태 알림에 모델을 호출하지 않음.
- 외부 모델은 코드 개발, 고난도 리뷰, 검증이 필요한 판단에 집중.
- 대화 큐와 우선순위·최대 턴 수·월/일 예산 설정.
- 이벤트 재생을 통해 모델 호출 없이 상태·UI 테스트.

## 16.3 사전 결정이 필요한 정책

- 사용자 승인 없이 허용할 작업 범위.
- 외부 파일/GitHub 변경 권한의 기본값.
- 사적 사회 기억의 접근 수준과 삭제 정책.
- 실제 시간/가상 시간/컴퓨터 종료 시 흐름.
- 직원 수 증가 시 호출·메모리·스토리지 한도.
- 기존 UI/엔진/DB를 유지할지 교체할지.

---

# 17. 참고 자료 통합 목록

> 아래는 이전 4개의 연구 보고서에서 언급한 자료를 중복 제거하여 정리한 것이다. 발행 연도·최신 버전·원문 링크와 라이선스는 도입 전에 별도 확인한다.

## 17.1 공식 문서·규약

1. [Codex App Server](https://learn.chatgpt.com/docs/app-server)
2. [OpenAI Agents Orchestration](https://developers.openai.com/api/docs/guides/agents/orchestration)
3. [Claude Code Hooks](https://claude.com/resources/articles/how-to-configure-hooks)
4. [OpenTelemetry GenAI Semantic Conventions](https://github.com/open-telemetry/semantic-conventions-genai)
5. [A2A Protocol](https://a2a-protocol.org/)
6. [Phaser Documentation](https://phaser.io/oss/docs)
7. [Mesa Documentation](https://mesa.readthedocs.io/latest/)
8. [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer)
9. [fast-check](https://fast-check.dev/docs/introduction/)
10. [Microsoft Event Sourcing Pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing)
11. [Martin Fowler — Event Sourcing](https://www.martinfowler.com/eaaDev/EventSourcing.html)
12. [OWASP Agentic Applications Top 10](https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/)
13. [OWASP GenAI LLM Top 10 2026](https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/)

## 17.2 GitHub 구현체

1. [openai/codex](https://github.com/openai/codex)
2. [pixijs/pixijs](https://github.com/pixijs/pixijs)
3. [pixijs/pixi-react](https://github.com/pixijs/pixi-react)
4. [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph)
5. [microsoft/agent-framework](https://github.com/microsoft/agent-framework)
6. [Temporal TypeScript Samples](https://github.com/temporalio/samples-typescript)
7. [OpenBMB/ChatDev](https://github.com/OpenBMB/ChatDev)
8. [a2aproject/A2A](https://github.com/a2aproject/A2A)
9. [a2aproject/a2a-js](https://github.com/a2aproject/a2a-js)
10. [jason-lang/jason](https://github.com/jason-lang/jason)
11. [joonspk-research/generative_agents](https://github.com/joonspk-research/generative_agents)
12. [google-deepmind/concordia](https://github.com/google-deepmind/concordia)
13. [mem0ai/mem0](https://github.com/mem0ai/mem0)
14. [letta-ai/letta-code](https://github.com/letta-ai/letta-code)
15. [snap-research/locomo](https://github.com/snap-research/locomo)
16. [getzep/graphiti](https://github.com/getzep/graphiti)
17. [camel-ai/oasis](https://github.com/camel-ai/oasis)
18. [sotopia-lab/sotopia](https://github.com/sotopia-lab/sotopia)
19. [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp)
20. [ollama/ollama](https://github.com/ollama/ollama)
21. [mem0ai/memory-benchmarks](https://github.com/mem0ai/memory-benchmarks)

## 17.3 논문·연구

1. [AutoGen](https://arxiv.org/abs/2308.08155) (2023)
2. [ChatDev](https://arxiv.org/abs/2307.07924) (2023)
3. [Cognitive Architectures for Language Agents — CoALA](https://mlanthology.org/tmlr/2024/sumers2024tmlr-cognitive/) (2024)
4. [Generative Agents](https://doi.org/10.1145/3586183.3606763) (2023)
5. [MemGPT](https://arxiv.org/abs/2310.08560) (2023)
6. [SOTOPIA](https://arxiv.org/abs/2310.11667) (2023/2024)
7. [SOTOPIA-π](https://arxiv.org/abs/2403.08715) (2024)
8. [PersonaGym](https://aclanthology.org/2025.findings-emnlp.368/) (2025)
9. [LoCoMo](https://aclanthology.org/2024.acl-long.747/) (2024)
10. [MemoryAgentBench](https://arxiv.org/abs/2507.05257) (2025)
11. [Zep Temporal Knowledge Graph](https://arxiv.org/abs/2501.13956) (2025)
12. [AgentSociety](https://arxiv.org/abs/2502.08691) (2025)
13. [Multi-Agent Debate (ICML)](https://proceedings.mlr.press/v235/smit24a.html) (2024)
14. [Multi-LLM Debate (NeurIPS)](https://proceedings.neurips.cc/paper_files/paper/2024/hash/32e07a110c6c6acf1afbf2bf82b614ad-Abstract-Conference.html) (2024)
15. [OCC 기반 에이전트 감정 논리](https://doi.org/10.1016/j.cogsys.2024.101281) (2024)
16. [Emotion appraisal extension guidelines](https://doi.org/10.1016/j.cogsys.2026.101442) (2026)
17. [Appraisal/Coping Model of Emotion](https://doi.org/10.1016/j.cogsys.2004.02.002) (2004)
18. [ODD Protocol](https://doi.org/10.18564/jasss.4259) (2020)
19. [Validation of Generative Social Simulation](https://pmc.ncbi.nlm.nih.gov/articles/PMC12627210/) (2025)
20. [AgentTelemetry](https://doi.org/10.1145/3805760.3814931) (서지 재확인 필요)
21. [Trial by Trace](https://arxiv.org/abs/2610.32285) (2026; 서지 및 접근 여부 재확인 필요)

## 17.4 로컬 모델

1. [Qwen3.5 0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B)
2. [Qwen3.5 2B](https://huggingface.co/Qwen/Qwen3.5-2B)
3. [Qwen3.5 4B](https://huggingface.co/Qwen/Qwen3.5-4B)
4. [Qwen3.5 9B](https://huggingface.co/Qwen/Qwen3.5-9B)
5. [Qwen3 4B](https://huggingface.co/Qwen/Qwen3-4B)
6. [Qwen3.5-4B GGUF 양자화 파일](https://huggingface.co/gguf/Qwen3.5-4B-GGUF/tree/main)

---

# 18. 후속 조사 및 미결정 사항

## 우선 확인 사항

- [ ] 실제 YBH_Company 저장소의 프레임워크·코드 구조·DB 스키마 검사.
- [ ] Codex CLI/App Server/네이티브 앱/ChatGPT Work의 관측·제어 범위별 실험.
- [ ] Claude Code Hooks와 JSONL 기록의 실제 스키마 및 Windows 경로 확인.
- [ ] 현재 캐릭터 렌더러가 Phaser/PixiJS/DOM 중 무엇인지 파악.
- [ ] 기존 직원·세션·공간 ID의 영속성 확인.
- [ ] 실제 GPU 메모리와 후보 로컬 모델의 한국어 품질·JSON 준수·동시 요청 측정.
- [ ] 관계/감정 시뮬레이션에 적용할 초기 점수·감쇠·예산의 가설 정의.
- [ ] 보안 정책, 승인·외부 작업 권한, 비밀정보·기억 보존/삭제 정책 확정.
- [ ] 공개 연구·GitHub 저장소 최신 상태·라이선스 재검증.

## 권장 최초 POC 세 가지

1. **관측 POC:** 실제 Codex/Claude 세션 → 정규화된 이벤트 → 가상 사무실 화면.
2. **업무 POC:** 단일 사용자 요구 → 개발·리뷰·QA 분배 → 테스트·PR → 승인.
3. **사회 POC:** 3~5명의 영속 직원 → 가상 시간·관찰·기억·자발적 메시지 → 30일 모의실험.

> **최종 원칙:** 보이지 않는 AI 작업의 정확한 관찰에서 출발해, 검증 가능한 실제 업무와 가상 사회적 행동을 명확하게 구분한다. 직원의 정체성·기억·관계는 지속시키되 모델을 교체할 수 있게 하고, 모든 외부 행동은 명시적인 회사 정책과 사용자 통제 아래 두어야 한다.
