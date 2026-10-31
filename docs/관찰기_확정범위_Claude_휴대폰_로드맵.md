# DevSpace Office 관찰기 확정 범위와 Claude Code·휴대폰 확장 로드맵

## 현재 계약 진입점 · 2026-10-31

현재 등록은 Nest·Loop·DevSpace Office 세 프로젝트이며 Claude JSONL·선택 Hooks·수동 directory·소유 실행·회의·원격 조회의 제한된 기능은 [현재 제품 계약](CURRENT_CONTRACT.md)을 따른다. 아래 초기 승인·첫 구현·2026-10-21 Claude/휴대폰 제안은 당시 기록으로 보존한다. “향후”, “미구현”, “읽기 API만”은 현재 코드 전체의 상태 설명이 아니다. [읽기 경계](READING_CURRENT_AND_HISTORY.md)를 참고한다.

2026-10-28 갱신: 사용자 요청에 따른 4순위 첫 구현은 [선택적 Hooks 관찰](design/HOOK_OBSERVER.md)을 따른다. 기존 JSONL 경로를 유지하며 제한된 권한 요청·세션 종료만 보완한다. 아래 광범위한 실시간 훅 로드맵은 당시 제안으로, 전체 구현·실사용 등록 완료를 뜻하지 않는다.

## 초기 승인 범위 · 2026-10-20
사용자 승인: 2026-10-20, 현재 채팅 01a15999-2927-7590-a9b0-33546ac99f6f. 원 요청: DevSpace를 최상위 관제로 두고 Nest 먼저, 이후 개인 맞춤 Loop에 연결하도록 문서 정리 및 구현 시작.

F:/DevSpace는 논리적인 관제 범위다. 명령의 작업 디렉터리나 모든 폴더 자동 등록 기준이 아니다. 등록 대상은 Nest와 Loop이며 증거·백업·복구 폴더를 자동 프로젝트로 만들지 않는다. 등록된 저장소의 linked worktree는 Git common directory로 같은 층에 묶고 checkout·세션은 구분한다.

## 첫 구현 당시의 계획
독립 localhost 앱. 프로젝트 레지스트리 → Codex 관찰 어댑터 → 정규화 이벤트 → SQLite 및 현재 상태 → snapshot/SSE → React 관제 화면·사무실. config/projects.json에서 Nest를 1층, Loop를 2층으로 등록한다. Loop도 같은 어댑터를 사용한다.

기존 설정을 바꾸지 않는 읽기 전용 rollout 관찰부터 실제 연결한다. 터미널 Codex CLI는 0.159.0이며 앱 기록에는 0.163.0-alpha.10.2 등이 포함되므로 각 세션의 실제 버전과 관측한 형식을 지원 범위로 기록한다. hooks는 향후 선택 가능한 별도 어댑터로 둔다. rollout은 안정된 공개 계약이 아니므로 알 수 없는 기록은 성공으로 추정하지 않는다.

화면은 자료실·개발실·서버실·정보검색실·회의실·사용자 자리를 표현한다. shell은 명령 의미에 따라 분류하며 MCP라는 이유만으로 정보검색으로 분류하지 않는다. 도구 결과 없는 요청은 성공으로 표시하지 않는다. turn 종료는 전체 업무의 검증 완료가 아니다. 조용한 기록과 현재 실행 여부 불명확을 구분한다.

최초 접속은 최신 상태에 바로 배치한다. 재연결은 DB 순번으로 복구한다. 중복/역순·미완성 JSONL·UTF-8·파일 교체/잘림을 처리한다. 원문 prompt·도구 출력·비밀은 DB나 브라우저에 복제하지 않고 도구명·분류·결과 등 제한된 메타데이터를 기록한다.

## 초기 검증 순서와 당시 승인
1. Nest: 실제 기록을 읽어 프로젝트·세션·도구 활동이 정확히 분류되는지 확인.
2. Nest worktree: 같은 층으로 묶이고 다른 저장소나 이름이 비슷한 폴더가 섞이지 않는지 확인.
3. Loop: 별도 프로젝트 코드 없이 등록 정보로 연결. 과거 기록 유무 및 실시간 관찰 검증을 분리해 기록.
4. 공통: 새로고침·재연결·중복 이벤트·분할 UTF-8·긴 실행·누락 결과를 검증.
5. UI: desktop/mobile, 키보드 선택, reduced motion, 연결 오류 및 빈 화면 확인.

Nest/Loop의 기존 파일·설정·실행 중인 업무는 관찰기 때문에 변경하지 않는다. 이후 사용자 승인으로 실시간 검증에 필요한 새 세션 생성이 허용되었다. 검증 세션은 기존 프로젝트를 읽고, 편집은 YBH_Company/output/live-probe의 새 임시 파일에 한정한다. 다른 진행 중인 채팅에는 지시하지 않는다.

## 후속 범위

이 절은 초기 시점의 후속 목록이다. 이후 채택한 제한된 실행·직원/노트·회의·Hooks는 현행 계약과 구분하고, scheduler·포괄적 자율화·서비스/Android 계측 완료로 확대하지 않는다.
hooks 등록, 상호작용 승인, 업무 실행, scheduler, worktree 생성, 장기 기억, 실제 회의, 서비스/Android 앱 자체의 실행 계측은 별도 단계다.

## Claude Code 연결 검토 및 제안 로드맵 — 2026-10-21

### 판정과 확인 범위

**로컬 Claude Code의 활동 관찰은 연결 가능하다.** 현재 PC에서 `C:/Users/user/.local/bin/claude.exe`, 버전 2.1.289를 확인했다. `C:/Users/user/.claude/projects`에 Nest 본 저장소와 외부 worktree의 JSONL 기록이 있으며, 표본에 `sessionId`, `cwd`, `assistant`의 `tool_use`, `user`의 `tool_result`가 있다. 이는 설치·기록 구조 확인이며, 관제기와 Claude를 연결한 실시간 검증 완료를 뜻하지 않는다. 이번 조사에서 Loop 이름에 해당하는 Claude 기록 폴더는 발견하지 못했으며, 이것을 Loop 연결 불가능의 근거로 삼지 않는다.

사용자 설정에는 이미 PreToolUse, PostToolUse, PostToolUseFailure, SessionStart, Stop, SessionEnd, SubagentStart/Stop 등의 command hook이 등록돼 있다. 이번에는 이벤트명·훅 종류만 확인했으며 설정을 수정하거나 모델 요청을 실행하지 않았다. 인증 파일과 대화·도구 결과 원문을 조사 결과에 복제하지 않았다.

공식 [Hooks reference](https://code.claude.com/docs/en/hooks)는 세션·도구·하위 에이전트 이벤트와 `session_id`, `cwd`, `transcript_path`를 제공한다. 따라서 훅을 실시간 관찰의 주 경로로, 대화 기록 읽기를 초기 복구·보조 경로로 제안한다. 기록은 비동기로 쓰여 훅보다 늦을 수 있으며, 최신 문서의 모든 이벤트·필드가 설치 버전에서 지원된다고 가정하지 않는다. 설치 버전의 실제 payload로 호환성을 검증해야 한다.

### 연결 구조

`Codex rollout / Claude hooks·transcript → 제공자별 어댑터 → 공통 이벤트 → SQLite → SSE → DevSpace 관제`

프로젝트는 계속 Nest 1층, Loop 2층이다. 같은 프로젝트 안에 Codex와 Claude를 함께 표시하고 제공자 배지로 구분한다. 도구 활동에 따른 방 이동·상태 계산·프로젝트/worktree 판별은 공통화한다. 두 제공자가 같은 화면에 있다는 이유로 업무 공유나 상호 지시가 생기지는 않는다.

현재 `shared/contracts.ts`는 증거 출처와 관찰 모드를 rollout 하나로 제한하고 세션 ID에 제공자 구분이 없다. `server/collector.ts`도 Codex 수집과 해석이 결합돼 있다. Claude 기록을 기존 Codex 파서에 바로 넣는 방식은 사용할 수 없다.

Claude command hook은 필요한 메타데이터만 선별하여 로컬 수신함에 원자적으로 기록하고 빠르게 종료하도록 설계한다. 관제 서버가 꺼져도 Claude 작업이 계속돼야 하며, 프롬프트·도구 출력·인증 값은 수신함에도 저장하지 않는다. 현재 서버는 읽기 전용 GET/SSE이므로 그대로 HTTP hook 수신기로 쓸 수 없다. HTTP 수신은 별도 인증·입력 검증을 갖추는 후속 대안이다.

### 단계와 완료 조건

| 단계 | 작업 | 완료 조건 |
| --- | --- | --- |
| 1. 공통 모델 분리 | provider, 원본 session ID, 부모·하위 에이전트 ID, 출처를 추가하고 내부 식별자를 제공자별로 분리. 기존 DB 이전 및 제공자별 연결 상태·수집 한도 분리 | 기존 Codex 상태·기록을 유지하고 같은 ID가 들어와도 Claude와 충돌하지 않음 |
| 2. Nest 기록 관찰 | Claude transcript 전용 어댑터 추가. cwd와 Git common directory로 본 저장소/worktree 연결. 하위 에이전트 기록은 별도 주체로 처리 | 과거 기록이 현재 실행으로 보이지 않고, 불완전·중복·알 수 없는 기록을 안전하게 처리 |
| 3. Nest 실시간 훅 | 기존 훅을 보존하며 관제 훅만 추가. 도구 시작/성공/실패, 턴 반환, 세션 종료, 하위 에이전트를 정규화 | 읽기·편집·긴 명령·실패·입력/승인 대기·하위 에이전트·중단/재개를 실제 세션으로 확인. 서버 종료가 Claude 작업을 막지 않음 |
| 4. 복구 및 Loop 확장 | 훅과 transcript의 같은 도구 호출을 연결하여 중복 상태 변경 방지. 재시작·누락·역순 복구 후 같은 어댑터로 Loop 연결 | Nest와 Loop, Codex와 Claude가 동시에 올바른 층·상태에 표시되고 새로고침 시 과거 이동을 재생하지 않음 |
| 5. 선택적 실행 제어 | 관제기가 시작·소유하는 Claude 실행을 CLI JSON stream 또는 Agent SDK로 관리. 작업 지시·승인·취소·비용 한도는 별도 계약 | 관찰 기능과 실행 권한을 구분하고 실제 실행 결과·중단·재개를 검증한 뒤 제공 |

Read/Glob/Grep 등은 자료 확인, Edit/Write 등은 파일 편집, WebSearch/WebFetch는 정보 조회로 분류한다. Bash/PowerShell은 명령 의미로 분류하며 AskUserQuestion과 권한 승인은 구분한다. `PreToolUse`만으로 권한 승인이나 실제 실행 성공을 단정하지 않는다. Stop은 응답 반환이며 전체 업무 완료로 처리하지 않는다. 훅에서 제공되는 tool ID로 transcript와 연결하고, 결과를 확인할 수 없으면 불명확 상태를 유지한다.

### 대안과 지원 경계

- **CLI/SDK로 새 실행 관리:** 공식 [programmatic CLI 문서](https://code.claude.com/docs/en/headless)의 `claude -p`와 `stream-json`, [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview)의 TypeScript/Python 경로가 있다. 기존 임의 터미널 세션을 그대로 원격 제어하는 기능까지 확인한 것은 아니다. SDK 인증·과금은 도입 시 별도로 검토하며 Claude 구독 사용량을 제품에 그대로 붙일 수 있다고 가정하지 않는다.
- **OpenTelemetry:** 공식 [Monitoring 문서](https://code.claude.com/docs/en/monitoring-usage)는 사용량·비용·도구 활동 계측을 제공한다. 나중에 운영 지표를 추가할 때 적합하며, 첫 사무실 동작 관찰에는 훅 경로를 우선한다.
- **Claude 일반 웹 채팅·Cowork·원격 실행:** 로컬 Claude Code에서 확인한 경로와 같다고 볼 수 없다. 해당 실행 환경에서 이벤트를 내보내고 로컬 관제까지 전달할 수 있는지 별도 확인이 필요하다. 이번 판정은 로컬 Claude Code에 한정한다.
- **확인할 수 없는 상태:** 기록·훅이 없는 구간의 실제 작업 여부, 모델 내부 사고 과정, 다른 기기의 비공개 세션은 추정하여 표시하지 않는다. 이벤트 수신 중단과 작업 종료를 구분한다.

권장 순서는 **공통 모델 분리 → Nest의 Claude 관찰 → 실제 훅 검증 → Loop → 선택적 실행 제어**다. 이 절은 조사와 제안이며 Claude 어댑터·설정 적용은 아직 구현하지 않았다.

## 개인 휴대폰 관제 검토 및 제안 로드맵 — 2026-10-21

### 판정과 현재 상태

**서버·에이전트·파일·DB를 이 PC에 두고, 개인 휴대폰을 관제 화면으로 사용하는 구성은 가능하다.** Android와 iPhone 모두 우선 설치형 웹앱(PWA)을 검토한다. 휴대폰에서 모델이나 개발 도구를 실행할 필요는 없다. 화면을 보는 기능과 PC 작업을 지시·승인·중단하는 기능은 별도 단계로 구현한다.

현재 상태는 휴대폰 연결 완료가 아니다. `server/index.ts`는 127.0.0.1에만 바인딩하며 localhost Host/HTTP Origin만 허용한다. API는 GET/HEAD와 snapshot/SSE뿐이고 로그인·쓰기 API가 없다. 휴대폰에서 localhost를 열면 PC가 아니라 휴대폰 자신을 가리킨다. 같은 Wi-Fi에서도 현재 설정 그대로 PC 주소로 접속할 수 없다.

`src/App.tsx`는 같은 출처의 상대 API 주소를 사용하므로 원격 HTTPS 프록시 뒤에서 재사용할 수 있다. 좁은 화면 레이아웃은 있으며 기존 390×844 브라우저 검증 기록도 있지만, 실제 휴대폰·통신망·백그라운드 복귀 검증은 아니다. manifest, service worker, push, 자동 잠금 복귀 처리는 아직 없다. 조사 시점 4310 포트의 리스너도 없었으므로 과거 문서의 '실행 중'을 현재 가동 증거로 사용하지 않는다.

이 PC의 Tailscale 설치와 상태를 직접 확인했다. BackendState=Stopped, Self.Online=false, Serve 설정 없음이었다. 연결·계정 로그인·프록시 공개·방화벽 변경은 이번 조사에서 수행하지 않았다. 휴대폰 OS와 기기 연결 여부는 확인되지 않았다.

### 권장 구성과 대안

`개인 휴대폰 PWA → Tailscale 비공개 HTTPS → PC의 관제 서버 → 로컬 Codex/Claude 관찰·실행 계층`

PC와 휴대폰에 Tailscale을 연결하고 Serve로 localhost 서비스를 비공개 HTTPS 주소에 연결하는 구성을 우선 제안한다. [Tailscale Serve 공식 문서](https://tailscale.com/docs/features/tailscale-serve)는 같은 tailnet 기기에서 로컬 서비스에 접속하는 방식과 HTTPS·접근 정책을 설명한다. 이 구조에서는 관제 백엔드를 loopback에 유지할 수 있다. 실제 허용 사용자·기기·포트는 접근 정책으로 제한해야 하며, tailnet에 연결됐다는 사실만으로 모든 구성원을 관제 사용자로 취급하지 않는다.

현재 Host/Origin 검사를 해제하는 방식은 사용하지 않는다. 지정된 HTTPS 출처와 신뢰할 프록시 경로를 명시하고, 인증 주체를 검증하는 원격 접속 모드를 설계한다. 프록시가 전달하는 사용자 헤더는 그 프록시를 통해 온 요청에서만 신뢰한다. 개발용 Vite 대신 production 화면을 제공한다.

| 선택지 | 검토 결과 |
| --- | --- |
| 같은 Wi-Fi의 모바일 브라우저 | 가능하나 로컬 접속 경로·인증 설정을 추가해야 하며 외출 시에는 사용할 수 없음 |
| Tailscale + PWA | 개인 기기 관제의 우선 제안. PC와 휴대폰의 Tailscale 연결 및 비공개 HTTPS 설정 필요 |
| Cloudflare Tunnel + Access + PWA | 휴대폰 VPN 앱 없이 접속하려는 경우의 대안. PC의 outbound 터널과 로그인 정책을 구성하며 외부 서비스 의존성이 추가됨 |
| Android/iOS 전용 앱 | 가능. 웹 화면을 재사용하는 Capacitor도 대안이나 배포·서명·업데이트·플랫폼별 검증이 추가됨 |

Cloudflare 대안의 근거: [Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/)과 [Access로 자체 앱 보호](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/). 터널만 만든 상태를 사용자 인증 완료로 간주하지 않는다. 전용 앱 재사용 경로의 근거는 [Capacitor](https://capacitorjs.com/docs)다. 이 PC가 Windows라는 점은 PWA 관제를 막지 않지만, iOS 네이티브 앱의 로컬 빌드에는 [macOS와 Xcode](https://capacitorjs.com/docs/getting-started/environment-setup)가 필요하다. 별도 Mac 또는 클라우드 빌드 경로를 도입하지 않는 한 이 PC만으로 iOS 네이티브 빌드를 완결할 수 없다.

### 단계와 완료 조건

| 단계 | 작업 | 완료 조건 |
| --- | --- | --- |
| 1. PC 상시 운영 | production 서버 자동 실행·실패 복구·DB 보관 설정. 원래 사용자 프로필과 경로·권한을 유지하며 절전·재부팅 정책 확인 | 재부팅 후 Nest 관찰이 복구되고 중복 수집기·DB 충돌이 없음 |
| 2. 비공개 읽기 관제 | 인증·기기 접근 제한·HTTPS·명시적 Host/Origin 및 프록시 신뢰 경계 추가. SSE의 버퍼링·타임아웃 확인 | 실제 휴대폰에서 Wi-Fi와 LTE/5G로 Nest 상태 수신. 허용하지 않은 기기는 거부됨 |
| 3. PWA 및 모바일 복귀 | manifest·아이콘·standalone 표시, 필요 시 정적 화면용 service worker. 마지막 수신 시각·연결 끊김 표시, pageshow/visibilitychange 및 네트워크 복귀 시 snapshot/SSE 재동기화 | 홈 화면 설치, 화면 잠금·앱 전환·통신망 변경 후 최신 상태 복원. 오래된 상태를 실시간으로 표시하지 않음 |
| 4. 중요 알림 | 오류·입력 대기·명시적으로 확인된 완료 등 이벤트에 push 추가. 기기별 동의·해지·중복 방지와 최소 알림 내용 설계 | 실제 잠금 화면에서 알림 수신·탭 후 최신 상태 조회 검증. 응답 반환을 전체 업무 성공 알림으로 바꾸지 않음 |
| 5. Claude와 Loop 확장 | 현재 Codex/Nest의 원격 읽기를 먼저 검증하고, 앞 절의 Claude 어댑터와 Loop도 같은 API로 제공 | 제공자·프로젝트별 상태와 끊김을 구분하고 원문 기록·인증 정보는 휴대폰에 노출하지 않음 |
| 6. 선택적 작업 제어 | PC 측 실행 소유권과 명령 API 추가. 사용자·기기 인증, 승인 대상/유효 시간, 요청 중복 방지, 작업별 결과·감사 기록 설계 | 재전송해도 작업이 한 번만 생성되고 승인·취소는 해당 실행에만 적용. 기존 임의 세션을 자동으로 제어할 수 있다고 가정하지 않음 |

설치 요건의 근거는 [web.dev의 PWA 설치 문서](https://web.dev/articles/install-criteria)다. API·SSE 응답은 service worker의 오프라인 캐시에서 제공하지 않는다. 정적 화면 캐시가 있어도 PC 단절 중에는 최신 상태 확인·새 실행·승인을 할 수 없다. 상태 메타데이터를 기기에 보관할 경우 별도 보관·삭제 정책을 둔다.

### 동작 한계와 검증 경계

- **PC 가동 전제:** PC 전원·네트워크·관제 서버·해당 에이전트가 필요한 상태로 실행돼 있어야 한다. PC가 꺼지거나 절전으로 멈추면 이 PC만으로 새 상태·새 알림을 생성하거나 원격 명령을 처리할 수 없다. 별도 상시 가동 장치 없이 PC 정지 원인을 휴대폰에서 정확하게 구분할 수도 없다.
- **화면 잠금 중 지속 연결:** 모바일 OS가 웹 화면을 중단·회수할 수 있으므로 SSE나 애니메이션의 무중단 실행을 보장하지 않는다. [브라우저 수명 주기 문서](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)를 근거로, 전경에서는 실시간 화면·배경에서는 push·복귀 시 재동기화로 설계한다. push 자체도 즉시 도착을 보장하지 않는다.
- **iPhone 알림:** [Apple/WebKit 문서](https://webkit.org/blog/13878/)에 따르면 iOS/iPadOS 16.4 이상에서는 홈 화면에 추가한 웹앱에 Web Push를 사용할 수 있으며 사용자 허용이 필요하다. 실제 기기 버전과 알림 설정을 확인하는 검증이 남는다.
- **외부 의존성:** PC에서 작업을 실행하더라도 비공개 연결의 인증·연결 조정, 또는 Web Push 전송은 외부 서비스에 의존할 수 있다. 프롬프트·로그·인증 정보를 알림 본문에 넣지 않는다.
- **실제 검증 미실시:** 이번 결과는 코드·PC 설정·공식 문서에 근거한 구현 가능성 검토다. 실제 휴대폰 접속·PWA 설치·알림 수신·원격 제어의 성공 결과는 아직 없다.

권장 첫 완료 지점은 **현재 PC에서 Nest를 계속 실행하면서, 외부 통신망의 개인 휴대폰 PWA로 인증 후 상태를 확인하고 잠금 복귀 시 복구하는 것**이다. 이 절은 조사 제안이며 접속 공개나 앱 구현을 수행한 상태가 아니다.

## 사용량 재개 예약
한도 조회 결과 ordinaryUsageAllowed=true, 계정 codex 주간 사용 19%, reset 1793096970. normalModelSlug=null 및 secondary=null로 현재 모델의 모든 적용 한도가 확인되지 않아 사용자 전역 규칙에 따라 사전 heartbeat 미등록. 기존 같은 채팅 예약 검색 결과 없음. 실제 한도 오류는 관측하지 않았다.

## 공간 확장 수동 관제 범위 확정 — 2026-10-21

사용자가 공간 확장 v2 보고서를 읽고 권장 순서대로 진행하도록 요청했다. 추가 범위는 실험실·검사실의 명령 목적 표시, 수동 작업 카드/관계/담당/완료 기준, 버전별 수동 검토 의뢰함과 공동 미팅룸, Work를 포함한 수동 제작 좌석 지정이다. 로컬 보드 편집만 허용하며 다른 세션 실행·메시지 전송·승인 응답·자동 회의 참여·Work 실행 이벤트 연동은 이 범위에 포함하지 않는다. 수동 기록은 관측된 실행 상태와 구분하고 원래 세션은 계속 독립 실행한다. 사용법은 루트 README, 실제 검증은 구현_검증이력_관찰한계.md의 공간 확장 절을 따른다.


## 생각·진행 요약 범위 확장 — 2026-10-26

이 채팅에서 사용자가 생각 구현 계획과 구현을 요청했다. 기존 제한 메타데이터 수집의 예외로 제공자가 명시적으로 제공한 추론 요약과 공개 진행 설명을 로컬 DB·화면에 제한해 보관한다. 내부 분석·암호화 내용·원문 thinking·사용자 메시지·최종 답변·도구 출력은 계속 제외한다. 추가 모델 호출이나 실행 제어를 추가하지 않는다. 상세 계약과 검증은 [생각·진행 요약 계획](design/THOUGHT_PROGRESS.md)과 루트 README를 따른다.

## 사용자 시작형 단일 실행 범위 확장 — 2026-10-29

사용자가 8순위 진행을 요청했다. 기존 관찰 경로를 유지하며, 별도 실행 전 확인 뒤 관제 앱이 생성한 Windows Codex 읽기 전용 실행 한 건만 관리한다. 기본 꺼짐·등록된 linked worktree·동시 1개·중복 방지·소유 ID·중단/종료 구분·재시작 비재실행과 미확인 격리를 적용한다. [현재 구현 계약](design/OWNED_EXECUTION.md)을 따른다. 쓰기·자동 worktree·큐·스케줄러·기존 세션 제어·원격 쓰기 허용은 승인 범위에 추가하지 않았다.


## 제한된 자동 검토 회의 범위 확장 — 2026-10-29

사용자가 10순위 진행을 요청했다. 8순위 소유 실행 기반으로 별도 opt-in과 파일 미리보기/전송 확인 뒤 두 AI 검토 역할이 같은 한 파일 버전을 순차 검토하고 최대 두 발언으로 종료한다. [현재 계약](design/REVIEW_MEETINGS.md)을 따른다. 동의/차이는 모델 자기 보고이며 사용자 결론·카드 완료와 별도다. 기존 관찰 세션 메시지 전송·자동 배정·무제한 회의·원격 실행·3D 렌더러 전환은 추가하지 않는다.
