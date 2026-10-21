# Codex Office 구현 명세서

> 현재 구현 기준(사용자 확정): [DevSpace 관제 계획](DEVSPACE_OFFICE_PLAN.md). DevSpace 최상위 → Nest 먼저 → Loop 연결 순서이며, 제품 범위가 충돌하면 관제 계획을 우선합니다. 실제 구현·검증은 [구현 현황](IMPLEMENTATION_STATUS.md), 문서별 역할은 [읽기 순서](README.md)를 참조하세요.


**작성 기준일: 2026-10-20**  
**문서 성격: 공개 자료를 확인한 뒤 제안한 구현 설계. 실행하거나 테스트한 완성 제품의 명세가 아니다.**

## 1. 목표와 제품 범위

사용자가 평소 사용하던 Codex 작업을 가상 사무실에서 관찰하고, 이후에는 사무실 화면에서 작업을 배정·검토·중단할 수 있도록 한다. 캐릭터와 공간은 실제 작업의 상태를 표현한다. 애니메이션 자체가 작업 실행이나 협업을 발생시키지는 않는다.

첫 버전은 개인 PC에서 사용하는 로컬 도구로 만든다. 에이전트 1~4명, 프로젝트 1개, 작업 상세 패널, 실제 이벤트 타임라인, 상태 복구가 목표다. 조직 관리, 멀티테넌트, 원격 공개 서비스, 대규모 에이전트 실행은 후속 범위다.

### 1.1 두 가지 모드를 구분한다

| 모드 | 사용자가 일을 시키는 곳 | 사무실의 역할 | 초기 우선순위 |
|---|---|---|---|
| 관찰 모드 | 기존 로컬 Codex 앱·CLI·IDE | 수신한 이벤트를 보여주고 해당 세션으로 안내 | 1순위 |
| 실행 관리 모드 | 사무실의 작업 입력창 | 실행을 생성하고 작업 배정·승인·중단·결과 검토를 관리 | 2순위 |

관찰 모드에 실행 관리 버튼을 장식처럼 붙이지 않는다. 연결된 어댑터가 실제로 수행할 수 있는 기능만 활성화한다. 관찰 모드에서 승인 필요 신호를 받았다면, 초기에는 원래 Codex 화면에서 처리하도록 안내한다.

### 1.2 성공의 정의

다음 질문에 화면만으로 답할 수 있어야 한다.

1. 지금 어떤 에이전트가 어떤 작업을 수행하는가?
2. 무엇을 기다리며, 내가 결정할 사항이 있는가?
3. 실제로 바뀐 파일과 검증 결과는 무엇인가?
4. 에이전트 간에 어떤 결과가 전달되었는가?
5. 연결이 끊겼거나 작업이 실패했다면 어디서 이어갈 수 있는가?

화려한 캐릭터 수, 이동 거리, 임의의 진행률은 성공 지표로 사용하지 않는다.

## 2. 현재 Codex 연동 사실과 버전 조건

### 2.1 공식 연동 경로

- `codex exec --json`은 비대화형 실행의 JSONL 이벤트를 제공한다. 일반 출력을 문자열로 추측하는 방식보다 적합하다. 현재 공식 문서는 예전 `--full-auto` 대신 명시적인 샌드박스 옵션을 안내한다.[1]
- TypeScript의 `@openai/codex-sdk`는 CLI 실행을 감싸며, `runStreamed()`와 스레드 재개 기능을 제공한다. 브라우저가 아닌 서버 측에서 사용한다.[2][3]
- App Server는 인증·기록·승인·스트리밍을 포함한 사용자 정의 클라이언트용 인터페이스다. 현재 공식 문서는 **app-server 명령과 WebSocket 전송을 실험적이며 프로덕션 워크로드에 지원되지 않는다고 명시**한다.[4]
- `codex mcp-server`와 독립 실행 바이너리는 제거되었다. 외부 MCP 서버를 Codex에 연결하는 기능은 계속 지원된다.[5]
- 공식 Hooks로 로컬 실행의 생명주기와 도구 호출을 관찰할 수 있다.[6]

### 2.2 로컬과 클라우드의 구분

판단 기준은 창이 브라우저인지 데스크톱인지가 아니라 **오케스트레이션과 실행이 어디서 이루어지는지**다. 로컬에서 둘 다 수행하는 Codex 흐름은 지원되는 로컬 Hooks를 사용할 수 있다. Work Cloud나 dots의 클라우드 오케스트레이션은 로컬에서 도구가 실행되어도 개인의 로컬 command/plugin Hooks를 그대로 실행하지 않는다. 기업의 관리형 MCP Hooks는 별도 기능이다.[7]

따라서 초기 연결 화면에서 다음 값을 확인한다.

- 실행 환경: Windows native / WSL2 / macOS / Linux / 원격 호스트.
- 실행 방식: 기존 로컬 세션 관찰 / SDK로 새 실행 / App Server 클라이언트.
- 실제 Codex 실행 파일 버전.
- 사용할 설정 디렉터리와 프로젝트 경로.
- 감지한 기능과 지원하지 않는 기능.

Windows 앱과 WSL CLI는 기본 홈 디렉터리가 달라 설정·인증·세션을 자동 공유하지 않는다.[8] 사무실은 두 환경을 같은 컴퓨터라는 이유로 하나의 런타임으로 합치지 않는다.

### 2.3 기존 세션 연결에 대한 정확한 설명

공식 CLI에는 공유 서버의 채팅을 다루는 `codex agents`와 원격 접속 옵션이 있다.[9] 따라서 기존 세션에 다른 클라이언트가 연결하는 것이 원천적으로 불가능하다고 설명하지 않는다.

다만 새 App Server 프로세스를 실행했다고 임의의 데스크톱 내부 세션을 자동으로 제어할 수 있다고 가정하지도 않는다. 동일한 서버의 연결 가능한 listener, 권한, 스레드 식별자, 런타임 공유 여부를 실제 설치 버전에서 확인한다. 관찰 모드는 이 조건을 충족하지 않아도 Hooks 수집만으로 시작할 수 있다.

### 2.4 버전 고정 원칙

- 개발 시 Codex와 SDK 버전을 함께 기록하고 잠근다.
- App Server를 사용한다면 설치 버전으로 생성한 스키마를 기준으로 어댑터를 작성한다.
- `main` 브랜치의 소스가 배포 버전과 동일하다고 가정하지 않는다.
- 알 수 없는 이벤트는 원문을 무조건 UI로 노출하지 않고, 최소 메타데이터와 진단 사유를 저장한다.
- 업그레이드는 대표 이벤트 fixture 재생과 한 차례의 실제 소규모 연결 검증 후 적용한다.

아래 명령은 구현 시 사용할 수 있는 참고 명령이며, 이 문서 작성 과정에서 실행하지 않았다.

```bash
codex --version
codex app-server generate-ts --out ./generated/codex
codex app-server generate-json-schema --out ./generated/codex-json-schema
```

## 3. 권장 기술 구성 — 이 문서의 설계 제안

| 영역 | 초기 선택 | 선택 이유 |
|---|---|---|
| 사용자 화면 | React + TypeScript + Vite | 사용자의 기존 프론트엔드 경험을 활용 |
| 업무 패널 | MUI | 표·탭·다이얼로그·접근성 구현에 집중 |
| 사무실 | Canvas 2D 또는 PixiJS | 2D 공간과 캐릭터 표현을 UI DOM과 분리 |
| 로컬 서버 | Node.js + TypeScript | Codex CLI 프로세스와 스트림을 한 언어로 관리 |
| 저장 | SQLite | 개인 PC의 단일 서버에 적합한 시작점 |
| 화면 전송 | SSE + HTTP 명령 | 관찰 스트림과 사용자 명령을 단순하게 분리 |
| 대화형 확장 | WebSocket | 양방향 흐름이 실제로 필요해질 때 도입 |
| 상태 저장 | React 외부 store | 렌더 프레임과 업무 이벤트 업데이트를 분리 |
| 패키지 관리 | yarn | 사용자 선호 반영 |

처음부터 Spring Boot, Redis, 메시지 브로커, 컨테이너 오케스트레이터를 모두 넣지 않는다. 이미 운영 중인 백엔드에 통합할 명확한 이유가 생기면 교체할 수 있도록 경계만 유지한다.

프로세스 제어와 파일 접근은 브라우저 코드에서 수행하지 않는다. 프론트엔드는 로컬 서버가 검증한 API만 호출한다. 사무실을 데스크톱 패키지로 감싸더라도 renderer에 범용 shell 실행 기능을 노출하지 않는다.

## 4. 논리 구조

핵심 흐름은 다음과 같다.

1. **Runtime Adapter**: Hooks, SDK, App Server의 서로 다른 이벤트를 수집한다.
2. **Normalizer**: 공통 의미와 식별자로 변환하고 민감한 값을 제거한다.
3. **Event Store**: 수신 순서와 중복 처리를 포함하여 이벤트를 기록한다.
4. **Projector**: 기록된 이벤트에서 작업·실행·에이전트의 현재 상태를 만든다.
5. **UI API**: 스냅샷과 이후 이벤트를 전달한다.
6. **Office Renderer**: 업무 상태를 자리·표정·동작·배지로 표현한다.

실행 관리 모드에서는 별도의 **Scheduler**가 작업 의존성·동시 실행 제한·lease를 처리한다. **Approval Service**는 승인 요청과 사용자의 결정을 연결한다. 이 둘은 렌더러와 무관하게 작동해야 한다.

## 5. 도메인 모델

### 5.1 혼동하면 안 되는 개념

| 개념 | 의미 | 식별자 예시 |
|---|---|---|
| AgentDefinition | 이름·역할·표시 색·기본 지침 | `agent_frontend` |
| Task | 끝내야 하는 업무와 완료 조건 | `task_174` |
| Run | 한 번의 실제 실행 시도 | `run_174_2` |
| RuntimeInstance | 특정 호스트의 실행 프로세스/연결 | `runtime_win_01` |
| RuntimeSession | 런타임이 제공하는 세션 트리 | 원본 값을 보존 |
| Thread | 런타임 대화 식별자 | 원본 `threadId` |
| Turn | 한 번의 요청과 작업 흐름 | 원본 `turnId` |
| Item | 도구·메시지 등 작업 단위 | 원본 `itemId` |
| Workspace | 에이전트가 작업할 코드가 있는 checkout/worktree | `workspace_174` |
| Avatar | AgentDefinition 또는 실행을 화면에 표현하는 캐릭터 | `avatar_frontend` |

AgentDefinition 하나가 여러 Run을 가질 수 있다. Task 하나가 재시도로 여러 Run을 가질 수 있다. 같은 이름의 캐릭터라고 스레드 기록을 합치지 않는다. 사용자가 작업을 재배정해도 과거 실행 소유자는 보존한다.

### 5.2 작업과 실행 상태

작업 상태 예시:

```ts
type TaskStatus =
  | "backlog" | "ready" | "running" | "blocked"
  | "review" | "done" | "cancelled";

type RunStatus =
  | "created" | "queued" | "starting" | "running"
  | "waiting_approval" | "waiting_input"
  | "cancelling" | "succeeded" | "failed"
  | "interrupted" | "unknown";
```

Run이 성공했다고 Task를 바로 완료하지 않는다. Task의 완료 조건이 테스트 결과, 산출물 존재, 리뷰 등의 검증을 요구하면 그 결과를 확인하고 `review` 또는 `done`으로 이동한다.

### 5.3 시각 상태

```ts
type AvatarMotion = "idle" | "walk" | "type" | "read" | "wait" | "celebrate";

type AvatarView = {
  avatarId: string;
  agentId: string;
  worldX: number;
  worldY: number;
  targetSeatId?: string;
  motion: AvatarMotion;
  facing: "north" | "east" | "south" | "west";
  badge?: "approval" | "input" | "error" | "offline";
};
```

`walk`는 업무 상태가 아니다. 에이전트는 작업 중인 채로 회의 공간에 이동할 수 있고, 네트워크 재연결 중에도 자리에 남아 있을 수 있다. 업무 상태를 보존하면서 위치와 애니메이션만 바꾼다.

## 6. 공통 이벤트 계약

다음은 **사무실 내부에서 정의하는 스키마**이며 Codex 원본 이벤트 형식이 아니다.

```ts
type OfficeEvent = {
  schemaVersion: 1;
  eventId: string;
  seq: number;                 // collector가 DB commit 시 부여
  capturedAt: string;          // collector 수신 시각
  occurredAt?: string;         // 원본 시각이 제공된 경우만
  source: "codex_hook" | "codex_exec" | "codex_app_server" | "office" | "demo";
  evidence: "observed" | "derived" | "simulated";
  derivationRule?: string;     // derived이면 판단 규칙의 버전
  runtimeInstanceId: string;
  runtimeSessionId?: string;
  projectId: string;
  agentId?: string;
  parentAgentId?: string;
  taskId?: string;
  runId?: string;
  threadId?: string;
  parentThreadId?: string;
  turnId?: string;
  itemId?: string;
  toolCallId?: string;
  kind: string;                // 예: tool.started, run.completed
  summary: string;             // 화면용 짧은 설명, 민감값 제거
  payload: Record<string, unknown>;
  dedupKey: string;
};
```

원본에 없는 ID를 사실처럼 채우지 않는다. collector가 만든 ID와 런타임의 ID는 필드로 구분한다. Hooks의 `session_id`와 App Server의 `threadId`가 항상 같은 의미라고 가정하지 않는다.

### 6.1 증거 수준

- `observed`: 파일 변경, 승인 요청, 명령 종료처럼 실제 수신 이벤트로 확인한 사실.
- `derived`: 예를 들어 실행 명령이 `yarn test`라는 사실을 근거로 “테스트 중”이라고 분류한 상태.
- `simulated`: 디자인 시연용 데이터. 실제 연결 표시와 함께 사용하지 않는다.

정보 패널에 `실제 이벤트`, `이벤트에서 추정`, `시연 데이터`를 구분해서 표시한다. 캐릭터가 물을 마시거나 걷는 장면은 시각 연출이며 로그에 실제 행동으로 남기지 않는다.

### 6.2 상태 우선순위

동시에 여러 이벤트가 존재할 수 있으므로 단순히 마지막 이벤트 이름 하나를 상태로 쓰지 않는다. 예를 들어 자식 도구 하나가 끝나도 다른 도구가 실행 중일 수 있다.

권장 계산 순서는 다음과 같다.

1. 실행 종료 영수증이 있으면 종료 상태를 사용한다.
2. 유효한 승인 요청이 있으면 `waiting_approval`을 표시한다.
3. 유효한 사용자 입력 요청이 있으면 `waiting_input`을 표시한다.
4. 취소 명령을 보냈으나 종료를 확인하지 못했으면 `cancelling`이다.
5. 진행 중인 도구 집합이 비어 있지 않으면 도구 실행 상태를 표시한다.
6. 활성 turn은 있으나 도구가 없으면 “응답 준비 중”처럼 관측 가능한 수준으로 표시한다.
7. 연결 정보가 오래되면 마지막 상태와 별도로 `연결 확인 중`을 겹쳐 표시한다.

추론 내부 내용을 읽은 것처럼 “설계 방향을 깊이 고민 중” 등의 구체적 문구를 임의로 생성하지 않는다.

## 7. Hooks 기반 관찰 모드

### 7.1 설치 흐름

설치 도우미는 추가할 Hooks의 정확한 내용, 저장 위치, collector 주소와 수집 필드를 먼저 보여준다. 기존 hooks.json을 덮어쓰지 않고 병합 후보를 만든다. 공식 문서상 비관리 Hooks는 정의에 대한 검토·신뢰가 필요하므로 사용자 승인 절차를 조용히 우회하지 않는다.[6]

관찰 Hooks는 작업을 차단하거나 승인하지 않는다. 출력으로 추가 지침을 삽입하지 않는다. collector 장애가 기존 Codex 작업을 멈추지 않도록 실패 처리를 설계한다.

### 7.2 수집 필드

공식 Hooks는 stdin JSON으로 세션·작업 디렉터리·이벤트명 등을 제공한다. subagent 이벤트는 부모 세션 식별자와 별도 agent 식별자를 함께 사용한다. 도구 시작과 완료는 tool-use 식별자로 연결한다. 비동기 Hooks는 순서가 바뀔 수 있고, SessionEnd는 항상 동기로 실행된다. transcript 경로가 제공되어도 파일 포맷은 안정된 인터페이스가 아니다.[6]

따라서 어댑터는 최소한 다음 상관관계를 보관한다.

| 입력 | 내부 처리 |
|---|---|
| `session_id` | 원본 세션 값 보존 |
| `agent_id` | 존재할 때 자식 에이전트 매핑 |
| `turn_id` | 해당 turn의 활동 집합 |
| `tool_use_id` | 도구 lifecycle 시작·완료 연결 |
| `cwd` | 승인된 프로젝트/workspace로 매핑 |
| `hook_event_name` | adapter 버전별 이벤트 변환 |
| `model` | 표시용 실행 메타데이터 |

### 7.3 짧은 spool 방식

설계 제안은 **Hook → 로컬 spool → collector → SQLite → SSE**다.

Hook 프로세스는 stdin을 제한된 크기까지 읽고, 허용 필드만 남긴 JSON을 로컬 spool에 기록한 다음 즉시 종료한다. 네트워크 전송, LLM 요약, DB migration을 Hook 안에서 하지 않는다.

여러 Hook이 동시에 같은 파일을 append하면 파일 잠금과 부분 쓰기 문제가 생길 수 있다. 초기에는 이벤트별 임시 파일을 기록한 후 같은 디렉터리 내 원자적 rename으로 `.ready` 파일을 만드는 방식을 권장한다. collector는 `.ready` 파일을 가져와 DB에 기록한 후 처리 완료 폴더로 옮기거나 삭제한다.

`eventId`는 Hook에서 생성하고, collector 재시도에도 동일하게 유지한다. collector가 순서를 재구성하기 어려운 경우 원본 시각을 과신하지 않고 수신 시각과 도구 식별자로 상태를 보정한다.

### 7.4 설정 예시

아래는 배치 위치와 실행 파일 경로를 설치 환경에 맞게 채워야 하는 예시다. 실제 실행을 검증한 설치 스크립트가 아니다.

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node /absolute/path/codex-office-hook.mjs",
            "async": true,
            "timeout": 2
          }
        ]
      }
    ]
  }
}
```

이 예시는 PostToolUse 한 이벤트의 설정 형태만 보여준다. 이것만 설치하면 세션·도구 시작·승인·자식 실행 전체를 관찰할 수 없다. 실제 설치에서는 SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PermissionRequest, SubagentStart, SubagentStop, Stop, Interrupt, SessionEnd에 대해 지원 범위와 수집 목적을 따로 정한다. 모든 이벤트에 동일 출력 계약을 무조건 적용하지 않는다. 성공 시 출력 없음과 종료 코드 0을 기본으로 검토한다.

### 7.5 잘못된 상태 판정을 피한다

- `Stop` 신호만으로 제품 업무가 완료되었다고 판정하지 않는다. 후속 continuation과 검토가 있을 수 있다.
- `SubagentStop`은 해당 자식 실행의 경계이며 부모의 모든 업무 완료를 의미하지 않는다.
- 세션을 화면에서 벗어난 것과 세션 종료는 다르다.
- 승인 요청을 관찰한 것과 사용자의 승인을 처리할 수 있는 것은 다르다.
- transcript 전체를 읽어 내부 생각을 재현하려는 기능을 초기 범위에 넣지 않는다.

## 8. 실행 관리 모드

### 8.1 TS SDK로 시작할 경우

새 작업을 bounded job으로 실행하고 중간 이벤트를 받는 데 사용한다. 한 실행에 하나의 worktree와 한정된 완료 조건을 연결한다. `runStreamed()`로 수신한 이벤트를 정규화한다. CLI/SDK의 dot 형태 이벤트명과 App Server의 slash 형태 이벤트명을 같은 문자열로 처리하지 않는다.[1][3]

SDK를 사용한다고 기존 GUI 대화가 자동으로 연결되거나 사용자 승인 다이얼로그가 완성되지는 않는다. 커스텀 승인·진행 중 입력·세밀한 세션 제어가 제품의 핵심이라면 App Server 어댑터를 별도로 검토한다.

### 8.2 App Server 연결 순서

다음 절차는 공식 프로토콜을 바탕으로 한 최소 연결 예시다. 요청은 한 줄의 JSON이며 wire에는 `jsonrpc` 헤더를 붙이지 않는다. 실제 권한·모델·경로 설정은 설치 버전 스키마로 확인한다.[4]

```json
{"id":1,"method":"initialize","params":{"clientInfo":{"name":"codex_office","title":"Codex Office","version":"0.1.0"}}}
```

`id:1` 응답의 성공을 확인한 후 다음 알림을 보낸다.

```json
{"method":"initialized","params":{}}
```

새 대화를 만든다. 예시는 읽기 전용이다. `thread/start`의 `sandbox`는 생성된 `SandboxMode`의 kebab-case 문자열을 사용한다. `turn/start`의 `sandboxPolicy.type`에서 사용하는 `readOnly` 같은 camelCase 판별자와 혼동하지 않는다.[14][15]

```json
{"id":2,"method":"thread/start","params":{"cwd":"/absolute/worktree/path","sandbox":"read-only"}}
```

응답으로 받은 실제 `thread.id`를 저장하고 작업을 시작한다.

```json
{"id":3,"method":"turn/start","params":{"threadId":"ACTUAL_THREAD_ID","input":[{"type":"text","text":"이 작업 디렉터리를 읽고 구조를 요약해 주세요.","text_elements":[]}]}}
```

중단은 활성 turn 식별자를 사용한다.

```json
{"id":4,"method":"turn/interrupt","params":{"threadId":"ACTUAL_THREAD_ID","turnId":"ACTUAL_TURN_ID"}}
```

중단 요청의 RPC 응답과 최종 turn 상태는 분리해 처리한다. 최종 이벤트가 오기 전에는 중단 완료로 표시하지 않는다. 재개는 저장한 스레드를 참조하고, 기록은 pagination API로 조회한다.[4]

### 8.3 원본 이벤트 매핑 표

| 원본에서 확인할 정보 | 내부 의미 | 화면 처리 |
|---|---|---|
| turn 시작 | 실행 활성화 | 자리의 모니터 활성화 |
| item 시작·완료 | 도구·메시지 상태 | 작업 배지와 타임라인 |
| fileChange | 파일 수정 | 변경 파일 수와 diff 링크 |
| commandExecution | 명령 실행 | 명령 요약과 종료 상태 |
| 협업 도구 item | 에이전트 간 전달 | 실제 관계가 있을 때 연결선 |
| 승인 요청 | 의사결정 대기 | 승인 패널과 캐릭터 배지 |
| token usage | 사용량 관측 | 토큰과 계산 기준 표시 |
| turn 종료 상태 | 성공·실패·중단 | 종료 결과와 다음 행동 |

이벤트 이름과 필드 목록은 생성한 타입으로 검증한다. 조사 시 설명 문서는 `collabToolCall`을 쓰지만 공개 생성 타입은 `collabAgentToolCall`과 `receiverThreadIds` 배열을 사용했다. 설명 문서 이름을 그대로 하드코딩하지 말고 설치 런타임의 `ThreadItem` 타입으로 매핑한다. 위 text 입력에는 공개 생성 타입의 `text_elements` 배열도 명시했다.[16][17]

완료 item은 delta를 합친 임시 상태보다 우선한다. 런타임에서 누적 사용량을 제공하면 각 업데이트를 합산하지 않는다. 자식 사용량이 부모에 포함되는지도 확인하고 중복 집계하지 않는다.

### 8.4 Python SDK 대안

공식 문서는 `openai-codex` Python SDK의 stable 릴리스와 고정된 CLI 런타임 의존성을 안내한다.[2] 공개 API 문서에는 turn stream, steer, interrupt 흐름이 있다.[10] FastAPI를 이미 운영하거나 Python으로 프로세스 제어를 통합하려면 대안이다.

조사 시 저장소 README의 Beta 제목과 공식 stable 설명에 표기 차이가 있었다. 패키지 릴리스·잠긴 런타임·공식 SDK 설명을 우선 확인한다. 고수준 SDK 선택만으로 앱 사용자 승인 UI가 자동 구현된다고 판단하지 말고, 사용하는 버전의 승인 처리 경로를 별도 검증한다.

## 9. 실제 협업과 작업 분배

### 9.1 역할은 프롬프트보다 계약으로 정의한다

| 역할 | 입력 | 허용 작업 | 결과 |
|---|---|---|---|
| 조정자 | 사용자 목표·완료 조건 | 작업 분할·배정·결과 취합 | 작업 DAG와 최종 결과 |
| 탐색자 | 질문·프로젝트 snapshot | 읽기·분석 | 근거 경로가 포함된 발견 사항 |
| 구현자 | 좁은 범위의 수정 업무 | 지정 worktree 수정 | patch·검증 결과 |
| 검토자 | 변경 diff·완료 조건 | 읽기·검토 | 문제·근거·판정 |

초기에는 조정자 1명과 필요할 때만 실행되는 보조 역할 2~3개로 충분하다. 모든 역할이 항상 실행 중인 조직도를 만들 필요는 없다.

### 9.2 작업 계약 예시

```ts
type TaskContract = {
  goal: string;
  inputs: string[];
  dependsOn: string[];
  allowedPaths: string[];
  deliverables: string[];
  acceptanceCriteria: string[];
  maxAttempts: number;
  deadlineAt?: string;
  requiresReview: boolean;
};
```

`allowedPaths`는 스케줄러의 배정 규칙이며 실제 파일 시스템 샌드박스를 대체하지 않는다. 애초에 권한이 없는 일을 지시문으로 허용하지 않는다.

### 9.3 결과 전달

에이전트가 다른 에이전트의 결과를 받을 때에는 출처와 신뢰 수준을 유지한다. 외부 에이전트가 작성한 문장을 사용자의 직접 승인처럼 취급하지 않는다. 원본 사용자 목표와 전달된 데이터는 분리한다. Python SDK에는 외부 메시지를 tool 수준 권한으로 전달하는 별도 입력이 문서화되어 있다.[10]

초기 제품에서는 다음 세 가지 전달만 지원해도 된다.

- `task.assigned`: 업무와 입력 자료 전달.
- `artifact.ready`: 결과 경로·요약·검증 정보 전달.
- `review.requested`: 리뷰 대상 diff와 완료 조건 전달.

캐릭터끼리 가까이 있다는 이유로 실제 메시지를 주고받았다고 표현하지 않는다. 회의 애니메이션은 위 이벤트가 있을 때만 재생한다.

## 10. Worktree, lease, 재시도

### 10.1 Worktree의 역할

Git worktree는 별도 checkout에서 병렬 작업을 수행하게 한다.[11] 이것은 코드 충돌을 줄이는 장치다. 자격 증명, 네트워크, 같은 DB, 공유 캐시, 서비스 포트까지 격리하는 보안 샌드박스는 아니다.

초기 규칙은 `쓰기 Run 1개 → worktree 1개`로 둔다. 읽기 전용 분석은 동일 기준 commit을 공유할 수 있다. 리뷰는 검토 대상 commit/diff를 명확히 고정한다.

### 10.2 lease 획득

스케줄러가 같은 작업을 두 번 실행하지 않도록 DB transaction에서 다음을 처리한다.

1. dependency 완료 여부 확인.
2. 작업 상태가 `ready`인지 확인.
3. 실행 수 제한과 예산 조건 확인.
4. 새로운 Run과 lease token 생성.
5. Run 상태를 `starting`, Task 상태를 `running`으로 변경하고 commit.
6. commit 이후 프로세스 실행.

Run 시작에 실패하면 상태를 기록하고 lease를 해제한다. lease 만료만으로 곧바로 같은 작업을 재실행하지 않는다. 기존 프로세스가 살아 있는지, 변경 파일이 존재하는지 먼저 조사한다. lease에 generation 또는 fencing token을 사용해 오래된 실행의 완료 보고가 새 실행 상태를 덮지 못하게 한다.

### 10.3 retry 정책

| 상황 | 기본 처리 |
|---|---|
| 명확한 서버 과부하·일시적 연결 실패 | 제한된 지수 backoff와 jitter |
| 이미 작업을 수행했는지 불명확한 타임아웃 | 상태·산출물 확인 후 결정 |
| 인증 실패 | 로그인 상태를 표시하고 실행 대기 |
| 잘못된 프로토콜·스키마 | 자동 반복 금지, adapter 오류로 기록 |
| 테스트 실패 | 새 수정 Task 또는 제한된 재시도 |
| merge 충돌 | 통합 작업으로 분리, 원본 worktree 보존 |

재시도는 새 Run으로 기록한다. 사용자가 보는 Task의 실행 이력에서 모든 시도를 확인할 수 있어야 한다.

### 10.4 통합

병렬 구현 결과를 자동으로 같은 branch에 push하지 않는다. 초기에는 로컬 diff 검토 → 필요한 검증 → 통합 branch에 반영을 명시적으로 처리한다. 사용자의 기존 게시·push 권한 범위는 별도로 따른다.

## 11. 승인과 중단

### 11.1 승인 요청 레코드

```ts
type ApprovalRecord = {
  approvalId: string;
  control: "observe" | "manage";
  runtimeRequestId?: string | number;
  runtimeInstanceId: string;
  runId?: string;
  threadId?: string;
  turnId?: string;
  itemId?: string;
  connectionEpoch?: number;
  state: "pending" | "answered" | "resolved" | "expired" | "cancelled";
  requestedAt: string;
  expiresAt?: string;
  allowedDecisions: string[];
  summary: string;
  affectedPaths?: string[];
  destinationHost?: string;
};
```

승인 창에는 요청 이유, 작업 위치, 변경 범위 또는 네트워크 목적지를 보여준다. 서버가 제공하는 선택지를 우선한다. 모든 요청을 단순한 shell 실행 승인으로 취급하지 않는다.

버튼 클릭 시 transaction에서 pending 상태인지 재검사한다. 이미 해결·만료된 요청에는 답하지 않는다. 재연결 후 이전 connection의 request ID를 새 연결로 재전송하지 않는다. 승인 기록의 보존과 실제 wire 응답 전달 성공을 구분한다.

`control: "manage"` 레코드는 runtimeRequestId·run/thread/turn 식별자와 connectionEpoch가 모두 유효해야 한다는 별도 검증을 적용한다. 관찰 모드는 런타임 승인 요청 ID를 모를 수 있으므로 없는 ID를 만들지 않고 `control: "observe"`로 저장한다. 이 레코드는 자체 승인 버튼을 활성화하지 않는다.

### 11.2 중단

`중단` 버튼은 화면 애니메이션을 멈추는 기능이 아니라 런타임 제어 요청이어야 한다.

- 우선 해당 turn에 정상 중단을 요청한다.
- UI는 `중단 요청 중`을 표시한다.
- 종료 이벤트를 받으면 `중단됨`으로 전환한다.
- 확인 시간이 지나면 `종료 확인 필요`를 표시하고 프로세스 상태를 조사한다.
- 강제 종료가 필요하면 사무실이 소유한 프로세스와 자식만 대상으로 한다.
- 중단은 이미 발생한 파일 변경이나 외부 부작용을 되돌리는 기능이 아니다.

프로세스 트리 처리 방식은 Windows와 POSIX 환경에 맞게 구현한다. PID만 저장해 오래된 프로세스를 종료하지 않도록 시작 시각·소유권 정보와 함께 검증한다. 종료를 위해 다른 사용자의 Codex 프로세스를 광범위하게 kill하지 않는다.

## 12. 데이터 저장과 재연결

### 12.1 SQLite 엔티티

| 테이블 | 핵심 데이터 |
|---|---|
| projects | 저장소·실행 호스트·표시 설정 |
| agent_definitions | 역할·이름·지침 버전·색·sprite |
| tasks | 완료 조건·의존성·업무 상태 |
| runs | 실행 시도·runtime 연결·종료 사유 |
| workspaces | checkout 경로·기준 commit·branch |
| runtime_threads | 원본 session/thread/parent 관계 |
| events | 정규화 이벤트·seq·dedupKey |
| projections | 현재 상태·마지막 반영 seq |
| approvals | pending 요청과 결정 이력 |
| artifacts | 결과 경로·해시·종류·소유 Run |
| leases | 소유자·fencing token·만료 |
| usage_snapshots | 원본 범위별 누적 사용량 |
| office_layouts | 가구·좌석·렌더 설정 |

레이아웃 저장은 업무 이벤트와 분리한다. 사용자가 책상을 옮겨도 실제 작업 경로가 변경되지 않는다.

### 12.2 스냅샷과 스트림

초기 접속 시 `GET /api/snapshot`으로 현재 projection과 `lastSeq`를 받는다. 이후 그 seq 다음부터 SSE를 구독한다. 스냅샷을 읽는 동안 새 이벤트가 생기는 경우도 누락 없이 전달하도록 동일한 이벤트 로그를 기준으로 한다.

SSE 재연결은 마지막 수신 ID를 사용한다. 서버 보관 범위를 벗어나면 전체 스냅샷 재동기화를 요구한다. 동일 이벤트가 재전송되어도 reducer 결과가 달라지지 않아야 한다.

### 12.3 idempotency와 순서

- `eventId` 또는 `dedupKey`에 unique constraint를 둔다.
- tool 완료가 시작보다 먼저 들어오더라도 item을 생성하고 뒤늦은 시작으로 상태를 되돌리지 않는다.
- 종료된 Run에 늦은 delta가 도착하면 내용은 보완할 수 있지만 실행 상태를 running으로 되돌리지 않는다.
- 렌더용 임시 상태는 DB projection의 사실을 바꾸지 않는다.
- 업무 명령에는 idempotency key를 받아 네트워크 재시도로 같은 Run을 중복 생성하지 않는다.

### 12.4 overflow와 보관

이벤트 폭주 시 도구 시작·완료·승인·오류·실행 종료는 보존한다. 텍스트 delta는 짧은 구간으로 합치거나 최종 item으로 대체할 수 있다. 유실이 발생하면 감추지 않고 데이터 누락 구간을 기록한다.

명령 출력은 무제한으로 DB에 넣지 않는다. 크기 상한, head/tail 요약, 별도 로컬 로그 경로를 둔다. 로그에 API key나 환경 변수 전체가 저장되지 않도록 수집 전 마스킹한다. 원본 transcript 무제한 복제는 기본 기능으로 두지 않는다.

## 13. 화면 설계

### 13.1 기본 레이아웃

1920px 데스크톱 화면을 기준으로 다음 구성을 시작점으로 제안한다.

- 상단 64px: 프로젝트, 관찰/실행 모드, 연결 상태, 활성 작업 수.
- 왼쪽 256px: 에이전트 목록과 작업 대기열.
- 중앙 가변: 사무실 장면, 확대/축소, 선택 상태.
- 오른쪽 360~420px: 선택한 에이전트 또는 작업의 상세 패널.
- 하단 180~240px: 실제 이벤트 타임라인. 접을 수 있음.

1440px 이하에서는 오른쪽 상세 패널을 drawer로 전환한다. 좁은 화면에서는 사무실만 줄여 전체 정보를 읽기 어렵게 만들지 말고 목록 중심 화면을 제공한다.

### 13.2 시각 방향

바깥 업무 UI는 흰색·밝은 회색·검정 글씨를 사용하고, 포인트는 사용자 선호인 `#509BF8`로 시작한다. 사무실 내부는 따뜻한 바닥과 차분한 가구를 사용해 패널과 시각적 역할을 나눈다.

| 토큰 | 제안값 |
|---|---|
| 페이지 배경 | `#F5F7FA` |
| 패널 | `#FFFFFF` |
| 기본 글자 | `#17212F` |
| 보조 글자 | `#667085` |
| 구분선 | `#E5EAF0` |
| 주요 강조 | `#509BF8` |
| 승인·주의 | `#D48A18` |
| 실패 | `#CF4B54` |
| 완료 | `#25876B` |

색상만으로 상태를 구분하지 않는다. 아이콘·텍스트·모양을 함께 사용한다. 작동 중인 상태를 모두 초록색으로 표시하면 사용자가 대기와 완료를 혼동하기 쉽다.

### 13.3 공간과 업무의 대응

| 공간 | 표현할 내용 | 주의점 |
|---|---|---|
| 개인 책상 | 현재 담당 작업 | 책상 하나가 실제 프로세스 하나라는 가정 금지 |
| 자료 테이블 | 읽기·탐색 단계 | 이벤트 기반 분류임을 유지 |
| 리뷰 테이블 | 리뷰 요청·피드백 | 실제 리뷰 Task가 있을 때 사용 |
| 공용 보드 | 대기·진행·검토 작업 | Task DB와 같은 데이터 사용 |
| 출입구 | 새 실행 등장·종료 | connection과 execution 종료를 구분 |

승인 대기 에이전트를 반드시 회의실까지 걷게 하지 않는다. 긴 이동 애니메이션 때문에 중요한 상태를 늦게 보여주지 말고, 배지는 즉시 갱신한다.

### 13.4 캐릭터 애니메이션

초기 sprite는 idle, walk, type, read, wait의 5가지면 충분하다. 한 방향부터 시작한 뒤 필요하면 방향을 늘린다. 캐릭터와 배경의 픽셀 단위, 외곽선, 광원 방향을 통일한다.

- 업무 상태는 이벤트를 받는 즉시 반영한다.
- 이동은 시각 전환이며 완료될 때까지 작업 실행을 막지 않는다.
- 완료 연출은 짧게 한 번만 재생한다.
- 반복 걷기·회의·박수 등 작업 의미가 없는 연출은 기본값에서 줄인다.
- `prefers-reduced-motion`에서는 이동 보간을 생략하고 상태 배지로 전달한다.
- 픽셀 글꼴은 제목이나 장식에만 제한한다. 본문·로그·한글은 가독성 좋은 산세리프를 사용한다.

### 13.5 좌표와 렌더링

세계 좌표와 화면 좌표를 분리한다. 사무실의 책상 좌표는 화면 너비가 바뀌어도 그대로 유지한다. camera의 scale/offset만 변경한다. 캐릭터의 정렬은 발 위치 또는 정해진 기준점을 사용해 가구 앞뒤가 자연스럽게 보이게 한다.

고정된 바닥과 벽은 캐시하고, 움직이는 sprite와 선택 효과만 자주 갱신한다. 에이전트별 DOM 요소를 매 프레임 React state로 다시 만들지 않는다. 이름·상태·상세 패널은 DOM으로 유지해 선택과 접근성을 확보한다.

Canvas만 보고 사용할 수 없는 사람을 위해 동일한 에이전트 목록과 작업 상세를 DOM으로 제공한다. 키보드로 에이전트 선택, 상세 열기, 승인 패널 이동이 가능해야 한다.

## 14. 인증과 운영 경계

Codex 인증은 Codex 런타임이 관리하도록 한다. 개인 사무실 앱이 auth.json 전체를 읽어 브라우저에 넘기거나 자신의 DB에 복사하는 설계를 피한다. ChatGPT 로그인과 API key 로그인은 과금·관리 정책이 다르다.[12]

실행 화면에는 현재 확인 가능한 인증 방식만 표시한다. 구독 사용량을 근거 없이 달러 금액으로 변환하지 않는다. API 비용 추정은 적용 모델, 요율 기준일, 누적/증분 의미를 확인했을 때만 별도 표시한다.

로컬 서버는 기본 loopback에 바인딩한다. API에는 허용 origin과 짧은 세션 인증을 적용한다. 프로젝트 경로는 사용자가 등록한 경로 집합에서 선택하게 한다. HTTP 요청으로 임의 shell 문자열을 실행하는 범용 endpoint를 만들지 않는다.

`--yolo`나 샌드박스 우회를 기본 설치 옵션으로 넣지 않는다. Git worktree와 권한 샌드박스는 각각 별도 설정한다. App Server의 별도 사용자 shell/process 기능은 일부 경로에서 샌드박스 밖 실행이므로 초기 사무실 API에 무심코 노출하지 않는다.[4]

## 15. 폴더 구조 제안

```text
codex-office/
  apps/
    web/
      src/
        app/
        features/office/
        features/agents/
        features/tasks/
        features/approvals/
        features/timeline/
        renderer/
        state/
    bridge/
      src/
        adapters/codex-hooks/
        adapters/codex-sdk/
        adapters/codex-app-server/
        collector/
        normalizer/
        projector/
        scheduler/
        approvals/
        processes/
        api/
        db/
  packages/
    contracts/
    design-tokens/
  assets/
    characters/
    furniture/
    floors/
    licenses/
  fixtures/
    observed-sanitized/
    simulated/
  generated/
    codex/
  docs/
    event-contract.md
    runtime-compatibility.md
    state-rules.md
    asset-manifest.md
```

모든 에셋에는 제작자·출처·라이선스·수정 여부를 asset manifest에 남긴다. 코드 레포지토리의 라이선스가 별도 구매한 픽셀 가구나 캐릭터까지 자동으로 포함한다고 판단하지 않는다.

## 16. 단계별 구현과 수용 기준

### 단계 A — 데이터와 디자인을 연결한 시연

목표: 실제 연동 없이 사무실·목록·상세 패널이 같은 데이터로 움직이는지 확인한다.

수용 기준:

- 시연 모드가 항상 화면에 명확히 표시된다.
- 에이전트 클릭과 목록 선택이 같은 상세 패널을 연다.
- 실행·승인 대기·실패·완료가 텍스트와 배지로 구분된다.
- 렌더 위치를 바꿔도 업무 상태가 바뀌지 않는다.
- 1440px와 1920px에서 핵심 글자가 읽히고 패널이 겹치지 않는다.

### 단계 B — 기존 로컬 Codex 관찰

목표: 검토된 Hook 설정으로 한 실제 세션을 표시한다.

수용 기준:

- 도구 시작과 완료가 실제 수집 데이터로 보인다.
- collector를 꺼도 Codex 본래 작업이 정상 진행된다.
- 비밀값을 포함한 입력은 테스트 fixture 기준으로 마스킹된다.
- 사무실 재시작 후 마지막 상태와 타임라인이 복구된다.
- subagent의 부모 관계가 같은 이름에 의존하지 않는다.
- 관찰 모드에 작동하지 않는 실행 제어 버튼이 없다.

### 단계 C — 사무실에서 실행하는 작업 1개

목표: SDK 또는 App Server 중 하나로 제한된 작업을 실행하고, 병렬 실행을 도입하기 전에 최소 승인·중단·연결 끊김 처리 경로를 완성한다. 선택한 어댑터가 사용자 승인 응답을 지원하지 않으면 기존 Codex에서 승인하도록 안내하고 해당 사무실 제어를 비활성화한다.

수용 기준:

- 클릭 한 번이 Run 하나만 만든다.
- 실제 작업 디렉터리와 선택한 인터페이스가 제공한 원본 ID를 보존한다. 원본에서 제공하지 않는 ID는 내부 Run ID와 구분하며 임의로 원본 thread/turn ID를 만들지 않는다.
- 파일 수정과 테스트 실패가 별도로 확인된다.
- 성공 메시지만으로 테스트 통과를 선언하지 않는다.
- 사용자 승인이 필요한 실행은 요청 내용·범위·현재 대기 상태를 표시하고, 지원하는 어댑터에서만 유효한 원본 요청에 결정을 보낸다.
- 지원하지 않는 승인 응답과 관찰 전용 세션의 승인·중단 버튼은 비활성화하고 처리 위치를 안내한다.
- 해결·취소·만료된 승인 버튼은 효과가 없으며 같은 요청을 두 번 처리하지 않는다.
- 중단 요청과 실제 중단 확인이 구분된다.
- 연결이 끊기면 연결 상태를 표시하고 기존 connection의 미해결 제어 버튼을 만료 또는 비활성화한다. 재연결 후 상태를 확인하기 전에는 승인 응답이나 실행 명령을 자동 재전송하지 않는다.
- 런타임 종료 후 잔여 프로세스 처리 정책이 동작한다.

위 최소 제어 경로를 확인하기 전에는 단계 D의 병렬 실행으로 넘어가지 않는다. SDK로 수행하는 제한된 비대화형 작업도 실제로 지원하는 제어 범위를 화면에 정확히 표시해야 한다.

### 단계 D — 2~4개 병렬 작업과 리뷰

목표: 의존성·lease·worktree·통합을 포함한 실제 협업을 지원한다.

수용 기준:

- 같은 작업에 중복 lease를 얻을 수 없다.
- 파일 수정 작업이 서로 다른 worktree에서 수행된다.
- 재시도 중에도 과거 실행 로그가 남는다.
- 리뷰 결과가 해당 diff와 연결된다.
- 에이전트 간 연결선은 실제 전달 이벤트와 일치한다.
- 완료 판정은 명시한 acceptance criteria에 따른다.

### 단계 E — 승인·장애 복구 고도화

목표: 단계 C에서 완성한 최소 승인·중단·연결 끊김 처리를 바탕으로, 병렬 실행 중 경쟁 상태와 재연결 복구, 사용량 및 기록 보관을 강화한다. 승인 처리 기능을 이 단계에서 처음 도입하는 것이 아니다.

수용 기준:

- 여러 승인 요청과 사용자 중단이 동시에 발생해도 각각 올바른 실행에만 반영된다.
- bridge 재시작과 중복 응답 전달 상황에서도 승인 결정 이력과 실제 wire 응답 상태를 구분한다.
- 여러 런타임 재연결 시 이전 connection의 request ID와 새 요청이 섞이지 않고 상태를 재동기화한다.
- event replay로 재구성한 상태가 저장 projection과 같다.
- 대량 로그가 와도 종료·오류·승인 이벤트가 보존된다.
- runtime 버전 불일치를 진단 화면에서 확인할 수 있다.

## 17. 필요한 검증의 범위

단순 색상 변경마다 테스트를 늘리지 않는다. 실제 위험이 있는 다음 경계에 집중한다.

- 여러 도구가 동시에 실행될 때 하나의 완료가 전체 완료로 바뀌지 않는지.
- 승인 요청과 취소가 경쟁할 때 잘못된 결정을 보내지 않는지.
- 프로세스 시작 직전·직후 bridge가 종료될 때 중복 실행이 생기지 않는지.
- 이벤트 중복·역순·누락 후 상태가 복구되는지.
- 재연결 후 최신 스냅샷과 스트림 사이의 이벤트가 누락되지 않는지.
- Windows native와 WSL 경로를 혼동하지 않는지.
- 실제 이벤트와 시연 이벤트가 같은 실행 기록에 섞이지 않는지.

실행 검증을 했을 때는 사용 버전, 환경, 확인한 동작을 기록한다. 문서 검토·fixture 재생·실제 모델 실행을 각각 구분해 보고한다.

## 18. Codex에게 전달할 시작 지시문

> 이 명세를 바탕으로 개인용 Codex Office를 단계적으로 구현하라. 먼저 저장소의 기존 지침과 실제 실행 환경을 확인하고, 현재 Codex 버전·지원 이벤트·사용할 연결 경로를 기록하라. 첫 목표는 관찰 모드이며, 시연 데이터와 실제 이벤트를 명확히 분리하라. React+TypeScript의 업무 UI와 Canvas/PixiJS 렌더러를 분리하고 Node bridge와 SQLite에 이벤트 및 projection을 저장하라. 사용자 환경의 Hooks 설정은 변경안을 먼저 구체적으로 만들고 기존 값을 보존하라. 필요한 hook trust 절차를 우회하지 말라. 인증 파일을 복제하거나 샌드박스 우회를 기본값으로 사용하지 말라. 각 단계에서 수용 기준을 충족한 뒤 다음 단계로 진행하라. 실제 실행 결과가 없는 부분은 구현·검증 완료라고 표현하지 말라. 초기부터 모든 역할을 실행하지 말고, 1개 세션 관찰과 복구를 완성한 뒤 최대 2~4개 실행과 리뷰를 확장하라.

## 19. 참고 출처

출처의 API와 기능 설명은 조사 시점에 확인한 내용이다. 디자인 수치, 내부 스키마, 상태 우선순위, 데이터베이스 구조, 단계별 개발 계획은 이 문서의 설계 제안이다.

1. [OpenAI — Non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode)
2. [OpenAI — Codex SDK](https://learn.chatgpt.com/docs/codex-sdk)
3. [OpenAI Codex — TypeScript SDK README](https://github.com/openai/codex/blob/main/sdk/typescript/README.md)
4. [OpenAI — Codex App Server](https://learn.chatgpt.com/docs/app-server)
5. [OpenAI — Codex MCP server removal](https://learn.chatgpt.com/docs/mcp-server)
6. [OpenAI — Hooks](https://learn.chatgpt.com/docs/hooks)
7. [OpenAI — MCP and local/cloud hook support](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)
8. [OpenAI — Windows desktop app and WSL](https://learn.chatgpt.com/docs/windows/windows-app)
9. [OpenAI — Developer commands](https://learn.chatgpt.com/docs/developer-commands)
10. [OpenAI Codex — Python SDK API reference](https://github.com/openai/codex/blob/main/sdk/python/docs/api-reference.md)
11. [OpenAI — Git worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)
12. [OpenAI — Authentication](https://learn.chatgpt.com/docs/auth)
13. [OpenAI Codex — Python SDK FAQ](https://github.com/openai/codex/blob/main/sdk/python/docs/faq.md)
14. [OpenAI Codex — 생성된 ThreadStartParams](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/ThreadStartParams.ts)
15. [OpenAI Codex — 생성된 SandboxMode](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/SandboxMode.ts)
16. [OpenAI Codex — 생성된 ThreadItem](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/ThreadItem.ts)
17. [OpenAI Codex — 생성된 UserInput](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/v2/UserInput.ts)

