# P0 기준 실행과 선택된 불변 회귀 (#166 / U009)

이 문서는 기준 검사 결과와 P0 수용 판정을 구분한다. #167의 기존 병합 gate는 유지하며 최신 main의 보안·알림 및 U008 추가 반입을 합친 로컬 검증 후보 및 이 후속 구현만으로 U009 전체 완료나 병합 가능을 선언하지 않는다.

## 순차 실행

- `node scripts/verify-p0-baseline.mjs --plan`: 실행 계획만 표시한다.
- `node scripts/verify-p0-baseline.mjs --run --baseline-only`: 실행기·백로그·문서·현재 계약·출처 및 실행 보고서 연결 테스트·floor/mobile/runtime legacy 해시·목록·캡처/contact/아이콘의 Node 합성 회귀·원격 합성 검사를 순차 실행한다. TypeScript fixture·단위 시험·타입·빌드는 생략한다.
- `node scripts/verify-p0-baseline.mjs --run`: 위 단계 뒤 선택된 U009 invariants, 나머지 TypeScript 시험(파일 동시성 2), 타입 검사·빌드를 순차 실행한다. 선택 fixture는 일반 unit 목록에서 제외하여 중복 실행하지 않는다.

설치나 서버 시작·모델 호출은 실행 단계에 포함하지 않는다. linked worktree·main이 아닌 브랜치·배타 잠금을 요구하고, 첫 실패 후 후속 단계는 실행하지 않는다. 실행 SHA·명령·단계별 결과·생략·sourceStable을 Git 제외 output/p0의 고유 보고서에 보존한다. 기존 보고서를 덮어쓰지 않는다.

`baselineStatus: passed`는 선택한 단계가 통과했고 검사 범위의 source가 안정적이었다는 뜻이다. `coverage.U009: not-evaluated`는 그대로 유지한다. `invariantFixtures: passed-selected-fixtures`는 아래 선택 합성 fixture가 해당 실행에서 통과한 경우에만 기록하며, baseline-only는 not-run이다. 원격 CI 부재를 CI 통과로 기록하지 않는다.

실제 실행이 끝나면 [공통 출처 형식](ARTIFACT_PROVENANCE.md)의 companion을 닫힌 보고서에 연결한다. 같은 report 재검증은 기존 실행을 재사용하고 새 run으로 세지 않는다. 단계 성공 보고서라도 companion 생성/정리 실패로 명령이 비정상 종료할 수 있으므로 baselineStatus·실제 종료 코드·유효 companion을 함께 확인한다. 기록 해시는 실행·권리의 독립 인증이 아니다.

## 선택 fixture와 남은 gate

| 영역 | 현재 검사 | 남은 수용 범위 |
| --- | --- | --- |
| U001/U002 관찰·Hooks | 동일 사건 중복·역순에서 메타데이터와 실행 상태 불변, Hook History·v2 인계의 의미 | 실제 provider 등록·기기·전체 버전 검증 |
| U008 출처 | 공통 형식·손상/경로 경계 테스트와 기존 floor-v4 28개·mobile-v1 50개·runtime-v1 7개 파일 동일성, 제한된 5개 manifest 목록 및 실행기 report→companion 자동 연결 | 모든 반입/재생성 경로의 원본·버전 자동 추적·권리 근거 |
| U009 선택 불변 | 중복·역순·SQLite 재시작 후 중복 방지, History/handoff와 원본 session 불변, canary 제외 | 전체 관련 단계의 오류·취소·복구/삭제 조합과 지속 시험, 수용 경계의 완결 |
| U004 진단 | 건강도 상태·시도/완료/성공 시각·고정 오류, PC/모바일 합성 QA | 실환경 doctor·정밀 원인/오류 이력·stale 시간 정책 |
| U010 정보 경계 | #172로 병합된 U001/U004 허용 필드와 로컬/원격 JSON·SSE 합성 회귀 | 실제 인증·터널·광범위 정보 보존/삭제 수용 |
| U003/U011 | #173 알림 단위 회귀와 재시작/재생 quiet 조합; 새 시각 baseline은 생성하지 않음 | 실제 provider·물리 알림, U011 고정 환경 차이 이미지와 의미 검사의 수용 |

선택 fixture는 [p0-observation-invariants](../tests/p0-observation-invariants.test.ts)이며 합성 고정 시각·임시 SQLite·메타데이터만 사용한다. OS 강제 종료·정리 실패 후 재개는 합성 종료 상태 테스트만으로 수용 통과했다고 하지 않는다. 실제 지연/FPS/F1 목표나 운영 성능을 만들어 기록하지 않는다. 실행 시작/종료 시각과 테스트 러너가 출력한 시간은 실제 실행 기록이며 제품 성능 보장이 아니다.

#167을 병합하려면 본문의 선행·수용 gate를 충족하거나 기준 도구와 수용 검증의 범위를 명시적으로 분리하는 별도 결정을 기록해야 한다. 이 문서와 일부 시험 추가만으로 해당 gate를 재정의하지 않는다.

## 최신 main 통합과 추가 오류·재시작 조합

로컬 후속 후보는 #172 보안과 #173 U003이 병합된 main 871c448 및 별도 U008 목록/모바일 반입 후보 32a6090을 정상 merge했다. 기존 통합·보안·U008 브랜치와 보고서는 보존한다. 이 문서는 원격 #167 갱신이나 U009 완료 결정을 뜻하지 않는다.

관찰 조합 fixture 4개 중 추가 2개는 실제 Collector·JsonlTailer·임시 SQLite와 HookInbox를 연결한다. UTF-8 코드포인트 중간에서 끊긴 tool_result JSONL은 완료 전 실행 완료로 처리되지 않는다. Hook 저장 전 예외와 실제 SQLite commit 후 ACK 유실을 각각 합성 주입하고, 제어된 stop/close 후 reopen하여 동일 패킷 재전달이 중복 이벤트나 알림을 만들지 않는지 검사한다. 이후 나머지 JSONL 바이트와 잘못된 완성 행을 공급해 정상 완료·parseErrors 분리·재시작 후 상태/이력 보존을 확인한다. public snapshot·v2 handoff·재접속 attention에서 canary 제외와 승인/실행 상태 불변도 검사한다.

이 두 시험의 저장 오류·ACK 유실은 합성 주입이다. 이 두 fixture 자체는 OS 강제 종료를 다루지 않으며 별도 소유 프로세스 시험은 아래와 구분한다. 실제 SQLite 손상·disk-full·망/모델 장애 수용, 전체 취소/삭제 조합, 10/30명 및 8~24시간 지속 시험은 수행하지 않았다. 기존 두 fixture의 중복·역순 검사와 추가 두 조합을 전체 수용으로 확대 해석하지 않는다. U003 물리 기기·실제 provider 등록, U008 전체 경로 추적·권리 및 U011 고정 환경 시각 수용도 남는다. coverage.U009는 not-evaluated, #167의 Draft gate는 유지한다.

기준 실행기는 모바일 sidecar 50개 해시·목록 전용 합성 시험·제한된 manifest 목록 검사를 별도 순차 단계로 포함한다. unresolved-reference/미이관 건수가 있는 목록 검사의 종료 0은 경로·해시 검사 통과이지 U008 전체 완료가 아니다. 이 목록 단계와 선택 불변 fixture는 각각 한 번만 실행한다.

## 소유 자식 프로세스의 실제 종료·재개

소유 프로세스 fixture는 p0-owned-process-recovery.test.ts의 두 시험이다. 관찰 조합 4개·삭제/취소 복구 3개와 합친 선택 단계는 총 9개다. 부모가 이번 시험에서 만든 임시 경로·owner nonce·자식 PID·부모 PID를 IPC ready/재확인 응답과 owner 파일로 대조한다. shell이나 CLI 래퍼 없이 직접 시작한 Node ChildProcess 핸들에만 SIGKILL을 전달한다. Windows에서 이 API가 강제 종료한 자식의 exit signal/code를 확인하며, 기존 서버·사용자/에이전트 프로세스를 검색하거나 종료하지 않는다.

첫 시험은 커밋된 이벤트/세션을 둔 연결을 종료한다. 둘째는 그 커밋 이후 BEGIN IMMEDIATE 트랜잭션에 가짜 성공 상태를 미커밋으로 두고 종료한다. 둘째의 실제 SQLite 쓰기 잠금과 미커밋 행의 비가시성을 별도 연결로 종료 전에 확인한다. 종료 후 Store 재개·integrity_check=ok·커밋 유지·미커밋 상태 소실, 중복 Hook 재전달과 부분 UTF-8 JSONL 완성, snapshot/handoff canary 제외·재접속 알림 억제를 검사한다.

모든 시험 디렉터리는 성공해도 보존하고 PID·플랫폼·Node·종료 결과·종료 직후 SQLite 파일 크기를 테스트 로그에 남긴다. 예상 밖 경로/링크/파일은 재귀 검사해 실패시키며 삭제하지 않는다. WAL/SHM은 이번 SQLite 연결이 만든 예상 저널이며 정상 재개/close에 따른 SQLite 자체 정리는 수동 파일 삭제와 구분한다. 강제 종료 후 복구 실패나 예상 밖 잠금이 있으면 파일을 제거해 재시도하지 않는다.

두 시험은 이 임시 DB와 Windows Node 프로세스의 검증이다. 전원 차단·실제 disk-full/손상·전체 프로세스 트리·provider/운영 재시작·장시간·시각 수용을 인증하지 않는다. U009는 계속 not-evaluated이며 #167 gate는 유지한다.

## 임시 자료의 오류·취소 의도·삭제 복구 조합

선택 단계의 p0-mutation-recovery.test.ts는 세 가지 조합을 검사한다. 첫째는 수동 노트 DELETE의 SQL UPDATE 후 COMMIT 전 예외를 주입해 rollback과 재개 후 원본 보존을 확인한다. 같은 임시 DB의 별도 연결에 쓰기 잠금을 의도적으로 잡아 SQLITE_BUSY를 관측하고, 시험이 소유한 잠금만 정상 rollback/close한 뒤 명시적 삭제를 재시도한다. 실제 디스크 저장장애·disk-full 시험은 아니다. 삭제 성공 후 stale revision 재전달은 충돌로 거부되며 재개 뒤 노트가 다시 나타나지 않는다.

둘째·셋째는 이전 인스턴스의 cancelling 의도 기록과 연결된 수동 작업 카드 삭제를 결합한다. 이 기록의 liveness 확인은 테스트 자신의 PID에만 적용하며 실제 RPC·외부 모델·런타임 생성은 없다. 저장 전 실패와 단일 SQL commit 후 응답 유실을 각각 주입한다. 후자는 요청이 실패해도 삭제가 이미 저장됐을 수 있으므로 재개 후 최신 revision을 읽고 중복 요청을 거부하는지 확인한다. 카드 삭제가 기록을 취소 완료·실행 성공으로 바꾸거나 자동 재전송하지 않으며, 이전 취소는 계속 unconfirmed/제어 불가로 남는다. 이 시험은 실제 취소 요청 전송·확인 완료를 인증하지 않는다.

각 조합은 재개 뒤 SQLite integrity_check와 관측 session/events·History/handoff 불변을 확인한다. 알림은 저장 성공 뒤에만 발생하며, 삭제된 노트의 본문이 현재 snapshot에 다시 나타나지 않는지 확인한다. 이 문장의 알림은 수동 편집 changed callback이며 OS 알림 시험이 아니다. 임시 폴더는 모두 보존하고 예상 밖 파일/링크는 삭제하지 않는다. 논리 삭제이며 DB/WAL·백업의 물리적 바이트 완전 삭제는 미평가다. 전체 취소/삭제 상태 조합·실제 저장장애·전원 차단·장시간·시각 수용은 미완료이고 U009 not-evaluated 및 #167 gate를 유지한다.


## main 5aea1da 합성 후보와 증거 경계

기존 #167 9516dff와 main 5aea1da를 일반 merge하며 문서 충돌 세 곳의 양쪽 내용을 보존했다. #174~177의 캡처 staging·Office fixture·아이콘 내보내기·runtime legacy를 다시 새 구현으로 계산하지 않는다. 이전 inventory JSON과 모든 원본/sidecar는 보존하고 source-inventory-main-sync.json에 세 sidecar 인식 결과를 따로 기록했다.

실행 계획은 17개 순차 단계이며 baseline-only는 13개다. 새 runtime legacy 무결성과 capture/contact/icon MJS 묶음을 포함한다. 그 묶음의 파일 동시성은 1, 일반 TypeScript는 2, 선택 종료/복구 fixture는 1이다. 설치·운영 서버·외부 모델 호출은 없다. 최종 합성 SHA를 커밋한 뒤 새 고유 보고서에서 전체 계획을 실행하며, 그 결과를 이전 SHA의 결과와 혼용하지 않는다.

별도 U011 실험은 cd3aada에서 고정 시계의 12방 정적 두 컨텍스트 일치, 모바일 에뮬레이션·5개 동작 표본, 306초의 지속 활동/자연 stale 탐색까지다. 이들은 ignored output에 보존된 이전 실험이고 이번 실행기의 browser:not-run을 passed로 바꾸지 않는다. 사용자 golden 승인·모든 조합·실기기·8/24시간 수용·전체 브라우저/GPU 메모리·실제 장애 수용은 미완료다. 이번 합성/실행은 #167 gate 재정의나 이슈 범위 분리 결정이 아니므로 U009:not-evaluated와 Draft를 유지한다.

## main a5631d4 provenance synchronization

The candidate merges main a5631d4 with PR #167 head 986a73a, retaining all original records/reports and the byte-identical mobile sidecar. Root/full-v3/floor review imports and unresolved-reference classification from main are preserved alongside U009 recovery fixtures. The document register is regenerated from the union of classifications. A new provenance-sync inventory snapshot recognizes six valid sidecars and zero uncovered present occurrences within the five selected manifests; unresolved89, native origin, rights and execution evidence remain unproven. Earlier inventory snapshots are preserved as history.

The current plan has 20 sequential stages (16 baseline-only), adding explicit root/full/review integrity checks. Capture MJS concurrency remains1, selected recovery fixtures1 and other TypeScript files2. The final committed SHA must run the whole plan, TypeScript and build before remote fast-forward. Previous SHA results are separate. U009:not-evaluated, browser:not-run and all remaining actual storage failure/long-duration/physical-device/golden/full-combination gates remain unchanged; #167 stays Draft.

## main fc21780 attention and relationship synchronization

This candidate merges main fc2178063301e00857743a8acb0813f96b5c59bc into the preserved PR #167 head 795a23479920ff4ebf1f672117f022f0f8c2806a. Both provenance inventory classifications and the main U012 document classification are retained; the document register is regenerated from their union. Main U004 health fields, U012 relationships, U013 limited SHA correspondence and U016 explicit previous/next navigation are retained without adding the pending local N/P shortcut commit. Existing provenance records and U009 recovery fixtures remain byte-identical.

Run all 20 stages at the final committed synthesis SHA. Earlier test reports remain historical evidence. U008 whole trace/origins/rights, U009 full acceptance and real storage failure/long duration, and U011 approved golden/physical-device/full-combination acceptance remain incomplete. U009:not-evaluated and Draft status are unchanged. Browser tests from the pending shortcut branch are not tests of this synthesis.

## main 6ccc759 PR #192-201 synchronization

This synthesis merges main 6ccc759ac21a13743520c0ea2b8d7d4f507f21ac into preserved PR #167 head 30ff4b357d344e03083b62e039d75b68b9acb5de. PRs #192-201 are retained, including scoped attention keys and summary, manual dependency/card navigation, file identity limits, local document metadata search, tab pins, navigation help, selected evidence review and retained turn-ID labels. No new execution or activity inference is introduced.

The document register is regenerated from both classifications. Before this scope note, all 16 integration-only files and all 55 main-only changed files match their source blobs. Existing evidence and inventories remain historical records. Run the complete 20-stage baseline plus the separate doc-search MJS tests at the final committed SHA; the runner does not include that new MJS suite. Record new isolated desktop/mobile samples separately from earlier branch results.

U008 whole trace/native origins/rights and unresolved89, U009 full acceptance/actual storage failures/whole history/long duration, and U011 approved golden/physical-device/full-combination acceptance remain incomplete. Keep coverage.U009:not-evaluated and PR #167 Draft; no issue auto-closure, approval review or deployment.


## Main through PR #267 synchronization

This candidate normally merges PR #167 head 7de10aba967b8ad34ab7807be494f3a3709b5cb8 with main 0b05194cdf2a118b5da788541f5054cad2decd2f. The unmodified merge tree is 2fbe2a3787c4ec7d2dfa79402228bab29eba2812, matching the prior read-only prediction. INDEX.md combines both sides automatically; the document register is unchanged. All 19 integration-exclusive and 87 main-exclusive changed paths retain their source blobs before this scope note and the fixture adjustment. Existing branches, reports, raw assets and provenance sidecars remain preserved. PR #218-267 standalone tests are retained; their related themes do not replace the selected nine integration fixtures.

The mutation recovery injection now asserts and forwards saveBoard expectedRevision, retaining the latest conditional-write contract rather than using the optional direct-fixture path. This is fixture fidelity, not a new product behavior. Run the complete 20-stage baseline at the final committed SHA: selected recovery files use concurrency 1, remaining root TypeScript files use concurrency 2, capture MJS uses concurrency 1. Run doc-search MJS separately because it is not included by the runner. Earlier serial or different-SHA passes are not results of this candidate. Record isolated desktop/mobile samples separately; baseline browser:not-run remains accurate.

U008 whole trace/native origins/rights and unresolved89, U009 whole-history/full failure-cancellation-deletion scope/actual storage-power-network failures/physical erasure/10-30 agents/8-24 hours, and U011 approved golden/all combinations/physical-device acceptance remain incomplete. Actual Hook registration/OS notifications/remote authentication and real IME/NVDA remain unverified. Keep coverage.U009:not-evaluated and PR #167 Draft and unmerged; no issue auto-closure, approval review or deployment. Review by the same agent is not an external independent approval; CI not run is not CI passed.
