# U004 관찰 건강도와 snapshot doctor (첫 단위)

> 현재 명시 진단 입구와 제한된 실환경 확인은 #377 절을, 신선도·오류 이력·단계 계측 정책은 #341 절을 따른다. 이전 절의 실환경 doctor/stale/단계 계측 미구현 설명은 해당 단계의 기록이다. 실제 provider 등록·물리 기기·사건 시계 검증의 잔여는 계속 구분한다.

#163의 U004 후속이며 #168 HEAD `1bbd977`에 의존한다. 초기 구현은 `codex/163-p0-observer-health`에 보존했다. 후속 구현은 main의 #168·#169 및 병합 후 문서 정리를 포함하며, 미게시 #165는 별도다. 기존 원문·설정·운영 서버·DB를 탐색하거나 변경하지 않는다.

## 건강도의 의미

`Snapshot.observer.health`는 선택 필드다. 기존 클라이언트와 필드가 없는 과거 snapshot은 기존 동작을 유지한다. 새 필드는 정해진 코드·0 이상의 안전한 정수 또는 null·검증된 UTC 시각만 생성하며 원문 오류·경로·prompt·추론·인증값·도구 입출력을 복사하지 않는다.

| 경로 | 상태와 한계 |
| --- | --- |
| local | starting/unknown/error/no-data/metadata-only/restored-only/records-present/degraded. 세션·최근 보관 이벤트의 관측 범위이며 실행 생존·업무 완료가 아니다. |
| hooks | disabled/unknown/error/no-data/records-present. accepted/rejected는 수신함의 누적 처리 건수다. 등록 성공·실제 도구 승인·실행을 보장하지 않는다. |
| catalog | not-configured/unknown/unavailable/error/no-data/metadata-only/stale. stale은 이전 성공의 메모리 자료이며 Work 도구 본문은 없다. |

local의 고정 issue 코드는 discovery-failed/source-changed/source-unreadable/storage-retry/poll-failed/parse-errors/unsupported-records다. 예외 본문을 파싱해 구체적인 OS 원인이라고 주장하지 않는다. `poll-failed`는 실패 단계의 범주이며 정확한 파일·오류 원인은 별도 허용된 진단이 필요하다. parseErrors·unsupported는 기존 프로세스 누적 값이며 현재 새 오류 수와 구분한다. unsupported-records는 인식하지 못한 기록 건수로, 지원표의 미지원 신호 개수가 아니다.

- `lastPollAttemptAt`: 이번 로컬 poll 시작. 부분 프레임에도 반영된다.
- `lastPollCompletedAt`: 정상 흐름의 poll 처리가 끝난 시각. 일부 처리 오류가 있어도 완료할 수 있다.
- `lastSuccessfulCheckAt`: 해당 로컬 poll에서 discovery/저장 오류·새 parse 오류가 없고 초기 읽기가 완료된 경우만 갱신한다. 이전 성공은 실패 후 유지한다. Hooks·Work 성공을 합친 전체 성공 시각이 아니다.
- `lastEventObservedAt`: 최근 보관된 local-log 이벤트의 실제 수신 시각. poll·snapshot 생성 시각으로 대체하지 않는다. 사건 발생 시각이나 새 활동이라는 뜻이 아니다.
- restoredRecords/liveRecords는 명시적인 historical=true/false만 센다. 부재는 둘 중 하나로 추정하지 않는다. 모든 최근 기록이 historical이면 restored-only다.

Work 성공 시각은 기존 lastSuccessAt만 사용한다. Hook의 lastPollAt는 시도 시각이며 성공 시각으로 옮기지 않는다. 자료 없음·알 수 없는 카운터·시각 부재를 건강함이나 지연 0ms로 채우지 않는다. 이 첫 단위는 지연 수치를 만들지 않는다.

## DB 저장소

`storage`는 `observer.storage`의 고정 코드·개수·시각만 옮긴다. 상태는 starting/unknown/ok/attention/corrupt/disabled이며 필드가 없는 과거 snapshot은 unknown이다. `observer.status`와 local 상태를 바꾸지 않으므로 수집 건강도와 섞이지 않는다. 경로와 예외 원문은 싣지 않는다. 동작과 복구 절차는 [README](../../README.md)의 `DB 백업과 복구`를 따른다.

## 명시적 입력 doctor

`node scripts/observer-doctor.mjs --file output/p0/selected-snapshot.json`

또는 `node scripts/observer-doctor.mjs --stdin`으로 snapshot JSON을 제공한다. 기본 파일·CODEX_HOME·CLAUDE_CONFIG_DIR·설정·실행 중인 서버를 자동 탐색하지 않는다. 이 두 입력 모드에는 네트워크 요청·DB 연결·파일 쓰기가 없다. `--file`은 작업자가 명시적으로 고른 일반 파일만 읽으며 최대 2MiB다. 경로가 링크인 경우에도 명시적으로 선택한 파일을 읽을 수 있으므로 승인된 snapshot 파일을 선택해야 한다. stdin에도 같은 상한을 적용한다. #341의 명시적 `--url`만 아래 제한된 loopback GET을 수행한다.

성공 시 제공된 snapshot의 건강도 JSON을 stdout에 출력한다. file/stdin 모드는 입력 자료의 정리이며 현재 실환경을 독립 검사한 성공 인증이 아니다. 입력 오류·크기 초과·읽기 실패는 종료 코드 1과 고정된 diagnostic-input-invalid JSON만 stderr에 출력한다. 원문 JSON 오류·사용자 경로를 노출하지 않는다. 필드가 없는 과거 자료에서 마지막 성공을 추정하지 않는다.

## 표면·검증과 후속

snapshot의 건강도는 기존 로컬 JSON/SSE 및 원격 snapshot 전달 표면에 함께 포함된다. 새 엔드포인트나 변경 권한은 없다. [건강도 생성기](../../shared/observer-health.mjs)에서 명시적으로 재구성한다. 최신 #165 후속은 [관찰·건강도 경계](OBSERVATION_DATA_BOUNDARY.md)에서 이 필드를 로컬·원격 JSON/SSE 모두 재구성한다. 이는 해당 후속 코드의 계약이며, 그 PR이 반영되지 않은 main이나 과거 #165 HEAD까지 같은 검증이 적용됐다고 표시하지 않는다.

합성 snapshot·임시 파일·메모리 Store로 자료 없음/메타데이터/복원/새 수신, 오류 뒤 성공 시각 보존·복구, 상태 불변, canary, doctor 상한·고정 오류와 로컬 JSON/SSE를 검사한다. `scripts/inspect-runtime.mjs`는 별도의 실제 로컬 로그 조사 도구이며 이번 검증에서 실행하지 않는다.

PC·모바일은 공통 접이식 건강도 패널로 같은 상태·시각·오류 분류를 표시하며 정제된 건강도 보고서 JSON을 저장한다. 구형 자료의 건강도 부재는 미제공으로 표시한다. 보고서 JSON은 건강도만 포함하며 doctor의 전체 snapshot 입력과 구분한다.

남은 범위: 실환경 doctor 점검, 실제 provider Hook 등록·기기 검증, 정밀한 원인/최근 오류 이력, stale 시간 정책과 단계별 성능 측정은 미완료다. U004 전체 완료나 실제 운영 성공으로 표시하지 않는다.

## 마지막 완료 poll의 오류 증가분 (U004 후속)

local의 선택 숫자 필드 `lastCompletedPollParseErrors`, `lastCompletedPollUnsupported`는 마지막으로 정상 흐름 끝까지 도달한 poll의 시작/종료 누적 카운터 차이다. 대응 시각은 기존 `lastPollCompletedAt`이다. 이는 정상/성공 인증이 아니며 오류를 처리한 poll도 완료할 수 있다. 기존 누적 parseErrors/unsupported, 상태·issues와 lastSuccessfulCheckAt 판정은 바꾸지 않는다. 특히 누적 오류가 남아 있으면 기존 오류 표시는 그대로 유지된다.

완료 측정 전과 구형 snapshot은 필드가 없으며 UI/doctor에서 미확인이다. 시작/종료 카운터가 안전한 비음수 정수가 아니거나 역전되면 null이다. 완료된 실제 구간에서 증가가 없을 때만 0을 기록한다. 부분 snapshot과 중복 poll은 마지막 완료 값을 유지하고, 전체 poll이 중단되면 새 완료 시각/증분을 게시하지 않는다. 중단 중 늘어난 카운터는 누적에는 남지만 이후 정상 poll의 시작 전 오류를 그 다음 구간의 새 오류로 합산하지 않는다. 재시작 후 첫 완료 전에는 과거 프로세스의 증분을 복원하지 않는다.

공통 생성기·로컬/원격 JSON/SSE 경계는 선택 필드를 재구성하고 완료 시각·누적 값과 모순되는 수는 null로 제한한다. 원문 오류·경로·본문·설정은 복사하지 않는다. PC/모바일의 공통 패널은 누적과 최근 완료 구간을 구분하고 JSON 저장·명시적 snapshot doctor도 같은 값을 사용한다. 새 API·DB 필드·환경 탐색은 없다.

격리 fixture는 완료 오류→중단→다음 완료, 진행 중 snapshot·동시 poll 억제, 카운터 역전·재시작 전 unknown, 구형 자료, 잘못된 카운터·canary, doctor/화면/JSON/SSE/원격 일치를 검사한다. 전체 U004의 지연·시계차·실환경 원인 진단·실제 등록·기기 수용은 여전히 미완료다.

## 마지막 완료 poll의 단조시계 처리 소요 (U004 후속)

선택 숫자 `local.lastCompletedPollDurationMs`는 수집기 poll 진입의 `performance.now()`부터 정상 흐름의 완료 시점까지 경과한 시간을 밀리초 정수로 올림한 값이다. 탐색·기록 읽기·처리·Hook 확인과 그 사이 대기를 포함하며 최종 알림/HTTP 전달 이후까지의 시간은 아니다. 사건 발생→수신 지연, 네트워크 지연, 시계차 또는 업무 완료 시간으로 표현하지 않는다. Date.now/발생 시각/mtime/browser 시각에서 계산하지 않는다.

구형 자료와 재시작 후 첫 완료 전에는 필드가 없다. 단조시계 시작/종료가 비유한 값·음수·역전·안전 수 범위 초과이면 null이다. 실제 완료 측정의 차가 0일 때만 0을 허용한다. 부분 snapshot·중복 poll은 이전 완료 값을 유지하고 전체 poll이 중단되면 새 값/완료 시각을 게시하지 않는다. 오류를 처리하고 정상 흐름을 끝낸 poll도 측정될 수 있으며 상태·누적 오류·증분·마지막 정상 확인 판정은 바꾸지 않는다.

건강도 생성기·명시적 snapshot doctor·로컬/원격 JSON/SSE는 유효 완료 UTC 시각과 함께 안전한 비음수 정수만 보존한다. 완료 시각이 없거나 손상된 값은 null, 구형 부재는 부재다. PC/모바일 공통 패널과 JSON 저장은 처리 소요/미확인을 표시한다. 새 API·DB·환경/시각 서비스 조회는 없다.

고정 단조시계와 Date.now 점프 fixture로 올림·0·음수/역전/NaN/Infinity/범위 초과·부분/중복/중단/재시작과 Store 불변을 확인한다. doctor/UI·로컬 JSON/초기 SSE/broadcast·원격 JSON/SSE canary도 별도 검사한다. 실제 기기·운영 성능·사건 수신 지연·시계차·stale 정책·장시간 수용 및 U004 전체 완료는 여전히 미평가다.

## 보관 범위의 비복원 기록 수신 (U004 후속)

`local.lastLiveReceiptStatus`는 같은 수신 시각 검증의 고정 판단 코드다. available은 보관 범위의 수신 시각을 제공하고, no-eligible-records는 대상 비복원 로그 기록 없음, ambiguous-owner는 세션 ID 소유 정보 중복, invalid-snapshot-sequence/invalid-record-sequence는 기준/대상 순번 손상, invalid-receipt-time은 대상 UTC 형식 손상, duplicate-record-sequence는 대상 순번 중복, receipt-order-reversed는 저장 순서와 수신 시각 순서 불일치를 뜻한다. 나머지 코드는 수신 시각을 생성하지 않는다. 우선순위는 위 순서 중 기준 순번 → 소유 정보 → 대상 순번 → UTC 형식 → 중복 순번 → 시각 역전 → 대상 없음/확인 순이며 사건 배열 순서와 무관하다.

이 판단은 화면·JSON 저장·명시적 snapshot doctor·공개 경계에서 같은 보관 자료로 재계산한다. 주입된 상태 문자열·원문 ID/경로/오류를 복사하지 않는다. 기존 건강도 상태·오류·카운터·마지막 성공은 변경하지 않으며, 구형 화면 입력의 정보 부재는 미제공이다. no-eligible-records를 연결 정상이나 0ms로 표시하지 않는다. 역전은 시각 순서의 불일치이며 실제 기기 시계차·지연·현재 활동을 인증하지 않는다. Codex의 발생 시각 대체 및 저장 기록 수정의 시간 출처는 별도이므로 발생→수신 차이 계산은 추가하지 않았다. 검증 경로는 tests/observer-receipt-status.test.ts·observer-receipt-status-view.test.ts다. 전체 U004 완료를 뜻하지 않는다.

보관 사건 수·복원/비복원 수·상태·마지막 사건 수신 시각도 유일한 세션 ID와 일치하는 프로젝트·공급자 출처만 사용한다. 동일 ID가 중복되면 배열의 마지막 항목을 소유자로 고르지 않는다. Work·미지원 공급자와의 ID 충돌도 해당 ID의 사건 집계에서 제외하고 비복원 수신 시각은 미확인으로 둔다. 다른 유일한 ID의 집계와 구형 입력의 양쪽 프로젝트 ID 부재 호환성은 유지한다. 이는 수신한 자료의 모호성 방어이며 실제 프로세스 소유권 인증이 아니다.

선택 시각 `local.lastLiveEventObservedAt`는 현재 snapshot에 포함된 명시적 provider codex/claude 세션의 동일 project/source 로컬 로그 사건 중 `evidence.historical===false`인 자료에 한정한다. Hook·Work·복원 true·구형/손상 플래그·선택되지 않은 세션과 다른 project/provider 자료는 제외한다. 사건이 새로 발생했다는 뜻이 아니라 초기 읽기 경계 이후 자료로 기록됐다는 의미다.

대상 사건은 안전한 양수 seq, snapshot의 안전한 lastSeq 이하, 유효 UTC observedAt이 모두 필요하다. 배열 순서가 달라도 seq로 정렬하며 중복 seq·손상·저장 순서 미확인·수신 시각 역전·모호한 로컬 세션 소유권이면 새 필드는 부재/미확인이다. 정상 대상 중 마지막 저장 순서의 수신 시각만 제공한다. 사건 occurredAt·현재 시각·mtime·브라우저 시각으로 보충하지 않으며 지연이나 시계차를 계산하지 않는다.

화면은 비복원 기록 수신 · 보관 범위로 표시하며 현재 활동·프로세스 생존·전체 이력의 최종 수신을 뜻하지 않는다. Store.forSessions의 제한된 보관 자료(종류별 제한 포함)를 넘는 이력·빈 구간을 탐색하지 않는다. 기록이 없거나 역전이 있으면 현재 시각/0/정상으로 바꾸지 않는다. 벽시계의 절대 정확성은 인증하지 않는다. 기존 lastEventObservedAt은 복원 자료도 포함하는 종전 의미를 유지하고 상태·카운터·오류 증분·처리 소요·마지막 성공 판정은 그대로다.

공통 생성기·공개 경계·doctor·건강도 JSON 저장은 사건에서 같은 값을 재계산하며 health에 주입된 임의 시각·본문·경로는 복사하지 않는다. 임시 디스크 SQLite 재시작·중복 poll이 원래 observedAt/historical을 유지하는지, UTC/seq 손상·역전·플래그 부재·범위 제외·doctor/UI·로컬/원격 JSON/SSE canary를 검사한다. DB·collector·새 API·실환경/사용자 자료 탐색은 추가하지 않는다. 실제 수신 지연·시계차·실기기·실제 provider 등록 및 전체 U004/U009/U011 수용은 미완료다.


## U009/U004 JSONL metadata read-denial recovery

A filesystem failure while reading per-file metadata is discovery failure, not proof of malformed JSON or healthy no-data. Codex coded file errors propagate to the existing fixed provider error; Claude reports per-file coded read failures through an internal callback while retaining other readable candidates. Existing discovery-failed/status:error and last-success semantics are used; no raw path/exception, new DTO/API/schema or permission is added. Parse/shape rejection keeps its existing handling. Missing unconfigured home folders retain the existing ENOENT behavior.

An unreadable candidate is not treated as a verified current route or retained UI selection. Its stored session/events/board/directory remain unchanged; readable sibling sessions continue to be observed. After the owned lock is explicitly released, the next discovery can reconnect and finish the pending valid UTF-8 record. A newly created reader treats its initial retained bytes as historical, preserving first stored provenance and suppressing replay alerts. Later freshly appended failure evidence can generate its normal single alert. None of this proves process liveness, approval, execution or task completion.

Regression: tests/jsonl-read-recovery.test.ts and tests/fixtures/jsonl-read-lock.ts. Four Windows-only synthetic Codex/Claude x same-instance/reopen cases use owned Temp JSONL, temporary SQLite and an empty Work test source. A hidden PowerShell child opens only the guarded existing target source with FileAccess.Read/FileShare.Delete; PID, nonce and exact path are checked and normal stdin release closes it. Actual EBUSY/EACCES/EPERM is recorded rather than injected. The tests cover an established-reader error, metadata rediscovery while blocked, a readable sibling, last successful health retention, zero parse-error misclassification, original byte offset/DB preservation, release/recovery, History/handoff and fresh-versus-restored attention, then duplicate/restart integrity. Raw source copy, DBs and traces are preserved; no forced termination, security-setting change or production process/file is used.

Initially the fixture compared a raw stored session with its observation-enriched display copy; that expectation was corrected before product changes. The resulting four pre-fix cases reproduced status:watching while metadata was unreadable. All failed roots/logs are retained. This is a limited real Windows sharing denial, not all stat/read/close errors, actual disk/power/network faults, provider/runtime installation, non-Windows acceptance, physical devices/IME/NVDA, long duration or full U004/U009/#167 acceptance. Other OSes skip these four real sharing cases. Existing incorrect DB data is not repaired. Same-agent review/local tests are not external independent approval or CI.


## U009/U004 하위 디렉터리 열거 실패의 형제 격리

수정 전에는 Codex의 재귀 child readdir, Claude의 project/subagents readdir 하나가 실패하면 상위 발견 전체가 거절되어 읽을 수 있는 같은 공급자의 형제 후보도 버렸다. server/collector.ts는 발견용 오류 callback을 재귀 탐색에 전달해 실패 child를 제외하고 형제 후보를 이어 받는다. callback 없는 직접 files 호출은 기존 오류 전파를 유지한다. server/claude.ts는 기존 onReadError callback으로 child 실패를 보고하면서 다른 project와 이미 찾은 transcript를 유지한다. 루트 열거 실패 처리와 ENOENT의 기존 빈/사라진 폴더 의미, symlink 제외·JSONL 이름·프로젝트/공급자 라우팅·상한은 확장하지 않는다.

실패한 후보는 검증된 현재 선택으로 유지하지 않는다. 기존 저장 session/사건/수동 보드/직원 자료는 보존하며 정상 형제의 새 사건은 계속 수집한다. 실패 동안 status:error/discovery-failed를 유지하고 parse 오류나 healthy no-data로 바꾸지 않으며 마지막 정상 확인 시각을 승격하지 않는다. 다음 성공 탐색은 제외됐던 소스를 다시 연결하고 초기 보관 범위의 과거 표식·최초 수신 근거와 중복 억제를 유지한다. 오류 원문·경로·새 DTO/API/DB·접근 권한은 추가하지 않는다.

검증은 tests/discovery-sibling-recovery.test.ts의 Codex child / Claude project / Claude subagents × 같은 수집기·Store/Collector 논리 재개6건이다. Node 내장 fs/promises의 readdir에 시험 소유 Temp 폴더 하나만 EACCES를 주입하고 named binding 도달 횟수를 확인하며 시험 후 mock을 복원한다. 실제 OS 권한 거절이나 ACL 변경이 아니다. 수정 전6건 모두 정상 형제 선택 소실로 실패한 DB·원본·로그를 보존한다. 수정 후 실패 동안 정상 형제의 성공/반환2행을 계속 저장(총6행), 복구 뒤 대상 실패/반환2행을 저장(총8행·대상 History4행)한다. 기존4행의 최초 근거, 보드/직원·프로젝트 경계·History/인계 canary와 과거 주의 알림 억제·반복/재시작 불변을 검사한다. 실패와 성공 원본·DB·trace·cleanup은 고유 경로에 보존한다.

이는 모든 디렉터리/파일 오류·실제 OS/파일시스템/네트워크/전원 장애·공급자 설치/runtime·대규모/장시간·브라우저/실기기·IME/NVDA 또는 전체 U004/U009/#167 수용이 아니다. 원본 복구·DB 자료 정제·프로세스 생존 판정을 추가하지 않는다. 검토는 동일 에이전트의 별도 검토이며 CI/외부 독립 승인과 구분한다.

발견 callback 없는 Codex files 직접 호출은 EACCES뿐 아니라 child ENOENT도 기존대로 전파한다. 발견 callback이 있는 실제 수집 경로만 사라진 child를 건너뛰며 정상 형제를 유지한다. 추가 합성 검증은 이 직접 호출 호환성2건을 먼저 실패시킨 뒤 guard 순서를 보강해 같은6건 안에서 검사한다. 첫 전체 통과 SHA와 추가 실패/보강·최종 검증 자료는 구분해 보존한다.


## 탐색 메타데이터 저장 실패의 단계 분류

새 세션·프로젝트/checkout/공급자 귀속·기록 시각 보정의 저장 실패는 기존 `storage-retry`로 표시하고 고정된 세션 정보 저장 재시도 안내를 사용한다. 읽기 실패나 CODEX_HOME 설정 문제로 단정하지 않는다. 저장 경계의 내부 표식만 사용하며 예외 메시지·경로·SQL/OS 원인은 snapshot에 복사하지 않는다. 기존 API/DTO/DB·issue 코드·공통 PC/모바일 패널·doctor/JSON 경계는 확장하지 않는다.

실패한 poll을 완료/성공으로 승격하지 않고 기존 마지막 완료·성공 시각을 유지한다. 저장 전 기존 사본 보존과 다음 탐색 재시도는 유지하며, 정상 복귀 시 storage-retry가 철회된다. 저장 외 탐색 실패와 기존 기록 append 재시도 분류는 바꾸지 않는다.

`tests/discovery-commit-order.test.ts`는 실제 임시 SQLite writer 잠금으로 신규/귀속 변경/시각 보정의 분류·회복과 보존, 공통 패널·보고서 JSON·명시적 doctor의 일치, 별도 합성 비저장 실패 canary를 확인한다. 초기 6건에서 잘못된 poll-failed 분류를 재현했다. 실제 공급자·전원/디스크 장애·일반 동시 부하·브라우저/실기기·장시간·과거 자료 복구와 전체 U004/U009/#167 수용은 미완료다.

## 명시적 실환경 진단·신선도·오류 이력·단계 계측 (#341)

`node scripts/observer-doctor.mjs --url http://127.0.0.1:4350/api/snapshot`은 작업자가 선택한 실행 중 관찰기의 snapshot을 한 번 GET한다. 자동 포트/환경/설정 탐색은 없으며 HTTP의 숫자 loopback host(127.0.0.1 또는 [::1])와 명시 포트·정확한 /api/snapshot 경로만 허용한다. userinfo/query/hash·외부 host·redirect를 거부하고 응답은 JSON·2MiB·5초로 제한한다. DB·원본 로그·설정을 직접 열거나 쓰지 않는다. 오류 출력은 고정 코드이며 URL/원문 오류/응답 본문을 출력하지 않는다. 성공은 선택한 loopback HTTP와 제한 snapshot의 진단이며 실제 제공자 등록/프로세스 생존/업무 성공 인증이 아니다.

`local.pollFreshness`는 평가 시각 assessedAt, 기준 staleAfterMs, 완료 시각으로 fresh/stale/unknown/clock-ahead와 ageMs를 계산한다. 수집기 snapshot은 현재 서버 UTC 평가 시각과 pollMs×3(최소1초·최대1시간) 기준을 전달한다. doctor --url은 새 수신 시점의 UTC로 재평가한다. file/stdin·화면·공개 경계는 저장된 평가 시점 그대로 재구성해 결정성과 멱등성을 유지한다. 1~3,600,000ms 기준·평가/완료 UTC가 없거나 손상되면 ageMs=null이다. 완료가 평가 시각보다 미래이면 clock-ahead/null이며 정상 또는 0ms가 아니다. 이 경과 시간은 벽시계 기준 poll 완료 신선도이고 사건 수신/네트워크 지연·현재 활동은 아니다. no-data/metadata-only/기존 오류 상태를 fresh 하나로 정상화하지 않는다.

`eventTiming`의 latency/clockSkew는 unmeasured이며 사유는 event-clock-origin-unverified다. 현재 source 계약에는 일부 사건 시각 대체/재작성 가능성이 있고 신뢰 가능한 원격 시계/왕복 동기화 근거가 없으므로 occurredAt−observedAt을 지연/시계차로 만들지 않는다. 실제 수치 측정은 신뢰 가능한 시계·발생 시각 provenance 계약을 갖춘 후속 범위다.

`recentIssues`는 현재 Collector 프로세스 메모리에 고정 code/observedAt만 최대20개 보관한다. 인접 같은 코드는 마지막 관측 시각만 갱신하며 원문 오류·경로·인증값·파일 위치를 담지 않는다. poll 종료/실패에서 discovery/source/storage/parse/unsupported 범주를 기록하며 회복 후에도 이력은 남고 재시작 시 초기화된다. 재발 횟수·영구 이력·정확한 OS 원인을 인증하지 않는다.

`lastCompletedStageDurationsMs`는 discovery/records/hooks의 performance.now() 구간을 정수 ms로 올림한다. records에는 tailer와 metadata 복구가 포함되고 discovery에는 Work 목록 확인도 포함된다. 이번 poll에서 생략된 탐색은 0으로 채우지 않는다. 정상 흐름의 완료에서만 묶음을 교체하고 중단/예외/부분 snapshot은 이전 완료 값을 유지한다. 오류를 처리하고 끝난 poll도 측정될 수 있다. 각 구간을 개별 올림하므로 합이 총 poll 소요와 정확히 같을 필요는 없다. 실제 OS 장기 성능·사건 지연 측정이 아니다.

공통 PC/모바일 패널은 신선도/평가 시각·단계별 소요·최근 오류와 시계 측정 불가 사유를 표시하고 JSON 저장·로컬/원격 JSON/SSE는 같은 허용 목록을 적용한다. 추가 전역 listener/타이머·자동 실행·기존 선택/초점 변경은 없다.

`tests/observer-diagnostic-policy.test.ts`는 고정 시각의 경계/미확인/미래·원문 canary·상한/멱등성·SSR, 실제 소유 loopback HTTP의 URL/redirect/크기/timeout, 임시 Collector/SQLite의 단계 측정·실패 시 이전 완료 보존·오류 이력·회복/중복 불변을 검증한다. loopback doctor와 collector는 합성 원본을 사용하는 실제 로컬 I/O이며 실제 제공자 앱/Hook 등록·물리 기기·운영 DB/서버·장시간 수용을 대체하지 않는다. U001의 기록 생성기 버전도 설치/호환 검증이 아니다. 전체 완료 판단은 이 미확인 범위와 해당 항목의 원래 기준을 함께 검토해야 한다.

## 명시 원본 형식 검사·doctor 실패 사유·제한된 실환경 확인 (#377)

`inspect-runtime`은 더 이상 CODEX_HOME 기본값이나 프로젝트 폴더를 자동 탐색하지 않는다. 작업자가 선택한 일반 JSONL 파일을 `$selectedSourceFile`에 지정한 뒤 `node scripts/inspect-runtime.mjs --provider codex --file "$selectedSourceFile"`로 검사한다. Claude는 provider를 claude로 지정한다. 반복 --file은 최대3개이며 명시한 입력 이외에 환경 변수·설정·Hook 수신함·Work catalog·observer DB를 자동 탐색하거나 열지 않는다. 인자가 없으면 고정 오류와 exit1로 끝난다. 이 변경은 과거의 암묵적 표본 탐색 진입점을 명시 파일 검사로 바꾼다.

파일당 앞256KiB와 뒤64KiB의 완결된 JSONL 행만 메모리에서 검사한다. 익명 selected-N, 허용한 envelope/role/public block 종류의 카운터, 알 수 없는 행/메타 사본/모순 역할 수, 최대5개 기록 생성기 semver와 실제 검사 시각만 출력한다. 원본 파일명·home/checkout·실제 세션/턴/호출 ID·명령·tool name/args/output·prompt/progress/비공개 분석 본문·임의 필드 이름은 출력하지 않는다. symlink/비일반 파일·읽기 실패·UTF8 손상·비완결/빈 자료·선택/물리 파일 중복과 읽는 동안 식별 메타데이터 변화는 고정 사유로 미확인 처리한다. 낯선 envelope는 format-unconfirmed로 구분하며 공급자 전체를 미지원이라고 결론 내리지 않는다. 결과는 항상 부분 선택 범위이며 본문/모델/도구를 실행하거나 원본을 쓰지 않는다. 간단한 stat 대조를 모든 비협력 프로세스 경합에 대한 원자적 보장으로 해석하지 않는다.

원본 선택은 #375의 server/native-local-file.ts와 같은 strict 로컬 파일 경계를 재사용한다. UNC/device/ADS·예약 장치·보호 경로 형태는 파일 시스템 조회 전에 거절한다. 상위 디렉터리를 순서대로 lstat하여 junction/symlink를 따라가기 전에 거절하며, 선택 파일의 lstat와 읽기에 쓰는 같은 FD의 dev/ino/birthtimeNs/size/mtimeNs/ctimeNs를 대조한다. 읽기 뒤 같은 FD를 다시 대조하므로 같은 크기로 바꾸고 mtime을 복원한 실제 수정도 source-changed로 거절한다. 경로 선택 거절은 값 없는 source-selection-rejected다. source 크기는 안전한 정수 범위로 제한하되 전체 파일을 읽지 않고 위 320KiB 창 상한을 유지한다. 실제 소유 임시 junction/ADS와 같은 크기·mtime 복원 수정, 순수 문법 검사로 회귀를 확인한다. stat 관찰 시점 사이의 비협력적 교체를 원자적으로 잠그거나 제공자 진위를 인증하는 기능은 아니다.

보고서 schema는 ybh-runtime-source-metadata/v1이며 checkedAt은 이 읽기의 실제 시각이다. recordedGeneratorVersions는 기록에 선언된 버전이고 installedRuntimeBinding/runtimeCompatibility는 unverified다. U001의 원래25행·구현 지원/미지원/미확인·복원/새 수신/목록 메타데이터 구분과 snapshot DTO는 유지한다. runtimeVersion·verifiedAt을 자동 생성하거나 검사 보고서를 화면/서버에 자동 업로드하지 않는다.

snapshot doctor의 기존 error=diagnostic-input-invalid, stderr JSON·exit1·성공 시 건강도 schema는 유지한다. 새 reasonCode는 diagnostic-unavailable, arguments-invalid, input-unreadable, input-not-regular, input-too-large, input-invalid-utf8, input-invalid-json, snapshot-shape-invalid, url-not-allowed, endpoint-unavailable, endpoint-timeout, endpoint-redirect-rejected, endpoint-http-error, endpoint-content-type-invalid, endpoint-body-unreadable만 허용한다. 원문 오류/URL/선택 경로/응답 본문은 싣지 않는다. endpoint-unavailable은 접속/응답 헤더를 확보하지 못한 범주이며 정확한 OS 원인 인증이 아니다. 숫자 loopback·정확한 /api/snapshot·2MiB·5초·redirect 거부 정책과 local/remote 경계는 그대로다. UTF8 손상은 JSON 해석 전에 거절한다. 실패를 no-data 성공이나 지연0ms로 만들지 않는다.

doctor --file은 작업자가 신뢰하는 snapshot을 명시하는 기존 진단 입구이며 링크를 따라 선택한 일반 파일을 읽는 호환 계약을 유지한다. 경로/제공자 인증이나 비신뢰 원본 반입용 격리 경계가 아니다. strict 원본 선택을 요구하는 inspect-runtime과 혼용하지 않는다. 소유 임시 디렉터리의 실제 junction/symlink를 통한 snapshot이 직접 경로와 같은 진단을 내는 회귀로 이 차이를 고정한다. 네트워크 경로나 사용자 비밀 파일을 시험 입력으로 열지 않는다.

2026-11-21 UTC의 제한된 직접 확인: CLI 실행 없이 설치 파일 메타데이터에서 Codex npm0.159.0·Claude exe2.1.306.0을 읽었다. 현재 사용자 Appx 등록에는 Codex26.1117.4957.0, runtime26.1118.904.0/26.1119.907.0, Claude5.1231.2.0이 있었다. 이는 설치/등록 정보이며 실행 중인 버전·현재 입력 경로의 출처가 아니다. 현재 저장소와 일치하는 cwd 메타데이터로 명시 선택한 Codex/Claude 원본 각3개의 제한 창에서, 제품 검사기는 Codex0.169.1/0.171.0-alpha.13·Claude2.1.304/2.1.317의 기록 버전 선언을 읽었다. 한 파일의 혼합 버전도 있어 설치 버전과 기록 버전을 연결하지 않았다. 실제 ID/파일명/본문/args/checkout/home은 진단 출력에 복사하지 않았고 원본 복사본도 만들지 않았다. 이 값은 당시의 읽기 근거이지 모든 버전/표면의 수용 인증이 아니다.

같은 날 기존 doctor의 운영4310 명시 GET은 한 번 실패했고, 별도 TCP 표 조회에서 수신 listener0을 확인했다. 서버 시작·운영 재시도·설정/등록·모델 호출·외부 프로세스 제어는 하지 않았다. 실제 Hook inbox/Work 접속/운영 observer DB도 열지 않았다. 새 reasonCode는 소유한 합성 loopback 응답/연결 실패·지연 fixture에서 검증하며, 새 코드로 운영4310을 다시 확인한 결과처럼 표현하지 않는다. 실제 런타임 연결/Hook 등록/Work 실행 신호·신뢰 가능한 사건 시계/지연·물리 기기/장시간은 계속 미확인이다.

검증 경로: tests/local-observation-diagnostics.test.ts와 기존 observer-health/observer-diagnostic-policy/observation-support·공개 경계 회귀. 값 없는 설치/원본 메타데이터·기존 doctor 실패·TCP 확인과 새 검사기의 실제 선택 원본 보고서는 worktree output/playwright/local-observation-acceptance에 보존한다. 실제 source IDs/paths/body를 근거 첨부를 위해 새로 복제하지 않는다. 격리 브라우저의 값/시각/버전은 명시 합성 fixture이며 실제 제공자 수용과 구분한다. U001/U004의 실환경 잔여는 위 미확인/차단 범위를 원래 완료 기준과 함께 판단한다.

### 2026-11-22 설치본 구분의 추가 대조 (#387)

npm Codex0.159.0과 별도로, 등록 Appx OpenAI.Codex26.1117.4957.0의 명시 app/resources/codex.exe를 읽기 전용으로 확인했다. FileVersion은 미제공이며 Authenticode Valid, SHA256 4069ACDD8D101830F63EA5E2775883BFECF8A152AE87EE1B0EF9F14204F850F9다. 해당 CLI에 --version만 소유 hidden child·임시 cwd·5초 상한으로 한 번 실행하여 exit0/stderr없음/0.171.0-alpha.13을 확인했다. 앱 GUI·sandbox 설치/서비스·모델 호출·운영 서버/DB·사용자 설정은 실행/변경하지 않았다. 설치 패키지의 다른 실행 파일에는 버전 명령을 실행하지 않았다.

이 번들 CLI 버전 문자열은 앞서 선택한 기록의 생성기 선언 중 하나와 일치한다. npm 설치와 앱 번들을 구분하는 근거이며, 그 기록이 이 파일에서 생성됐다는 귀속·현재 실행 중인 바이너리·전체 형식 호환의 인증은 아니다. runtimeVersion/verifiedAt은 계속 채우지 않는다. 설치 비교는 로컬 근거로만 보존하며 snapshot에 자동 합치지 않는다. 실제 source 선언의 허용 쌍과 unknown/과거 기록 구분은 [관찰 데이터 경계의 #387 절](OBSERVATION_DATA_BOUNDARY.md)을 따른다.
