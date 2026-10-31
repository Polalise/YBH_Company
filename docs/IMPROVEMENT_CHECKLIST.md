# 전체 개선 적용 체크리스트

작성일: 2026-10-29 · [통합 개선 대장](IMPROVEMENT_BACKLOG.md) · [기준 데이터](IMPROVEMENT_BACKLOG.json)

88개 개선 항목을 P0→P4 순서로 체크한다. 각 항목은 통합 대장의 ID·현재 범위·선행 조건·완료 기준을 유지한다. 기존 제한 기능이 있다는 이유로 완료 표시하지 않았으며, **이번에 제안한 확장/정비의 완료를 확인했을 때** 체크한다.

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

<a id="p0"></a>

## P0 · 먼저: 현재 관측 근거·지원 공백·문서 모순·기본 회귀와 보안 경계

- [ ] **U001 — 공급자·실행 표면의 지원/출처 표시**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: CLI·앱·Work·Hook·로그별 지원 신호, 마지막 확인, 명시/추정/메타데이터를 표시
  - 우선 이유: 미관측을 완료·대기로 오판하는 위험부터 줄임
  - 선행 조건: 없음
  - 완료 기준: 지원표와 화면이 일치하고 unknown·부분 자료·과거 복원을 구분
  - 상세·출처: [U001](IMPROVEMENT_BACKLOG.md#u001)

- [ ] **U002 — Hooks 이력·인계 누락 보완**
  - 현재 범위: 확인된 통합 공백 · 상대 규모 M
  - 적용 내용: hook source와 permission.requested/session.ended를 History DTO·필터·문구·내보내기에 연결
  - 우선 이유: 저장된 근거가 조회에서 빠지는 재현 사례가 있음
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001)
  - 완료 기준: 두 Hook의 저장→snapshot→과거조회→인계와 재시작·중복 회귀 통과
  - 상세·출처: [U002](IMPROVEMENT_BACKLOG.md#u002)

- [ ] **U003 — 권한 요청의 주의 목록·알림 지원 결정/연결**
  - 현재 범위: 지원 결정 후 확장 · 상대 규모 M
  - 적용 내용: 현재 tool input 사건과 permission Hook의 차이를 명시하고 선택적으로 목록·알림 연결
  - 우선 이유: 권한 요청 저장을 알림 지원으로 오해하기 쉬움
  - 선행 조건: [U002](IMPROVEMENT_BACKLOG.md#u002)
  - 완료 기준: 과거/replay는 조용하고 새 요청만 중복 없이 안내; 승인 응답은 발생하지 않음
  - 상세·출처: [U003](IMPROVEMENT_BACKLOG.md#u003)

- [ ] **U004 — 수집 건강도·doctor·JSON 진단**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 최근 수신·지연·시계차·parse/unsupported·Hook queue·PID/연결 상태·복구 범위 진단
  - 우선 이유: 화면 정지와 수집 장애를 구분할 수 있어야 함
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001)
  - 완료 기준: 오류·원인·마지막 성공·미지원이 노출되며 no-data를 정상/0ms로 표시하지 않음
  - 상세·출처: [U004](IMPROVEMENT_BACKLOG.md#u004)

- [ ] **U005 — 현재 제품·로컬/원격 계약 정비**
  - 현재 범위: 문서 정비 · 상대 규모 S
  - 적용 내용: 확정 범위·프로젝트 등록·현재 로컬 쓰기/원격 읽기·각 기능 설정을 한 지원표로 정리
  - 우선 이유: 오래된 초기 설명이 구현 판단을 흔듦
  - 선행 조건: 없음
  - 완료 기준: 현재 코드와 핵심 표가 일치하고 과거 승인·시점은 보존
  - 상세·출처: [U005](IMPROVEMENT_BACKLOG.md#u005)
  - 진행 메모 (2026-10-31, #164): 현행 main b541145의 계약·공간 표와 A07/A09/A10 읽기 경계를 정비 중. PR #168·실제 운영·전체 출처 검증과 구분하며 완료 체크는 보류한다.

- [ ] **U006 — 공유 공간·모바일의 현행 기준 통합**
  - 현재 범위: 문서 정비 · 상대 규모 S
  - 적용 내용: 방 크기·정원·40 작업석·공통 원본·상태점·접점·12방 모바일의 기준 연결
  - 우선 이유: 옛 좌표·대표 좌석·3방 설명의 충돌 해소
  - 선행 조건: [U005](IMPROVEMENT_BACKLOG.md#u005)
  - 완료 기준: 현재 원본과 문서/INDEX가 같은 계약을 가리킴
  - 상세·출처: [U006](IMPROVEMENT_BACKLOG.md#u006)
  - 진행 메모 (2026-10-31, #164): 현행 main b541145의 계약·공간 표와 A07/A09/A10 읽기 경계를 정비 중. PR #168·실제 운영·전체 출처 검증과 구분하며 완료 체크는 보류한다.

- [ ] **U007 — 연구·검증 이력과 현재 사용법 분리**
  - 현재 범위: 문서 정비 · 상대 규모 S
  - 적용 내용: 과거 SHA·수치·fix/ship·배포 주장·단독 브랜치 인계와 현재 계약을 분리
  - 우선 이유: 이력의 통과·가상 설계를 현재 성과로 오해하지 않게 함
  - 선행 조건: [U005](IMPROVEMENT_BACKLOG.md#u005)
  - 완료 기준: 감사 A07/A09/A10의 파일별 처분을 적용하고 연구·승인 원문 유지
  - 상세·출처: [U007](IMPROVEMENT_BACKLOG.md#u007)
  - 진행 메모 (2026-10-31, #164): 현행 main b541145의 계약·공간 표와 A07/A09/A10 읽기 경계를 정비 중. PR #168·실제 운영·전체 출처 검증과 구분하며 완료 체크는 보류한다.

- [ ] **U008 — 캡처·생성 원본·에셋 출처/검증 manifest**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: run/commit/시각/명령/환경/fixture/hash·공통 sidecar·재생성 덮어쓰기·원작/라이선스 연결
  - 우선 이유: 중복 캡처를 독립 실행으로 세거나 최신 자산을 덮어쓰는 위험 방지
  - 선행 조건: [U007](IMPROVEMENT_BACKLOG.md#u007)
  - 완료 기준: 동일 결과 재사용과 새 실행을 구분하고 모든 반입/재생성의 원본·버전 추적
  - 상세·출처: [U008](IMPROVEMENT_BACKLOG.md#u008)

- [ ] **U009 — 중복·역순·복구·불변 조건과 지속 시험**
  - 현재 범위: 회귀 기반 있음 · 상대 규모 M
  - 적용 내용: 일반 상태/공간 참조·재시작·부분 JSONL·응답 유실·DB/망/모델 실패·10/30명·8~24시간·속성 검사
  - 우선 이유: 새 수집/실행 기능의 신뢰를 뒷받침
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 관련 단계만 격리 fixture로 측정; 실제 지표와 가상 F1/FPS/지연 목표를 구분
  - 상세·출처: [U009](IMPROVEMENT_BACKLOG.md#u009)

- [ ] **U010 — 정보 최소화·인증·정책·감사 경계 유지**
  - 현재 범위: 기반 있음·범위별 강화 · 상대 규모 M
  - 적용 내용: 비신뢰 로그/메시지/기억·비밀 저장 분리(필요 시 Secret Manager)·허용 경로·localhost·원격 인증/암호화·보존/삭제
  - 우선 이유: 모든 후속 데이터·공유·실행의 공통 조건
  - 선행 조건: 없음
  - 완료 기준: prompt/비공개 추론/비밀 기본 수집 금지·외부 쓰기 경계·정보 삭제·권한 우회 회귀
  - 상세·출처: [U010](IMPROVEMENT_BACKLOG.md#u010)


<a id="p1"></a>

## P1 · 다음: 기존 데이터로 관제·결과 검토·검색 효용 개선

- [ ] **U011 — 고정 환경 시각 회귀와 의미 검사 결합**
  - 현재 범위: 기반 있음·보강 · 상대 규모 M
  - 적용 내용: OS·브라우저·폰트·DPR·시각을 고정한 screenshot diff와 접점/경로 회귀
  - 우선 이유: 현 Canvas 품질을 지키며 후속 UI 변경을 싸게 검증
  - 선행 조건: [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 차이 이미지 수동 판정·fixture 고정; baseline 자동 덮어쓰기로 실패를 숨기지 않음
  - 상세·출처: [U011](IMPROVEMENT_BACKLOG.md#u011)

- [ ] **U012 — 부모·자식·팀 관계 탐색**
  - 현재 범위: 기반 있음·확장 · 상대 규모 M
  - 적용 내용: parent ID 트리/선/클러스터·자식 수명·일회 자식과 팀원·동일 색·누락 부모 표시
  - 우선 이유: 이미 있는 관계 정보를 바로 관제 효용으로 전환
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001)
  - 완료 기준: 동명이인·역순·목록 밖 부모·팀/자식 차이가 정확; 자식 성공을 부모 완료로 승격하지 않음
  - 상세·출처: [U012](IMPROVEMENT_BACKLOG.md#u012)

- [ ] **U013 — 작업–파일–버전–검증–PR 근거 연결**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 정규 경로·checkout/common Git directory·artifact/hash/commit·현재 PR head·CI annotations와 diff 왕복
  - 우선 이유: 새 기능보다 결과 검토의 신뢰도를 높임
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 새 commit 뒤 옛 CI를 최신 성공으로 쓰지 않고 수동 완료와 외부 근거 분리
  - 상세·출처: [U013](IMPROVEMENT_BACKLOG.md#u013)

- [ ] **U014 — 동일 파일 작업 겹침 안내**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 적용 내용: 정규 파일 ID와 최근 작업 구간으로 가능한 충돌을 안내
  - 우선 이유: 여러 세션의 변경 충돌을 미리 파악
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 같은 파일명/다른 checkout을 구분하고 advisory를 잠금·소유권·자동 중단으로 쓰지 않음
  - 상세·출처: [U014](IMPROVEMENT_BACKLOG.md#u014)

- [ ] **U015 — 세션 인스펙터·통합 작업대·화이트보드**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 모델/브랜치/작업/파일/시간/도구/자식·부분자료·공개 진행을 상세와 중앙 보드에 연결
  - 우선 이유: 사무실에서 실제 근거까지 이동하는 비용 감소
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U012](IMPROVEMENT_BACKLOG.md#u012)
  - 완료 기준: PC·모바일이 같은 세션/근거를 열고 불완전·미관측 값을 명시
  - 상세·출처: [U015](IMPROVEMENT_BACKLOG.md#u015)

- [ ] **U016 — 다음 주의 사건 이동·선택 포커스**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 입력 요청·오류 신호에서 N/P·목록 이동·선택 카메라/알림·최근 사건 요약
  - 우선 이유: 여러 프로젝트에서 사용자가 필요한 순간을 찾기 쉽게 함
  - 선행 조건: [U003](IMPROVEMENT_BACKLOG.md#u003) · [U015](IMPROVEMENT_BACKLOG.md#u015)
  - 완료 기준: 키보드·터치로 같은 사건 이동, 과거 알림 억제·사용자 포커스 보존
  - 상세·출처: [U016](IMPROVEMENT_BACKLOG.md#u016)

- [ ] **U017 — 명령 팔레트·키보드·접근성**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 프로젝트/세션 검색·단축키 도움·초점·레이블·reduced motion·화면 정보 접근
  - 우선 이유: 큰 장면을 계속 탐색하는 수고를 줄임
  - 선행 조건: [U015](IMPROVEMENT_BACKLOG.md#u015)
  - 완료 기준: 주요 관제 동작을 키보드/터치로 수행하고 장면만 보지 않아도 상태 확인
  - 상세·출처: [U017](IMPROVEMENT_BACKLOG.md#u017)

- [ ] **U018 — 프로젝트/머신 범위·구역·즐겨찾기**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 저장소별 층·cwd 구역·프로젝트 칸막이·개인 자리·핀·북마크·지속 이름/색
  - 우선 이유: 이미 있는 프로젝트/직원 정체성을 탐색에 활용
  - 선행 조건: [U012](IMPROVEMENT_BACKLOG.md#u012)
  - 완료 기준: worktree는 같은 프로젝트로 묶고 다른 호스트/프로젝트는 이름만으로 합치지 않음
  - 상세·출처: [U018](IMPROVEMENT_BACKLOG.md#u018)

- [ ] **U019 — docs·노트·허용 이력의 출처 검색**
  - 현재 범위: 노트 검색만 있음 · 상대 규모 M
  - 적용 내용: 대장 태그/제목/절/본문·발췌·원문·프로젝트 필터와 검색 API
  - 우선 이유: 자료를 다시 찾는 반복 비용이 큼; 모델 없이 시작 가능
  - 선행 조건: [U005](IMPROVEMENT_BACKLOG.md#u005) · [U007](IMPROVEMENT_BACKLOG.md#u007)
  - 완료 기준: 파일 추가/수정/삭제·현재/연구 구분·짧은 한글·근거 경로·허용 범위 평가
  - 상세·출처: [U019](IMPROVEMENT_BACKLOG.md#u019)

- [ ] **U020 — 도구 호출·결과·턴·부분 자료 정합성**
  - 현재 범위: 기반 있음·보강 · 상대 규모 M
  - 적용 내용: 늦은 결과 결합·공개 응답/진행 묶기·호출 ID·불완전/잘림 배지·출처 보존
  - 우선 이유: 재생·분석 전에 사건 연결 정확성이 필요
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U002](IMPROVEMENT_BACKLOG.md#u002)
  - 완료 기준: 중복·누락·순서 역전·프로세스 생존/연결 차이를 설명하고 비공개 추론 새 수집 없음
  - 상세·출처: [U020](IMPROVEMENT_BACKLOG.md#u020)

- [ ] **U021 — 읽기 전용 사건 재생·되감기·내보내기**
  - 현재 범위: 이력 조회만 있음 · 상대 규모 M
  - 적용 내용: 같은 투영 계약으로 타임라인 재생·시간 압축·PNG/GIF/JSON/Markdown/CSV/HTML 범위별 export
  - 우선 이유: 사후 검토·재현·인계에 재사용 가능
  - 선행 조건: [U020](IMPROVEMENT_BACKLOG.md#u020) · [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 도구 재실행 없이 동일 논리 상태 재현; 민감 정보 제거·부분 이력·기간/버전 명시
  - 상세·출처: [U021](IMPROVEMENT_BACKLOG.md#u021)

- [ ] **U022 — 오류 복구·세션 비교·변경 집중도 분석**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 적용 내용: 오류 밀도·재시도/다른 접근·도구 성공률·동시성·두 세션 비교·파일 heatmap
  - 우선 이유: 실패 개수보다 해결 과정과 병목을 파악
  - 선행 조건: [U021](IMPROVEMENT_BACKLOG.md#u021) · [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 특정 도구 실패와 업무 실패를 구분하고 같은 fixture/버전/기간으로 비교
  - 상세·출처: [U022](IMPROVEMENT_BACKLOG.md#u022)

- [ ] **U023 — 이력 저장·지연 로딩·보관·캐시**
  - 현재 범위: 부분 구현 · 상대 규모 M
  - 적용 내용: 대량 import·색인/페이지·긴 대화 접기·IndexedDB 선택 캐시·배치·유휴 퇴거·일별 집계
  - 우선 이유: 장기 사용과 검색/재생의 비용을 제한
  - 선행 조건: [U020](IMPROVEMENT_BACKLOG.md#u020) · [U019](IMPROVEMENT_BACKLOG.md#u019)
  - 완료 기준: 보관/삭제/수정이 모든 캐시·검색에 반영되고 제한/불완전 범위 표시
  - 상세·출처: [U023](IMPROVEMENT_BACKLOG.md#u023)

- [ ] **U024 — 기간별 토큰·캐시·비용 추정 분석**
  - 현재 범위: reported 표본만 있음 · 상대 규모 M
  - 적용 내용: 공급자/모델/프로젝트/턴/자식별 집계·요율 버전·cache/input/output/reasoning 중복 방지·예산 경고
  - 우선 이유: 비용을 보기 전에 합산·범위 오류를 예방
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U023](IMPROVEMENT_BACKLOG.md#u023)
  - 완료 기준: 누적 샘플을 합산하지 않고 API 환산/실결제/실한도와 미확인 범위를 구분
  - 상세·출처: [U024](IMPROVEMENT_BACKLOG.md#u024)

- [ ] **U025 — 적용 설정·Hook/Skill/Agent 출처와 동작 확인**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 적용 내용: 기본/전역/프로젝트/로컬 설정 차이·실효 설정·Hook 발생·모델 변경·실제 Skill 호출 통계
  - 우선 이유: 설정이 존재하는 것과 동작하는 것을 구분
  - 선행 조건: [U004](IMPROVEMENT_BACKLOG.md#u004) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 본문 언급을 호출로 세지 않고 비밀 마스킹·설정 출처·해제 동작 설명
  - 상세·출처: [U025](IMPROVEMENT_BACKLOG.md#u025)

- [ ] **U026 — 의존 작업 미리보기·검토 게이트**
  - 현재 범위: 기반 있음·확장 · 상대 규모 M
  - 적용 내용: 현재 수동 dependsOn/기준/revision/slot으로 실행 가능한 다음 작업·차단 사유 dry-run
  - 우선 이유: 자동 실행 없이 보드와 실행의 연결 효용 확인
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 미완료 의존·바뀐 카드/산출물·검토 미확인을 구분하고 사용자가 시작
  - 상세·출처: [U026](IMPROVEMENT_BACKLOG.md#u026)

- [ ] **U027 — 관찰→업무→인지→사회 단계 합격표**
  - 현재 범위: 기반 일부·통합 필요 · 상대 규모 M
  - 적용 내용: 원문 4단계·3개 POC와 15개 지표·버전/시드/아티팩트·기능/품질/비용 합격 관리
  - 우선 이유: 장기 제안 전체를 첫 구현 완료로 처리하지 않게 함
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 각 단계의 입력/선행/실측/남은 조건을 연결하고 허가·구현·배포·성능을 분리
  - 상세·출처: [U027](IMPROVEMENT_BACKLOG.md#u027)


<a id="p2"></a>

## P2 · 조건부: 실제 수요·지원 표면·평가 조건을 갖춘 운영 확장

- [ ] **U028 — 명시적으로 선택한 맥락 패킷**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 적용 내용: 문서/노트·출처/hash·직원별 허용 맥락·전송 미리보기·상한·만료
  - 우선 이유: 검색 품질을 입증한 뒤 소유 실행에 한정해 재사용
  - 선행 조건: [U019](IMPROVEMENT_BACKLOG.md#u019) · [U026](IMPROVEMENT_BACKLOG.md#u026) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 수정/삭제 뒤 재확인하고 기존 관찰 세션 자동 주입 없음
  - 상세·출처: [U028](IMPROVEMENT_BACKLOG.md#u028)

- [ ] **U029 — 배치·충돌·접점 검사의 시각 설명**
  - 현재 범위: 검사 기반 있음 · 상대 규모 M
  - 적용 내용: 실패 item/station·이동 경로·도달 면·충돌 레이어를 편집 미리보기에 표시
  - 우선 이유: 반복 가구 조정의 디버깅 부담 감소
  - 선행 조건: [U006](IMPROVEMENT_BACKLOG.md#u006) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 기존 검사와 같은 좌표·원본·실패 결과를 설명
  - 상세·출처: [U029](IMPROVEMENT_BACKLOG.md#u029)

- [ ] **U030 — 배치 undo/redo·프리셋·왕복·탭 충돌**
  - 현재 범위: 일부 왕복 있음 · 상대 규모 M
  - 적용 내용: 영역/가구 배치 JSON·선택 Tiled 변환·diff·버전 충돌·import/export
  - 우선 이유: 안전한 배치 실험과 공유가 필요할 때 적용
  - 선행 조건: [U029](IMPROVEMENT_BACKLOG.md#u029)
  - 완료 기준: 고정 자산·flip/좌석 제약을 보존하고 잘못된 import/동시 저장은 적용 전 거부
  - 상세·출처: [U030](IMPROVEMENT_BACKLOG.md#u030)

- [ ] **U031 — 가벼운 보기·위젯·미니맵**
  - 현재 범위: 모바일 기반 있음 · 상대 규모 M
  - 적용 내용: 상시 작은 관제와 큰 사무실 지도·저성능/휴대폰용 간결 보기
  - 우선 이유: 많은 방/세션에서 정보 밀도와 렌더 비용 개선
  - 선행 조건: [U017](IMPROVEMENT_BACKLOG.md#u017) · [U018](IMPROVEMENT_BACKLOG.md#u018)
  - 완료 기준: 같은 사건/선택을 공유하고 작은 화면에서 핵심 상태·근거 접근
  - 상세·출처: [U031](IMPROVEMENT_BACKLOG.md#u031)

- [ ] **U032 — 렌더 상태 분리·통합 루프·절전·자원 정리**
  - 현재 범위: 기반 있음·계측 보강 · 상대 규모 M
  - 적용 내용: 정적/동적 레이어·텍스처/아틀라스·tick/위치 보간·장면 수명·애니메이션 데이터·비활성 pause
  - 우선 이유: 엔진 교체 전에 장시간 성능을 보존
  - 선행 조건: [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 이벤트 1건이 프레임마다 재발생하지 않고 누수·숨긴 화면 부하 측정
  - 상세·출처: [U032](IMPROVEMENT_BACKLOG.md#u032)

- [ ] **U033 — 버전 있는 Hook/공통 입력 어댑터**
  - 현재 범위: 제한 Hook 있음 · 상대 규모 M
  - 적용 내용: 타입 공급자 경계·단일 저장소/분배·Hook+로그 공존·fail-open·설정 병합/원본 복구
  - 우선 이유: 소비 공백부터 해결한 뒤 신호 확장
  - 선행 조건: [U002](IMPROVEMENT_BACKLOG.md#u002) · [U025](IMPROVEMENT_BACKLOG.md#u025)
  - 완료 기준: 설치 버전 fixture·중복/역순·사전 세션 복구·기존 Hook 보존·제거·기본 opt-in
  - 상세·출처: [U033](IMPROVEMENT_BACKLOG.md#u033)

- [ ] **U034 — 공식 Codex 읽기 관찰 POC**
  - 현재 범위: 소유 실행만 사용 · 상대 규모 M
  - 적용 내용: 설치 버전 schema·초기화/capability·thread 목록/이력·상태·source/GitInfo·연결 범위 확인
  - 우선 이유: 공개 계약이 실제 관찰 범위를 제공할 때만 채택
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U004](IMPROVEMENT_BACKLOG.md#u004) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 격리 실험·지원표 통과; 외부 앱 세션 부착/turn 실행을 관찰로 자동 수행하지 않음
  - 상세·출처: [U034](IMPROVEMENT_BACKLOG.md#u034)

- [ ] **U035 — 수요 기반 OpenCode·기타 공급자 입력**
  - 현재 범위: 신규 공급자 조건부 · 상대 규모 M
  - 적용 내용: v1/v2 plugin·로그/SQLite/SSE 호환·MCP 상태 push·Copilot/Hermes 등 공통 ingress
  - 우선 이유: 실제 사용 수요와 권한이 있어야 유지 비용을 정당화
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U033](IMPROVEMENT_BACKLOG.md#u033)
  - 완료 기준: 공급자별 fixture·초기 목록/재연결·인증·method/path allowlist·미지원 표시
  - 상세·출처: [U035](IMPROVEMENT_BACKLOG.md#u035)

- [ ] **U036 — 선택 로컬 OpenTelemetry**
  - 현재 범위: 신규 조건부 · 상대 규모 M
  - 적용 내용: agent/workflow/plan/tool/skill span·부모 trace·지연/실패 상관관계
  - 우선 이유: 로컬 진단으로 부족한 지표가 있을 때
  - 선행 조건: [U004](IMPROVEMENT_BACKLOG.md#u004) · [U020](IMPROVEMENT_BACKLOG.md#u020) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: Development 규약 버전 고정·중복 제거·보관 정책·본문 제외·외부 전송 기본 없음
  - 상세·출처: [U036](IMPROVEMENT_BACKLOG.md#u036)

- [ ] **U037 — 다중 호스트·데몬 관제**
  - 현재 범위: 로컬 다프로젝트만 있음 · 상대 규모 M
  - 적용 내용: host+provider+session 네임스페이스·프로젝트/머신 범위·원격 상태·재연결
  - 우선 이유: 원격 PC 수요가 있을 때 확장
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 동일 UUID/경로 충돌·단절·인증·버전 불일치가 올바르게 분리
  - 상세·출처: [U037](IMPROVEMENT_BACKLOG.md#u037)

- [ ] **U038 — 만료되는 읽기 전용 공유·QR**
  - 현재 범위: 개인 원격 조회만 있음 · 상대 규모 M
  - 적용 내용: 기간 제한 관측 링크·익명화된 내보내기·선택 릴레이
  - 우선 이유: 공유 수요가 생겼을 때 최소 권한으로 확장
  - 선행 조건: [U010](IMPROVEMENT_BACKLOG.md#u010) · [U037](IMPROVEMENT_BACKLOG.md#u037)
  - 완료 기준: 만료/철회/수신 권한/정보 최소화·인증·암호화와 쓰기 거부를 검증
  - 상세·출처: [U038](IMPROVEMENT_BACKLOG.md#u038)

- [ ] **U039 — 모바일 설치·잠금/통신망 복귀**
  - 현재 범위: 모바일/개인 중계 있음 · 상대 규모 M
  - 적용 내용: manifest·아이콘·정적 shell 선택 캐시·snapshot/SSE 재동기화·상시 서버 재시작 복구
  - 우선 이유: 휴대폰 실제 사용의 연결 안정성 개선
  - 선행 조건: [U004](IMPROVEMENT_BACKLOG.md#u004) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 실기 Wi-Fi/LTE·잠금/앱 전환/재부팅·접근 거부·오래된 상태 표시 검증
  - 상세·출처: [U039](IMPROVEMENT_BACKLOG.md#u039)

- [ ] **U040 — 백그라운드 중요 알림**
  - 현재 범위: 전경 알림만 있음 · 상대 규모 M
  - 적용 내용: 동의·해지·기기별 최소 메시지·중복 방지·탭 후 최신 조회
  - 우선 이유: 실제 휴대폰 사용 수요가 있을 때
  - 선행 조건: [U039](IMPROVEMENT_BACKLOG.md#u039) · [U003](IMPROVEMENT_BACKLOG.md#u003)
  - 완료 기준: 잠금 화면/해지/재연결 시험; 응답 반환을 업무 성공 알림으로 승격하지 않음
  - 상세·출처: [U040](IMPROVEMENT_BACKLOG.md#u040)

- [ ] **U041 — 소유 실행의 정책·예산·비용 보고**
  - 현재 범위: 제한 실행 있음 · 상대 규모 M
  - 적용 내용: 허용 경로/권한·실행/회의 횟수·시간·report·준비/시작 시 범위 검사
  - 우선 이유: 자율 큐보다 먼저 소유권과 비용 경계 확인
  - 선행 조건: [U024](IMPROVEMENT_BACKLOG.md#u024) · [U026](IMPROVEMENT_BACKLOG.md#u026) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 새 소유 실행만 적용·취소와 종료 분리·금액 상한은 제공자 enforcement 없이 보장하지 않음
  - 상세·출처: [U041](IMPROVEMENT_BACKLOG.md#u041)

- [ ] **U042 — 버전 있는 직원 프로필·역할·약속**
  - 현재 범위: 수동 프로필 있음 · 상대 규모 M
  - 적용 내용: 영속 employee와 runtime/session ID·업무 원칙·수동 확인 경험·지속 이름/외형
  - 우선 이유: 자동 인지 전에 직원 정체성·출처를 안정화
  - 선행 조건: [U018](IMPROVEMENT_BACKLOG.md#u018) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 재연결/모델 변경에도 명시적 ID 유지; 가상 설정/수동 사실/관측을 별도 표시
  - 상세·출처: [U042](IMPROVEMENT_BACKLOG.md#u042)

- [ ] **U043 — 기억 유형·출처·시간·정정 상태**
  - 현재 범위: 수동 노트만 있음 · 상대 규모 M
  - 적용 내용: working/episodic/semantic/procedural/shared/social·사건/관찰/해석/관계 분리·reported/verified·시간/대체
  - 우선 이유: 자동 추출·인지가 신뢰할 저장 계약을 필요로 함
  - 선행 조건: [U042](IMPROVEMENT_BACKLOG.md#u042) · [U013](IMPROVEMENT_BACKLOG.md#u013)
  - 완료 기준: 소문 자동 사실 승격 금지·occurred/learned·validity/supersession·정정 원천 추적
  - 상세·출처: [U043](IMPROVEMENT_BACKLOG.md#u043)

- [ ] **U044 — 직원 기억의 접근·삭제·보존 정책**
  - 현재 범위: 직원 분류는 필터뿐 · 상대 규모 M
  - 적용 내용: private/team/public·프로젝트/직원별 강제 접근·삭제·선택 망각·캐시 취소
  - 우선 이유: 개인 기억을 만들기 전에 정보 누출을 막음
  - 선행 조건: [U043](IMPROVEMENT_BACKLOG.md#u043) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 불허 기억 검색/맥락 주입 차단·원문 삭제가 색인/요약/캐시까지 전파
  - 상세·출처: [U044](IMPROVEMENT_BACKLOG.md#u044)

- [ ] **U045 — 선택적 한국어 요약·세션 brief**
  - 현재 범위: 규칙 진행 표시 있음 · 상대 규모 M
  - 적용 내용: 공개 내용 기반 요약·이름/업무 라벨·캐시·원문/부분성·사용자 opt-in
  - 우선 이유: 원문 탐색·정확성 기준 뒤에 읽기 부담 감소
  - 선행 조건: [U015](IMPROVEMENT_BACKLOG.md#u015) · [U028](IMPROVEMENT_BACKLOG.md#u028) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 외부 전송/비용 미리보기·수정/삭제 반영·해제 가능·요약을 완료/사실 근거로 쓰지 않음
  - 상세·출처: [U045](IMPROVEMENT_BACKLOG.md#u045)

- [ ] **U046 — 모델·도구·Skill 사용과 효율 분석**
  - 현재 범위: 신규 확장 · 상대 규모 M
  - 적용 내용: 실제 호출/모델 변경·기간 성공률·cache·능력 사용·퇴역 스킬/설정 차이
  - 우선 이유: 설정/usage의 근거가 갖춰진 뒤
  - 선행 조건: [U025](IMPROVEMENT_BACKLOG.md#u025) · [U024](IMPROVEMENT_BACKLOG.md#u024) · [U022](IMPROVEMENT_BACKLOG.md#u022)
  - 완료 기준: 실제 호출만 집계·추정 비용/성공률의 범위 표시·단어 언급은 제외
  - 상세·출처: [U046](IMPROVEMENT_BACKLOG.md#u046)

- [ ] **U047 — 도구·모델·자산 도입 전 버전/권리 확인**
  - 현재 범위: 절차 보강 · 상대 규모 M
  - 적용 내용: 공개 자료/포크 고유 기능·라이선스·설치/해제·하드웨어·원본 에셋 권리 재검증
  - 우선 이유: 실제 반입 대상만 확인해 비용과 유지 부담 제한
  - 선행 조건: [U008](IMPROVEMENT_BACKLOG.md#u008)
  - 완료 기준: 채택 파일/버전/권리/플랫폼/실행 결과 기록; 읽은 README를 실행 성공으로 세지 않음
  - 상세·출처: [U047](IMPROVEMENT_BACKLOG.md#u047)

- [ ] **U048 — 업무 단계·가용성과 공간 투영**
  - 현재 범위: 12방·수동 단계 기반 있음 · 상대 규모 M
  - 적용 내용: stage/activity/lifecycle/collaboration/availability를 분리하고 검사/실험/미팅/스튜디오·인계함·통합/장애 작업대·소식/결과 카드를 같은 근거에 연결
  - 우선 이유: 기존 공간의 의미를 정확히 보여준 뒤 방을 더 늘림
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U032](IMPROVEMENT_BACKLOG.md#u032)
  - 완료 기준: 사람/작업/도구 수 구분·한 캐릭터 중복 출현 금지·불명확 Work 제목으로 자리 추정 없음·시각 이동과 실제 업무 단계 분리
  - 상세·출처: [U048](IMPROVEMENT_BACKLOG.md#u048)

- [ ] **U049 — 선택 GitHub Webhook·정합성 갱신**
  - 현재 범위: 제한 polling만 있음 · 상대 규모 M
  - 적용 내용: 필요한 pull_request/check_run/check_suite action만 수신하고 head/annotation·delivery ID를 읽기 관측에 연결
  - 우선 이유: 현재 조회로 부족한 지연·호출량이 측정되면 전환
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 서명·중복/역순·재전달·payload 제한·누락 정기 재조회·등록 저장소 경계 검증
  - 상세·출처: [U049](IMPROVEMENT_BACKLOG.md#u049)

- [ ] **U050 — 명시적인 시연·샘플·공유 카드**
  - 현재 범위: 검증 fixture 기반 있음 · 상대 규모 M
  - 적용 내용: 민감 로그 없는 synthetic/staged 데이터·시간 압축·session brief·자식 발언/토큰 카드·실제 화면과 구분
  - 우선 이유: 공유/온보딩을 위해 실제 사용자 원문을 쓰지 않음
  - 선행 조건: [U021](IMPROVEMENT_BACKLOG.md#u021) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 시연임을 항상 표시하고 실제 품질/세션의 증거로 쓰지 않음; 모델 없는 재생·민감 정보 검사
  - 상세·출처: [U050](IMPROVEMENT_BACKLOG.md#u050)


<a id="p3"></a>

## P3 · 제품 범위 확장: 명시적 결정과 새 소유권/비용/권한 계약 뒤 AI 회사·모델 운영

- [ ] **U051 — 검증·승인·병합·배포 정책 엔진**
  - 현재 범위: 제한 실행 정책만 있음 · 상대 규모 L
  - 적용 내용: 인증→schema/capability→범위/예산→현실 부작용 승인→실행/거부 감사
  - 우선 이유: 자동 실행 범위 확대의 선행 조건
  - 선행 조건: [U010](IMPROVEMENT_BACKLOG.md#u010) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 감정/메시지/모델 제안이 권한을 바꾸지 않고 실제 테스트/CI/사람 결정을 게이트로 사용
  - 상세·출처: [U051](IMPROVEMENT_BACKLOG.md#u051)

- [ ] **U052 — 목표 분해·DAG 배정·작업 상태 엔진**
  - 현재 범위: 수동 보드만 있음 · 상대 규모 XL
  - 적용 내용: objective/acceptance/capability·직원 배정·검증 단계·자동 완료의 근거
  - 우선 이유: 실행형 회사로 확대할 때의 핵심 계약
  - 선행 조건: [U026](IMPROVEMENT_BACKLOG.md#u026) · [U042](IMPROVEMENT_BACKLOG.md#u042) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 계획 오류·의존성·차단·허용 상태 전이·검증 완료를 자동 발언과 구분
  - 상세·출처: [U052](IMPROVEMENT_BACKLOG.md#u052)

- [ ] **U053 — 소유 작업 큐·시도·재시도·체크포인트**
  - 현재 범위: 단일 수동 시작만 있음 · 상대 규모 XL
  - 적용 내용: 독립/의존 작업 스케줄·중단/재개·attempt·반환/실패/한도·중복 방지·워크플로 엔진 비교
  - 우선 이유: 실행 정책·검증 게이트 뒤에 자동화
  - 선행 조건: [U052](IMPROVEMENT_BACKLOG.md#u052) · [U041](IMPROVEMENT_BACKLOG.md#u041) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 응답 유실·재시작·취소·한도에서 중복 외부 변경 없음; 동시성 증가는 별도 검증
  - 상세·출처: [U053](IMPROVEMENT_BACKLOG.md#u053)

- [ ] **U054 — 자동 작업 격리·파일 직렬화·병합 정책**
  - 현재 범위: 작업 방식으로만 사용 · 상대 규모 L
  - 적용 내용: 앱 소유 작업별 linked worktree·동일 파일 잠금/직렬·변경 검토·정리
  - 우선 이유: 큐의 실제 변경을 격리해야 함
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013) · [U052](IMPROVEMENT_BACKLOG.md#u052) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 작업/checkout/산출물 버전 검증·충돌·실패 복구·보존 후 정리; 원래 세션 checkout 미변경
  - 상세·출처: [U054](IMPROVEMENT_BACKLOG.md#u054)

- [ ] **U055 — PR/Issue 생성 등 외부 부작용 멱등성**
  - 현재 범위: 읽기 PR 관측만 있음 · 상대 규모 L
  - 적용 내용: 새 소유 실행의 외부 요청 키·실제 결과 재조회·중복 생성 방지
  - 우선 이유: 실제 외부 쓰기를 허용할 때 필요한 안전 계약
  - 선행 조건: [U051](IMPROVEMENT_BACKLOG.md#u051) · [U013](IMPROVEMENT_BACKLOG.md#u013) · [U053](IMPROVEMENT_BACKLOG.md#u053)
  - 완료 기준: 생성 응답 유실 후 외부 ID로 복구·권한/저장소/사용자 의도 일치
  - 상세·출처: [U055](IMPROVEMENT_BACKLOG.md#u055)

- [ ] **U056 — 내구 Message Bus·직원 Inbox**
  - 현재 범위: 수동 인계만 있음 · 상대 규모 L
  - 적용 내용: task/review/question/proposal/objection/decision/handoff/social·corr/reply/artifact·만료·수신·오프라인 큐
  - 우선 이유: 직접 런타임 호출을 줄이고 협업을 추적
  - 선행 조건: [U042](IMPROVEMENT_BACKLOG.md#u042) · [U051](IMPROVEMENT_BACKLOG.md#u051) · [U044](IMPROVEMENT_BACKLOG.md#u044)
  - 완료 기준: 발신자 인증/공개 범위/민감도·순서/중복/재시도·오프라인/사칭 회귀
  - 상세·출처: [U056](IMPROVEMENT_BACKLOG.md#u056)

- [ ] **U057 — 독립 검토·다자 회의·결정 후속 연결**
  - 현재 범위: 두 역할 순차 실험 있음 · 상대 규모 L
  - 적용 내용: 의제/권한·독립 의견·증거·반론·책임자 결정·후속 작업·턴/예산/종료
  - 우선 이유: 기존 실험 효용을 확인한 뒤 확대
  - 선행 조건: [U013](IMPROVEMENT_BACKLOG.md#u013) · [U056](IMPROVEMENT_BACKLOG.md#u056) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 같은 산출물 버전·미합의/부분 실패·종료·단일 AI 대비 품질/비용 개선 검증
  - 상세·출처: [U057](IMPROVEMENT_BACKLOG.md#u057)

- [ ] **U058 — 외부 A2A·MCP·내부 버스 연결**
  - 현재 범위: 신규 조건부 · 상대 규모 L
  - 적용 내용: 이기종 Agent Card/Task/Message/Artifact와 도구/리소스 어댑터 경계
  - 우선 이유: 실제 외부 상호운용 필요가 있을 때
  - 선행 조건: [U056](IMPROVEMENT_BACKLOG.md#u056) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 메시지 인증/스키마/범위 매핑·GUI 임의 세션 제어로 확대하지 않음
  - 상세·출처: [U058](IMPROVEMENT_BACKLOG.md#u058)

- [ ] **U059 — 소유 터미널·tmux/SSH/샌드박스 복구**
  - 현재 범위: 소유 read-only 실행만 있음 · 상대 규모 L
  - 적용 내용: 실행 위치·데몬 PTY/xterm·연결 재개·Windows 대안·모바일 단말
  - 우선 이유: 터미널 제어 수요가 확정된 뒤
  - 선행 조건: [U051](IMPROVEMENT_BACKLOG.md#u051) · [U041](IMPROVEMENT_BACKLOG.md#u041) · [U037](IMPROVEMENT_BACKLOG.md#u037)
  - 완료 기준: 연결/프로세스/작업 상태 분리·인증/취소·소유권·재연결 중복·플랫폼 차이 검증
  - 상세·출처: [U059](IMPROVEMENT_BACKLOG.md#u059)

- [ ] **U060 — 로컬 모델·하드웨어·한국어/JSON 평가**
  - 현재 범위: 환경 정보만 있음 · 상대 규모 L
  - 적용 내용: 실제 CUDA/RAM/VRAM/KV cache·소형 후보/양자화·TTFT/p95/tok/s·1/2/4동시·지속 운용
  - 우선 이유: 실행 비용·품질을 모르고 모델을 선택하지 않음
  - 선행 조건: [U019](IMPROVEMENT_BACKLOG.md#u019) · [U010](IMPROVEMENT_BACKLOG.md#u010)
  - 완료 기준: 정확 모델/해시/프롬프트·기억/한국어 품질·기존 작업 자원 영향 보고
  - 상세·출처: [U060](IMPROVEMENT_BACKLOG.md#u060)

- [ ] **U061 — 평가 후 선택 의미 검색·퍼지 검색**
  - 현재 범위: 신규 실험 · 상대 규모 L
  - 적용 내용: 한국어 정답/출처 세트·lexical/FTS 기준선 대비 임베딩·동일 모델·fallback·캐시
  - 우선 이유: 기준 검색이 놓친 사례가 입증되어야 함
  - 선행 조건: [U019](IMPROVEMENT_BACKLOG.md#u019) · [U044](IMPROVEMENT_BACKLOG.md#u044) · [U060](IMPROVEMENT_BACKLOG.md#u060)
  - 완료 기준: Recall/잘못된 상위 결과·삭제 반영·지연/RAM/VRAM 개선 없으면 도입 중단
  - 상세·출처: [U061](IMPROVEMENT_BACKLOG.md#u061)

- [ ] **U062 — 자동 기억 후보·성찰·검토 제안**
  - 현재 범위: 규칙 제안만 있음 · 상대 규모 L
  - 적용 내용: 사건→후보→출처/접근 검증→분류/저장 제안·중요 사건/모순/완료의 reflection
  - 우선 이유: 사실/권한/품질 기준 뒤에 자동화
  - 선행 조건: [U043](IMPROVEMENT_BACKLOG.md#u043) · [U044](IMPROVEMENT_BACKLOG.md#u044) · [U060](IMPROVEMENT_BACKLOG.md#u060)
  - 완료 기준: 허위 출처·인젝션·요약 손실·오염을 평가하고 공식 정책 채택은 별도 승인
  - 상세·출처: [U062](IMPROVEMENT_BACKLOG.md#u062)

- [ ] **U063 — 공유 모델 서버·직원별 격리·역할 분담**
  - 현재 범위: 신규 실험 · 상대 규모 L
  - 적용 내용: llama.cpp/Ollama 후보·공유 가중치·개인 컨텍스트·규칙/소형/전문 모델 분담
  - 우선 이유: 파일럿 합격 모델만 운영 대상으로 검토
  - 선행 조건: [U060](IMPROVEMENT_BACKLOG.md#u060) · [U044](IMPROVEMENT_BACKLOG.md#u044)
  - 완료 기준: 컨텍스트/기억 누출 없음·자원 상한·대체/중지 경로·읽기 관제는 모델 없이 동작
  - 상세·출처: [U063](IMPROVEMENT_BACKLOG.md#u063)

- [ ] **U064 — 직원별 인지 맥락·모델 경계**
  - 현재 범위: 신규 연구 확장 · 상대 규모 L
  - 적용 내용: 기억/목표/상태를 직원 컨텍스트로 구성하고 모델을 교체 가능한 추론 도구로 사용
  - 우선 이유: 모델과 인격을 분리해야 지속성이 가능
  - 선행 조건: [U028](IMPROVEMENT_BACKLOG.md#u028) · [U043](IMPROVEMENT_BACKLOG.md#u043) · [U063](IMPROVEMENT_BACKLOG.md#u063)
  - 완료 기준: 세션/모델 교체·접근 경계·입력 버전 재현; 컨텍스트를 사실 보증으로 쓰지 않음
  - 상세·출처: [U064](IMPROVEMENT_BACKLOG.md#u064)

- [ ] **U065 — P0~P4 호출 큐·토큰/대화 비용 제어**
  - 현재 범위: 신규 실험 · 상대 규모 L
  - 적용 내용: 사용자→업무→협업→기억→잡담 우선·일/월 예산·최대 턴·반복 감지
  - 우선 이유: 상시 인지/사회 호출 전에 비용 폭주 방지
  - 선행 조건: [U063](IMPROVEMENT_BACKLOG.md#u063) · [U041](IMPROVEMENT_BACKLOG.md#u041)
  - 완료 기준: 업무 우선·잡담 생략·동시성/취소·과거 오류로 자동 재개하지 않음
  - 상세·출처: [U065](IMPROVEMENT_BACKLOG.md#u065)

- [ ] **U066 — 추론 역할·업무 분류 제안**
  - 현재 범위: 수동 역할/일부 분류 있음 · 상대 규모 L
  - 적용 내용: 작업 설명/명령 AST·복합 명령의 역할/위험 후보·근거/불확실성 표시
  - 우선 이유: 규칙으로 못 푼 실제 사례에 한정
  - 선행 조건: [U025](IMPROVEMENT_BACKLOG.md#u025) · [U060](IMPROVEMENT_BACKLOG.md#u060) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 추론/수동 역할 구분·JSON/출처 검증·자동 승인/차단/기억 확정 없음
  - 상세·출처: [U066](IMPROVEMENT_BACKLOG.md#u066)

- [ ] **U067 — 등록 서비스/Android 앱의 실행 계측**
  - 현재 범위: 별도 범위 · 상대 규모 L
  - 적용 내용: 공식·허용 인터페이스가 있는 애플리케이션의 실제 런타임 상태를 별도 어댑터로 수집
  - 우선 이유: 코딩 세션 활동을 앱 작동으로 오해하지 않음
  - 선행 조건: [U001](IMPROVEMENT_BACKLOG.md#u001) · [U033](IMPROVEMENT_BACKLOG.md#u033)
  - 완료 기준: 관측 대상/인증/이벤트 범위를 정의하고 실제 앱 상태로 검증
  - 상세·출처: [U067](IMPROVEMENT_BACKLOG.md#u067)

- [ ] **U068 — 확인된 한도 오류의 충전실·복구 판단**
  - 현재 범위: 범위 unknown으로 보류 · 상대 규모 L
  - 적용 내용: 계정/모델·한도 종류·오류/실행·초기화가 증명될 때만 대기 표시; 재개 정책은 별도 결정
  - 우선 이유: 토큰 사용량만으로 잔여/복구를 추정하면 오동작
  - 선행 조건: [U024](IMPROVEMENT_BACKLOG.md#u024) · [U041](IMPROVEMENT_BACKLOG.md#u041) · [U053](IMPROVEMENT_BACKLOG.md#u053)
  - 완료 기준: 지난 오류·수동 재개·범위 불명확·대기 중복에서 자동 처리 없음; 실제 가용성/권한 확인
  - 상세·출처: [U068](IMPROVEMENT_BACKLOG.md#u068)


<a id="p4"></a>

## P4 · 장기 실험·보류: 인지/사회 효과 또는 엔진·미술·패키징 필요성이 입증될 때

- [ ] **U069 — 지속 인지 상태·BDI·성격/신념/목표**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: Big Five·학습 선호·일시 상태·근거 있는 신념·goal/intention·ID/버전
  - 우선 이유: 현재 관제보다 제품 범위·평가 부담이 큼
  - 선행 조건: [U064](IMPROVEMENT_BACKLOG.md#u064) · [U062](IMPROVEMENT_BACKLOG.md#u062) · [U065](IMPROVEMENT_BACKLOG.md#u065)
  - 완료 기준: 경험/성향/목표별 차이·믿음 정정·모델/세션 교체 후 유지
  - 상세·출처: [U069](IMPROVEMENT_BACKLOG.md#u069)

- [ ] **U070 — 인지 평가·행동 후보·효용·정책 기록**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: 지각/회수/Appraisal/목표/후보→정책 필터→선택·실제 입력/점수/근거 로그
  - 우선 이유: 인지 저장과 권한 경계가 먼저 필요
  - 선행 조건: [U069](IMPROVEMENT_BACKLOG.md#u069) · [U051](IMPROVEMENT_BACKLOG.md#u051)
  - 완료 기준: 허용 후보만 선택·가중치는 실험 가설·사후 합리화 대신 당시 근거로 설명
  - 상세·출처: [U070](IMPROVEMENT_BACKLOG.md#u070)

- [ ] **U071 — 관찰–학습–성찰 피드백**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: 실행 결과와 개인 해석을 다음 기억·신념·선호·계획에 반영
  - 우선 이유: 잘못된 학습/기억 누적을 먼저 통제
  - 선행 조건: [U070](IMPROVEMENT_BACKLOG.md#u070) · [U062](IMPROVEMENT_BACKLOG.md#u062)
  - 완료 기준: 오류 믿음 정정·모순 보존·근거 없는 자동 정책 승격 없음
  - 상세·출처: [U071](IMPROVEMENT_BACKLOG.md#u071)

- [ ] **U072 — 인지·페르소나 인과 효과 평가**
  - 현재 범위: 연구 검증 · 상대 규모 L
  - 적용 내용: 성격만의 통제군·모델/시드/세션 반복·모듈 ablation·행동 일관성
  - 우선 이유: 그럴듯한 말투와 기능적 개선을 분리
  - 선행 조건: [U069](IMPROVEMENT_BACKLOG.md#u069) · [U070](IMPROVEMENT_BACKLOG.md#u070)
  - 완료 기준: 정보 부족/반례/약속 충돌/권한 밖 요청·모델 교체에서 개선 분포 확인
  - 상세·출처: [U072](IMPROVEMENT_BACKLOG.md#u072)

- [ ] **U073 — OCC 사건 평가·PAD 감정·감쇠**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: 성향/경험/관계의 반응 입력·중요도/시간·안정점·범위·행동/기억 영향
  - 우선 이유: 인지·행동 선택이 먼저 있어야 효과 평가 가능
  - 선행 조건: [U070](IMPROVEMENT_BACKLOG.md#u070) · [U072](IMPROVEMENT_BACKLOG.md#u072)
  - 완료 기준: 실험식임을 표시하고 시간/성격별 반응·실제 행동 효과를 ablation으로 확인
  - 상세·출처: [U073](IMPROVEMENT_BACKLOG.md#u073)

- [ ] **U074 — 6차원 방향성 관계와 사건 이력**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: 신뢰/호감/존경/친숙/갈등/호혜·비대칭·버전/시간·비판/갈등 복합 효과
  - 우선 이유: 증거 없는 호감 수치부터 추가하지 않음
  - 선행 조건: [U073](IMPROVEMENT_BACKLOG.md#u073) · [U043](IMPROVEMENT_BACKLOG.md#u043)
  - 완료 기준: 변화가 사건 경로로 설명되고 권한/테스트 우회 없음·행동 영향/재시작 검증
  - 상세·출처: [U074](IMPROVEMENT_BACKLOG.md#u074)

- [ ] **U075 — 업무와 분리한 ABM World Engine**
  - 현재 범위: 장기 연구 · 상대 규모 XL
  - 적용 내용: agents/environment/actions/interactions/institutions/history·권위 상태·행동 제안/규칙/트랜잭션
  - 우선 이유: 실제 관제와 가상 생활의 데이터/권한 분리 필요
  - 선행 조건: [U051](IMPROVEMENT_BACKLOG.md#u051) · [U070](IMPROVEMENT_BACKLOG.md#u070)
  - 완료 기준: 회사 엔진과 별도 권한·상태·world event log·simulation ID·부작용 mock
  - 상세·출처: [U075](IMPROVEMENT_BACKLOG.md#u075)

- [ ] **U076 — 실제/가상 시간·직원 일정·정지/가속**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: tick/step·일정·앱 종료/절전 정책·일시정지 후 새 행동 금지
  - 우선 이유: 세계 엔진의 재현 가능한 시간 계약 필요
  - 선행 조건: [U075](IMPROVEMENT_BACKLOG.md#u075)
  - 완료 기준: 실시간/가속/정지 전이·중단 복원·재생 상태가 동일
  - 상세·출처: [U076](IMPROVEMENT_BACKLOG.md#u076)

- [ ] **U077 — 지각 라우터·직원별 정보 비대칭**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: 직접 관찰·공식 문서·정당한 메시지로만 사건 전달
  - 우선 이유: 사회 기억의 사생활·사실 경계를 강제해야 함
  - 선행 조건: [U075](IMPROVEMENT_BACKLOG.md#u075) · [U044](IMPROVEMENT_BACKLOG.md#u044) · [U056](IMPROVEMENT_BACKLOG.md#u056)
  - 완료 기준: 허가되지 않은 정보를 자동으로 알지 못하고 관찰/해석/객관 사건 분리
  - 상세·출처: [U077](IMPROVEMENT_BACKLOG.md#u077)

- [ ] **U078 — 정보 전파·소문·변형·정정**
  - 현재 범위: 장기 연구 · 상대 규모 L
  - 적용 내용: 최초 출처·전달/수신자·시각·내용 변형·승인/사실 상태와 전파 그래프
  - 우선 이유: 전달 경로가 있어야 사회 변화 설명 가능
  - 선행 조건: [U077](IMPROVEMENT_BACKLOG.md#u077) · [U043](IMPROVEMENT_BACKLOG.md#u043)
  - 완료 기준: 전파 없이 기억 공유되지 않고 소문은 검증 없이 공식 사실이 되지 않음
  - 상세·출처: [U078](IMPROVEMENT_BACKLOG.md#u078)

- [ ] **U079 — 자발 이동·대화·도움·협력**
  - 현재 범위: 장기 연구 · 상대 규모 XL
  - 적용 내용: 일정·직접 메시지·중요 사건에만 인지 활성; 규칙 이동·제안 행동·예산/종료
  - 우선 이유: 세계/메시징/예산을 갖춘 뒤 최소 범위 시험
  - 선행 조건: [U076](IMPROVEMENT_BACKLOG.md#u076) · [U077](IMPROVEMENT_BACKLOG.md#u077) · [U065](IMPROVEMENT_BACKLOG.md#u065) · [U074](IMPROVEMENT_BACKLOG.md#u074)
  - 완료 기준: 무한 대화·매프레임 호출 없음·가속 세계에서 현실 도구 차단
  - 상세·출처: [U079](IMPROVEMENT_BACKLOG.md#u079)

- [ ] **U080 — 집단·규범·전문가·병목 네트워크**
  - 현재 범위: 연구 검증 · 상대 규모 L
  - 적용 내용: 중심성·상호작용 다양성·도움/갈등·소집단·정보 병목·비공식 관행 분석
  - 우선 이유: 패턴이 생겼다는 주장보다 인과 평가 필요
  - 선행 조건: [U078](IMPROVEMENT_BACKLOG.md#u078) · [U079](IMPROVEMENT_BACKLOG.md#u079)
  - 완료 기준: 프롬프트/난수/버그와 구분; 공식 회사 정책은 별도 승인
  - 상세·출처: [U080](IMPROVEMENT_BACKLOG.md#u080)

- [ ] **U081 — ODD·5명/30일·24시간 사회 파일럿**
  - 현재 범위: 연구 검증 · 상대 규모 XL
  - 적용 내용: 성격만/+기억/+감정관계/+자율 세계 대조·시드/모델 반복·15개 지표·원로그
  - 우선 이유: 장기 사회 효과/비용을 검증할 최종 단계
  - 선행 조건: [U080](IMPROVEMENT_BACKLOG.md#u080) · [U072](IMPROVEMENT_BACKLOG.md#u072) · [U009](IMPROVEMENT_BACKLOG.md#u009)
  - 완료 기준: 기능 불변·품질 개선·비용 수용·사회 인과성 모두 보고; 가상 목표를 실측으로 표시하지 않음
  - 상세·출처: [U081](IMPROVEMENT_BACKLOG.md#u081)

- [ ] **U082 — 시간·관계 질의용 지식 그래프**
  - 현재 범위: 조건부 보류 · 상대 규모 L
  - 적용 내용: 관계형+검색을 기본으로 Graphiti/Zep 계열 선택 비교
  - 우선 이유: 현재 작은 노트에 그래프 DB 강제할 이유 부족
  - 선행 조건: [U061](IMPROVEMENT_BACKLOG.md#u061) · [U062](IMPROVEMENT_BACKLOG.md#u062)
  - 완료 기준: 복잡 질의의 누락/시간 오답을 기준선 대비 줄이고 삭제/추출/운영 비용 평가
  - 상세·출처: [U082](IMPROVEMENT_BACKLOG.md#u082)

- [ ] **U083 — 테마·글꼴·반려동물·낮밤 선택**
  - 현재 범위: 일부 외형 선택 있음 · 상대 규모 L
  - 적용 내용: 구역/레이아웃·공유 에셋팩·사용자 미술 선호와 장식 행동
  - 우선 이유: 관제 신뢰도보다 낮은 우선순위
  - 선행 조건: [U030](IMPROVEMENT_BACKLOG.md#u030) · [U047](IMPROVEMENT_BACKLOG.md#u047) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 원작/라이선스·성능·접근성·정보 의미를 보존하며 장식을 실제 업무로 표시하지 않음
  - 상세·출처: [U083](IMPROVEMENT_BACKLOG.md#u083)

- [ ] **U084 — 독립 데스크톱·Android/iOS 포장**
  - 현재 범위: 조건부 보류 · 상대 규모 L
  - 적용 내용: 현재 웹과 조회 계약 재사용·플랫폼별 서명/배포/업데이트/복귀 시험
  - 우선 이유: PWA/웹으로 충족되지 않는 요구가 있어야 함
  - 선행 조건: [U039](IMPROVEMENT_BACKLOG.md#u039) · [U047](IMPROVEMENT_BACKLOG.md#u047)
  - 완료 기준: 플랫폼 빌드 환경·유지 비용·권한·실기 복귀 검증; PC만으로 iOS 빌드 가능하다고 가정하지 않음
  - 상세·출처: [U084](IMPROVEMENT_BACKLOG.md#u084)

- [ ] **U085 — 절차적 스프라이트·저비용 공간 시안**
  - 현재 범위: 조건부 보류 · 상대 규모 L
  - 적용 내용: CanvasTexture 등으로 프로토타입을 만들고 기존 시각과 비교
  - 우선 이유: 새 미술/시안이 실제로 필요한 때
  - 선행 조건: [U047](IMPROVEMENT_BACKLOG.md#u047) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 개별 라이선스·규격·알파·가림·접점·가독성·메모리 비교; 기존 원본 보존
  - 상세·출처: [U085](IMPROVEMENT_BACKLOG.md#u085)

- [ ] **U086 — PixiJS/Phaser/3D·새 3D 에셋 비교**
  - 현재 범위: 명시적 보류 · 상대 규모 XL
  - 적용 내용: Canvas로 해결 못한 요구/병목일 때만 scene graph/GPU/게임 기능·Kenney 후보를 별도 시제품 평가
  - 우선 이유: 접점·모바일·자산·회귀 재검증 비용이 큼
  - 선행 조건: [U032](IMPROVEMENT_BACKLOG.md#u032) · [U009](IMPROVEMENT_BACKLOG.md#u009) · [U047](IMPROVEMENT_BACKLOG.md#u047)
  - 완료 기준: 동일 fixture 비교에서 필요한 개선과 이전 비용 입증 전 전면 교체하지 않음
  - 상세·출처: [U086](IMPROVEMENT_BACKLOG.md#u086)

- [ ] **U087 — 캐릭터·가구·방 시안의 선택적 확장**
  - 현재 범위: 기존 16종/12방 있음 · 상대 규모 L
  - 적용 내용: 동물 후보·회사 가상 설정·기물/공간 시안은 창작 제안으로 유지하고 필요 항목만 제작
  - 우선 이유: 기존 동작·관측 의미를 깨뜨리지 않는 선택 미술 과제
  - 선행 조건: [U047](IMPROVEMENT_BACKLOG.md#u047) · [U006](IMPROVEMENT_BACKLOG.md#u006) · [U011](IMPROVEMENT_BACKLOG.md#u011)
  - 완료 기준: 원문/프롬프트/선택본 보존·종별 접점/애니메이션/모바일 시험·가상 경력과 실경험 분리
  - 상세·출처: [U087](IMPROVEMENT_BACKLOG.md#u087)

- [ ] **U088 — 필요성 입증 후 LoRA·파인튜닝**
  - 현재 범위: 명시적 조건부 보류 · 상대 규모 XL
  - 적용 내용: 기본 모델·컨텍스트·검색·프롬프트 개선 뒤 남는 실패에 한정해 학습 실험
  - 우선 이유: 현재 자원과 검증되지 않은 품질 가설로 학습부터 시작하지 않음
  - 선행 조건: [U060](IMPROVEMENT_BACKLOG.md#u060) · [U064](IMPROVEMENT_BACKLOG.md#u064) · [U072](IMPROVEMENT_BACKLOG.md#u072)
  - 완료 기준: 같은 평가셋의 개선·자원/학습데이터 권리·퇴행·원복을 확인한 경우에만 채택
  - 상세·출처: [U088](IMPROVEMENT_BACKLOG.md#u088)

## 확인 명령

```powershell
node scripts/improvement-backlog.mjs --check
node scripts/docs-register.mjs --check
```

체크리스트 생성과 88개 개선의 실제 구현은 별개다. 우선순위·조건부 보류·기존 기능의 경계는 통합 대장을 따른다.
