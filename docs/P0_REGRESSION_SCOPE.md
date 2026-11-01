# P0 기준 실행과 선택된 불변 회귀 (#166 / U009)

이 문서는 기준 검사 결과와 P0 수용 판정을 구분한다. #167의 기존 병합 gate는 유지하며 승인 대기 보안 #165와 합친 로컬 검증 후보 및 이 후속 구현만으로 U009 전체 완료나 병합 가능을 선언하지 않는다.

## 순차 실행

- `node scripts/verify-p0-baseline.mjs --plan`: 실행 계획만 표시한다.
- `node scripts/verify-p0-baseline.mjs --run --baseline-only`: 실행기·백로그·문서·현재 계약·출처 및 실행 보고서 연결 테스트·floor-v4 해시·원격 합성 검사를 순차 실행한다. TypeScript fixture·단위 시험·타입·빌드는 생략한다.
- `node scripts/verify-p0-baseline.mjs --run`: 위 단계 뒤 선택된 U009 invariants, 나머지 TypeScript 시험(파일 동시성 2), 타입 검사·빌드를 순차 실행한다. 선택 fixture는 일반 unit 목록에서 제외하여 중복 실행하지 않는다.

설치나 서버 시작·모델 호출은 실행 단계에 포함하지 않는다. linked worktree·main이 아닌 브랜치·배타 잠금을 요구하고, 첫 실패 후 후속 단계는 실행하지 않는다. 실행 SHA·명령·단계별 결과·생략·sourceStable을 Git 제외 output/p0의 고유 보고서에 보존한다. 기존 보고서를 덮어쓰지 않는다.

`baselineStatus: passed`는 선택한 단계가 통과했고 검사 범위의 source가 안정적이었다는 뜻이다. `coverage.U009: not-evaluated`는 그대로 유지한다. `invariantFixtures: passed-selected-fixtures`는 아래 두 합성 fixture가 해당 실행에서 통과한 경우에만 기록하며, baseline-only는 not-run이다. 원격 CI 부재를 CI 통과로 기록하지 않는다.

실제 실행이 끝나면 [공통 출처 형식](ARTIFACT_PROVENANCE.md)의 companion을 닫힌 보고서에 연결한다. 같은 report 재검증은 기존 실행을 재사용하고 새 run으로 세지 않는다. 단계 성공 보고서라도 companion 생성/정리 실패로 명령이 비정상 종료할 수 있으므로 baselineStatus·실제 종료 코드·유효 companion을 함께 확인한다. 기록 해시는 실행·권리의 독립 인증이 아니다.

## 선택 fixture와 남은 gate

| 영역 | 현재 검사 | 남은 수용 범위 |
| --- | --- | --- |
| U001/U002 관찰·Hooks | 동일 사건 중복·역순에서 메타데이터와 실행 상태 불변, Hook History·v2 인계의 의미 | 실제 provider 등록·기기·전체 버전 검증 |
| U008 출처 | 공통 형식·손상/경로 경계 테스트와 기존 floor-v4 28개 파일 동일성과 실행기 report→companion 자동 연결 | 모든 반입/재생성 경로의 원본·버전 자동 추적·권리 근거 |
| U009 선택 불변 | 중복·역순·SQLite 재시작 후 중복 방지, History/handoff와 원본 session 불변, canary 제외 | 전체 관련 단계의 오류·취소·복구/삭제 조합과 지속 시험, 수용 경계의 완결 |
| U004 진단 | 건강도 상태·시도/완료/성공 시각·고정 오류, PC/모바일 합성 QA | 실환경 doctor·정밀 원인/오류 이력·stale 시간 정책 |
| U010 정보 경계 | 기존 정제·HTTP/원격 회귀 유지 | 별도 미게시 #165 및 새 건강도 필드의 독립 허용 목록 통합 |
| U003/U011 | 이 실행기는 새 알림·시각 baseline을 생성하지 않음 | 새 요청/과거 재생 알림 분리, 고정 환경 차이 이미지와 의미 검사의 수용 |

선택 fixture는 [p0-observation-invariants](../tests/p0-observation-invariants.test.ts)이며 합성 고정 시각·임시 SQLite·메타데이터만 사용한다. OS 강제 종료·정리 실패 후 재개는 합성 종료 상태 테스트만으로 수용 통과했다고 하지 않는다. 실제 지연/FPS/F1 목표나 운영 성능을 만들어 기록하지 않는다. 실행 시작/종료 시각과 테스트 러너가 출력한 시간은 실제 실행 기록이며 제품 성능 보장이 아니다.

#167을 병합하려면 본문의 선행·수용 gate를 충족하거나 기준 도구와 수용 검증의 범위를 명시적으로 분리하는 별도 결정을 기록해야 한다. 이 문서와 일부 시험 추가만으로 해당 gate를 재정의하지 않는다.
