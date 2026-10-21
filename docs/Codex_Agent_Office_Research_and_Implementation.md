# Codex Agent Office — 심층 조사와 구현 명세

> 현재 구현 기준(사용자 확정): [DevSpace 관제 계획](DEVSPACE_OFFICE_PLAN.md). DevSpace 최상위 → Nest 먼저 → Loop 연결 순서이며, 제품 범위가 충돌하면 관제 계획을 우선합니다. 실제 구현·검증은 [구현 현황](IMPLEMENTATION_STATUS.md), 문서별 역할은 [읽기 순서](README.md)를 참조하세요.


조사일: 2026-10-20  
범위: Codex 에이전트를 가상 직원으로 표현하는 사무실, 실제 작업 실행과 협업, UI·공간·캐릭터 디자인, 참고 저장소.  
검증 방식: 공식 문서, 공개 README, 디렉터리와 주요 소스 코드 확인. 저장소를 설치하거나 실제 모델 작업을 실행한 벤치마크는 아니다. 아래의 구성·수치·타입·일정은 별도 표시가 없는 한 **이 보고서에서 제안하는 구현 명세**다.

## 1. 권장하는 완성 형태

**읽기 쉬운 React 운영 화면 + 2D 사무실 + 로컬 Codex 실행 관리자**를 만든다. 사무실은 누가 어떤 일을 하는지 보여주고, 일반 UI가 작업 설명·승인·변경 파일·검증 결과를 담당한다.

첫 단계에서는 기존 Codex의 활동을 관찰한다. 다음 단계에서는 사무실에서 시작한 작업을 직접 관리한다. 이후에 독립 작업 큐, 담당자, 리뷰, worktree를 추가한다. 3D는 기본 업무 흐름이 안정된 뒤 선택한다.

| 원하는 결과 | 출발점 | 이후 확장 |
| --- | --- | --- |
| 지금 쓰는 Codex 작업자가 캐릭터로 나타남 | hooks 기반 관찰기, 제한된 rollout 어댑터 | 연결 상태·작업 이력·필터 |
| 직원에게 업무를 주면 실제 Codex가 실행됨 | 서버 측 SDK 또는 exec runner | 중단·재개·결과 검증 |
| 승인·추가 지시·대화 이력까지 한 화면에서 관리 | app-server 어댑터 | 공식 프로토콜 변화 대응 |
| 여러 직원이 업무를 인계하고 리뷰 | 자체 task/run/queue와 worktree 관리자 | 일정·예산·팀 접근 제어 |

내장 subagent를 화면에 표시하는 기능과 자체 scheduler가 독립 Codex 실행을 배정하는 기능은 별개다. 영구 직원 프로필, 업무, 실행 인스턴스, Codex thread, turn을 각각 식별한다.

## 2. 저장소 비교

아래의 지원 여부는 조사 시점 공개 소스 기준이다. 별 수, 홍보 문구, 화면의 복잡도를 제품 완성도의 대용으로 쓰지 않았다.

| 저장소 | 확인한 Codex 연결 | 참고할 영역 | 코드 라이선스·별도 조건 |
| --- | --- | --- | --- |
| [frankshane/pixel-office](https://github.com/frankshane/pixel-office) | Codex subagent rollout 관찰 | 작은 Node/SSE/Canvas 구조 | MIT |
| [NosytLabs/agent-office](https://github.com/NosytLabs/agent-office) | hooks 관찰 + 선택적 exec 실행 | 이벤트의 출처·불명확 상태·사용량 처리 | MIT, 자산 출처 별도 |
| [GreenSheep01201/claw-empire](https://github.com/GreenSheep01201/claw-empire) | Codex CLI 실행 | 한국어 조직·업무 보드·React/Pixi 통합 | Apache-2.0 |
| [basriayaz/pixel-office](https://github.com/basriayaz/pixel-office) | Codex CLI 실행 | 영구 직원·메모리·업무 인계 | MIT |
| [pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents) | 원본 구현은 Claude Code, Codex는 roadmap | Canvas 렌더러·provider 경계·맵 편집 | MIT, 외부 자산 조건 별도 |
| [ringhyacinth/Star-Office-UI](https://github.com/ringhyacinth/Star-Office-UI) | Codex 전용 어댑터 확인 안 됨 | 아늑한 방·상태별 공간 표현 | 코드 MIT, 미술은 비상업적 학습·시연 등 제한 |
| [AgentSystemLabs/agent-office](https://github.com/AgentSystemLabs/agent-office) | Codex provider 구현 | 3D 책상·공동 terminal | MIT, WIP 명시 |
| [iamlukethedev/Claw3D](https://github.com/iamlukethedev/Claw3D) | OpenClaw/Hermes/custom HTTP/demo, Codex native 미확인 | 3D 공간·가구·이벤트와 장면 분리 | MIT |

### 선택에 영향을 주는 구체적인 차이

- **frankshane**: 기존 subagent가 보이는 관찰기다. 새 직원을 실행하지 않는다. 자동 설치는 macOS 중심이며, 로그 종료 이벤트 누락과 기본 서버 bind 범위를 확인해야 한다. 수정 시작점은 loopback bind와 연결/상태 불명확 처리다. [README와 개발 문서](https://github.com/frankshane/pixel-office/blob/main/pixel-office/docs/DEVELOPMENT.md)
- **NosytLabs**: 관측되지 않은 성공이나 사용량을 만들어 내지 않는 정책이 유용하다. observer와 task runner를 구분한다. 자체 이벤트 계약을 설계할 때 먼저 읽는다. [관찰 계약](https://github.com/NosytLabs/agent-office/blob/main/docs/runtime-observers.md)
- **Claw-Empire**: 넓은 기능 범위를 이해하기 좋은 사례다. 조사한 `buildAgentArgs`는 도구를 쓰는 Codex 실행에 `--yolo`를 추가한다. 해당 실행 정책은 그대로 가져오지 않는다. [실행 인수 코드](https://github.com/GreenSheep01201/claw-empire/blob/main/server/modules/workflow/core/cli-tools.ts)
- **basriayaz**: 직원 정체성과 실행 thread를 이어 붙이는 구조가 유용하다. 이 통합의 Codex에는 Claude와 같은 interactive permission card가 없다. [Codex 어댑터](https://github.com/basriayaz/pixel-office/blob/main/src/server/codex.ts)
- **Pixel Agents**: 예전 `pablodelucca` 이름으로 소개된 원본의 현재 주소는 `pixel-agents-hq`다. Codex용 fork와 원본 지원 범위를 구분한다. [provider 계약](https://github.com/pixel-agents-hq/pixel-agents/blob/main/core/src/provider.ts)
- **Star-Office-UI**: 상태를 보내는 Codex producer가 추가로 필요하다. 미술 사용 범위가 코드 라이선스보다 제한적이므로 공개 제품의 기본 에셋으로 채택하기 전에 원문 조건을 확인한다. [원본 README](https://github.com/ringhyacinth/Star-Office-UI)
- **AgentSystemLabs**와 **Claw3D**: 3D가 우선이면 둘을 함께 비교한다. 전자는 실제 Codex 실행 쪽, 후자는 공간과 renderer 경계를 읽는 쪽으로 나누면 좋다. 두 앱의 기능을 동일한 Codex 호환성으로 묶지 않는다.

### 화면 레퍼런스

아래는 원본 저장소에서 확인한 이미지 경로 또는 스크린샷 폴더다. 최종 시안은 원본 그림을 복제하지 않고 별도로 설계했다.

| 확인할 시각 요소 | 원본 화면 |
| --- | --- |
| 부서·책상·직원 밀도 | [Claw-Empire Office](https://raw.githubusercontent.com/GreenSheep01201/claw-empire/main/Sample_Img/Office.png) |
| 업무 보드와 사무실의 연결 | [Claw-Empire Kanban](https://raw.githubusercontent.com/GreenSheep01201/claw-empire/main/Sample_Img/Kanban.png) |
| 작은 Codex 관찰 사무실 | [frankshane preview](https://raw.githubusercontent.com/frankshane/pixel-office/main/pixel-office/docs/preview.png) |
| 픽셀 장면과 배치 | [Pixel Agents office](https://raw.githubusercontent.com/pixel-agents-hq/pixel-agents/main/webview-ui/public/office.png) |
| 직원 생성과 꾸미기 | [basriayaz hire](https://raw.githubusercontent.com/basriayaz/pixel-office/main/docs/hire.jpg) · [themes](https://raw.githubusercontent.com/basriayaz/pixel-office/main/docs/themes.jpg) |
| 따뜻한 실내·휴식 구역 | [Star-Office-UI screenshots](https://github.com/ringhyacinth/Star-Office-UI/tree/master/docs/screenshots) |
| 관찰용 운영 화면 | [NosytLabs studio](https://raw.githubusercontent.com/NosytLabs/agent-office/main/docs/screenshots/studio-office.png) |
| 3D 사무실과 별도 상세 화면 | [Claw3D home](https://github.com/iamlukethedev/Claw3D/blob/main/home-screen.png) |

## 3. 화면 설계

### 3.1 세 가지 방향

| 방향 | 주요 이점 | 구현 부담 | 이 보고서의 선택 |
| --- | --- | --- | --- |
| 픽셀 사무실 전체 화면 | 직원과 공간의 관계가 직관적 | 긴 설명·승인·코드 diff 배치가 어려움 | 관찰 모드에 적합 |
| 일반 운영 UI + 2D 사무실 | 가독성과 공간감을 함께 유지 | DOM과 scene 선택 상태 동기화 필요 | 기본안 |
| 3D 디오라마 | 시연과 몰입감 | 카메라·가림·GPU·에셋 제작 | 선택 확장 |

### 3.2 정보 구조

상단에는 프로젝트 선택, 전체 연결 상태, 현재 실행 수, 새 작업을 둔다. 왼쪽에는 직원과 작업 필터를 둔다. 중앙에는 공간을 둔다. 오른쪽에는 선택한 직원의 현재 업무, 실행 단계, 이벤트, 변경 파일, 승인 요청, 결과를 둔다.

새 작업 화면은 목표, 대상 프로젝트, 완료 조건, 허용 작업 범위, 담당자를 입력받는다. 브랜치·권한 설정은 필요한 경우 펼친다. 작업을 시작하기 전에 모든 내부 ID나 provider 설정을 사용자에게 강제로 입력시키지 않는다.

실제 제어가 불가능한 관찰 세션에서는 실행용 버튼을 제공하지 않고 관찰 범위와 연결 상태를 표시한다. 제어 가능한 기능은 capability에 따라 노출한다.

### 3.3 화면 치수 제안

| 구간 | 권장 배치 |
| --- | --- |
| 1920px | 상단 64px, 외곽 24px, 왼쪽 240px, 오른쪽 380px, 열 간격 16px. 중앙 가용 폭 약 1220px |
| 1440px | 왼쪽 약 220px, 필요 시 상세 drawer. 사무실을 지나치게 줄이지 않음 |
| 1024px | 직원 목록을 상단 가로 카드로 이동, 사무실+상세 2열 또는 상세 접기 |
| 736px 이하 | 직원 목록, 사무실, 상세를 DOM 순서에 맞게 세로 배치 |
| 430px 이하 | 방과 작업 카드 1열. 전체 맵 축소보다 선택 직원·업무 목록 우선 |

너비는 출발값이다. 실제 한국어 작업명, 긴 파일 경로, 오류 메시지, 승인 명령을 넣어 다시 결정한다. 작은 화면에서 텍스트를 읽을 수 없게 축소하지 않는다.

### 3.4 스타일 토큰 제안

| 토큰 | 밝은 테마 시작값 | 사용 목적 |
| --- | --- | --- |
| app background | `#F5F7FB` | 창 바탕 |
| panel | `#FFFFFF` | 로그·승인·상세 영역 |
| primary text | `#202734` | 본문 |
| secondary text | `#5D687B` | 보조 설명 |
| divider | `#DCE2EB` | 영역 구분 |
| accent | `#509BF8` | 선택 테두리·캐릭터 강조 |
| primary action | `#246BBD` | 밝은 테마의 주요 버튼 |

본문은 Pretendard와 운영체제 sans-serif fallback을 쓰고 15–16px부터 시작한다. 캡션은 13–14px, 제목은 22–28px를 기준으로 한다. 픽셀 폰트는 장식적인 표지판에만 제한적으로 쓴다. 색상 대비는 최종 배경과 조합해 검증한다. 상태는 색과 함께 아이콘·짧은 문구로 구분한다.

지도는 따뜻한 회백색 바닥과 나무 책상으로 공간감을 주되, 로그·승인 패널의 대비와 가독성을 우선한다. 어두운 테마는 각각의 제품 토큰을 대응시키고 Canvas에도 실제 계산된 색을 전달한다.

### 3.5 화면에서 의미를 유지하는 규칙

1. 목록과 사무실은 같은 `selectedAgentId`를 쓴다.
2. 캐릭터 클릭, 목록 클릭, 키보드 선택이 같은 상세 정보를 연다.
3. 승인 요청은 고정된 목록에도 남긴다. 말풍선이 사라져도 요청은 남는다.
4. 전체 말풍선을 동시에 띄우지 않는다. 선택 직원과 긴급 요청을 우선한다.
5. 새 이벤트마다 상세 패널을 맨 아래로 강제 이동하지 않는다. 사용자가 과거 기록을 보고 있으면 새 이벤트 수만 알린다.
6. 비동기 갱신은 선택과 키보드 포커스를 보존한다.
7. 화면 밖 직원, 확대 중 가려진 직원의 상태는 목록에서도 찾을 수 있다.
8. `prefers-reduced-motion`에서는 위치를 즉시 갱신하고 텍스트·아이콘만 바꾼다.
9. 시연 데이터에는 항상 데모 출처를 표시한다.
10. 시간 경과만으로 진행률을 만들어 내지 않는다. 완료 조건 3개 중 2개 충족처럼 실제 분모가 있을 때만 비율을 표시한다.

## 4. 사무실 렌더링 명세

### 4.1 엔진 선택

- 아주 작은 고정 사무실: Canvas 2D 또는 DOM/CSS로 먼저 검증한다.
- 맵·가구·캐릭터 수가 늘어날 계획: PixiJS를 기본으로 삼는다. PixiJS는 2D scene graph와 WebGL/WebGPU 렌더링을 제공한다. [공식 소개](https://pixijs.com/8.x/guides/getting-started/intro)
- 장면 전환과 게임형 맵 편집이 중심: Phaser를 비교한다. [공식 React/TypeScript 템플릿](https://github.com/phaserjs/template-react-ts)
- 3D를 명시적으로 선택: Three.js, React Three Fiber, Drei를 검토한다. [R3F 소개](https://r3f.docs.pmnd.rs/getting-started/introduction)

현재 `@pixi/react` README는 React 19/PixiJS 8 조합을 명시한다. 기존 React 18 앱에 무조건 최신 패키지를 추가하지 않는다. 기존 앱은 `ref`와 effect로 Pixi runtime을 직접 연결하거나 호환 버전을 선택한다. [Pixi React](https://github.com/pixijs/pixi-react)

### 4.2 공간 구성

첫 맵은 네 구역으로 제한한다.

| 구역 | 실제 의미 | 캐릭터 표현 |
| --- | --- | --- |
| 계획 구역 | 작업 분해·조사 | 문서를 읽는 모션 |
| 작업 구역 | 코드 읽기·변경·명령 실행 | 책상·모니터 |
| 검증 구역 | 테스트 또는 명시한 검증 실행 | 테스트 아이콘·검증 단말 |
| 검토 구역 | 결과 검토·사용자 확인 | 결과 폴더·검토 상태 |

휴게 공간은 장식 또는 실제로 할당된 작업이 없는 상태에만 쓴다. 연결 끊김이나 긴 도구 실행을 휴식으로 처리하지 않는다. 방 이동은 업무 진행을 설명하는 연출이므로 에이전트가 도착할 때까지 실제 실행을 기다리지 않는다.

### 4.3 타일·스프라이트

시작 규격은 16×16px 타일과 같은 기준으로 제작한 32×48px 캐릭터를 제안한다. 2배 또는 3배 정수 확대, nearest-neighbor 샘플링, 발끝 기준 앵커를 사용한다. 다른 규격의 에셋을 고르면 맵 전체를 같은 기준으로 재설정한다.

| 자산 | 최소 제작 단위 |
| --- | --- |
| 캐릭터 | idle 2–4프레임, 4방향 walk 각 4프레임, work 4프레임 |
| 가구 | 책상·의자·모니터·선반·식물·회의 테이블 |
| 상태 표시 | 실행·입력 대기·승인 대기·검토·오류·연결 불명 |
| 조명 | 캐릭터 발 그림자, 약한 실내 명암 |

몸 전체 스프라이트와 머리·옷·소품 레이어 방식을 동시에 시작하지 않는다. 외모 조합이 중요해지면 파트별 규격으로 전환한다. 아바타 4명의 외모를 만들기 위해 매 프레임 이미지 모델을 호출할 이유는 없다.

### 4.4 맵 데이터

맵은 렌더링 이미지와 상호작용 데이터를 분리한다. 아래 필드 이름은 자체 제안이다. Tiled는 맵과 객체에 사용자 속성을 저장할 수 있으므로 이러한 계약을 편집기에 연결할 수 있다. [Tiled custom properties](https://doc.mapeditor.org/en/stable/manual/custom-properties/)

```ts
type OfficeMap = {
  schemaVersion: 1;
  tileSize: number;
  width: number;
  height: number;
  floor: number[];
  collision: boolean[];
  furniture: FurniturePlacement[];
  interactionTargets: InteractionTarget[];
};

type FurniturePlacement = {
  id: string;
  assetId: string;
  tileX: number;
  tileY: number;
  rotation: 0 | 90 | 180 | 270;
  depthAnchorY: number;
};

type InteractionTarget = {
  id: string;
  kind: "seat" | "review" | "test" | "meeting";
  roomId: string;
  tileX: number;
  tileY: number;
  facing: "up" | "down" | "left" | "right";
  capacity: number;
};
```

렌더링 레이어는 바닥, 벽, 가구, 캐릭터, 전경 물체, 상태 라벨로 분리한다. 충돌 격자와 interaction target은 화면에 항상 표시할 필요가 없다. 캐릭터와 가구의 깊이는 발끝/바닥 접점 Y값으로 정렬하고, 책상 앞·뒤 가림을 실제 그림으로 확인한다.

### 4.5 움직임과 성능

- A* 등의 경로 계산은 목표 타일이 바뀌었을 때만 수행한다.
- 상태가 자주 바뀌면 약 400ms 정도 묶어서 연출한다. 승인·오류·연결 끊김 알림은 즉시 표시한다.
- 통로를 1칸으로 꽉 채우지 않고 교차가 가능한 공간을 둔다.
- 여러 직원이 동일 좌석을 목표로 삼지 않도록 좌석 예약을 둔다.
- 카메라 밖 인물도 업무 상태는 유지하되 애니메이션 갱신량을 줄일 수 있다.
- React state는 업무·선택·패널을 관리한다. `x/y`, 프레임, 속도와 경로 보간을 매 프레임 React setState로 넣지 않는다.
- Pixi 생성은 컴포넌트 생명주기에 한 번, 종료 시 ticker·listener·texture 소유권을 정리한다.
- 탭이 보이지 않을 때 애니메이션을 낮추거나 중지한다. backend 작업은 계속 관찰한다.
- FPS 목표는 실제 장치에서 측정한다. 이 조사에서 특정 인원 수에 대한 성능을 벤치마크하지 않았다.

### 4.6 3D로 확장하는 경우

고정된 orthographic 카메라와 약 35–45도 시점을 출발점으로 한다. 자유 이동을 핵심 업무 진입 조건으로 만들지 않는다. 책상 위 명령·코드·승인은 3D 텍스처 대신 DOM 패널로 읽는다. 반복 가구는 instancing, 정적 장면은 demand rendering, 그림자는 절제하는 방향으로 설계한다. [R3F 성능 가이드](https://r3f.docs.pmnd.rs/advanced/scaling-performance)

R3F의 현재 문서는 React 18과 Fiber 8, React 19와 Fiber 9의 대응을 설명한다. 기존 프로젝트의 React 버전과 renderer를 함께 결정한다. [공식 호환 설명](https://r3f.docs.pmnd.rs/getting-started/introduction)

## 5. 전체 구조

```mermaid
flowchart TD
  U["작업·승인·결과 UI"] --> S["브라우저 상태"]
  V["2D 사무실"] --> S
  S <--> B["로컬 bridge"]
  B --> R["이벤트 정규화·상태 계산"]
  R <--> D["SQLite·이벤트 이력"]
  B --> Q["작업 큐·실행 관리자"]
  Q --> A["Codex 어댑터"]
  A <--> C["Codex runtime"]
  C --> W["작업별 workspace"]
  A --> R
```

브라우저에는 계정 비밀이나 프로세스 실행 권한을 두지 않는다. 로컬 Node bridge가 Codex와 대화하고 이벤트를 UI에 전달한다. 관찰만 하는 모드는 SSE+snapshot으로도 충분하다. 제어 기능은 REST 요청과 SSE를 함께 사용하거나 WebSocket 한 연결로 구현할 수 있다. 어느 쪽이든 업무 상태를 transport 객체 자체에만 저장하지 않는다.

| 모듈 | 책임 | 해서는 안 되는 결합 |
| --- | --- | --- |
| Web UI | 작업·승인·결과 표현, 선택 | raw stdout을 직접 업무 성공으로 판정 |
| Office renderer | 위치·애니메이션·hit test | 작업 시작·승인·완료 결정 |
| Bridge/API | 로컬 접속, 요청 검증, 이벤트 전달 | 브라우저가 지정한 임의 shell 실행 |
| Provider adapter | 버전별 protocol을 공통 이벤트로 변환 | 모든 provider에 같은 parser 사용 |
| Reducer | 이벤트에서 domain 상태 계산 | 모델의 자유 텍스트를 승인 근거로 사용 |
| Scheduler | dependency·lease·동시성·재시도 | avatar 수만큼 항상 모델 실행 |
| Persistence | task/run/event/approval 이력 | UI 연결이 끊겼다고 이력 삭제 |
| Workspace manager | 경로·브랜치·writer·검증 환경 | worktree를 보안 sandbox로 간주 |

## 6. Codex 연결 구현

### 6.1 현재 문서에서 확인할 핵심

공식 문서는 자동 실행에 SDK, 풍부한 자체 클라이언트 연동에 app-server를 구분한다. **app-server 명령 전체와 WebSocket transport는 현재 experimental이며 production workload 지원 대상이 아니라고 명시되어 있다.** 개인용 실험 앱에서도 adapter와 버전을 고정해 변화 범위를 제한한다. [app-server](https://learn.chatgpt.com/docs/app-server) · [SDK](https://learn.chatgpt.com/docs/codex-sdk)

현재 `codex mcp-server`는 제거되었다. 외부 도구를 연결하는 MCP 사용과 Codex를 앱에서 제어하는 app-server는 별개의 역할이다. `--full-auto`도 현재 문서에서 제거된 옵션으로 안내한다. 오래된 명령을 그대로 복사하지 않는다. [MCP server 안내](https://learn.chatgpt.com/docs/mcp-server) · [비대화식 실행](https://learn.chatgpt.com/docs/non-interactive-mode)

### 6.2 관찰 모드

공식 hooks에는 session·subagent·tool·permission·stop·interrupt 등의 lifecycle 이벤트가 있다. local hooks는 신뢰와 지원 환경을 확인해야 하며 cloud-orchestrated Work는 일반 local command hooks와 범위가 다르다. transcript 형식은 안정적인 외부 계약으로 보장되지 않는다. [Hooks](https://learn.chatgpt.com/docs/hooks)

권장 observer는 작은 이벤트를 로컬 수집기로 보낸다. timeout을 짧게 두고, 가능한 이벤트에서는 비동기 전달을 쓴다. hook마다 전체 transcript를 다시 읽거나 모델로 요약하지 않는다. 미수신 이벤트는 연결 상태와 별도로 기록하고, source가 주지 않은 task 성공을 추측하지 않는다.

기존 GUI의 저장 기록을 읽는 것만으로 현재 다른 앱이 소유한 실행을 모두 제어할 수 있다고 가정하지 않는다. 첫 controller는 **자기가 시작한 실행만 소유**한다. 외부 thread는 해당 runtime의 실제 capability를 확인한 뒤 기능을 추가한다.

### 6.3 SDK로 실행하는 작은 예제

새 프로젝트는 yarn을 사용할 수 있다. 기존 저장소가 다른 package manager와 lockfile을 쓰면 그 규칙을 유지한다.

```bash
yarn add @openai/codex-sdk
```

아래는 서버 측 스트리밍 API 형태를 보여주는 예제이며 완성된 task runner가 아니다. `OFFICE_WORKSPACE`는 사용자가 선택하고 서버가 검증한 작업 경로로 설정한다. 예제는 조사 작업이므로 read-only로 시작한다.

```ts
import { isAbsolute } from "node:path";
import { Codex } from "@openai/codex-sdk";

const workspacePath = process.env.OFFICE_WORKSPACE;
if (!workspacePath || !isAbsolute(workspacePath)) {
  throw new Error("OFFICE_WORKSPACE에 절대 경로를 설정하세요.");
}

const codex = new Codex();
const thread = codex.startThread({
  workingDirectory: workspacePath,
  sandboxMode: "read-only",
});

const { events } = await thread.runStreamed(
  "프로젝트 구조를 조사하고 구현 후보와 검증 방법을 정리해 주세요."
);

for await (const event of events) {
  // 실제 앱에서는 이 위치에서 adapter → DB → UI로 전달한다.
  process.stdout.write(JSON.stringify(event) + "\n");
}
```

SDK는 CLI를 감싸 JSONL을 처리하며 `runStreamed`와 `resumeThread`를 제공한다. 브라우저 번들에 SDK를 넣지 않는다. 앱과 Codex runtime 버전을 함께 기록한다. [공식 SDK 소스 README](https://github.com/openai/codex/blob/main/sdk/typescript/README.md)

### 6.4 프로토콜별 어댑터

| 의미 | SDK/exec | app-server |
| --- | --- | --- |
| turn 시작 | `turn.started` | `turn/started` |
| item 시작 | `item.started` | `item/started` |
| item 완료 | `item.completed` | `item/completed` |
| 명령 항목 | `command_execution` | `commandExecution` |
| 파일 변경 | `file_change` | `fileChange` |

SDK 이벤트 원본: [events.ts](https://github.com/openai/codex/blob/main/sdk/typescript/src/events.ts), [items.ts](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts). 실제 구현에서는 설치한 runtime의 생성된 타입을 기준으로 exhaustiveness와 unknown event fallback을 작성한다.

### 6.5 app-server의 최소 흐름

Node가 `codex app-server`를 stdio 자식 프로세스로 실행한다. `initialize` 응답을 받은 뒤 `initialized`를 보내고 thread start/resume, turn start를 진행한다. wire는 JSON-RPC 계열이지만 `jsonrpc` 헤더를 생략한다. 상세 필드는 설치 버전에서 생성한다.

```bash
codex app-server generate-ts --out ./schemas
codex app-server generate-json-schema --out ./schemas
```

입력 parser는 newline까지 buffer에 모으고 메시지를 분류한다. `id + method`는 서버가 보낸 승인 등의 요청일 수 있고, `id + result/error`는 요청에 대한 응답이다. `method`가 있는 모든 메시지를 단순 notification으로 취급하지 않는다.

승인 요청에는 원래 request ID로 응답한다. `turn/steer`에는 `expectedTurnId`를 포함하고, `turn/interrupt`는 대상 thread/turn을 명시한다. 중단 요청 수락과 실제 종료 확인을 구분한다. [turn protocol](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/src/protocol/v2/turn.rs)

원시 프로토콜을 처음부터 손으로 전부 구현하기보다, 생성된 타입·작은 transport 계층·provider adapter를 분리한다. 사무실 UI가 protocol 변경의 영향을 직접 받지 않게 한다.

## 7. 상태와 데이터 모델

이 절의 이름과 enum은 **사무실 앱의 자체 계약**이며 Codex의 공식 타입을 재현한 것이 아니다.

### 7.1 네 종류의 정체성

| 개체 | 의미 | 유지되는 기간 |
| --- | --- | --- |
| OfficeAgent | 이름·역할·외모를 가진 직원 프로필 | 여러 작업에 걸쳐 유지 |
| Task | 목표·완료 조건·산출물이 있는 업무 | 접수부터 수락 또는 취소까지 |
| TaskRun | 특정 직원이 업무를 수행한 한 번의 시도 | 시작·재시도·실패를 각각 구분 |
| Codex thread/turn | runtime이 관리하는 대화와 실행 단위 | provider 계약에 따름 |

한 직원이 여러 대기 업무를 가질 수 있어도 첫 버전에서는 활성 실행 하나만 맡긴다. 한 task는 재시도 때 run이 늘어난다. run은 thread와 연결하고 현재 turn을 갱신하되 과거 turn은 이벤트로 보존한다.

```ts
type OfficeAgent = {
  id: string;
  name: string;
  role: "planner" | "frontend" | "backend" | "reviewer";
  avatarId: string;
  homeSeatId: string;
  enabled: boolean;
};

type TaskStatus =
  | "blocked" | "queued" | "ready" | "running"
  | "needs_review" | "accepted" | "failed" | "cancelled";

type RunStatus =
  | "starting" | "running" | "waiting_approval"
  | "waiting_input" | "cancel_requested" | "ended";

type RunOutcome = "succeeded" | "failed" | "cancelled" | "unknown";
type ConnectionStatus = "connected" | "reconnecting" | "disconnected" | "unknown";
type VisualActivity = "idle" | "reading" | "editing" | "testing" | "reviewing" | "walking";

type Task = {
  id: string;
  projectId: string;
  title: string;
  goal: string;
  acceptanceCriteria: string[];
  dependsOn: string[];
  status: TaskStatus;
  assignedAgentId?: string;
};

type TaskRun = {
  id: string;
  taskId: string;
  agentId: string;
  attempt: number;
  threadId?: string;
  currentTurnId?: string;
  worktreePath?: string;
  baseCommit?: string;
  runStatus: RunStatus;
  outcome?: RunOutcome;
  connection: ConnectionStatus;
  startedAt?: string;
  endedAt?: string;
};
```

### 7.2 중요한 상태 판정

| 관찰한 사실 | 앱이 기록할 것 | 화면 표현 |
| --- | --- | --- |
| 실행 시작 요청을 보냄 | starting | 시작 중 |
| 실제 turn 시작 | running | 작업 중 |
| 파일 탐색 도구 | 관찰된 item + reading | 읽기 표시 |
| 파일 변경 item | 변경 이력 + editing | 편집 표시 |
| 검증 명령 실행 | 검증 item + testing | 검증 구역 |
| 실제 승인 요청 | pending approval | 승인 대기 + 고정 카드 |
| 명령 하나 실패, turn은 계속됨 | 해당 item 실패 | 실패한 명령만 표시 |
| turn 정상 종료, 같은 시도에 후속 단계가 남음 | 해당 turn 종료만 기록, run 유지 | 다음 단계 대기 |
| 시도의 마지막 turn 정상 완료, 업무의 완료 조건 미확인 | run 종료(succeeded) + task needs_review | 결과 검토 |
| turn 실패·중단 | 실제 원인에 맞는 outcome, 재시도 정책 적용 | 실패·중단 또는 결과 불명 |
| 필요한 완료 조건 충족 | task accepted | 완료 |
| transport 단절 | 연결 상태만 변경 | 연결 확인 중, 업무 상태 보존 |
| 중단 버튼 클릭 | cancel_requested | 중단 요청됨 |
| 종료·취소 확인 | ended, 실제 outcome | 중단됨/결과 불명 등 |

모델의 답변에 “완료했습니다”가 들어갔다고 task를 accepted로 만들지 않는다. accepted는 프로젝트가 정한 완료 조건과 필요한 검토에 의해 결정한다. 반대로 모든 작은 문서 작업에 불필요한 테스트 실행을 강제하지 않고 그 작업의 완료 조건을 쓴다.

### 7.3 공통 이벤트

```ts
type OfficeEvent = {
  schemaVersion: 1;
  eventId: string;              // bridge에서 발급
  sequence: number;             // DB append 순서, 안전한 정수 범위
  source: "codex-sdk" | "codex-app-server" | "codex-hook" | "demo";
  sourceEventId?: string;       // upstream이 실제로 제공할 때만
  connectionEpoch: string;
  runId?: string;
  agentId?: string;
  threadId?: string;
  turnId?: string;
  itemId?: string;
  occurredAt?: string;          // source의 시간
  observedAt: string;           // bridge의 수신 시간
  evidence: "observed" | "derived" | "demo";
  type: string;
  payload: Record<string, unknown>;
};
```

`eventId`, `sequence`, `evidence`는 앱이 만드는 정보다. Codex가 모든 이벤트에 전역 고유 ID나 정확한 발생 시간을 제공한다고 가정하지 않는다. 파생 상태는 어떤 관찰 이벤트에서 나온 것인지 역추적할 수 있게 한다.

### 7.4 데이터 저장

로컬 단일 사용자 시작점은 SQLite로 충분하다. 아래는 논리 테이블 설계이며 구체적인 SQL migration은 선택한 DB 라이브러리에 맞춘다.

| 테이블 | 핵심 키·필드 | 제약 |
| --- | --- | --- |
| projects | id, rootPath, allowedPaths, policy | 정규화한 경로 사용 |
| agents | id, role, avatarId, seatId | 직원과 runtime ID 분리 |
| tasks | id, projectId, goal, status | 외부 입력을 타입 검증 |
| task_dependencies | taskId, dependencyId | 중복·자기 참조·cycle 거부 |
| runs | id, taskId, attempt, threadId, outcome | taskId+attempt 고유 |
| events | eventId, sequence, runId, source, payload | append 순서 보존 |
| approvals | epoch, rpcId, runId, state, decision | 승인 요청의 복합 ID 고유 |
| artifacts | id, runId, kind, path, commit, digest | 실제 산출물과 연결 |
| handoffs | id, fromAgentId, toAgentId, taskId, ack | 중복 전달과 수신 확인 |
| leases | resourceId, ownerRunId, expiresAt | writer와 실행 소유권 |
| idempotency_keys | key, route, requestDigest, response | 동일 키의 다른 요청 거부 |

이벤트 append와 projection 갱신을 한 transaction으로 처리한 뒤 UI에 발행한다. DB 저장 직후 브라우저 전달 전에 끊겨도 reconnect replay로 회복할 수 있게 한다. raw 출력은 보관 정책을 별도로 두고, 로그 패널의 HTML로 실행하지 않는다.

## 8. 승인·중단·재연결

### 8.1 승인 요청의 생명주기

앱은 runtime이 실제로 보낸 요청만 승인 대상으로 만든다. 이미 허용된 작업에 별도의 가상 승인 단계를 계속 추가하지 않는다. 다음 상태는 자체 DB 상태다.

```ts
type Approval = {
  id: string;
  connectionEpoch: string;
  rpcRequestId: string | number;
  runId: string;
  threadId: string;
  turnId: string;
  itemId?: string;
  kind: "command" | "file_change" | "other";
  status: "pending" | "answering" | "resolved" | "expired";
  allowedDecisions: string[];
};
```

승인 카드는 요청된 명령 또는 변경, 작업 경로, 요청된 범위, 실제로 선택 가능한 결정을 보여준다. 일회성 허용과 session 범위 허용은 문구를 분리한다. 지원되지 않는 선택지를 편의상 만들어 protocol에 보내지 않는다.

두 탭에서 동시에 허용해도 DB의 pending→answering 전이는 한 번만 성공해야 한다. process 또는 연결 epoch가 바뀐 과거 요청은 그대로 새 연결에 응답하지 않는다. 서버 확인 없이 “승인 완료”라고 확정하지 않는다. provider가 명시적 확인 이벤트를 주지 않는 경우, 응답 전송과 이어진 실행 관찰을 구분해 표시한다.

### 8.2 브라우저 연결과 Codex 연결은 서로 다르다

브라우저 재연결은 bridge DB의 `sequence`로 해결한다. snapshot에는 snapshotSequence를 포함하고, UI는 그 이후 이벤트를 replay한다. 보관 범위를 벗어나면 새 snapshot을 받는다.

Codex 연결 자체가 끊기면 저장한 thread/run과 runtime의 조회 결과를 재조정해야 한다. 브라우저가 돌아왔다고 새 Codex를 무조건 실행하지 않는다. 특히 응답을 받지 못한 `turn/start`를 무작정 재전송하면 중복 업무가 생길 수 있다.

event timestamp만으로 최신 상태를 결정하지 않는다. 서로 다른 hook process의 시계와 도착 순서가 다를 수 있다. source ID가 있으면 활용하고, snapshot 성격의 usage는 해당 identity의 값을 교체한다. 동일 내용의 payload hash만으로 전역 중복 제거를 하면 합법적인 반복 작업까지 사라질 수 있다.

### 8.3 중단은 되돌리기가 아니다

사용자가 중단하면 먼저 “중단 요청됨”을 표시한다. 실제 종료를 관찰한 뒤 결과를 확정한다. 이미 수정한 파일과 만들어진 commit은 자동으로 없어지지 않는다. 개발 서버·백그라운드 shell의 소유권도 별도로 기록하고, 종료할 때 대상을 명확히 한다.

process가 갑자기 사라져 종료 결과를 얻지 못한 경우 run outcome은 unknown으로 남긴다. 그 원인을 확인하지 않은 채 성공이나 취소로 바꾸지 않는다.

### 8.4 Bridge API 제안

아래 경로는 직접 구현할 사무실 API다. Codex 공식 API 경로가 아니다.

| API | 목적 | 중요한 조건 |
| --- | --- | --- |
| GET `/v1/info` | 앱/runtime 버전·지원 capability | 계정 비밀 제외 |
| GET `/v1/snapshot` | 현재 직원·작업·승인과 sequence | 일관된 snapshot |
| GET `/v1/events?after=...` | SSE replay와 신규 이벤트 | replay 범위 한계 처리 |
| POST `/v1/tasks` | 업무 생성 | 목표·project·완료 조건 검증 |
| POST `/v1/tasks/:id/runs` | 실행 요청 | idempotency key, lease |
| POST `/v1/runs/:id/steer` | 추가 지시 | 실제 capability와 current turn |
| POST `/v1/runs/:id/interrupt` | 중단 요청 | 종료와 요청 구분 |
| POST `/v1/approvals/:id/answer` | 승인 응답 | pending 상태·epoch·허용 decision 확인 |
| GET `/v1/runs/:id/artifacts` | 결과·diff·검증 | 허용된 경로만 제공 |

요청자 입력의 경로는 realpath 등으로 정규화해 선택한 프로젝트의 허용 경계 안인지 확인한다. 허용 경로 밖으로 향하는 symlink도 같은 기준으로 판단한다. 특정 명령을 자유 shell 문자열로 조합하기보다 process 인수 배열을 사용한다.

## 9. 여러 직원의 협업

### 9.1 첫 조직

최초에는 기획, 구현, 검토의 세 역할로 운영한다. 화면상 네 명을 두고 싶으면 구현을 프론트엔드와 백엔드로 나누되, 실제 동시 실행은 기본 2개 정도로 시작한다. 이 숫자는 경험적 보장이나 Codex 제한이 아닌 초기 운영 제안이다.

역할 수와 모델 실행 수는 같지 않다. 일이 없는 캐릭터는 모델을 호출하지 않는다. 작업 간 의존 관계가 없을 때만 병렬화한다. API 계약·공통 타입·DB schema처럼 공유하는 기반은 선행 작업으로 확정한다.

Codex의 내장 subagent는 부모 실행이 분할과 수집을 관리한다. 사무실의 독립 직원은 자체 scheduler가 실행 소유권을 관리한다. 두 방식의 parent/thread 관계와 task/run 관계를 별도로 보존한다. [공식 subagents 설명](https://learn.chatgpt.com/docs/agent-configuration/subagents)

### 9.2 업무 흐름 예시

사용자가 “설정 화면에 다크 모드를 추가해 줘”라는 목표를 입력한 상황을 가정한다.

1. 기획 담당이 기존 테마 구조, 접근성 요구, 완료 조건을 조사한다.
2. task가 실제 변경 범위와 검증 기준을 갖게 된다.
3. 독립 가능한 작업만 분리하고 공통 테마 계약을 먼저 확정한다.
4. 구현 담당이 자기 worktree에서 변경한다.
5. runtime 요청이 발생하면 해당 요청만 승인 UI에 올라온다.
6. 필요한 lint/build/사용자 흐름 검증 결과를 artifact로 남긴다.
7. 검토 담당은 목표·diff·검증 결과를 읽고 의견을 남긴다.
8. 미해결 사항은 새로운 명시적 작업이나 수정 요청으로 돌아간다.
9. 통합 결과가 완료 조건을 충족하면 task를 accepted로 바꾼다.

회의 애니메이션은 3번이나 7번에 대응시킬 수 있다. 실제로 필요한 정보 교환 없이 회의 장면을 보이려고 여러 모델을 반복 호출하지 않는다.

### 9.3 구조화한 인계

```ts
type Handoff = {
  id: string;
  fromAgentId: string;
  toAgentId: string;
  taskId: string;
  summary: string;
  artifactIds: string[];
  acceptanceCriteria: string[];
  baseCommit?: string;
  requiresAck: boolean;
};
```

DB/queue의 handoff를 먼저 저장하고 UI에서 두 직원의 대화나 서류 전달로 표현한다. 사람이 읽을 `Conversation_Agents.md`를 생성할 수 있지만, 여러 process가 공동으로 덮어쓰는 Markdown 파일을 작업 소유권의 유일한 근거로 삼지 않는다.

직원 메모리는 역할, 자주 쓰는 작업 규칙, 프로젝트의 확인된 결정, 참조 문서로 나눈다. 모든 대화 전체를 매번 다음 직원에게 전달하지 않는다. 갱신에는 출처와 시간을 남기고, 실제 파일이나 프로젝트 규칙과 충돌하면 현재 프로젝트의 근거를 다시 확인한다.

### 9.4 Scheduler 정책

| 정책 | 시작 규칙 |
| --- | --- |
| dependency | DAG, 순환 의존 거부 |
| assignment | 직원당 활성 run 하나 |
| concurrency | 기본 2개, 사용자가 범위 안에서 조정 |
| writer | worktree당 하나의 writer lease |
| retry | 원인을 분류해 제한된 횟수만, 초기 제안 최대 2회 |
| approval | 대기 동안 CPU polling 대신 이벤트 대기 |
| cancellation | 새 하위 작업 생성 중지, 실제 종료 추적 |
| deduplication | 시작 요청 idempotency key + DB 소유권 |
| recovery | 기존 실행 존재 여부 확인 후 재할당 |

재시도는 실패한 side effect를 다시 수행할 수 있다는 점을 고려한다. 네트워크 요청·배포·외부 메시지와 같은 행동은 같은 task 재시도라는 이유만으로 무조건 반복하지 않는다. 사용자의 기존 권한과 task 완료 조건을 유지한다.

## 10. Worktree와 통합

Git worktree는 각 checkout의 파일을 분리하면서 commit·branch 등의 메타데이터를 공유한다. 보안 sandbox나 별도 외부 서비스 계정을 자동으로 만드는 기능은 아니다. [공식 worktree 설명](https://learn.chatgpt.com/docs/environments/git-worktrees)

| 항목 | 정책 |
| --- | --- |
| 수정 작업 경로 | task별 worktree, 시작 commit 기록 |
| 읽기 중심 조사 | 프로젝트 정책이 허용하는 공통 읽기 경로 가능 |
| 공통 파일 | API 타입·설정·schema 등의 변경 책임자 명시 |
| 포트 | dev server별 포트 배정 |
| DB·cache | 충돌 가능한 이름·경로 분리 |
| 검증 | task 기준의 명령과 exit code·결과 보존 |
| 통합 | diff 검토, 충돌 해결, 필요한 재검증 |
| 정리 | 미커밋 변경·사용 중 process가 있는 workspace는 자동 삭제하지 않음 |

처음부터 모든 worker가 같은 폴더에서 파일을 수정하게 하지 않는다. 독립 worktree를 만든 뒤에도 lockfile, 공통 타입, migration처럼 통합 충돌이 잦은 지점을 task 설계로 줄여야 한다.

## 11. 인증·실행 경계·사용량

### 11.1 개인 로컬 앱부터 시작

로컬 bridge는 `127.0.0.1`에 bind하고, 브라우저 Origin과 앱의 연결 토큰을 확인한다. 외부 사이트에서 사용자의 로컬 실행 API를 임의로 호출할 수 없게 한다. 경로·runtime·정책은 서버가 관리한다. UI에서 입력한 문자열을 그대로 shell로 보내지 않는다.

Codex 계정이나 API 비밀은 frontend state, localStorage, Git 저장소, 로그 메시지에 저장하지 않는다. 앱이 계정 파일을 직접 복제하기보다 지원되는 인증 흐름을 사용하게 한다. 작업 출력은 untrusted text로 취급하고, 코드·명령·HTML을 보여준다는 이유로 실행하지 않는다.

### 11.2 로그인 경로

공식 인증 문서는 로컬 Codex의 ChatGPT 로그인과 API key 접근을 구분하며 계정·워크스페이스 통제와 사용량 처리도 달라진다. 개인용 로컬 앱에서 검증한 인증 방식을 다른 사람이 접속하는 서비스에 그대로 확대하지 않는다. [공식 인증 안내](https://learn.chatgpt.com/docs/auth)

외부 제품으로 배포할 때는 공식 API 사용 또는 현재 제공되는 Sign in with ChatGPT 프로그램의 자격과 제공 범위를 별도로 확인한다. 이 보고서는 사용자의 실제 계정 entitlement나 청구액을 확인하지 않았다. [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart)

### 11.3 사용량 표시

- runtime이 알려준 token은 제공 단위와 누적/증분 여부를 함께 기록한다.
- 보고되지 않은 사용량은 0 대신 “제공 안 됨”으로 표시한다.
- 동일 usage snapshot 재수신을 새 사용량으로 더하지 않는다.
- 추정 비용은 실제 청구액과 다른 지표로 이름을 붙인다.
- 주기적인 “일하는 척” 대화나 아바타 이동은 모델 호출을 만들지 않는다.
- 비용 제어는 동시 run 수, 재시도, 업무 분해 규모, 필요 없는 회의·요약의 빈도로 한다.

## 12. 에셋 제작과 사용

| 선택지 | 확인한 조건 | 권장 활용 |
| --- | --- | --- |
| [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) | 3D 가구 140개, CC0 표기 | 3D 프로토타입 시작 |
| [LimeZu Modern Interiors](https://limezu.itch.io/moderninteriors) | 16/32/48px 자산. Complete version은 상업 사용 허용, 크레딧 요구, 자산 재배포 제한 | 제품에 사용할 때 라이선스에 맞게 포함 |
| 자체 CSS/Canvas 도형 | 직접 작성한 도형 | 상호작용·상태 흐름 검증 |
| 자체 제작 스프라이트 | 직접 정한 제작 계약 | 제품의 고유 외형 |

유료 패키지를 구매했다는 사실과 누구나 clone하는 저장소에 원본 에셋을 배포할 수 있다는 사실은 다르다. 공개 저장소에는 대체용 자체 에셋을 넣고, 별도 설치 단계나 로컬 asset pack 로딩을 설계할 수 있다. 에셋 manifest에 제작자·원본 URL·라이선스·수정 여부를 기록한다.

이미지 생성은 컨셉 탐색과 배경 후보에 쓸 수 있다. 하지만 정확한 타일 경계, 걷기 프레임, 충돌 정보, 좌석 앵커는 검수된 제작 데이터가 필요하다. 사무실 전체를 한 장의 예쁜 이미지로 만드는 것만으로 좌석 선택과 길찾기가 구현되지는 않는다.

## 13. 코드 구성과 읽기 순서

### 13.1 새 프로젝트의 책임별 경로 제안

아래는 생성할 후보 경로다. 이 조사에서 실제 앱을 생성한 경로가 아니다.

| 경로 | 내용 |
| --- | --- |
| `apps/web/src/features/office/OfficePage.tsx` | 전체 페이지 |
| `apps/web/src/features/office/AgentRoster.tsx` | 직원 목록 |
| `apps/web/src/features/office/AgentInspector.tsx` | 작업·결과 패널 |
| `apps/web/src/features/approvals/ApprovalPanel.tsx` | 실제 요청과 응답 |
| `apps/web/src/office/runtime.ts` | Pixi 초기화·해제 |
| `apps/web/src/office/actors.ts` | 이동·좌석·스프라이트 |
| `apps/web/src/office/map.ts` | 맵 로딩·검증 |
| `apps/web/src/state/office-store.ts` | 선택·projection store |
| `apps/bridge/src/api.ts` | 로컬 HTTP/WS 경계 |
| `apps/bridge/src/providers/codex-sdk.ts` | 작은 실행 어댑터 |
| `apps/bridge/src/providers/codex-app-server.ts` | 상호작용 어댑터 |
| `apps/bridge/src/providers/codex-hooks.ts` | observer 수집 |
| `apps/bridge/src/domain/reducer.ts` | 상태 판정 |
| `apps/bridge/src/scheduler.ts` | 배정·dependency·lease |
| `apps/bridge/src/workspaces.ts` | worktree와 실행 경로 |
| `apps/bridge/src/persistence/` | migration·event·projection |
| `packages/contracts/` | OfficeEvent·Task·Run·API schema |
| `packages/fixtures/` | 출처가 명확한 demo events |
| `assets/office/` | 맵·sprite manifest·자산 출처 |

### 13.2 원본 코드를 읽는 지도

| 배우려는 구현 | 먼저 읽을 파일 |
| --- | --- |
| 가장 작은 관찰 서버 | [frankshane server.mjs](https://github.com/frankshane/pixel-office/blob/main/pixel-office/server/server.mjs) |
| 캐릭터 상태와 이동 | [frankshane actors.js](https://github.com/frankshane/pixel-office/blob/main/pixel-office/public/js/actors.js) |
| 관찰 이벤트 계약 | [Nosyt runtime-observers](https://github.com/NosytLabs/agent-office/blob/main/docs/runtime-observers.md) |
| Codex hook·stream 분리 | [Nosyt hook.py](https://github.com/NosytLabs/agent-office/blob/main/codex/hook.py) · [stream.py](https://github.com/NosytLabs/agent-office/blob/main/codex/stream.py) |
| React/Pixi 생명주기 | [Claw useOfficePixiRuntime.ts](https://github.com/GreenSheep01201/claw-empire/blob/main/src/components/office-view/useOfficePixiRuntime.ts) |
| 장면 생성과 반복 갱신 | [Claw buildScene.ts](https://github.com/GreenSheep01201/claw-empire/blob/main/src/components/office-view/buildScene.ts) · [officeTicker.ts](https://github.com/GreenSheep01201/claw-empire/blob/main/src/components/office-view/officeTicker.ts) |
| provider와 runtime 경계 | [Pixel provider.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/core/src/provider.ts) · [agentRuntime.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/server/src/agentRuntime.ts) |
| 캐릭터·깊이 정렬·맵 저장 | [Pixel characters.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/webview-ui/src/office/engine/characters.ts) · [renderer.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/webview-ui/src/office/engine/renderer.ts) · [layoutSerializer.ts](https://github.com/pixel-agents-hq/pixel-agents/blob/main/webview-ui/src/office/layout/layoutSerializer.ts) |
| 직원 정체성·인계 | [basri codex.ts](https://github.com/basriayaz/pixel-office/blob/main/src/server/codex.ts) · [office-tools.ts](https://github.com/basriayaz/pixel-office/blob/main/src/server/office-tools.ts) |
| 실제 Codex 3D provider | [AgentSystemLabs codex.ts](https://github.com/AgentSystemLabs/agent-office/blob/main/src/server/providers/codex.ts) |
| 3D 공간 코드 지도 | [Claw3D CODE_DOCUMENTATION.md](https://github.com/iamlukethedev/Claw3D/blob/main/CODE_DOCUMENTATION.md) |

### 13.3 화면 바깥의 운영 구조를 볼 자료

- [Paperclip](https://github.com/paperclipai/paperclip): 조직·업무·예산·승인 같은 운영 UI 비교용. 픽셀 사무실 renderer로 분류하지 않는다.
- [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator): task/worktree/PR/CI 작업 흐름을 살펴볼 자료. 예전 ComposioHQ 주소의 현재 이동 대상이며 현재 Apache-2.0이다.
- [OpenAI Symphony](https://github.com/openai/symphony)와 [SPEC.md](https://github.com/openai/symphony/blob/main/SPEC.md): issue를 실행 workspace와 연결하는 자동화 구조를 검토할 자료.

위 프로젝트를 한꺼번에 설치해 이어 붙이는 것이 기본 계획은 아니다. task/run 경계와 소유권 같은 작은 설계 결정을 읽고 자체 구조에 적용한다.

## 14. 구현 단계와 완료 기준

아래 기간은 풀스택 개발자 한 명이 기존 React 경험과 준비된 에셋을 갖고 개인용 로컬 앱을 만드는 경우의 **계획 추정**이다. 모델 속도·계정 제한·새 프로토콜 대응·배포 범위에 따라 달라진다.

| 단계 | 범위 | 완료 기준 | 추정 작업량 |
| --- | --- | --- | --- |
| P0 | 상태 계약·정적 맵·합성 이벤트 | 4명 선택과 상태 전환이 같은 store에서 일치 | 1–2일 |
| P1 | 실제 observer | 실제 이벤트·연결 끊김·unknown 표시, 이력 재로딩 | 3–5일 |
| P2 | 소유하는 Codex 실행 1개 | 실행·결과·실패·중단·재개 검증 | 5–8일 |
| P3 | 승인·추가 지시·최대 2개 worker | 중복 승인 방지, worktree, handoff, 리뷰 | 5–10일 |
| P4 | 편집기·3D·다중 사용자 | 별도 요구사항과 접근 제어·성능 검증 | 별도 산정 |

P0–P3는 대략 3–5주 분량의 출발 추정이다. 첫 주의 목적은 화면을 완벽히 꾸미는 것이 아니라 실제 Codex 이벤트 하나가 정확한 직원과 작업에 연결되는지 확인하는 것이다.

### 의미 있는 인수 시나리오

| 시나리오 | 통과 조건 |
| --- | --- |
| 직원 선택 후 다른 직원 이벤트 수신 | 선택한 직원과 포커스 유지 |
| 단일 명령 실패 후 복구 | 전체 task는 계속 실행, item 실패는 남음 |
| 시도의 마지막 turn 정상 완료 후 검증 미완료 | needs_review 표시, 실패·중단과 구분 |
| 브라우저 새로고침 | 실행 재시작 없이 snapshot과 이력 복원 |
| 브라우저 연결만 단절 | Codex 실행에 영향 없음 |
| Codex process 종료 | outcome 불명 또는 확인한 실제 결과 표시 |
| 승인 버튼 연속 클릭 | 한 번만 전송 |
| 두 탭의 같은 승인 | DB 소유권 하나만 성공 |
| 이전 epoch 승인 응답 | 거부·만료 처리, 새 작업에 잘못 적용되지 않음 |
| turn/start 전송 결과 불명 | 무조건 새 실행을 만들지 않음 |
| usage snapshot 중복 | 사용량 중복 합산 없음 |
| task dependency cycle | 실행 전 유효성 검증에서 거부 |
| 동일 worktree 두 writer | lease 획득 하나만 성공 |
| 긴 한국어 제목·파일 경로 | 320/736/1024/1440px에서 내용 접근 가능 |
| 키보드·reduced motion | 승인·선택 가능, 포커스 보존, 필수 정보 유지 |
| demo와 real event 동시 존재 | 시연 출처가 명확하고 실제 통계와 구분 |

회귀 테스트는 reducer·승인·재연결·queue처럼 업무를 잘못 실행할 수 있는 경계에 집중한다. 단순 색상 수정마다 구현을 그대로 복제하는 테스트를 늘리지 않는다. 최종 시각 QA는 실제 브라우저에서 밝은/어두운 테마와 좁은 폭을 확인한다.

## 15. Codex에 전달할 개발 지시문

아래는 새로운 개발 작업을 시작할 때 사용할 수 있는 초안이다. 기존 프로젝트의 지침과 사용자가 이미 허용한 범위를 먼저 적용하고, 이 문서를 기존 정책을 우회하는 근거로 쓰지 않는다.

```text
목표: 내 Codex 작업을 직원들이 일하는 사무실로 보여주는 로컬 앱을 구현한다.
이 보고서의 상태·이벤트·승인 계약을 기준으로 단계적으로 만든다.

먼저 저장소의 기존 지침, React 버전, 패키지 관리자, 실행·검증 명령을 확인한다.
새 프로젝트는 TypeScript와 yarn을 기본 후보로 삼되 기존 lockfile은 존중한다.

기본 화면:
- 읽기 쉬운 React 운영 UI와 2D 사무실을 결합한다.
- Pretendard fallback, 밝은 바탕, #509bf8 선택 accent를 사용한다.
- 4명 목록, 중앙 사무실, 선택 직원 상세, 승인 목록, 최근 활동을 만든다.
- 320px부터 큰 desktop까지 텍스트와 실제 버튼에 접근할 수 있게 한다.

구현 순서:
1. OfficeAgent, Task, TaskRun, OfficeEvent와 projection reducer를 만든다.
2. 합성 출처를 표시한 fixture로 4명 선택과 상태·승인 흐름을 연결한다.
3. 실제 observer 한 종류를 연결하고 unknown/연결 단절을 정확히 표시한다.
4. 서버 측 SDK로 사무실이 소유하는 실행 하나를 시작하고 결과를 기록한다.
5. 설치한 Codex에서 protocol 타입을 생성한 뒤 app-server adapter를 추가한다.
6. 실제 지원되는 승인·steer·interrupt capability만 UI에 연결한다.
7. worktree와 dependency가 확인된 작업에 한해 동시 worker를 늘린다.

핵심 원칙:
- 캐릭터 이동과 실제 작업 진행을 분리한다.
- turn 종료, task 수락, 검증 통과, PR 병합을 따로 기록한다.
- 연결 끊김을 휴식이나 성공으로 바꾸지 않는다.
- runtime 승인 요청의 원래 ID와 연결 epoch를 유지한다.
- 실제 요청이 없는 가상 승인 절차를 추가하지 않는다.
- 재연결 때 turn/start를 무작정 재전송하지 않는다.
- worktree를 sandbox로 간주하지 않고 --yolo를 기본값으로 넣지 않는다.
- 실제 사용량이 없으면 제공 안 됨으로 표시한다.
- 아바타 애니메이션 때문에 모델을 호출하지 않는다.
- 브라우저에 인증 비밀이나 임의 shell 실행 기능을 넣지 않는다.
- 외부 자산은 출처와 사용 조건을 보존한다.

매 단계에서 변경 내용, 검증한 사용자 흐름, 실제 연결 범위, 남은 제약을 보고한다.
승인 중복, 재연결, 잘못된 성공 판정, 키보드 포커스 같은 실질적 위험을 우선 검증한다.
```

## 16. 조사 결과의 사용 범위

이 보고서는 프로젝트를 선택하고 자체 앱의 첫 버전을 구현하기 위한 조사와 설계다. 저장소 전체의 보안 감사, 모든 OS 지원 확인, 실제 사용량·성능 측정은 수행하지 않았다. API와 라이선스는 조사일의 원문을 기준으로 했으므로 구현을 시작할 때 선택한 commit과 runtime 버전을 기록한다.

가장 먼저 완성할 사용자 흐름은 **“직원 선택 → 실제 작업과 관찰 근거 확인 → 필요한 요청 처리 → 결과와 검증 확인”**이다. 이 흐름이 정확해지면 사무실의 크기, 캐릭터 수, 가구와 3D 표현을 늘려도 업무의 의미를 유지할 수 있다.

