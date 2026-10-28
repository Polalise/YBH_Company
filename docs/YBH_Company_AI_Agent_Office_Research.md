# YBH_Company — AI 에이전트 가상 사무실 관제 시스템 참고자료 조사

> 조사 기준일: **2026-10-28**  
> 목적: Claude Code, OpenAI Codex CLI, ChatGPT Work, OpenCode 등 AI 작업 세션을 **실제 활동에 기반해** 가상 사무실의 캐릭터·방·상태·업무 흐름으로 시각화하는 시스템을 설계하기 위한 레포지토리·가이드·기술자료 모음.  
> 조사 방법: 공개 GitHub README, 제품 안내와 공식 기술 문서의 웹 검색 및 교차 분류. **설치·실행·성능 검증을 완료한 목록은 아니다.** 소스가 README에 주장하는 지원과 재현 가능성은 구별해야 한다.

## 0. 한눈에 보는 결론

- **사무실 캐릭터/편집기**: [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents), [Pixel Office (bignutchanon)](https://github.com/bignutchanon/pixel-office)를 먼저 분석한다.
- **실제 업무·방 이동·다층 관제**: [Claude Office](https://github.com/paulrobello/claude-office), [Agents Office 3D](https://github.com/cernadasjuan/agents-office), [Agent Visualiser](https://github.com/JoelHutchinson/agent-visualiser)를 참조한다.
- **Codex/Claude 동시 관제와 실제 세션 실행**: [Pixel Crew](https://github.com/juinwei7/Pixel-Crew), [The Agent Office](https://github.com/bas3line/agent-office), [AgentSystemLabs Agent Office](https://github.com/AgentSystemLabs/agent-office)를 검토한다.
- **실시간 관제의 신뢰도**: Claude Code **공식 Hooks**와 Codex **공식 app-server 이벤트**를 우선하고, 파일 기반 JSONL 감시는 **보조·호환 계층**으로 배치한다.
- **기존에 실행된 ChatGPT Work 세션을 읽는 방법**은 Codex CLI 로그와 동일하다고 가정하지 않는다. 공개적으로 지원되는 이벤트·API·연결 지점이 없으면 `unknown`/`unobserved`로 표시한다. 감지되지 않는 것을 `idle`로 잘못 표시하지 않는다.
- **GitHub PR, 리뷰, 테스트, merge**는 단순히 명령어를 관찰하는 것을 넘어 GitHub API/Webhook에서 실제 상태를 교차 확인하는 것이 적합하다.
- **구조**: 수집기(Adapter) → 정규화된 이벤트 → 상태 머신 → 실시간 허브 → 가상 오피스 렌더러 → 선택적 제어 계층. 읽기 전용 모드에서 시작한다.

## 1. 직접적인 가상 사무실 구현체: 우선 조사 목록

표의 '지원'은 각 프로젝트의 공개 설명 기준. 일부 프로젝트는 포크이므로 독립 구현이나 독립적으로 검증된 기능으로 오해하지 말 것.

| 번호 | 프로젝트 / 원본 링크 | 관제·시각화 특징 | 특히 참고할 요소 / 주의점 |
|---:|---|---|---|
| 01 | [pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents) | Claude Code 세션, 하위 에이전트, 픽셀 사무실, 사무실 레이아웃 편집기. Hooks + JSONL fallback, VS Code/브라우저 | **핵심 참고**. AgentEvent 정규화, Canvas 2D, 경로탐색, 상태 머신, 여러 호스트 어댑터 |
| 02 | [paulrobello/claude-office](https://github.com/paulrobello/claude-office) | 픽셀 사무실, 건물 층, Command Center, 보드/간트형 관리, Git 상태, 백엔드 이벤트 | **핵심 참고**. 세션별 층, 여러 세션 통합, 업무 단계 표현. 버전별 차이 점검 |
| 03 | [bignutchanon/pixel-office](https://github.com/bignutchanon/pixel-office) | Claude Code + **Codex CLI** 세션을 Gather형 공간에 표시; 로컬 트랜스크립트 감시 | **핵심 참고**. Windows `start.bat`, Codex JSONL 파싱, 단순 실행 |
| 04 | [AgentSystemLabs/agent-office](https://github.com/AgentSystemLabs/agent-office) | 3D 협업 사무실, 프로젝트별 층, 여러 CLI 에이전트 선택·실행, 터미널·GitHub 기능 | **핵심 참고**. '회사'라는 운영 모델, 여러 작업자 실제 실행 및 감독. 설치 스크립트 실행 전 코드 검사 |
| 05 | [JoelHutchinson/agent-visualiser](https://github.com/JoelHutchinson/agent-visualiser) | Claude JSONL + OpenTelemetry, 스튜디오→부서→빌딩 확장, 복기·재생 | **핵심 참고**. 프로토콜 중심 설계, 부모/자식 팀 계층, 방별 이벤트, 기록 재생 |
| 06 | [NosytLabs/agent-office](https://github.com/NosytLabs/agent-office) | Hermes/OpenCode/Claude/Codex/Gemini CLI 통합 로컬 픽셀 오피스 | **핵심 참고**. 멀티 런타임 어댑터, 활동·승인 대기·토큰/비용 표시 |
| 07 | [cernadasjuan/agents-office](https://github.com/cernadasjuan/agents-office) | Three.js 3D에서 읽기=책장, 작성=책상, 테스트=테스트실, 계획=칠판으로 자동 이동 | **핵심 참고**. 도구 호출→공간/애니메이션 매핑의 명료한 사례 |
| 08 | [bas3line/agent-office](https://github.com/bas3line/agent-office) | `npx theagentoffice`, 여러 에이전트와 로컬·샌드박스·SSH, 내장 터미널 | **핵심 참고**. 관찰+실행, PTY, 원격 세션, SSE. 읽기 권한과 쓰기 권한 분리 |
| 09 | [juinwei7/Pixel-Crew](https://github.com/juinwei7/Pixel-Crew) | Claude/Codex 여러 세션을 NPC화, 권한 승인/거절, 실시간 스트림, 멀티 패널 | **핵심 참고**. 가상 오피스와 전문 작업대 UI 병행 |
| 10 | [esteban-dcp/AgentOffice](https://github.com/esteban-dcp/AgentOffice) | Pixel Agents 포크, MCP 기반 범용 에이전트 이벤트, GitHub PR/이슈 연계, Electron | **핵심 참고**. 표준 인터페이스 기반 확장. 포크 유지보수 상태 확인 |
| 11 | [KalebKE/PixelOffice](https://github.com/KalebKE/PixelOffice) | Claude/Codex, 구조화된 생명주기 이벤트, 작업/대기/실패/성공 애니메이션 | 동작 상태 전이와 '행동으로 보여주는' 시각적 문법. JDK 17+ 기반 |
| 12 | [percheniy/office-for-claude-agents](https://github.com/percheniy/office-for-claude-agents) | Claude CLI/macOS 앱, 기본 Codex, 계층·클러스터·승인·토큰·GitHub 이슈 | 에이전트 집단 시각화와 승인 상태. Codex 지원은 **basic**이라 명시됨 |
| 13 | [josephndex/pixel-office](https://github.com/josephndex/pixel-office) | Pixel Agents 포크에 Codex와 Hermes 공급자 추가 | 기존 엔진을 유지한 채 provider만 확장한 방식 |
| 14 | [leex5818-sketch/pixel-agents](https://github.com/leex5818-sketch/pixel-agents) | 한국어 세션 요약·방 배치·툴팁, VS Code 독립 웹 서버 | 한국어 UX, 방 할당과 기존 JSONL 기반 빠른 실험 |
| 15 | [kareemodev777/agent-office](https://github.com/kareemodev777/agent-office) | Claude JSONL 감시, 역할(Architect/Builder/Reviewer/Tester) 추론, 비용/토큰, 생성/종료 | 담당 역할별 공간, 비용 HUD, 세션 제어의 운영형 참고 |
| 16 | [alminisl/agent-office](https://github.com/alminisl/agent-office) | 세션별 개인 책상, 프로젝트 그룹, 작업·승인 대기, 재개 링크, 순수 Node+Canvas | 의존성 없는 디자인, 사용자 주의가 필요한 상태 강조. 선택적 MCP |
| 17 | [mshadmanrahman/agent-arcade](https://github.com/mshadmanrahman/agent-arcade) | VS Code/Cursor 확장, Claude 세션/서브에이전트, 캐릭터 클릭 상세정보 | 부모-자식 선 연결, 세션 생성 UI, 확장형 구조 |
| 18 | [Neolio42/pixel-office](https://github.com/Neolio42/pixel-office) | Claude Hooks로 활성화, 픽셀 승인 대기·허용/거절, 위험 도구 분류 | **주의**: 자동승인/차단 정책을 관제 UI와 분리해 검증 필요 |
| 19 | [fakeou/agent-office](https://github.com/fakeou/agent-office) | Claude/Codex, tmux 세션 지속성, xterm.js 공유 터미널, 사무실 상태 | 브라우저 재연결/세션 생존/원격 제어. 권한 및 네트워크 보안 중요 |
| 20 | [awangdev/claude-office](https://github.com/awangdev/claude-office) | Claude 세션을 아늑한 등각 투영 사무실로 표시, 활동/수면/퇴근 | 단순 상태 머신과 관찰형 UX의 기본 예제 |
| 21 | [gukosowa/agents-in-the-office](https://github.com/gukosowa/agents-in-the-office) | Claude/Gemini, Tauri Rust watcher, 캐릭터가 책상/책장 등으로 이동 | 파일 훅 → Tauri 이벤트 → 애니메이션. Codex는 README상 계획 단계 |
| 22 | [t-soda/claude-code-park](https://github.com/t-soda/claude-code-park) | 세션을 관리자, 에이전트를 직원으로 표현, Hooks/Skills 시각화, 활용도 통계 | Hook 동작 확인, 설정 표면 시각화. **macOS 전용** |
| 23 | [Glsme/agent-monitor](https://github.com/Glsme/agent-monitor) | Claude Agent Teams, 태스크·에이전트 대시보드 + 6개 공간 오피스 | `~/.claude/teams/`와 `tasks/` 직접 감시. 서브에이전트와 Agent Teams는 개념 구분 |
| 24 | [Kostakurta8/roundtable](https://github.com/Kostakurta8/roundtable) | Claude 서브에이전트 사무실, 시간 되감기, 비용, GIF 재생 | 이력 재생·활동 타임라인·분석 시나리오 |
| 25 | [einfachstarten/pixel-office](https://github.com/einfachstarten/pixel-office) | JRPG형 Claude 업무실, 서브에이전트 출입, 툴 호출 말풍선 | 캐릭터 출입 연출, 행동의 읽기 쉬운 표현 |
| 26 | [acost1a/vibeoffice](https://github.com/acost1a/vibeoffice) | Claude JSONL read-only 감시, 감성적 픽셀아트, 직접 고용한 에이전트 제어 | 외부 세션 read-only와 자체 생성 세션의 통제권 차이를 잘 구분 |
| 27 | [fedevgonzalez/pixel-office](https://github.com/fedevgonzalez/pixel-office) | Pixel Agents 파생, 독립 서버/다중 머신/반려동물 등 | 멀티머신, 커스터마이징, 커뮤니티 공유 UX |
| 28 | [Sunwood-ai-labs/pixel-agents-hub](https://github.com/Sunwood-ai-labs/pixel-agents-hub) | Claude/Codex/원격 PC 중앙 오피스 방향 | 중앙 허브/원격 기기 계층. README의 로드맵과 구현 기능 분리해서 읽기 |
| 29 | [shenyuanv/pixel-office](https://github.com/shenyuanv/pixel-office) | Pixel Agents 계열 브라우저 기반 포크 | UI 분리, 원작 대비 변경점 확인용 |
| 30 | [Doc-Code/agent-office](https://github.com/Doc-Code/agent-office) | Next.js + PixiJS + FastAPI, Claude 상사·부하 직원, 이벤트 보드 | `paulrobello/claude-office`와 유사 계열. 변경점과 이력 확인 |

### 제품/확장 프로그램 자료 (소스 접근·라이선스 여부 별도 확인)

| 이름 | 링크 | 참고점 |
|---|---|---|
| Pixel Agents VS Code Marketplace | [확장 페이지](https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents) | 공식 설치 안내, Hooks 기반 모드, 화면 구성, 작업 공간별 영역 배치 |
| Agent Desk | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=paulerbrt.agent-desk) | '세션=관리자, 서브에이전트=직원', 커피·대기 표현, 프로젝트 단위 보기 |
| Ctrl / Cubicles | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=bulletproof-sh.ctrl), [공식 사이트](https://www.bulletproof.sh/) | 다중 에이전트, 멀티 데몬, 세션 인스펙터, 원격 공유, 테마, tmux. **BUSL-1.1 라이선스 조건 확인** |

## 2. 전문 관제·이력·비용·시각 분석 보조 프로젝트

가상 사무실에 부족한 **정확한 로그·탐색·비용·하위 에이전트 계보·재생·오류 분석** 기능을 보완하는 용도.

| 번호 | 레포지토리 | 핵심 기능 / YBH_Company 적용 |
|---:|---|---|
| 31 | [camtrik/agent-trail](https://github.com/camtrik/agent-trail) | Claude/Codex/OpenCode/OpenClaw/Qoder 통합, JSONL·SQLite 분석, 비용/토큰, 세션 재생, 서브에이전트 트리 |
| 32 | [cuteribs/agent-session-viewer](https://github.com/cuteribs/agent-session-viewer) | Claude/Codex/Copilot/OpenCode 세션 상세, 타임라인·트리·차트·원본 조회. '직원 상세 패널' 참고 |
| 33 | [afk-agents/afk-viewer](https://github.com/afk-agents/afk-viewer) | 실시간 Claude 세션, 활동 스트림·서브에이전트 그래프·프로젝트 목록. 별도 관제 패널 |
| 34 | [anaypaul/claude-session-visualizer](https://github.com/anaypaul/claude-session-visualizer) | 실행 트리, 토큰 추이, 사고 과정 열람, 오류 재생. 디버깅 보조 참고 |
| 35 | [QJ-Chen/agentlen](https://github.com/QJ-Chen/agentlen) | AgentLens: Claude/Codex 파일 정규화 → SQLite → 검색·계층·분석·재생. 장기 로그 저장소 |
| 36 | [RichSteini/CodexMonitor](https://github.com/RichSteini/CodexMonitor) | Windows의 `%USERPROFILE%\.codex\sessions` 기반 Codex 토큰·비용·모델·작업 폴더 분석 |
| 37 | [jedarden/ccdash](https://github.com/jedarden/ccdash) | Go TUI, Claude/Codex/OpenCode 사용량과 시스템 리소스. 운영 HUD/병목 모니터링 |
| 38 | [florianbruniaux/ccboard](https://github.com/florianbruniaux/ccboard) | Rust TUI/Web, Claude 세션/설정/에이전트/MCP/비용/알림, 일부 타사 로그. 운영 대시보드 |
| 39 | [physcom/claude-usage-dashboard](https://github.com/physcom/claude-usage-dashboard) | Claude/Codex 비용·캐시 적중·사용량 추정, 프로젝트·세션 단위, 사용량 카드 참고 |
| 40 | [KillrBee/sessions-viewer](https://github.com/KillrBee/sessions-viewer) | 그래프(세션/대화/도구/결과/오류) + 검색/비교/타임라인. 사후 감사·검토실 |
| 41 | [szaher/claude-monitor](https://github.com/szaher/claude-monitor) | Hooks → SQLite, 활동·오류·비용/캐시 분석, WebSocket 대시보드. 해당 GitHub URL은 [문서 사이트](https://szaher.github.io/claude-monitor/)도 함께 확인 |
| 42 | [agent-sessions 간 시각화: Agent Desk](https://marketplace.visualstudio.com/items?itemName=paulerbrt.agent-desk) | CLI 세션이 터미널 외부에서 열려도 포착하며 세션으로 되돌아가기. VS Code 확장 기능 |

## 3. 인접 영역: 가상세계·캐릭터·에이전트 생활 표현

| 자료 | 용도 | 유의점 |
|---|---|---|
| [a16z-infra/ai-town](https://github.com/a16z-infra/ai-town) | 캐릭터가 걷고 대화하고 사회화하는 픽셀 공간. 공유 세계 상태, 에이전트 시뮬레이션 | **실제 Codex/Claude 세션 관제 도구는 아님**. 캐릭터의 자율적 생활 표현 참고 |
| [AI Town ARCHITECTURE.md](https://github.com/a16z-infra/ai-town/blob/main/ARCHITECTURE.md) | 게임 시뮬레이션 루프, 서버 세계 상태, 렌더링, 에이전트 의사결정의 분리 | 관측 상태와 자율 시뮬레이션 상태를 혼합하지 않는 데 유용 |
| [PixiJS 공식 문서](https://pixijs.com/guides/concepts/architecture/) | 2D 스프라이트·장면 그래프·렌더 루프 | 기존 React UI와 함께 쓰되, 캐릭터 위치를 프레임마다 React state로 갱신하지 않도록 주의 |
| [PixiJS 8 Render Loop](https://pixijs.com/8.x/guides/concepts/render-loop) | Ticker → scene graph → draw 분리 | 서버 이벤트보다 렌더 FPS가 높아도 상태 전이를 재발생시키지 않아야 함 |
| [Phaser Scene 문서](https://docs.phaser.io/phaser/concepts/scenes) | 장면 분리 및 동시 운영, UI 오버레이 | 관리 화면 자체를 게임 프레임워크로 재작성할 필요는 없음 |
| [Phaser Tilemap 가이드](https://docs.phaser.io/phaser-editor/scene-editor/game-objects/tilemap-object) | Tiled JSON 기반 오피스 타일맵, 벽·가구·충돌 | 캐릭터 경로와 방 좌표를 별도 저장 |
| [Phaser Animation](https://docs.phaser.io/phaser/concepts/animations) | 스프라이트 시트 기반 작업·보행·휴식 동작 | 애니메이션 이름을 관제 상태와 직접 결합하지 않을 것 |
| [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) | CC0 3D 가구 | 3D 컨셉·프로토타입 |
| [Kenney Building Kit](https://kenney.nl/assets/building-kit) | CC0 3D 빌딩/공간 요소 | 다층 오피스 프로토타입 |
| [Kenney Roguelike/RPG Pack](https://kenney.nl/assets/roguelike-rpg-pack) | CC0 16×16 스타일 가구/타일 | 최종 사용 전 원본 배포 페이지의 실제 라이선스 확인 |

## 4. 공식 가이드: 세션을 안정적으로 감지하는 방법

### 4.1 Claude Code: Hooks + Transcript 이중 수집

- [Anthropic — How to configure hooks](https://claude.com/resources/articles/how-to-configure-hooks): `.claude/settings.json` 및 `~/.claude/settings.json`, 이벤트 공통 필드 `session_id`, `transcript_path`, `cwd`, `hook_event_name`; JSONL 추적의 기본.
- [Claude Code — Hooks reference](https://code.claude.com/docs/en/hooks): `SessionStart`/`SessionEnd`, `PreToolUse`/`PostToolUse`, `PermissionRequest`, `SubagentStart`/`SubagentStop`, `TaskCompleted`, `Stop`/`StopFailure` 등. **현재 설치된 CLI 버전과 공식 Hook 목록을 다시 확인**해야 함.
- [Claude Code — Agent Teams](https://code.claude.com/docs/en/agent-teams): 팀과 태스크, 동료 메시지, 팀원 생명주기를 관제할 때 참고. 일반 `Agent` 서브에이전트와 Agent Teams는 동일하지 않음. **2026-10-28 공식 문서상 Agent Teams는 실험적 기능이며 기본 비활성화 상태로 안내됨**.
- 관찰 우선: Hooks는 중요한 상태 전이를 명시적으로 제공하고, JSONL은 최근 도구/파일·세부 내역을 보강한다. Hooks가 없는 환경에서는 JSONL 이벤트를 **추정(heuristic)**으로 표기한다.
- 세션 존재(파일 있음), 프로세스 활성(PID), 도구 실행 중, 사용자 승인 대기, 응답 완료를 각각 분리한다. **파일 수정이 없다는 이유로 완료됐다고 단정하지 않는다.**

### 4.2 OpenAI Codex CLI: 공식 app-server 우선

- [OpenAI — Codex App Server 개요](https://learn.chatgpt.com/docs/app-server): 인증·스레드·승인·스트리밍 이벤트가 필요한 제품 통합 표면.
- [OpenAI — Codex as a platform](https://developers.openai.com/blog/codex-as-a-platform): Codex SDK(태스크 시작/실행), app-server(제품의 실시간 세션 제어) 역할 비교.
- [openai/codex app-server README](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md): `thread/*`, `turn/*`, `item/*` 이벤트, `turn/completed`, 승인 요청, 재연결·스레드 이력.
- [openai/codex protocol v2 Turn 타입](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/src/protocol/v2/thread_data.rs): `threadId`/`turnId`와 세부 이벤트의 타입 정의.
- 로컬 Codex CLI 로그를 읽는 실용적인 대안: `~/.codex/sessions/`(Windows에서는 `%USERPROFILE%\.codex\sessions`) 아래 JSONL. 단, **로그 파일 내부 스키마는 공식 app-server 프로토콜만큼 안정적인 공개 통합 계약으로 취급하지 말 것**.
- **ChatGPT Work/Codex CLI 구분**: 원격 Work 작업이 동일 PC의 `.codex/sessions`에 반드시 남는다고 가정하지 않는다. Work를 모니터링하려면 해당 작업의 이벤트가 실제로 노출되는 허용된 인터페이스가 있는지 먼저 확인한다.

### 4.3 OpenCode: Plugin event bus

- [OpenCode Plugin 공식 문서](https://dev.opencode.ai/docs/plugins/): `session.created`, `session.updated`, `session.status`, `session.idle`, `session.error`, `permission.asked`, `permission.replied`, `tool.execute.before`, `tool.execute.after` 등 이벤트를 구독할 수 있다.
- [OpenCode 새로운 플러그인 가이드](https://opencode.ai/v2/docs/build/plugins/): 세션 API와 hook 진입점. 사용 중인 버전과 일치하는 문서를 선택한다.

### 4.4 공통 프로토콜: OpenTelemetry

- [OpenTelemetry GenAI agent semantic conventions](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md): `invoke_agent`, `invoke_workflow`, `execute_tool`, `plan` 등 추적 span의 공통 의미를 사용.
- 장점: 여러 런타임의 trace를 하나의 **상태 정규화 계층**으로 통합 가능. 한계: span이 발생하지 않거나 세부 승인 대기 정보가 없으면 상태를 확정할 수 없음.

### 4.5 GitHub 실제 상태 연동

- [GitHub REST — Pull requests](https://docs.github.com/en/rest/pulls/pulls): PR 생성/변경/merge 가능 여부·상태 확인.
- [GitHub REST — Check runs](https://docs.github.com/en/rest/checks/runs): 빌드/테스트/CI 상태 확인.
- [GitHub Webhooks](https://docs.github.com/en/webhooks/webhook-events-and-payloads): PR·리뷰·Check run·워크플로 이벤트를 수신하는 출발점. 실제 사용 이벤트의 세부 payload 확인 필요.
- 단순 `git push`/`gh pr create` 명령 감지는 **행동 후보**일 뿐. PR이 실제 생성되었는지, CI가 통과했는지는 GitHub 응답으로 확정한다.

## 5. YBH_Company에 맞는 권장 아키텍처

```text
       Claude Code             Codex CLI/app-server        OpenCode/기타        GitHub
      Hooks + JSONL            events + JSONL fallback     plugin / OTel      API/Webhook
           │                          │                       │                 │
       ClaudeAdapter             CodexAdapter             OtherAdapter     GitHubAdapter
           └──────────────────────────┴───────────────────────┴─────────────────┘
                                              │
                           Normalized AgentEvent (중복 제거/검증)
                                              │
                               Session Store + Event Journal
                                              │
                                Agent/Task State Machine
                                              │
                           WebSocket/SSE + Snapshot/Replay API
                                              │
                  ┌───────────────────────────┴───────────────────────────┐
                  │                                                       │
               2D Office                                           Operations Panel
        room/character/pathfinding                       details, PR, approval, logs, cost
                  │                                                       │
             읽기 전용 기본값                              사용자 승인된 제어 액션만 허용
```

### 5.1 권장 정규화 이벤트 형식

아래는 **YBH_Company가 정의할 내부 스키마 예시**이지 어느 특정 공급자가 제공하는 표준 JSON이 아니다.

```json
{
  "event_id": "provider:session:sequence",
  "source": "claude_hook",
  "provider": "claude_code",
  "host_id": "desktop-local",
  "project_id": "YBH_Company",
  "session_id": "session-123",
  "agent_id": "agent-456",
  "parent_agent_id": null,
  "task_id": "task-789",
  "timestamp": "2026-10-28T13:15:00Z",
  "kind": "tool.started",
  "tool": "Read",
  "artifact_ref": "src/App.tsx",
  "state_hint": "researching",
  "certainty": "observed",
  "correlation_id": "trace-or-request-id",
  "safe_summary": "프로젝트 소스 검토"
}
```

운영 규칙: 이벤트와 세션 스냅샷을 분리하고, 오래된 이벤트가 새로운 상태를 덮어쓰지 못하게 하며, 동일 이벤트 중복 발행을 방지한다. `certainty`는 `observed`(확인), `inferred`(추정), `unknown`(증거 부족)으로 구분한다. 로그 원문 대신 **비밀·개인정보 제거된 안전한 요약**을 웹에 전송한다.

### 5.2 상태 머신 초안

| 상태 | 판단 근거(예시) | 표현 | 주의 |
|---|---|---|---|
| `starting` | 세션 시작 이벤트 | 출근/로비 | 아직 실제 작업 도구가 돌지 않을 수 있음 |
| `planning` | Plan/Task 생성 도구 | 회의실 또는 기획 칠판 | 추론 텍스트만으로 확정하지 않음 |
| `researching` | Read/Grep/검색 툴 | 자료실 | file read와 웹 검색을 세부 분류 가능 |
| `implementing` | Edit/Write | 개발실 | 새 파일 작성과 문서 작성 분리 가능 |
| `testing` | test/lint/build 실행 | 실험실 | 명령어 문자열 파싱은 추정치 |
| `reviewing` | diff·review 도구 / 리뷰 이벤트 | 검사실 | 리뷰가 실제 완료되었는지 GitHub·도구 결과 확인 |
| `collaborating` | 서브에이전트 위임/메시지 | 회의실 | 동시 에이전트일 때만 실제 참석 캐릭터 표시 |
| `deploying` | 빌드/릴리스/배포 이벤트 | 서버실 | 명령 시작과 배포 성공 구분 |
| `waiting_approval` | 명시적 permission 요청 | 결재실 + 주의 카드 | 임의 자동 승인 금지 |
| `waiting_input` | 사용자 입력 필요 이벤트 | 개인 사무실·물음표 | `idle`과 구분 |
| `rate_limited` | 확인된 quota/rate-limit 오류 | 사용량 제한 안내 카드 | 응답 지연만 보고 한도 초과 단정 금지 |
| `blocked` | 명시적인 작업 장애/의존성 대기 | 이슈 대응실 | 추정 상태라면 '확인 필요' |
| `idle` | 활성 세션이 대기 중임이 확인 | 휴게실 | 세션 파일의 무변경만으로 확정 금지 |
| `completed` | 명시적 완료 이벤트 | 보고실 → 퇴근 | 'turn 완료'와 '프로젝트 완료' 별개 |
| `failed` | 확정된 실패 결과 | 오류 안내/실험실 | 도구 일부 실패와 전체 작업 실패 구분 |
| `stale` | 최근 업데이트가 없고 활성도 미확인 | 회색·미확인 | `completed` 대신 사용 |
| `disconnected` | 원격 수집기·전송 단절 | 연결 끊김 카드 | 에이전트가 종료됐다는 뜻 아님 |

### 5.3 화면 공간과 시스템 이벤트 매핑

- **로비/출입구**: 세션 생성·종료, 세션 ID와 프로젝트 연결.
- **개인 오피스/개발실**: 코드 작성·일반 작업, 작업 중인 브랜치/파일.
- **정보검색실/자료실**: 코드베이스 조회, 웹 검색, 도큐먼트 분석.
- **회의실**: 하위 에이전트 위임, 역할 협의, Claude/Codex 간 리뷰 인계.
- **검사실**: PR diff, 보안·품질 검토, 리뷰 코멘트.
- **실험실/테스트실**: unit/integration/e2e, CI checks, 실패 재현.
- **Git 작업실**: commit/push/PR 작성, review, merge 승인 대기.
- **서버실**: 빌드·배포, 원격 환경 관리, 장애 감시.
- **결재실**: 도구 권한 승인·거절, 민감 작업 요청.
- **자료 보관실**: 완료 산출물, 아카이브, 세션 리플레이.
- **휴게실**: 휴지/일시 대기. 엔진 한도·오류는 별도 카드.
- **중앙 관제실**: 모든 층·모든 프로젝트의 작업량/대기/실패/비용 요약.

방을 무조건 작업 도구 하나당 하나씩 만들기보다, **상태와 작업의 의미**가 다른 경우에만 공간을 분리한다. 동일 에이전트가 여러 도구를 빠르게 연속 실행할 때 매번 순간 이동하지 않도록 0.5~2초의 히스테리시스/체류 시간(설계 제안)을 둔다.

## 6. 특히 중요한 'Claude는 보이고 Codex/Work는 잘 안 보임' 문제

1. **Claude CLI**: 많은 프로젝트가 `~/.claude/projects`의 JSONL과 공식 Hooks를 읽도록 만들어져 감지 가능성이 높다.
2. **Codex CLI**: 파일 경로·JSONL 구조·툴 이벤트가 다르다. Claude 전용 JSONL 파서는 Codex를 감지하지 못한다. Codex용 adapter 또는 app-server 통합이 필요하다.
3. **ChatGPT Work**: Work 실행 기록이 사용자의 Windows 로컬 Codex CLI 로그 위치에 생성된다는 보장은 없다. 단순히 `~/.codex/sessions`를 감시해도 Work의 동작이 보이지 않을 수 있다. 공개적으로 허용된 연결 경로가 확인될 때만 정확한 상태를 표시한다.
4. **세션 식별**: 도구 프로세스·프로젝트 디렉터리·세션 UUID·원격 호스트를 함께 식별하지 않으면 중복 캐릭터나 잘못된 방 배치가 발생한다.
5. **폴백**: 공급자별 신뢰도 점수와 `last_seen`, `source`, `observation_age_ms`를 보존한다. 증거 없는 활동을 랜덤으로 '작업 중' 처리하지 않는다.

## 7. 구현 우선순위 제안

### Phase A — 관찰형 MVP (먼저 성공시킬 범위)

1. Windows에서 Claude + Codex **최소 한 세션씩 실제 이벤트 수집**. 공급자 구분 표시.
2. 통합 `AgentEvent` 및 세션 상태 머신. `stale`, `disconnected`, `approval` 구분.
3. WebSocket/SSE 실시간 화면, `working/waiting/failed/completed` 카드.
4. 사무실은 기존 2D Canvas/PixiJS를 우선 재사용. 방은 개발실·자료실·검사실·실험실·회의실부터.
5. 상태 변경 로그와 오류 재생. 새로고침 시에도 캐릭터 복원.

### Phase B — 운영 관제

1. GitHub PR/검사/merge의 실제 상태 연동.
2. 2개 이상의 프로젝트·세션·서브에이전트 동시 처리.
3. Git 상태, 토큰 사용량, 비용 **추정치** 및 데이터 출처 표시.
4. 명시적 한도 초과/승인 필요 상태의 인오피스 안내 카드.
5. 세션 필터, 긴 작업 자동 추적, 자식 에이전트의 부모 복귀 애니메이션.

### Phase C — 제한적 제어

1. 앱이 직접 시작한 에이전트만 중단·승인 등 직접 제어를 허용.
2. 외부에서 실행한 프로세스는 기본 읽기 전용. 관리 권한 확인 후에만 제어.
3. 원격 에이전트 인증, 이벤트 검증, rate limiting, audit log 추가.
4. 비용·권한·배포 위험이 큰 작업은 사용자 승인 후 수행.

### Phase D — 자율적 사무실

1. AI Town의 자율 생활 시뮬레이션·기억·관계는 **실제 작업 관제와 별도 계층**에 둔다.
2. 에이전트의 실제 업무 상태가 우선하며, 배경 행동(커피/산책)은 업무 정보처럼 보이지 않게 표현.
3. 복수 회사·부서·층, 개인별 캐릭터와 지속적 페르소나, 멀티머신/원격 접근을 단계적으로 지원.

## 8. 재현·검증 실험 목록

| 실험 | 검증 조건 | 합격 기준(제안) |
|---|---|---|
| Claude 탐지 | Claude CLI 새 세션 생성 → Read/Edit/Stop | 세션 ID·업무 동작·완료 상태 일관 |
| Codex 탐지 | Codex CLI 새 세션 생성 → 코드 변경 | Claude와 혼동 없이 별도 캐릭터 등장 |
| Work 격리 | ChatGPT Work만 실행, 로컬 Codex CLI 미실행 | 검증되지 않은 Work 상태를 가짜로 표시하지 않음 |
| 병렬 처리 | 서로 다른 프로젝트의 3~5개 세션 동시 실행 | 캐릭터/방/세션 상태 매핑 충돌 없음 |
| 부모-자식 | subagent 생성 → 종료 → 부모 계속 진행 | child 생성/정리 및 부모 관계 정확 |
| 승인 대기 | 실제 도구 permission prompt 발생 | `waiting_approval` 표시, 임의 승인 없음 |
| 한도 초과 | 실제 explicit quota/rate limit 이벤트 | 제한 메시지와 단순 idle/timeout 구분 |
| 통신 단절 | UI WebSocket 연결 일시 단절 | `disconnected`·재연결 복구, 중복 없음 |
| 긴 작업 | 장시간 한 도구에서 작업 | '이벤트 없음=완료' 오분류 방지 |
| GitHub PR | PR 오픈→리뷰→CI→merge | API에서 확인된 상태만 관제 |
| 로그 회전/분할 | JSONL 중간 잘림·파일 rename·부팅 | 누락·중복 없이 복구 |
| 보안·개인정보 | 파일 경로·자격증명 포함 로그 | 외부 전송/공유 카드에 민감 문자열 노출 없음 |
| 운영 비용 | 로그 증가, 다중 서브에이전트/다중 머신 | CPU/메모리/렌더 FPS 측정, 무한 이벤트 적재 방지 |
| Windows 환경 | Powershell/Windows 경로, 필요 시 WSL 혼용 | 경로 정규화·퍼미션·PID 판별 유지 |

## 9. 우선순위 비교 및 선정 기준

평가: **(1) 실제 세션 감지**, **(2) Codex 지원**, **(3) 브라우저/Windows**, **(4) 캐릭터·공간**, **(5) GitHub/태스크**, **(6) replay/추적**, **(7) 라이선스/유지보수**. 아래는 소개 문서에서 확인된 적합성 판단이며 실제 품질 점수는 아니다.

| 목표 | 1순위 | 대안 |
|---|---|---|
| 빠른 기본 픽셀 사무실 | Pixel Agents | bignutchanon/pixel-office |
| Codex CLI를 우선 보이게 하기 | bignutchanon/pixel-office | Pixel Crew, josephndex/pixel-office |
| 검토실/테스트실 등 방 이동 | cernadasjuan/agents-office | Agent Visualiser, Claude Office |
| 여러 층·중앙 관제 | paulrobello/claude-office | AgentSystemLabs/agent-office |
| 여러 공급자 표준화 | Agent Visualiser(OTel) | NosytLabs/agent-office, esteban-dcp/AgentOffice |
| 에이전트 실행·중단·터미널 | Pixel Crew | bas3line/agent-office, fakeou/agent-office |
| 세션 로그 정밀 재생 | camtrik/agent-trail | agent-session-viewer, AgentLens |
| Hook 이벤트 구조 확인 | Claude Code 공식 Hooks | Pixel Agents의 Hook/JSONL fallback 구현 |
| 게임 세계/자율 캐릭터 | a16z-infra/ai-town | PixiJS/Phaser 공식 가이드 |

## 10. 자주 발생하는 설계 실수

- **'프로세스가 안 보임'을 '일 안 함'으로 오분류**: `unknown`, `idle`, `disconnected`, `completed`를 분리한다.
- **Claude 전용 JSONL 파서를 Codex에 그대로 사용**: 공급자별 어댑터 계층이 필요하다.
- **도구 실행 명령의 문자열만 보고 PR/배포 성공 확정**: 해당 외부 시스템에서 결과를 재확인한다.
- **관제 서버가 세션 파일을 수정**: 읽기 전용 수집기로 시작하고 선택적 제어는 별도 명시적 연결.
- **PermissionRequest 이벤트의 존재를 '자동 승인 가능'으로 오해**: 사용자 확인 및 정책 검사를 적용한다.
- **대량 캐릭터 렌더를 React state에 프레임마다 밀어 넣음**: 게임 엔진 tick과 React 데이터 갱신을 분리.
- **토큰·컨텍스트 값과 플랜 rate limit을 혼동**: 내부 컨텍스트, 추정 API 비용, 실제 계정/서비스 한도는 각각 출처가 다르다.
- **소스 오픈과 에셋 재배포 가능을 혼동**: MIT 코드라도 유료 tileset, 이미지·음원에 별도 라이선스가 존재할 수 있다. 예: Agent Visualiser는 유료 LimeZu 에셋을 번들에 포함하지 않는다고 명시함.
- **README의 계획과 구현 기능 혼합**: 지원 `planned`, `experimental`, `basic`, `supported`를 구분하고 실제 테스트 후 확정한다.
- **정말로 없는 가상 행동을 진짜 업무로 표현**: 캐릭터의 장식적 산책·대화와 실제 도구 이벤트를 시각적으로 구별한다.

## 11. 관련 문서와 자료 모음 (빠른 링크)

### 공식 개발 문서

1. [Claude Code Hooks](https://code.claude.com/docs/en/hooks)
2. [Anthropic Hooks 설정 가이드](https://claude.com/resources/articles/how-to-configure-hooks)
3. [Claude Code Agent Teams](https://code.claude.com/docs/en/agent-teams)
4. [Codex app-server](https://learn.chatgpt.com/docs/app-server)
5. [OpenAI Codex 제품 통합 가이드](https://developers.openai.com/blog/codex-as-a-platform)
6. [OpenAI Codex app-server GitHub](https://github.com/openai/codex/tree/main/codex-rs/app-server)
7. [OpenCode Plugins](https://dev.opencode.ai/docs/plugins/)
8. [OpenTelemetry GenAI Agent spans](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md)
9. [GitHub Pull Request API](https://docs.github.com/en/rest/pulls/pulls)
10. [GitHub Check Runs API](https://docs.github.com/en/rest/checks/runs)
11. [GitHub Webhook event descriptions](https://docs.github.com/en/webhooks/webhook-events-and-payloads)
12. [PixiJS documentation](https://pixijs.com/)
13. [Phaser documentation](https://docs.phaser.io/)

### 디자인 및 데모 참고

- [Pixel Agents Marketplace](https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents)
- [Claude Office](https://github.com/paulrobello/claude-office)
- [Roundtable 데모](https://kostakurta8.github.io/roundtable/)
- [Agent Desk Marketplace](https://marketplace.visualstudio.com/items?itemName=paulerbrt.agent-desk)
- [Ctrl/Cubicles Marketplace](https://marketplace.visualstudio.com/items?itemName=bulletproof-sh.ctrl)
- [AI Town Demo 및 README](https://github.com/a16z-infra/ai-town)
- [t-soda Claude Code Park](https://github.com/t-soda/claude-code-park)

## 12. 결론 — 어떤 소스를 어떻게 활용할 것인가

완제품 한 개를 복제하기보다는 **Pixel Agents(시각화 코어) + Pixel Office/Pixel Crew(Codex CLI 어댑터) + Claude Office(층/회의실/통합 관제) + Agent Visualiser(OpenTelemetry/재생) + GitHub 공식 API(PR·리뷰·CI 상태)**를 구조적인 레퍼런스로 삼는 조합을 권한다. 가장 중요한 첫 검증은 시각적 완성도가 아니라 **Claude와 Codex 각 1개 세션이 실제로 감지되고**, 실제 이벤트에 따라 정확한 방과 상태로 이동하는가이다. ChatGPT Work 연결은 확정할 수 있는 이벤트 경로가 발견되기 전까지 독립적인 탐색 과제로 둔다.

---

### 조사 범위와 신뢰성 메모

- 공개 페이지에서 **설명·기능·링크를 확인한 자료**를 최대한 폭넓게 모았다. 각 레포의 README, 소스 코드, 테스트, 릴리스, 보안성까지 독립적으로 전부 검증한 것은 아니다.
- 상표·라이선스·플랫폼·API·CLI 버전은 자주 바뀐다. 도입 전 `LICENSE`, 최근 커밋, 이슈, 설치 명령, 실제 작동 화면을 확인한다.
- GitHub 저장소의 임의 `curl | bash` 설치 명령은 그대로 실행하지 말고 스크립트 내용을 먼저 검토한다.
- 본 문서는 **YBH_Company의 구현 참고자료 및 의사결정 가이드**이며, 특정 구현이 현재 환경에서 작동한다는 보증은 아니다.
