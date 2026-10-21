# Codex 가상 사무실 심층 조사와 제품·시각 설계

> 현재 구현 기준(사용자 확정): [DevSpace 관제 계획](DEVSPACE_OFFICE_PLAN.md). DevSpace 최상위 → Nest 먼저 → Loop 연결 순서이며, 제품 범위가 충돌하면 관제 계획을 우선합니다. 실제 구현·검증은 [구현 현황](IMPLEMENTATION_STATUS.md), 문서별 역할은 [읽기 순서](README.md)를 참조하세요.


조사 기준: 2026-10-20 · 작성 언어: 한국어

이 문서는 공개 저장소의 README·라이선스·핵심 소스, 제작자 제공 이미지, OpenAI 공식 문서를 바탕으로 작성했다. 공개 프로젝트를 설치하거나 실제 계정으로 Codex 연결을 시험한 결과는 아니다. 아래의 권장 구조·디자인 수치·일정은 조사 내용을 바탕으로 제안한 설계이며, 외부 프로젝트의 성능 보증이나 측정 결과가 아니다. 함께 제공하는 화면 시안은 모의 상태로 동작한다.

## 1. 조사 결론

원하는 제품은 세 층으로 나눠 설계하는 것이 적절하다.

1. **사무실 화면**: 방, 책상, 캐릭터, 이동, 명찰, 상태 표시.
2. **Codex 연결**: 이미 실행 중인 에이전트를 관찰하거나, 새 세션을 시작하고 작업·승인을 제어.
3. **업무 운영**: 목표를 작업으로 나누고, 담당자·의존성·작업 공간·검토·완료 증거를 관리.

세 층은 각각 개발할 수 있다. 캐릭터가 여러 명이라고 실제 독립 에이전트가 여러 개 실행되는 것은 아니며, 여러 Codex 세션을 띄웠다고 그 사이에 협업 체계가 생기는 것도 아니다. 방을 꾸미는 데이터와 실제 작업 실행 상태를 분리해야 정확한 상황판이 된다.

사용자의 React·MUI 경험과 GUI 선호를 고려하면, **React/TypeScript 기반의 일반 업무 UI 안에 작은 2D 사무실을 넣는 형태**를 권장한다. 첫 연결은 기존 Codex 활동 관찰로 시작하고, 이후 사무실에서 세션을 실행하는 기능을 추가하면 문제를 분리해서 검증하기 쉽다.

### 목적별 첫 참고 대상

| 원하는 것 | 우선 읽을 저장소 | 판단 이유 |
|---|---|---|
| 지금 쓰는 Codex의 활동이 사무실에 보임 | Agents Office Tower | Codex 관측, 프로젝트/하위 에이전트, 데이터 신뢰도 모델 |
| 사무실 안에서 Codex 생성·대화·제어 | My Virtual Office | app-server 기반 Codex provider의 실제 코드 |
| 부서·작업 보드·검토를 갖춘 회사 형태 | Claw-Empire | 사무실과 칸반을 함께 구성한 기능 참고 |
| 작고 정돈된 픽셀 렌더러를 직접 개발 | Pixel Agents | Canvas 엔진, 캐릭터 상태, 레이아웃 편집 구조 |
| 에이전트에게 걸어가서 터미널을 조작하는 3D | AgentSystemLabs/agent-office | 3D 공간, 실제 CLI 터미널, 사용자 개입 알림 |
| 작업 배정·예산·권한·복구 | Paperclip, Symphony | 화면 뒤의 운영 구조 참고 |

이는 저장소 전체를 섞어 복사하라는 뜻이 아니다. **직접 정한 공통 이벤트 모델과 작업 모델에 각 프로젝트의 아이디어를 적용**하는 것이 유지보수와 라이선스 판단에 유리하다. 근거는 [R1]~[R11].

## 2. 제품 유형부터 구별하기

| 유형 | 실제 동작 | 구현 범위 | 적합한 목표 |
|---|---|---|---|
| 화면 시뮬레이터 | 타이머/샘플 데이터로 캐릭터 동작 | 렌더러와 모의 이벤트 | 디자인 검토, 데모 |
| 관찰형 오피스 | hook·공식 이벤트·기록을 읽어 표시 | 수집기, 상태 정규화, 뷰 | 현재 GUI 사용 흐름 유지 |
| 실행형 오피스 | 앱이 세션을 생성하고 요청·중단·승인 관리 | 실행 어댑터, 세션 관리, 승인 UI | 사무실 자체를 작업 도구로 사용 |
| 업무 운영형 오피스 | 의존 작업 배분, 재시도, 검토, 결과 통합 | 스케줄러, 저장소, worktree, 검증 | 지속적인 멀티 에이전트 운영 |

처음에는 관찰형 오피스만으로도 원하는 경험의 상당 부분을 구현할 수 있다. 실행형부터 만들면 캐릭터 문제와 인증·프로세스·승인 문제를 동시에 해결해야 한다. 반대로 완전 자율 작업을 목표로 한다면, 관찰용 저장소의 예쁜 화면만 가져와서는 부족하다.

## 3. 핵심 저장소 비교

### 3.1 Agents Office Tower

- 저장소: [Kundara/AgentsOfficeTower](https://github.com/Kundara/AgentsOfficeTower)
- 구조: [architecture.md](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/architecture.md)
- Codex 연결: [codex-local.ts](https://github.com/Kundara/AgentsOfficeTower/blob/master/packages/core/src/adapters/codex-local.ts)
- 화면: [제작자 제공 미리보기](https://raw.githubusercontent.com/Kundara/AgentsOfficeTower/master/docs/images/tower-preview.png)

Codex 프로젝트들을 건물의 층처럼 보여주는 관측 도구다. app-server 기반 inventory와 이벤트를 중심으로 하위 에이전트·승인·입력 대기를 표현한다. 확인한 코드에는 thread 목록/제한된 상세 읽기, 부모 관계, 대기 상태, 최근 활동으로 스냅샷을 만드는 구조가 있다.

특히 **공식 필드로 관측한 정보와 추론한 정보를 구별하는 접근**을 참고할 만하다. 캐시가 오래됐거나 provider 연결이 나쁠 때 이를 UI에 표시하고, 오래된 세션을 계속 일하는 사람처럼 남겨 두지 않는 것이 중요하다. 코드 MIT와 그림의 원저작자 조건은 별도로 관리한다. [R1]

### 3.2 My Virtual Office

- 저장소: [eliautobot/my-virtual-office](https://github.com/eliautobot/my-virtual-office)
- Codex 구현: [app/providers/codex.py](https://github.com/eliautobot/my-virtual-office/blob/main/app/providers/codex.py)
- provider 계약: [PROVIDER-SDK.md](https://github.com/eliautobot/my-virtual-office/blob/main/docs/PROVIDER-SDK.md)
- 화면: [screenshot.png](https://raw.githubusercontent.com/eliautobot/my-virtual-office/main/screenshot.png)

에이전트 생성·대화·사무실 편집까지 갖춘 제품 사례다. Codex 연결 코드는 app-server/stdio를 주 경로로 사용하고, exec를 명시적 호환 경로로 둔다. Python 서버와 Vanilla JavaScript/Canvas 2D 구조이므로 React/Pixi 프로젝트로 소개하면 부정확하다.

공식 배포판의 무료 데모는 3명 제한과 표시물이 있고, 편집 등 전체 기능에는 유료 키가 필요하다고 안내한다. 저장소는 AGPL-3.0-or-later이며 별도 상용 조건이 있다. 따라서 기능 경험·어댑터 설계 참고로 적절하고, 그대로 도입할 때에는 제품 제한과 코드 구조를 함께 검토해야 한다. [R2]

### 3.3 Claw-Empire

- 저장소: [GreenSheep01201/claw-empire](https://github.com/GreenSheep01201/claw-empire)
- 사무실 엔진: [useOfficePixiRuntime.ts](https://github.com/GreenSheep01201/claw-empire/blob/main/src/components/office-view/useOfficePixiRuntime.ts)
- Codex 실행 인자: [cli-tools.ts](https://github.com/GreenSheep01201/claw-empire/blob/main/server/modules/workflow/core/cli-tools.ts)
- 화면: [사무실](https://raw.githubusercontent.com/GreenSheep01201/claw-empire/main/Sample_Img/Office.png), [칸반](https://raw.githubusercontent.com/GreenSheep01201/claw-empire/main/Sample_Img/Kanban.png)

부서, 업무 지시, 에이전트, 칸반, 검토와 산출물을 사무실 메타포에 연결한다. React/TypeScript와 PixiJS, Node/SQLite 구조로 사용자의 프론트 경험과 가깝다. 코드 라이선스는 Apache-2.0이다. 조직별 공간 색과 업무 보드의 담당 관계를 일치시키는 디자인이 유용하다. [R3]

**실행 코드는 별도 검토가 필요하다.** 조사한 Codex 인자 생성 분기는 도구 사용 시 `--yolo`를 추가하고 `exec --json`을 실행한다. 이 기본값을 그대로 사용자의 중요 저장소에 적용하지 말고, 선택한 Codex 버전의 권한 설정으로 바꾸고 격리된 샘플 프로젝트에서 검증해야 한다. 이는 단순한 일반론이 아니라 확인한 소스의 구체적인 차이다. [R3-code]

### 3.4 Pixel Agents

- 현재 저장소: [pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents)
- 렌더러: [renderer.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/webview-ui/src/office/engine/renderer.ts)
- provider 계약: [core/src/provider.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/core/src/provider.ts)
- 화면: [office.png](https://raw.githubusercontent.com/pixel-agents-hq/pixel-agents/main/webview-ui/public/office.png)

VS Code 확장과 독립 브라우저 실행 형태를 제공하며, React/Canvas 2D로 작은 사무실을 그린다. 레이아웃·가구·캐릭터·이동·깊이 정렬을 공부하기 좋다. **현재 README에서 reference provider는 Claude Code이고 Codex는 로드맵**이다. agent-agnostic이라는 구조 설명을 즉시 Codex 지원으로 해석하면 안 된다.

직접 Codex adapter를 추가할 계획이라면 좋은 렌더러 참고다. 코드 MIT와 실제 선택한 자산팩의 사용 조건은 따로 확인한다. [R4]

### 3.5 AgentSystemLabs / Agent Office

- 저장소: [AgentSystemLabs/agent-office](https://github.com/AgentSystemLabs/agent-office)
- 구조: [how-it-works.md](https://github.com/AgentSystemLabs/agent-office/blob/main/docs/how-it-works.md), [code-layout.md](https://github.com/AgentSystemLabs/agent-office/blob/main/docs/code-layout.md)
- Codex provider: [src/server/providers/codex.ts](https://github.com/AgentSystemLabs/agent-office/blob/main/src/server/providers/codex.ts)

프로젝트별 층, 책상 위 터미널, GitHub 업무판을 가진 3D 사례다. TypeScript/Three.js와 실제 CLI PTY를 연결하며, Codex는 인터랙티브 CLI와 hook 경로를 사용한다. app-server 중심 구현과 다르다. 2D `/lite` 화면과 사용자 개입 알림을 함께 제공하는 점이 좋다.

README는 빠르게 변하는 WIP라고 밝힌다. 코드 MIT. 사용자가 매번 캐릭터를 걸어가게 하기보다 일반 목록에서도 같은 조작을 제공하는 것이 장시간 사용에 유리하다는 것이 이 보고서의 설계 판단이다. [R5]

### 3.6 Agent Virtual Office

- 저장소: [KbWen/agent-virtual-office](https://github.com/KbWen/agent-virtual-office)
- 연결: [INTEGRATIONS.md](https://github.com/KbWen/agent-virtual-office/blob/main/docs/INTEGRATIONS.md)
- 화면: [office-hero.png](https://raw.githubusercontent.com/KbWen/agent-virtual-office/main/docs/assets/office-hero.png)

React/SVG 기반으로 작은 동료들을 그리며 HTTP 상태 bridge를 받는다. 자체적으로 Codex 팀을 운영하는 스케줄러라기보다 상태 표현 계층이다. 업무 신호와 장식적인 사회 활동을 구별한다. 기존 에이전트 옆에 가벼운 상황판을 붙이는 참고로 적합하다. 코드 MIT. [R6]

### 3.7 AgentRoom

- 저장소: [liuyixin-louis/agentroom](https://github.com/liuyixin-louis/agentroom)
- 화면: [hero-office-tagged.png](https://raw.githubusercontent.com/liuyixin-louis/agentroom/main/docs/screenshots/hero-office-tagged.png)

Tauri/Rust와 React/Canvas의 데스크톱 구조이며, 세션 기록 관찰과 검색·사무실·상세 기록을 결합한다. 좌측 세션, 중앙 사무실, 우측 상세의 정보 구조가 참고할 만하다. Codex 등 transcript 관측을 완전한 실행 제어와 혼동하지 않아야 한다. OS별 연결과 자산 출처를 확인해야 한다. [R7]

### 3.8 Star Office UI

- 저장소: [ringhyacinth/Star-Office-UI](https://github.com/ringhyacinth/Star-Office-UI)
- 화면: [readme-cover-1.jpg](https://raw.githubusercontent.com/ringhyacinth/Star-Office-UI/master/docs/screenshots/readme-cover-1.jpg)
- 조건: [LICENSE](https://github.com/ringhyacinth/Star-Office-UI/blob/master/LICENSE)

Flask/Phaser 기반으로 상태를 공간에 대응시키는 사례다. OpenClaw 중심이며 외부 상태 API 연결과 Codex native 세션 제어는 구별해야 한다. 숲속 사무실처럼 풍부한 분위기는 moodboard로 유용하다. **코드는 MIT이지만 그림 자산은 비상업 학습·데모 용도로 제한**한다고 명시하므로 상업적 제품용 아트 기반으로 그대로 가져오지 않는다. [R8]

### 3.9 화면 뒤의 운영 구조 참고

| 저장소 | 읽을 부분 | 적용할 아이디어 | 현재 상태에서의 해석 |
|---|---|---|---|
| [openai/symphony](https://github.com/openai/symphony) | `SPEC.md`, `WORKFLOW.md` | 작업 후보, 동시 실행 한도, 작업별 공간, 재시도, 상태 재확인 | preview이며 완성된 사무실 UI가 아님 |
| [paperclipai/paperclip](https://github.com/paperclipai/paperclip) | `docs/start/architecture.md`, `packages/adapters/codex-local/` | 담당자, 작업 checkout, 실행 어댑터, 예산·검토 | 조직 운영 구조의 참고 |
| [BloopAI/vibe-kanban](https://github.com/BloopAI/vibe-kanban) | 작업/세션/변경 diff/preview UI | 에이전트의 결과를 검토하는 화면 | 회사 종료 후 커뮤니티 유지보수 전환 공지 확인 |

Symphony의 workspace는 강한 OS 격리를 자동 보장하지 않는다. Paperclip의 모든 배포 방식도 동일한 실행 경계를 갖는다고 가정하지 않는다. Vibe Kanban 제작사는 2026-04-10 운영 종료를 발표했고, 로컬 workspace의 계속 동작과 커뮤니티 유지보수 방향을 설명했다. 이 자료는 UI 참고 가치와 신규 도입의 유지보수 판단을 함께 보여준다. [R9] [R10] [R11]

### 3.10 추가로 볼 만한 시각 자료

- [ClawProwl](https://github.com/clawprowl/clawprowl): 2D/3D 뷰와 패널 분리 참고. gateway에 붙는 프론트이므로 독립 Codex runner로 소개하지 않는다. 인증 관련 예제 설정은 재설계 대상으로 본다. [R12]
- [ajsahni/agents-office](https://github.com/ajsahni/agents-office): 3D pod·배치 참고. 비상업 조건과 추가 재사용 제한이 있으므로 다른 Codex 제품의 fork 기반으로 추천하지 않는다. [R13]

## 4. Codex 연결 전략

### 4.1 기존 Codex 작업을 그대로 보여주는 관찰 모드

공식 Hooks를 이용하면 세션·도구·하위 에이전트·입력 대기 등의 신호를 받을 수 있다. 정확한 지원 여부는 설치한 버전과 실행 위치에 따라 확인해야 한다. 로컬 실행과 Work Cloud/dots의 로컬 도구 접근은 같은 조건이 아니다. 공식 설명에서는 cloud/dots의 local command/plugin hook 지원에 제한이 있다. [O1] [O2]

제안 흐름은 **짧은 hook → 로컬 spool/IPC → collector → 정규화 → UI**다. 장시간 네트워크 전송을 hook 안에서 수행하지 않는다. 모니터의 장애 때문에 실제 Codex 작업이 멈추지 않도록 읽기 전용 수집기로 설계한다. hook 신뢰 검토는 Codex가 요구하는 절차를 따른다.

`session_id`만으로 모든 캐릭터를 구별하지 않는다. 부모 세션·하위 에이전트·turn·도구 실행을 각각 식별한다. 기록 형식에 의존하는 파서는 fallback으로 격리하고, 공식 이벤트가 없는 필드를 확정 정보로 보여주지 않는다. 자세한 데이터 계약은 별도 구현 명세에 있다.

### 4.2 사무실이 Codex를 직접 실행하는 모드

| 경로 | 맞는 용도 | 주의점 |
|---|---|---|
| `codex exec --json` | 정해진 작업의 시작·출력 수집 | UI 대화·실시간 승인 중심의 인터페이스와 구별 |
| TypeScript Codex SDK | Node에서 작업 시작·스트리밍·재개 | CLI subprocess/JSONL 중심이며 app-server client와 동일하지 않음 |
| 직접 `codex app-server` | thread·turn·중단·승인·이벤트를 갖춘 커스텀 클라이언트 | 현재 공식 문서상 명령/transport의 실험적 상태 확인 필요 |
| Python Codex SDK | Python에서 app-server를 감싼 SDK 사용 | stable 배포와 내부 protocol 성숙도는 별도 범위; 승인 UI를 자동 제공한다고 가정하지 않음 |

현재 공식 문서는 `codex mcp-server` 제거를 안내한다. 과거의 “Codex를 MCP 서버로 띄우고 다른 에이전트가 호출”하는 튜토리얼을 신규 설계에 그대로 적용하지 않는다. Codex가 외부 MCP 서버를 도구로 쓰는 기능은 별개다. [O3] [O4] [O5]

### 4.3 기존 GUI 세션과의 연결 범위

세션 ID를 아는 것, 이력을 읽는 것, 현재 실행 중인 세션의 이벤트를 구독하는 것, 그 세션을 제어하는 것은 다른 능력이다. 같은 공개 listener와 권한 아래에서 shared server를 쓰는 구조는 가능하지만, 새 app-server 프로세스가 임의 데스크톱 앱 내부 실행기를 자동 제어한다고 가정하면 안 된다. 구현 전 버전·실행 위치·서버 공유 구조를 확인한다. [O4] [O6]

### 4.4 구독·API·비용의 구별

캐릭터 수와 과금 단위는 같지 않다. 비용은 실제 모델 호출, 입력·출력, 도구, 실행 환경과 인증 경로에 영향을 받는다. 로컬 Codex의 계정 인증을 사용한다고 모든 별도 API 호출이 구독에 포함되는 것은 아니다. 이 보고서는 특정 플랜의 사용량·모델 권한·월 비용을 단정하지 않는다. 모델 이름은 계정에서 실제 사용 가능한 목록에 맞추고, 표시된 목록을 무조건적인 실행 권한으로 해석하지 않는다. [O7]

관찰 UI의 캐릭터 이동에는 LLM 호출이 필요 없다. 상태 요약을 매 프레임 생성하지 않고, 큰 업무 전환이나 사용자 요청에만 선택적으로 사용한다. 화면을 열어 놓기만 했을 때 추가 추론이 발생하지 않는 구조를 기본 목표로 둔다.

## 5. 권장 시스템 구조

아래는 본 보고서의 구현 제안이다.

```mermaid
flowchart TD
  UI["사무실 · 작업 보드 · 상세 패널"] -->|"작업 / 중단 / 승인"| API["로컬 API"]
  API --> CTRL["실행 관리와 작업 배정"]
  CTRL --> ADP["Codex 어댑터"]
  ADP --> RUN["Codex 런타임과 작업 공간"]
  RUN -->|"관측 이벤트"| NORM["정규화와 상태 계산"]
  HOOK["기존 로컬 Codex의 hook"] --> NORM
  NORM --> DB["이벤트 기록 · 현재 스냅샷"]
  DB -->|"SSE / snapshot"| UI
  CTRL --> DB
```

### 5.1 기술 선택

| 계층 | 기본 제안 | 선택 이유 |
|---|---|---|
| 제품 UI | React + TypeScript + MUI | 기존 경험 활용, 읽기 쉬운 폼/표/대화상자 |
| 작은 사무실 초기판 | Canvas 2D 또는 SVG | 작은 고정 사무실을 빠르게 구현 |
| 확장된 2D 사무실 | PixiJS | sprite, scene, texture, render loop 분리 |
| 게임 기능이 많은 2D | Phaser | 장면·카메라·타일맵 등 게임 프레임워크 활용 |
| 진짜 3D | Three.js, React를 쓰면 R3F 검토 | 3D 모델·카메라·lighting이 목표일 때 |
| 로컬 bridge | Node.js + TypeScript | 프로세스 I/O와 프론트 타입 공유 |
| 저장 | SQLite | 개인용 단일 호스트 초기 규모에 적합 |
| 상태 전달 | SSE + 일반 HTTP command | 단방향 관측 스트림과 명령 분리 |
| 터미널 추가 | xterm.js + 별도 WebSocket | 인터랙티브 터미널이 실제 필요한 경우 |
| 배포 | localhost 웹앱 → 필요하면 데스크톱 shell | 초기에는 포장보다 관측 정확도에 집중 |

이 기술 선택은 성능 벤치마크의 결론이 아니다. PixiJS의 render loop, Phaser의 2D 범위는 공식 자료에서 확인했다. R3F는 Three.js 기반 React 렌더러 선택지로 검토하며, 패키지 버전은 구현 시 확인한다. [T1] [T2] [T3]

기존 Spring Boot 서비스와 연결한다면 Spring은 프로젝트·사용자·업무 데이터를 맡고, 로컬 Node bridge가 사용자 머신의 Codex 프로세스를 다루는 구조로 시작할 수 있다. 사무실 한 개를 위해 Java/Python/Node/Redis를 모두 새로 도입할 필요는 없다. 사용자가 이미 운영하는 인프라가 있는 경우에만 그 경계를 활용한다.

### 5.2 UI 프레임과 에이전트 이벤트의 속도를 분리

실행 이벤트는 불규칙하게 온다. 캐릭터 보행은 화면 frame에 맞춰 보간한다. React state를 매 frame 바꿔 전체 작업 목록을 다시 렌더링하지 않는다. 업무 상태는 event reducer가 갱신하고, 장면 엔진은 그 상태를 읽어 sprite의 위치·포즈만 바꾼다.

예를 들어 파일 편집이 시작되면 상태 저장소는 `editing`을 기록한다. 화면 캐릭터가 책상까지 0.8초 이동하는 동안 실제 편집은 계속된다. 이동 완료가 편집 시작의 전제 조건이 되어서는 안 된다.

### 5.3 세 가지 상태를 나누기

| 상태 계층 | 예시 | 의미 |
|---|---|---|
| 실제 실행 | `running`, `awaiting_approval`, `failed` | 런타임이 보고한 사실 |
| 업무 단계 | `ready`, `implementing`, `review`, `done` | 작업 관리자가 결정한 단계 |
| 장면 표현 | `walking`, `typing`, `sitting` | 시각적 표현 |

`walking`은 실제 업무가 아니다. `turn completed`는 업무 검증 완료가 아니다. `도구 실행 성공`은 전체 작업 성공이 아니다. 이 구분을 유지해야 사무실이 믿을 만한 운영 화면이 된다.

## 6. 이벤트를 공간과 동작으로 바꾸는 규칙

| 관측 근거 | 화면 문구 | 캐릭터/공간 표현 | 조작 |
|---|---|---|---|
| 작업 할당·실행 시작 | 작업 시작 | 배정된 책상 강조 | 상세 보기 |
| 파일 읽기/search 도구 | 자료 확인 중 | 모니터/자료 표시 | 근거 파일 보기 |
| 파일 변경 이벤트 | 파일 수정 중 | 타이핑 포즈 | 변경 diff |
| 명령 실행 | 명령 실행 중 | 터미널 표시 | 실행 명령/출력 |
| 테스트 명령과 결과 확인 | 테스트 중 / 통과 / 실패 | QA 구역 표시 | 테스트 증거 |
| 명시적 승인 요청 | 승인 필요 | 고정된 황색 명찰 | 해당 요청 검토 |
| 사용자 질문 | 답변 필요 | 질문 표시 | 답변 입력 |
| 의존 작업 미완료 | 선행 작업 대기 | 대기 상태 | 의존 작업 보기 |
| 검토 요청 | 검토 대기 | 검토 책상으로 연결선 | diff 검토 |
| 검증과 통합 완료 | 완료 | 짧은 완료 표시 | 결과 열기 |
| 연결 단절/오래된 상태 | 연결 확인 중 | 흐린 외곽선 + 시각 | 재연결/진단 |

색만으로 상태를 구별하지 않는다. 문구·아이콘·정지/움직임을 함께 사용한다. 테스트라는 판정은 명령 이름 추측만으로 확정하지 말고, 실행 context와 반환 결과를 함께 연결한다. 일반 shell 실행을 무조건 테스트나 배포로 표시하지 않는다.

### 상태 신뢰도

- **관측됨**: 공식 이벤트나 정상 응답이 있음.
- **추정됨**: 기록 내용이나 tool 이름으로 분류함.
- **마지막 확인 상태**: 연결은 끊겼고 과거 정보만 남음.
- **시뮬레이션**: 디자인 예시 또는 재생된 모의 이벤트.

데이터에서는 증거 수준과 최신성을 별도 축으로 보존한다. `evidence`는 `observed`·`derived`·`simulated`의 세 가지이고, 마지막 확인 여부는 `freshness`와 `lastObservedAt`에 기록한다. 과거에 공식 이벤트로 관측한 상태도 연결이 끊기면 오래된 정보가 될 수 있기 때문이다. 사용자는 상태에 마우스를 올려야만 알 수 있는 것이 아니라, 연결이 나쁘거나 정보가 불확실할 때 직접 볼 수 있어야 한다.

## 7. 멀티 에이전트의 업무 운영 설계

### 7.1 처음에는 3~4개 역할, 실제 동시 작업은 작게

| 역할 | 책임 | 기본 권한·완료 산출물 |
|---|---|---|
| 리드 | 목표 정리, 작업 분해, 담당 배정, 결과 통합 | 계획, 작업 계약, 통합 판단 |
| 프론트 개발 | 지정된 UI 범위 구현 | 해당 worktree의 diff와 확인 결과 |
| 백엔드 개발 | 합의된 API 범위 구현 | 계약과 구현 결과 |
| 검토자 | 변경 코드·증거 점검 | 검토 결과와 수정 요청 |

위 역할은 제안 템플릿이다. 캐릭터는 네 명이어도 항상 네 개 추론 세션이 돌아갈 필요는 없다. 대기 중인 검토자는 LLM을 계속 깨우지 않는다. 초기 전역 동시 실행 한도는 2개 정도로 시작하고 사용량·CPU·파일 충돌 양상을 보고 늘린다. 이것은 플랫폼 한도가 아니라 운영 초기값 제안이다.

### 7.2 작업 계약

모든 작업에는 목표, 입력, 담당 역할, 선행 작업, 수정 가능 범위, 산출물, 검증 방법, 종료 조건, 재시도 정책이 있어야 한다. “프론트 담당이니까 UI 잘 만들어”만으로 배정하면 다른 작업의 경계와 완료 판단을 공유하기 어렵다.

예시: `Hero 가독성 개선` 작업은 `src/features/hero/**` 범위를 맡고, 1440/390 폭에서 제목과 버튼이 잘리거나 겹치지 않는지 확인하며, 변경 diff와 화면 증거를 남긴다. 공용 theme 수정은 별도 작업으로 분리하거나 리드와 합의한다.

### 7.3 병렬화 경계

API 계약을 먼저 정한 뒤 프론트와 백엔드를 병렬화한다. 같은 전역 CSS·lockfile·schema migration을 서로 다른 작업에서 자유롭게 수정하도록 두지 않는다. 변경 범위를 claim하더라도 이는 조정 규칙일 수 있으며, OS가 강제하는 권한과 동일하지 않다.

Git worktree는 파일 작업 공간 충돌을 줄이는 수단이다. 프로세스의 파일·네트워크 권한을 제한하는 sandbox는 별도로 설정한다. 작업 완료 후 자동으로 합치는 대신 검토와 통합 순서를 둔다. 여러 작업의 결과를 합친 상태에서 확인할 항목도 정한다.

### 7.4 에이전트끼리 대화시키는 방법

일반 채팅처럼 무한 토론시키기보다 작업 메시지 유형을 정한다. `question`, `handoff`, `review_request`, `review_result`, `blocked`, `decision` 정도면 초기에는 충분하다. 메시지는 sender/recipient/task/correlation ID와 함께 기록하고, 필요할 때만 해당 실행을 깨운다.

사무실에서 두 캐릭터 사이에 선이나 짧은 봉투 애니메이션을 보여주려면 실제 handoff/message 기록이 있어야 한다. 회의실에 모인 그림만으로 실제 모델 협의를 수행했다고 표시하면 안 된다. 대화 Markdown 파일은 사람이 읽는 출력물로 생성할 수 있지만, 동시 실행·중복 전달·처리 여부의 기준은 DB/queue에 둔다.

### 7.5 완료·재시도·중단

- `done`은 제출물과 검증 조건을 충족했을 때만 설정한다.
- 재시도는 네트워크·일시 오류와 코드 수정 필요를 구별한다.
- 이미 실행된 외부 작업을 확인하지 않고 같은 작업을 재실행하지 않는다.
- 작업 취소는 화면만 바꾸지 않고 실행기 중단 요청과 종료 확인으로 연결한다.
- 리드·하위 에이전트·외부 runner가 각각 팀을 생성할 때 전체 동시 실행 수가 곱으로 늘지 않게 관리한다.
- 애플리케이션 재시작 후 실행 중이었던 작업은 곧바로 완료/실패로 단정하지 말고 재확인한다.

## 8. 세 가지 시각 방향

동봉 시안의 캐릭터·업무·이벤트는 설명용이다. 실제 연결 화면으로 오해하지 않도록 표시했다.

### A. 픽셀 스튜디오

**목표**: 계속 열어 두고 싶은 작은 작업실.

나무 바닥, 작은 책상, 식물, 서가를 사용한다. 사람 한 명이 책상 한 개와 연결되고, 대기·승인·완료는 말풍선과 작은 표식으로 표현한다. 장면은 픽셀 스타일로 구성하되 업무명·상태·수치에는 일반 산세리프를 사용한다.

공간은 회의실 하나와 작업 책상 4~6개 정도로 시작한다. 지도 중앙을 가구로 가득 채우지 않고 이동 통로와 이름표 여백을 확보한다. 주요 참고는 Pixel Agents와 Star Office UI의 공간 구성이다. 자산을 그대로 복사한다는 의미는 아니다.

**적합한 경우**: 개인용, 현재 Codex 옆에 계속 켜 놓는 관찰 화면, 재미와 애착이 중요한 제품.

### B. 업무 중심 오피스 — 권장 방향

**목표**: 사무실의 재미를 유지하면서 결과·막힘·승인을 빨리 파악.

흰색 또는 밝은 중립색 제품 UI, 검정에 가까운 본문, 파란색 선택 강조를 사용한다. 중앙은 사무실, 오른쪽은 현재 선택한 에이전트, 아래는 시간순 이벤트를 배치한다. 사무실·작업 보드·변경 결과가 같은 작업 ID를 사용한다.

첫 화면에서 “지금 내 판단이 필요한 작업”을 상단에서 찾을 수 있어야 한다. 캐릭터를 찾거나 줌을 당기지 않아도 승인 목록을 열 수 있게 한다. 주요 참고는 Claw-Empire의 업무 구획, AgentRoom의 상세 패널, 일반 개발 도구의 diff 검토 흐름이다.

**적합한 경우**: 실제 개발 업무, 장시간 사용, 여러 작업 확인, 사용자에게 가장 권장하는 초기 제품.

### C. 공간형 관제실

**목표**: 건물·부서·프로젝트를 공간적으로 탐색하는 경험.

고정된 등각 또는 사선 시점으로 책상 군집을 배치한다. 실제 3D로 확장한다면 orthographic camera를 우선 검토하고, 이름표와 주요 조작은 DOM overlay로 유지한다. prototype은 같은 정보 구조를 2.5D로 확인할 수 있다.

복잡한 광원·강한 blur·과도한 bloom보다 책상과 명찰의 구분을 우선한다. 공간에서 이동하지 않아도 목록에서 작업을 선택할 수 있게 한다. 저사양·모바일을 위한 목록/2D 화면을 함께 제공한다.

**적합한 경우**: 브랜드 경험, 전시·데모, 제품 차별화가 우선이며 3D 유지보수 비용을 감당할 수 있는 경우.

## 9. 화면 제작 명세

아래 수치는 구현 시작을 위한 권장값이다. 특정 레포지토리의 수치를 재현한 것이 아니다.

### 9.1 데스크톱 구조

| 영역 | 초기값 | 내용 |
|---|---:|---|
| 상단 바 | 높이 64px | 프로젝트, 실행 위치, 연결 상태, 주의 필요 수 |
| 왼쪽 내비게이션 | 208~224px | 사무실, 작업, 변경 결과, 기록, 설정 |
| 중앙 사무실 | 남는 너비 | 현재 작업 배치, 선택 상태, 제한된 상태 라벨 |
| 오른쪽 상세 | 336~384px | 담당 작업, 실제 활동, branch, 승인, 결과 |
| 아래 활동 목록 | 144~192px 또는 접기 | 시각·담당·동작·결과 |
| 주요 여백 | 16/24/32px | 조작과 읽기 영역 분리 |

1440px에서는 중앙 사무실과 상세가 모두 읽혀야 한다. 1200px 이하에서는 내비게이션을 줄이거나 상세를 drawer로 전환한다. 768px 이하에서는 목록을 기본으로 제공하고 지도는 선택 기능으로 둔다. 전체 데스크톱 화면을 비율만 줄여 모바일에 맞추지 않는다.

### 9.2 타이포그래피

- 한국어 UI: Pretendard를 우선 후보로 두고 시스템 산세리프 fallback을 제공.
- 본문 15~16px, 설명 13~14px, 주요 제목 20~24px.
- 버튼·업무명 14~16px, 본문 line-height 1.45~1.6.
- 명령·파일 경로·로그는 별도 mono font. 긴 경로는 줄바꿈/축약과 전체 보기 제공.
- 픽셀 글꼴은 간판·장식 제목 정도로 제한하고 긴 한국어 문장에는 사용하지 않음.
- 문구가 줄어들어도 의미가 보존되게 “일하는 중”보다 “Hero.tsx 수정”처럼 구체적인 활동을 표시.

### 9.3 색상과 상태 토큰

| 용도 | 밝은 테마 제안 | 사용 방식 |
|---|---|---|
| 기본 배경 | `#F5F7FB` | 제품 바탕 |
| 패널 | `#FFFFFF` | 상세·작업 카드 |
| 본문 | `#182230` | 주요 텍스트 |
| 보조 본문 | `#526173` | 시각·설명 |
| 구분선 | `#DDE4EE` | 낮은 강도의 영역 구분 |
| 브랜드/선택 | `#509BF8` | 선택 링·포커스·장식 강조 |
| 작은 링크/진한 파란 버튼 | `#1D62B5` | 대비를 확보할 영역 |
| 작업 중 | `#2563EB` | 상태 아이콘 + 문구 |
| 승인/입력 필요 | `#A16207` | 황색 배경 위 진한 문구 |
| 완료 | `#16734B` | 완료 아이콘 + 문구 |
| 실패 | `#B42318` | 실패 이유와 재시도 조작 |
| 연결 미확인 | `#667085` | 마지막 확인 시각과 함께 |

`#509BF8` 위 흰색 작은 텍스트를 모든 버튼의 기본값으로 쓰지 않는다. 구현 시 실제 색 조합의 대비를 계산한다. 선택 색, 역할 색, 실행 상태 색을 한 색상 변수로 섞지 않는다. 어두운 테마는 동일한 의미 토큰을 별도 팔레트로 조정한다.

### 9.4 공간의 의미

| 공간 | 업무상 의미 | 주의할 점 |
|---|---|---|
| 프로젝트 층 | 저장소/프로젝트 | 매번 작업 이름에 따라 층을 생성하지 않음 |
| 개인 책상 | 에이전트 역할/현재 배정 | 안정된 위치로 사용자가 기억할 수 있게 |
| 자료 구역 | 조사·읽기 | 실제 활동으로 확인된 경우에만 상태 반영 |
| 검증 구역 | 테스트·검토 | 일반 shell과 테스트를 구별 |
| 대기 구역 | 작업이 없는 캐릭터 | 승인 대기나 오류를 휴식과 혼동하지 않음 |
| 회의 테이블 | 실제 검토·handoff | 장식 모임이면 업무 이벤트로 기록하지 않음 |

캐릭터의 위치를 모든 도구 호출마다 바꾸면 산만해진다. 큰 단계 전환에서만 이동시키고, 짧은 읽기·편집 전환은 책상 위 표식과 애니메이션만 바꾼다.

### 9.5 에이전트 상세 패널

이름과 역할, 상태 문구, 현재 작업명, 마지막 확인 시각이 위에 온다. 그 아래에 현재 도구/파일, 변경 파일, 검증 결과, 요청/답변, 관련 작업을 배치한다. 모델명·토큰 사용량·session ID 등은 펼칠 수 있는 기술 상세에 둔다.

승인 요청은 대상 명령/파일·실행 위치·요청한 이유·허용 범위를 명확히 보여준다. 작업 승인과 도구 실행 권한 승인을 구별한다. 처리한 요청에 다시 응답하지 못하도록 만료/중복 상태를 반영한다. 관찰 모드에서 제어가 불가능하면 “Codex에서 확인”처럼 실제 가능한 행동을 안내한다.

### 9.6 작업 카드

카드에는 작업명, 담당, 단계, 선행 작업, 마지막 변화, 결과 링크를 보여준다. 구현 중·검토 대기·검증 완료를 구별한다. 진행률이 계산될 근거가 없다면 임의의 73% 같은 값을 표시하지 않는다. 수치가 필요하면 “완료 2 / 전체 5개 작업”처럼 분모가 확정된 정보를 사용한다.

## 10. 픽셀 렌더러 구현

### 10.1 자산·좌표 체계

초기 가정으로 16×16 타일, 24×14 타일의 장면을 사용할 수 있다. 기본 그림 크기는 384×224이고 큰 화면에서 2배·3배 정수 확대한다. 이는 제안값이며 원하는 아트 해상도에 맞게 조정한다. 화면 라벨은 별도 DOM에 두어 작은 장면에서도 읽히게 한다.

바닥, 벽 뒤쪽, 가구 아래쪽, 캐릭터, 가구 앞쪽, 선택 표식, DOM label을 분리한다. 캐릭터의 발 위치를 기준점으로 삼고 깊이 정렬을 적용한다. 책상의 앞면을 별도 occluder로 분리하면 앉은 사람이 책상을 뚫고 보이는 문제를 줄일 수 있다. 실제 Pixel Agents의 renderer도 위치를 이용한 정렬 구조를 확인할 수 있다. [R4-code]

### 10.2 필요한 최소 자산

| 종류 | 초기 범위 제안 | 구성 |
|---|---:|---|
| 캐릭터 | 4명 | 피부·머리·옷/소품 차이 |
| 기본 방향 | 4방향 | 전/후/좌/우 |
| idle | 방향별 1~2 frame | 약한 자세 변화 |
| walk | 방향별 4 frame | 같은 발 기준점 |
| work | 2~4 frame | 앉기·타이핑 |
| 책상/의자/모니터 | 각 2종 이내 | 과한 변형 대신 일관된 scale |
| 공간 장식 | 6~10종 | 서가·식물·램프·소파 |
| 상태 표식 | 6~8종 | 앱 아이콘 체계와 일치 |

sprite sheet에는 frame 크기, 이름, origin, 방향, 길이, loop 여부를 metadata로 둔다. 아트가 바뀌어도 업무 상태 코드가 달라지지 않도록 `editing → work/typing` 같은 매핑을 별도 관리한다.

### 10.3 경로와 좌석

가구의 시각 영역과 충돌 영역은 다를 수 있다. 책상은 화면상 넓어도 실제 이동 금지 영역은 바닥 점유 범위로 지정한다. walkable grid, door, seat anchor, interaction point를 맵에 정의한다.

작은 맵은 waypoint만으로 시작할 수 있다. 벽과 가구 배치 편집이 들어가면 A* 등을 검토한다. 좌석에는 reservation을 두어 여러 캐릭터가 같은 의자에 앉지 않도록 한다. 경로가 없어도 작업 실행을 멈추지 않고 캐릭터 표현만 대체한다.

### 10.4 애니메이션 정책

작업 시작과 상태 변화는 짧고 명확하게, 장식은 낮은 강도로 표현한다. 한 도구 호출에 여러 번 이동하지 않도록 0.5~1초의 표시 안정화 구간을 검토한다. 그러나 승인·오류·종료는 시각적 대기 없이 즉시 반영한다. 이 시간은 초기 디자인 제안값으로 실제 데이터에서 조정한다.

음향은 기본 끄기로 시작하고 승인 요청·완료 정도만 opt-in으로 제공한다. reduced motion에서는 위치 전환을 즉시 반영하고, 상태 문구를 유지한다. 화면이 가려졌을 때 render loop를 줄여도 실행 이벤트는 잃지 않아야 한다.

## 11. 자산과 제작 도구

| 자료 | 쓸모 | 확인한 조건/주의 |
|---|---|---|
| [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) | 3D 가구와 실내 장면 | 공식 페이지 CC0 |
| [LimeZu Modern Office](https://limezu.itch.io/modernoffice) | 정돈된 픽셀 사무실 타일 | 상업 사용 가능, 원본 재배포 금지·크레딧 요구; 캐릭터는 별도 팩 |
| [2D Pig Pixel Office](https://2dpig.itch.io/pixel-office) | 작은 픽셀 사무실 | 사용 전 해당 배포본 조건 확인; Tower 자산 출처도 참고 |
| [Tiled](https://www.mapeditor.org/) | 타일·객체 기반 맵 편집 | 개발자가 읽는 맵 형식과 좌석 metadata를 함께 정의 |
| [LDtk](https://ldtk.io/docs/) | 레벨과 entity 데이터 편집 | JSON export와 런타임 importer 경계 설계 |

Kenney와 LimeZu의 조건은 제작자 페이지에서 확인했다. 일반적인 라이선스 이름만 보고 다른 저장소의 그림까지 동일 조건이라고 가정하지 않는다. [A1] [A2] [T4]

생성형 이미지는 moodboard, 배경 아이디어, 캐릭터 외형 탐색에 활용할 수 있다. 실제 이동용 sprite sheet는 같은 크기·같은 발 위치·연속 frame이 필요하므로 별도 정리가 필요하다. 레퍼런스 screenshot 전체를 게임 배경으로 사용하면 가구 편집·가림·클릭 영역이 불안정해진다. 배경·가구·캐릭터·상태 아이콘을 독립 자산으로 만든다.

공개 Git 저장소에는 재배포 가능한 자산만 넣는다. 유료 원본 자산은 별도 설치 안내, manifest, 필요한 파일 목록과 검증 절차로 관리할 수 있다. 아트 목록에 출처·작성자·라이선스·수정 여부를 함께 기록한다.

## 12. 운영과 사용성에서 빠뜨리기 쉬운 부분

### 12.1 연결 품질

“에이전트가 조용하다”와 “bridge가 끊겼다”를 구별한다. 마지막 agent event 시각과 transport heartbeat 시각을 따로 저장한다. 장시간 모델 응답이 없다는 이유만으로 idle로 바꾸지 않는다. 알 수 없는 신규 이벤트는 raw 기록을 보존하고 adapter 진단에서 확인할 수 있게 한다.

### 12.2 개인정보와 실행 경계

브라우저는 로컬 Codex를 직접 실행할 수 없으므로 bridge가 필요하다. bridge에는 허용된 작업 디렉터리와 검증된 명령 계약을 둔다. UI를 조작하는 요청은 임의 shell 문자열을 그대로 실행시키는 API가 되어서는 안 된다.

인증 정보는 provider runtime이나 안전한 저장 위치에 두고, 사무실 JSON/state/log에 복사하지 않는다. 원격 접근이 필요하면 사용자별 인증·접근 범위·연결 보호를 설계한다. 코드·경로·도구 결과를 UI에 출력할 때는 신뢰할 수 없는 문자열로 다루고 HTML을 그대로 실행하지 않는다.

### 12.3 비용과 효율

대기 중인 NPC는 계산 비용이 없는 화면 객체여도 된다. 상태 알림을 만들기 위한 별도 모델 호출을 매번 하지 않는다. reviewer를 항상 켜 두지 않고 변경 제출 시 실행한다. 같은 증거를 리드/검토자 모두에게 과도하게 재전송하지 않는다. 결과 summary와 근거 artifact reference를 공유한다.

운영 지표는 토큰 수만 보지 말고 작업 완료까지 걸린 시간, 사용자 대기 시간, 재시도 횟수, 승인 지연, 검증 실패/재수정, 실제 결과의 품질을 함께 본다. 정확한 비용을 계산할 정보가 없다면 추정치라는 표시를 유지한다.

### 12.4 사용자가 쉽게 오해하는 표현

| 피할 표현 | 권장 표현 |
|---|---|
| 캐릭터가 생각을 보여 줌 | 실행 단계와 공개 활동을 보여 줌 |
| 회의실에 모였으므로 AI들이 협업함 | 실제 메시지/검토 이벤트를 시각화함 |
| 4명 직원이므로 4개 유료 계정 필요 | 실제 실행·인증·모델 호출에 따라 달라짐 |
| worktree이므로 안전하게 격리됨 | 파일 작업 공간 분리와 실행 권한을 별도로 관리 |
| 응답이 끝났으므로 작업 완료 | 결과 제출 후 검증·검토 상태를 확인 |
| API error가 없으므로 승인됨 | 해당 request ID와 결정 결과를 확인 |
| 전체가 local-first이므로 외부로 데이터가 안 감 | UI/저장은 로컬이어도 모델·도구 요청의 전송 경로는 별도 |

## 13. 구현 순서와 완료 기준

일정 대신 각 단계의 종료 조건을 먼저 정한다. 아래 기간은 React/Node에 익숙한 개발자 한 명이 AI 보조를 받는 경우의 거친 계획 범위이며 보장이 아니다.

| 단계 | 범위 | 완료 기준 | 거친 작업량 |
|---|---|---|---|
| 0 | 원하는 모드·현재 Codex 버전·실행 위치 확인 | 관찰/제어 가능 범위와 제한 문서화 | 반나절~1일 |
| 1 | 모의 이벤트 + 사무실/상세 패널 | 같은 데이터로 지도·목록·상태가 일치 | 1~3일 |
| 2 | 실제 Codex 한 세션 관찰 | 편집·도구·질문·종료·단절이 구분됨 | 2~4일 |
| 3 | 기록·재연결·재생 | 새로고침과 bridge 재시작 시 상태 설명 가능 | 2~4일 |
| 4 | managed runner와 승인 | 실행·질문·중단·승인 결과가 실제 runtime과 일치 | 3~7일 |
| 5 | 제한된 병렬 작업과 worktree | 충돌·의존성·검증·통합까지 샘플 작업 완료 | 3~7일 |
| 6 | 가구 편집·추가 테마·데스크톱 포장 | 업무 정확도를 유지하면서 확장 | 목표에 따라 별도 |

버전·권한·기존 session 공유 같은 통합 위험이 크면 위 기간보다 늘어날 수 있다. 처음부터 다층 건물·펫·날씨·3D·다중 provider를 모두 넣지 않는 것이 범위 관리에 도움이 된다.

### 최소 출시 범위 제안

한 프로젝트, 네 개 역할 표시, 실제 동시 실행 두 개 이하, 단일 사무실, 작업 목록, 선택 상세, 승인/질문 목록, 변경 결과, 로컬 저장, 연결 상태와 재연결. 가구 editor와 3D는 기본 관측·제어가 검증된 다음으로 둔다.

### 필수로 직접 확인할 시나리오

1. 파일 편집 중 캐릭터와 상세가 같은 상태인지.
2. 검증 실패가 완료로 표시되지 않는지.
3. 승인 대기와 단순 입력 대기가 구분되는지.
4. 모니터가 꺼져도 Codex의 원래 작업이 계속되는지.
5. 네트워크/프로세스가 끊겼을 때 오래된 상태를 알려 주는지.
6. 앱을 다시 열어도 같은 agent가 새 사람으로 중복 표시되지 않는지.
7. 중단이 UI 표시만 바꾸는 것이 아니라 실제 실행기에 전달되는지.
8. 검토자가 확인한 정확한 변경 버전과 통합된 버전이 연결되는지.
9. 작은 화면·키보드·reduced motion에서도 주요 동작을 수행할 수 있는지.

## 14. Codex에게 전달할 핵심 지시

별도 `CODEX_OFFICE_IMPLEMENTATION_SPEC.md`를 우선 읽게 하고 다음 요청을 함께 전달하면 된다.

> 기존 Codex 작업을 관찰하는 2D 가상 사무실부터 구현한다. 먼저 설치된 Codex의 버전·실행 위치·공식 hook/SDK/app-server 지원 범위를 확인한다. 모의 이벤트와 실제 이벤트를 명확히 구별하고, 실행 상태·업무 단계·캐릭터 동작을 별도 모델로 관리한다. React/TypeScript/MUI와 작은 2D 장면을 사용한다. 캐릭터보다 작업명·승인·결과의 가독성을 우선한다. 버전별 raw protocol을 adapter 안에 격리하고, 이벤트 저장·snapshot·재연결·중복 처리를 만든다. managed runner는 다음 단계에서 추가한다. 임의 전권 플래그를 기본값으로 복사하지 않고, 기존 프로젝트의 권한 설정과 지침을 준수한다. 각 단계는 실제 관측 가능한 종료 조건을 충족한 뒤 확장한다.

사용자의 새 프로젝트는 Yarn을 사용할 수 있다. 다만 참고 레포지토리 자체를 fork한다면 기존 package manager와 lockfile을 우선 유지하고, 도구 변경은 별도 작업으로 다룬다.

## 15. 최종 선택 가이드

- **“지금 쓰는 Codex가 사무실에서 움직이면 된다”**: 관찰 모드 + Tower의 관측 구조 + Pixel/SVG 렌더러 참고.
- **“사무실에서 Codex에게 일을 시키고 승인하고 싶다”**: managed runner + app-server/SDK 경계 + My Virtual Office adapter 참고.
- **“여러 직원에게 일을 나누고 결과를 받는 회사를 만들겠다”**: 실행형 위에 작업 계약·의존성·검증·통합 추가. Claw-Empire/Paperclip/Symphony 참고.
- **“3D로 걷고 대화하는 경험이 중요하다”**: Agent Office의 장면·터미널 흐름을 참고하되 일반 업무 패널과 2D fallback을 함께 설계.

사용자에게 권장하는 첫 형태는 **업무 중심 오피스**다. 사무실은 실제 작업을 이해하는 데 도움을 주고, 결과와 판단은 읽기 쉬운 패널에서 다룬다. 이후 관찰 → 제어 → 작업 배분 → 시각 확장 순서로 발전시키면 원하는 경험과 실행 신뢰도를 함께 확보할 수 있다.

## 16. 출처 목록

### 공개 저장소와 구현 근거

- [R1] [Agents Office Tower](https://github.com/Kundara/AgentsOfficeTower), [Codex adapter](https://github.com/Kundara/AgentsOfficeTower/blob/master/packages/core/src/adapters/codex-local.ts), [architecture](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/architecture.md), [asset references](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/references.md).
- [R2] [My Virtual Office](https://github.com/eliautobot/my-virtual-office), [Codex provider](https://github.com/eliautobot/my-virtual-office/blob/main/app/providers/codex.py), [LICENSE](https://github.com/eliautobot/my-virtual-office/blob/main/LICENSE).
- [R3] [Claw-Empire](https://github.com/GreenSheep01201/claw-empire), [Pixi runtime](https://github.com/GreenSheep01201/claw-empire/blob/main/src/components/office-view/useOfficePixiRuntime.ts).
- [R3-code] [Claw-Empire CLI argument builder](https://github.com/GreenSheep01201/claw-empire/blob/main/server/modules/workflow/core/cli-tools.ts).
- [R4] [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents).
- [R4-code] [Pixel Agents renderer](https://github.com/pixel-agents-hq/pixel-agents/blob/main/webview-ui/src/office/engine/renderer.ts).
- [R5] [Agent Office](https://github.com/AgentSystemLabs/agent-office), [agents](https://github.com/AgentSystemLabs/agent-office/blob/main/docs/agents.md), [implementation](https://github.com/AgentSystemLabs/agent-office/blob/main/docs/how-it-works.md).
- [R6] [Agent Virtual Office](https://github.com/KbWen/agent-virtual-office), [integrations](https://github.com/KbWen/agent-virtual-office/blob/main/docs/INTEGRATIONS.md).
- [R7] [AgentRoom](https://github.com/liuyixin-louis/agentroom).
- [R8] [Star Office UI](https://github.com/ringhyacinth/Star-Office-UI), [LICENSE](https://github.com/ringhyacinth/Star-Office-UI/blob/master/LICENSE).
- [R9] [Symphony](https://github.com/openai/symphony), [SPEC](https://github.com/openai/symphony/blob/main/SPEC.md).
- [R10] [Paperclip](https://github.com/paperclipai/paperclip), [architecture](https://github.com/paperclipai/paperclip/blob/master/docs/start/architecture.md).
- [R11] [Vibe Kanban](https://github.com/BloopAI/vibe-kanban), [Goodbye bloop, 2026-04-10](https://www.vibekanban.com/blog/shutdown).
- [R12] [ClawProwl](https://github.com/clawprowl/clawprowl).
- [R13] [Agents Office by ajsahni](https://github.com/ajsahni/agents-office), [LICENSE](https://github.com/ajsahni/agents-office/blob/main/LICENSE).

### 공식 Codex 자료

- [O1] [Hooks](https://learn.chatgpt.com/docs/hooks).
- [O2] [MCP 및 local/cloud 실행 범위](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).
- [O3] [Codex SDK](https://learn.chatgpt.com/docs/codex-sdk), [TypeScript SDK README](https://github.com/openai/codex/blob/main/sdk/typescript/README.md).
- [O4] [Codex App Server](https://learn.chatgpt.com/docs/app-server).
- [O5] [Codex MCP server removal](https://learn.chatgpt.com/docs/mcp-server).
- [O6] [Developer commands](https://learn.chatgpt.com/docs/developer-commands).
- [O7] [Codex app-server와 ChatGPT plan 인증 구성](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server), [preview limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations).

### 렌더링과 아트 자료

- [T1] [PixiJS render loop](https://pixijs.com/8.x/guides/concepts/render-loop).
- [T2] [Phaser overview](https://docs.phaser.io/phaser/getting-started/what-is-phaser).
- [T3] [React Three Fiber](https://github.com/pmndrs/react-three-fiber).
- [T4] [LDtk documentation](https://ldtk.io/docs/), [Tiled](https://www.mapeditor.org/).
- [A1] [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit).
- [A2] [LimeZu Modern Office](https://limezu.itch.io/modernoffice).

모든 링크는 조사 기준일에 확인한 공개 자료를 가리킨다. main/master 링크의 내용은 이후 바뀔 수 있으므로 구현을 시작할 때에는 선택한 release/commit을 고정하고 해당 버전의 문서·코드·자산 조건을 다시 확인한다.
