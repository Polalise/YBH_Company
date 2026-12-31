# 전체 개선 적용 체크리스트

작성일: 2026-10-29 · [통합 개선 대장](IMPROVEMENT_BACKLOG.md) · [기준 데이터](IMPROVEMENT_BACKLOG.json)

## 공통 관측 후속

[공식 개발 순서](../PRODUCT.md#개발-순서)의 Phase 1에서 바로 검증할 단위다. 기존 항목 아래의 후속 시험으로 관리한다. U 항목의 원 완료 판정과 88개 집계는 유지한다.

| ID · 크기 | 선행 | 적용 내용과 완료 기준 |
|---|---|---|
| ① U033 후속 · S | Phase 0과 기존 완료 U001 지원표 | Codex·Claude 사건, Work·Orca 목록, [3.1 OBSERVE](../OBSERVATORY.md#observe-필드-대응) 합성 단계 행을 각각 1개 넣는다. 사건 2개·목록 항목 2개·장부 단계 1개로 구별한다. 목록과 단계에서 만든 실행 사건은 0건이다. |
| ② U001 후속 · M | ① U033 후속 | 별도 합성 위임 근거가 유일할 때만 Worker와 Codex를 작업 1건으로 센다. 연결 누락·키 충돌은 각각 관측 2건을 남기고 확정 합계에서 뺀다. 3.1은 session_id·worker_id가 null이므로 Codex와 병합하지 않는다. DONE 단계 1건에 세션 완료 0건을 확인한다. |
| ③ U004 후속 · S | ② U001 후속 | 필드별 출처·관측 시각과 신뢰도 6종을 확인한다. 투영의 null 9개와 UNOBSERVED는 UNKNOWN이다. 갱신 실패 후 이전 값은 STALE, 첫 실패는 UNKNOWN, 자동 완료는 0건이다. |
| ④ U048 후속 · M | ③ U004 후속 | RUNNING을 유지하며 조사→시험 활동만 바뀐다. 승인 대기와 한도 차단은 각각 WAITING_USER와 BLOCKED_QUOTA가 된다. 무응답·프로세스 종료·열린 창만으로 성공/실패/실행 확정은 0건이다. |

첫 착수 단위는 ①이다. 원래 U001과 U033은 모두 완료됐다. 위 후속 시험만 ①→②→③→④ 순으로 진행한다. 실제 투영 접근 없이 합성 자료를 사용한다.

### 미완료 항목과 열린 작업

2026-12-29 기준으로 관련 단계를 표시한다. 조건부 후보는 원래 수요·권한·비용 조건을 유지한다. 아래 연결은 이슈 종결이나 개발 착수 승인이 아니다.

| Phase | 체크가 열린 항목과 관계 | 이슈·PR의 경계 |
|---|---|---|
| 0 | 현재 계약과 출처 기록 유지 | #164 문서·반입 경계, #379 U008/U047 재생성 추적은 Phase 4 자산 재사용 때도 대조한다. |
| 1 | U009 복구·장애, U034 공식 읽기, U036 선택 계측 | #344 최초 33건 중 31건 완료. #332·#503의 U009는 격리 VM 500분 합성 수용을 유지한다. 장애 행렬과 시험 장치 보호는 별도 후속이며 다른 기능을 막지 않는다. |
| 2 | U028 선택 맥락, U045 요약, U046 사용 귀속, U049 PR 갱신, U068 한도 판정 | #384 실제 한국어 IME·NVDA와 합성 시험을 구분한다. Draft PR #335의 근거·이력·파일 검토는 main과 대조하고 A8·A9 보류를 유지한다. U046 실호출·비용·Skill 귀속 미확인은 그대로 둔다. |
| 3 | U064 직원별 맥락 경계 | 조직 표시와 인지 모델 사용을 분리한다. |
| 4 | U057 협업, U069~U081 인지·사회 연구, U083 테마, U085~U087 시각 실험 | 가상 행동은 업무 증거에 섞지 않는다. 기존 자산을 먼저 검사한다. |
| 5 | U035 신규 입력, U037~U040 원격·모바일, U051~U056 정책·큐·메시지, U058~U063 외부 연결·모델·검색, U065~U067 비용·분류·계측, U082 지식, U084 포장, U088 학습 | #344·#503 U039 Android PWA 실측과 실기 통신망 복귀 수용은 미완료다. [Orca `office-view`](../OBSERVATORY.md#phase-5-읽기-계약)는 세 범위의 장부 단계별 7개 필드 읽기만 허용됐다. 전체 투영은 제외되며 수집기·화면은 미구현이다. 배정·재개·병합은 기존 경로를 유지하고 신규 자동화·외부 쓰기·학습은 보류한다. |

## 기존 대장 관리

88개 개선 항목을 P0→P4 순서로 관리한다. 최신 완료/잔여 판정은 항목별 대조 기록을 따른다. 각 항목은 통합 대장의 ID·현재 범위·선행 조건·완료 기준을 유지한다. 기존 제한 기능이 있다는 이유로 완료 표시하지 않았으며, **이번에 제안한 확장/정비의 완료를 확인했을 때** 체크한다.

체크할 때 해당 항목 아래에 완료 PR/커밋·검증 근거·날짜를 기록한다. 보류/진행 중은 미체크 상태로 두고 메모한다. P2는 명시한 조건을 만족할 때, P3/P4는 제품 범위와 권한·품질·비용을 결정한 뒤 착수한다. 체크는 배포·외부 실행 권한을 자동 부여하지 않는다.

이 파일의 체크 상태와 작업 메모는 직접 관리한다. 통합 대장 재생성은 이 파일을 덮어쓰지 않는다. 항목 추가/삭제/이름/우선순위를 바꾸면 기준 JSON과 함께 반영하고 `node scripts/improvement-backlog.mjs --check`를 실행한다.

| 우선순위 | 항목 수 | 적용 방향 |
| --- | ---: | --- |
| [P0](#p0) | 10 | 먼저: 현재 관측 근거·지원 공백·문서 모순·기본 회귀와 보안 경계 |
| [P1](#p1) | 17 | 다음: 기존 데이터로 관제·결과 검토·검색 효용 개선 |
| [P2](#p2) | 23 | 조건부: 실제 수요·지원 표면·평가 조건을 갖춘 운영 확장 |
| [P3](#p3) | 18 | 제품 범위 확장: 명시적 결정과 새 소유권/비용/권한 계약 뒤 AI 회사·모델 운영 |
| [P4](#p4) | 20 | 장기 실험·보류: 인지/사회 효과 또는 엔진·미술·패키징 필요성이 입증될 때 |

첫 기능 묶음은 U001~U004이며 문서·검증 U005~U010은 병행할 수 있다. U010의 기존 보안 경계는 모든 항목에 적용한다.

## 코드·구현 기록 대조 (#339, 2026-11-23 갱신)

최초 대조 기준(2026-11-22): main/origin/main `9cf095644fccbd2cf4d67f16b9bb0aeec4e88f46`. 완료 체크는 전체 적용 내용과 완료 기준을 충족한 항목에만 한다. 제한된 하위 기능은 각 항목의 **구현 근거**에 기록하고, 나머지는 **잔여 작업**으로 구분한다. 코드·테스트 정의와 구현 기록의 대조이며 외부 자료·모든 실제 기기·운영 배포의 수용을 주장하지 않는다.

| 최신 판정 | 항목 수 | 의미 |
| --- | ---: | --- |
| 완료 | 38 | U001·U002·U003·U004·U005·U006·U007·U008·U010·U011·U012·U013·U014·U015·U016·U017·U018·U019·U020·U021·U022·U023·U024·U025·U026·U027·U029·U030·U031·U032·U033·U041·U042·U043·U044·U047·U048·U050. 최초 대조4개, 관제 후 완료 판정31개, 기억 정책 대조2개, U027 문서 1개(2026-12-20) |
| 부분 구현 | 3 | 원래 부분33개 중31개 완료, U009 장시간 합성 수용 완료, 장애 행렬 및 U039 실기 수용 잔여. 별도 U046은 2026-11-26 부분 구현 판정 반영 |
| 검토 단계 | 0 | — |
| 미착수 | 0 | — |
| 조건부 대기 | 47 | 수요·제품 범위·권한·품질/비용 선행 조건 뒤 착수. 전부 즉시 할 일로 올리지 않음 |

아래 **현재 범위** 필드는 2026-10-29 통합 대장의 작성 당시 분류를 보존한다. 최신 상태는 날짜가 있는 **대조 판정 / 구현 근거 / 잔여 작업**을 우선한다. 기준 JSON의 원문·선행·완료 기준과 연구 출처 hash를 이번 실행 상태 갱신으로 바꾸지 않는다. U005~U007의 과거 진행 메모도 당시 이력이며 최신 판정을 대신하지 않는다.

기존 1~10순위 제한 기능의 구현과 88개 확장의 완료는 다르다. 예를 들어 U017에는 검색 가능한 명령 팔레트, U021에는 보관 DB 논리 재생 CLI, U030에는 undo/redo가 이미 있으므로 재구축하지 않는다. 반면 전체 작업대·의미 검색·자동 DAG/큐·직원 메시지 버스·지속 인지는 해당 범위의 잔여/조건부 작업이다. 개발 채팅에서 사용 가능한 서브에이전트 도구는 이 제품의 오케스트레이션 구현으로 세지 않는다.

당시 잔여 조건(2026-11-24): U008/U047은 사용자 ChatGPT 생성 확인·PR #499의88개 현재 동일 바이트 참조 연결과 기존 실행별 기록을 원 완료 기준에 대조해 완료했다. 원래 부분33개 중31완료/2부분(U009/U039)이다. U039는 여유 휴대폰 없음에 따라 Android 에뮬레이터로 가능한 추가 검증과 실제 AP/모뎀·OEM 한계를 분리한다. U009의 현재 PC 시작 자원은 원 기준을 넘었고 native/Node 배선을 추가했지만, 새 controller의 읽기 전용 admission은 자기 상속 Job present로 거절했다(Job/Node 생성0). 실제 Job 집행·startup/controller-loss/native-block 검증 행렬·8–24시간 수용은 남아 있으며 #332 보호 조건과 장기 진입 차단을 유지한다.

2026-12-21에 U009의 장시간 합성 수용을 완료했다. 남은 실패 범위와 별도 보호 조건은 [U009 기준별 대조](#u009-기준별-대조)를 따른다. 검증 결과는 이 문서 끝의 이번 실행 기록을 따른다. 테스트 파일 링크는 대조한 회귀 정의이며 실행 통과 여부·범위는 그 기록과 구분한다. 로컬 사용량/모델 한도·초기화 조회 및 automation_update 도구가 제공되지 않아 heartbeat는 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

## 부분 구현33개 완료 관제 (#344)

2026-11-22 사용자 위임: 이 채팅의 담당자가 아래33개 항목의 구현·검증·PR 생성·충돌 해소·머지를 관제한다. 일반 구현 선택은 담당자가 판단한다. 원래 적용 내용/완료 기준을 축소하거나 합성 검증을 실제 기기·권리·운영 성공으로 바꿔 완료 처리하지 않는다. 다른 미착수/조건부55개 항목의 일괄 도입·운영 설정 변경은 이 위임에 포함하지 않는다.

동시 실행 한도는 현재 도구 기준 담당자 포함4명이다. 서브에이전트 생성 총횟수는 별도 제한 없이 완료한 슬롯을 다음 묶음에 재사용한다. 세션별 worktree/독립 의존성·운영 포트/DB 격리를 유지하며 공유 파일이 겹치면 선행 PR 머지 뒤 후속에서 충돌을 해결한다. 완료 체크는 코드·명시된 수용 기준·검증과 머지된 커밋을 확인한 뒤 갱신한다.

| 묶음 | 대상 | 진행/소유 | 통합 순서·다음 조건 |
| --- | --- | --- | --- |
| 관찰·진단 | U001/U004 | PR #348/#383/#390 머지 · 원본 기능 AC 완료 | 지원/건강도 계약과 단기 회귀를 먼저 통합. 실제 등록/기기·미측정 지표는 명시 |
| 현행 계약 | U005 | root · 이슈 #345 · PR #346 머지 완료 | main `3057258` · 코드/설정·HTTP/원격 대조 완료 |
| 배치 도구 | U029/U030 | PR #351 머지 · 완료 | 독립 배치 파일·시각 진단·프리셋/diff·탭 충돌 거부 검증 |
| 파일·검토 근거 | U013/U014/U026 | PR #360 머지 · 완료 | 관찰 PR 이후 머지. 과거 basename만으로 파일/실제 편집을 복원하지 않음 |
| 관계·작업대 | U012/U015/U016/U017/U018/U048 | PR #357/#364 머지 · U012/U015/U016/U017/U018/U048 원본 기능 AC 완료 | 관찰/근거 계약 뒤 App·모바일 공통 UI를 한 묶음으로 직렬 통합 |
| 검색·이력 | U019/U020/U021/U022/U023 | PR #361/#366 머지 · U019/U021 완료; PR #373 U022 완료; PR #376 U020 완료; PR #380/#392 U023 완료 | 파일/호출 출처 경계 유지, 검색·재생·비교/보관 삭제 반영 |
| 사용량·실행 | U024/U041 | PR #370/#367 머지 · 완료 | usage 표본 범위와 소유 실행 정책/예산 계약을 함께 대조 |
| 설정·입력 | U025/U033 | PR #372 머지 · 완료 | 관찰 어댑터 후속. 설치/해제·버전·원본 보존 검증 |
| 모바일·자원 | U031/U032/U039 | PR #382 머지 · U031/U032 완료, U039 실기 수용 잔여 | 공통 UI 통합 뒤 가벼운 보기/미니맵·성능·복귀. 실제 휴대폰 수용은 별도 근거 필요 |
| 직원 | U042 | PR #350 머지 · 완료 | 지속ID·역할/약속·버전·수동/가상/관측 출처 분리 |
| 출처·도입 | U008/U047 | PR #423/#426/#428/#429/#439/#441/#444/#445/#448/#450/#451 머지 · 현재 캡처 근거 보강 | 기존 원본/권리 unknown은 해소 근거 없이 인증하지 않음 |
| 시각·시연 | U011/U050 | PR #378 머지 · 완료 | 고정 baseline·차이 판정과 명시 시연/공유, 실제 로그와 분리 |
| 신뢰·보안 | U009/U010 | PR #389 API 회귀 통과 · PR #405 U010 dev-static 보완 완료 · U009 장시간 합성 수용 완료 | 모든 새 표면의 회귀/정보 경계. #332 실제 보호 Job과 시험 장치 수용은 별도 |

관제 기반 PR #340(`362f872`), U005 PR #346(`3057258`), 관찰 확장 PR #348(`908b575`), U042 PR #350(`672f0bb`), U029/U030 PR #351(`1b06c61`)에 이어 #356(`debd901`)/#357(`12bdd084`)/#360(`e8c78ab`)도 해당 고정 head의 CI 성공과 검토를 확인한 뒤 머지했다. PR #370(`3b1acc6`)/#372(`d7c82fc`)/#373(`4d1bd8d`)도 고정 head CI 성공·코드 검토 뒤 머지했다. PR #367(`30ad326`)도 같은 기준으로 머지했다. PR #378(`6a10fc2`)도 같은 기준으로 머지했다. PR #376(`3b5925a`)/#382(`d2dc7c2`)도 고정 head CI 성공과 검토 뒤 머지했다. PR #390(`019fb30`)은 고정 head CI 성공 후 머지했다. PR #392(`c7a877e`)도 고정 head CI 성공과 검토 후 머지했다. PR #389(`3e87173`)도 고정 head CI 성공과 경계 검토 후 머지했다. 최초 대상33개 중 완료29개(U001/U004/U005/U010/U011/U012/U013/U014/U015/U016/U017/U018/U019/U020/U021/U022/U023/U024/U025/U026/U029/U030/U031/U032/U033/U041/U042/U048/U050), 잔여4개다. U001/U004/U017은 원본 기능 AC와 코드/검증을 재대조해 완료로 정정했다. 실제 설치/시계/IME/NVDA 수용의 미확인은 별도로 보존한다. 작업 중 표시는 구현 완료·PR 머지·사용량 제한 중단의 증거가 아니다. 한도 조회/초기화·automation_update 도구가 없어 heartbeat는 사전 등록하지 못했으며 실제 한도 오류는 관측하지 않았다.

<a id="p0"></a>

## P0 · 먼저: 현재 관측 근거·지원 공백·문서 모순·기본 회귀와 보안 경계

- [x] **U001 — 공급자·실행 표면의 지원/출처 표시**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 25개 어댑터 지원 행과 PC/모바일 관측 근거, 과거 복원·새 수신·목록 메타데이터 구분이 구현돼 있다. [shared/observation-support.ts](../shared/observation-support.ts) · [src/ObservationEvidence.tsx](../src/ObservationEvidence.tsx) · [tests/observation-support.test.ts](../tests/observation-support.test.ts)
  - 완료 근거 (2026-11-22): PR #390 고정 `e5d9c8b` CI1787개/원격18개 성공·코드와 PC/390px 검토 후 `019fb30`으로 머지했다. 원본 AC의 지원표/화면 일치·unknown/부분/과거 구분,25개 어댑터 조합·최대5개 기록 버전·첫 소유 meta의 앱/CLI 선언과 모순/하위/복수 원본 unknown을 확인했다. 실제 설치/runtime 결합·등록·호환은 unverified로 남긴다. 이를 필수 숫자 채움으로 넓혔던 최초 감사 판정을 정정한다.
  - 추가 근거 (2026-11-22): PR #383 고정 head `6606108` CI1755개/원격17개 성공 뒤 main `5c9fd09`로 머지했다. 명시 제공자/최대3파일의 앞256KiB·뒤64KiB 메타데이터 검사, 값 없는 실패 사유·기록 생성기 버전 관측과 strict 로컬 파일/ctime 경계를 보강했다. 자동 home 탐색·설치/원본 귀속/runtime 결합 인증은 하지 않으며 설치/실행 인증과 이 기능의 완료 판정은 구분한다.
  - 달력 시각 보강 (2026-12-23, #335 잔여 O1): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 관측 생성기와 상세 화면이 명시 시간대·실제 달력 날짜·소수 3자리 이하의 시각만 사용한다. 2월 30일·평년 2월 29일·24시·초과 정밀도는 보정하지 않고 미확인으로 두며 유효한 미래 시각은 유지한다. 원본 사건·공개 필드·수집 범위는 바꾸지 않는다. [회귀 시험](../tests/observation-support.test.ts)

  - 적용 내용: CLI·앱·Work·Hook·로그별 지원 신호, 마지막 확인, 명시/추정/메타데이터를 표시
  - 우선 이유: 미관측을 완료·대기로 오판하는 위험부터 줄임
  - 선행 조건: 없음
  - 완료 기준: 지원표와 화면이 일치하고 unknown·부분 자료·과거 복원을 구분
  - 상세·출처: [U001](IMPROVEMENT_BACKLOG.md#u001)

- [x] **U002 — Hooks 이력·인계 누락 보완**
  - 현재 범위: 확인된 통합 공백 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: permission.requested/session.ended의 HookInbox→Store→snapshot 사건 창→재열기→History→v2 TXT/JSON 연결, 재전달 중복 억제와 v1 텍스트 호환이 구현돼 있다. 구현 커밋 `6a46742` (2026-10-31, PR #168), 이번 단위 회귀 통과. [server/history.ts](../server/history.ts) · [shared/history.ts](../shared/history.ts) · [tests/hook-history.test.ts](../tests/hook-history.test.ts)
  - 잔여 작업: 이 항목의 코드 완료 기준에 남은 작업 없음. 실제 제공자 Hook 등록·운영 배포와 외부 v2 JSON 소비자 호환은 별도이며 완료에 포함하지 않는다.

  - 적용 내용: hook source와 permission.requested/session.ended를 History DTO·필터·문구·내보내기에 연결
  - 우선 이유: 저장된 근거가 조회에서 빠지는 재현 사례가 있음
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001)
  - 완료 기준: 두 Hook의 저장→snapshot→과거조회→인계와 재시작·중복 회귀 통과
  - 상세·출처: [U002](IMPROVEMENT_BACKLOG.md#u002)

- [x] **U003 — 권한 요청의 주의 목록·알림 지원 결정/연결**
  - 현재 범위: 지원 결정 후 확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 후속 보완 [PR #612](https://github.com/Polalise/YBH_Company/pull/612) (2026-12-22, U003·U016 X2-01): 일반 입력·실패 사건의 프로젝트·세션·출처를 검증하고 소유자별로 재전달을 판별한다. [합성 회귀](../tests/attention.test.ts)에서 콜론이 포함된 서로 다른 두 사건을 양순서로 수신했을 때 새 알림 1건·보관 2건, 재로드 후 프로젝트·출처 변경과 기존 v1 중복 억제를 확인했다.
  - 구현 근거: 명시적 Claude 권한 Hook의 별도 기본 꺼짐 알림, 초기/재접속/과거/혼합 replay 억제, 호출·패킷 중복 제거와 고정 알림 내용이 구현돼 있다. 승인·거절·실행 응답을 만들지 않는다. 구현 커밋 `f16a3c5` (2026-11-01), 이번 단위 회귀 통과. [src/permission-attention.ts](../src/permission-attention.ts) · [src/attention-state.ts](../src/attention-state.ts) · [src/use-attention.ts](../src/use-attention.ts) · [tests/permission-attention.test.ts](../tests/permission-attention.test.ts)
  - 잔여 작업: 이 항목의 코드 완료 기준에 남은 작업 없음. 실제 OS 알림·소리·잠금 화면은 이번 수용 범위가 아니며 백그라운드 알림은 U040이다.

  - 적용 내용: 현재 tool input 사건과 permission Hook의 차이를 명시하고 선택적으로 목록·알림 연결
  - 우선 이유: 권한 요청 저장을 알림 지원으로 오해하기 쉬움
  - 선행 조건: [U002](IMPROVEMENT_BACKLOG.md#u002)
  - 완료 기준: 과거/replay는 조용하고 새 요청만 중복 없이 안내; 승인 응답은 발생하지 않음
  - 상세·출처: [U003](IMPROVEMENT_BACKLOG.md#u003)

- [x] **U004 — 수집 건강도·doctor·JSON 진단**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: local/Hook/Work/storage 분리, 시도·완료·성공·수신 시각, 오류·미확인 사유, JSON 보고서와 명시 입력 doctor가 있다. [shared/observer-health.mjs](../shared/observer-health.mjs) · [src/ObserverHealthPanel.tsx](../src/ObserverHealthPanel.tsx) · [scripts/observer-doctor.mjs](../scripts/observer-doctor.mjs) · [tests/observer-health.test.ts](../tests/observer-health.test.ts) · [tests/observer-health-ownership.test.ts](../tests/observer-health-ownership.test.ts)
  - 완료 근거 (2026-11-22): 원본 AC인 오류/원인/마지막 성공/미지원 노출과 no-data≠정상/0ms를 PR #348/#383의 건강도·doctor와 최신 #390 회귀/화면으로 대조했다.20개 최근 오류·완료 poll 신선도·단조시계 단계 소요·Hook 대기/Work stale/storage·복원/비복원 수신과 미확인 사유가 대응한다. 사건 latency/clockSkew는 event-clock-origin-unverified로 미측정, PID/등록·실제 제공자 생존은 limitations로 유지한다. 원래 기능 범위에 남은 코드 공백은 없으며 실제 지연/시계차를 측정 완료로 세지 않는다.
  - 추가 근거 (2026-11-22): PR #383 `5c9fd09`는 doctor의 고정 reasonCode·2MiB/5초/strict UTF8·loopback redirect 거절을 보강했다. 소유 합성 HTTP/PC/390px·원격17개·전체1738개 로컬/CI1755개는 각각의 입력 tree에 대한 근거다. 4310 실환경 doctor1회는 연결할 listener가 없어 실패했으며 재시도/운영 서버 시작을 하지 않았다. 합성 자료의 선언된12ms를 실제 시계차/지연 계측으로 세지 않는다.
  - 추가 근거 (2026-12-23, #335 잔여 O3): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 로컬 세션 수는 Codex·Claude만 세고 Work는 제외한다. 공급자 미확인 세션은 화면·보고서 JSON·doctor에서 따로 세며, 그것만 있으면 `no-data`가 아니라 `unknown`이다. 공개 v1 자료에는 새 필드를 추가하지 않았다. [tests/observer-health-ownership.test.ts](../tests/observer-health-ownership.test.ts) · [tests/observer-health.test.ts](../tests/observer-health.test.ts) · [tests/observer-health-view.test.ts](../tests/observer-health-view.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 O4): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 공개 `observer.storage`는 허용 코드·상태·UTC·안전 정수로 다시 만들고, 허용 밖 키가 하나라도 있거나 컨테이너가 잘못됐거나 코드 목록이 32개를 넘으면 전체를 보류해 건강도를 미확인으로 두고 경고하지 않는다. JSON·SSE·원격 중계·PC/모바일 경고를 합성 자료로 대조했다. [tests/storage-observation-boundary.test.ts](../tests/storage-observation-boundary.test.ts) · [tests/http.test.ts](../tests/http.test.ts) · [scripts/remote-gateway.test.mjs](../scripts/remote-gateway.test.mjs)

  - 적용 내용: 최근 수신·지연·시계차·parse/unsupported·Hook queue·PID/연결 상태·복구 범위 진단
  - 우선 이유: 화면 정지와 수집 장애를 구분할 수 있어야 함
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001)
  - 완료 기준: 오류·원인·마지막 성공·미지원이 노출되며 no-data를 정상/0ms로 표시하지 않음
  - 상세·출처: [U004](IMPROVEMENT_BACKLOG.md#u004)

- [x] **U005 — 현재 제품·로컬/원격 계약 정비**
  - 현재 범위: 문서 정비 · 상대 규모 S
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 등록 프로젝트·관찰 입력·로컬 수동 쓰기·소유 실행·원격 GET/HEAD 경계와 기능별 설정/기본값을 main9cf0956 코드에 대조했다. 건강도/백업·SSE baseline/delta/backpressure·GET 수신 순서를 반영한 PR #346이 main `3057258`에 머지됐다. 설정/HTTP/전송/백업75개·원격17개, 타입/빌드·대장/공통계약과 해당 PR CI가 통과했다. [docs/CURRENT_CONTRACT.md](CURRENT_CONTRACT.md) · [server/http.ts](../server/http.ts) · [server/index.ts](../server/index.ts) · [scripts/remote-gateway.mjs](../scripts/remote-gateway.mjs) · [scripts/check-current-contracts.mjs](../scripts/check-current-contracts.mjs)
  - 잔여 작업: 이 항목의 현행 계약 정비에 남은 작업 없음. 이후 기능 PR마다 지원/설정 표를 유지한다. 운영 활성화·실제 외부 인증·기기 수용을 문서 정비 완료로 인증하지 않는다.
  - 진행 메모 (2026-11-22, #345): CURRENT_CONTRACT를 main9cf0956 기준으로 갱신하고 기능별 설정/기본값·관찰 출처/건강도·DB 백업·SSE baseline/delta/backpressure·GET 수신 순서를 코드에 대조했다. 설정/HTTP/전송/delta/수신순서/백업75개·원격17개와 타입/빌드·대장/공통계약 검사가 통과했다. PR 머지 확인 전에는 체크를 유지한다. 로그는 별도 worktree의 output/completion-control에 보존한다.

  - 적용 내용: 확정 범위·프로젝트 등록·현재 로컬 쓰기/원격 읽기·각 기능 설정을 한 지원표로 정리
  - 우선 이유: 오래된 초기 설명이 구현 판단을 흔듦
  - 선행 조건: 없음
  - 완료 기준: 현재 코드와 핵심 표가 일치하고 과거 승인·시점은 보존
  - 상세·출처: [U005](IMPROVEMENT_BACKLOG.md#u005)
  - 진행 메모 (2026-10-31, #164): 현행 main b541145의 계약·공간 표와 A07/A09/A10 읽기 경계를 정비 중. PR #168·실제 운영·전체 출처 검증과 구분하며 완료 체크는 보류한다.

- [x] **U006 — 공유 공간·모바일의 현행 기준 통합**
  - 현재 범위: 문서 정비 · 상대 규모 S
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 공통 12방·40작업점·서버실6/다른방4 표시 상한과 모바일 Office 공유를 코드/표 검사로 확인했다. 원래 감사 대상23개 파일의 도입부·현행 링크·보존 처분을 대조해 옛 좌표/대표 좌석/3방/시안 JSON을 현행 계약과 분리했음을 확인했다. `5ae4afd` (2026-11-09, PR #334)의 문서 정비를 재사용하며 이번 경로·계약 검사와 관련 단위 회귀가 통과했다. [src/office/room-designs.json](../src/office/room-designs.json) · [src/office/layout.ts](../src/office/layout.ts) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx) · [docs/READING_CURRENT_AND_HISTORY.md](READING_CURRENT_AND_HISTORY.md) · [scripts/check-current-contracts.mjs](../scripts/check-current-contracts.mjs) · [scripts/check-doc-dispositions.mjs](../scripts/check-doc-dispositions.mjs)
  - 잔여 작업: 이 항목의 현행 기준 통합에 남은 작업 없음. 전체 시각/접점·실제 기기 수용은 U011/U087, 이후 코드 변경의 문서 유지보수는 별도다. 문서 통합 완료를 모든 공간/운영 검증 완료로 확대하지 않는다.

  - 적용 내용: 방 크기·정원·40 작업석·공통 원본·상태점·접점·12방 모바일의 기준 연결
  - 우선 이유: 옛 좌표·대표 좌석·3방 설명의 충돌 해소
  - 선행 조건: [U005](IMPROVEMENT_BACKLOG.md#u005)
  - 완료 기준: 현재 원본과 문서/INDEX가 같은 계약을 가리킴
  - 상세·출처: [U006](IMPROVEMENT_BACKLOG.md#u006)
  - 진행 메모 (2026-10-31, #164): 현행 main b541145의 계약·공간 표와 A07/A09/A10 읽기 경계를 정비 중. PR #168·실제 운영·전체 출처 검증과 구분하며 완료 체크는 보류한다.

- [x] **U007 — 연구·검증 이력과 현재 사용법 분리**
  - 현재 범위: 문서 정비 · 상대 규모 S
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: A07/A09/A10에 대응하는 원래 대상60개 파일의 도입부·자료 성격·현재/이력 진입점과 외부 처분표를 대조했다. 기능 계약은 실제 History/실행/기억/회의 코드에 연결되고, 보호 연구·심사·시안·과거 SHA/수치는 원문을 유지한다. `11eecce`·`5ae4afd` (PR #334까지)의 읽기 경계를 재사용한다. 이번 정확한 대상 포괄 검사(60개)·처분 검사 회귀와13개 출처 hash 검사가 통과했다. [docs/READING_CURRENT_AND_HISTORY.md](READING_CURRENT_AND_HISTORY.md) · [docs/DOCS_AUDIT_EVIDENCE.json](DOCS_AUDIT_EVIDENCE.json) · [scripts/check-doc-dispositions.mjs](../scripts/check-doc-dispositions.mjs) · [tests/doc-dispositions.test.mjs](../tests/doc-dispositions.test.mjs)
  - 잔여 작업: 이 항목의 읽기/보존 경계 정비에 남은 작업 없음. 외부 연구의 사실 재검증·모든 문장/캡처의 최신성 인증·실제 운영/기기 수용은 완료 범위에 넣지 않는다. 이후 추가되는 이력은 같은 시점 구분을 유지한다.

  - 적용 내용: 과거 SHA·수치·fix/ship·배포 주장·단독 브랜치 인계와 현재 계약을 분리
  - 우선 이유: 이력의 통과·가상 설계를 현재 성과로 오해하지 않게 함
  - 선행 조건: [U005](IMPROVEMENT_BACKLOG.md#u005)
  - 완료 기준: 감사 A07/A09/A10의 파일별 처분을 적용하고 연구·승인 원문 유지
  - 상세·출처: [U007](IMPROVEMENT_BACKLOG.md#u007)
  - 진행 메모 (2026-10-31, #164): 현행 main b541145의 계약·공간 표와 A07/A09/A10 읽기 경계를 정비 중. PR #168·실제 운영·전체 출처 검증과 구분하며 완료 체크는 보류한다.

- [x] **U008 — 캡처·생성 원본·에셋 출처/검증 manifest**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-23): **완료**
  - 구현 근거: 공통 sidecar·해시 검사, 실행별 staging과 여러 legacy 묶음의 제한 반입이 있다. [scripts/artifact-provenance.mjs](../scripts/artifact-provenance.mjs) · [scripts/capture-staging.mjs](../scripts/capture-staging.mjs) · [docs/ARTIFACT_PROVENANCE.md](ARTIFACT_PROVENANCE.md) · [docs/provenance/unresolved-reference-audit.json](provenance/unresolved-reference-audit.json)
  - 완료 근거 (2026-11-23): PR #499의 [현재 참조 매핑](provenance/current-source-reference-mapping.json)에서88개 선언 SHA와 보존 파일 SHA/크기·manifest/pointer/원 basename을 연결했고 관제도88개를 독립 대조했다. 사용자의 본인 ChatGPT 생성 확인을 user-attested 출처로 수용했다. proof HTML은 현재 위치/해시만 연결했다. 기존 캡처/기계 변환의 실행별 source·입출력 기록과 함께 재사용/새 실행 및 현재 원본·버전 추적을 충족한다. 옛 exec basename 발견·과거 모델/시각·전체 권리 감사로 확대하지 않으며 이전 미해결 audit는 당시 이력으로 보존한다.
  - 후속 #379 (U008/U047): [고정 산출물 쓰기 진입점](ARTIFACT_PROVENANCE.md#379-고정-산출물-쓰기-진입점)에 실행별 staging 경로와 직접 쓰기 차단을 기록했다. 차단 회귀에서 기존 이미지·영상·JSON·갤러리 바이트와 디렉터리 목록을 대조한다. 확인 가능한 원본·버전·재사용 권리 근거가 없는 신규 반입과 공개 채택은 보류한다.
  - #164 재대조: [반입·재생성과 소비자 적용 범위](ARTIFACT_PROVENANCE.md#164-반입재생성과-소비자-적용-범위). 2026-11-23 완료 판정은 당시 현재 참조 매핑과 등록 실행의 근거다. #542 이후 직접 쓰기 차단을 확인했으나 대체 반입과 원본·버전 근거가 남아 전체 추적은 **미충족**이다. U009·U021은 공통 manifest 미적용 상태이며 제외 합의 근거가 없어 #164 종료를 보류한다.
  - [#543 병합 뒤의 범위 결정](https://github.com/Polalise/YBH_Company/issues/164#issuecomment-7590870031)에 따라 U009 합성 CI 소크와 U021 논리 replay의 기본 출력은 자체 형식을 쓴다. 별도 반입에는 공통 기록을 적용한다. [full-v3·runtime-v1 격리 반입 절차](design/TOOLCHAIN.md#full-v3runtime-v1-원본-한-건의-격리-반입-164379)는 합성 자료로 검증했다. [현재 참조 매핑](provenance/current-source-reference-mapping.json)의 두 묶음 28건·2건은 사용자 생성 확인과 사본 일치까지만 확인했다. 과거 원본·생성 버전·재사용 허가 근거가 남아 신규 실물 반입과 #164·#379 종료를 보류한다.

  - PR #601의 [격리 반입 회귀](../tests/design-source-stage.test.ts)는 파일명·식별자·체크섬만 조합한 근거를 거절하고 파일명으로 끝나는 설명 문장을 마침표 유무와 무관하게 수용하는지 검사한다. 생성·허가 기록 모두에서 공백이 있는 파일명을 따옴표로 감싸거나 그대로 쓴 체크섬 행을 설명에서 제외하는지도 확인한다. 세 JSON의 중복 키, 로드한 코드와 다른 실행기나 HEAD 미추적 파일, 단일 링크·파일 식별 정보 변경의 거절 검사도 유지한다. 실물 원본과 재사용 허가 확인은 계속 보류한다.

  - 적용 내용: run/commit/시각/명령/환경/fixture/hash·공통 sidecar·재생성 덮어쓰기·원작/라이선스 연결
  - 우선 이유: 중복 캡처를 독립 실행으로 세거나 최신 자산을 덮어쓰는 위험 방지
  - 선행 조건: [U007](IMPROVEMENT_BACKLOG.md#u007)
  - 완료 기준: 동일 결과 재사용과 새 실행을 구분하고 모든 반입/재생성의 원본·버전 추적
  - #167 후속 검증 (2026-12-21, P2-3~5) — [목록 검사](../scripts/provenance-inventory.test.mjs)에서 하드링크, manifest 기록 누락·역할 불일치, 잘못된 참조 구조와 선언 해시를 거부한다. #164의 신규 반입 및 소비자 합의는 별도로 남는다.
  - 상세·출처: [U008](IMPROVEMENT_BACKLOG.md#u008)

- [ ] **U009 — 중복·역순·복구·불변 조건과 지속 시험**
  - 현재 범위: 회귀 기반 있음 · 상대 규모 M
  - 대조 판정 (2026-12-21): **부분 구현**
  - 구현 근거: 합성 공급자 복구·페이지 불변·SQLite 경합·백업과 중복/재시작 회귀가 있다. [tests/provider-history-recovery.test.ts](../tests/provider-history-recovery.test.ts) · [tests/history-page-invariants.test.ts](../tests/history-page-invariants.test.ts) · [tests/collector-sqlite-contention.test.ts](../tests/collector-sqlite-contention.test.ts) · [tests/db-backup.test.ts](../tests/db-backup.test.ts) · [native 배선·진입 검사 #503](design/PRIORITY_RELEASE.md#u009-503-native-배선과-진입-검사)
  - 추가 구현 (2026-11-25): native watchdog의 잠금 없는 STOP·arm 전 시작·flush까지 관측·생성 unknown quarantine·단일 terminal claim과 HANDLE 수명 보유를 보강했다. 별도 watchdog 실패 기록은 정상 결과와 경합해도 owner 완료를 막는다. 컴파일·순수 모델과 실제 OS 집행은 구분하며 공개 Job 실행 차단을 유지한다.
  - CI 소크 대체 증거 (2026-12-07): 소유자는 U009를 부분 종결하고 GitHub Actions Windows 러너의 합성 소크를 대체 증거로 승인했다. `U009 synthetic Windows soak`는 PR #529의 `b9d285d`와 PR #530의 `74764ff`가 반영된 `main`의 `d95bc78`에서 10:34Z~16:07Z에 실행됐다. 단일 동결 Node leaf에서 합성 Codex 10세션을 실행해 요청 기간 330분(19,800,000ms)에 도달했다. 3,882 cycle·38,820 이벤트·3,882 SSE frame·마지막 seq 38,820을 기록했다. 누락·중복·잘못된 키·역순·seq 불일치·출력 불일치는 각각 0건이었고 한도 중단 없이 정상 종료했다(exit 0). [Actions 실행 및 산출물](https://github.com/Polalise/YBH_Company/actions/runs/47801532273) · [#503 CI 소크 대체 증거](design/PRIORITY_RELEASE.md#u009-503-ci-소크-대체-증거)
    - 자원: `summary.json`의 합산 RSS 최대는 약 150MiB, 최종은 약 75MiB였다. `metrics.jsonl`의 초기 기동 구간 샘플 최대는 약 144MiB였고 이후 시간대별 샘플 중앙값은 약 66~72MiB로 평탄했다. RSS 선형 추세는 −0.64MiB/h였고 러너의 최소 가용 RAM은 약 5.2GiB였다. 이벤트 누적에 비례해 작업 디렉터리 샘플은 10.5→56.4MiB, SQLite는 약 0.8→40.6MiB로 늘었다. 합성 기록의 최종 크기는 4,882,070바이트(약 4.7MiB)였다. 번들 SHA256은 `30ca0bdf56fab7725c168d5cd89a258fd5b396755c644ca81c366f99bddfb1ce`다.
    - 한계: GitHub 작업 시간 한도 내에서 330분을 실행해 U009 8~24시간 수용에 필요한 최소 8시간에 미달했다(`longAcceptance:false`). 합성 Node leaf 실행에 보호 Job·native controller 집행은 포함되지 않았다(`actualJobAcceptance:false`). 일회용 GitHub 호스팅 러너를 사용했으며 이 PC의 C 드라이브 보호와 이 PC에서의 8~24시간 실행은 검증 범위 밖이다. 5초 cadence의 합성 부하였으며 재시작·응답 유실·DB 실패 장애 주입은 포함하지 않았다.
  - 2026-12-21 격리 VM 수용: 소유자 승인 기준 480분을 넘겨 500분을 완료했다. 5,798사이클, 무결성 오류 0건, 정상 종료를 기록했다. 장시간 결과는 측정 커밋과 측정 leaf에 귀속한다. 이후 main 통합 leaf 해시와 두 타이밍 기준은 수용 결과에 기록했다. [수용 결과](design/PRIORITY_RELEASE.md#u009-532-격리-vm-장시간-수용)
  - 잔여 작업: [격리 장애 시험](#u009-망모델-장애-합성-검증)은 통과했으나 외부 망·모델 장애의 종합 실패 행렬은 미확보다. 실제 Windows Job 집행 및 장치 보호는 #332로 추적한다. [기준별 대조](#u009-기준별-대조)

  - 적용 내용: 일반 상태/공간 참조·재시작·부분 JSONL·응답 유실·DB/망/모델 실패·10/30명·8~24시간·속성 검사
  - 우선 이유: 새 수집/실행 기능의 신뢰를 뒷받침
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 관련 단계만 격리 fixture로 측정; 실제 지표와 가상 F1/FPS/지연 목표를 구분
  - #167 후속 검증 (2026-12-21, P2-1·2, P3-1) — [실행기](../scripts/verify-p0-baseline.test.mjs)의 중첩 사본 거절·교체된 잠금 보존과 [담당 카드 삭제](../tests/execution.test.ts)의 두 오류 경로를 검증한다. #166 통합 수용과 #332 장시간 시험은 미완료다.
  - #167 추가 검증 (2026-12-21, P2·P3) — [실행기 잠금](P0_REGRESSION_SCOPE.md#실행과-판정)을 연결별 배타 트랜잭션으로 변경했다. [회귀 시험](../scripts/verify-p0-baseline.test.mjs)에서 프로세스 간 경합, 해제 직후 후속 소유권 보존, 잠금 획득·첫 쓰기 실패 뒤 즉시 재시도를 확인한다.
  - #166 조합 회귀 (2026-12-21, PR #606) — [검토 후 보강](P0_REGRESSION_SCOPE.md#pr-606-검토-후-회귀-보강)에서 수신·재개 전후의 로컬·원격 세션과 인계 순서를 대조하고 실행 계획 13파일을 고정했다. 저장 전 실패의 설명도 정정했다. 합성 회귀에 한정하며 장시간 시험은 재실행하지 않았다.
  - 상세·출처: [U009](IMPROVEMENT_BACKLOG.md#u009)

### U009 기준별 대조

| 기준 | 상태 | 근거와 범위 |
| --- | --- | --- |
| 중복·역순·불변 조건 | 충족 | 본 시험의 사이클별 키·seq 및 JSON/SSE 대조. 과거 페이지·출처 보존은 기존 [History 불변 회귀](../tests/history-page-invariants.test.ts), 세션·프로젝트 귀속과 보드 불변은 [다중 세션 회귀](../tests/multisession-observation.test.ts)로 확인한다. |
| 재시작·부분 JSONL·응답 유실 | 충족 | 격리 fixture의 저장 전 실패·저장 후 응답 유실과 미완성 UTF-8, 재시작은 [고정 seed 회복 시험](design/PRIORITY_RELEASE.md#u009-고정-seed-회복-시험의-독립-범위-2026-11-02)으로 확인한다. 이번 장시간 실행에서는 정상 지속 경로를 계측했다. |
| DB 저장 실패·회복 | 충족 | [임시 SQLite writer 경합](../tests/collector-sqlite-contention.test.ts)과 [백업 회귀](../tests/db-backup.test.ts)의 대상 범위. 물리 디스크·전원 장애 증거는 미확보 상태다. |
| 망·모델 장애의 종합 실패 행렬 | 부분 | [격리 장애 시험](#u009-망모델-장애-합성-검증)에서 단절·지연·재접속, 실행 오류·시간 초과·중단 응답 유실을 확인했다. 외부 망과 실제 모델 실패·취소의 전체 조합은 미실행이다. |
| 10/30 세션과 속성 검사 | 충족 | [10/30 합성 세션 정합성](design/PRIORITY_RELEASE.md#u009-1030-합성-세션의-실제-관제-경로-정합성)과 고정 seed 회복 조합을 각각 확인했다. 장시간 증거는 10세션이다. |
| 격리 장시간 합성 소크 | 충족 | 소유자 승인 최소 480분. 본 시험 500분, 무결성 오류 0건, 한도 중단 0건, 정상 종료. [수용 결과](design/PRIORITY_RELEASE.md#u009-532-격리-vm-장시간-수용) |
| 실제 지표와 가상 F1/FPS/지연 목표 구분 | 충족 | 관측한 RSS·sample·COMMIT 지연을 합성 시험 수치로 기록한다. 제품의 F1·FPS·운영 지연 목표 충족 여부는 미판정이다. |
| Windows Job 집행·장치 보호 및 native 장애 행렬 | 별도 | [#332](https://github.com/Polalise/YBH_Company/issues/332). startup/controller-loss/native-block, 실제 Job의 CPU·commit·I/O 집행과 공개 native 실행 조건을 계속 추적한다. |
| 모바일 잠금·통신망 전환·실기 수용 | 별도 | [U039](IMPROVEMENT_BACKLOG.md#u039)에서 추적한다. |

#### U009 망·모델 장애 합성 검증

2026-12-21 기준 [원 대장](IMPROVEMENT_BACKLOG.md#u009)과 [원 연구 §12.3~4, §15.1](YBH_Company_Integrated_Research_2026-10-28.md)에서 망 단절·재접속, 응답 유실, 모델 오류와 중복 실행·종료 역행 방지를 대조했다. 지연과 시간 초과·취소는 [SSE 계약](CURRENT_CONTRACT.md)과 [소유 실행 계약](design/OWNED_EXECUTION.md)의 경계로 나눴다. 이전 열은 `141a4f7`의 해당 회귀 범위이며, 이번 판정의 충족은 각 행의 격리 조건에 한정한다.

| 기준 | 이전 | 이번 판정 | 실행 근거와 한계 |
| --- | --- | --- | --- |
| 전송 도중 단절·재접속 | 충족 | 충족 | [로컬 중계에서 delta 절단](../tests/sse-connection-reset.test.ts) 후 [HTTP 처리기](../server/http.ts)가 완성된 ID 1부터 사건 2·3을 재전달하고 전체 상태 3과 다음 delta 4를 보냈다. [503 주입](../tests/collector-http-reconnect.test.ts)은 합성 Codex·Claude × identity·gzip·br 6조합에서 수집·재시작, 로컬 커서와 중계 전체 상태 복구를 확인했다. 브라우저 자동 재접속은 미실행이다. |
| 지연·역순·정지 | 부분 | 충족 | 기존 [늦은 조회 무효화](../tests/snapshot-order.test.ts)와 [delta 복원](../tests/snapshot-delta.test.ts)에 [모의 전송](../tests/sse-client.test.ts)을 추가했다. [SseClient](../server/sse-client.ts)는 4,999ms 뒤 진행하면 최신 10까지 반영하고, 5,000ms 무진행이면 연결을 닫았다. 늦은 쓰기 콜백은 무효이며 새 baseline 12에만 delta 13을 적용했다. |
| 중계 응답 기한 | 없음 | 충족 | [중계기](../scripts/remote-gateway.mjs)의 [루프백 시험](../scripts/remote-gateway.test.mjs)에서 JSON·첫 SSE × 헤더 전·본문 도중 정지 4조합을 검사했다. 각 요청의 `AbortSignal.timeout` 인수는 500ms였다. 신호 발동 시점까지 상류 연결은 열려 있고 응답은 미완료였다. 이후 연결 종료, 503·no-store, 부분 본문 비노출, 상류 요청 1회와 다음 명시 조회 회복을 확인했다. |
| 저장 뒤 응답 유실 | 충족 | 충족 | [수동 보드](../tests/board-response-recovery.test.ts)의 완료·되돌림 × reset·부분 본문 4조합에서 [보드 저장](../server/board.ts) 후 이전 revision 재요청은 재시작 전후 409였다. 외부 쓰기 멱등성은 미판정이다. |
| 턴 시작 지연·모델 실패 | 부분 | 충족 | [소유 실행](../server/execution.ts)은 시작 요청 전 사건과 ID 누락·빈 문자열·공백 알림을 무시한다. [모의 드라이버](../tests/execution.test.ts)에서 먼저 받은 본문·명령 결과·종료 상태는 시작 응답 ID가 일치할 때까지 보류했다. 불일치·무효 응답이면 폐기하고 해당 턴의 실패와 명령 실패를 구분했다. [회의 회귀](../tests/meetings.test.ts)도 실행했다. |
| 준비 시간 초과·시작 거절·응답 유실 | 부분 | 충족 | 같은 실행 시험에서 가짜 시계로 준비 14,999→15,000ms, 시작 거절, `turn/started` 뒤 시작 응답 유실을 검사했다. 실행은 실패로 끝나고 공급자 종료 상태는 미확인이다. 재요청·늦은 완료에도 시작은 최대 1회였다. 15초 뒤 RPC 거절은 주입했고 [실제 드라이버](../server/codex-driver.ts)의 타이머·프로세스는 미실행이다. |
| 실행 기한·중단 확인 유실 | 부분 | 충족 | 기존 기한·중단 확인 시험에 120초 기한의 interrupt 거절과 중복 취소를 추가했다. 1초 유예 중 실패·중단·완료 이벤트와 이벤트 없음 4경우에서 각각 failed·interrupted·completed·stopped였다. 중단 요청과 정리는 각 1회, 카드 상태는 pending이며 뒤늦은 종료 이벤트로 결과가 바뀌지 않았다. |
| 외부 망·공급자 장애 조합 | 없음 | 미실행 | 실제 망 차단·외부 모델 실행·취소와 지속 부하 중 복합 장애는 측정하지 않았다. [기존 500분 시험](design/PRIORITY_RELEASE.md#u009-532-격리-vm-장시간-수용)은 정상 지속 경로다. 이번 가짜 시계와 시험 기한은 실제 F1·FPS·운영 지연 실측값이 아니다. |

최초 검증(`42a585d`)에서는 위 TypeScript 8파일 81건과 중계기 20건을 Node 24에서 `node --import tsx --test --test-concurrency=1`로 직렬 실행해 모두 통과했다. 임시 fixture 경로만 별도로 지정했다. 수정 전 시작 요청보다 먼저 도착한 종료 사건으로 시작 횟수가 0회여서 시험이 실패했고 수정 후 1회였다. SSE 한도를 5,000ms에서 4,999ms로 변조하면 조기 종료 단언이 실패했고 원복 후 통과했다.

**PR #607 검토 후 수정과 회귀**

- P1 실행 ID. 알림 A와 본문이 먼저 오고 시작 응답이 B·공백·ID 누락인 경우, 종료 알림까지 먼저 오면 3건이 잘못 완료됐고 종료 알림이 없으면 3건이 실패 뒤에도 본문·해시를 노출했다. 수정 후 6건 모두 실패 처리하고 본문 조회·해시·명령 결과·종료 상태를 남기지 않았다. 정상 ID는 응답 우선과 알림 우선 모두 1회 완료했다.
- P3 중계 기한. 100ms로 고정한 변조가 기존 20건을 통과했다. 보강 후 네 경로 모두 인수 불일치로 실패했고 원복 후 신호 발동 전후 순서까지 통과했다.
- P3 알림 ID. 문자열 길이만 확인하는 구판으로 돌려도 기존 U009 실행 시험 10건이 통과했다. 공백과 탭만 있는 시작·본문·종료 알림을 주입하자 구판에서 정상 턴이 실패했다. 현행 검사에서는 정상 턴을 유지하고 잘못된 본문과 종료를 반영하지 않았다.

수정 후 같은 방식으로 TypeScript 8파일 89건과 중계기 23건이 모두 통과했다. 외부 망과 실제 모델 장애 조합은 미실행으로 남아 있어 U009 부분 판정과 별도 수용 범위를 유지한다.

- [x] **U010 — 정보 최소화·인증·정책·감사 경계 유지**
  - 현재 범위: 기반 있음·범위별 강화 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 관찰/건강도 allowlist·원문 canary, 로컬 Origin/intent·원격 읽기 전용·실행 차단 경계가 있다. [shared/observation-boundary.mjs](../shared/observation-boundary.mjs) · [server/http.ts](../server/http.ts) · [scripts/remote-gateway.mjs](../scripts/remote-gateway.mjs) · [tests/observation-boundary.test.ts](../tests/observation-boundary.test.ts) · [tests/http.test.ts](../tests/http.test.ts)
  - 1차 통합 검증 (2026-11-22): PR #389 고정 head `68d5d79`의 CI 성공(11분30초)·코드 검토 후 `3e87173`으로 머지했다. 로컬전체1824개/원격18개·타입/production build와 실제11개 수동 API 브라우저 검증이 근거다. 모든 수동 JSON 경로의 단일 Content-Type·UTF8/상한·Origin/intent, Project 공개 DTO allowlist·기본 진단 원문 차단, 로컬 Git 경로/정규 linked checkout·등록/역방향 연결, 시작 실패와 정상 종료를 확인했다. prompt/비공개 추론/비밀 기본 수집 금지·외부 쓰기/보관/삭제 해당 회귀 범위에서 확인했다. 모든 문자열의 비밀 탐지·실제 외부 로그인·디스크 물리 소거를 인증하지 않는다.
  - 진행 메모 (2026-11-22, #355): apply CLI의 실제 linked worktree 등록/primary 거부·오염된 GIT 환경 격리·필터 없는 HEAD blob 소스 대조를 보완했다. 임시 Git 저장소/환경 주입 등 새5개와 기존 배치 회귀를 합친19개가 통과했다. 기존 Git2.38 Windows의 null 경로 차이를 로컬 확인 후 고쳤으며 실패/최종 로그를 보존한다. 이 당시 하위 보완과 이후 PR #389의 통합 완료 판정을 구분한다.

  - 완료 복구 근거 (2026-11-22): 개발 정적 canary 발견 후 완료를 재개했던 경계를 PR #405에서 보완했다. 고정 `10a802e`의 CI 및 로컬전체1848개/원격18개·관련32개·실제7진입점 검증 후 `a7ff8c1`로 머지했다. Office/독립 Vite·production·원격 요청의 경로/별칭/연결 경계를 확인했으며 실제 운영 비밀 노출 조사·전체 문자열 비밀 탐지·물리 소거의 완료는 아니다. [server/dev-static-boundary.ts](../server/dev-static-boundary.ts) · [tests/dev-static-boundary.test.ts](../tests/dev-static-boundary.test.ts)
  - 적용 내용: 비신뢰 로그/메시지/기억·비밀 저장 분리(필요 시 Secret Manager)·허용 경로·localhost·원격 인증/암호화·보존/삭제
  - 우선 이유: 모든 후속 데이터·공유·실행의 공통 조건
  - 선행 조건: 없음
  - 완료 기준: prompt/비공개 추론/비밀 기본 수집 금지·외부 쓰기 경계·정보 삭제·권한 우회 회귀
  - 상세·출처: [U010](IMPROVEMENT_BACKLOG.md#u010)


<a id="p1"></a>

## P1 · 다음: 기존 데이터로 관제·결과 검토·검색 효용 개선
  - 판정 정정 (2026-11-22): 추가 격리 검증에서 제품 HTTP handler에 Vite 기본 개발 middleware를 연결한 가짜 config/projects.json·config/execution.local.json·.office/private-canary.json GET이200과 합성 비밀값을 반환했다. 실제 vite.config.ts에 이 경로의 fs deny가 없음을 코드 대조했다. 이전 API/snapshot 정제와 별개인 dev-static 경계 공백으로 전체 완료 판정을 철회한다. 운영 파일·실제 자격 증명·4310/4311·운영 DB는 읽거나 변경하지 않았다. 개발/정적 파일·중계 경로와 encoding/@fs/alias 우회 회귀를 우선 보완한다.

- [x] **U011 — 고정 환경 시각 회귀와 의미 검사 결합**
  - 현재 범위: 기반 있음·보강 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #378 (`6a10fc2`)에서 고정 Windows/Chromium157·폰트 SHA/측정·DPR2·PC/모바일·UTC controlled clock, clean browser build 입력/최종 파일 SHA, 새 UUID staging19사례·직접 검토 packet·배타 baseline 승인·정확 RGBA 차이 보고를 구현했다. [시각 회귀 계약](design/VISUAL_REGRESSION.md) · [기준 v1](../tests/visual-baselines/windows-chromium157-v1/baseline.json) · [수용 요약](../tests/visual-acceptance/windows-chromium157-v1.json) · [scripts/visual-regression.mjs](../scripts/visual-regression.mjs)
  - 잔여 작업: 고정 환경 회귀 기능의 잔여 구현 없음. 실제 배치 작업점38/대기12·정의40 중4인 제한 밖2곳과16종 표식을 구분한다. 모든 종×자세×방향/연속 프레임·실기기/권리는 인증하지 않는다. 환경 불일치는 통과가 아니며 기존 기준 덮어쓰기 옵션은 없다.
  - 완료 검증 (2026-11-22): 고정 head `9eac9ee` CI 성공, 최신 main 합집합 전체1712개·원격17개·타입/빌드·문서892개/2310링크를 통과했다. 직접 검토한19개 기준을 별도2회 재캡처해 모두0픽셀 차이/기준 불변을 확인했다. 동작200/800ms의14,375픽셀 차이도 직접 판정했다. PC1440/390px 시연12방/JSON/압축/끊김/민감 query 배제는 API0/pageerror0/overflow0이다.

  - 적용 내용: OS·브라우저·폰트·DPR·시각을 고정한 screenshot diff와 접점/경로 회귀
  - 우선 이유: 현 Canvas 품질을 지키며 후속 UI 변경을 싸게 검증
  - 선행 조건: [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 차이 이미지 수동 판정·fixture 고정; baseline 자동 덮어쓰기로 실패를 숨기지 않음
  - 상세·출처: [U011](IMPROVEMENT_BACKLOG.md#u011)

- [x] **U012 — 부모·자식·팀 관계 탐색**
  - 현재 범위: 기반 있음·확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 같은 프로젝트/공급자의 받은 관계 최대5000개 전체 트리·동일 부모 cluster/색·검색·목록 밖 부모 ID/미관측·중복/순환 거부를 구현했다. [src/relation-explorer.ts](../src/relation-explorer.ts) · [tests/relation-explorer.test.ts](../tests/relation-explorer.test.ts)
  - 완료/수용 근거: PR #364 main `5bffa38e5692dc84832f0313e0ae61c70d120f2b`. 전체1585 후 최종 관련60/scene13·원격17·타입/빌드·PC/390px 65관계/깊은 자식·exact-head CI 통과. 팀/일회 자식·수명 신호 부재는 미확인으로 분리하고 목록 밖 부모를 실제 위임/완료로 승격하지 않는다. 전체 원본 이력의 새 부모 조회 API와 실물 기기 수용은 하지 않았다.

  - 적용 내용: parent ID 트리/선/클러스터·자식 수명·일회 자식과 팀원·동일 색·누락 부모 표시
  - 우선 이유: 이미 있는 관계 정보를 바로 관제 효용으로 전환
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001)
  - 완료 기준: 동명이인·역순·목록 밖 부모·팀/자식 차이가 정확; 자식 성공을 부모 완료로 승격하지 않음
  - 상세·출처: [U012](IMPROVEMENT_BACKLOG.md#u012)

- [x] **U013 — 작업–파일–버전–검증–PR 근거 연결**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 파일/checkout 물리 ID·SHA256/HEAD blob·동일 commit 검사/CI 위치·PR diff 연결을 구현했다. [server/task-evidence.ts](../server/task-evidence.ts) · [tests/task-evidence.test.ts](../tests/task-evidence.test.ts)
  - 완료/수용 근거: PR #360 main `e8c78ab2fd77a775164ed0093b4d08986c0509c3`. 전체1564·관련19/자원5·원격17·타입/빌드·PC1440/mobile390 합성 수용 및 exact-head CI 통과. 새 commit/파일/카드 drift는 미확인으로 되돌린다. 수동 완료/외부 검사·필수 검사 전체 인증을 분리한다.
  - 추가 근거 (2026-12-23, #335 잔여 F4): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 확인한 파일 하나를 골라 로컬 단일 공통 조상→head의 변경 줄 번호와 고정 commit 줄 링크를 본다. 32 KiB·1,500줄·50구간 안의 일반 UTF-8 파일만 계산하고 dirty·untracked·얕은 이력·복수 공통 조상은 보류한다. 추가 GitHub 조회·자동 fetch·파일 본문 반환과 저장은 없다. [server/task-file-diff.ts](../server/task-file-diff.ts) · [tests/task-file-diff.test.ts](../tests/task-file-diff.test.ts) · [tests/task-file-diff-browser.test.ts](../tests/task-file-diff-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 F6): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 확인한 HEAD와 같은 파일에 최신 단일 verified head·같은 suite commit·대소문자까지 같은 경로·실제 줄 안의 검사 주석 위치만 파일당 최대 20개 연결한다. 기존 GitHub 조회에 checkSuite commit 1필드만 더했고 주기·상한은 그대로다. suite commit은 서버 안에서만 대조한다. [shared/file-check-annotations.ts](../shared/file-check-annotations.ts) · [tests/file-check-annotations.test.ts](../tests/file-check-annotations.test.ts)

  - 적용 내용: 정규 경로·checkout/common Git directory·artifact/hash/commit·현재 PR head·CI annotations와 diff 왕복
  - 우선 이유: 새 기능보다 결과 검토의 신뢰도를 높임
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 새 commit 뒤 옛 CI를 최신 성공으로 쓰지 않고 수동 완료와 외부 근거 분리
  - 상세·출처: [U013](IMPROVEMENT_BACKLOG.md#u013)

- [x] **U014 — 동일 파일 작업 겹침 안내**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 기본-off OFFICE_FILE_WORK의 수신 시점 물리 ID·checkout·사건 binding과 보관 도구 시작/종료 구간으로 제한 advisory를 구현했다. [server/file-work.ts](../server/file-work.ts) · [shared/file-work.ts](../shared/file-work.ts) · [tests/file-work.test.ts](../tests/file-work.test.ts)
  - 선택 보관 보강 (PR #608, F1·F2): 저장소별 ID를 켠 경우 중첩 저장소·다른 checkout의 대상을 제외하고, 다른 세션과 저장 키가 겹치면 검증된 v2 근거를 최종 키에 묶는다. [합성 회귀](../tests/recorded-file-identity.test.ts)에서 일반·linked checkout과 두 세션의 지문을 확인한다.
  - 완료/수용 근거: PR #360 main `e8c78ab`. 동일 파일명/다른 checkout·행 이식/과거 복원·기한 초과·입력2000/비교10000/출력100 상한 회귀 통과. 기록상 구간과 수동 선언을 구분하며 실제 쓰기/충돌·잠금·소유권·자동 중단으로 승격하지 않는다.

  - 적용 내용: 정규 파일 ID와 최근 작업 구간으로 가능한 충돌을 안내
  - 우선 이유: 여러 세션의 변경 충돌을 미리 파악
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 같은 파일명/다른 checkout을 구분하고 advisory를 잠금·소유권·자동 중단으로 쓰지 않음
  - 상세·출처: [U014](IMPROVEMENT_BACKLOG.md#u014)

- [x] **U015 — 세션 인스펙터·통합 작업대·화이트보드**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 공통5영역 세션 작업대와 중앙 현재목록 진입에서 문맥·시간·도구/진행·관계·수동 카드/결과·관측/이력을 연결했다. [src/SessionWorkbench.tsx](../src/SessionWorkbench.tsx) · [src/ProjectWorkbench.tsx](../src/ProjectWorkbench.tsx)
  - 완료/수용 근거: PR #364 main `5bffa38e`. PC/390px 같은 세션·진행/완료 카드 왕복·이력 조건 준비만·Codex/Claude/Work 전환·상태/초안 불변·자동 HTTP쓰기0·pageerror0 및 exact-head CI 통과. Work 문맥/가용성 미관측·부분 자료는 명시하며 실제 IME/NVDA/물리 기기 수용은 별도 미검증이다.
  - [PR #610](https://github.com/Polalise/YBH_Company/pull/610) 수정 검증(2026-12-21). R1은 서버가 보존한 결합 이모지와 잘린 이름 끝의 공백을 표시·검색에 유지한다. R2는 최신 작업과 모바일 활동을 소수점 아래 9자리까지 비교하며 PC 타임라인은 받은 순서를 유지한다. [회귀 시험](../tests/session-events.test.ts)과 합성 Edge 화면(PC 1440px·모바일 390px)에서 Codex·Claude 직원의 대상 검색, 후속 최신 작업, 수신 순서와 시차가 다른 사건을 확인했다.
  - 추가 근거 (2026-12-23, #335 잔여 P8, U020 공통): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 세션 작업대의 **받은 호출 ID 찾기**는 받은 도구 기록 전체에서 대소문자·공백까지 같은 ID를 찾아 복원 분류별 묶음과 개별 기록 10행을 따로 보여 준다. 권한 요청은 제외 건수만 표시하고, 새 사건에는 입력을 유지하며 세션·프로젝트·공급자·자료 범위가 바뀌면 비운다. 공개 필드는 바꾸지 않았다. [tests/session-call-lookup.test.ts](../tests/session-call-lookup.test.ts) · [tests/call-lookup-browser.test.ts](../tests/call-lookup-browser.test.ts)

  - 적용 내용: 모델/브랜치/작업/파일/시간/도구/자식·부분자료·공개 진행을 상세와 중앙 보드에 연결
  - 우선 이유: 사무실에서 실제 근거까지 이동하는 비용 감소
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U012](IMPROVEMENT_BACKLOG.md#u012)
  - 완료 기준: PC·모바일이 같은 세션/근거를 열고 불완전·미관측 값을 명시
  - 상세·출처: [U015](IMPROVEMENT_BACKLOG.md#u015)

- [x] **U016 — 다음 주의 사건 이동·선택 포커스**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 기존 사건 N/P·목록·카메라를 재사용하고 명시적 열기 요청에만 최대2frame의 근거 초점을 적용했다. [src/attention-focus.ts](../src/attention-focus.ts) · [tests/attention-focus.test.ts](../tests/attention-focus.test.ts)
  - 완료/수용 근거: PR #357 main `12bdd0840102c9286651b7f3b4e3f5dbb3b7956f`. 전체1556·관련95·원격17·빌드·PC/390px 키보드/터치·과거 알림 억제·화면전환/사용자 초점 보존과 exact-head CI 통과. 실제 IME/NVDA/실물 기기 수용은 별도 미검증이며 통과로 기록하지 않는다.

  - 적용 내용: 입력 요청·오류 신호에서 N/P·목록 이동·선택 카메라/알림·최근 사건 요약
  - 우선 이유: 여러 프로젝트에서 사용자가 필요한 순간을 찾기 쉽게 함
  - 선행 조건: [U003](IMPROVEMENT_BACKLOG.md#u003) · [U015](IMPROVEMENT_BACKLOG.md#u015)
  - 완료 기준: 키보드·터치로 같은 사건 이동, 과거 알림 억제·사용자 포커스 보존
  - 상세·출처: [U016](IMPROVEMENT_BACKLOG.md#u016)

- [x] **U017 — 명령 팔레트·키보드·접근성**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: Ctrl/Cmd+K 팔레트와 고정 5개 초점 동작 검색·프로젝트/세션/작업 빠른 찾기가 있다. [src/CommandPalette.tsx](../src/CommandPalette.tsx) · [src/navigation-action-search.ts](../src/navigation-action-search.ts) · [src/NavigationHelp.tsx](../src/NavigationHelp.tsx) · [tests/command-palette.test.ts](../tests/command-palette.test.ts)
  - 완료 근거 (2026-11-22): 원본 scope/AC의 프로젝트/세션 검색·5개 탐색 도움·초점/레이블·reduced motion·장면 밖 상태 정보와 주요 keyboard/touch 동작을 PR #357/#364 및 최신 #390 전체회귀로 대조했다. 실제 격리 PC/mobile 브라우저에서 팔레트·주의 초점·5개 작업대 영역·관계/카드 왕복·조회 쓰기0과 DOM 상태 접근을 검증했다. 실제 IME/NVDA/물리 기기는 별도 미확인이고 원본 AC에 없는 필수 조건으로 넓혔던 최초 감사 판정을 정정한다.
  - 실환경 수용 시도 (2026-11-22, #384): 한국어 입력 구성과 서명/해시 검증한 portable NVDA를 소유 임시 경로에 준비했다. 최종 전용 브라우저의 parent/profile/CDP/실행 이미지 검사는 통과했으나 실제 전경 창의 소유 확인을 통과하지 못해 입력 전에 중단했다. 실제 키/IME 조합/NVDA 실행은0이며 모든 소유 브라우저/서버를 종료했다. 추가 launch·강제 focus를 중지하고 브라우저 합성 검사로 대체하지 않았다.

  - 적용 내용: 프로젝트/세션 검색·단축키 도움·초점·레이블·reduced motion·화면 정보 접근
  - 우선 이유: 큰 장면을 계속 탐색하는 수고를 줄임
  - 선행 조건: [U015](IMPROVEMENT_BACKLOG.md#u015)
  - 완료 기준: 주요 관제 동작을 키보드/터치로 수행하고 장면만 보지 않아도 상태 확인
  - 상세·출처: [U017](IMPROVEMENT_BACKLOG.md#u017)

- [x] **U018 — 프로젝트/머신 범위·구역·즐겨찾기**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: common Git directory 묶음을 유지하고 origin/workspace/자료세대별 지속 핀·세션 북마크·개인 이름/색·기록상 checkout 구역을 구현했다. [src/project-favorites.ts](../src/project-favorites.ts) · [tests/project-favorites.test.ts](../tests/project-favorites.test.ts)
  - 완료/수용 근거: PR #357 main `12bdd084`. PC/390px 재로딩·세대 교체·손상/차단 저장·필터/북마크 이동 수용과 CI 통과. 원래 ID/이름을 보존하며 다른 origin/범위를 이름으로 합치지 않는다. 자료세대는 머신 인증이 아니며 U037의 다중 호스트/장치 동기화와 구분한다.

  - 적용 내용: 저장소별 층·cwd 구역·프로젝트 칸막이·개인 자리·핀·북마크·지속 이름/색
  - 우선 이유: 이미 있는 프로젝트/직원 정체성을 탐색에 활용
  - 선행 조건: [U012](IMPROVEMENT_BACKLOG.md#u012)
  - 완료 기준: worktree는 같은 프로젝트로 묶고 다른 호스트/프로젝트는 이름만으로 합치지 않음
  - 상세·출처: [U018](IMPROVEMENT_BACKLOG.md#u018)

- [x] **U019 — docs·노트·허용 이력의 출처 검색**
  - 현재 범위: 노트 검색만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 별도 본문 허용5문서의 제목/태그/경로/절/본문·수동 노트·정제 History를 로컬 API/UI에서 검색하고 hash 재검증 후 명시 원문을 연다. [server/history-workbench.ts](../server/history-workbench.ts) · [scripts/doc-search.mjs](../scripts/doc-search.mjs) · [tests/history-workbench.test.ts](../tests/history-workbench.test.ts)
  - 완료/수용 근거: PR #361 main `bcb5cbde790a1bacb8c4f658cdceb00738247230`. 전체1570 이후 최신 통합 관련237/스크립트34·타입/빌드·PC/mobile·지연응답 폐기·exact-head CI 통과. 명시 allowlist/미제공/제외·상한/부분 범위를 표시하며 전체 홈/미허용 문서·비공개 추론을 자동 편입하지 않는다. 문서/노트/History 수정·삭제/자료 세대 후 이전 검색을 폐기한다.

  - 적용 내용: 대장 태그/제목/절/본문·발췌·원문·프로젝트 필터와 검색 API
  - 우선 이유: 자료를 다시 찾는 반복 비용이 큼; 모델 없이 시작 가능
  - 선행 조건: [U005](IMPROVEMENT_BACKLOG.md#u005) · [U007](IMPROVEMENT_BACKLOG.md#u007)
  - 완료 기준: 파일 추가/수정/삭제·현재/연구 구분·짧은 한글·근거 경로·허용 범위 평가
  - 상세·출처: [U019](IMPROVEMENT_BACKLOG.md#u019)

- [x] **U020 — 도구 호출·결과·턴·부분 자료 정합성**
  - 현재 범위: 기반 있음·보강 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 턴 ID 경계·호출/결과 보관 대응 CLI와 공급자 복구·시각/ID 손상 회귀가 있다. [server/normalize.ts](../server/normalize.ts) · [server/recorded-tool-pairs.ts](../server/recorded-tool-pairs.ts) · [src/progress-state.ts](../src/progress-state.ts) · [tests/provider-history-recovery.test.ts](../tests/provider-history-recovery.test.ts) · [tests/recorded-tool-pairs.test.ts](../tests/recorded-tool-pairs.test.ts)
  - 완료 판정 (2026-11-22): PR #376, 고정 head `b63daf0`의 CI 성공과 전체1714개 통과·타입/빌드·PC/390px 실제 브라우저 대조 뒤 main `3b5925a`로 머지했다. 최초 대조의 잔여 작업을 보강했다. 공개 응답·턴·호출/결과의 누락/역순/중복·잘림과 프로세스/연결 차이를 공통 표시하고, 같은 ID의 다른 프로젝트 자료와 meta/복사·모순 역할을 제외한다. 대입/분해/별칭 명령의 도구 오분류도 교정했다. 보관 대응은 실제 현재 실행 완전성이나 비공개 추론의 인증이 아니다.
  - 표시 경계 보강 (2026-12-23, #335 잔여 P6): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 선택 상세의 공개 요약은 Codex의 공개 진행·제공된 추론 요약과 Claude의 공개 진행만 표시한다. 다른 종류, 손상된 본문·잘림 표식, 유니코드 2,000자 초과는 본문 없이 제외 건수만 알린다. 손상된 시각·파일·byte·복원 표식은 미확인으로 두고, 시각 미확인 요약은 확인된 요약 뒤에 수신 순번으로 정렬한다. 받은 사건이 10,000건을 넘거나 목록이 손상되면 빈 목록이 아니라 미확인으로 표시한다. 수집·저장·공개 필드는 바꾸지 않으며 비공개 추론을 수집하지 않는다. [회귀 시험](../tests/progress-view-boundary.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 H5): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. **불러온 호출 ID 찾기**는 불러온 최대 500건 전체에서 정확히 같은 ID의 요청·결과·권한 수를 따로 세고 10건씩 펼치거나 접는다. 원래 위치의 1건만 기존 100건 가드로 추가 선택하며, 목록이 바뀌면 펼침을 초기화한다. 다른 세션 기록을 짝짓지 않는다. [tests/history-call-lookup.test.ts](../tests/history-call-lookup.test.ts) · [tests/call-lookup-browser.test.ts](../tests/call-lookup-browser.test.ts)

  - 적용 내용: 늦은 결과 결합·공개 응답/진행 묶기·호출 ID·불완전/잘림 배지·출처 보존
  - 우선 이유: 재생·분석 전에 사건 연결 정확성이 필요
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U002](IMPROVEMENT_BACKLOG.md#u002)
  - 완료 기준: 중복·누락·순서 역전·프로세스 생존/연결 차이를 설명하고 비공개 추론 새 수집 없음
  - 상세·출처: [U020](IMPROVEMENT_BACKLOG.md#u020)

- [x] **U021 — 읽기 전용 사건 재생·되감기·내보내기**
  - 현재 범위: 이력 조회만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 버전/기간/digest/부분 표식을 유지한 저장순번 타임라인·되감기/고정 간격·JSON/TXT/MD/CSV/HTML·PNG/GIF 내보내기를 구현했다. [src/HistoryWorkbenchPanel.tsx](../src/HistoryWorkbenchPanel.tsx) · [src/history-replay-image.ts](../src/history-replay-image.ts) · [tests/history-replay-image.test.ts](../tests/history-replay-image.test.ts)
  - 완료/수용 근거: PR #361 `bcb5cbde` + #366 main `97b5a0148db29c103d900697e29a8aa5689d1959`. 전체1626 이후 최신 통합 관련33·타입/빌드·PC/mobile 7형식/취소/세션 변경 폐기·PNG/GIF 실제 전체 디코드·exact-head CI 통과. 이미지640×360/32표본/32초/10MiB·부분 초기 미확인·도구 재실행 없음. 실제 Office 과거 화면·사건 시간 간격·실행/시계차를 인증하지 않는다.
  - 추가 근거 (2026-12-23, #335 잔여 H2): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. **현재 표시된 근거 모두 선택**은 화면에 보이는 미선택 근거만 기존 순서 뒤에 붙인다. 총 100건을 넘거나 받은 목록과 ID가 다르면 하나도 추가하지 않고, 확인 취소는 아무것도 바꾸지 않는다. [tests/history-visible-selection.test.ts](../tests/history-visible-selection.test.ts) · [tests/history-selection-browser.test.ts](../tests/history-selection-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 H3, U023 공통): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. **선택 근거 모두 해제**는 편집한 초안이나 열린 고정 검토가 있으면 확인 후 지우고 조회 결과·검색·필터를 유지한다. 늦은 복사 응답이 해제 안내를 덮지 않으며 취소·초점·재선택을 확인했다. [tests/history-clear-selection.test.ts](../tests/history-clear-selection.test.ts) · [tests/history-selection-browser.test.ts](../tests/history-selection-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 H6): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 인계 미리보기 전체를 본문의 백틱보다 긴 코드 블록에 그대로 담아 Markdown으로 수동 저장한다. 최종 UTF-8 1 MiB를 넘으면 자르지 않고 거절하며, 자료 버전이나 조건이 바뀌면 기존 TXT·JSON처럼 보류한다. 자동 저장·게시는 없다. [tests/handoff-export.test.ts](../tests/handoff-export.test.ts) · [tests/history-clear-view-browser.test.ts](../tests/history-clear-view-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 H7): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 고정 검토 사본에서 현재 근거와 프로젝트·세션 ID가 모두 같은 앞뒤 근거로만 끝에서 돌지 않고 이동한다. 비Hook 출처가 하나가 아니면 보류하며 실제 세션 동일성은 인증하지 않는다. [tests/history-review-groups.test.ts](../tests/history-review-groups.test.ts) · [tests/history-review-groups-browser.test.ts](../tests/history-review-groups-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 H8): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 선택 사본만 출처·복원·세션 이력 일부 표식별로 세고 각 합을 선택 건수와 맞춘다. 사본의 형식·순서·중복·표식이 손상되면 건수를 모두 숨기고 선택 편향을 함께 표시한다. [tests/history-review-groups.test.ts](../tests/history-review-groups.test.ts) · [tests/history-review-groups-browser.test.ts](../tests/history-review-groups-browser.test.ts)

  - 적용 내용: 같은 투영 계약으로 타임라인 재생·시간 압축·PNG/GIF/JSON/Markdown/CSV/HTML 범위별 export
  - 우선 이유: 사후 검토·재현·인계에 재사용 가능
  - 선행 조건: [U020](IMPROVEMENT_BACKLOG.md#u020) · [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 도구 재실행 없이 동일 논리 상태 재현; 민감 정보 제거·부분 이력·기간/버전 명시
  - 상세·출처: [U021](IMPROVEMENT_BACKLOG.md#u021)

- [x] **U022 — 오류 복구·세션 비교·변경 집중도 분석**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - U020 연계 보강 (PR #602, #374): 수집 세대가 손상되거나 충돌한 호출의 결과가 같은 턴에서 다른 호출의 실패를 지우지 않도록 수정했다. [회귀 시험](../tests/recorded-tool-streams.test.ts)에서 세대 손상(`null`)·충돌 시 후속 요청을 유지하고, 보류된 요청을 건너뛰어 이후 요청과 연결하지 않는지 확인한다.
  - 기간 경계 보강 (#335, #368): 두 세션의 보관 문맥을 각각 상한 안에서 검증하고 기간 밖 재사용으로 모호해진 호출을 대응·조건부 분모에서 제외한다. [회귀 시험](../tests/recorded-tool-consumers.test.ts)에서 양끝 포함·세션 격리·상한 초과 거부·입력 지문을 확인한다.
  - 재비교 화면 (PR #603): 같은 버전에서도 재비교를 시작하면 이전 비교 결과와 내보내기를 비운다. [화면 회귀 시험](../tests/recorded-tool-consumers.test.ts)에서 1,000행 비교 성공 뒤 1,001행 거부 시 이전 결과·내보내기 차단과 다음 정상 비교의 화면·JSON 회복을 확인한다.
  - 파일 대조 보강 (PR #608, F2·F3): 세션별로 기간 밖 파일 연결 모순을 반영해 해당 요청 전체를 보류한다. [합성 회귀](../tests/recorded-file-identity.test.ts)에서 키 충돌 뒤 hardlink 모순 보류, 미수집·손상·일부 보강에 따른 세션·상세 지문 구분과 무관한 기간 밖 행 추가 시 지문 유지를 확인한다.
  - 추가 근거 (2026-12-23, #335 잔여 H11): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 고정 사본에 세션 ID가 셋 이상이면 모든 묶음의 출처를 확인한 뒤 서로 다른 두 묶음을 직접 골라 대조한다. 고르지 않은 묶음이라도 출처가 모호하면 보류하고 사본이 바뀌면 두 선택을 비운다. [tests/history-review-groups.test.ts](../tests/history-review-groups.test.ts) · [tests/history-review-groups-browser.test.ts](../tests/history-review-groups-browser.test.ts)
  - 구현 근거: PR #373 (`4d1bd8d`)의 같은 버전/기간 두 세션 분석: UTC 결과 밀도, 명시 턴·유일 순서 대응의 조건부 결과 비율과 미확인 분모, 실패 뒤 새 요청/도구명 전환, 기록상 pending 제한 투영, 검증된 물리 세대별 요청 언급 heatmap을 추가했다. [server/history-analysis.ts](../server/history-analysis.ts) · [src/HistoryAnalysisDetails.tsx](../src/HistoryAnalysisDetails.tsx) · [tests/history-analysis.test.ts](../tests/history-analysis.test.ts)
  - 잔여 작업: 해당 제한 분석 기능의 잔여 구현 없음. 실제 재시도 인과·업무 복구/성공률·동시 실행·파일 변경량 인증은 하지 않는다. 누락·중복·역순·표본/물리 proof 한계는 보고서에 남는다.
  - 완료 검증 (2026-11-22): 고정 head `14870d9` CI 성공, 전체1648개·최신 main 통합 관련245개/타입/빌드·PC/390px 조건부 분모와 JSON·삭제 버전 늦은 응답 폐기 검증 후 머지했다.

  - 적용 내용: 오류 밀도·재시도/다른 접근·도구 성공률·동시성·두 세션 비교·파일 heatmap
  - 우선 이유: 실패 개수보다 해결 과정과 병목을 파악
  - 선행 조건: [U021](IMPROVEMENT_BACKLOG.md#u021) · [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 특정 도구 실패와 업무 실패를 구분하고 같은 fixture/버전/기간으로 비교
  - 상세·출처: [U022](IMPROVEMENT_BACKLOG.md#u022)

- [x] **U023 — 이력 저장·지연 로딩·보관·캐시**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: SQLite 조회 인덱스·제한 페이지·표시 창/메타데이터 검색·조회 취소·workspace 변경 시 메모리 분리가 있다. [server/history.ts](../server/history.ts) · [src/use-history-handoff.ts](../src/use-history-handoff.ts) · [src/history-workspace-scope.ts](../src/history-workspace-scope.ts) · [tests/history-workspace-scope.test.ts](../tests/history-workspace-scope.test.ts) · [tests/history-page-invariants.test.ts](../tests/history-page-invariants.test.ts)
  - 완료 근거 (2026-11-22): PR #392 고정 `13decea` CI 성공·로컬전체1790개/원격17개·타입/빌드와 실제 PC/390px/IndexedDB 검토 후 `c7a877e`로 머지했다. 기본 꺼짐10페이지/8MiB/TTL10분·LRU·유휴5분, HMAC 서버 재검증·일별10000후보 제한·보관/수정/삭제/노트 변경의 cache/search 전파와 한계 표시를 확인했다. 실제2탭/no-BC 늦은 put 차단·300003ms 유휴퇴거·정정/retention/SSE·503/quota·응답 대기 중 새 메모 보존이 근거다. 실기기·장시간·원본 진위·디스크 물리 소거는 별도 미확인이다.
  - 추가 구현 (2026-11-22): PR #380 고정 head `a2045c0` CI1761개/원격17개 성공과 경계 검토 후 main `2967728`로 머지했다. 명시 native JSONL의 정제 메타데이터 조각 변환과 여러 읽기 전용 사본 표시, public Git tracked 코드 closure·입력 hash/ctime·UNC/ADS/alias·개인 경로와 Git 환경 주입 거절을 추가했다. 원문/명령/비공개 추론을 보관하거나 App/서버 이력에 주입하지 않는다. #381의 영구 캐시/일별 집계·무효화 후속은 PR #392로 기능 완료했으며 명시된 소프트웨어 범위와 실환경 한계를 구분한다.
  - 추가 근거 (2026-12-23, #335 잔여 H1): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. **선택한 근거만 표시**는 받은 목록에서 종류·검색과 선택의 교집합만 보여 주며 조회·선택·초안·고정 검토 사본을 바꾸지 않는다. 해제를 취소하면 원래 행에 초점이 남고, 확정해 행이 사라지면 표시 조건으로 초점을 옮긴다. [tests/history-selected-window.test.ts](../tests/history-selected-window.test.ts) · [tests/history-selection-browser.test.ts](../tests/history-selection-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 H4): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. **화면 이력 자료 비우기**는 이 화면의 조회 결과·선택·검토·초안·오류와 응답 대기만 끝내고, 입력 조건·관찰 범위·작업대 결과·페이지 캐시를 유지한다. 확인을 취소하면 대기 중 조회까지 그대로 두며, 비운 뒤에는 늦은 응답과 옛 콜백이 자료를 되살리지 못한다. 취소한 옛 요청의 늦은 409가 새 근거를 비우던 문제도 재현해 고쳤다. 서버 기록 삭제나 물리 소거는 하지 않는다. [tests/history-clear-view-browser.test.ts](../tests/history-clear-view-browser.test.ts)

  - 적용 내용: 대량 import·색인/페이지·긴 대화 접기·IndexedDB 선택 캐시·배치·유휴 퇴거·일별 집계
  - 우선 이유: 장기 사용과 검색/재생의 비용을 제한
  - 선행 조건: [U020](IMPROVEMENT_BACKLOG.md#u020) · [U019](IMPROVEMENT_BACKLOG.md#u019)
  - 완료 기준: 보관/삭제/수정이 모든 캐시·검색에 반영되고 제한/불완전 범위 표시
  - 상세·출처: [U023](IMPROVEMENT_BACKLOG.md#u023)

- [x] **U024 — 기간별 토큰·캐시·비용 추정 분석**
  - 현재 범위: reported 표본만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #370 (`3b1acc6`)에서 별도100000행 원장·원본 세대/epoch·인접 누계 차이·복사 원본 겹침/부분값 coverage·기간/프로젝트/제공자/세션/턴/부모/문맥 그룹·수동 버전 요율/참고 예산/JSON 보고서를 구현했다. [server/usage-ledger.ts](../server/usage-ledger.ts) · [shared/usage-ledger.ts](../shared/usage-ledger.ts) · [src/UsageLedgerPanel.tsx](../src/UsageLedgerPanel.tsx) · [tests/usage-ledger.test.ts](../tests/usage-ledger.test.ts)
  - 잔여 작업: 기간별 분석 기능에 남은 구현 없음. 미배분/reset/겹침/누락 범위를 표시하며 부모 포함 여부가 미확인인 여러 세션 비용은 총합하지 않는다. 수동 요율 추정은 실제 청구·구독 잔여량·모델/계정 한도 인증이 아니다.
  - 완료 검증 (2026-11-22): 고정 head `711e4aa` CI 성공, 전체1650개·원격17개·타입/빌드·PC1440/390px 조회/요율/예산/다운로드와 잠긴 구형 DB 시작 회귀를 통과한 뒤 머지했다.
  - 보고 합계 대조 보강 (2026-12-23, #335 잔여 O8): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 누계와 마지막 요청 표본에서 각각 보고 입력+보고 출력과 보고 합계의 같음·다름·미확인을 표시한다. 캐시 입력·추론 출력을 다시 더하지 않고 누락·손상·정수 범위 초과는 미확인으로 둔다. PR #619 리뷰 반영(2026-12-23): 표본 숫자 표시와 부분값 대조도 표본에 직접 기록된 0 이상의 안전한 정수만 쓰고, 손상·상속 값은 미확인으로 표시하며 getter를 실행하지 않는다. 원래 값과 보고서는 바꾸지 않으며 청구·실한도를 인증하지 않는다. [회귀 시험](../tests/token-total-relation.test.ts)

  - 적용 내용: 공급자/모델/프로젝트/턴/자식별 집계·요율 버전·cache/input/output/reasoning 중복 방지·예산 경고
  - 우선 이유: 비용을 보기 전에 합산·범위 오류를 예방
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U023](IMPROVEMENT_BACKLOG.md#u023)
  - 완료 기준: 누적 샘플을 합산하지 않고 API 환산/실결제/실한도와 미확인 범위를 구분
  - 상세·출처: [U024](IMPROVEMENT_BACKLOG.md#u024)

- [x] **U025 — 적용 설정·Hook/Skill/Agent 출처와 동작 확인**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #372 (`d7c82fc`)에서 명시 선택 설정 CLI의 값 없는 계층/선언/설치 출처 보고서와 제한 import·공통 입력 진단을 추가했다. 정확한 구조화 Skill/Agent/Task 요청만 세며 실제 로드/실효 설정·모델/관리자/신뢰 계층은 미확인으로 구분한다. [scripts/manage-office-hooks.mjs](../scripts/manage-office-hooks.mjs) · [src/InputDiagnosticsPanel.tsx](../src/InputDiagnosticsPanel.tsx) · [docs/design/HOOK_OBSERVER.md](design/HOOK_OBSERVER.md)
  - 잔여 작업: 출처/동작 진단 기능의 잔여 구현 없음. 선택 파일 존재·정의·구조화 요청은 실제 적용/실행 성공 증거가 아니며 원문 명령·환경·모델 값·절대 경로를 반입하지 않는다.
  - 완료 검증 (2026-11-22): 고정 head `18804b8` CI 성공, 전체1663개·관련32개·원격17개·타입/빌드·실제 Collector/PC·390px·등록 원본 byte 보존/해제 복구 검증 후 머지했다.

  - 적용 내용: 기본/전역/프로젝트/로컬 설정 차이·실효 설정·Hook 발생·모델 변경·실제 Skill 호출 통계
  - 우선 이유: 설정이 존재하는 것과 동작하는 것을 구분
  - 선행 조건: [U004](IMPROVEMENT_BACKLOG.md#u004) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 본문 언급을 호출로 세지 않고 비밀 마스킹·설정 출처·해제 동작 설명
  - 상세·출처: [U025](IMPROVEMENT_BACKLOG.md#u025)

- [x] **U026 — 의존 작업 미리보기·검토 게이트**
  - 현재 범위: 기반 있음·확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 파일/산출물 버전·수동 검토 반영·동일 commit 수집 검사·선행/slot 전체 dry-run과 선택적 새 소유 실행 게이트를 구현했다. [server/task-evidence.ts](../server/task-evidence.ts) · [src/TaskEvidencePanel.tsx](../src/TaskEvidencePanel.tsx) · [tests/execution.test.ts](../tests/execution.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 B5): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 카드별 검토·회의 연결의 산출물 표기 같음·다름·미확인과 수동 인계 상태를 전체 집계하고 차이만 보기와 20건 단위 펼침을 제공한다. 보드·카드 버전이 바뀌면 펼침을 되돌리고 손상 시 0건으로 표시하지 않는다. [tests/task-review-links.test.ts](../tests/task-review-links.test.ts) · [tests/task-review-issues-browser.test.ts](../tests/task-review-issues-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 B6): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 현재 보기에서 표기가 다르거나 미확인인 카드만 10개씩 모아 보고, 누를 때 집계·카드·범위·버전을 다시 확인해 기존 카드로 초점만 옮긴다. [tests/review-issue-cards.test.ts](../tests/review-issue-cards.test.ts) · [tests/task-review-issues-browser.test.ts](../tests/task-review-issues-browser.test.ts)
  - 완료/수용 근거: PR #360 main `e8c78ab`. 준비/시작 시 재확인과 drift 거절·기본 opt-in·자동 시작 없음 검증. 수동 completed/문자열 일치를 검증 성공으로 바꾸지 않고 기존 관찰 세션을 제어하지 않는다. 로컬/원격·전체/관련·PC/모바일 수용과 exact-head CI 통과.
  - 추가 근거 (2026-12-23, #335 잔여 B2): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 현재 카드를 선행으로 직접 적은 같은 프로젝트의 다른 수동 카드를 보드당 한 번 집계해 건수·앞 20개·생략·형식 미확인 행을 표시한다. 간접 경로나 실제 차단은 판정하지 않는다. [tests/task-dependent-references.test.ts](../tests/task-dependent-references.test.ts) · [tests/task-links-browser.test.ts](../tests/task-links-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 B4): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 미확인 직접 선행을 펼칠 때만 첫 실패 가지를 따라 확인된 카드 앞 8개와 생략 수를 표시하고 미확인 끝점의 이름·ID는 숨긴다. [tests/task-dependency-trace.test.ts](../tests/task-dependency-trace.test.ts) · [tests/task-links-browser.test.ts](../tests/task-links-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 B1 초점 이동): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 확인된 직접 선행에서 현재 보기에 표시된 해당 카드로 초점만 옮긴다. 누를 때 직접 연결 위치와 양쪽 카드·보드 버전·범위를 다시 확인하고, 누락·중복·순환·다른 프로젝트·손상·보기 밖 대상에는 버튼을 만들지 않는다. [tests/dependency-card-focus.test.ts](../tests/dependency-card-focus.test.ts) · [tests/dependency-focus-browser.test.ts](../tests/dependency-focus-browser.test.ts)
  - 추가 근거 (2026-12-23, #335 잔여 B3): 구현·로컬 회귀 완료, 원격 CI·리뷰·병합 대기. 역참조 목록에서 이 카드를 선행으로 적은 카드로 초점만 옮긴다. 누를 때 직접 기입과 받은 위치, 양쪽 카드·보드 버전, 실제 표시 행을 다시 확인하며 저장 중·입력 조합 중·수정 키에는 보류한다. 다른 미확인 연결은 해결된 것으로 판정하지 않는다. [tests/dependent-card-focus.test.ts](../tests/dependent-card-focus.test.ts) · [tests/dependency-focus-browser.test.ts](../tests/dependency-focus-browser.test.ts)

  - 적용 내용: 현재 수동 dependsOn/기준/revision/slot으로 실행 가능한 다음 작업·차단 사유 dry-run
  - 우선 이유: 자동 실행 없이 보드와 실행의 연결 효용 확인
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 미완료 의존·바뀐 카드/산출물·검토 미확인을 구분하고 사용자가 시작
  - 상세·출처: [U026](IMPROVEMENT_BACKLOG.md#u026)

- [x] **U027 — 관찰→업무→인지→사회 단계 합격표**
  - 현재 범위: 기반 일부·통합 필요 · 상대 규모 M
  - 대조 판정 (2026-12-20): **완료** (합격표 작성에 한정, 단계 합격 0/4)
  - 완료 근거 (2026-12-20): 커밋 `b86884eaafde77abe966d476e1dd7a4d241ad95b`의 [단계 합격표](U027_STAGE_ACCEPTANCE.md)와 [검사](../scripts/check-stage-acceptance.mjs)를 연결했다. `node scripts/docs-register.mjs --check`로 원문 4단계·최초 POC 3개·지표 15개와 로컬 링크를 대조하고 [판정 회귀](../tests/stage-acceptance.test.mjs) 4건을 통과했다.
  - 후속 검증 (2026-12-20, #593 C2): U027과 선행 항목마다 대조 판정을 한 줄만 허용한다. U009에 8시간 충족, U027에 미착수를 덧붙인 경우와 같은 판정을 반복한 경우를 회귀 시험에 추가했다.
  - 잔여 작업: 원 지표 실측 미확인 15/15. U001 지원 표시·U013 현재 버전의 검증 근거를 단계 전체의 실측으로 보지 않는다. U009는 격리 VM 장시간 합성 수용을 충족했고 부분 구현을 유지한다. 합격표 작성으로 실행 허가·구현·운영 배포·성능을 확정하지 않는다.

  - 적용 내용: 원문 4단계·3개 POC와 15개 지표·버전/시드/아티팩트·기능/품질/비용 합격 관리
  - 우선 이유: 장기 제안 전체를 첫 구현 완료로 처리하지 않게 함
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 각 단계의 입력/선행/실측/남은 조건을 연결하고 허가·구현·배포·성능을 분리
  - 상세·출처: [U027](IMPROVEMENT_BACKLOG.md#u027)


<a id="p2"></a>

## P2 · 조건부: 실제 수요·지원 표면·평가 조건을 갖춘 운영 확장

- [ ] **U028 — 명시적으로 선택한 맥락 패킷**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 수동 노트 선택의 generation/revision 재검증과 실행 입력은 별개다. [shared/memory.ts](../shared/memory.ts) · [server/execution.ts](../server/execution.ts) · [docs/design/MEMORY_RETRIEVAL.md](design/MEMORY_RETRIEVAL.md)
  - 잔여 작업: U019/U026/U010 이후 명시적 맥락 패킷의 출처/hash·미리보기·상한/만료·전송 직전 재검증을 구현한다. 현재 노트 검토 제안을 전송 패킷으로 세지 않는다.

  - 적용 내용: 문서/노트·출처/hash·직원별 허용 맥락·전송 미리보기·상한·만료
  - 우선 이유: 검색 품질을 입증한 뒤 소유 실행에 한정해 재사용
  - 선행 조건: [U019](IMPROVEMENT_BACKLOG.md#u019) · [U026](IMPROVEMENT_BACKLOG.md#u026) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 수정/삭제 뒤 재확인하고 기존 관찰 세션 자동 주입 없음
  - 상세·출처: [U028](IMPROVEMENT_BACKLOG.md#u028)

- [x] **U029 — 배치·충돌·접점 검사의 시각 설명**
  - 현재 범위: 검사 기반 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #351의 동일 canonical 좌표/route/clear 기반 실패 target·충돌 교집합·접점 양팔 표본/레이어를 구현했다. 같은 ID의 가구/좌석도 kind로 분리하며 Enter/Space 선택과 장식 overlay의 pointer-events:none을 검증했다. 기존 전체1533개 뒤 최종 관련14개·타입/빌드·실제 브라우저12방/390·740px·API무호출과 고정 head d99e303의 CI가 통과해 main `1b06c61`에 머지됐다. [src/layout-editor/main.tsx](../src/layout-editor/main.tsx) · [src/layout-editor/validation.ts](../src/layout-editor/validation.ts) · [tests/layout-editor.test.ts](../tests/layout-editor.test.ts)
  - 잔여 작업: 이 항목의 시각 설명 기능에 남은 작업 없음. 연속 시간/모든 종별 픽셀·실제 기기와 고정 golden 수용은 U011/U087의 별도 범위다. 원본 좌표와 의미를 계속 보존한다.

  - 적용 내용: 실패 item/station·이동 경로·도달 면·충돌 레이어를 편집 미리보기에 표시
  - 우선 이유: 반복 가구 조정의 디버깅 부담 감소
  - 선행 조건: [U006](IMPROVEMENT_BACKLOG.md#u006) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 기존 검사와 같은 좌표·원본·실패 결과를 설명
  - 상세·출처: [U029](IMPROVEMENT_BACKLOG.md#u029)

- [x] **U030 — 배치 undo/redo·프리셋·왕복·탭 충돌**
  - 현재 범위: 일부 왕복 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #351에서 기존 undo/redo·JSON 왕복·SHA 거부에 프리셋5개·필드 diff80개·Web Locks+버전 저장의 stale 탭 거부와 참여 CLI의 wx lock을 추가했다. 프리셋 재로딩·동시 apply 한 승자·모바일·키보드 및 최종 CI를 확인해 main `1b06c61`에 머지했다. [src/layout-editor/main.tsx](../src/layout-editor/main.tsx) · [src/layout-editor/transforms.ts](../src/layout-editor/transforms.ts) · [scripts/apply-room-layout.ts](../scripts/apply-room-layout.ts) · [tests/layout-editor.test.ts](../tests/layout-editor.test.ts)
  - 잔여 작업: 이 항목의 명시 편집·가져오기/적용·참여 탭 충돌 거부에 남은 작업 없음. 탭 범위는 같은 origin+공통 원본 SHA이며 다른 worktree 인증이 아니다. 비협력 프로세스의 read→rename/read→unlink 경합까지 원자적으로 차단한다는 보장은 하지 않는다.

  - 적용 내용: 영역/가구 배치 JSON·선택 Tiled 변환·diff·버전 충돌·import/export
  - 우선 이유: 안전한 배치 실험과 공유가 필요할 때 적용
  - 선행 조건: [U029](IMPROVEMENT_BACKLOG.md#u029)
  - 완료 기준: 고정 자산·flip/좌석 제약을 보존하고 잘못된 import/동시 저장은 적용 전 거부
  - 상세·출처: [U030](IMPROVEMENT_BACKLOG.md#u030)

- [x] **U031 — 가벼운 보기·위젯·미니맵**
  - 현재 범위: 모바일 기반 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 모바일 경량 목록/상세와 공통 Office 장면·선택 연결이 있다. [src/mobile/MobileOffice.tsx](../src/mobile/MobileOffice.tsx) · [src/mobile/MobileScene.tsx](../src/mobile/MobileScene.tsx) · [tests/mobile-state.test.ts](../tests/mobile-state.test.ts)
  - 완료 판정 (2026-11-22): PR #382, 고정 head `fe2cdf7` CI 성공·전체1742개 통과·타입/빌드·PC/390px 실제 브라우저 대조 뒤 main `d2dc7c2`로 머지했다. 최초 대조의 잔여 작업을 보강했다. full/light/widget의 같은 수신 자료·선택·방 미니맵과 상세 접근, 102개 참조에서20개/5개 표시·선택19 보존, 화면 왕복 초안·단일 SSE를 검증했다. 실제 위치/업무 성공으로 해석하지 않는다.

  - 적용 내용: 상시 작은 관제와 큰 사무실 지도·저성능/휴대폰용 간결 보기
  - 우선 이유: 많은 방/세션에서 정보 밀도와 렌더 비용 개선
  - 선행 조건: [U017](IMPROVEMENT_BACKLOG.md#u017) · [U018](IMPROVEMENT_BACKLOG.md#u018)
  - 완료 기준: 같은 사건/선택을 공유하고 작은 화면에서 핵심 상태·근거 접근
  - 상세·출처: [U031](IMPROVEMENT_BACKLOG.md#u031)

- [x] **U032 — 렌더 상태 분리·통합 루프·절전·자원 정리**
  - 현재 범위: 기반 있음·계측 보강 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 숨김/화면 밖 draw 중지·RAF/observer 정리·필요 에셋 유지·dataset 변경 시 쓰기와 모바일 WebP/가시성 로딩이 있다. [src/Office.tsx](../src/Office.tsx) · [src/office/use-full-assets.ts](../src/office/use-full-assets.ts) · [src/mobile/picture.tsx](../src/mobile/picture.tsx) · [src/office/dataset-cache.ts](../src/office/dataset-cache.ts) · [tests/dataset-cache.test.ts](../tests/dataset-cache.test.ts)
  - 완료 판정 (2026-11-22): PR #382의 `fe2cdf7` CI·전체1742개·타입/빌드와 실제 브라우저 수명/자원 검증 후 `d2dc7c2`로 머지했다. 최초 대조의 잔여 작업을 보강했다. 요청 abort·이미지512/JSON64·실패/대기512 상한, 새 수명 owner, 숨김/해제1×1 canvas 및 숨김 resize/복귀를 확인했다. 동일 합성102참조/24화면 actor에서 full34.6 draw시작/초, 실제 화면 밖·주입 hidden·절전·widget은0 draw였다. 60→100회 뒤 DOM/listener와 loader/batch 개수는 안정적이나 whole JS heap10.42→10.62MB 증가가 남았다. 코드/브라우저 자원 증가와 전체 누수를 완전히 분리하거나 plateau·장기/실기 배터리·FPS를 인증하지 않는다. 장시간 U009 검증은 별도다.

  - 적용 내용: 정적/동적 레이어·텍스처/아틀라스·tick/위치 보간·장면 수명·애니메이션 데이터·비활성 pause
  - 우선 이유: 엔진 교체 전에 장시간 성능을 보존
  - 선행 조건: [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 이벤트 1건이 프레임마다 재발생하지 않고 누수·숨긴 화면 부하 측정
  - 상세·출처: [U032](IMPROVEMENT_BACKLOG.md#u032)

- [x] **U033 — 버전 있는 Hook/공통 입력 어댑터**
  - 현재 범위: 제한 Hook 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #372 (`d7c82fc`)에서 공통 입력 어댑터 profile/schema 버전·strict 허용 필드·v1 호환/v2 opt-in 계약과 설치 backup v2를 구현했다. 기존 등록 callback 기본 wire v1을 유지하며 명시 `--wire-version 2`만 전환한다. [shared/input-adapters.ts](../shared/input-adapters.mjs) · [scripts/office-hook.mjs](../scripts/office-hook.mjs) · [server/hooks.ts](../server/hooks.ts) · [tests/hook-utf8-integrity.test.ts](../tests/hook-utf8-integrity.test.ts)
  - 잔여 작업: 이 버전 계약의 잔여 구현 없음. 실제 제공자 설치/지원 검증은 U001에서 별도 확인한다. inbox 읽기 시도 횟수는 유일 사건 수가 아니며 잘못된 schema/UTF-8를 복구한 사건으로 승격하지 않는다.
  - 완료 검증 (2026-11-22): 고정 head `18804b8` CI 성공과 전체1663개, 양 wire × 공급자/사건의 잘못된 UTF-8·chunked 한글/emoji·canary, 실제 사전 세션/중복/역순/재시작·원본 Hook 복구 검증 후 머지했다.

  - 적용 내용: 타입 공급자 경계·단일 저장소/분배·Hook+로그 공존·fail-open·설정 병합/원본 복구
  - 우선 이유: 소비 공백부터 해결한 뒤 신호 확장
  - 선행 조건: [U002](IMPROVEMENT_BACKLOG.md#u002) · [U025](IMPROVEMENT_BACKLOG.md#u025)
  - 완료 기준: 설치 버전 fixture·중복/역순·사전 세션 복구·기존 Hook 보존·제거·기본 opt-in
  - 상세·출처: [U033](IMPROVEMENT_BACKLOG.md#u033)

- [ ] **U034 — 공식 Codex 읽기 관찰 POC**
  - 현재 범위: 소유 실행만 사용 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: Codex app-server는 사용자가 시작하는 소유 읽기 실행에 사용한다. [server/codex-driver.ts](../server/codex-driver.ts) · [server/execution.ts](../server/execution.ts) · [docs/design/OWNED_EXECUTION.md](design/OWNED_EXECUTION.md)
  - 잔여 작업: 공식 읽기 관찰의 thread 목록/이력·초기화/capability·설치 schema를 별도 격리 POC로 검증한다. 기존 앱 세션 부착/turn 실행으로 대신하지 않는다.

  - 적용 내용: 설치 버전 schema·초기화/capability·thread 목록/이력·상태·source/GitInfo·연결 범위 확인
  - 우선 이유: 공개 계약이 실제 관찰 범위를 제공할 때만 채택
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U004](IMPROVEMENT_BACKLOG.md#u004) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 격리 실험·지원표 통과; 외부 앱 세션 부착/turn 실행을 관찰로 자동 수행하지 않음
  - 상세·출처: [U034](IMPROVEMENT_BACKLOG.md#u034)

- [ ] **U035 — 수요 기반 OpenCode·기타 공급자 입력**
  - 현재 범위: 신규 공급자 조건부 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현행 공급자 경로는 Codex/Claude/Work이며 추가 공급자 통합 근거는 확인하지 못했다. [shared/contracts.ts](../shared/contracts.ts) · [server/collector.ts](../server/collector.ts) · [server/claude.ts](../server/claude.ts) · [server/work.ts](../server/work.ts)
  - 잔여 작업: 실제 추가 공급자 수요와 권한이 생기면 버전별 adapter·재연결·인증·allowlist fixture를 마련한다.

  - 적용 내용: v1/v2 plugin·로그/SQLite/SSE 호환·MCP 상태 push·Copilot/Hermes 등 공통 ingress
  - 우선 이유: 실제 사용 수요와 권한이 있어야 유지 비용을 정당화
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U033](IMPROVEMENT_BACKLOG.md#u033)
  - 완료 기준: 공급자별 fixture·초기 목록/재연결·인증·method/path allowlist·미지원 표시
  - 상세·출처: [U035](IMPROVEMENT_BACKLOG.md#u035)

- [ ] **U036 — 선택 로컬 OpenTelemetry**
  - 현재 범위: 신규 조건부 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 진단은 snapshot 건강도/로컬 로그이며 OpenTelemetry 도입 근거는 확인하지 못했다. [shared/observer-health.mjs](../shared/observer-health.mjs) · [server/collector.ts](../server/collector.ts) · [package.json](../package.json)
  - 잔여 작업: 로컬 진단으로 부족한 수요를 확인한 뒤 규약 버전·trace 범위·중복 제거·보존/본문 제외를 정하고 opt-in 계측한다.

  - 적용 내용: agent/workflow/plan/tool/skill span·부모 trace·지연/실패 상관관계
  - 우선 이유: 로컬 진단으로 부족한 지표가 있을 때
  - 선행 조건: [U004](IMPROVEMENT_BACKLOG.md#u004) · [U020](IMPROVEMENT_BACKLOG.md#u020) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: Development 규약 버전 고정·중복 제거·보관 정책·본문 제외·외부 전송 기본 없음
  - 상세·출처: [U036](IMPROVEMENT_BACKLOG.md#u036)

- [ ] **U037 — 다중 호스트·데몬 관제**
  - 현재 범위: 로컬 다프로젝트만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 로컬 다프로젝트/common Git directory 매핑과 개인 원격 조회가 있다. [server/registry.ts](../server/registry.ts) · [shared/contracts.ts](../shared/contracts.ts) · [scripts/remote-gateway.mjs](../scripts/remote-gateway.mjs)
  - 잔여 작업: host+provider+session namespace, 인증·단절·버전 불일치와 같은 UUID/경로 충돌을 분리하는 다중 호스트 수집을 구현한다.

  - 적용 내용: host+provider+session 네임스페이스·프로젝트/머신 범위·원격 상태·재연결
  - 우선 이유: 원격 PC 수요가 있을 때 확장
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 동일 UUID/경로 충돌·단절·인증·버전 불일치가 올바르게 분리
  - 상세·출처: [U037](IMPROVEMENT_BACKLOG.md#u037)

- [ ] **U038 — 만료되는 읽기 전용 공유·QR**
  - 현재 범위: 개인 원격 조회만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 개인 읽기 전용 중계는 있으나 제품의 만료/철회 공유 링크·QR은 확인하지 못했다. [scripts/remote-gateway.mjs](../scripts/remote-gateway.mjs) · [docs/REMOTE_ACCESS.md](REMOTE_ACCESS.md)
  - 잔여 작업: 공유 수요와 U010/U037 조건 뒤 만료·철회·수신 권한·인증/암호화·쓰기 거부를 검증한다.

  - 적용 내용: 기간 제한 관측 링크·익명화된 내보내기·선택 릴레이
  - 우선 이유: 공유 수요가 생겼을 때 최소 권한으로 확장
  - 선행 조건: [U010](IMPROVEMENT_BACKLOG.md#u010) · [U037](IMPROVEMENT_BACKLOG.md#u037)
  - 완료 기준: 만료/철회/수신 권한/정보 최소화·인증·암호화와 쓰기 거부를 검증
  - 상세·출처: [U038](IMPROVEMENT_BACKLOG.md#u038)

- [ ] **U039 — 모바일 설치·잠금/통신망 복귀**
  - 현재 범위: 모바일/개인 중계 있음 · 상대 규모 M
  - 대조 판정 (2026-11-26): **부분 구현**
  - 구현 근거: 모바일 화면과 개인 원격 중계, SSE 오류/복귀 재조회 경로가 있다. [src/App.tsx](../src/App.tsx) · [src/mobile/state.ts](../src/mobile/state.ts) · [scripts/remote-gateway.mjs](../scripts/remote-gateway.mjs) · [tests/mobile-state.test.ts](../tests/mobile-state.test.ts)
  - 추가 구현 (2026-11-22): PR #382 `d2dc7c2`로 manifest/원본 SVG 기계 변환 아이콘·명시 opt-in 제한 정적 캐시·고정 offline 안내·snapshot/SSE 복귀를 통합했다. API/SSE/인증 HTML은 캐시하지 않으며 완전한 오프라인 관제 앱이 아니다. 브라우저 합성403/재연결과 실제 offline 전환은 실기 수용과 구분한다.
  - 추가 구현 (2026-11-25): [Android CDP/PWA 배선](design/mobile-runtime/README.md#503-후속-android-cdppwa-연결-2026-11-25)은 새 AVD/private ADB의 실제 OS 단계와 앱 manifest/SW/cache/snapshot/SSE/403/오래된 상태 검사 경로를 연결한다. 당시 fake protocol·gate·HTTP observer·기존 관련 회귀35개/타입/build33.17초를 통과했다. 당시 SDK 약관 결정·설치·실제 Android/PWA 실행은 대기 중이었다.
  - 실행 근거 (2026-11-26): [전용 SDK 설치 및 Android 실행 대조](design/mobile-runtime/README.md#503-전용-sdk-설치-및-android-실행-대조-2026-11-26)에서 고정 SDK 3개 설치 receipt와 전용 emulator/ADB 종료를 확인했다. 런처 준비를 기다린 Android 15 OS 진단은 부팅·가상 절전·깨우기·Settings→Home 전환·게스트 재부팅을 통과했다. Windows 전용 ADB 루프백 수정은 공식 진입점에 반영했다. 실제 PWA 보고서 3건은 부팅 또는 booted 단계 실패, 검사 0개를 기록했다. 별도 Chrome 런처 진단에서 `FirstRunActivity`를 확인하고 초기 설정 입력 전에 종료했다.
  - 잔여 작업: 실기 PWA 홈 화면 설치·홈 화면에서 실행 및 인증, 실제 Wi-Fi↔LTE 전환, 제조사별 절전 정책과 잠금·앱 전환·재부팅 뒤 snapshot/SSE 복귀, 접근 거부와 오래된 상태 표시를 확인해야 한다. 2026-11-23 사용자가 여유 휴대폰이 없다고 확인했으며 [에뮬레이터 판정](design/mobile-runtime/README.md#휴대폰-없는-환경의-에뮬레이터-판정-497)은 가상 환경의 검증 범위를 설명한다.

  - 적용 내용: manifest·아이콘·정적 shell 선택 캐시·snapshot/SSE 재동기화·상시 서버 재시작 복구
  - 우선 이유: 휴대폰 실제 사용의 연결 안정성 개선
  - 선행 조건: [U004](IMPROVEMENT_BACKLOG.md#u004) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 실기 Wi-Fi/LTE·잠금/앱 전환/재부팅·접근 거부·오래된 상태 표시 검증
  - 상세·출처: [U039](IMPROVEMENT_BACKLOG.md#u039)

- [ ] **U040 — 백그라운드 중요 알림**
  - 현재 범위: 전경 알림만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 전경 선택 알림은 숨김·복귀 시 과거 사건을 조용히 처리한다. [src/use-attention.ts](../src/use-attention.ts) · [docs/design/ATTENTION.md](design/ATTENTION.md)
  - 잔여 작업: 백그라운드 전달의 동의/해지·기기별 최소 메시지·잠금 화면·재연결·중복 방지 계약을 별도 구현한다. U003 완료와 구분한다.

  - 적용 내용: 동의·해지·기기별 최소 메시지·중복 방지·탭 후 최신 조회
  - 우선 이유: 실제 휴대폰 사용 수요가 있을 때
  - 선행 조건: [U039](IMPROVEMENT_BACKLOG.md#u039) · [U003](IMPROVEMENT_BACKLOG.md#u003)
  - 완료 기준: 잠금 화면/해지/재연결 시험; 응답 반환을 업무 성공 알림으로 승격하지 않음
  - 상세·출처: [U040](IMPROVEMENT_BACKLOG.md#u040)

- [x] **U041 — 소유 실행의 정책·예산·비용 보고**
  - 현재 범위: 제한 실행 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #367 (`30ad326`)에서 새 소유 시작의 UTC 일별 실행/회의 횟수·예약 초 원장과 두 회의 역할의 동일 예약 연결을 추가했다. prepare는 무료이며 start transaction 안에서 정책·예약·범위/회의 상태를 다시 확인한다. 정확한 driver thread/project만 기간 사용량 보고서에 연결한다. [server/owned-budget.ts](../server/owned-budget.ts) · [src/OwnedBudgetSummary.tsx](../src/OwnedBudgetSummary.tsx) · [tests/owned-budget.test.ts](../tests/owned-budget.test.ts)
  - 잔여 작업: 이 소유 실행 정책/예산 보고 기능의 잔여 구현 없음. 취소 응답은 프로세스 종료/환불이 아니고 금액 enforcement는 not-enforced로 표시한다. 원장 확인 불가 시 0/가용으로 보정하지 않고 새 시작을 차단한다. 실제 제공자 청구/계정 한도는 인증하지 않는다.
  - 완료 검증 (2026-11-22): 고정 head `ff5706b` CI 성공, 최신 main 합집합 전체1701개·관련53개·원격17개·타입/빌드·PC/모바일 예산/비용 연결을 통과했다. 잠긴 구형 DB의 선택 원장 생성/abandoned 실행 복구가 관제 시작을 막던 두 실제 회귀를 보완해 snapshot200·예산 미확인·새 dispatch0·잠금 해제 재시도를 검증하고 머지했다.

  - 적용 내용: 허용 경로/권한·실행/회의 횟수·시간·report·준비/시작 시 범위 검사
  - 우선 이유: 자율 큐보다 먼저 소유권과 비용 경계 확인
  - 선행 조건: [U024](IMPROVEMENT_BACKLOG.md#u024) · [U026](IMPROVEMENT_BACKLOG.md#u026) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 새 소유 실행만 적용·취소와 종료 분리·금액 상한은 제공자 enforcement 없이 보장하지 않음
  - 상세·출처: [U041](IMPROVEMENT_BACKLOG.md#u041)

- [x] **U042 — 버전 있는 직원 프로필·역할·약속**
  - 현재 범위: 수동 프로필 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #350이 main `672f0bb`에 머지됐다. 지속 employee ID/명시 연결을 유지하며 업무 원칙·약속·경험/출처와 서버 profile.version을 추가했다. 가상/사용자 확인/관측을 구분하고 legacy 저장·DB 재열기·세션/공급자 변경·위조/손상/경합 거부 및 공통 PC/모바일 편집을 검증했다. 전체1532개·관련26개·타입/빌드·실제 빌드 PC/mobile 입력→공유v2·관측 불변·출처 위조 거부와 해당 head CI가 통과했다. [shared/directory.ts](../shared/directory.ts) · [server/directory.ts](../server/directory.ts) · [src/StaffPanel.tsx](../src/StaffPanel.tsx) · [tests/directory.test.ts](../tests/directory.test.ts)
  - 잔여 작업: 이 항목의 수동·버전 프로필에 남은 작업 없음. 모델/세션의 이름으로 직원을 자동 합치지 않으며 기존 명시 ID 연결을 유지한다. 편집 이력 아카이브·ACL·자동 경험·모델 주입/실행 정책은 별도 항목이다.
  - 진행 메모 (2026-11-22, #347): 서버 발급 profile.version·업무 원칙/약속/경험·가상/사용자 확인 구분과 출처를 추가했다. legacy 저장 보존·DB 재열기·세션/공급자 변경·위조/손상/경합 거부와 공통 PC/모바일 표시를 검증했다. 관련26개·전체1,532개·타입/빌드 및 격리4387의 PC/모바일 입력→공유v2·관측 불변·출처 위조 거부가 통과했다. 소유 CLI/fixture 종료. PR 머지 확인 전에는 전체 완료 체크를 유지한다.

  - 적용 내용: 영속 employee와 runtime/session ID·업무 원칙·수동 확인 경험·지속 이름/외형
  - 우선 이유: 자동 인지 전에 직원 정체성·출처를 안정화
  - 선행 조건: [U018](IMPROVEMENT_BACKLOG.md#u018) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 재연결/모델 변경에도 명시적 ID 유지; 가상 설정/수동 사실/관측을 별도 표시
  - 상세·출처: [U042](IMPROVEMENT_BACKLOG.md#u042)

- [x] **U043 — 기억 유형·출처·시간·정정 상태**
  - 현재 범위: 수동 노트만 있음 · 상대 규모 M
  - 대조 판정 (2026-12-06): **완료** · [#508](https://github.com/Polalise/YBH_Company/pull/508), 2026-11-26 UTC main 머지 `bb2ab97` · [#507](https://github.com/Polalise/YBH_Company/issues/507) 종료
  - 구현 근거: `reported`는 검색·확인 제안에서도 미확인으로 유지되고 `verified`는 사용자의 출처 확인으로 기록된다. `occurredOn`과 `learnedOn`을 독립 검증하며, 검색·제안은 유효 기간 밖 기록과 대체된 기록을 제외한다. 정정은 새 ID에 `supersedes`·사유·정정 출처를 저장하고 기존 ID·본문·출처를 보존한다. 머지된 코드와 로컬 합성 회귀로 확인했다. [기억 기록](../shared/memory-record.ts) · [저장·정정 회귀](../tests/directory.test.ts) · [검색·제안 회귀](../tests/memory.test.ts)
  - 잔여 작업: 없음.

  - 적용 내용: working/episodic/semantic/procedural/shared/social·사건/관찰/해석/관계 분리·reported/verified·시간/대체
  - 우선 이유: 자동 추출·인지가 신뢰할 저장 계약을 필요로 함
  - 선행 조건: [U042](IMPROVEMENT_BACKLOG.md#u042) · [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 소문 자동 사실 승격 금지·occurred/learned·validity/supersession·정정 원천 추적
  - 상세·출처: [U043](IMPROVEMENT_BACKLOG.md#u043)

- [x] **U044 — 직원 기억의 접근·삭제·보존 정책**
  - 현재 범위: 직원 분류는 필터뿐 · 상대 규모 M
  - 대조 판정 (2026-12-06): **완료** · [#521](https://github.com/Polalise/YBH_Company/pull/521), 2026-11-26 UTC main 머지 `ffd9aae` · [#520](https://github.com/Polalise/YBH_Company/issues/520) 종료
  - 구현 근거: 서버 직원 조회는 관측 세션의 프로젝트·공급자·직원 연결과 공개 정책을 검색 전에 검사한다. 원격 GET·snapshot·SSE는 공개 기억만 노출하고, 불허 ID의 확인 근거 선택도 거부한다. 모델 입력에는 기억 주입 경로가 없다. 선택 삭제·UTC 만료는 활성 DB 원문과 연결된 정정을 제거하고, 현재 목록을 읽는 검색과 출처 결과에서 제외하며 확인 제안·복사 상태를 무효화한다. 별도 영속 색인·요약 저장소 없이 목록 변경을 반영하며, 지연 응답의 원문 복원 차단과 원격 응답의 `no-store`를 머지된 코드와 로컬 합성 회귀로 확인했다. [접근·보존 계약](design/MEMORY_RETRIEVAL.md#u044-접근과-보존) · [정책 회귀](../tests/memory-policy.test.ts) · [목록 회귀](../tests/directory.test.ts) · [중계 회귀](../scripts/remote-gateway.test.mjs)
  - 잔여 작업: 현재 범위 내 없음. 삭제는 활성 DB에 적용되며, 백업·외부 복사본은 각 저장소의 보존 정책을 따른다.

  - 적용 내용: private/team/public·프로젝트/직원별 강제 접근·삭제·선택 망각·캐시 취소
  - 우선 이유: 개인 기억을 만들기 전에 정보 누출을 막음
  - 선행 조건: [U043](IMPROVEMENT_BACKLOG.md#u043) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 불허 기억 검색/맥락 주입 차단·원문 삭제가 색인/요약/캐시까지 전파
  - 상세·출처: [U044](IMPROVEMENT_BACKLOG.md#u044)

- [ ] **U045 — 선택적 한국어 요약·세션 brief**
  - 현재 범위: 규칙 진행 표시 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 정제된 공개 진행 요약과 규칙 기반 노트 검토 제안은 있다. [server/progress.ts](../server/progress.ts) · [shared/memory.ts](../shared/memory.ts) · [docs/design/THOUGHT_PROGRESS.md](design/THOUGHT_PROGRESS.md)
  - 잔여 작업: 사용자 opt-in 모델 요약의 외부 전송/비용 미리보기·해제·수정/삭제 반영을 구현한다. 기존 공개 요약 파서를 모델 brief로 세지 않는다.

  - 적용 내용: 공개 내용 기반 요약·이름/업무 라벨·캐시·원문/부분성·사용자 opt-in
  - 우선 이유: 원문 탐색·정확성 기준 뒤에 읽기 부담 감소
  - 선행 조건: [U015](IMPROVEMENT_BACKLOG.md#u015) · [U028](IMPROVEMENT_BACKLOG.md#u028) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 외부 전송/비용 미리보기·수정/삭제 반영·해제 가능·요약을 완료/사실 근거로 쓰지 않음
  - 상세·출처: [U045](IMPROVEMENT_BACKLOG.md#u045)

- [ ] **U046 — 모델·도구·Skill 사용과 효율 분석**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 대조 판정 (2026-11-26, #510): **부분 구현**
  - 구현 근거: 로컬 사용량 원장에서 기간·프로젝트·세션의 Claude 고유 모델 응답, Codex 턴 모델 문맥, 구조화 도구/Skill 요청, 확인 결과의 성공률과 미확인 분모를 조회한다. 같은 기간에 기존 캐시/명시 요율 추정을 표시하고, 입력 진단에서는 사용자가 선택한 두 설정 보고서의 선언 차이를 비교한다. [근거 계약](design/USAGE_EVIDENCE.md#기간별-모델도구skill-호출-근거--u046-510) · [합성 검증](../tests/usage-efficiency.test.ts)
  - 잔여 작업: Codex/Work 실호출 수와 호출별 토큰·비용 귀속, 개별 Skill의 실행·퇴역과 실효 설정 차이는 출처가 확인되는 신호가 필요하다. 본문 언급이나 파일 부재는 호출 또는 퇴역에 포함하지 않는다.

  - 적용 내용: 실제 호출/모델 변경·기간 성공률·cache·능력 사용·퇴역 스킬/설정 차이
  - 우선 이유: 설정/usage의 근거가 갖춰진 뒤
  - 선행 조건: [U025](IMPROVEMENT_BACKLOG.md#u025) · [U024](IMPROVEMENT_BACKLOG.md#u024) · [U022](IMPROVEMENT_BACKLOG.md#u022)
  - 완료 기준: 실제 호출만 집계·추정 비용/성공률의 범위 표시·단어 언급은 제외
  - 상세·출처: [U046](IMPROVEMENT_BACKLOG.md#u046)

- [x] **U047 — 도구·모델·자산 도입 전 버전/권리 확인**
  - 현재 범위: 절차 보강 · 상대 규모 M
  - 대조 판정 (2026-11-23): **완료**
  - 구현 근거: 파일 해시·원본/프롬프트·일부 도구 설치/실행 이력과 고정 의존 버전이 있다. [docs/ARTIFACT_PROVENANCE.md](ARTIFACT_PROVENANCE.md) · [scripts/artifact-provenance.mjs](../scripts/artifact-provenance.mjs) · [docs/design/TOOLCHAIN.md](design/TOOLCHAIN.md) · [package.json](../package.json)
  - 추가 근거 (2026-11-22): PR #396 `9da9327`은 명시 설치 receipt를 추가했다. 로컬 branch901의1802개/원격17개와 PR merge checkout CI1831개/원격18개를 구분한다. 실제 선택58파일/약132MB·같은FD SHA·Node/Sharp/native/libvips/AssetPack/CLI/driver·license/notice/lock 선언을 읽었으며 도구/브라우저/패키지 실행0이다. 현재 설치가 과거 실행·원88이미지 권리·선택하지 않은 browser binary를 소급 인증하지 않으므로 전체 U047은 부분 유지한다.
  - 완료 근거 (2026-11-23): 사용자 ChatGPT 창작 확인과 PR #499의88개 현재 에셋 매핑을 [채택 도구 기록](provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md)에 연결했다. 기존 선택58파일의 버전/lock/platform·라이선스 및 공식 원문3건, 현재 browser pin의 선택 파일/설정 전후 SHA·소유 smoke와 실행별 기록을 각각 구분해 원 완료 기준을 충족한다. README를 실행 성공으로 세지 않고 미채택/실행 불가 도구와 과거 실행 미귀속은 해당 기록의 한계로 보존한다. 과거 OS image/모델 시각·전체 DLL·전수 법률 감사를 추가 완료 조건으로 요구하지 않는다.

  - 적용 내용: 공개 자료/포크 고유 기능·라이선스·설치/해제·하드웨어·원본 에셋 권리 재검증
  - 우선 이유: 실제 반입 대상만 확인해 비용과 유지 부담 제한
  - 선행 조건: [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 채택 파일/버전/권리/플랫폼/실행 결과 기록; 읽은 README를 실행 성공으로 세지 않음
  - 상세·출처: [U047](IMPROVEMENT_BACKLOG.md#u047)

- [x] **U048 — 업무 단계·가용성과 공간 투영**
  - 현재 범위: 12방·수동 단계 기반 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: 업무 stage·activity·turn phase·종료 표식·수동 협업 명단·가용성 미확인을 분리하고 작업/도구/세션 참조 수·공통 작업대/공간 근거를 연결했다. [src/session-spatial-evidence.ts](../src/session-spatial-evidence.ts) · [src/scene-identity.ts](../src/scene-identity.ts) · [tests/session-spatial-evidence.test.ts](../tests/session-spatial-evidence.test.ts)
  - 완료/수용 근거: PR #364 main `5bffa38e`. 중복 ID를 방/대기 목록 필터 전에 모두 제외해 한 캐릭터 중복 배치를 막았다. Work 제목으로 위치/단계를 추정하지 않고 사람/작업/도구 수·시각 이동/실제 업무·수동 협업/실제 참석을 분리한다. PC/mobile·최종scene13·exact-head CI 통과. 실제 가용성과 일회 자식 수명은 신호 부재로 미확인이다.

  - 적용 내용: stage/activity/lifecycle/collaboration/availability를 분리하고 검사/실험/미팅/스튜디오·인계함·통합/장애 작업대·소식/결과 카드를 같은 근거에 연결
  - 우선 이유: 기존 공간의 의미를 정확히 보여준 뒤 방을 더 늘림
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U032](IMPROVEMENT_BACKLOG.md#u032)
  - 완료 기준: 사람/작업/도구 수 구분·한 캐릭터 중복 출현 금지·불명확 Work 제목으로 자리 추정 없음·시각 이동과 실제 업무 단계 분리
  - 상세·출처: [U048](IMPROVEMENT_BACKLOG.md#u048)

- [ ] **U049 — 선택 GitHub Webhook·정합성 갱신**
  - 현재 범위: 제한 polling만 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 명시 PR 조회·제한 polling/cache는 있으나 GitHub Webhook 수신 근거는 확인하지 못했다. [server/github.ts](../server/github.ts) · [server/http.ts](../server/http.ts) · [docs/design/GITHUB_STATUS.md](design/GITHUB_STATUS.md)
  - 잔여 작업: 실측 지연/호출량 필요가 생기면 서명·delivery ID·중복/역순·재전달·payload 상한·정기 재조회와 origin 경계를 구현한다.

  - 적용 내용: 필요한 pull_request/check_run/check_suite action만 수신하고 head/annotation·delivery ID를 읽기 관측에 연결
  - 우선 이유: 현재 조회로 부족한 지연·호출량이 측정되면 전환
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 서명·중복/역순·재전달·payload 제한·누락 정기 재조회·등록 저장소 경계 검증
  - 상세·출처: [U049](IMPROVEMENT_BACKLOG.md#u049)

- [x] **U050 — 명시적인 시연·샘플·공유 카드**
  - 현재 범위: 검증 fixture 기반 있음 · 상대 규모 M
  - 대조 판정 (2026-11-22): **완료**
  - 구현 근거: PR #378 (`6a10fc2`)에서 PC/모바일 진입 링크가 있는 `/demo.html` 고정12방·시간 압축1/2/4·선택 brief JSON/TXT·고정 부모/자식 발언·예시 토큰 카드를 추가했다. 페이지/캔버스 접근성/합성 연결 표시/brief/내보내기 모두 시연으로 표시하며 실제 API/SSE/DB/모델을 사용하지 않는다. [src/demo/model.ts](../src/demo/model.ts) · [src/demo/main.tsx](../src/demo/main.tsx) · [tests/synthetic-demo.test.ts](../tests/synthetic-demo.test.ts) · [시연 계약](design/VISUAL_REGRESSION.md)
  - 잔여 작업: 이 고정 사용자용 시연/공유 기능의 잔여 구현 없음. 임의 URL 세션/실제 사용자 기록을 반입하지 않으며 예시 발언·토큰·시간 압축을 실제 품질/업무/한도 증거로 사용하지 않는다.
  - 완료 검증 (2026-11-22): 고정 head `9eac9ee` CI 성공, 최신 main 합집합 전체1712개·원격17개·타입/빌드·문서892개/2310링크를 통과했다. 직접 검토한19개 기준을 별도2회 재캡처해 모두0픽셀 차이/기준 불변을 확인했다. 동작200/800ms의14,375픽셀 차이도 직접 판정했다. PC1440/390px 시연12방/JSON/압축/끊김/민감 query 배제는 API0/pageerror0/overflow0이다.

  - 적용 내용: 민감 로그 없는 synthetic/staged 데이터·시간 압축·session brief·자식 발언/토큰 카드·실제 화면과 구분
  - 우선 이유: 공유/온보딩을 위해 실제 사용자 원문을 쓰지 않음
  - 선행 조건: [U021](IMPROVEMENT_BACKLOG.md#u021) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 시연임을 항상 표시하고 실제 품질/세션의 증거로 쓰지 않음; 모델 없는 재생·민감 정보 검사
  - 상세·출처: [U050](IMPROVEMENT_BACKLOG.md#u050)


<a id="p3"></a>

## P3 · 제품 범위 확장: 명시적 결정과 새 소유권/비용/권한 계약 뒤 AI 회사·모델 운영

- [ ] **U051 — 검증·승인·병합·배포 정책 엔진**
  - 현재 범위: 제한 실행 정책만 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 읽기 전용 실행 정책과 개발 CI는 있다. 제품의 승인·병합·배포 정책 엔진과는 별개다. [server/execution.ts](../server/execution.ts) · [server/http.ts](../server/http.ts) · [.github/workflows/ci.yml](../.github/workflows/ci.yml)
  - 잔여 작업: 제품 범위 승인 후 권한·실제 검사·사람 결정에 근거한 정책/검토 게이트를 구현한다.

  - 적용 내용: 인증→schema/capability→범위/예산→현실 부작용 승인→실행/거부 감사
  - 우선 이유: 자동 실행 범위 확대의 선행 조건
  - 선행 조건: [U010](IMPROVEMENT_BACKLOG.md#u010) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 감정/메시지/모델 제안이 권한을 바꾸지 않고 실제 테스트/CI/사람 결정을 게이트로 사용
  - 상세·출처: [U051](IMPROVEMENT_BACKLOG.md#u051)

- [ ] **U052 — 목표 분해·DAG 배정·작업 상태 엔진**
  - 현재 범위: 수동 보드만 있음 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 수동 카드·dependsOn·선행 상태 표시만 있으며 목표 자동 분해/배정 엔진의 근거는 확인하지 못했다. [server/board.ts](../server/board.ts) · [src/task-dependencies.ts](../src/task-dependencies.ts) · [docs/design/TASK_DEPENDENCIES.md](design/TASK_DEPENDENCIES.md)
  - 잔여 작업: U026/U042/U051 이후 DAG 분해·배정·차단·허용 상태 전이와 검증 완료 계약을 구현한다.

  - 적용 내용: objective/acceptance/capability·직원 배정·검증 단계·자동 완료의 근거
  - 우선 이유: 실행형 회사로 확대할 때의 핵심 계약
  - 선행 조건: [U026](IMPROVEMENT_BACKLOG.md#u026) · [U042](IMPROVEMENT_BACKLOG.md#u042) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 계획 오류·의존성·차단·허용 상태 전이·검증 완료를 자동 발언과 구분
  - 상세·출처: [U052](IMPROVEMENT_BACKLOG.md#u052)

- [ ] **U053 — 소유 작업 큐·시도·재시도·체크포인트**
  - 현재 범위: 단일 수동 시작만 있음 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 단일 사용자 시작 실행·상태 저장/복구가 있다. 자율 큐·재시도 스케줄러와는 별개다. [server/execution.ts](../server/execution.ts) · [server/store.ts](../server/store.ts) · [docs/design/OWNED_EXECUTION.md](design/OWNED_EXECUTION.md)
  - 잔여 작업: U052/U041/U009 이후 내구 작업 큐·시도·체크포인트·재시작/응답 유실의 중복 부작용 방지를 구현한다.

  - 적용 내용: 독립/의존 작업 스케줄·중단/재개·attempt·반환/실패/한도·중복 방지·워크플로 엔진 비교
  - 우선 이유: 실행 정책·검증 게이트 뒤에 자동화
  - 선행 조건: [U052](IMPROVEMENT_BACKLOG.md#u052) · [U041](IMPROVEMENT_BACKLOG.md#u041) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 응답 유실·재시작·취소·한도에서 중복 외부 변경 없음; 동시성 증가는 별도 검증
  - 상세·출처: [U053](IMPROVEMENT_BACKLOG.md#u053)

- [ ] **U054 — 자동 작업 격리·파일 직렬화·병합 정책**
  - 현재 범위: 작업 방식으로만 사용 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 수동 워크트리 작업 지침과 등록 worktree 검증은 있다. 자동 생성/병합/정리 엔진은 확인하지 못했다. [server/execution-config.ts](../server/execution-config.ts) · [AGENTS.md](../AGENTS.md) · [server/registry.ts](../server/registry.ts)
  - 잔여 작업: 작업 소유권·checkout/산출물 버전·파일 직렬화·충돌/복구/보존 후 정리를 자동 격리 정책으로 구현한다.

  - 적용 내용: 앱 소유 작업별 linked worktree·동일 파일 잠금/직렬·변경 검토·정리
  - 우선 이유: 큐의 실제 변경을 격리해야 함
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013) · [U052](IMPROVEMENT_BACKLOG.md#u052) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 작업/checkout/산출물 버전 검증·충돌·실패 복구·보존 후 정리; 원래 세션 checkout 미변경
  - 상세·출처: [U054](IMPROVEMENT_BACKLOG.md#u054)

- [ ] **U055 — PR/Issue 생성 등 외부 부작용 멱등성**
  - 현재 범위: 읽기 PR 관측만 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 제품 GitHub 연동은 읽기 관측이다. 이 문서 작업의 gh 사용은 제품의 외부 쓰기 구현이 아니다. [server/github.ts](../server/github.ts) · [server/http.ts](../server/http.ts)
  - 잔여 작업: 생성 응답 유실 뒤 외부 ID 복구·권한/저장소/의도 일치·멱등성을 외부 쓰기 기능에 구현한다.

  - 적용 내용: 새 소유 실행의 외부 요청 키·실제 결과 재조회·중복 생성 방지
  - 우선 이유: 실제 외부 쓰기를 허용할 때 필요한 안전 계약
  - 선행 조건: [U051](IMPROVEMENT_BACKLOG.md#u051) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U053](IMPROVEMENT_BACKLOG.md#u053)
  - 완료 기준: 생성 응답 유실 후 외부 ID로 복구·권한/저장소/사용자 의도 일치
  - 상세·출처: [U055](IMPROVEMENT_BACKLOG.md#u055)

- [ ] **U056 — 내구 Message Bus·직원 Inbox**
  - 현재 범위: 수동 인계만 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 수동 인계와 직원 기록이 있으며 내구 직원 메시지 버스/Inbox 도입 근거는 확인하지 못했다. [shared/history.ts](../shared/history.ts) · [server/directory.ts](../server/directory.ts) · [docs/READING_CURRENT_AND_HISTORY.md](READING_CURRENT_AND_HISTORY.md)
  - 잔여 작업: 발신자 인증·공개 범위·민감도·순서/중복/재시도·오프라인·사칭 회귀를 갖춘 메시지 계약을 구현한다.

  - 적용 내용: task/review/question/proposal/objection/decision/handoff/social·corr/reply/artifact·만료·수신·오프라인 큐
  - 우선 이유: 직접 런타임 호출을 줄이고 협업을 추적
  - 선행 조건: [U042](IMPROVEMENT_BACKLOG.md#u042) · [U051](IMPROVEMENT_BACKLOG.md#u051) · [U044](IMPROVEMENT_BACKLOG.md#u044)
  - 완료 기준: 발신자 인증/공개 범위/민감도·순서/중복/재시도·오프라인/사칭 회귀
  - 상세·출처: [U056](IMPROVEMENT_BACKLOG.md#u056)

- [ ] **U057 — 독립 검토·다자 회의·결정 후속 연결**
  - 현재 범위: 두 역할 순차 실험 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 한 파일 버전·두 순차 역할·수동 결론의 제한 실험이 있다. [server/meetings.ts](../server/meetings.ts) · [server/meeting-source.ts](../server/meeting-source.ts) · [tests/meetings.test.ts](../tests/meetings.test.ts)
  - 잔여 작업: 독립 검토·다자 회의·결정 후속 연결을 확장하고 단일 AI 대비 품질/비용 개선·부분 실패·종료를 검증한다.

  - 적용 내용: 의제/권한·독립 의견·증거·반론·책임자 결정·후속 작업·턴/예산/종료
  - 우선 이유: 기존 실험 효용을 확인한 뒤 확대
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013) · [U056](IMPROVEMENT_BACKLOG.md#u056) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 같은 산출물 버전·미합의/부분 실패·종료·단일 AI 대비 품질/비용 개선 검증
  - 상세·출처: [U057](IMPROVEMENT_BACKLOG.md#u057)

- [ ] **U058 — 외부 A2A·MCP·내부 버스 연결**
  - 현재 범위: 신규 조건부 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 외부 A2A/MCP와 내부 직원 버스를 연결한 제품 런타임 근거는 확인하지 못했다. [server/http.ts](../server/http.ts) · [docs/공간확장_작업분해_공동검토_GitHub_설계제안.md](공간확장_작업분해_공동검토_GitHub_설계제안.md)
  - 잔여 작업: U056/U051 후 메시지 인증·스키마·권한 범위 매핑을 구현한다. 현재 개발 에이전트의 MCP 도구를 제품 기능으로 세지 않는다.

  - 적용 내용: 이기종 Agent Card/Task/Message/Artifact와 도구/리소스 어댑터 경계
  - 우선 이유: 실제 외부 상호운용 필요가 있을 때
  - 선행 조건: [U056](IMPROVEMENT_BACKLOG.md#u056) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 메시지 인증/스키마/범위 매핑·GUI 임의 세션 제어로 확대하지 않음
  - 상세·출처: [U058](IMPROVEMENT_BACKLOG.md#u058)

- [ ] **U059 — 소유 터미널·tmux/SSH/샌드박스 복구**
  - 현재 범위: 소유 read-only 실행만 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: Windows Job 기반의 제한된 소유 실행이 있다. [server/codex-driver.ts](../server/codex-driver.ts) · [scripts/codex-job.ps1](../scripts/codex-job.ps1) · [docs/design/OWNED_EXECUTION.md](design/OWNED_EXECUTION.md)
  - 잔여 작업: tmux/SSH/샌드박스의 소유권·인증·연결/프로세스/작업 상태·취소/복구와 플랫폼 차이를 별도 구현·검증한다.

  - 적용 내용: 실행 위치·데몬 PTY/xterm·연결 재개·Windows 대안·모바일 단말
  - 우선 이유: 터미널 제어 수요가 확정된 뒤
  - 선행 조건: [U051](IMPROVEMENT_BACKLOG.md#u051) · [U041](IMPROVEMENT_BACKLOG.md#u041) · [U037](IMPROVEMENT_BACKLOG.md#u037)
  - 완료 기준: 연결/프로세스/작업 상태 분리·인증/취소·소유권·재연결 중복·플랫폼 차이 검증
  - 상세·출처: [U059](IMPROVEMENT_BACKLOG.md#u059)

- [ ] **U060 — 로컬 모델·하드웨어·한국어/JSON 평가**
  - 현재 범위: 환경 정보만 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 로컬 모델 분담은 연구이며 실제 모델/하드웨어 평가 런타임 근거는 확인하지 못했다. [package.json](../package.json) · [docs/AI직원_로컬LLM_Codex_분담설계_조사.md](AI직원_로컬LLM_Codex_분담설계_조사.md)
  - 잔여 작업: 모델/해시/프롬프트 고정과 한국어·JSON·기억 품질, 기존 작업 자원 영향을 평가한 뒤 채택한다.

  - 적용 내용: 실제 CUDA/RAM/VRAM/KV cache·소형 후보/양자화·TTFT/p95/tok/s·1/2/4동시·지속 운용
  - 우선 이유: 실행 비용·품질을 모르고 모델을 선택하지 않음
  - 선행 조건: [U019](IMPROVEMENT_BACKLOG.md#u019) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 정확 모델/해시/프롬프트·기억/한국어 품질·기존 작업 자원 영향 보고
  - 상세·출처: [U060](IMPROVEMENT_BACKLOG.md#u060)

- [ ] **U061 — 평가 후 선택 의미 검색·퍼지 검색**
  - 현재 범위: 신규 실험 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 검색은 literal 규칙 기반이며 의미/퍼지 검색 채택 근거는 확인하지 못했다. [scripts/doc-search.mjs](../scripts/doc-search.mjs) · [shared/memory.ts](../shared/memory.ts)
  - 잔여 작업: 기준선 대비 Recall·오상위·삭제 반영·지연/RAM/VRAM 평가에서 이득이 확인될 때만 도입한다.

  - 적용 내용: 한국어 정답/출처 세트·lexical/FTS 기준선 대비 임베딩·동일 모델·fallback·캐시
  - 우선 이유: 기준 검색이 놓친 사례가 입증되어야 함
  - 선행 조건: [U019](IMPROVEMENT_BACKLOG.md#u019) · [U044](IMPROVEMENT_BACKLOG.md#u044) · [U060](IMPROVEMENT_BACKLOG.md#u060)
  - 완료 기준: Recall/잘못된 상위 결과·삭제 반영·지연/RAM/VRAM 개선 없으면 도입 중단
  - 상세·출처: [U061](IMPROVEMENT_BACKLOG.md#u061)

- [ ] **U062 — 자동 기억 후보·성찰·검토 제안**
  - 현재 범위: 규칙 제안만 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 검토 제안은 수동 노트의 규칙 템플릿이며 자동 기억 추출/성찰이 아니다. [shared/memory.ts](../shared/memory.ts) · [docs/design/MEMORY_RETRIEVAL.md](design/MEMORY_RETRIEVAL.md)
  - 잔여 작업: 허위 출처·인젝션·요약 손실·기억 오염 평가와 별도 승인 경계를 갖춘 후보 생성을 구현한다.

  - 적용 내용: 사건→후보→출처/접근 검증→분류/저장 제안·중요 사건/모순/완료의 reflection
  - 우선 이유: 사실/권한/품질 기준 뒤에 자동화
  - 선행 조건: [U043](IMPROVEMENT_BACKLOG.md#u043) · [U044](IMPROVEMENT_BACKLOG.md#u044) · [U060](IMPROVEMENT_BACKLOG.md#u060)
  - 완료 기준: 허위 출처·인젝션·요약 손실·오염을 평가하고 공식 정책 채택은 별도 승인
  - 상세·출처: [U062](IMPROVEMENT_BACKLOG.md#u062)

- [ ] **U063 — 공유 모델 서버·직원별 격리·역할 분담**
  - 현재 범위: 신규 실험 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 소유 Codex 모델 설정은 있으나 직원 공유 로컬 모델 서버의 구현 근거는 확인하지 못했다. [server/execution-config.ts](../server/execution-config.ts) · [docs/AI직원_로컬LLM_Codex_분담설계_조사.md](AI직원_로컬LLM_Codex_분담설계_조사.md)
  - 잔여 작업: 직원 맥락/기억 격리·자원 상한·대체/중지·모델 없이 읽기 관제 유지 조건으로 서버를 도입한다.

  - 적용 내용: llama.cpp/Ollama 후보·공유 가중치·개인 컨텍스트·규칙/소형/전문 모델 분담
  - 우선 이유: 파일럿 합격 모델만 운영 대상으로 검토
  - 선행 조건: [U060](IMPROVEMENT_BACKLOG.md#u060) · [U044](IMPROVEMENT_BACKLOG.md#u044)
  - 완료 기준: 컨텍스트/기억 누출 없음·자원 상한·대체/중지 경로·읽기 관제는 모델 없이 동작
  - 상세·출처: [U063](IMPROVEMENT_BACKLOG.md#u063)

- [ ] **U064 — 직원별 인지 맥락·모델 경계**
  - 현재 범위: 신규 연구 확장 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 직원 수동 연결과 기록 모델/브랜치 메타데이터는 있다. 직원별 인지 맥락 운영과는 별개다. [shared/directory.ts](../shared/directory.ts) · [shared/session-context.mjs](../shared/session-context.mjs)
  - 잔여 작업: 세션/모델 교체·접근 경계·입력 버전을 재현 가능한 직원 맥락 계약으로 구현한다.

  - 적용 내용: 기억/목표/상태를 직원 컨텍스트로 구성하고 모델을 교체 가능한 추론 도구로 사용
  - 우선 이유: 모델과 인격을 분리해야 지속성이 가능
  - 선행 조건: [U028](IMPROVEMENT_BACKLOG.md#u028) · [U043](IMPROVEMENT_BACKLOG.md#u043) · [U063](IMPROVEMENT_BACKLOG.md#u063)
  - 완료 기준: 세션/모델 교체·접근 경계·입력 버전 재현; 컨텍스트를 사실 보증으로 쓰지 않음
  - 상세·출처: [U064](IMPROVEMENT_BACKLOG.md#u064)

- [ ] **U065 — P0~P4 호출 큐·토큰/대화 비용 제어**
  - 현재 범위: 신규 실험 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 동시1개 실행 제한은 있으나 업무/잡담 우선순위 호출 큐·비용 제어 엔진 근거는 확인하지 못했다. [server/execution.ts](../server/execution.ts) · [docs/IMPROVEMENT_BACKLOG.json](IMPROVEMENT_BACKLOG.json)
  - 잔여 작업: 업무 우선·잡담 생략·동시성/취소·예산·새 오류 사건만 다루는 재개 계약을 구현한다.

  - 적용 내용: 사용자→업무→협업→기억→잡담 우선·일/월 예산·최대 턴·반복 감지
  - 우선 이유: 상시 인지/사회 호출 전에 비용 폭주 방지
  - 선행 조건: [U063](IMPROVEMENT_BACKLOG.md#u063) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 업무 우선·잡담 생략·동시성/취소·과거 오류로 자동 재개하지 않음
  - 상세·출처: [U065](IMPROVEMENT_BACKLOG.md#u065)

- [ ] **U066 — 추론 역할·업무 분류 제안**
  - 현재 범위: 수동 역할/일부 분류 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 수동 역할/단계와 규칙 기반 활동 분류는 있으나 모델 역할 추론 제안의 구현 근거는 확인하지 못했다. [shared/directory.ts](../shared/directory.ts) · [src/office-state.ts](../src/office-state.ts)
  - 잔여 작업: 출처/JSON 검증과 수동/추론 역할 분리를 구현하고 자동 승인·차단·기억 확정을 금지한다.

  - 적용 내용: 작업 설명/명령 AST·복합 명령의 역할/위험 후보·근거/불확실성 표시
  - 우선 이유: 규칙으로 못 푼 실제 사례에 한정
  - 선행 조건: [U025](IMPROVEMENT_BACKLOG.md#u025) · [U060](IMPROVEMENT_BACKLOG.md#u060) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 추론/수동 역할 구분·JSON/출처 검증·자동 승인/차단/기억 확정 없음
  - 상세·출처: [U066](IMPROVEMENT_BACKLOG.md#u066)

- [ ] **U067 — 등록 서비스/Android 앱의 실행 계측**
  - 현재 범위: 별도 범위 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 등록 저장소의 에이전트 기록 관찰이며 임의 서비스/Android 앱 실행 계측은 아니다. [server/collector.ts](../server/collector.ts) · [shared/contracts.ts](../shared/contracts.ts)
  - 잔여 작업: 새 관측 대상·인증·이벤트 범위와 실제 서비스/앱 상태를 정의·검증한다.

  - 적용 내용: 공식·허용 인터페이스가 있는 애플리케이션의 실제 런타임 상태를 별도 어댑터로 수집
  - 우선 이유: 코딩 세션 활동을 앱 작동으로 오해하지 않음
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U033](IMPROVEMENT_BACKLOG.md#u033)
  - 완료 기준: 관측 대상/인증/이벤트 범위를 정의하고 실제 앱 상태로 검증
  - 상세·출처: [U067](IMPROVEMENT_BACKLOG.md#u067)

- [ ] **U068 — 확인된 한도 오류의 충전실·복구 판단**
  - 현재 범위: 범위 unknown으로 보류 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 한도 근거는 표시하되 계정/모델 적용 범위 미확인으로 충전실 자동 이동/재개는 보류한다. [src/usage-state.ts](../src/usage-state.ts) · [src/rooms.ts](../src/rooms.ts) · [docs/design/USAGE_EVIDENCE.md](design/USAGE_EVIDENCE.md)
  - 잔여 작업: 실제 한도 오류·가용성·권한·중복 사건·수동 재개를 확인하는 상태 계약을 구현한다. 채팅 heartbeat 지침을 앱 런타임 구현으로 세지 않는다.

  - 적용 내용: 계정/모델·한도 종류·오류/실행·초기화가 증명될 때만 대기 표시; 재개 정책은 별도 결정
  - 우선 이유: 토큰 사용량만으로 잔여/복구를 추정하면 오동작
  - 선행 조건: [U024](IMPROVEMENT_BACKLOG.md#u024) · [U041](IMPROVEMENT_BACKLOG.md#u041) · [U053](IMPROVEMENT_BACKLOG.md#u053)
  - 완료 기준: 지난 오류·수동 재개·범위 불명확·대기 중복에서 자동 처리 없음; 실제 가용성/권한 확인
  - 상세·출처: [U068](IMPROVEMENT_BACKLOG.md#u068)


<a id="p4"></a>

## P4 · 장기 실험·보류: 인지/사회 효과 또는 엔진·미술·패키징 필요성이 입증될 때

- [ ] **U069 — 지속 인지 상태·BDI·성격/신념/목표**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 수동 프로필 기반이 있으며 지속 BDI·성격/신념/목표 엔진은 연구다. [shared/directory.ts](../shared/directory.ts) · [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 경험/성향/목표의 행동 차이·믿음 정정·모델/세션 교체 지속성을 구현·평가한다.

  - 적용 내용: Big Five·학습 선호·일시 상태·근거 있는 신념·goal/intention·ID/버전
  - 우선 이유: 현재 관제보다 제품 범위·평가 부담이 큼
  - 선행 조건: [U064](IMPROVEMENT_BACKLOG.md#u064) · [U062](IMPROVEMENT_BACKLOG.md#u062) · [U065](IMPROVEMENT_BACKLOG.md#u065)
  - 완료 기준: 경험/성향/목표별 차이·믿음 정정·모델/세션 교체 후 유지
  - 상세·출처: [U069](IMPROVEMENT_BACKLOG.md#u069)

- [ ] **U070 — 인지 평가·행동 후보·효용·정책 기록**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 허용 실행의 제한은 있으나 인지 효용/행동 후보 평가기는 연구다. [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md) · [server/execution.ts](../server/execution.ts)
  - 잔여 작업: 당시 입력·허용 후보·실험 가중치·정책 판단을 기록하는 인지 평가를 구현한다.

  - 적용 내용: 지각/회수/Appraisal/목표/후보→정책 필터→선택·실제 입력/점수/근거 로그
  - 우선 이유: 인지 저장과 권한 경계가 먼저 필요
  - 선행 조건: [U069](IMPROVEMENT_BACKLOG.md#u069) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 허용 후보만 선택·가중치는 실험 가설·사후 합리화 대신 당시 근거로 설명
  - 상세·출처: [U070](IMPROVEMENT_BACKLOG.md#u070)

- [ ] **U071 — 관찰–학습–성찰 피드백**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 규칙형 수동 노트 검토 기반만 있으며 관찰–학습–성찰 피드백은 연구다. [shared/memory.ts](../shared/memory.ts) · [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 오류 믿음 정정·모순 보존·근거 없는 자동 정책 승격 방지와 피드백 평가를 구현한다.

  - 적용 내용: 실행 결과와 개인 해석을 다음 기억·신념·선호·계획에 반영
  - 우선 이유: 잘못된 학습/기억 누적을 먼저 통제
  - 선행 조건: [U070](IMPROVEMENT_BACKLOG.md#u070) · [U062](IMPROVEMENT_BACKLOG.md#u062)
  - 완료 기준: 오류 믿음 정정·모순 보존·근거 없는 자동 정책 승격 없음
  - 상세·출처: [U071](IMPROVEMENT_BACKLOG.md#u071)

- [ ] **U072 — 인지·페르소나 인과 효과 평가**
  - 현재 범위: 연구 검증 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 지속 인지/페르소나의 인과 효과를 검증한 제품 평가 근거는 확인하지 못했다. [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 반례·정보 부족·약속 충돌·권한 밖 요청·모델 교체의 대조 평가셋과 개선 분포를 마련한다.

  - 적용 내용: 성격만의 통제군·모델/시드/세션 반복·모듈 ablation·행동 일관성
  - 우선 이유: 그럴듯한 말투와 기능적 개선을 분리
  - 선행 조건: [U069](IMPROVEMENT_BACKLOG.md#u069) · [U070](IMPROVEMENT_BACKLOG.md#u070)
  - 완료 기준: 정보 부족/반례/약속 충돌/권한 밖 요청·모델 교체에서 개선 분포 확인
  - 상세·출처: [U072](IMPROVEMENT_BACKLOG.md#u072)

- [ ] **U073 — OCC 사건 평가·PAD 감정·감쇠**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: OCC/PAD 감정 식은 연구 가설이며 실제 관측 상태와 분리돼 있다. [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 시간/성격별 반응·감쇠와 실제 행동 효과의 ablation을 구현·평가한다.

  - 적용 내용: 성향/경험/관계의 반응 입력·중요도/시간·안정점·범위·행동/기억 영향
  - 우선 이유: 인지·행동 선택이 먼저 있어야 효과 평가 가능
  - 선행 조건: [U070](IMPROVEMENT_BACKLOG.md#u070) · [U072](IMPROVEMENT_BACKLOG.md#u072)
  - 완료 기준: 실험식임을 표시하고 시간/성격별 반응·실제 행동 효과를 ablation으로 확인
  - 상세·출처: [U073](IMPROVEMENT_BACKLOG.md#u073)

- [ ] **U074 — 6차원 방향성 관계와 사건 이력**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 직원 수동 연결은 있으나 방향성 사회 관계와 사건 원장은 연구다. [shared/directory.ts](../shared/directory.ts) · [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 관계 변화의 사건 경로·행동 영향·재시작 보존과 권한/테스트 우회 방지를 구현한다.

  - 적용 내용: 신뢰/호감/존경/친숙/갈등/호혜·비대칭·버전/시간·비판/갈등 복합 효과
  - 우선 이유: 증거 없는 호감 수치부터 추가하지 않음
  - 선행 조건: [U073](IMPROVEMENT_BACKLOG.md#u073) · [U043](IMPROVEMENT_BACKLOG.md#u043)
  - 완료 기준: 변화가 사건 경로로 설명되고 권한/테스트 우회 없음·행동 영향/재시작 검증
  - 상세·출처: [U074](IMPROVEMENT_BACKLOG.md#u074)

- [ ] **U075 — 업무와 분리한 ABM World Engine**
  - 현재 범위: 장기 연구 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 office runtime은 관찰 장면이며 별도 권한/사건 원장의 ABM World Engine이 아니다. [src/office/runtime.ts](../src/office/runtime.ts) · [docs/YBH_Company_Integrated_Research_2026-10-28.md](YBH_Company_Integrated_Research_2026-10-28.md)
  - 잔여 작업: simulation ID·world event log·회사 실행과 분리된 상태/권한·부작용 mock을 구현한다.

  - 적용 내용: agents/environment/actions/interactions/institutions/history·권위 상태·행동 제안/규칙/트랜잭션
  - 우선 이유: 실제 관제와 가상 생활의 데이터/권한 분리 필요
  - 선행 조건: [U051](IMPROVEMENT_BACKLOG.md#u051) · [U070](IMPROVEMENT_BACKLOG.md#u070)
  - 완료 기준: 회사 엔진과 별도 권한·상태·world event log·simulation ID·부작용 mock
  - 상세·출처: [U075](IMPROVEMENT_BACKLOG.md#u075)

- [ ] **U076 — 실제/가상 시간·직원 일정·정지/가속**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 시각 애니메이션 시간은 있으나 지속 직원 일정·가상 시간 엔진과는 별개다. [src/office/action-cycle.ts](../src/office/action-cycle.ts) · [docs/YBH_Company_Integrated_Research_2026-10-28.md](YBH_Company_Integrated_Research_2026-10-28.md)
  - 잔여 작업: 실제/가상 시간·정지/가속·중단 복원·동일 상태 재생을 구현한다.

  - 적용 내용: tick/step·일정·앱 종료/절전 정책·일시정지 후 새 행동 금지
  - 우선 이유: 세계 엔진의 재현 가능한 시간 계약 필요
  - 선행 조건: [U075](IMPROVEMENT_BACKLOG.md#u075)
  - 완료 기준: 실시간/가속/정지 전이·중단 복원·재생 상태가 동일
  - 상세·출처: [U076](IMPROVEMENT_BACKLOG.md#u076)

- [ ] **U077 — 지각 라우터·직원별 정보 비대칭**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 직원별 인지 지각/정보 비대칭 라우터의 구현 근거는 확인하지 못했다. [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 허가된 지각만 전달하고 객관 사건·관찰·해석을 분리하는 라우터를 구현한다.

  - 적용 내용: 직접 관찰·공식 문서·정당한 메시지로만 사건 전달
  - 우선 이유: 사회 기억의 사생활·사실 경계를 강제해야 함
  - 선행 조건: [U075](IMPROVEMENT_BACKLOG.md#u075) · [U044](IMPROVEMENT_BACKLOG.md#u044) · [U056](IMPROVEMENT_BACKLOG.md#u056)
  - 완료 기준: 허가되지 않은 정보를 자동으로 알지 못하고 관찰/해석/객관 사건 분리
  - 상세·출처: [U077](IMPROVEMENT_BACKLOG.md#u077)

- [ ] **U078 — 정보 전파·소문·변형·정정**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 공유 수동 노트 검색은 있으나 소문 전파·변형·정정 엔진과는 별개다. [shared/memory.ts](../shared/memory.ts) · [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 명시 전파 경로와 검증 전 사실 승격 금지·정정 전파를 구현한다.

  - 적용 내용: 최초 출처·전달/수신자·시각·내용 변형·승인/사실 상태와 전파 그래프
  - 우선 이유: 전달 경로가 있어야 사회 변화 설명 가능
  - 선행 조건: [U077](IMPROVEMENT_BACKLOG.md#u077) · [U043](IMPROVEMENT_BACKLOG.md#u043)
  - 완료 기준: 전파 없이 기억 공유되지 않고 소문은 검증 없이 공식 사실이 되지 않음
  - 상세·출처: [U078](IMPROVEMENT_BACKLOG.md#u078)

- [ ] **U079 — 자발 이동·대화·도움·협력**
  - 현재 범위: 장기 연구 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 기록상 활동에 따른 시각 이동은 있으나 자발 사회 행동 엔진이 아니다. [src/office/navigation.ts](../src/office/navigation.ts) · [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 자발 이동/대화/도움/협력과 호출 예산·무한 대화 방지·가속 세계의 현실 도구 차단을 구현한다.

  - 적용 내용: 일정·직접 메시지·중요 사건에만 인지 활성; 규칙 이동·제안 행동·예산/종료
  - 우선 이유: 세계/메시징/예산을 갖춘 뒤 최소 범위 시험
  - 선행 조건: [U076](IMPROVEMENT_BACKLOG.md#u076) · [U077](IMPROVEMENT_BACKLOG.md#u077) · [U065](IMPROVEMENT_BACKLOG.md#u065) · [U074](IMPROVEMENT_BACKLOG.md#u074)
  - 완료 기준: 무한 대화·매프레임 호출 없음·가속 세계에서 현실 도구 차단
  - 상세·출처: [U079](IMPROVEMENT_BACKLOG.md#u079)

- [ ] **U080 — 집단·규범·전문가·병목 네트워크**
  - 현재 범위: 연구 검증 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 집단/규범/전문가/병목의 사회 네트워크 인과 실험 근거는 확인하지 못했다. [docs/YBH_Company_Integrated_Research_2026-10-28.md](YBH_Company_Integrated_Research_2026-10-28.md)
  - 잔여 작업: 프롬프트·난수·버그 효과를 분리하고 공식 정책 채택은 별도 승인하는 실험을 설계한다.

  - 적용 내용: 중심성·상호작용 다양성·도움/갈등·소집단·정보 병목·비공식 관행 분석
  - 우선 이유: 패턴이 생겼다는 주장보다 인과 평가 필요
  - 선행 조건: [U078](IMPROVEMENT_BACKLOG.md#u078) · [U079](IMPROVEMENT_BACKLOG.md#u079)
  - 완료 기준: 프롬프트/난수/버그와 구분; 공식 회사 정책은 별도 승인
  - 상세·출처: [U080](IMPROVEMENT_BACKLOG.md#u080)

- [ ] **U081 — ODD·5명/30일·24시간 사회 파일럿**
  - 현재 범위: 연구 검증 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 5명/가상30일/24시간은 후속 실험 조건이다. #332의 관찰 시험과도 별개다. [docs/YBH_Company_Integrated_Research_2026-10-28.md](YBH_Company_Integrated_Research_2026-10-28.md) · [docs/READING_CURRENT_AND_HISTORY.md](READING_CURRENT_AND_HISTORY.md)
  - 잔여 작업: ODD와 기능 불변·품질·비용·사회 인과성 실측을 갖춘 파일럿을 실행한다. 연구 목표를 실측으로 세지 않는다.

  - 적용 내용: 성격만/+기억/+감정관계/+자율 세계 대조·시드/모델 반복·15개 지표·원로그
  - 우선 이유: 장기 사회 효과/비용을 검증할 최종 단계
  - 선행 조건: [U080](IMPROVEMENT_BACKLOG.md#u080) · [U072](IMPROVEMENT_BACKLOG.md#u072) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 기능 불변·품질 개선·비용 수용·사회 인과성 모두 보고; 가상 목표를 실측으로 표시하지 않음
  - 상세·출처: [U081](IMPROVEMENT_BACKLOG.md#u081)

- [ ] **U082 — 시간·관계 질의용 지식 그래프**
  - 현재 범위: 조건부 보류 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 수동 노트 검색이며 시간/관계 질의용 지식 그래프는 채택되지 않았다. [shared/memory.ts](../shared/memory.ts) · [docs/AI직원_성격_관계_기억_연구설계.md](AI직원_성격_관계_기억_연구설계.md)
  - 잔여 작업: 복잡 질의의 누락/시간 오답 개선과 삭제·추출·운영 비용을 기준선과 비교한 뒤 도입한다.

  - 적용 내용: 관계형+검색을 기본으로 Graphiti/Zep 계열 선택 비교
  - 우선 이유: 현재 작은 노트에 그래프 DB 강제할 이유 부족
  - 선행 조건: [U061](IMPROVEMENT_BACKLOG.md#u061) · [U062](IMPROVEMENT_BACKLOG.md#u062)
  - 완료 기준: 복잡 질의의 누락/시간 오답을 기준선 대비 줄이고 삭제/추출/운영 비용 평가
  - 상세·출처: [U082](IMPROVEMENT_BACKLOG.md#u082)

- [ ] **U083 — 테마·글꼴·반려동물·낮밤 선택**
  - 현재 범위: 일부 외형 선택 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 직원 외형 선택/보존 기반은 있다. 테마·글꼴·반려동물·낮밤의 전체 확장은 별개다. [shared/appearance.ts](../shared/appearance.ts) · [src/office/use-appearances.ts](../src/office/use-appearances.ts)
  - 잔여 작업: 확장 수요가 있을 때 권리·접근성·성능·관측 의미를 보존하는 선택 기능을 구현한다.

  - 적용 내용: 구역/레이아웃·공유 에셋팩·사용자 미술 선호와 장식 행동
  - 우선 이유: 관제 신뢰도보다 낮은 우선순위
  - 선행 조건: [U030](IMPROVEMENT_BACKLOG.md#u030) · [U047](IMPROVEMENT_BACKLOG.md#u047) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 원작/라이선스·성능·접근성·정보 의미를 보존하며 장식을 실제 업무로 표시하지 않음
  - 상세·출처: [U083](IMPROVEMENT_BACKLOG.md#u083)

- [ ] **U084 — 독립 데스크톱·Android/iOS 포장**
  - 현재 범위: 조건부 보류 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 Vite 웹/모바일 화면이며 독립 데스크톱·Android/iOS 패키징 근거는 확인하지 못했다. [package.json](../package.json) · [src/mobile/MobileOffice.tsx](../src/mobile/MobileOffice.tsx)
  - 잔여 작업: 플랫폼 빌드 환경·권한·실기 복귀·유지 비용을 확인한 뒤 포장한다.

  - 적용 내용: 현재 웹과 조회 계약 재사용·플랫폼별 서명/배포/업데이트/복귀 시험
  - 우선 이유: PWA/웹으로 충족되지 않는 요구가 있어야 함
  - 선행 조건: [U039](IMPROVEMENT_BACKLOG.md#u039) · [U047](IMPROVEMENT_BACKLOG.md#u047)
  - 완료 기준: 플랫폼 빌드 환경·유지 비용·권한·실기 복귀 검증; PC만으로 iOS 빌드 가능하다고 가정하지 않음
  - 상세·출처: [U084](IMPROVEMENT_BACKLOG.md#u084)

- [ ] **U085 — 절차적 스프라이트·저비용 공간 시안**
  - 현재 범위: 조건부 보류 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 기존 PNG 원본 가공/카탈로그 생성은 있으나 절차적 생성 도입 비교 완료가 아니다. [scripts/prepare-office-assets.mjs](../scripts/prepare-office-assets.mjs) · [docs/design/ASSETS.md](design/ASSETS.md)
  - 잔여 작업: 권리·규격·알파·가림·접점·가독성·메모리를 기준선과 비교하고 기존 원본을 보존한다.

  - 적용 내용: CanvasTexture 등으로 프로토타입을 만들고 기존 시각과 비교
  - 우선 이유: 새 미술/시안이 실제로 필요한 때
  - 선행 조건: [U047](IMPROVEMENT_BACKLOG.md#u047) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 개별 라이선스·규격·알파·가림·접점·가독성·메모리 비교; 기존 원본 보존
  - 상세·출처: [U085](IMPROVEMENT_BACKLOG.md#u085)

- [ ] **U086 — PixiJS/Phaser/3D·새 3D 에셋 비교**
  - 현재 범위: 명시적 보류 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 현재 Canvas 렌더러를 유지하며 PixiJS/Phaser/3D 전면 교체는 명시적으로 보류돼 있다. [src/Office.tsx](../src/Office.tsx) · [package.json](../package.json)
  - 잔여 작업: 동일 fixture에서 필요한 개선과 이전 비용을 입증하기 전에는 엔진을 교체하지 않는다.

  - 적용 내용: Canvas로 해결 못한 요구/병목일 때만 scene graph/GPU/게임 기능·Kenney 후보를 별도 시제품 평가
  - 우선 이유: 접점·모바일·자산·회귀 재검증 비용이 큼
  - 선행 조건: [U032](IMPROVEMENT_BACKLOG.md#u032) · [U009](IMPROVEMENT_BACKLOG.md#u009) · [U047](IMPROVEMENT_BACKLOG.md#u047)
  - 완료 기준: 동일 fixture 비교에서 필요한 개선과 이전 비용 입증 전 전면 교체하지 않음
  - 상세·출처: [U086](IMPROVEMENT_BACKLOG.md#u086)

- [ ] **U087 — 캐릭터·가구·방 시안의 선택적 확장**
  - 현재 범위: 기존 16종/12방 있음 · 상대 규모 L
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: 기존16종/12방·원본/프롬프트·접점 기반은 있다. 추가 시안 확장의 전체 수용은 별개다. [src/office/room-designs.json](../src/office/room-designs.json) · [shared/appearance.ts](../shared/appearance.ts) · [docs/U011_VISUAL_REVIEW_2026-11-01.md](U011_VISUAL_REVIEW_2026-11-01.md)
  - 잔여 작업: 선택 확장 때 원문/선택본 보존과 종별 접점·애니메이션·모바일 검증을 완료한다. 가상 경력을 실경험으로 기록하지 않는다.

  - 적용 내용: 동물 후보·회사 가상 설정·기물/공간 시안은 창작 제안으로 유지하고 필요 항목만 제작
  - 우선 이유: 기존 동작·관측 의미를 깨뜨리지 않는 선택 미술 과제
  - 선행 조건: [U047](IMPROVEMENT_BACKLOG.md#u047) · [U006](IMPROVEMENT_BACKLOG.md#u006) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 원문/프롬프트/선택본 보존·종별 접점/애니메이션/모바일 시험·가상 경력과 실경험 분리
  - 상세·출처: [U087](IMPROVEMENT_BACKLOG.md#u087)

- [ ] **U088 — 필요성 입증 후 LoRA·파인튜닝**
  - 현재 범위: 명시적 조건부 보류 · 상대 규모 XL
  - 대조 판정 (2026-11-22): **조건부 대기**
  - 구현 근거: LoRA/파인튜닝은 필요성 입증 뒤의 연구이며 학습 파이프라인 채택 근거는 확인하지 못했다. [docs/AI직원_로컬LLM_Codex_분담설계_조사.md](AI직원_로컬LLM_Codex_분담설계_조사.md) · [package.json](../package.json)
  - 잔여 작업: 기본 모델·맥락·검색·프롬프트로 해결되지 않는 실패가 남을 때 평가셋·권리·자원·퇴행/원복을 검증한다.

  - 적용 내용: 기본 모델·컨텍스트·검색·프롬프트 개선 뒤 남는 실패에 한정해 학습 실험
  - 우선 이유: 현재 자원과 검증되지 않은 품질 가설로 학습부터 시작하지 않음
  - 선행 조건: [U060](IMPROVEMENT_BACKLOG.md#u060) · [U064](IMPROVEMENT_BACKLOG.md#u064) · [U072](IMPROVEMENT_BACKLOG.md#u072)
  - 완료 기준: 같은 평가셋의 개선·자원/학습데이터 권리·퇴행·원복을 확인한 경우에만 채택
  - 상세·출처: [U088](IMPROVEMENT_BACKLOG.md#u088)

## 확인 명령

### 이번 대조의 실행 결과 (2026-11-22, #339)

- 기준 tree: `9cf095644fccbd2cf4d67f16b9bb0aeec4e88f46`. 이 변경은 체크리스트·탐색 안내만 수정하며 제품 코드는 바꾸지 않는다.
- `yarn install --frozen-lockfile`: exit 0. 선택 의존성 cpu-features의 컴파일러 탐지 실패와 emnapi peer 경고는 남았으나 타입/빌드·아래 회귀는 통과했다.
- `node --import tsx --test --test-concurrency=2 tests/*.test.ts`: 1,527개 통과, 실패/취소/건너뜀0. Hook 이력·권한 알림·관찰/건강도·공간/모바일·History·소유 실행 등의 기존 회귀를 포함한다.
- `yarn test:remote`: 17개 통과, 실패/건너뜀0. 원격 중계 합성/loopback 회귀이며 실제 ngrok 로그인/휴대폰 검증은 아니다.
- `node --test tests/doc-dispositions.test.mjs scripts/doc-search.test.mjs scripts/artifact-provenance.test.mjs scripts/capture-staging.test.mjs scripts/icon-export-staging.test.mjs`: 55개 통과, 실패/건너뜀0. 위 TypeScript 테스트 실행과 다른 집합이다.
- `yarn build`: TypeScript 검사와 Vite production 빌드 통과. 브라우저/실제 기기·운영 서버/DB·장시간 시험은 이번에 실행하지 않았다.
- `node scripts/improvement-backlog.mjs --check`: 88개 ID/원문/순서/선행·13개 출처 hash·생성 대장 일치. 완료 체크4개.
- `node scripts/docs-register.mjs --check`: 891개 자료의 목록/역할·로컬 안내 링크 검사 통과. 모든 본문 최신성 검증과 구분한다.
- `node scripts/check-current-contracts.mjs`: 12방·40작업점·등록3프로젝트·공유 모바일 렌더러/로컬 링크 일치.
- `node scripts/check-doc-dispositions.mjs`: U006의23개·U007의60개 원래 대상 경로 포괄 일치. 이 기계 검사와 앞서 수행한 도입부/계약/보존 처분 대조는 다른 근거다.

로컬 로그: `output/checklist-audit/unit.log`, `remote.log`, `document-tools.log`, `build.log`. Git 무시 출력이므로 PR에 배포된 근거 파일로 해석하지 않는다. 각 완료 항목에 적은 구현 커밋은 기존 main에 포함된 커밋이며 이 문서 갱신이 새 기능을 만든 것은 아니다.

```powershell
node scripts/improvement-backlog.mjs --check
node scripts/docs-register.mjs --check
```

체크리스트 생성과 88개 개선의 실제 구현은 별개다. 우선순위·조건부 보류·기존 기능의 경계는 통합 대장을 따른다.


## 2026-11-22 추가 머지·원래33개 관제 체크포인트

PR #356 `debd901`의 apply CLI Git/worktree 경계, PR #357 `12bdd084`의 탐색/즐겨찾기, PR #360 `e8c78ab`의 파일/검토/게이트를 exact-head CI 성공과 불변 소스/검증 근거 검토 후 머지했다. 원래33개 중9개 완료/24개 진행이다. U017은 주요 키보드/터치 브라우저 흐름이 통과했으나 실제 IME/NVDA 수용은 미확인으로 유지한다. 새 사용량 원장 #359와 소유 실행 예산 #363은 진행 중이며 이 체크포인트에서 완료 처리하지 않는다. #361 검색/재생과 #362 이미지 export, #364 관계/작업대 후보도 머지 전이다. 앞선1544개 통합 검증은 당시1b06c61의 결과이며 새 후보의 현재 검증 수로 재사용하지 않는다.


### #364/#361/#366 후속 확정

main `5bffa38e` 관계/작업대·`bcb5cbde` 검색/재생/삭제 무효화·`97b5a014` PNG/GIF를 CI 성공과 검토 후 머지했다. 원래33개 중14개 완료, 나머지19개다. #359 기간 원장과 #367 실행 예산은 후보이며 아직 완료 체크하지 않는다. #365 설정/어댑터, #368 이력 분석, #369 경량/모바일을 계속 진행한다. 실제 휴대폰은 직접 조회에서 연결0대이며 실기 설치/인증·WiFi/LTE/잠금 수용은 미확인이다. 기존 수동/가상/관측·누계/청구·기록상 구간/실제 쓰기·시각 이동/실제 업무의 경계를 유지한다.


### 원본 기능 완료 기준 재대조 정정 (2026-11-22)

최초 감사는 U001/U004/U017의 미확인 실환경 수용을 원본 JSON의 기능 AC보다 넓게 필수화했다. 담당자와 별도 에이전트가 원문·현재 코드·검증을 다시 대조해 기능 완료 판정을 정정했다. 실제 IME/NVDA/설치본 연결·제공자 생존·사건 시계차/지연의 미확인은 그대로이며 완료된 실환경 시험으로 표현하지 않는다. U039는 원래 AC에 실기 Wi-Fi/LTE/잠금/재부팅을 명시하므로 계속 부분이다. U008/U009/U010/U039/U047의 남은 범위는 유지하며 U023은 PR #392의 별도 기능 수용 근거로 완료했다. 원본 JSON·ID·선행·scope/acceptance는 변경하지 않았다.


## 2026-11-22 후속 검증·문서 통합 (#403)

PR #405의 개발 정적 파일 보완으로 U010을 다시 완료로 판정한다. 원본33개 중 완료29개, 잔여 U008/U009/U039/U047의4개다. 앞선 부분 복구/발견 기록은 당시 이력으로 보존한다. 원래 scope/acceptance를 변경하지 않았다.

기계 변환은31개 명시 recipe로 확장했다. [추가6개 실제 실행 요약](provenance/mechanical-transform-acceptance-4.json)은 floor/mobile의5회 source `7225067`과 작업 집합의1회 source `42a728d`를 구분한다. 작업 집합의 실패2회는 별도 UUID로 보존했다. 최종141개 파일은 study3개(항상2x)와 full catalog의 v1 재사용을 포함하며 1x 1,736,621B/decoded20,807,680B, 2x5,426,139B/decoded61,997,056B로 원래8MiB/64MiB 예산을 통과했다. GPU/브라우저 실제 피크 측정은 아니다. 과거 생성/권리·전체 캡처 경로 완료나 공개 채택은 주장하지 않는다.

PR #406 고정 `4573ff1`은 CI 전체1846개/원격18개와 관련검사·타입/빌드·실제5프로필 후 `576dfce`로 머지했다. 실제 실행별 source/PNG/실패/종료 이력은 모바일 검증 문서에 분리했으며 터치 에뮬레이션을 U039 실기기 완료로 세지 않는다.

PR #409 고정 `22ac408`은 CI 전체1857개/원격18개·관련13개·타입/빌드 후 `f1ba19a`로 머지했다. 검토된 새 검사기의 자기 Job 소속 읽기1회는 present였고, Job 변경·다른 process 조회·8시간 시험은0이다. caller/ancestor 권한·향후 시험 장치 수용을 뜻하지 않으며 U009은 계속 부분이다. [#407 기록](design/PRIORITY_RELEASE.md)의 정확한 source/EXE hash·단일 표본 한계를 유지한다.

추가 생산자 독립 검토에서 경로 ID·device 토큰·prompt/reference hash 경계를 보완했다. source `b157759`의 등록 재검증은 새 UUID `4712172b`로 통과했으며 과거 source의 다른5회 및 최종 작업 집합과 구분한다. 이전 root head `202595d`의 로컬 전체는1855개 중1851개 통과/4개 시간 제한 실패였다. 동일 실패 검사4개를 포함한 관련32개는 별도 실행에서 통과했으며 이전 전체를 성공으로 바꾸지 않는다. 원래 timeout이나 제품 예산을 완화하지 않았다. 최종 head의 전체/CI 결과는 이후 확정 기록을 따른다.

후속 source `4f4faa4`는 로컬 전체1863개가 동시성4로 통과했다(실패/취소/skip0,355초). 제품 timeout/예산과 test assertion은 유지했다. 이후 PR #404의 방 캡처 통합 main `bedb820`을 병합했다. #404 고정 `8bb05cb`의 associated CI는1863개/원격18개 성공이며 앞선 로컬 전체와 서로 다른 tree다. 방 캡처 실제3회의 source·브라우저 실행 파일 미귀속·과거38/현재40 작업점 구분은 해당 검증 기록을 유지한다. 통합 tree 관련22개·타입/production build(29.53초)·문서898개/링크2328개 검사는 통과했으며 최종 CI는 별도 결과를 따른다.

## 2026-11-22 후속 실행 근거 통합 (#416)

PR #410 고정 `a170850`의 최종 associated CI는 전체1875개/원격18개·실패/취소/skip0, 타입/빌드·문서 검사 성공이었다. 독립 검토 후 `0ab770f`로 머지했다. 앞선 로컬1863개/통합 관련22개는 각각의 tree 범위로 보존한다. 새 UUID의6개 recipe 성공7회는 원래 생성/권리 인증이나 공개 채택이 아니다.

PR #411 고정 `4c711c1`은 associated CI 전체1882개/원격18개·실패/취소/skip0과 관련7개·타입/production build·문서 검사를 확인해 `0249174`로 머지했다. 실제 별도 모바일 시안8체크/PNG3장은 source `8b38e7b`에서 실행했고, 후속 head는 선택 권한 helper2개를 포함한14개 source 보관·끝 해시와 private/device 사전 거부를 보완했다. 두 범위를 합쳐 후속 head에서 UI를 다시 실행한 것으로 쓰지 않는다. 원래 U008/U047 전체 출처/권리와 U039 실기기 수용은 계속 미완료다.

PR #414 고정 `e400ff1`은 associated CI 전체1891개/원격18개·실패/취소/skip0, 관련11개·타입/빌드·문서 검토 후 `098e254`로 머지했다. 실제 browser pin smoke는 clean `33ded72`의 run `70931174` 정확1회다. 보고 버전157.0.8103.80, 선택4,149,912바이트 launcher/metadata 전후 SHA·pin/plan/result 연결·소유 CLI와 listener 종료를 확인했다. 최종 main 통합 뒤 해당 helper/common CLI source는 같았고 실제 실행을 반복하지 않았다. CDP 실패 조건 변화 근거가 없어 재호출하지 않았으며 process image·과거 캡처 귀속·선택 밖 DLL/버전 폴더·전체 권리는 unknown이다. 준비 중 소스 편집과 겹친 4a localfull은 성공 수용으로 세지 않고 최종 exact CI와 분리했다. U047 전체 완료는 아니다.

### GitHub CI 미실행의 범위와 로컬 통합

PR #418 고정 `1c3bce3`의 CI run `44975919066`은 steps0·실행 전 중단이었다. GitHub check annotation은 최근 계정 결제 실패 **또는** 지출 한도 확인 필요를 안내했다. 둘 중 어느 원인인지 확정하거나 코드 검사 실패로 해석하지 않는다. 처음에는 담당자가 CI 성공을 필수 머지 조건으로 두고 보류했으나, main API의 `protected:false`, 필수 checks/context 없음·enforcement off와 AGENTS/CLAUDE의 로컬 테스트·타입·빌드 요건을 확인해 그 자체 기준을 정정했다. 사용자 결제 확인 요청은 철회했고 정상 위임 범위의 일반 PR·머지를 진행했다. 결제/한도 변경·수동 CI 반복 재실행·admin/skip/workflow/base 우회는 하지 않았다. 자동 workflow의 CI 미실행은 그대로 기록한다.

통합 source는 PR #418 `1c3bce3`·#419 `42ef922`·#420 `8c9d0e7`이다. 실제 캡처는 각각 #413 `9f8115a`/run `67bee9ec`(12방·40작업점·47자산·18PNG), #415 `e63e1fc`/run `cfb7d369`(56/56 감사2개·8case·9PNG), #417 `d421099`/run `215f037a`(기존UI 단언34개·성공3PNG)였다. root가 sidecar 각각34/68/70파일의 유효성·source/해시·소유 자원 종료를 재대조했다. 다른 tree의 검사 수를 합산하거나 후속 코드에서 이미지를 다시 캡처했다고 쓰지 않는다.

후속 수정은 reader의 실제 byte/누적 한도·검증된 JSON Buffer 재사용·PNG 해시 재대조, 검색 캡처의 실제 설정 파일 전후 대조·startup IPC 종료 손실 방지다. 공통 provenance 검증기는 명시적 네 번째 동기 reader를 지원하고 거절 시 무제한 읽기로 fallback하지 않는다. 기본 호출과 새 bounded reader의 범위는 별개다. 기존17개 provenance 회귀를 표준 CI 검색에도 연결했다. `design:lab:verify`의 기존 npx 직접 호출은 명시적 격리 runner로 전환했고 무인자 실패를 확인했다.

clean 통합 `5ce5d37`에서 전체1937개(동시성4,327초,실패/취소/skip0)·원격18개·타입/production build34.52초·문서898개/링크2340개·대장88항목 검사를 통과했다. 이후 PR #418은 `bfd4134`, #419는 `3bc5469`, #420은 `ec52fe1`로 일반 머지됐다. 해당 main 통합 후 src/shared/server/scripts/tests/package/lock/빌드설정의 Git diff는 검증한5ce tree와 같았다. 문서 정정과 실제 머지의 변경만 별도 기록하며 hosted CI 성공으로 쓰지 않는다. U008/U009/U039/U047 전체 완료는 여전히 아니다.


### 2026-11-22 #427 유지 캡처 통합의 실행 근거

PR #426 고정 `2a0f34f`는 clean source에서 전체1950개(동시성4,389.38초,실패/취소/skip0)·관련30개·타입/빌드64.01초·원격18개·문서898개/링크2340개·대장88개 검사를 통과해 `d5345f6`로 일반 머지했다. 공통 캡처 입력·종료·최종 sidecar 검증에 읽기 전 상한과 같은 descriptor 검사를 적용한다. 이 수치는 이후 #421/#422/#424 전체 통합 회귀 결과와 구분한다.

PR #429 고정 `d1078b3`는 관련45개·타입/빌드33.93초·원격18개·문서 검사와 동일 source의 실제 History 캡처 후 `f6e4189`로 일반 머지했다. run `cbc33890-8d48-45f9-84d7-127de51cdd6b`에서 desktop/mobile 각15조건·PNG3개 전체 decode, 명시 조회 총2/쓰기0, 합성31세션·80이벤트·seq80 전후 digest 일치, fixture/listener/CLI 종료를 확인했다. root가 bounded reader로 같은 자료를 독립 재검증했다. 실제 휴대폰·IME·보조기술·제공자·장시간 수용은 아니다.

PR #428 고정 `5a5de79`는 관련19개·타입/빌드33.53초·원격18개·문서 검사와 독립 검토 후 `b20e483`으로 일반 머지했다. 원 UI run `b6939e56-6595-425a-8b56-780a3d3e5424`는 clean source `ccc7abe`에서 실행한 nested10/retry8·PNG18개/4,625,886바이트·DB18사례·source/end·소유 종료 검증이며, 원 sidecar는86파일이다. 후속 source `92b5f4b`의 별도 run `88802c06-0bb0-465b-aeab-4cb3cf24d815`는 현재 보관 raw18을 읽어 숫자 trace와 SHA를 원 run에 연결한33파일 사후 읽기 기록이다. root가 두 기록을 독립 확인했으며 원 UI/DB/sidecar/이미지를 다시 실행하거나 덮어쓰지 않았다. 이 사후 읽기는 원 실행 시점부터의 불변을 소급 인증하지 않고, 후속 runner의 새 proof 출력을 실제 UI에서 재실행한 근거도 아니다.

위 머지의 hosted CI는 성공으로 기록하지 않는다. main `f6e4189`의 run44981322913은 step0·3초 후 종료했고 계정 payment/spending-limit 사유로 시작되지 않았음을 annotation에서 확인했다. 로컬 검증과 일반 머지 권한을 적용했고 admin 우회·workflow/검사 규칙 변경·수동 재시도·결제 조작은 없었다. 원래33개 중 완료29개, U008/U009/U039/U047의4개 잔여와 원래 완료 기준은 유지한다.


PR #432 고정 `44859ee`는 관련20개/후속 framing7개·최종 reader/entry/cleanup4개를 범위별로 검증하고 최종 타입/빌드31.09초·원격18개·문서 검사 뒤 `859672d`로 일반 머지했다. 실제 관측 선언 run `374311de-3afd-49a9-8566-fff7e2c7b349`의 source는 `6084416`이다. 원1360×950/390×844에서12사례·지원표25행·쓰기0을 유지했고, 근거 crop만 같은 폭의 명시 임시 높이로 촬영한 뒤 원 viewport를 복원했다. 이미지4개는249×1171/1360×7086/324×1102/390×10805다. CSS→PNG endpoint rounding을 제한적으로 수용한 후속 reader `44859ee`가 같은 run의 해시·전체 decode·프레이밍·source/end·소유 종료를 재수용했고 root도 독립 확인했다. 앞선 순환 import 진입 실패(브라우저0), `0684ab9` 가림 잔여, `6084416`의 최초 reader 거절과 실제 이미지 성공은 별도 이력이다. 원 이미지·sidecar·시각을 고치거나 후속 source에서 UI를 재실행한 것으로 쓰지 않는다.

PR #434 고정 `8476a62`는 관련24개·타입/빌드31.21초·원격18개·문서 검사와 actual source `102fd2f` 검증 후 `6e28f3d`로 일반 머지했다. 원8 assert+4 wait의 수치·timeout을 유지했다. run `bca0bbb6-c2c2-4ce1-a332-67974e28d086`의 입력59/출력10/sidecar71파일·PNG5개(1440×1000 세 장,354×395 두 장)·실제 pan70/35·390px overflow 없음·source/end/config·fixture/client/listener/writer/CLI 종료를 root가 독립 확인했다. renderer RAF 반영 전 baseline과 React Activity의 숨은 desktop DOM까지 잡던 전역 선택자를 현재 표면으로 한정했다. 이전 loader 진입 실패·`88efe96` pan 실패(PNG0)·`31aab91` mobile 실패(PNG3)는 보존했다. 최종847은 actual102 뒤 문서만 추가했으며 새 실제 실행을 주장하지 않는다.

PR #435 고정 `ed8811f`는 source `f313661`의 관련10개·타입/빌드39.87초·원격18개·문서 검사·독립 검증 후 `db3fe35`로 일반 머지했다. 원 source `a62c3e2`/run `a60617ff-6768-455f-937b-a82ba41616d2`는 보관7영상의6시점·PNG42개 디코딩/전체 decode와 정상 종료를 확인했지만 CSS PNG441행과 media440행의 차이를 혼동한 guard 때문에 전체 capture는 실패했고 sidecar는 없다. 새 post-processing source `f313661`/run `1e1ca110-40c8-4a15-a61e-cbf94da3d5b5`는 현재 원42PNG·원 metadata5개·현재7WebM·원 decoder/gallery 입력과 새 helper/tools를 명시63입력으로 읽어, valid73파일 기록과1560×942 필름스트립7개/9,436,049바이트를 만들었다. root가42개 원 frame SHA·RGBA441행 전체의3×2 위치 일치·원 failed report SHA/상태·sidecar 부재를 독립 확인했다. 원 실행/이미지/영상을 덮어쓰거나 다시 촬영하지 않았고, 사후 읽기가 원시점부터의 불변·원 생성·권리·Canvas 행동을 인증하지 않는다.

장시간 시험 시작 조건의 별도 관측은 C28.08GiB/F243.80GiB였으며 원래 최소 C30GiB가 충족되지 않아 native Job/장시간 시험을 시작하지 않았다. 처음 QA 임시 경로를 각 작업의 F output에 지정했고, 아래 통합 검사에서 Git 상위 경계 영향을 확인한 뒤 Git 밖의 작업별 전용 F 경로에 process 한정 TEMP/TMP로 보완했다. OS/user/app의 영구 설정·보호 한도 변경은 없고, 사용자 Temp 전체 탐색·삭제·이동도 하지 않았다. 이 자원 관측과 일반 기능 검증은 분리하며, U009/U039/원본 출처·권리의 미확인을 완료로 바꾸지 않는다.


#427의 clean 통합 source `36ecaed`는 타입/production build32.67초·원격18개를 통과했다. 첫 전체 검사는 워크트리 안의 TEMP 때문에 비 Git fixture가 상위 저장소를 상속해1997개 중1949통과/48실패(431.31초)였으며 성공 수용에서 제외했다. 담당자가 고른 임시 경로의 문제로, 제품 코드나 assertion은 바꾸지 않았다. Git 밖의 새 소유 F 임시 경로를 확인한 뒤 실패했던13개 파일의118개 검사를 통과했고(25.61초), 동일source의 전체1997개가421.64초에 실패/취소/skip0으로 통과했다. 이 두 전체 실행과 환경 교정 근거를 분리 보존한다. 문서898개/로컬 링크2352개·대장88개/체크33개 검사도 통과했고, 후속 문서 변경은 검증한src/shared/server/scripts/tests/package/lock/빌드설정의 바이트를 바꾸지 않는다. 로컬 검증을 hosted CI 성공이나 U008/U009/U039/U047 전체 완료로 승격하지 않는다.


### 2026-11-22 #440 직원·보관 영상·PWA 실행 근거 통합

PR #439 고정 `0a7baa2`는 관련20개·타입/빌드41.20초·원격18개·문서 검사와 동일 source의 실제 실행 후 `f4530f0`으로 일반 머지했다. run `ec11ca09-c8f8-4ff9-acf7-b51cad8c9d51`은 직원 프로필 수동 POST2회와 인증된 spoof400 한 번을 구분하고, profile v1/2·directory revision0/1/2/2·동일 소유 memory identity/generation·원관측 불변을 확인했다. PNG 두 장은 desktop v1/사용자 보고와 mobile v2/가상 표면이다. root의 bounded reader·전체 decode와 source/end·소유 종료 검증은 실제 외부 직원 자료·디스크 지속성 인증과 구분한다.

PR #441 고정 `30618c5`는 관련6개·타입/빌드53.89초·원격18개·문서 검사 뒤 `2f8f8a6`으로 일반 머지했다. 실제 source `64bcc80`의 run `2de1f07f-19e1-4b13-8cd1-8f7de4551aca`는 현재 보관13영상의 고정6시점(0.5/1.7/3.3/5.1/7.1/9.1초)을 읽어 PNG78개, PNG 필름스트립13개·WebP13개를 별도 UUID에 만들었다. root가78개 원 frame의 SHA와 전체 RGBA·13장 합성의 정확한 셀 위치·WebP decode·원 영상/과거 검증 SHA 불변을 독립 확인했다. 새 Canvas 촬영이나 과거 FFmpeg 재실행·원 생성/권리 인증은 아니며, 과거 정적 예외와 현재 frame 차이도 별도 범위로 유지한다.

PR #444 고정 `350bf56`은 관련25개·타입/빌드37.44초·원격18개·문서 검사·독립 검토 후 `2083dff`로 일반 머지했다. 실제 source `b5b9034`의 run `f0557f3c-bdca-44be-b263-efb5ee9a5746`은 기존 desktop/mobile 단언23개·PNG1440×1000/DPR1 및780×1688/DPR2·입력61/출력9/유효72파일·source/end/config·소유 종료를 확인했다. 각 phase의 sourceSeq41/75는 별도 의도한 fixture 주입 뒤 수치이며 전체 실행 중 seq가 한 번도 바뀌지 않았다는 뜻이 아니다. 최초 loader 실패와 worker script403 진단을 보존하고, 소유 컨텍스트 수명 동안 service worker의5개 허용 정적 GET 경로에만 제한된 인증 bridge를 적용했다. API/SSE/scenario의 Bearer 요건과 실제 worker/manifest/static bytes·변조/업데이트 거부는 유지했다. 후속 통합 tree에서는 선택 runner/runtime와 배포 bundle의 SHA 일치를 확인했으며 UI를 다시 실행한 것으로 세지 않는다. U039의 실제 Wi-Fi/LTE·잠금/재부팅 수용은 남아 있다.

PR #445 고정 `dfc7309`는 관련16개·타입15.89초·빌드32.58초·원격18개·문서 검사와 동일 source의 실제1회 후 `79cbe1c`로 일반 머지했다. run `ddfd2bd8-cc4c-4837-96d2-555c07dd93d2`의12조건·POST15개는 정상 응답12/commit 뒤 응답 abort1/400한 번/409한 번으로 나뉜다. directory revision0/10/10/11/12/13/13과 원8세션·events/seq/board 불변, 별도 fixture 세션1개 주입을 확인했다. PNG2장은 삭제·응답 누락 이전 revision10 시점이다. mock HTTPS는 소유 browser route이며 알려진 GET/HEAD를 소유 base로만 읽었다(외부 HTTP0/쓰기 forward0). 실제 TLS/gateway 인증으로 설명하지 않는다. root가 같은 sidecar·정제 수치·PNG·source/end·종료를 독립 확인했다.

위 네 PR의 로컬 검증을 hosted CI 성공이나 새로운 통합 전체 회귀로 합산하지 않는다. 최초 부분33개 중 완료29개와 잔여 U008/U009/U039/U047 네 개는 유지한다. 2026-11-22 14:18 KST의 읽기 전용 기기 확인에서는 PC의 기존 ADB listener에 `host:devices-l`만 요청해 연결0대를 받았다. daemon 실행/재시작·기기 명령·설정/자료 변경은 없었다. 이 인터페이스에서 사용할 연결이 없다는 관측이며 모든 휴대폰의 부재를 인증하지 않는다.


PR #448 고정 `0677fdf`는 관련4개·fresh 타입/빌드36.31초와 실제 run `e8ee14b9-6edc-45d6-a562-a72ade491570`의 독립 수용 후 `08ef451`로 일반 머지했다. 최초 `3f6fddd`의 관련23개·타입14.09초·빌드31.80초·원격18개·문서 검사는 별도 범위다. 첫 run `d4dbe320-35a4-4bd0-80dd-51ff0e247bf0`은 verifier가 runner의 `{report}` 반환 계약을 빠뜨린 구현 오류로 producer-incomplete였고, 두 PNG·정상 종료와 sidecar 부재를 실패로 보존했다. raw CLI report가 보관되지 않았으므로 그 실행의 전체 조건 성공을 소급 주장하지 않는다. 실제 verifier의 조기 실패 반환 반례로 envelope를 교정한 뒤 새 source/run에서24조건을 확인했다. 각 reset/seed 단계는9노트·2직원·revision1에서 수동 POST2회로1→2→3/최종8노트가 됐고, 실패 GET1/지연 GET1·원관측 불변·소유 클립보드 stub 화면별 수용1/거절1(전체2/2)을 확인했다. 총 POST4회이며 OS 클립보드는 읽거나 쓰지 않았다. PNG 두 장은1440×1000/390×844의 삭제 후 revision3 시점이다. root가 같은63입력/6출력·source/end·해시·전체 PNG decode와 모든 소유 종료를 독립 수용했다. 합성 규칙 기반 검색 검증이며 모델 주입·실기기·OS 복사 성공·권리 인증은 아니다.


PR #450 고정 `a36fd41`은 실제 source `4cd302f`의 원13단언·두 표면 수용과 독립 reader 검토 뒤 `8dcddad`로 일반 머지했다. run `1906b36b-3655-4b0f-a6f3-a67e1b0fa928`은 PC/mobile 각60개 주입 복귀 신호에서 snapshot 증분1·첫 protocol 복구1/반복 자동 요청0·SSE1을 확인했고, sourceSeq21→21/35→35·동일 미저장 초안·업무 POST 없음이 유지됐다. 성공 PNG0·출력JSON5·입력59·유효 sidecar66파일이며 SWblock/직접 Bearer·cookie 쓰기/authbridge0·hidden override 복원·context/writer/child/listener/named CLI 종료·source/end/config가 일치했다. 최초 `cda4469`의 관련22개는21통과/1실패였다. 정제 결과에 추가한 고정 scope를 reader가 다시 거절하던 오류를 교정하고 실패 pipeline과 typed 검사 두 개만 재실행해 통과했으며(32.74초), fresh 타입/빌드37.06초·원격18개·문서 검사 뒤 실제 실행했다. 최초 실패와 후속 두 검사를 합산하지 않는다. 최종 a36은 실제4cd 뒤 README 기록5줄만 추가했고 재촬영하지 않았다. root도 동일 저장 JSON의 strict reader를 직접 수용했다. 실제 휴대폰 잠금/네이티브 background/전파망 전환 수용은 아니므로 U039는 부분을 유지한다.


PR #451 고정 `93541d4`는 main `8dcddad` 통합 뒤 관련7개·타입/빌드31.99초·원격18개·문서 검사와 독립 검토 후 `3efe629`로 일반 머지했다. 새 Canvas 생산의 실제 source는 `96e2323`/run `48455fd2-2a3b-4cc8-9a84-c86fbc92c988`다. 각 case10.5초·호출120초를 유지해13개를 총228.082초에 완료했다. 원AC 수치와 입력58/1,564,944바이트·출력31/유효 sidecar91파일·WebM13개/8,732,194바이트를 확인했다. 실제 요청된 선택 자산100개/4,322,135바이트는 응답·현재 dist/public·pack1개/4,051,457바이트·Git blob 및 종료 시 해시와 일치했다. 이 동적 자산은 실행 중 관측해 출력 pack으로 남겼으며 실행 전 입력 원본이나 창작/권리 인증으로 바꾸지 않는다. agent의 bounded EBML 검사는 VP9/680×620/각168blocks/최종 block시각10445~10452ms, root의 별도 검사는 header·동일 case 수치·해시·선택 pack·source/end·소유 종료를 확인했다. codec frame 전체 decode/새 시각 수용은 수행하지 않았다.

첫 source `541730d`/run `820f93a3-8c7a-41f3-88cc-fae9572e4310`은 첫 shelf 영상 뒤 raw callback 직접 반환과 소비부/fake의 report 중첩 불일치로 실패했고, 원 영상·자료·sidecar 부재를 보존했다. 실제 callback의 조기 실패 반환을 실행하는 반례와 직접 DTO 소비로 교정했으며(관련6개·타입/빌드36.54초), 새96e 실행과 구분한다. Promise queue는 push 전1000개 상한을 실제 callback2500회 반례로 확인했다. 정확9방 제한은 원래 있었고 root가 이를 놓친 수정 요구는 철회해 불필요한 변경을 하지 않았다. 첫 ignored reader의 dist 거절은 공통 정책을 넓히지 않고 기존 stable same-FD reader로 정확 dist만 읽도록 교정했으며 영상 생산을 반복하지 않았다. 후속 main 통합에서는 제품·fixture/producer/rawcallback·재사용 CLI/checkout 함수와 배포 bundle28개의 SHA가 실제 source와 같았다. 마지막935는 문서 EOF뿐이다. 기존13영상/verification과 과거 FFmpeg·Canvas 기록은 변경하거나 소급 인증하지 않았고, 자동78프레임 decoder·운영DB/포트·모델/provider/OS 다운로드는 실행하지 않았다.


캡처 경로의 후속 읽기 재분류는 고정 main `8dcddad`의 기존 선택75행에 한정했다. 이관된 격리 진입점의 범위 근거13행·현재 문서의 명시 실행20행·기능 검증 연결/이력12행·역사 비교/이전 기준24행·역할 미확인6행으로 구분했다. 이는 미완료75개 작업이나13가족 전체 수용을 뜻하지 않는다. 각 문서의 재현 명령·시제·현재 INDEX와 호출자를 대조했고, 파일 존재나 정확한 파일명 검색 실패만으로 유지/폐기를 결정하지 않았다. 뒤이은 #451의 명시 cycles 이관과 #449의 시험 전제 교정은 이 읽기 기준 이후의 별도 변경이다. 다음 유지 경로는 같은 소유 fixture를 쓰고 현재 재현 절차가 명시된 탐색 동작 검색·도구 요청 요약부터 정비하며, 역사 비교 자료를 자동 비활성화하거나 모두 새 촬영 작업으로 만들지 않는다.


PR #453 고정 `7794dba`는 관련10개·타입/빌드34.20초·문서 검사와 독립 검토 뒤 `c628aba`로 일반 머지했다. 실제 source `4f204da`/run `e6a3af91-1db0-4ecf-8189-5d013ce6c2b3`는 PC/mobile20조건·PNG1440×1000/112323바이트와390×844/46040바이트·source/end·소유 종료를 확인했다. 화면별 seed4와 HTTP POST7(정상6/예산 소진409 한 번)을 구분해 전체 POST14/수용12/거절2로 기록한다. 예약 checkpoints0/120/120/120/360/360, 개별1회+회의1회/예약360초·관측 불변·주입 카드3개에서 회의 pending1개가 유지됐다. 기존 in-process fakeDriver의 started3/closed3/unconfirmed0은 합성 종료 메타데이터이며 실제 OS worker·모델 응답·CPU/토큰/계정 금액 상한을 인증하지 않는다. root의 동일 bounded reader와 추가 읽기 전용 linked 등록 대조도 통과했다. 그 사후 읽기는 새 Git/브라우저 실행이나 과거 시점 불변 인증이 아니다.

최초 `9ac112b`/run `7e47e1dd-ecfc-45e9-b6bb-55954da06462`는 첫 조건 뒤 phase1 timeout·PNG0으로 실패했다. 원 partial report에 세부 DOM/HTTP가 없어 정확한 selector 위치는 복원하지 못했다. 다만 해당 plain fixture 폴더에 .git 파일이 없고 현재 실행 root 보호 검사에 직접 거절됨을 읽기로 확인했다. 보호를 완화하지 않고 budget case에만 별도 합성 저장소와 실제 detached linked checkout을 만들었다. 고정 UUID/path·noalias·Git pointer/common directory/backlink·실등록을 Store/listener 전에 검증하며, repository는 프로젝트 root/checkout은 허용 실행 root와 고정 회의 자료 위치다. Git 환경·빈 config/template/hooks·서명/monitor/protocol/replace/자동 maintenance를 격리하고 사용자 저장소의 등록이나 메타데이터를 바꾸지 않았다. 생성한 합성 저장소/checkout과 원 실패 자료는 삭제 없이 보존했다.

기존10 profile의 기본 경로·생산 실행 보호/API는 유지했다. 새 옵션의 부모 환경 유입은 대소문자와 무관하게 제거했다. 검토에서 발견한 TS 정적 import의 기존 bare Node 진입 호환 문제는 budget 호출 내부 지연 import로, UI 지역 변수의 진단 report shadow는 이름 교정과 실제 callback 요청/응답 반례로 수정했다. 실제 실행 전의 관련46개·새 checkout/capture11개·Git보호3개·후속 bootstrap/callback 검사와 각 source별 타입/빌드 결과를 별도로 보존한다. 실제4f의 타입/빌드는31.31초이고 원격18개는 앞선1a 범위다. 최종 main 통합에서는 선택 source30개와 제공 JS/CSS/worker/index29개의 SHA가 실제 run과 모두 같고 visual-build source 메타데이터만 바뀌었다. 선택 입력64개 상한을 유지했고 전체 dependency archive나 새 head의 UI 재실행으로 설명하지 않는다. 권리·실기기·runtime binary 귀속과 U008/U009/U039/U047 전체 수용은 계속 미완료다.


#440의 고정 clean 통합 source `bdabb963200d2419d0a7a9f1bc2af6728b21b44b`에서 타입/production build39.06초·원격18개·전체2066개(동시성4,550.04초,실패/취소/skip0)를 통과했다. 시작 전에 새 소유 F 임시 경로가 어느 Git 저장소에도 속하지 않음을 exit128로 확인하고 TEMP/TMP를 그 child process에만 지정했다. 검증 중 추적 파일을 수정하지 않았고 종료 후 Git 상태도 clean이었다. 문서898개/링크2366개·대장88항목/체크33개·diff 검사를 통과했다. 이후 이 집계의 추가는 문서뿐이며 검증한 src/shared/server/scripts/tests/package/lock/빌드설정을 바꾸지 않는다. 개별 source의 실제 캡처·현재 저장 자료의 reader 검증·통합 회귀·정상 PR 머지는 각각의 근거로 유지한다. hosted CI 성공, 실제 휴대폰/장시간 시험·원본 권리/실행파일 귀속 또는 원래 잔여4항목의 완료로 바꾸지 않는다. 다음 탐색/요약·이력 취소·toolchain 계획 경로는 별도 후속 batch이며 이2066개 tree에서 검증했다고 쓰지 않는다.


### #458 후속 유지 경로의 개별 근거

PR #457 고정 `a089c72`는 source `9e4b0ad`의 탐색 동작/도구 요청 구성 실제 각1회·독립 reader 검토 후 `fc40ec9`로 일반 머지했다. action-search run `681d4df6-5382-4f83-a2e5-85b4e82f83a8`과 tool-summary run `0f00ea14-74d9-4924-9f55-ef65083a8262`는 각각 입력62/유효72파일·성공PNG3개(1360×950/390×844/740×390)·화면별 명시 이력 조회1/앱 쓰기0·실제 project-find identity15프로젝트/31세션/80이벤트·proof/초안 불변·source/end/config/소유 종료를 확인했다. agent와 root가 같은 staged JSON/PNG를 strict reader로 수용했다. 탐색 PNG는 합성 IME guard 뒤이고, 도구 요약 PC/mobile PNG는 합성 disconnect 이전·landscape는 이후 시점으로 구분한다. 실제 IME/보조기술/휴대폰/망 장애 인증은 아니다.

최초 fake pipeline은 추가한 고정 CLI assurance를 자체 reader가 다시 거절해 실패했고, 그 정확한 필드만 허용해 정제 결과 재수용을 교정했다. 뒤이은 source join은 category/logical·선택 source28/project4/build 경로·unique 집합·request original/보관 index/SHA·capture inputs/request 동일 bytes/해시를 대조한다. 해시까지 일관되게 바꾼8개 반례도 거절하고 원복 자료를 수용했다. e958의 fake pipeline2개/관련18개·원격18개·문서 검사와 ac127의 해당 pipeline1개·8반례, main c628 통합9e의 진입점/AST2개·타입/빌드58.57초를 각각의 범위로 보존한다. 실제 뒤 최종 a089의 변경은 계약 문서4줄뿐이며 추가 촬영하지 않았다. #440의2066개 통합 tree는 이 새 실행/코드를 포함하지 않는다.

PR #459 고정 `935df32`는 source `581581e`의 작은2개 인자/Node bootstrap/IO·child 실행 canary와 음성 대조 검사·타입/빌드31.41초·문서 검사와 독립 읽기 검토 뒤 `3092f7f`로 일반 머지했다. design:check는 무인자/--plan에서 plan-only/not-run 안내만 내고, receipt 자동 탐색·도구/브라우저 자동 실행·latest.json 쓰기를 수행하지 않는다. Node loader가 entry/builtin을 읽는 동작과 application 요청 IO0을 구분한다. 원 checker는 c628의 Git blob `8550aadc546d400f7e7ddf4503ac95e21b5ffdfd`/7157바이트/SHA256 `ed7a8a2d79aa18faadfe4729361af8ac71dcec87fedb2a922dd96ee3d86af47b`와 같은 비실행 텍스트로 보존했고 root도 직접 bytes/해시를 대조했다. 해당 archive 한 파일에만 LF checkout을 지정했다. 과거11항목9/2 결과·pack/render source는 변경하거나 재실행하지 않았다. 현재 Sharp/Atlas 기능을 새 probe로 복제하지 않고 기존 명시 receipt·pin·recipe를 안내한다. native3종/PW3엔진 현재 가용성과 원본 권리·U047 전체 수용은 미확인이다. TOOLCHAIN 역할/관리 대장도 현재 계획과 검증 이력을 구분하도록 갱신했다.

원본 출처의 추가 로컬 대조는 제공된 저장소의 .codex-attachments 9파일/386067바이트에만 한정했다. 참조와 같은 형식의9개를 개당16MiB/총64MiB 상한·alias 제외·descriptor/path 전후 metadata 일치 조건으로 해시 비교했으며, 미해결 참조의 선언 SHA와 일치하지 않았다. 파일 내용 표시·기존 파일 수정·user home/temp/cache 확장 탐색은 없었다. 이 범위 밖의 원본 부재나 권리 해소를 주장하지 않으며 기존 unknown/부분 판정은 유지한다.


PR #462 고정 `ec1f8aa`는 해당 source의 실제 run `86f6ad0c-23d5-4acc-9af4-96d19e94360f`·root 독립 reader 수용 뒤 `e8d2585`로 일반 머지했다. fresh SQLite31세션/80사건·seq80의 digest는 전후 같고, 원 취소/늦은 성공·실패 무시/새 busy·선택/초안/입력/focus 보존과 명시 새 조회를 확인했다. 화면별 논리6회(전체12)·브라우저 native forward4회씩·handler 수신8회는 서로 다른 계층이다. SQL/공급자 작업 중단 완료로 세지 않는다. 원 flow는 첫50건을 표시하고 다음30건의 늦은 응답을 채택하지 않아 표시50건을 유지하며, 마지막 명시 새 조회도50건이다. 보이는 페이지가80건으로 확장됐다는 뜻이 아니다. PNG2장은 최종 새 조회 성공/idle 취소 제어 시점의1360×950/98198바이트와740×390/18773바이트다. 입력57/출력7·source/end·소유 CLI/writer/fixture/listener 종료·앱 쓰기/model/provider0을 확인했다.

초기 e94의 model-only pipeline reader 참조 오류는 fs.realpathSync로 교정했고 실제 UI는 실행하지 않았다. c462는 입력 count/남은64MiB를 FS 읽기 전에 검사하고 원본 실제 크기를 기록해 종료 재읽기 상한을 연결했다. 마지막 fixture 조회 종료는 기존 loaded-search와 같이 현재+60초의 분정밀도로 명시해80사건이 범위 밖으로 잘리는 전제를 교정했으며 논리 조회수/원assert/timeout을 낮추지 않았다. f51 관련19개·c462의 cap/성장 검사 및 staging2개/타입빌드30.99초, ec1 영향6개·타입빌드32.52초·문서 검사를 범위별로 보존한다. 원격18개는 앞선f51 범위다. workspace-scope의 별도 두DB/version 우선순위는 이 단일 stable-version 취소 case로 수용하지 않았다.

PR #463 고정 `70c7d2d`는 실제 source `fa55d54`/run `3693f07f-3069-466e-a099-362f30947efd`와 독립 읽기 검토 뒤 `48b095a`로 일반 머지했다. 원8flag와 기존 opt-in 단언을 명시한9조건을 PC/mobile에서 각각 확인했다. 화면별 manual POST2(200한 번/400한 번), loopback GitHub GET11·주입 read9·SSE1·board revision1/수동completed·원관측 불변과 hidden/timer 복원/context2 종료를 검증했다. raw hiddenQueries10은 숨김 진입 전 누적값이며, 숨김 동안 증분0·복귀 후 누적11이다. 실제 gh/origin/GitHub API/account 조회가 아니다. 입력64/출력7/유효73파일과 PNG3장1360×950/85156바이트·390×844/35741바이트·740×390/23795바이트를 같은 strict reader로 수용했다. PNG는 합성 merged 관측 뒤 자동조회 해제/세부 열기 시점이며 모든 PR facts의 전체 시각 수용은 아니다. 미래로 전진한 mock clock·미기록 artifact 비교의 최신 미확인은 실제 remote 검증/로컬 파일 근거로 바꾸지 않았다.

fa55의 관련25개와 실제 timer 복원1개·타입빌드31.07초·원격18개·문서 검사는 각 source 범위다. main e8 통합 c83은 영향6개·타입빌드30.72초·원격18개와 실제 source 대비 선택30 source/배포28 bundle SHA 일치를 확인했다. ARTIFACT의 두 EOF 절은 충돌 해결에서 모두 보존했다. 최종70c의 후속 변경은 명칭 설명 문서뿐이고 원fa55 실행/이미지/JSON을 고치거나 재촬영하지 않았다.

PR #464 고정 `594c557`은 source `a40bdede`의 실제 run `46d31c5e-77c4-4938-9c9d-1793322e71c3`와 root 독립 reader 검토 뒤 `7e5bf75`로 일반 머지했다. 기존2개 case·source28 상수를 보존하면서 세션 빠른 찾기만 별도 source28/reader 분기로 연결했다. 재사용 fixture의 실제15프로젝트/31세션/80사건·p1/p2 동명이름을 기록하며, 이전 fixture의 PC 기대명 한 곳을 실제 p1명과 비교하고 정확한 p1 ID 확인을 추가했다. 원 선택/필터/키보드·pointer/합성IME·modifier/late input focus·SSE 후 선택 보류/초안·proof/원history1회·앱 쓰기0을 유지했다. 입력62/유효72파일·PNG3장1360×950/390×844/740×390·source/end/config·모든 소유 종료를 확인했다. 이미지는 합성 disconnect 이전/검색어 비움 시점이며 이후 거절 검사 결과와 구분한다. task24카드·중복 source 주입·실제 IME/기기 수용은 아니다.

00f의 최초 관련17개는14통과/3개 source-clean 입구 거절이었다. legacy 속성 파일의 Windows CRLF checkout 때문에 Git 상태가 내용상 같아도 raw source 해시가 달랐다. 해당 작업 폴더를 정확한 Git blob LF로 맞춘 뒤 같은 source의3개 fake pipeline이 통과했고(68.56초), 이를 앞선14개와 합산하지 않았다. 별도 pure13개·원격18개·문서 검사, root51e 의존성 통합a40의 bootstrap/원·적응AST4개·타입/빌드32.96초를 구분한다. sourceClean=false였던32.84초 빌드는 실제 수용 근거에서 제외했다. 최종594는 실제 뒤 계약 문서 기록만 추가했으며, 검증한 root51e의 중앙3문서와 self-LF 정책도 선행 의존성으로 함께 머지했다.

#458의 self-LF 정책은 scripts/legacy/.gitattributes 자기 파일에만 LF를 지정하는1행이다. core.autocrlf=true인 별도 합성 저장소2개를 새 checkout 조건으로 비교해, 이전 정책은 속성 파일 CRLF/원 Git blob 불일치, 새 정책은 LF/원본 일치를 재현했다. archive 파일의 LF는 두 경우 모두 유지됐다. 첫 강제 checkout 하네스는 이미 존재하던 파일을 사용해 새 checkout 조건을 재현하지 못했으므로 실패로 보존하고, 실제 새 checkout 조건에서만 이 결론을 수용했다. 전역 속성/Git 설정·source fingerprint의 허용 범위를 바꾸지 않았고 root51e의 sourceClean=true·작은 plan2검사·타입/production build37.82초를 확인했다. 기존2066개 통합 수용 source와 이 후속 변경의 검증 범위는 별개다.

#458의 clean 통합 source `544d9084595e363a4600f351371134c202ad4919`에서 후속 취소·탐색/요약·세션·GitHub·계획 관련5파일38개(101.50초, 실패/취소/skip0), 타입/production build39.38초, 원격18개(1.25초)를 통과했다. TEMP/TMP는 소유 F 경로이며 어느 Git 트리에도 속하지 않고 child process에만 적용했다. 검증 중 추적 파일은 바뀌지 않았다. 문서898개/링크2378개·대장88항목/체크33개·diff 검사도 통과했다. 뒤의 이 문단 추가는 문서뿐이며 새 전체 테스트 집계나 실제 UI 재실행이 아니다. #464로 이미 반영된 self-LF와 이후 중앙 진입점3문서의 PR 범위를 구분하고, 원래 부분33개 중29완료/4부분(U008/U009/U039/U047) 판정을 유지한다.

### #469 작업·배치·이력 범위의 현재 검증 경로

PR #470 고정 `3cd5f605`는 실제 source `eb857667c6613fe2aa54888197bb653d59932946`/run `4e535b41-5a26-479f-bb75-194139378637`와 root 독립 reader 확인 뒤 `cff2d86`으로 일반 머지했다. 작업 카드 찾기의 원3프로젝트/31세션/80사건/24카드·board7/task revision1을 전용 import-inactive factory로 보존했다. 기존 NAV2개와 session case의 상수·source/reader·공통 fixture/API/제품TSX는 바꾸지 않았다. 원 seed와 모든 assert 표현·순서, 초안 DOM·수정 범위·중복/숨김/inert/modal·키보드/pointer/합성IME·마지막 수신 보드의 offline-focus·인계/고정검토와 화면별 이력1회/앱 쓰기0을 유지했다. 본문·담당자 제외는 빠른 찾기 검색 범위의 제한이며 전체 DOM에서 수동 카드 본문을 숨겼다는 뜻이 아니다. 입력62/1,587,114바이트·유효72파일·출력8(3PNG+5JSON), PNG1360×950/52392바이트·390×844/37609바이트·740×390/23255바이트의 전체 decode·source/end/config/proof·Store/client/server/TCP와 writer/CLI 종료를 확인했다. 이미지는 동명 검색·합성SSE error 전이며 이후 offline-focus 검사와 구분한다. 5ddd의 관련9개와 eb857의 pure9개·기존3case/bootstrap/AST4개·원격18개·타입/빌드35.62초는 각 source 범위다. 최종3cd5는 계약 문서5줄만 추가했고 추가 촬영은0이다.

PR #471 고정 `93e13f37`은 실제 source `d34ba2c84f61bd917d2f17125d2b993586711cd1`/run `0114d014-e5f9-45c9-ab53-d41bbd44940c`와 root 독립 reader 확인 뒤 `3dda0ad`으로 일반 머지했다. 범위와 실제 자료 버전이 동시에 바뀌면 결과·선택을 무효화하면서 보존했다고 표시하던 마지막 안내만 교정했다. 기존 무효화/Abort/세대·guard·메모 동작을 유지하고 사전 계획한 두 phase(각 CLI120초)를 한 staging run으로 실행했다. legacy는 버전 미제공을 identity/report/trace에 밝힌 원 scope-only 호환이며, versioned는 별도 소유 두 SQLite의 실제 서로 다른 버전을 그대로 전달한다. phase마다 PC/mobile 명시 논리조회8회와 handler수신8회를 별도 확인했고 앱 쓰기0·각 DB 전후 digest/version 불변·각 child/listener/server/Store와 writer/CLI 종료를 확인했다. 입력60/성공6PNG는 legacy1360×950/109169바이트·390×844/47001바이트·740×390/32467바이트, versioned1360×950/82119바이트·390×844/39253바이트·740×390/22450바이트다. legacy는 B80건 보류 시점, versioned는 실제 B→A 버전 전환 뒤 무효화 안내 시점이다. 메모 보존/History0행/선택0은 별도 DOM 근거이며 versioned PNG는 프레임 아래 일반 활동 목록도 보여 주고 메모는 프레임 밖이다. 원본 전체 이력이 지워졌다는 뜻이 아니다.

#465의 최초05e fake pipeline 실패는 mock이 실제 소유 fixture의 scope 전환을 하지 않아 transitions 증거가 비었던 배선 문제로 보존했다. d34는 fake 전환도 실제 제어 POST로 기록하되 모델 조회수와 실제 UI 조회수를 구분한다. 실제 실행 전 관련17개·기존 scope/applied-form10개·타입/빌드40.29초·원격18개·문서 검사를 통과했다. root 검토에서 kill 뒤 무기한 대기를 고정 상한으로, 입력 reported/original/archive index/category/logical/SHA/capture의 일대일 연결과 해시까지 재묶은5개 반례 거절로 보완했다. 원 실패 PNG는 부분 진단으로 보존하며 성공 reader는 원6장만 받는다. 실제 뒤 최종93e는 문서2개/4줄만 추가했다. 현재 두 경로의 실제 실행/사후 reader와 앞선2066개 전체 검사의 source는 별개이며 U008/U009/U039/U047 전체 수용으로 올리지 않는다.

PR #473 고정 `8b959124`는 실제 source `bc5ce5939d5decb99f38e0cff18598e6f64d2a11`/run `43e8f3ac-f402-4e83-82d8-91d732cc37eb`·독립 reader 검토와 최신main3dda 통합 뒤 `9fde3bc`으로 일반 머지했다. 원12방·이동/반전·접촉 거부·충돌 overlay·원본 왕복·프리셋·두 탭 Web Locks/revision 단일 승자와 원 PNG2 시점을 보존했다. UI export의 commit/revision은 실행하고 Blob/anchor 훅으로 native 다운로드만 막아 초기/반전/복원/프리셋 재로딩 JSON4개를 실제 bytes로 수신했다. 크기는47080/47167/47080/47091바이트이며 초기와 복원은 SHA가 같다. 입력39/2,313,634바이트·유효51파일·출력10, PNG1440×1000/200151바이트와390×844/24948바이트를 같은 reader로 수용했다. 성공16flag(포함passed)·12방 데이터·hook/두 탭/context·fixture/writer/CLI/TCP/end를 확인했고 관측 API/외부 요청/native 다운로드/모델/공급자/운영 apply는0이다. 원본 복원 뒤 reading 공통 렌더러 비교와 편집 평면의 두 시점이며 모든 미술 품질·실기기 수용은 아니다.

#467의 작은 callback/bootstrap/Blob/locks/writer/pack·fake pipeline 검사와 타입 오류 교정을 보존하고, 실제 bc5의 관련14개·기존 workspace7개·타입/빌드40.63초·원격18개·문서 검사와 구분한다. 최종8b959 main 통합은 관련24개·타입/빌드37.28초·원격18개·문서 검사를 통과했다. 입력 reported/original/archive index/capture의 전체 연결과 해시까지 재묶은 반례, 실제 fixture의 편집기 HTML200 응답을 실제 실행 전에 확인했다. root는 실제 source/catalog pack35개와 선언한 편집기 HTML·직접 JS/CSS·카탈로그14개의 실제 archive→현재 SHA 일치를 별도로 대조했다. main/MobileOffice/worker의 다른 변경을 편집기 재실행으로 설명하지 않으며 전체 dependency graph/렌더 이미지 archive·원본 권리를 인증하지 않는다. 소유 합성 실행은1회이고 추가 촬영/공개 자동 채택은0이다. 원래 부분33개29완료/4부분 판정과 기존 전체2066개 수용 source를 유지한다.

#469의 clean 통합 source `e20de4e4832b2222cf485691b6c0197e3058fe37`에서 전체2137개(동시성4,634.07초,실패/취소/skip0)·타입/production build32.63초·원격18개(1.42초)를 통과했다. 새 소유 F 임시 경로의 marker와 Git 밖 exit128을 확인한 뒤 TEMP/TMP를 해당 child process에만 적용했다. 검증 중 추적 파일은 동결했고 종료 후에도 clean이었다. 문서898개/링크2384개·대장88항목/체크33개·diff 검사와 중앙3문서의 독립 자료 대조도 통과했다. 이후 이 결과 문단의 추가는 문서뿐이며 src/shared/server/scripts/tests/package/lock/빌드설정은 바꾸지 않는다. 개별 source의 실제 UI 실행·사후 자료 읽기·통합 전체 회귀·일반 머지는 각각의 근거다. hosted CI 성공이나 실기기·장시간·원본 권리/실행파일 귀속을 인증하지 않으며 최초 부분33개 중29완료/4부분 판정을 유지한다. 다음 작업 초안/세션 카드 선택/관계 작업대의 후속 코드는 이2137개 source에 포함하지 않는다.

### #477 작업 초안·연결 카드·관계 작업대의 후속 근거

PR #478 고정 `8c819dc7`은 실제 source `ae0cd911ffbc1129884fa1e9bb31d1ef0e772550`/run `b80d998e-ec88-4622-8f18-e3bee29c4a88`·root 독립 reader 확인 뒤 `fb90d56`으로 일반 머지했다. 원3프로젝트/31세션/80사건/13카드·board7, codex-0/p0 대안12/표시10/생략2·동명2/3·명시2/3/10 이동과 작업/인계 초안·조회 조건·선택 보존을 유지했다. 원 probe의 seed/Store/HTTP는 하나의 import-inactive factory로 추출하고 legacy argv/ready/proof/replay/stop을 유지했다. capture만 실제 stable Store historyVersion을 전달하며 legacy 버전 미제공과 구분한다. 입력64/1,604,213바이트·출력9·유효75파일, PC1360×950 상세95378/타깃44638바이트·모바일390×844 상세28399/740×390 타깃20749바이트를 수용했다. 화면별 논리 History1(합2)·handler 수신2는 별도 계층이며 앱 쓰기0·실 버전/전후 digest/source/end 불변과 소유 child/Store/server/listener·writer/CLI 종료를 확인했다.

#474의 원 상세 PNG는 초안 생성 뒤 첫 이동 전, 타깃 PNG는10번 이동 뒤다. PC 타깃에는 초점이 보이지만 원 순서대로 회전한 모바일 타깃 PNG는 reflow 뒤 foreign-card를 보여 주고10번 카드는 프레임 밖이다. 정확한 카드 초점은 회전 전 DOM, 회전 후는 초안/overflow 검사로 구분하며 링크 대안의 다른 프로젝트 제목 제외를 전체 보드 본문 제거로 설명하지 않는다. 원 자료를 보존하고 추가 framing/촬영은 하지 않았다. 초기 별도 seed 복제 초안은 공유 factory 추출로 교정했고, 새 tiny의 원 AC 밖 임의 private 필드 전역 제거 가정은 원 seed/API 전제와 정제 report 범위를 나누어 교정했다. 원 단언 메시지14개 순서 대조는 전체 AST/실행 동일성의 대체가 아니다. ae0 관련5파일38개·타입/빌드40.36초·원격18개·문서 검사를 통과했고, 실제 뒤 최종8c는 수용 EOF4줄과 main516의 중앙3문서만 합친 문서5개/30줄 변경이다.

PR #479 고정 `5c103736`은 실제 source `fc4fa997d6bc0c4f0934cdf30bd1462a916b6355`/run `e57f3fa3-3053-45db-bb55-a183c1c25775`·root 독립 reader 확인과 mainfb90 통합 뒤 `ad174c1`로 일반 머지했다. 기존 exported mobile fixture/workbench-seed·생산 API/core는 유지했다. 원50→65관계/wb63·5영역 native 이동·진행/완료 카드 왕복·History 준비만/Work 미관측·Claude 문맥과 세션/수동 보드 불변을 확인했다. 각 화면의 소유 reset/seed GET2와 UI snapshot/SSE 발행1/1·History0/nonGET0은 별도이며 서버 처리 count로 승격하지 않는다. 전체68세션(Codex65/Claude2/Work1)/67사건과 탐색65를 구분하고 seq는 PC88/모바일169로 단계별 전후만 같다. raw snapshot은 정제 proof4개의 hash/수치로 기록하며 그대로 출력하지 않는다.

#475 실제 입력36/1,449,279바이트·선택 source pack44개·출력10·유효48파일, 원 마지막 provider all→wb0의 fullPage PNG는1360×9056/948116바이트와390×11228/706719바이트다. 실 DOM 치수/전체 decode·기존 pixel/크기 한도·contexts2/fixture TCP·writer/CLI·source/end를 확인했다. 최종 PNG가 중간65행·깊은 선택/모든 텍스트를 동시에 보여 주는 것은 아니다. 실제 source의 관련34개·타입/빌드41.13초·원격18개·문서 검사와 최종5c 통합의 타입/빌드34.81초·문서 검사는 구분한다. root는 선택 pack44·실제 보관 index/28 build·project4의 실제 archive→현재 SHA 일치를 독립 대조했고, 고유 EOF 충돌에서 #474/#475 기록을 모두 보존했다. actual은1회이며 추가 촬영/전체 회귀 중복은0이다. 권리·실기기·장시간·전체 dependency 인증과 원래33개의 잔여4항목 완료로 세지 않는다.

PR #482 고정 `36ad11d2`는 실제 source `fe566631579d1c1618b36cecf6b865b11ee9d948`/run `762aa9e4-7d01-422a-90c2-e75cf36c2b2e`·root 독립 reader 확인과 mainad174 통합 뒤 `e60f785`로 일반 머지했다. 원2프로젝트/2세션/2사건·board7, bootstrap1+PC2+mobile3의 새 Store를 유지했다. 화면별 실제 저장5회는 상태200/409/200/200/409·제출 기준7/7/8/10/10·최종revision11이며 의도된 concurrent edit9→10은 별도다. 원 form DOM/모든 필드·보기 밖 저장 보류·응답 유실/늦은 응답·scope/registry 보류와 원3PNG 시점을 확인했다. snapshot 버전 미제공의 scope-only 호환이며 현재 실제 버전 전환 수용 #465와 다르다. 입력62/1,567,408바이트·출력8·유효72파일·PNG1360×950/77878바이트·390×844/29975바이트·740×390/25423바이트, source/end/config와 Store3/client/server/TCP/archive/record·writer/CLI 종료를 확인했다.

#472의 초기 작은 검사는 fake Node 요청에 Origin/intent가 없어 기존 API가403으로 거절한 한 case만 헤더를 맞춰 재검증했다. 첫 fake의 원 label mismatch도 오류 문구 교정과 분리 보존했다. root가 발견한 reader의 build chunk 누락 수용 가능성은 archived metadata의 정확한 roster/source/타입/1MiB·SHA/bytes와 input 집합 대응으로 보완했다. 최종 fe566 fake roundtrip은 일관되게 재번호한 chunk 누락/manifest SHA/수치 위조를 포함9개 반례 거절·정상 원복 수용·end input growth 거절을 통과했고 타입/빌드32.22초를 확인했다. 기존 pure14/원격18·문서는 해당 변경 전 범위로 구분한다. 후속 ac24 타입/빌드30.95초와 root의 source28/project4·기록 index/28 build29개의 실제 archive→현재 SHA/bytes 대조를 확인했다. metadata header만 union을 가리키며 최종36ad는 수용 문서6줄만 추가했다. 원 actual은1회이고 추가 촬영은0이다.

#477 중앙 대조에서 task-draft의 보고 명령에 실제 네 인자 entry가 받지 않는 논리 `--case`가 포함된 것을 추가로 발견했다. 새 producer는 지원 root/CLI 옵션만 기록하도록 정정하며, 실제 producer의 fake 기록을 실제 entry 인자 코드에 넣는 교차 검사로 재발을 확인한다. 기존 fe566/run762aa manifest/로그/PNG는 수정하지 않는다. 실행자는 당시 네 인자 entry 사용을 확인했지만 보관 stdout에 outer argv는 없으므로 원 UI/종료 수용과 보고 명령의 한계를 별개로 기록한다. 새 기록도 경로를 가린 지원 옵션이며 실제 OS argv/실행 image 인증이 아니다. 이 정정을 이유로 원 UI를 다시 실행하거나 과거 source에 새 명령을 소급하지 않는다.

#477의 고정 clean source `f4da35eb1f14c7c1783dc436d1fb46de1f946960`에서 후속3가족의 고유 테스트4파일30개(59.94초,실패/취소/skip0)·타입/production build42.12초·원격18개(1.74초)를 통과했다. fake staging이 실제 생성한 새 보고 명령을 실제 entry의 try 블록에 넣어 root/CLI stub 호출까지 통과시키고, 이전 논리 case 옵션은 호출 전 거절됨을 확인했다. UI 함수·원 fixture/단언·기존 실제 자료는 바꾸지 않았고 추가 브라우저 실행은0이다. marker가 있는 소유 F 임시 경로가 Git 밖(exit128)임을 확인하고 TEMP/TMP를 해당 process에만 적용했으며 검증 전후 추적 파일은 clean이었다. 문서898개/링크2390개·대장88항목/체크33개·diff 검사도 통과했다. 이후 결과/문단 구분 추가는 문서뿐이다. 앞선 전체2137개는 e20 source의 별도 수용이며 이번30개와 합산하지 않는다. metadata3case/보드 편집/주의·회의의 다음 source와 U008/U009/U039/U047 전체 수용은 이 결과에 포함하지 않는다.

### #488 문맥·시각 및 보드 편집의 현재 캡처 근거

PR #486 고정 `3777b099`는 실제 source `2287c90770146b45275db3a37821ecbe812a0015`에서 사전 계획한 session-context/claude-context/session-times 독립3run을 관제 reader로 수용한 뒤 main `e096a1e`로 일반 머지했다. 각63입력·8출력·73유효파일과 원3PNG씩(합9장), source/end·안정된 실제 Store 버전/전후 proof·소유 Store/server/TCP/writer/CLI 종료를 확인했다. 문맥 두 case는 History0/handler0, 시각 case는 화면별1·handler합2이며 앱 POST/모델/공급자0이다. 문맥 PNG는 마지막 클라이언트 합성 갱신 뒤 error 전, 시각 PC/portrait는 error 전·landscape는 error 후다. 관련34개·타입/빌드31.69초와 사후 통합31.87초·별도 영향2개·문서 검사는 각각의 source 범위다. case별 source30/project3/index+28 build의 원 archive→통합 SHA 일치를 확인했으며 source metadata는 제외했다. 세 run ID·정확 bytes·원 단언/시각 한계는 ARTIFACT_PROVENANCE #480 및 각 계약을 따른다.

PR #484 고정 `ed742722`는 실제 source `2112fd3f06bb2fc2599e60d5ce54f5dd18c70bed`/run `c7536e84-dc8a-4b45-bb10-94fe55761075`를 관제 reader로 수용한 뒤 main `4233f25`로 일반 머지했다. 보드 편집 원7체크포인트·최종 카드0, UI POST10(primary3/peer7)과 handler10·응답200×9/409×1·board0→9/알림9를 별도 대조했다. 새 case 준비 POST1은 UI 수에 포함하지 않는다. 입력36/1,394,981B·출력10·유효48파일, 이번에 명시한1440×1000 DPR1에서 충돌 뒤 명시 reload 전 fullPage PNG1440×6675/355812B의 실제 DOM 치수/전체 decode와 소유 종료를 확인했다. 이전 미지정 viewport를 소급 인증하지 않는다. 원 sample/18case/핵심 API는 유지했고 실제 entry의 지원6인자와 producer 기록을 교차 검증했다. 관련22개 및 후속9개·타입/빌드37.74초, 최종 통합33.31초·문서 검사와 선택 source28/project4/index+28 SHA 대조는 실제 촬영과 구분한다. 의도된 변경을 전체 불변·쓰기0으로 세지 않는다.

두 PR의 GitHub CI는 payment/spending 제한으로 job 시작 전 실패했으며 로컬 수용·일반 matching-head merge와 구분한다. 수동 rerun/보호 우회·추가 UI 촬영은 하지 않았다. 현재 U008 유지 경로 보강이며 미해결 원본/권리와 U009/U039/U047 전체 완료 또는 실제 공급자/실기기/장시간 수용으로 올리지 않는다. 원래 부분33개 중29완료/4부분 판정은 유지한다.

2026-11-22 17:57 KST의 한정 읽기 확인에서 C available27.28GiB는 #332의 원30GiB 시작 조건을 충족하지 않았고 F241.29GiB는20GiB 조건을 충족했다. 장시간 native 시험은 시작하지 않았다. 기존 ADB5037 listener가 없어 장치 프로토콜 조회는 하지 않았으며 장치 수는 미조회다. present WPD0은 해당 인터페이스 관측일 뿐 휴대폰 전체 부재나 실기 수용을 뜻하지 않는다. 설정 변경·daemon 시작/재시작·장치 명령·삭제·재질문 없이 종료했으며 원본/권리의 미확인 상태도 유지한다.

#483의 첫 attention source `e58383f6`/run `22ee99c3-a989-4511-bd4d-b60e26281a40`은 disconnect 뒤 restore 전 실패했고 성공 PNG0/실패 PNG1과 소유 종료를 보존했다. 당시 현재/과거 단절이 함께 보여 단일 선택자의 다중 일치 가능성을 확인했지만 원 오류가 정제돼 정확한 throw는 확정하지 않는다. 실제 AttentionPanel의 과거 표식을 제외하도록 두 연결 선택자만 고치고 원16단언/timeout을 유지했다. 현재·과거4행 렌더 회귀와 bounded phase/kind 진단, 관련5개·타입/빌드32.61초를 통과한 clean `ac86270aa3bc562112726c515fd052675b65cc39`에서 attention run `3c7c645b-bc9c-49ab-aced-0442ec4ca933`을 별도1회 수용했다. 원6모드·초기3프로젝트/8세션/7사건·board0, 입력62/1,590,630B·유효72파일·원 reload 뒤3PNG(94745/37719/24519B), source/end/config 및 소유 종료를 관제 reader로 확인했다.

같은 ac862의 meetings run `8a97fb38-ecd9-45e1-bd33-b732b465ef0d`은 원8단언·두 합성 발언/수동 보류 결론·reload 비재실행·카드 pending 보존과 결론 저장 뒤 reload 전 PNG2(1440×1000/60264B,390×844/33912B)를 별도1회 수용했다. 입력62/1,590,630B·유효71파일과 독립 소유 Git/linked 등록 준비·source/end/config·종료를 확인했다. HTTP finish 관측은 attention765/meetings334이며 종료된 응답의 진단 집계다. 이를 전체 SSE/handler 수·개별 Store 직접 관측으로 확대하지 않는다. factory.close·listener 종료는 확인했고 두 실제 run 모두 모델/공급자0이다. 실제 프로세스 image/binary 귀속·권리·실기기·native 예산/장시간 수용은 미확인으로 유지한다.

PR #489 고정 `f46e20e1`은 두 실제 run의 독립 수용 뒤 main `b9a53b6`으로 일반 머지했다. 마지막 변경은 원 실제 ac862 이후 계약2문서의 수용 기록뿐이다. CI는 앞선 두 PR과 같은 payment/spending 사유로 시작 전 실패했고 우회/수동 rerun은 하지 않았다. 원 source의 검사·실제 캡처·중앙 통합 검사를 구분한다.

#488 clean 통합 `f9aa677088c2d53174c721498cc92a9ceaf87712`의 전체 검사는2200개 중2199통과/1실패(취소/skip0,666.73초)였다. 관제가 먼저 빌드하지 않아 이전 f4 빌드가 남았고 mobile-cycle의 source/build 일치 검사가 prepare 단계에서 거절했다. 이 실패는 보존한다. 같은 f9에서 새 타입/production build33.64초 뒤 실패한 파일만 다시 실행해8개 전부 통과(34.16초)했고 원격18개·문서898/링크2400·대장88/체크33·diff 검사를 통과했다. 두 실행을 합산하거나 전체2200개 단일 실행 성공으로 바꾸지 않는다. TEMP/TMP는 Git 밖 marker가 있는 소유 F 임시 경로에 process 단위로 적용했고 검사 전후 추적 파일은 clean이었다. 실제 UI 재실행·장시간 native 시험은0이며 이후 문서 결과 추가와 다음 task-evidence source는 이 전체 검사 범위 밖이다.

#487 작업 증빙의 실제 source `71773dde61a525901e8822a4176bae868e19eec7`/run `2668bee7-c1c2-4648-bf71-da8e6470d818`은 별도1회(30.773초) 실행 후 관제 reader로 독립 수용했다. 기존 sample/session1/task1/review1·실제 TaskEvidenceManager를 import 비활성 factory로 추출하고 fresh UUID 독립 Git/실등록 linked 작업 트리를 사용했다. Store 전 경로·포인터/등록 검증과 원본 Git/운영 DB 미접근을 유지하며 소유 자료는 보존한다. 선택 source38 pack/실입력36·1,439,054B·출력15·유효53파일, source/end/config와 Store/server/SSE/TCP/context2/writer/CLI 종료를 확인했다. root와 worker가 원 PNG2(1440×1000/126154B,390×844/56560B)를 직접 열람했다. 검토/게이트/구간 종료 뒤 파일·카드 변경 전 촬영이며 mobile의 종료 구간은 프레임 아래여서 DOM/proof와 전체 시각 수용을 구분한다.

화면별 논리 POST7과 handler14·모든 응답200을 별도 대조했다. 마지막 카드r2 재확인도 HTTP200의 차단 근거이며409로 설명하지 않는다. 근거0→수집1/종료구간1·게이트 활성·파일 변경 뒤 fresh=false·카드r2 뒤 eligible=false, 세션1/사건0/seq0과 execution POST0을 확인했다. 의도된 증빙/구간 저장·파일/카드 변경을 전체 불변·쓰기0으로 세지 않는다. Git HEAD/blob/샘플 SHA는 runtime output이며 초기 입력으로 소급하지 않는다. factory4개·fake6개·기존 evidence/Git 관련15개·타입 및 build17.79초·원격18·문서 검사와 원 두 화면/단언·지원 네 인자 entry 교차를 확인했다. 첫 fake의 샘플 길이 고정값 오류와 후속 교정은 실제 캡처와 분리했고 새12초 대기 override는 제거했다. 원본/권리·실기기·실제 GitHub/모델·장시간 수용은 여전히 미확인이다.

PR #490 고정 `3109f16a`는 실제 수용 뒤 mainb9 통합·타입/새 build16.07초·문서 검사와 선택 source38/project4/index+28 build29의 기록 SHA/bytes 대조를 마치고 `f9de0b5`로 일반 머지했다. 관제도 strict reader가 수용한 원 기록과 통합 파일71개의 SHA/bytes를 독립 대조했다. visual-build의 source metadata는 제외했고 전체 dependency·새 UI 실행 인증이 아니다. 최종 추가는 계약 EOF6줄뿐이며 원 run/sidecar를 바꾸지 않았다. CI 시작 전 payment/spending 실패와 로컬 검사·실제 merge를 분리하며 수동 rerun/우회·추가 촬영은0이다.

#488 마지막 통합 clean source `8100ac7d03c30e870b5732c2187c0aaa3e2969a0`은 타입/production build32.03초 후 task-evidence의 추가2파일10개를35.42초에 전부 통과했다(취소/skip0, 검사 전후 추적 파일 clean). 앞선 f9 전체2199/1과 해당 실패파일 재검사8개, 이번 추가10개는 각 source/실행 범위를 유지하며 합산하지 않는다. 원 UI 재촬영·새 전체 회귀는 하지 않았다. 중앙 진입점/현재 잔여 조건·이 결과 기록만의 후속 문서 변경과 실제 검증 source를 구분한다. 관제·독립 서브에이전트의 최종 기록 대조에서도 신규 지적은 없었다. 원래33개 중29개 완료, U008/U009/U039/U047의 외부 수용 조건은 미충족으로 남긴다.

### #497 사용자 생성 확인·로컬 원본 연결 및 에뮬레이터 판정 (2026-11-23)

사용자가 현재 PC 사용·여유 휴대폰 없음·프로젝트 산출물의 본인 ChatGPT 생성을 확인했다. PR #499 고정49f074d4→main8247b9e의 현재 매핑은88개 선언 SHA/manifest/pointer를 같은 바이트 보존본에 연결하고 proof HTML은 위치/해시만 연결한다. 관제는88개 파일 bytes/SHA 및387B proof metadata를 독립 재확인했다. 검색은2GiB 해시 한도로 부분 종료했고1937개 추가 일치는 staging 복사였다. 원exec basename 발견0을 원본 생성 실행 발견으로 바꾸지 않는다. 독립 원AC 검토에 따라 U008/U047을 완료로 올렸고 전체88개는35완료/2부분/4미착수/47조건부, 원래 부분33개는31완료/2부분(U009/U039)이다.

현재 PC의 Android 에뮬레이터 가능 범위·공식 문서와 미설치/가속 미확인 관측, C23.83GiB와 native 안전 종료 연결 미구현은 위 각 항목에 반영했다. 에뮬레이터 설치/기동·장시간/native Job 실행·전원/가상화 변경·사용자 자료 정리는0이다. 사용자에게 같은 생성 출처/휴대폰 보유 여부를 다시 요구하지 않는다.

clean9ec79730e5eaa689857c78298795510c3ba68646에서 타입/production build68.75초를 통과했고 문서899개/링크2404·대장88/체크35·diff 검사를 통과했다. 기존 baseline 현재범위 필드를 보존하도록 고친 뒤 대장 검사를 통과했으며 검사 규칙은 완화하지 않았다. 6문서의 source/권리 근거·최신 수치·에뮬레이터/실기 및 원AC 구분을 독립 읽기 검토했고 신규 지적은 없었다. 이번 변경은 문서/참조 기록이며 제품 변경·새 창작/캡처·전체 회귀 재실행은 하지 않았다. 이 결과 문단 추가와 검증 source를 구분한다.
