# P0 회귀 검사와 실행 증빙

[PR #167](https://github.com/Polalise/YBH_Company/pull/167)의 이번 범위는 순차 검사 도구와 빠져 있던 불변 조건의 보존이다. [#166](https://github.com/Polalise/YBH_Company/issues/166)의 통합 수용은 열어 둔다. #163에서 구현한 관측 계약·두 Hook의 이력과 인계·건강도는 기존 제품 계약을 따른다.

## 실행과 판정

별도 linked worktree의 이름 있는 작업 브랜치에서 [실행기](../scripts/verify-p0-baseline.mjs)를 사용한다. 실행기의 저장소 루트와 Git 작업 트리 최상위의 실경로가 다르면 계획 출력 전에 거부한다. 기준 SHA는 로컬 `origin/main`과 HEAD의 공통 조상이다. 도구가 원격을 갱신하거나 의존성을 설치하지 않는다.

| 명령 | 실행 범위 |
| --- | --- |
| `node scripts/verify-p0-baseline.mjs --plan` | Git 기준·단계·제외 범위만 출력 |
| `node scripts/verify-p0-baseline.mjs --run --baseline-only` | 문서·계약·출처 검사, 독립 MJS 시험과 합성 원격 경계 시험. TS·타입·빌드 제외 |
| `node scripts/verify-p0-baseline.mjs --run` | 해당 검사에 전체 TS 시험·타입 검사·Vite 빌드를 포함. 의존성 설치 필요 |

전체 실행은 [저장소 시험 실행기](../scripts/run-tests.mjs)의 임시 경로·이력 증빙 처리를 사용한다. 파일 동시성은 1이며 TS 기본 탐색에서 [도구 시험](../tests/p0-baseline.test.ts)과 기존 출처·캡처 시험도 한 번씩 실행한다. 단축 실행은 TS 탐색을 생략하므로 이 MJS 시험들을 직접 실행한다. 다른 시험이나 빌드와 동시에 실행하지 않는다.

중복 실행은 Node 내장 SQLite의 `BEGIN EXCLUSIVE`로 막는다. `output/p0/baseline-coordination.sqlite`는 이 작업 트리에서 계속 재사용하는 빈 파일이다. 파일이 있어도 배타 트랜잭션을 얻으면 실행할 수 있다. 소유 정보나 제품 데이터를 쓰지 않고 저널은 메모리에만 둔다. 획득이나 보고서 쓰기가 실패해도 연결을 닫으면 해당 연결의 잠금만 풀린다. 공유 경로를 삭제하지 않으므로 뒤이어 획득한 실행에 영향을 주지 않는다.

구버전의 `output/p0/baseline.lock`이 있으면 실행을 거부하고 그대로 둔다. 종료 검사에서 구버전 잠금이 발견되거나 조정 파일의 ID·단일 링크·빈 파일 조건이 달라지면 성공으로 판정하지 않는다. 실행 중 조정 파일을 옮기거나 교체하지 않는다.

첫 실패 뒤 남은 단계는 `notRun`에, 선택한 모드의 제외 항목은 `coverage.omitted`에 남긴다. 보고서에는 base와 head, 명령·시각·실행 환경·단계 결과를 기록한다. `sourceStable`은 실행 전후 Git 상태·추적 파일 차이와 실행기 및 시험 파일 해시의 일치만 나타낸다. 모든 입력 바이트를 보관하거나 미추적 파일의 내용까지 검증하지 않는다.

성공 판정에는 계획된 단계 전체 통과, 소스 안정성, [보고서 출처 기록](ARTIFACT_PROVENANCE.md) 생성 또는 동일 기록 재확인과 정상 종료가 필요하다. 보고서 자체에 `passed`가 남더라도 연결 기록 생성이 실패하면 실행기는 오류로 종료한다. `coverage.U009`는 `not-evaluated`, 브라우저는 `not-run`으로 유지한다.

## 합성 회귀의 범위

- [두 Hook의 역순 수신](../tests/hook-history.test.ts)에서 중복·역순 입력은 관측 요약과 실행 상태를 유지한다. 발생 시각의 역순으로 저장하고 DB 재개 뒤 재전달해도 처음 저장한 두 사건의 순번이 유지된다. History의 발생 시각 정렬과 v2 인계의 의미·민감값 제외를 확인한다.
- [노트 삭제](../tests/directory-storage-recovery.test.ts)는 같은 임시 DB에서 UPDATE 뒤 COMMIT 전 오류, rollback, 재개, 별도 연결의 실제 쓰기 잠금과 SQLITE_BUSY, 잠금 해제 뒤 원래 revision 재시도를 이어서 검증한다. 성공 후 같은 요청은 409이며 재개 뒤 삭제가 유지된다.
- [취소 의도가 있던 실행의 카드 삭제](../tests/execution.test.ts)는 관측 세션을 담당자로 지정한 `blocked` 카드에서 쓰기 전 오류와 커밋 후 응답 유실을 구분한다. 삭제 전 수동 단계의 연결과 삭제 후 연결 해제를 확인한다. 두 삭제 시험은 [공통 관측 자료](../tests/fixtures/deletion-observation.ts)로 무결성, 기존 세션·사건·History 인계 불변과 삭제 뒤 snapshot을 대조한다. 실제 취소 RPC나 물리 삭제를 측정하지 않는다.
- 기존 #222의 [소유 자식 종료](../tests/owned-process-recovery.test.ts), #522의 취소·삭제, #525의 [부분 UTF-8과 Hook 재수신](../tests/collector-hook-ack-recovery.test.ts) 및 노트 rollback을 별도 파일로 중복 실행하지 않는다.

## 보존된 이전 근거

2026-11-02의 [원래 PR head e8f475e992f2a559709efde9f766fd6777a99e2b](https://github.com/Polalise/YBH_Company/blob/e8f475e992f2a559709efde9f766fd6777a99e2b/docs/P0_REGRESSION_SCOPE.md)는 당시 main `0b05194cdf2a118b5da788541f5054cad2decd2f` 기준이다. 그때의 20단계 통과 및 별도 브라우저 표본은 해당 SHA의 로컬 검증 이력이다.

| 과거 목록과 생성 커밋 | 확인 가능한 참조 중 sidecar 미포함 건수 |
| --- | ---: |
| [source-inventory.json · 32a6090](https://github.com/Polalise/YBH_Company/blob/32a609069f3a661eaeb38885cd8afc73de73ad5b/docs/provenance/source-inventory.json) | 376 |
| [source-inventory-main-sync.json · 986a73a](https://github.com/Polalise/YBH_Company/blob/986a73a98bfcaa11e1f26bbec955cbfd025fc197/docs/provenance/source-inventory-main-sync.json) | 318 |
| [source-inventory-provenance-sync.json · 795a234](https://github.com/Polalise/YBH_Company/blob/795a23479920ff4ebf1f672117f022f0f8c2806a/docs/provenance/source-inventory-provenance-sync.json) | 0 |

명시 참조 555건은 중복을 포함하며 경로 확인 466건과 원본 경로 미확인 89건으로 나뉜다. #181에서 mobile-v1 기록을 동일 바이트로 반영했다. #499의 [현재 매핑](provenance/current-source-reference-mapping.json)은 보존 이미지 88개와 proof HTML을 연결한다. 과거 생성 환경·권리 및 #542·#543 이후 신규 반입 보류는 별도다.

## 남은 수용 범위

#166에는 동일 기준에서 구형·부분·과거 자료, 커서와 anchor, 수동 보드 불변, 정보 최소화와 원격 경계까지 조합한 근거가 필요하다. 실행·재사용·생략한 fixture와 별도 브라우저 결과, #28의 제약을 구분해 기록한다. #164의 공통 검증 자료 적용 합의도 남아 있다. [#332](https://github.com/Polalise/YBH_Company/issues/332)·#503의 보호 Job 및 8~24시간 수용은 후속 범위다. [330분 합성 결과와 한계](IMPROVEMENT_CHECKLIST.md)는 해당 회귀와 분리한다. U011·U027의 수용은 여기서 판정하지 않는다.
