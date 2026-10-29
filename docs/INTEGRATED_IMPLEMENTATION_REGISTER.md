# 통합 기술 연구서 구현 제안 목록

2026-10-29 · **연구·제안·검증 계획** · 이슈 #159 · 기준 코드 main `f2c15a8`

[조사 대상 원문](YBH_Company_Integrated_Research_2026-10-28.md) · [전체 항목·원문 절/행·분류 JSON](INTEGRATED_IMPLEMENTATION_REGISTER.json) · [문서 관리 대장](DOCUMENT_REGISTER.md)

## 범위와 읽는 방법

원문 §1~16·18에서 제안한 구현 내용을 **14개 묶음, 138개 정리 단위**로 목록화했다. 같은 내용이 본문·로드맵·POC에 반복되면 해당 항목의 출처 절로 연결했고, 통합 POC의 합격 조건은 별도로 남겼다. 원문의 10개 기술 분야와 공통 구조·데이터·운영·통합 검증을 모두 포함한다.

138개는 독립된 신규 제품 기능의 수나 개발 이슈 수가 아니다. 기능·기반 구조·정책 결정·검증·실험을 함께 센 **문서 정리 단위**다. 원문의 후보 도구·모델·성능 수치를 현재 추천·사용 가능·실측 결과로 승격하지 않았다. 이번 작업은 제안 목록화이며 외부 논문/사이트/모델의 재검증·설치·구현·유료 실행을 포함하지 않는다.

| 구분 | 뜻 | 항목 수 |
| --- | --- | ---: |
| 기반 | 상태·데이터·계층·저장·처리 구조 | 37 |
| 정책 | 범위·권한·예산·선택을 먼저 결정할 일 | 23 |
| 기능 | 사용자·직원·시스템이 수행할 동작 | 47 |
| 검증 | POC·품질·성능·회귀·효과 확인 | 25 |
| 실험 | 가설·후보·파라미터를 비교할 연구 | 6 |

“현재 코드와의 관계”는 이번에 읽은 계약·핵심 파일에서 확인한 **출발점**이다. 저장소 전체의 기능 완성도 심사나 실행 재검증이 아니다. 항목별 출처는 조사 대상의 기준 커밋과 실제 원문 행으로 연결한다. A/B/C/D 표시는 원문 §14 단계이며 새로운 적용 순위를 정한 것이 아니다.

## 분야별 목록

| 묶음 | 내용 | 항목 수 | 원문 단계 |
| --- | --- | ---: | --- |
| 1 | [공통 구조·원칙](#core) | 8 | 공통 |
| 2 | [01 실제 에이전트 관찰](#obs) | 12 | A |
| 3 | [02 가상 사무실 엔진](#viz) | 12 | A |
| 4 | [03 업무 오케스트레이션](#orch) | 13 | B |
| 5 | [04 직원 통신·협업·회의](#com) | 11 | B→D |
| 6 | [05 직원 인지·정체성](#cog) | 10 | C |
| 7 | [06 기억·지식](#mem) | 13 | B→D |
| 8 | [07 감정·방향성 관계](#emo) | 8 | C |
| 9 | [08 자율 사회·세계 시뮬레이션](#soc) | 11 | D |
| 10 | [09 로컬 모델·호출 자원](#local) | 10 | C |
| 11 | [10 평가·보안·재현성](#eval) | 14 | 전 단계 |
| 12 | [공통 ID·DB·데이터 계약](#data) | 4 | 공통 |
| 13 | [운영 비용·미결정 정책](#ops) | 8 | 공통 |
| 14 | [통합 POC·단계별 완료 조건](#poc) | 4 | A→D |

<a id="core"></a>

## 1. 공통 구조·원칙

현재 코드와의 관계: 관측 이벤트·Canvas 표현·수동 직원/세션 연결의 기반은 있다. 회사 운영 엔진과 사회 세계 엔진의 통합은 이 근거만으로 구현됐다고 볼 수 없다.

확인한 대응 파일: [shared/contracts.ts](../shared/contracts.ts) · [shared/directory.ts](../shared/directory.ts) · [server/collector.ts](../server/collector.ts) · [src/Office.tsx](../src/Office.tsx).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| CORE-01 | 기반 | **장기 직원과 실행 엔진·세션 분리** — 직원 정체성은 유지하고 모델/런타임과 실행 세션은 교체 가능한 별도 단위로 관리한다. | [§2.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L82) · [§13.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L956) |
| CORE-02 | 기반 | **관측·이동·애니메이션 분리** — 실제 활동, 길 찾기, 화면 동작을 별도 상태로 두고 표현은 관측 결과로부터 파생시킨다. | [§2.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L82) · [§4.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L247) |
| CORE-03 | 기반 | **업무 운영과 가상 세계의 권한 분리** — Company Orchestrator는 실제 업무, World Engine은 가상 시간·공간·사회 결과를 책임진다. | [§2.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L95) · [§2.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L122) · [§10.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L711) |
| CORE-04 | 기반 | **사건·관찰·믿음·파생 상태 분리** — 권위 있는 사건과 직원이 아는 정보, 개인 해석, 관계 점수를 서로 다른 데이터로 저장한다. | [§2.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L82) · [§8.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L540) |
| CORE-05 | 기반 | **결정적 코드와 생성형 판단 분리** — 의존성·권한·세계 사실은 코드/DB로 관리하고 LLM은 해석·후보·언어 생성을 담당한다. | [§2.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L82) · [§7.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L474) · [§11.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L813) |
| CORE-06 | 기반 | **모듈별 서비스 경계** — 어댑터→수집/상태→업무·통신·기억·인지·감정·세계→표현→평가/정책으로 책임을 나눈다. | [§2.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L95) · [§2.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L122) |
| CORE-07 | 기반 | **기록·체크포인트·스냅샷 기반 지속성** — 세션/모델이 바뀌거나 중단되어도 ID와 상태를 복구하고 사건을 재생한다. | [§2.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L82) · [§12.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L865) |
| CORE-08 | 정책 | **최소 권한·원천 검증·개선 측정** — 직원의 발언보다 실제 DB/GitHub/시험 결과를 확인하고, 자율성·그럴듯함을 실행 권한이나 성과로 취급하지 않는다. | [§1.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L46) · [§1.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L52) · [§2.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L82) |

<a id="obs"></a>

## 2. 01 실제 에이전트 관찰

현재 코드와의 관계: Codex/Claude 로그 수집·정규화·SQLite 사건·선택 Hook이 있다. Work 내부 활동이나 임의 외부 세션의 app-server 노출은 별도 확인 대상이다.

확인한 대응 파일: [server/collector.ts](../server/collector.ts) · [server/normalize.ts](../server/normalize.ts) · [server/claude.ts](../server/claude.ts) · [server/hooks.ts](../server/hooks.ts) · [server/work.ts](../server/work.ts) · [shared/contracts.ts](../shared/contracts.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| OBS-01 | 기능 | **소유 Codex app-server 이벤트 수집** — thread/turn/item의 시작·완료·계획·diff·토큰·상태 이벤트를 직접 관리하는 세션에서 연결한다. | [§3.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L145) |
| OBS-02 | 기능 | **기존 Codex CLI 이력 어댑터** — 로컬 기록을 보조 관찰·과거 복원 경로로 유지한다. | [§3.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L145) |
| OBS-03 | 기능 | **Claude Hook과 JSONL 이중 수집** — Hook을 명시적 상태 신호로, JSONL을 이력·세부 문맥 보강에 사용한다. | [§3.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L145) |
| OBS-04 | 기능 | **기타 공급자·로컬 도구 공통 어댑터** — 공급자별 호출·작업·API 수명주기를 같은 이벤트로 매핑하고 미지원은 unsupported/unknown으로 남긴다. | [§3.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L145) |
| OBS-05 | 기반 | **버전 있는 공통 OfficeEvent** — provider/session/turn/item, 원본 유형, schemaVersion, confidence, payload 등 공통 계약과 OpenTelemetry 호환 경계를 정의한다. | [§3.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L166) |
| OBS-06 | 기반 | **이벤트 ID·시퀀스 정합성** — eventId 중복 제거와 소스 순서 확인으로 부분 쓰기·역순·재전송을 처리한다. | [§3.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L166) · [§3.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L211) |
| OBS-07 | 기반 | **발생 시각·관측 시각과 수집 지연** — occurredAt/observedAt을 분리하고 지연을 계측한다. | [§3.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L166) · [§3.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L218) |
| OBS-08 | 정책 | **원본 보관·화면 마스킹** — 원본 이벤트 보존과 사용자에게 노출하는 정규화·민감정보 제거 값을 분리한다. | [§3.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L166) · [§3.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L211) |
| OBS-09 | 기능 | **직접 신호 우선 상태 판별** — 승인/오류/한도는 명시적 근거를 우선하고 명령+문맥으로 검색·빌드·테스트·리뷰를 구분한다. | [§3.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L193) |
| OBS-10 | 기능 | **턴 완료·업무 완료·관측 단절 분리** — turn 종료, 프로젝트 완료, stale/unknown/disconnected를 별도로 표현하고 침묵으로 한도나 완료를 만들지 않는다. | [§3.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L141) · [§3.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L193) |
| OBS-11 | 기능 | **이동 안정화·긴급 신호 즉시 표시** — 짧은 전환의 방 왕복은 줄이면서 승인·오류 안내는 지연시키지 않는다. | [§3.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L193) |
| OBS-12 | 검증 | **제품별 수집 범위와 정확도 POC** — OBS-01~06: CLI/App Server/GUI/Work 범위, 분류·순서·재접속을 확인하고 F1/상태별 recall/UI 지연을 측정한다. | [§3.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L145) · [§3.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L218) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |

<a id="viz"></a>

## 3. 02 가상 사무실 엔진

현재 코드와의 관계: 현재는 React+Canvas이며 공유 방 배치·다중 작업석·경로/접점·모바일 화면이 있다. PixiJS/Phaser 채택 완료나 원문의 장시간 목표 달성을 뜻하지 않는다.

확인한 대응 파일: [src/Office.tsx](../src/Office.tsx) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx) · [src/office/navigation.ts](../src/office/navigation.ts) · [src/office/runtime.ts](../src/office/runtime.ts) · [src/office/room-design.ts](../src/office/room-design.ts) · [src/layout-editor/validation.ts](../src/layout-editor/validation.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| VIZ-01 | 정책 | **렌더러 선택·교체 비용 검토** — React는 관리 UI, PixiJS는 2D 후보, Phaser는 게임 기능 대안으로 비교하되 현재 엔진 재사용 비용부터 확인한다. | [§4.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L237) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| VIZ-02 | 기능 | **활동→방·동작 투영** — coding/research/testing/review/communication/idle을 공간에 연결하고 unknown에는 근거 없는 방 배정을 하지 않는다. | [§4.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L233) · [§4.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L247) |
| VIZ-03 | 기반 | **방·입구·작업석·허용 행동 모델** — bounds/entrances/workstations/capacity/allowedActions로 방을 데이터화한다. | [§4.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L247) |
| VIZ-04 | 기능 | **단계적 길 찾기** — Waypoint로 시작하고 복잡도에 따라 A*·navmesh를 평가한다. | [§4.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L270) |
| VIZ-05 | 기능 | **이동 중 경로 재계산** — 새 이벤트가 오면 이동 경로를 변경·중단하며 순간이동을 피한다. | [§4.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L247) · [§4.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L270) |
| VIZ-06 | 기능 | **작업석 점유·방 정원·히스테리시스** — 책상/회의실 점유를 검증하고 짧은 신호마다 방을 왕복하지 않도록 한다. | [§4.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L270) |
| VIZ-07 | 기능 | **방 카드·직원 표시·관리 패널** — 방 업무, 직원 개인 상태, 승인·연결·이벤트 기록을 서로 다른 정보 계층으로 제공한다. | [§4.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L278) |
| VIZ-08 | 기능 | **실제 업무와 가상 행동 표시 구분** — 사회 모드의 자율 대화·산책과 실제 작업 상태를 혼동하지 않는 시각 표시를 둔다. | [§4.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L278) |
| VIZ-09 | 기반 | **정적/동적 레이어·자산 공유** — 배경과 캐릭터를 분리하고 스프라이트 시트·텍스처를 공유한다. | [§4.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L286) |
| VIZ-10 | 기반 | **통합 Ticker·비활성 화면 절전** — 매 프레임 React state 갱신과 직원별 독립 타이머를 피하고 숨긴 화면의 부하를 낮춘다. | [§4.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L286) |
| VIZ-11 | 기반 | **수명 종료 시 자원 정리** — 리스너·Ticker·텍스처의 명시적 해제로 장시간 누수를 방지한다. | [§4.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L286) |
| VIZ-12 | 검증 | **시각화 재생·회귀·부하 검증** — VIZ-01~06: 같은 사건 행동, 이동 중 변경, 10/30명, 고정 프레임, 위치 복구, 8시간 누수를 확인한다. | [§4.8](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L301) |

<a id="orch"></a>

## 4. 03 업무 오케스트레이션

현재 코드와의 관계: 수동 작업 카드/의존성과 제한된 단일 소유 실행은 있다. 수동 완료 기록은 자동 검증 완료가 아니며 범용 다직원 DAG 스케줄러와 구분한다.

확인한 대응 파일: [shared/contracts.ts](../shared/contracts.ts) · [server/board.ts](../server/board.ts) · [shared/execution.ts](../shared/execution.ts) · [server/execution.ts](../server/execution.ts) · [server/codex-driver.ts](../server/codex-driver.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| ORCH-01 | 기능 | **목표 분해와 수용 기준** — 사용자 목표를 하위 작업으로 나누고 검증 가능한 objective/acceptanceCriteria를 둔다. | [§5.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L316) · [§5.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L332) |
| ORCH-02 | 기능 | **의존성 DAG와 직원 배정** — 부모/선행 작업, 담당 직원, 필요한 capabilities를 관리한다. | [§5.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L316) · [§5.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L332) |
| ORCH-03 | 기반 | **명시적 작업 상태 머신** — DRAFT→READY→ASSIGNED→RUNNING→VALIDATING→COMPLETED와 BLOCKED/WAITING_APPROVAL/RETRY_PENDING/FAILED/CANCELLED를 관리한다. | [§5.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L332) |
| ORCH-04 | 기능 | **검증 통과형 완료 게이트** — AI의 완료 발언이 아니라 테스트·리뷰·수용 기준의 통과로 업무 완료를 판단한다. | [§5.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L332) |
| ORCH-05 | 기반 | **실행 시도·입출력 산출물 연결** — attempt/maxAttempts/executionId/idempotencyKey와 input/outputArtifactIds를 작업에 연결한다. | [§5.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L332) |
| ORCH-06 | 기능 | **안전한 병렬·순차 실행** — 독립 모듈은 병렬, 선행 작업은 순차로 스케줄링한다. | [§5.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L359) |
| ORCH-07 | 정책 | **동일 파일 직렬화·워크트리 병합** — 같은 파일은 기본 직렬화하거나 격리 worktree와 명시적 병합 정책을 쓴다. | [§5.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L359) |
| ORCH-08 | 기능 | **독립 리뷰와 근거 비교** — 검토자가 독립 평가한 결과를 산출물·증거와 대조한다. | [§5.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L359) · [§6.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L435) |
| ORCH-09 | 기능 | **외부 PR/Issue 생성 멱등성** — 멱등 키와 외부 조회로 응답이 유실되어도 중복 생성하지 않는다. | [§5.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L359) |
| ORCH-10 | 기능 | **오류·승인·한도별 복구** — API 오류는 제한 재시도, 승인은 대기, 실제 한도 오류는 별도 기록으로 처리한다. | [§5.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L359) |
| ORCH-11 | 기능 | **중단·재개·체크포인트** — 실행 상태를 복원하되 외부 변경이 자동 롤백된다고 가정하지 않는다. | [§5.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L320) · [§5.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L379) |
| ORCH-12 | 정책 | **PR 병합·배포 정책 게이트** — 위험한 외부 변경은 정책·검증·승인 경계를 거친다. | [§5.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L359) |
| ORCH-13 | 검증 | **워크플로 엔진 선정·효과 검증** — 중앙 오케스트레이터를 기본으로 LangGraph/Agents SDK/Microsoft Agent Framework/자체 구현을 비교하고 장기 복구 필요 시 Temporal을 평가한다. 순서·병렬성·실패 수정·중복 방지를 시험한다. | [§5.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L320) · [§5.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L379) |

<a id="com"></a>

## 5. 04 직원 통신·협업·회의

현재 코드와의 관계: 수동 인계와 한 파일 버전에 대한 두 순차 검토·수동 결론이 있다. 일반 직원 Inbox, 내구 메시지 버스, 자유 협상과 사회 대화 전체를 뜻하지 않는다.

확인한 대응 파일: [shared/contracts.ts](../shared/contracts.ts) · [shared/meetings.ts](../shared/meetings.ts) · [server/meetings.ts](../server/meetings.ts) · [server/meeting-source.ts](../server/meeting-source.ts) · [src/MeetingPanel.tsx](../src/MeetingPanel.tsx).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| COM-01 | 기반 | **업무·의사결정·사회 대화 분리** — 업무 요청/결과, 토론/결정, 일상 관계 대화를 서로 다른 수준으로 취급한다. | [§6.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L392) |
| COM-02 | 기능 | **내구성 있는 내부 Message Bus** — 직접 런타임 호출 대신 중앙 라우팅·오프라인 큐·수신 확인·순서·중복·재시도를 관리한다. | [§6.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L398) · [§6.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L454) |
| COM-03 | 기능 | **직원 Inbox와 메시지 유형** — task/review request/response, question/proposal/objection/decision/handoff/social을 수신·응답 처리한다. | [§6.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L398) · [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) |
| COM-04 | 기반 | **메시지 상관관계·만료·산출물** — conversation/task/replyTo/correlation ID, artifactIds, expiresAt, requiresResponse로 흐름을 추적한다. | [§6.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L398) |
| COM-05 | 정책 | **인증·공개 범위·민감도** — schemaVersion·인증 발신자·공개 범위·전달 상태를 보존하고 본문의 이름으로 발신자를 인증하지 않는다. | [§6.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L398) |
| COM-06 | 기반 | **A2A·MCP·내부 버스 어댑터 분리** — A2A의 Task/Message/Artifact/Agent Card 통신, MCP의 도구/리소스 사용, 회사 내부 메시징을 별개 경계로 연결한다. | [§6.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L427) |
| COM-07 | 기능 | **의제·권한·참가자 독립 의견** — 회의 시작에 의사결정 범위를 정하고 참가자별 독립 의견을 받는다. | [§6.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L435) |
| COM-08 | 기능 | **증거 교환·반론·결정·후속 작업** — 산출물 교환→위험 분석→합의/책임자 결정→결정 및 작업 기록을 남긴다. | [§6.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L435) |
| COM-09 | 정책 | **회의 최대 턴·예산·종료 조건** — 무한 토론을 제한하고 합의 불가·반환·종료를 명시한다. | [§6.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L435) |
| COM-10 | 검증 | **메시징 신뢰성 검증** — 응답 연결·중복 작업 방지·오프라인 전달·사칭 차단·결과 추적·종료를 시험한다. | [§6.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L454) |
| COM-11 | 검증 | **단일/다중 AI 비교** — 같은 업무의 품질·비용을 비교해 토론의 실제 이익과 동조 오류를 측정한다. | [§6.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L435) · [§6.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L454) · [§15.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1093) |

<a id="cog"></a>

## 6. 05 직원 인지·정체성

현재 코드와의 관계: 수동 직원 이름/역할/종·세션 연결이 있다. 읽은 계약에는 신념·목표·의도·성격 기반 행동 결정 모델이 없으며 아래는 신규 인지 설계 후보로 취급한다.

확인한 대응 파일: [shared/directory.ts](../shared/directory.ts) · [shared/contracts.ts](../shared/contracts.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| COG-01 | 기능 | **영속 직원 인지 상태** — employeeId를 중심으로 세션·모델 변경 후에도 기억·목표·성향을 유지한다. | [§7.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L462) · [§13.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1006) |
| COG-02 | 기반 | **성격·선호·일시 상태 분리** — Big Five 장기 성향, 학습 선호, 감정/주의·상황 상태를 따로 저장한다. | [§7.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L466) · [§7.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L491) |
| COG-03 | 기능 | **신념·확신·근거·유효성** — 믿음을 객관적 사실과 구분하고 정정 가능한 근거·확신도를 관리한다. | [§7.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L491) · [§7.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L519) |
| COG-04 | 기능 | **목표·의도·계획 관리** — BDI 관점의 욕구/목표와 실제 채택 의도·활성 계획을 구분한다. | [§7.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L466) · [§7.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L491) |
| COG-05 | 기능 | **지각→회수→평가→목표 루프** — Perception, 기억/신념 회수, Appraisal, 목표/의도로 이어지는 판단 단계를 만든다. | [§7.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L474) |
| COG-06 | 기능 | **행동 후보·정책 필터·선택** — LLM이 후보를 만들더라도 정책에 통과한 행동만 실행 대상으로 선택한다. | [§7.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L474) · [§7.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L491) |
| COG-07 | 실험 | **효용 점수 기반 후보 비교** — 목표 기여·성향·관계·상황·비용/위험을 가중 평가한다. 원문 수식은 실험 가설로만 둔다. | [§7.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L491) |
| COG-08 | 기능 | **관찰·학습의 피드백** — 실행 결과를 다시 관찰하고 기억·신념·이후 행동에 반영한다. | [§7.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L474) |
| COG-09 | 기반 | **의사결정 실제 입력·후보·점수 기록** — 사후 설명 대신 당시 입력·선택지·정책 판단을 보존해 행동 차이를 설명한다. | [§7.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L507) |
| COG-10 | 검증 | **인지 효과·정체성 유지 검증** — 성격/목표별 차이, 오류 믿음 정정, 재시작·모델 교체, 불허 행동 차단을 성격 프롬프트만의 통제군과 비교한다. | [§7.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L519) |

<a id="mem"></a>

## 7. 06 기억·지식

현재 코드와의 관계: 직원/공통 수동 노트를 프로젝트 범위의 키워드로 검색하고 원문 버전을 검증한다. 자동 추출·의미 검색·개인 비공개 인지 기억·사회적 성찰과는 범위가 다르다.

확인한 대응 파일: [shared/directory.ts](../shared/directory.ts) · [shared/memory.ts](../shared/memory.ts) · [server/directory.ts](../server/directory.ts) · [src/MemoryPanel.tsx](../src/MemoryPanel.tsx).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| MEM-01 | 기반 | **여섯 기억 유형** — Working/Episodic/Semantic/Procedural/Shared Organizational/Social을 분류한다. | [§8.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L527) |
| MEM-02 | 정책 | **공식 사실과 개인 기억 분리** — 회사 DB/GitHub/테스트를 권위 있는 사실로 두고 개인 경험·추론을 자동 승격하지 않는다. | [§8.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L527) · [§8.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L540) |
| MEM-03 | 기능 | **사건→후보 추출→접근 검증 파이프라인** — 이벤트에서 기억 후보를 만들고 출처·권한 검증 후 분류·저장·회수한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) |
| MEM-04 | 정책 | **기억 저장 선별·회사 정책 등록 게이트** — 짧은 상태는 무조건 저장하지 않고 공식 정책은 검증/승인 후 등록한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) |
| MEM-05 | 기반 | **출처 연결·기억 사실 상태** — sourceEventIds/전달 직원과 observed/reported/inferred/verified/disputed/superseded를 보존한다. | [§8.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L560) |
| MEM-06 | 기능 | **시간·정정·대체 이력** — occurredAt/learnedAt, validFrom/validUntil, supersededBy로 언제의 무엇을 언제 알았는지 추적한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) · [§8.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L560) |
| MEM-07 | 정책 | **개인·팀·공개 접근 범위** — private/team/public 및 직원·프로젝트 범위를 저장과 검색 모두에서 강제한다. | [§8.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L540) · [§8.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L560) |
| MEM-08 | 기능 | **하이브리드 기억 검색** — 의미 유사도+키워드+최신성+검증 상태+프로젝트+권한으로 회수한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) |
| MEM-09 | 기능 | **직원별 Context Builder** — 선택한 기억·현재 목표·허용 맥락으로 직원별 모델 입력을 구성한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) · [§11.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L826) |
| MEM-10 | 기능 | **중요 사건·모순·완료 시 성찰** — 누적 중요 사건, 모순 발견, 프로젝트 완료 시 Reflection을 생성한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) |
| MEM-11 | 정책 | **선택적 망각·보존·완전 삭제** — 요약만으로 삭제 요구를 대체하지 않고 정정/보존/개인정보 삭제를 함께 처리한다. | [§8.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L549) · [§8.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L612) |
| MEM-12 | 기반 | **관계형 저장 우선·시간 그래프 확장** — 기존 DB와 검색으로 시작하고 복잡한 시간/관계 질의가 필요할 때 Graphiti 등 후보를 검토한다. | [§8.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L587) |
| MEM-13 | 검증 | **기억 정확도·격리·공격 검증** — Recall@K, 출처 정합성, 최신 사실 우선, 요약 보존율, 재시작/교체, 소문 상태 전이·악성 지시 차단을 평가한다. | [§8.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L612) |

<a id="emo"></a>

## 8. 07 감정·방향성 관계

현재 코드와의 관계: 현재 직원 프로필·화면 포즈를 감정 엔진이나 관계 그래프로 해석하지 않는다. 읽은 직원·노트 계약과 별도 상태 모델이 필요한 연구 범위다.

확인한 대응 파일: [shared/directory.ts](../shared/directory.ts) · [shared/contracts.ts](../shared/contracts.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| EMO-01 | 기능 | **OCC 사건 평가** — 목표·기대·규범 관점에서 사건/행위/대상을 평가하고 성격·경험·관계를 반응 입력으로 사용한다. | [§9.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L627) · [§9.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L631) |
| EMO-02 | 기반 | **PAD 연속 감정 상태** — Pleasure/Arousal/Dominance 값, 안정 상태·민감도·반응 속도를 명시한다. | [§9.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L631) |
| EMO-03 | 실험 | **시간 기반 감쇠·중요도·범위 제한** — 경과 시간과 사건 중요도를 반영해 감정을 갱신한다. 원문 갱신식은 검증 전 실험식이다. | [§9.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L631) |
| EMO-04 | 기능 | **감정의 기능적 영향** — 말투/표정뿐 아니라 행동 선택·의사소통·기억 중요도·관계 변화에 영향을 연결한다. | [§9.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L627) |
| EMO-05 | 기반 | **여섯 차원의 방향성 관계** — Trust/Affinity/Respect/Familiarity/Conflict/Reciprocity를 A→B/B→A 별개로 관리한다. | [§9.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L646) |
| EMO-06 | 기능 | **관계 변경 사건·버전 이력** — 변경 근거 사건, 마지막 상호작용·갱신 시각·version으로 점수 변화를 설명한다. | [§9.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L646) |
| EMO-07 | 정책 | **복합 효과·갈등 해소·권한 경계** — 정확한 비판이 호감과 전문 신뢰에 다르게 작용할 수 있게 하되 감정으로 승인·테스트를 우회하지 않는다. | [§9.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L646) · [§9.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L687) |
| EMO-08 | 검증 | **감정/관계 인과 효과 검증** — 시간 감쇠·반복 도움·비대칭·갈등·재시작을 시험하고 모듈 제거 비교로 실제 행동 변화 여부를 확인한다. | [§9.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L687) |

<a id="soc"></a>

## 9. 08 자율 사회·세계 시뮬레이션

현재 코드와의 관계: 현재 오피스의 위치·애니메이션은 관측 화면이다. 가상 시간·인식 라우터·직원별 정보 비대칭·자율 사회를 구현한 것으로 보지 않는다.

확인한 대응 파일: [src/office/runtime.ts](../src/office/runtime.ts) · [src/office/navigation.ts](../src/office/navigation.ts) · [shared/contracts.ts](../shared/contracts.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| SOC-01 | 기반 | **ABM 세계 구성요소** — 직원/환경/행동/상호작용/제도/역사를 명시해 단순 다중 채팅과 구분한다. | [§10.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L695) |
| SOC-02 | 기반 | **World Engine의 권위 있는 상태 전이** — 직원은 행동을 제안하고 세계 엔진이 공간·충돌·가상 결과를 판정하며 실제 업무는 회사 엔진으로 넘긴다. | [§10.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L711) · [§10.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L749) |
| SOC-03 | 기반 | **실제 시간·가상 시간·일정** — realTime/simulationTime/agentSchedule을 따로 관리한다. | [§10.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L719) |
| SOC-04 | 기능 | **실시간·가속·일시정지 모드** — 장기 실험을 가속하고 사건 검사를 위해 멈추며 일시정지 뒤 새 자율 행동을 막는다. | [§10.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L719) · [§12.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L881) |
| SOC-05 | 기능 | **이벤트 기반 자율 인지 활성화** — 매 프레임 호출하지 않고 일정·직접 메시지·중요 사건이 생길 때만 판단한다. | [§10.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L719) |
| SOC-06 | 기능 | **Perception Router·정보 비대칭** — 직접 관찰·허가된 공식 자료·정당한 메시지로만 직원에게 사건을 전달한다. | [§10.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L733) · [§10.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L749) |
| SOC-07 | 기능 | **전파 경로·소문 변형·정정** — 최초 출처·전달자·수신자·시각·내용 변형·승인 여부를 추적한다. | [§10.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L733) |
| SOC-08 | 기능 | **자발적 이동·대화·도움·협력** — 허용된 범위에서 직원이 스스로 활동을 제안하고 실행 결과를 기억한다. | [§10.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L711) · [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) |
| SOC-09 | 실험 | **집단·규범·전문가·병목 분석** — 비공식 전문가, 협력망·소집단, 정보 병목, 소문, 관행을 측정하되 공식 정책과 분리한다. | [§10.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L701) · [§10.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L739) |
| SOC-10 | 정책 | **가속 모드 외부 효과 차단** — 가상 행동이 GitHub 변경·결제·발송 같은 실제 부작용으로 이어지지 않게 한다. | [§10.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L719) · [§10.9](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L773) · [§12.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L881) |
| SOC-11 | 검증 | **5명·가상 30일 반복 실험** — 장소·정보·관계·자율 대화·네트워크를 추적하고 시드/모델/모듈 제거에 따른 분포를 비교한다. | [§10.9](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L773) · [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) · [§15.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1093) |

<a id="local"></a>

## 10. 09 로컬 모델·호출 자원

현재 코드와의 관계: 원문의 RTX 2060 6GB 등 구성과 모델 적합성은 이 목록 작업에서 측정하지 않았다. 전문 Codex 실행 경로가 있다는 사실은 로컬 인지 모델 서버의 가용성을 뜻하지 않는다.

확인한 대응 파일: [server/codex-driver.ts](../server/codex-driver.ts) · [server/execution-config.ts](../server/execution-config.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| LOCAL-01 | 검증 | **실제 하드웨어·CUDA·저장 여유 확인** — 문서에 기재된 Windows/CPU/RAM/GPU/약 200GB 계획을 현재 현장에서 재확인한다. | [§11.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L781) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| LOCAL-02 | 실험 | **소형 모델 비교 파일럿** — 원문 Qwen3.5 0.8B/2B/4B Q4/9B 및 Qwen3 4B 후보의 배포·라이선스·양자화·역할 적합성을 재검증한다. | [§11.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L792) |
| LOCAL-03 | 검증 | **실제 VRAM·KV cache·오프로딩 측정** — GGUF 파일 크기를 VRAM 사용량으로 취급하지 않고 실행 버퍼·문맥·동시성을 포함해 측정한다. | [§11.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L792) · [§11.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L848) |
| LOCAL-04 | 정책 | **llama.cpp/Ollama 서버 선택** — GGUF·GPU 오프로딩·구조 출력·설치 운영 요구를 비교한다. 이번 작업의 설치 권고 확정은 아니다. | [§11.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L806) |
| LOCAL-05 | 기반 | **한 모델 서버 공유·직원별 격리** — 동일 가중치를 직원 수만큼 적재하지 않고 컨텍스트·기억 접근·세션 상태를 분리한다. | [§11.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L806) |
| LOCAL-06 | 기반 | **규칙·소형 모델·전문 실행 역할 분담** — 이동/감쇠/관계는 코드, 분류는 규칙/소형 모델, 대화/추출은 로컬+검증, 코드는 전문 도구, 고위험은 정책/사람이 맡는다. | [§11.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L813) |
| LOCAL-07 | 기능 | **P0~P4 이벤트 기반 호출 큐** — 사용자 지시→업무→중요 협업→기억 정리→잡담 순으로 처리하고 예산 초과 잡담은 생략한다. | [§11.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L813) |
| LOCAL-08 | 기능 | **맥락·검색·프롬프트 먼저 개선** — 기본 품질 측정→직원 맥락→상태 연결→페르소나/구조 출력→원인별 개선 순으로 튜닝한다. | [§11.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L826) |
| LOCAL-09 | 실험 | **필요 시에만 LoRA 실험** — 검색·프롬프트·엔진 개선 뒤에도 부족할 때만 학습 자원과 효과를 평가한다. | [§11.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L826) |
| LOCAL-10 | 검증 | **한국어·JSON·기억·성능·지속 운영 평가** — 자연스러움/직원 구분/일관성/JSON/추출 정확도, TTFT·p50/p95·tokens/sec·RAM/VRAM, 동시 1/2/4개·8시간을 측정한다. | [§11.7](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L848) |

<a id="eval"></a>

## 11. 10 평가·보안·재현성

현재 코드와의 관계: 단위/통합·브라우저 검증 스크립트와 복구·권한 테스트가 있다. 아래 전체 연구 지표·속성 기반 테스트·8~24시간 및 사회 실험을 완료했다는 근거는 아니다.

확인한 대응 파일: [tests/collector.test.ts](../tests/collector.test.ts) · [tests/hooks.test.ts](../tests/hooks.test.ts) · [tests/execution.test.ts](../tests/execution.test.ts) · [tests/memory.test.ts](../tests/memory.test.ts) · [scripts/verify-desktop-resilience.js](../scripts/verify-desktop-resilience.js).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| EVAL-01 | 검증 | **관찰·실행·인지사회·안전 4축 평가** — 상태 정합성, DAG/복구, 기억/관계의 인과성, 권한/비용을 별도 평가한다. | [§12.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L858) |
| EVAL-02 | 기능 | **결정적 Event Replay** — 저장 사건·동일 정책/전이 코드로 동일 논리 상태를 재현한다. | [§12.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L865) |
| EVAL-03 | 검증 | **LLM 통계적 반복 재현** — 모델 재호출은 완전 동일성을 보장하지 않고 반복 실험의 분포·추세로 평가한다. | [§12.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L865) |
| EVAL-04 | 기반 | **실험 버전·시드·검색 인덱스 기록** — 스냅샷/세계 스키마/코드·모델·프롬프트·검색 버전/난수 시드와 초기 조건을 저장한다. | [§12.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L865) · [§15.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1125) |
| EVAL-05 | 검증 | **스키마·상태·정책 단위/통합 검사** — 정규화 계약과 유효 상태 전이를 자동 검증한다. | [§12.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L871) |
| EVAL-06 | 검증 | **중복·역순·불변 조건 속성 검사** — fast-check 등 후보로 이벤트 중복, 종료 작업 재활성화, 유효하지 않은 참조를 생성·검증한다. | [§12.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L871) · [§12.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L881) |
| EVAL-07 | 검증 | **실기록 재생·고정 시각 브라우저 회귀** — 원문을 모의 재생하고 E2E·고정 프레임 화면을 비교한다. | [§12.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L871) |
| EVAL-08 | 검증 | **8~24시간 부하·장애 주입** — 다수 직원/이벤트, JSONL 손상·단절·응답 유실·DB/모델 실패를 주입해 복구·누수를 측정한다. | [§12.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L871) · [§15.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1093) |
| EVAL-09 | 검증 | **사회 모듈 A/B·ablation·ODD** — 성격만/+기억/+감정관계/+자율 세계를 비교하고 환경·규칙·스케줄·난수·초기 조건을 문서화한다. | [§12.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L871) · [§12.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L918) · [§15.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1093) · [§15.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1125) |
| EVAL-10 | 정책 | **핵심 공간·기억·업무 불변 조건** — 중복 실행 금지, 종료 역행 금지, 한 직원 두 공간 금지, 없는 방/작업 거부, 비공개 격리, 사실 무단 승격·감정 권한 우회 금지를 강제한다. | [§12.4](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L881) |
| EVAL-11 | 기반 | **정책 실행 파이프라인·감사** — 직원/런타임 인증→스키마/capability→정책/예산/범위→내부 전이 또는 외부 승인 게이트→실행/거부 기록을 둔다. | [§12.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L893) |
| EVAL-12 | 정책 | **로그·메시지·기억 인젝션 방어** — 세 입력을 비신뢰 자료로 취급하고 모델의 도구 의도를 실제 승인으로 사용하지 않는다. | [§12.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L893) |
| EVAL-13 | 정책 | **비밀·개인정보·외부 접근** — Secret Manager 분리, localhost 기본값, 외부 인증/암호화/최소 권한, 보존/삭제/접근 정책을 구현한다. | [§12.5](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L893) |
| EVAL-14 | 검증 | **15개 평가 지표·4가지 합격 기준** — 분류/완료/복구/비용/기억/시간/정체성/관계/다양성/네트워크/자율성/반복을 계측하고 기능·품질·비용·사회적 의미를 각각 판정한다. | [§12.6](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L918) · [§15.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1153) |

<a id="data"></a>

## 12. 공통 ID·DB·데이터 계약

현재 코드와의 관계: 기존 SQLite sessions/events/수동 board/directory 및 실행·회의 계약을 우선 활용한다. 아래 논리 테이블 전부를 추가 생성하는 작업은 아니다.

확인한 대응 파일: [server/store.ts](../server/store.ts) · [shared/contracts.ts](../shared/contracts.ts) · [shared/directory.ts](../shared/directory.ts) · [shared/execution.ts](../shared/execution.ts) · [shared/meetings.ts](../shared/meetings.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| DATA-01 | 기반 | **8종 ID의 수명·관계** — employee/runtime/session/task/conversation/event/memory/simulation ID를 구분하고 참조 정합성을 둔다. | [§13.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L956) |
| DATA-02 | 기반 | **7영역 논리 저장 책임** — Company/Observability/Communication/Memory&Cognition/Emotion&Social/World/Evaluation의 테이블 책임을 기존 저장 구조와 병합 설계한다. | [§13.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L969) |
| DATA-03 | 기반 | **직원 인지 버전 계약** — EmployeeCognition에 Big Five, PAD와 갱신 시각, 목표 상태/우선순위, intentions, beliefRefs, memory/modelProfileId와 version을 둔다. | [§13.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1006) |
| DATA-04 | 검증 | **기존 스키마·영속성 조사** — 기존 프레임워크·DB·직원/세션/공간 ID를 검사해 같은 기능·테이블을 중복 구축하지 않는다. | [§13.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L969) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |

<a id="ops"></a>

## 13. 운영 비용·미결정 정책

현재 코드와의 관계: 현재 프로젝트의 선택 기능·읽기 경계는 유지한다. 자율 회사·사회에 필요한 조직 정책과 예산을 기존 단일 실행 설정으로 대체하지 않는다.

확인한 대응 파일: [server/execution-config.ts](../server/execution-config.ts) · [server/http.ts](../server/http.ts) · [scripts/remote-gateway.mjs](../scripts/remote-gateway.mjs).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| OPS-01 | 정책 | **행동·재시도·대화의 예산과 종료** — 대화 큐·우선순위·최대 턴·일/월 호출 비용·직원 수 증가에 따른 스토리지/메모리 한도를 정한다. | [§16.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1164) · [§16.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1177) · [§16.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1186) |
| OPS-02 | 기반 | **규칙 기반 절약·모델 없는 UI 재생** — 이동·대기·단순 알림은 코드로 처리하고 중요한 인지 사건만 모델을 호출하며 상태/UI 시험은 이벤트 재생으로 수행한다. | [§16.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1177) |
| OPS-03 | 정책 | **외부 모델의 고난도 업무 집중** — 코드 개발·고난도 리뷰·검증 판단에 외부 모델을 사용하고 저비용 인지는 로컬과 분담한다. | [§16.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1177) |
| OPS-04 | 정책 | **자율 작업·외부 변경 기본 권한** — 사용자 승인 없는 업무 범위와 파일/GitHub 변경 기본값을 명시한다. | [§16.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1186) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| OPS-05 | 정책 | **사회 기억의 사생활·삭제 정책** — 사적 기억의 접근·보존·삭제 범위를 결정한다. | [§16.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1186) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| OPS-06 | 정책 | **컴퓨터 종료·가상 시간 정책** — 실제/가상 시간 관계와 앱 종료·절전 동안의 세계 진행 규칙을 정한다. | [§16.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1186) |
| OPS-07 | 정책 | **엔진·DB 유지/교체·공개 자료 재검증** — 현재 UI/엔진/DB 유지 여부와 도입 도구·모델·출처의 버전/라이선스를 확인한다. | [§16.3](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1186) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| OPS-08 | 실험 | **감정·관계 초기값·감쇠·예산 가설** — 초기 점수와 갱신/감쇠 파라미터를 가설로 명시하고 실험으로 조정한다. | [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) · [§9.2](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L631) |

<a id="poc"></a>

## 14. 통합 POC·단계별 완료 조건

현재 코드와의 관계: 원문 로드맵은 일부 제한 구현을 포함하는 장기 목표다. 단계별 전체 합격을 이번 목록화로 선언하지 않는다.

확인한 대응 파일: [shared/contracts.ts](../shared/contracts.ts) · [server/execution.ts](../server/execution.ts) · [server/meetings.ts](../server/meetings.ts) · [shared/memory.ts](../shared/memory.ts).

| ID | 구분 | 제안한 구현·작업 | 원문 |
| --- | --- | --- | --- |
| POC-01 | 검증 | **관측 POC·Phase A** — 실제 Codex/Claude→정규 이벤트→화면으로 연결하고 미지원 표시·새로고침/단절 복구·정확도·8시간 조건을 확인한다. | [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| POC-02 | 검증 | **업무 POC·Phase B** — 한 요구를 설계/개발/QA/리뷰로 분배→메시지→검증 결과 PR→승인→다음 작업의 기억 재사용까지 연결한다. | [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) · [§15.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1093) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |
| POC-03 | 검증 | **인지·관계 Phase C** — 세션·모델 교체 후 정체성 유지, 경험이 허용 행동에 미치는 영향, 로컬 모델·감정·관계와 A/B 효과를 입증한다. | [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) |
| POC-04 | 검증 | **사회 POC·Phase D** — 3~5명 영속 직원의 가상 시간·관찰·기억·자발 메시지로 시작해 5명/30일과 실제 24시간 실험에서 안전·기록·집단 변화를 검증한다. | [§14](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1041) · [§15.1](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1093) · [§18](https://github.com/Polalise/YBH_Company/blob/f2c15a8be76507e1a46115e0fcf85a022ccb10ba/docs/YBH_Company_Integrated_Research_2026-10-28.md#L1276) |

## 원문의 데이터·검증 항목 보존

공통 스키마와 관계는 위 DATA·OBS·ORCH·COM·MEM·EMO 항목에 나누어 연결했다. 같은 필드 하나마다 신규 기능으로 중복 계산하지 않는다. 논리 테이블은 기존 DB에 병합할 책임 구분이며 일괄 신규 생성 지시가 아니다.

| 논리 저장 영역 (§13.2) | 제안된 테이블 |
| --- | --- |
| Company | `employees`, `agent_runtimes`, `agent_sessions`, `company_tasks`, `task_dependencies`, `task_attempts`, `artifact_refs`, `approvals`, `policy_decisions` |
| Observability | `agent_events`, `agent_states`, `event_ingestion_checkpoints` |
| Communication | `conversations`, `agent_messages`, `message_delivery`, `meetings`, `meeting_decisions` |
| Memory & Cognition | `agent_memories`, `memory_sources`, `memory_reflections`, `employee_cognitive_states`, `employee_goals`, `employee_beliefs`, `employee_preferences` |
| Emotion & Social | `emotion_states`, `emotion_appraisals`, `social_interactions`, `social_relationships`, `social_groups`, `social_norm_proposals` |
| World | `world_simulations`, `world_events`, `world_snapshots`, `world_rooms`, `world_objects`, `world_positions`, `employee_schedules`, `action_proposals` |
| Evaluation | `simulation_experiments`, `simulation_metrics`, `test_fixtures`, `safety_violations`, `audit_logs` |

원문의 평가 지표 15개(§12.6)는 다음과 같다. 계측 구현 후보이며 측정 완료 결과가 아니다.

| 지표 | 평가할 내용 |
| --- | --- |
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

원문에 식별자가 있는 관찰/시각화 검증 12개도 보존한다.

- `OBS-01`: 파일 변경 → Coding 상태 매핑.
- `OBS-02`: 검색, 빌드, 테스트, 리뷰 구분.
- `OBS-03`: 승인 대기와 사용량 제한/네트워크 단절 구분.
- `OBS-04`: 이벤트 중복·부분 JSONL·역순 수신 내성.
- `OBS-05`: Codex App Server/CLI/GUI/Work별 실제 접근 가능 범위 표 작성.
- `OBS-06`: 세션 재접속 후 상태 일관성.
- `VIZ-01`: 동일 이벤트 재생에 대한 캐릭터 행동 일관성.
- `VIZ-02`: 방 변경 도중 상태 변경·경로 재계산.
- `VIZ-03`: 직원 10명 정상 동작, 30명 부하 측정.
- `VIZ-04`: Playwright 고정 프레임 스크린샷 회귀 테스트.
- `VIZ-05`: 새로고침·재연결 시 위치·세션 매칭 복구.
- `VIZ-06`: 8시간 실행에서 메모리 증가·리스너 누수 확인.

가상 목표는 **F1 ≥0.95·UI p95 ≤500ms**, **60FPS·재연결 ≤3초**, **JSON ≥99%·기억 혼동 0·Recall@5 ≥90%·대화 p95 ≤5초**다. 감정 효용/갱신 수식, 5명/30일, 8~24시간 역시 원문의 실험 가설·범위이며 현재 달성 수치가 아니다. 실제 운영 예산과 초기 조건을 정한 뒤 평가해야 한다.

실험 결과물은 원문 §15.2의 experiment_id·가설·모델/프롬프트/세계 스키마 버전·시드·직원 수·기간·통제/처치군·외부 도구 허용 여부·metrics와 `events.jsonl`/`states.json`/`metrics.json`/`decisions.jsonl`을 함께 보관하는 계획을 따른다. ODD 문서와 반복 실험 분포도 연결한다.

## 현재 기능과 장기 제안을 구분할 부분

- **직원 프로필 ≠ 인지 직원:** 이름·역할·종과 수동 세션 연결이 있다고 Big Five·신념·목표·모델 교체 후 인지 지속성이 갖춰진 것은 아니다.
- **수동 노트 검색 ≠ 자동 기억:** 현재 키워드 검색·원문 검증과 직원 필터는 자동 추출·의미 검색·직원별 비공개 접근 권한·성찰·모델 문맥 주입과 다르다.
- **수동 작업 보드 ≠ 자동 회사:** 의존성/완료 기준의 수동 기록과 자동 스케줄링·검증 완료·실패 수정·PR 생성은 구분한다.
- **제한된 소유 실행 ≠ 임의 세션 제어:** 현재는 기본 꺼짐의 사용자 시작형 read-only 단일 실행이다. 기존 외부 대화의 고용/명령/파일 수정·범용 자율 실행으로 확대하지 않는다.
- **두 발언 검토 ≠ 일반 회의 버스:** 현재 한 파일·두 역할의 순차 발언/수동 결론은 일반 Inbox·오프라인 메시지·독립 다자 협상/사회 대화의 전체 구현이 아니다.
- **위치·행동 렌더 ≠ 사회 세계:** 현재 경로·가구 동작을 가상 시간·정보 비대칭·사건 평가·감정·관계·창발의 근거로 삼지 않는다.

## 조사 범위·추적성·인계

검증(2026-10-29): 14개 묶음/138개 항목의 고유 ID·Markdown 행·JSON 본문·원문 절/행·대응 코드 경로를 확인했다. 원문 번호 절 106개는 연결 항목 또는 제외 사유가 있고, 평가 지표 15개·OBS/VIZ 시나리오 12개를 보존했다. 문서 대장 854개 및 로컬 링크 검사, `git diff --check`, 전체 테스트 356/356(파일 병렬 수 4), 원격 테스트 7/7, 타입 검사 포함 빌드를 통과했다. 이는 이 문서 변경의 검증이며 제안한 기능·사회 실험·모델 성능의 검증 결과가 아니다.

원문 절별로 연결 항목 또는 제외 사유를 JSON에 보존했다. 참고 목록/번호 안내는 구현 항목으로 세지 않았고, 연구·한계 절의 주의는 관련 평가/제약에 반영했다. 모든 본문 절이 연결되었다는 검사는 **절 단위 누락 검사**다. 자연어 문장의 의미를 자동으로 전부 검증했다는 뜻은 아니다.

원문 §17의 참고 문헌은 이번 목록의 출처 맥락이다. 앞서 별도로 조사한 AI Office Research의 참고 URL 73개 목록과 이 목록은 조사 대상·세는 단위가 다르며 합쳐서 후보 수로 계산하지 않는다.

한도 조회는 현재 모델별 모든 적용 한도/초기화 시각을 식별하지 못해 사용자 지침의 not-before를 만족하는 재개 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

