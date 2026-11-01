# P0 기준 실행과 선택된 불변 회귀 (#166 / U009)

이 문서는 기준 검사 결과와 P0 수용 판정을 구분한다. #167의 기존 병합 gate는 유지하며 최신 main의 보안·알림 및 U008 추가 반입을 합친 로컬 검증 후보 및 이 후속 구현만으로 U009 전체 완료나 병합 가능을 선언하지 않는다.

## 순차 실행

- `node scripts/verify-p0-baseline.mjs --plan`: 실행 계획만 표시한다.
- `node scripts/verify-p0-baseline.mjs --run --baseline-only`: 실행기·백로그·문서·현재 계약·출처 및 실행 보고서 연결 테스트·floor-v4 해시·원격 합성 검사를 순차 실행한다. TypeScript fixture·단위 시험·타입·빌드는 생략한다.
- `node scripts/verify-p0-baseline.mjs --run`: 위 단계 뒤 선택된 U009 invariants, 나머지 TypeScript 시험(파일 동시성 2), 타입 검사·빌드를 순차 실행한다. 선택 fixture는 일반 unit 목록에서 제외하여 중복 실행하지 않는다.

설치나 서버 시작·모델 호출은 실행 단계에 포함하지 않는다. linked worktree·main이 아닌 브랜치·배타 잠금을 요구하고, 첫 실패 후 후속 단계는 실행하지 않는다. 실행 SHA·명령·단계별 결과·생략·sourceStable을 Git 제외 output/p0의 고유 보고서에 보존한다. 기존 보고서를 덮어쓰지 않는다.

`baselineStatus: passed`는 선택한 단계가 통과했고 검사 범위의 source가 안정적이었다는 뜻이다. `coverage.U009: not-evaluated`는 그대로 유지한다. `invariantFixtures: passed-selected-fixtures`는 아래 선택 합성 fixture가 해당 실행에서 통과한 경우에만 기록하며, baseline-only는 not-run이다. 원격 CI 부재를 CI 통과로 기록하지 않는다.

실제 실행이 끝나면 [공통 출처 형식](ARTIFACT_PROVENANCE.md)의 companion을 닫힌 보고서에 연결한다. 같은 report 재검증은 기존 실행을 재사용하고 새 run으로 세지 않는다. 단계 성공 보고서라도 companion 생성/정리 실패로 명령이 비정상 종료할 수 있으므로 baselineStatus·실제 종료 코드·유효 companion을 함께 확인한다. 기록 해시는 실행·권리의 독립 인증이 아니다.

## 선택 fixture와 남은 gate

| 영역 | 현재 검사 | 남은 수용 범위 |
| --- | --- | --- |
| U001/U002 관찰·Hooks | 동일 사건 중복·역순에서 메타데이터와 실행 상태 불변, Hook History·v2 인계의 의미 | 실제 provider 등록·기기·전체 버전 검증 |
| U008 출처 | 공통 형식·손상/경로 경계 테스트와 기존 floor-v4 28개·mobile-v1 50개 파일 동일성, 제한된 5개 manifest 목록 및 실행기 report→companion 자동 연결 | 모든 반입/재생성 경로의 원본·버전 자동 추적·권리 근거 |
| U009 선택 불변 | 중복·역순·SQLite 재시작 후 중복 방지, History/handoff와 원본 session 불변, canary 제외 | 전체 관련 단계의 오류·취소·복구/삭제 조합과 지속 시험, 수용 경계의 완결 |
| U004 진단 | 건강도 상태·시도/완료/성공 시각·고정 오류, PC/모바일 합성 QA | 실환경 doctor·정밀 원인/오류 이력·stale 시간 정책 |
| U010 정보 경계 | #172로 병합된 U001/U004 허용 필드와 로컬/원격 JSON·SSE 합성 회귀 | 실제 인증·터널·광범위 정보 보존/삭제 수용 |
| U003/U011 | #173 알림 단위 회귀와 재시작/재생 quiet 조합; 새 시각 baseline은 생성하지 않음 | 실제 provider·물리 알림, U011 고정 환경 차이 이미지와 의미 검사의 수용 |

선택 fixture는 [p0-observation-invariants](../tests/p0-observation-invariants.test.ts)이며 합성 고정 시각·임시 SQLite·메타데이터만 사용한다. OS 강제 종료·정리 실패 후 재개는 합성 종료 상태 테스트만으로 수용 통과했다고 하지 않는다. 실제 지연/FPS/F1 목표나 운영 성능을 만들어 기록하지 않는다. 실행 시작/종료 시각과 테스트 러너가 출력한 시간은 실제 실행 기록이며 제품 성능 보장이 아니다.

#167을 병합하려면 본문의 선행·수용 gate를 충족하거나 기준 도구와 수용 검증의 범위를 명시적으로 분리하는 별도 결정을 기록해야 한다. 이 문서와 일부 시험 추가만으로 해당 gate를 재정의하지 않는다.

## 최신 main 통합과 추가 오류·재시작 조합

로컬 후속 후보는 #172 보안과 #173 U003이 병합된 main 871c448 및 별도 U008 목록/모바일 반입 후보 32a6090을 정상 merge했다. 기존 통합·보안·U008 브랜치와 보고서는 보존한다. 이 문서는 원격 #167 갱신이나 U009 완료 결정을 뜻하지 않는다.

선택 불변 fixture 4개 중 추가 2개는 실제 Collector·JsonlTailer·임시 SQLite와 HookInbox를 연결한다. UTF-8 코드포인트 중간에서 끊긴 tool_result JSONL은 완료 전 실행 완료로 처리되지 않는다. Hook 저장 전 예외와 실제 SQLite commit 후 ACK 유실을 각각 합성 주입하고, 제어된 stop/close 후 reopen하여 동일 패킷 재전달이 중복 이벤트나 알림을 만들지 않는지 검사한다. 이후 나머지 JSONL 바이트와 잘못된 완성 행을 공급해 정상 완료·parseErrors 분리·재시작 후 상태/이력 보존을 확인한다. public snapshot·v2 handoff·재접속 attention에서 canary 제외와 승인/실행 상태 불변도 검사한다.

이 시험의 저장 오류·ACK 유실은 합성 주입이다. 실제 SQLite 손상·disk-full·OS 강제 종료·망/모델 장애 수용, 전체 취소/삭제 조합, 10/30명 및 8~24시간 지속 시험은 수행하지 않았다. 기존 두 fixture의 중복·역순 검사와 추가 두 조합을 전체 수용으로 확대 해석하지 않는다. U003 물리 기기·실제 provider 등록, U008 전체 경로 추적·권리 및 U011 고정 환경 시각 수용도 남는다. coverage.U009는 not-evaluated, #167의 Draft gate는 유지한다.

기준 실행기는 모바일 sidecar 50개 해시·목록 전용 합성 시험·제한된 manifest 목록 검사를 별도 순차 단계로 포함한다. unresolved-reference/미이관 건수가 있는 목록 검사의 종료 0은 경로·해시 검사 통과이지 U008 전체 완료가 아니다. 이 목록 단계와 선택 불변 fixture는 각각 한 번만 실행한다.
