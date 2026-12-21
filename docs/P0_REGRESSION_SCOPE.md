# P0 회귀 검사와 실행 증빙

[PR #167](https://github.com/Polalise/YBH_Company/pull/167)은 순차 검사 도구와 불변 조건 시험을 추가했다. [#166](https://github.com/Polalise/YBH_Company/issues/166)의 단일 기준 조합 검증 결과는 아래 표에 기록한다. #163에서 구현한 관측 계약·두 Hook의 이력과 인계·건강도는 기존 제품 계약을 따른다.

## 실행과 판정

별도 linked worktree의 이름 있는 작업 브랜치에서 [실행기](../scripts/verify-p0-baseline.mjs)를 사용한다. 실행기의 저장소 루트와 Git 작업 트리 최상위의 실경로가 다르면 계획 출력 전에 거부한다. 기준 SHA는 로컬 `origin/main`과 HEAD의 공통 조상이다. 도구가 원격을 갱신하거나 의존성을 설치하지 않는다.

| 명령 | 실행 범위 |
| --- | --- |
| `node scripts/verify-p0-baseline.mjs --plan` | Git 기준·단계·제외 범위만 출력 |
| `node scripts/verify-p0-baseline.mjs --run --baseline-only` | 문서·계약·출처 검사, 독립 MJS 시험과 합성 원격 경계 시험. TS·타입·빌드 제외 |
| `node scripts/verify-p0-baseline.mjs --run --combined` | 문서·계약·출처 검사, 실행기와 보고서 연결기, 합성 원격, 지정 TS 11파일, 타입과 빌드. 기존 의존성과 격리된 임시 경로 필요 |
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

## #166 단일 기준 조합 검증 (2026-12-21)

아래 표의 로컬 실행은 모두 main `cf5bebac49a26835e0dc916d7d304c91296d7785`에서 분기한 시험 head `0ff39e703754b4ad3abfd7358a40fd208332f7c6` 기준이다. 차이는 [조합 시험](../tests/p0-combined.test.ts)과 실행기·실행기 시험 3개 파일뿐이다. 제품·DB·HTTP 계약과 의존성은 기준과 같다. 결과를 기록하는 후속 문서 커밋 및 그 PR의 전체 CI는 별도다.

- Windows x64 10.0.26320, Node v24.16.0, tsx 4.23.15, TypeScript 5.9.3, Vite 7.3.7. 이 작업 트리에 준비된 의존성만 사용했다. 프로세스 TEMP/TMP와 로그는 전용 F 볼륨 디렉터리, 합성 파일은 별도 발급한 일회용 디렉터리에 격리했다. 로컬에서만 `NODE_OPTIONS=--import=<격리 모듈 URL>`로 `node:os.tmpdir()`가 이 디렉터리를 반환하게 하고 `syncBuiltinESMExports()`로 반영했다. 서버는 loopback 자동 할당 포트, DB는 개별 SQLite 파일 또는 메모리다.
- `node scripts/verify-p0-baseline.mjs --run --combined` → 15단계 통과. 도구 23건, 합성 원격 19건, 조합 TS 86건 모두 실패·건너뜀 0건, 타입과 빌드 통과(청크 500 kB 초과 경고), `sourceStable=true`, `notRun=[]`. 실행 ID `31a9aa34-7b36-43e6-92ef-fe31d6793348`, 보고서 SHA-256 `dd5ae09f10519882b4feb8f55ebc03ccbab5cd4c49821cb65bbbdabddc143a25`. `node scripts/artifact-provenance.mjs --check output/p0/baseline-<runId>.provenance.json`으로 연결 기록 `ec63bd6d-e2ea-434f-ad9a-e55f337915b2`와 보고서의 파일 무결성을 확인했다. 로컬 절대 경로가 담긴 보고서와 원본 로그는 공개하지 않는다.
- 별도 호스트 브라우저 명령은 `node --import tsx <격리 디렉터리>/browser.mjs verify-hooks verify-history`였다. 실행 파일은 `dist/visual-build.json`의 `sourceCommit` 일치와 `sourceClean=true`를 확인하고 [createMobileRuntimeFixture](../scripts/mobile-runtime-probe.ts)를 `port: 0`으로 시작했다. Playwright 1.64.1로 기존 Chromium Headless Shell 156.0.8078.4를 열고 해당 주소의 페이지에서 [verify-hooks.js](../scripts/verify-hooks.js)와 [verify-history.js](../scripts/verify-history.js)의 원본 함수를 차례로 호출했다. 브라우저와 서버 종료 뒤 포트 연결 거부도 확인했다. 이 실행은 기준 보고서의 `browser: not-run`과 별도다.

| #166 범위 | 이번 실행과 합성 fixture | 판정과 생략 경계 |
| --- | --- | --- |
| 두 Hook 저장 → snapshot → History → 인계 | `p0-combined.test.ts`에서 Claude SessionEnd(v2)를 먼저, 더 오래된 PermissionRequest(v1)를 나중에 별도 poll로 저장했다. 같은 DB를 다시 열고 두 건을 역순으로 재전달했다. 원격 snapshot 35건에서 두 Hook을 확인하고 두 페이지에서 선택한 2건의 발생 순서를 v2 인계 JSON에서, 두 의미의 포함을 텍스트에서 확인했다. | 충족. 최초 기록·순번 불변, 권한 요청의 승인·실행 미확인과 세션 종료의 업무 완료 미판정을 확인했다. Codex 메인 SessionEnd는 별도 `collector-hook-http` 시험에 포함했다. |
| 구형 자료와 부분·과거 복원 | 같은 조합에서 초기 읽기 한도 2,048바이트에 걸쳐 잘린 첫 행과 마지막 도구 요청, 과거/신규 Hook, historical 누락 행을 섞었다. `hook-input-adapters`의 v1/v2·미지원 wire, `history-revision`의 구 DB, `history-provenance`의 세 출처, `handoff-export-allowlist`의 v1 텍스트를 다시 시험했다. | 충족. 누락 1건은 제외 수로 남고 초기 일부 수집 및 복원/수신 표식이 선택 근거에 유지됐다. 전체 원본 복구는 범위 밖이다. |
| 커서·anchor | 같은 조합에서 anchor 53, 동일 시각 49건을 포함한 첫 50건 조회 후 더 오래된 Hook을 추가했다. 이어진 2건까지 순번 배열 전체와 누락 행 제외를 대조했다. `history`·`history-revision`은 범위 변경, 만료, 정정·삭제·rollback을 검사했다. | 충족. 기존 커서는 늦은 입력을 제외하고 새 조회는 anchor 54에서 포함했다. 재기동 전 커서는 거부했다. |
| 중복·복구·상태·수동 보드 | 같은 조합에서 동작 중인 세션과 담당자가 연결된 blocked 카드(revision 7 보드)를 매 수신 및 조회 뒤 대조했다. [collector-hook-ack-recovery](../tests/collector-hook-ack-recovery.test.ts)는 저장 전 실패(실제 `append` 호출 전)·커밋 후 ACK 전 실패, 부분 UTF-8, 재개와 중복을, `collector-hook-http`는 503 뒤 재연결을 검사했다. | 충족. Hook만으로 상태나 수동 업무를 바꾸지 않았다. DB 재개와 오류 주입으로 검사했으며 실제 공급자 프로세스 강제 종료는 생략했다. |
| 정보 최소화·원격 경계 | 조합 시험의 합성 프롬프트·도구 입출력 표식을 보관 행·원격 JSON·인계에서 검사하고 보드 POST 405, 실행 조회 403을 대조했다. `observation-support`·`observation-boundary`·`hook-history`, `remote-gateway.test.mjs`, `collector-hook-http`의 로컬 JSON·SSE 및 합성 원격 identity/gzip/br를 실행했다. | 충족. 검사한 필드·경로에 한정한다. 실계정·터널·운영 게이트웨이와 모든 자유 텍스트의 무누출은 미검증이다. |
| 실행기·출처와 직렬 검증 | 대장·현재 계약, legacy sidecar 6개, 출처 목록, 실행기·보고서 연결기, 원격, 조합 TS 11파일, `tsc --noEmit`, `vite build` 순으로 실행했다. 그 뒤 별도 호스트 브라우저를 실행했다. | 충족. 출처 목록의 파일 경로 확인 466건 중 연결 기록 누락 0건, 원본 경로 미확인 89건은 유지했다. |
| 호스트 브라우저 | 1360×950 및 터치 390×844(가로 740×390 포함)에서 Hook 두 신호·오류 분리와 별도 `history-seed` 120건 중 50→100건 조회, 3건 선택, 모의 클립보드 복사·텍스트/JSON 다운로드, 초안 보호를 검사했다. | 4개 시나리오 통과. 합성 HTTP/SSE와 메모리 DB를 사용했다. 위 조합 DB와 별개이며 실기기와 OS 클립보드는 생략했다. |
| 전체 시험 | Windows 로컬 `scripts/run-tests.mjs`가 고정 공용 경로를 사용하고 Android 일부 시험도 별도 고정 경로에 파일을 만든다. 지정 격리 범위 밖 쓰기를 피하기 위해 로컬 전체 탐색, History 저장 보고기, 선별 외 독립 MJS는 생략했다. | PR Windows CI의 `yarn test`·`yarn test:remote` 결과와 실행 SHA·ID는 PR의 Checks와 본문에서 확인한다. 로컬 선별 통과로 전체 통과를 판정하지 않는다. |

**재사용 이력과 제외 범위.** [#167](https://github.com/Polalise/YBH_Company/pull/167)에서 병합한 잠금·보고서 연결기와 기존 시험 코드를 재사용하고 표에 적은 시험을 새로 실행했다. #149의 통합 경험과 #161/[#162](https://github.com/Polalise/YBH_Company/pull/162)의 대장은 범위 참고용이다. 과거 실행 건수·이미지·운영 반영은 합산하지 않았다. [#28](https://github.com/Polalise/YBH_Company/issues/28)은 기준 [#605](https://github.com/Polalise/YBH_Company/pull/605)에서 이미 종료됐다. Blender·Firefox는 재시험하지 않았다. 별도 #164 출처 정책, U009 장시간 시험, U011·U027 수용, VM·실기기, 배포·실제 모델 호출은 이번 판정에서 제외한다.

### PR #606 검토 후 회귀 보강

검토 시점 `1611b2677a08b841f6b778414a94bb69d7ee9cd3`과 수정본의 격리 사본에 같은 결함을 하나씩 주입했다. 정상 코드에서 `node --import tsx --test --test-concurrency=1 tests/p0-combined.test.ts scripts/verify-p0-baseline.test.mjs` 19건이 통과했다. 아래 검사는 위 첫 실행과 별개다. 수정본 SHA와 전체 실행 결과는 [PR #606](https://github.com/Polalise/YBH_Company/pull/606)에 기록한다.

| 지적 | 수정 전 재현 | 수정 후 확인 |
| --- | --- | --- |
| P2-1 | 원격 snapshot의 세션을 returned로 바꾸고 activeTools를 비워도 통과 | 수신 전, 각 수신 후, DB 재개 직후와 조회 뒤에 로컬·원격의 세션 ID, 프로젝트, active 상태, reading 활동과 진행 중인 call 도구를 대조한다. 동일 변조를 검출했고 시점별 ID·도구·상태 단독 변조도 검출했다. |
| P2-2 | 인계 텍스트만 52→53으로 뒤집어도 통과 | JSON과 텍스트 모두 53(권한 요청)→52(세션 종료) 순서와 각 Hook의 키·의미를 대조한다. 역전, 잘못된 키, 의미 교환을 각각 검출했다. |
| P3-1 | TS 6파일과 `run-provenance.test.mjs`를 하나씩 제외한 7개 계획이 모두 통과 | [실행 계획 시험](../scripts/verify-p0-baseline.test.mjs)에서 TS 11파일·도구 2파일 및 직렬 인자 전체를 고정했다. 동일 누락 7건을 모두 검출했다. |
| P3-2 | 오류 주입 지점과 문서가 불일치 | 실제 저장 함수를 호출하는 분기는 `after-commit`뿐이다. 반대 분기는 저장 전 실패로 정정했다. 트랜잭션 중간 실패는 이 시험의 범위에 포함하지 않는다. |
