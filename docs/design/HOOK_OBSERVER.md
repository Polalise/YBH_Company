# 선택적 로컬 Hooks 관찰

## U025/U033 현재 입력·설정 진단 계약 · #365

프로그램 API의 envelope는 v2이며 `devspace-command-hook` 어댑터 구현2.0.0과 제공자별 제한 필드 profile을 명시한다. 기존 설치 command의 CLI 발신은 **v1 기본값을 유지**하며 `--wire-version 2`를 명시한 호출만 v2를 선택한다. 따라서 callback 파일만 갱신되고 기존 v1 관찰기가 실행 중인 혼합 rollout에서도 기존 등록 형식을 바꾸지 않는다. 설치 command와 소유 항목의 동일성도 유지한다. 구현/설치 백업 버전과 실제 수신 wire·공급자 설치 버전은 별개다. 수신기는 이전 v1을 명시 호환하고 v2의 지원 schema/profile만 채택한다. 새/모순 버전·profile은 미확인으로 거부하며 기존 JSONL 관찰은 독립적으로 유지한다. 동일 packet ID는 v1/v2 재전달에서도 같은 저장 key를 사용한다. 미연결 세션은 기존처럼 대기하고 후속 발견·재시작에서 정확한 제공자/checkout/transcript/세션 ID로만 연결한다.

`HookObserverState.inputAdapter`는 구현 버전, 마지막 지원/미확인 입력, v1/v2 유효 읽기 시도와 미확인 시도만 제공한다. 같은 대기 packet의 재확인도 포함하므로 고유 발생·runtime dispatch·DB commit·성공 수가 아니다. 공개 경계는 고정 필드만 다시 만들며 미지원 진단 버전/값은 제거한다. 실제 공급자 설치 버전은 계속 미확인이다. 기존 수신/ACK·TTL·fail-open·원문 최소화·기본 opt-in과 단일 Store/배분은 유지한다.

설치 백업은 v2에 어댑터 버전을 기록하고 기존 v1 제거/복구를 지원한다. 설치 직후 설정 바이트가 같으면 원본 바이트를 복구하고, 후속 수정이 있으면 당시 추가한 항목만 제거한다. 처음부터 있던 동일 항목·다른 Hook·disable 선언은 보존한다. 알 수 없는 백업 버전은 설정을 바꾸지 않고 거부한다. 백업에는 기존 계약대로 원본 설정이 포함될 수 있으므로 로컬 보호/ignore와 명시 설치 범위가 유지된다. 진단 보고서는 이 원문을 포함하지 않는다.

### 명시 선택 파일 직접 검사

`manage-office-hooks.mjs inspect`는 지정한 파일만 직접 읽는다. 사용자/프로젝트/프로젝트 로컬의 알려진 JSON 파일 위치, JSON 구조·disableAllHooks 선언·모델 설정 존재, 현재 설치 fragment의 항목 일치·다른 handler 수, 설치 백업 버전/바이트 대응을 검사한다. 항목 일치는 정확한 문자열 비교이며 다른 쓰기/명시 wire 옵션으로 등록한 등가 명령을 자동 합치지 않는다. 선택한 Skill/Agent 정의는 위치·읽기/제한 선언부 형식·선언 버전만 확인한다. 정의 본문/이름·설정 값·명령·env·절대 경로·원문 해시는 보고서로 내보내지 않는다. 기본 자동 스캔·설정 수정·명령 실행·런타임 재기동은 없다. 파일/읽기/형식/별칭/상한이 미확인이면 추정해 해석하지 않는다.

각 계층은 선택 파일 위치 기준이다. 기본값·관리 정책·세션 CLI·신뢰·다른 런타임 환경·미검사 TOML/플러그인 입력을 확인하지 못하므로 **실효 적용은 항상 미확인**이다. 선택 파일의 상반된 선언을 실제 적용/비활성으로 승격하지 않는다. Codex의 inline TOML과 추가 Hook 소스도 검사했다고 해석하지 않는다. 파일 위치와 실제 로딩의 차이는 [Claude 설정 계층](https://code.claude.com/docs/en/settings), [Codex Hook 소스](https://learn.chatgpt.com/docs/hooks), [Codex Skill 위치](https://learn.chatgpt.com/docs/build-skills)의 현재 문서를 참고했다(2026-11-22 확인). 전체 런타임 설정 해석기를 재구현한 것은 아니다.

기존 절의 `$hookSettings`·`$hookInbox`를 준비한 상태에서 검사한다. 추가 `--settings`로 최대20개 파일, `--skill`/`--agent`로 합계20개 정의를 명시 선택할 수 있다. 아래 출력 파일은 UTF-8이며 기존 파일을 덮어쓰지 않는다. 현재 PowerShell/임시 합성 파일로 CLI와 출력 구문을 확인했다.

```powershell
$inputProjectRoot = (Get-Location).Path
$inputReportPath = Join-Path $env:TEMP ('office-input-' + [guid]::NewGuid() + '.json')
node ./scripts/manage-office-hooks.mjs inspect --provider claude --settings "$hookSettings" --inbox "$hookInbox" --project-root "$inputProjectRoot" |
  Out-File -LiteralPath $inputReportPath -Encoding utf8 -NoClobber
```

PC/모바일의 관찰 상태·진단 안에서 이64KiB 이하의 값 없는 보고서를 명시적으로 불러온다. 브라우저 화면 메모리에만 유지하며 서버 전송/저장·새로고침 복원·자동 설정 적용이 없다. 지원 schema·필드·상한·모순을 검사해 원문 설정이나 과대/미지원 보고서는 거부하고 이전 보고서도 지운다. 입력 초점을 강제로 바꾸지 않으며 교체/비우기 뒤 늦게 완료된 이전 파일은 적용하지 않는다. 보고서는 검사 시점의 선택 파일 기록이며 현재 서버/머신/런타임과의 인증된 연결이 아니다.

### 실제 신호와 미확인

같은 패널의 Claude Skill/Agent/구형 Task 수치는 현재 받은 범위의 명시 `tool.started` 이름·호출 ID·유일한 세션/프로젝트·Claude 기록 출처만 센다. 같은 호출은 중복 계산하지 않고 모호한 참조는 제외한다. 본문 단어·SKILL.md 열기·정의 존재·모델 이름으로 호출을 만들지 않는다. 해당 구조화 신호가 없으면0으로 단정하지 않는다. 실행 수락·완료·실제 위임/팀과 다르며 Codex/Work 호출 통계·정의의 실제 로드·현재 모델/전환 횟수는 미확인이다. 기존 세션 문맥 패널의 기록 모델/출처/시각은 별도 유지한다.

`tests/fixtures/hook-input-versions.json`의0.159.0/2.1.306은 아래 과거 문서에서 참조한 **합성 선언 버전**이며 실제 설치/호출·그 버전의 완전 호환 인증이 아니다. `tests/hook-input-adapters.test.ts`는 각3조합×wire v1/v2의 세션 이전 packet·SQLite 재시작 후 연결·JSONL 공존·교차 버전 같은 ID 중복·History·원본 보존을 확인한다. `tests/input-diagnostics.test.ts`는 직접 계층/CLI 검사·비밀 canary 비반출·disable/기존 Hook/원본 바이트/후속 수정·v1/v2 백업·정의·구조화 요청·수동 보고서 거부를 확인한다. `scripts/verify-input-diagnostics.js`는 격리4391 메모리 HTTP/SSE의 실제 빌드 PC/390px touch에서 보고서/정의·키보드/터치·과대/손상 거부·미지원 어댑터·새로고침 비복원·관측/보드 불변과 상태 변경 HTTP0을 검증한다. 실제 사용자 설정·운영 DB/포트·runtime 등록/dispatch·물리 기기·IME/NVDA·장시간 검증으로 확대하지 않는다.

아래 첫 버전의 envelope/백업 v1·시험 수·당시 미완료 표시는 이력이며 위 현재 계약과 구분한다.

> 읽는 기준 (#164): 설정·사용법·제한은 [현재 제품 계약](../CURRENT_CONTRACT.md)과 코드에 대조한다. 아래 검증 수·SHA·설치 버전·독립 브랜치 인계·“이번 작업에서 운영 미변경”은 원문 작성 시점의 이력이며 현재 배포/활성화 성공이 아니다. [계약과 이력의 구분](../READING_CURRENT_AND_HISTORY.md)을 따른다.

2026-10-28 · 4순위 첫 범위 · 이슈 #131. 기능 구현과 사용자 런타임 등록은 별도다. 기본값은 꺼짐이며 이번 작업은 실제 사용자 설정·운영 서버·운영 DB를 변경하지 않았다.

## 도입 범위와 근거

현재 `normalizeClaude`는 tool_use/result와 턴 기록을 읽지만 `PermissionRequest`, `SessionEnd`를 사건으로 남기지 않는다. [회귀 테스트](../../tests/hooks.test.ts)는 이 payload가 기존 파서에서는 근거를 만들지 않고 선택형 수신함에서는 별도 사건이 되는 것을 재현한다. 실제 업무에서 누락된 요청을 발견했다는 주장이나 모든 런타임 이벤트 지원 선언은 아니다.

| 제공자 | 첫 지원 | 제외 |
| --- | --- | --- |
| Claude Code | `PermissionRequest` → `permission.requested`, `SessionEnd` → `session.ended` | 도구 시작/결과·Stop·프롬프트·하위 에이전트 전용 이벤트 |
| Codex | 메인 세션 `SessionEnd` → `session.ended` | `PermissionRequest` 포함 나머지 hook. 하위 에이전트 hook의 부모 session_id 오연결을 피하기 위해 범위를 제한 |
| Work Cloud·웹 대화 | 없음 | 로컬 hook 경로로 활동을 관측한다고 가정하지 않음 |

설치 상태는 Codex CLI **0.159.0**의 `hooks stable true`, Claude Code **2.1.306**을 확인했다. [공식 OpenAI Hooks](https://learn.chatgpt.com/docs/hooks)는 stdin JSON, 설정 계층별 hooks.json, 사용자 hook 검토·신뢰 절차와 메인 스레드 SessionEnd를 설명한다. [Claude Hooks reference](https://code.claude.com/docs/en/hooks)는 권한 요청과 세션 종료 command hook을 명세한다. 이번 검증은 명세 형태의 합성 payload와 로컬 명령 실행이며, 두 런타임에 실제 등록해 발생시킨 이벤트의 실사용 검증은 아니다.

도구 활동은 기존 JSONL을 유일한 원본으로 유지한다. PreToolUse/PostToolUse를 이 수신함으로 보내도 버리므로 hook/transcript 양쪽의 같은 도구 사건이 중복되지 않는다. 호출 ID로 두 출처를 병합하는 기능은 구현하지 않았다. 향후 도구 hook을 허용하려면 안정된 호출 ID와 정정·순서 계약부터 추가해야 한다.

## 데이터 흐름과 판정

`런타임 command hook → office-hook.mjs → 정제된 원자적 파일 → Collector의 선택적 수신함 → SQLite/SSE → 기존 활동 근거`

원문 stdin은 메모리에서만 읽는다. 허용된 제공자·이벤트·세션 ID·cwd·transcript 경로·수신 시각과 제한된 도구 식별자만 수신함에 남긴다. prompt, command, tool_input/response, 승인 제안, 마지막 답변과 종료 사유 원문은 저장하지 않는다. cwd/transcript 경로는 로컬 라우팅에 필요한 메타데이터이며 DB/화면의 새 hook 사건에는 복제하지 않는다.

등록·활성 프로젝트의 현재 선택 세션 중 **제공자 + 원본 세션 ID + 정확한 transcript 경로 + checkout**이 모두 맞아야 연결한다. Git common directory로 이미 판별한 세션을 사용하며 비슷한 경로나 파일명만으로 연결하지 않는다. 모르는 세션은 대기하며 새 직원·프로젝트를 자동 생성하지 않는다. 경로 별칭·symlink 표기가 달라 정확히 대응하지 않으면 임의로 병합하지 않는다.

권한 요청은 승인·거절·도구 시작·현재 승인 대기의 확정 상태가 아니다. 세션 종료는 응답 반환·업무 검증 완료가 아니다. 두 사건 모두 `reduce`에서 실행 상태·활동 시각·활성 도구·결과·수동 보드를 바꾸지 않는다. 화면은 수신 시각을 사건 시각으로 표시하며 원래 동작의 정확한 발생 시각을 복구했다고 해석하지 않는다. 기존 주의 사건의 입력 요청 알림으로도 자동 변환하지 않는다.

## 활성화와 해제

Node가 PATH에 있는 로컬 환경에서 사용한다. 아래 명령은 저장소 루트에서 실행한다. `plan`은 새 fragment만 출력하며 기존 설정을 출력하거나 쓰지 않는다. 설치 명령은 실행할 때만 해당 설정 파일을 변경한다. 이 문서 작성 과정에서는 임시 설정 파일로만 검증했다.

```powershell
$hookSettings = Join-Path $env:USERPROFILE '.claude/settings.json'
$hookInbox = Join-Path $env:LOCALAPPDATA 'DevSpaceOffice/hooks'
node ./scripts/manage-office-hooks.mjs plan --provider claude --settings "$hookSettings" --inbox "$hookInbox"
```

출력을 검토한 뒤 선택적으로 `plan`을 `install`로 바꿔 실행한다. Codex는 제공자를 `codex`, 파일을 `$env:USERPROFILE/.codex/hooks.json`으로 지정한다. Codex의 `/hooks`에서 해당 정의의 신뢰 여부를 사용자가 확인해야 하며 이 도구는 신뢰 기록·기능 플래그·관리자 정책을 바꾸지 않는다. 사용자 런타임의 전체 hook 비활성화 설정도 유지한다.

관찰 서버를 시작할 프로세스에 같은 절대 경로의 `OFFICE_HOOK_INBOX`를 설정해야 수신한다. 환경 변수를 설정하지 않으면 기존 JSONL 관찰만 동작한다. 데스크톱 상단과 모바일 **기록**에서 이번 기동의 처리·제외·연결 대기 수와 수신함 오류를 확인한다. “로컬 수신 대기”는 폴더 확인 상태이고 런타임 등록·연결 성공의 증거가 아니다.

설치기는 기존 훅·다른 설정을 유지하며 중복 설치를 추가하지 않는다. 설정 옆 `*.office-hook-backup`에 원본과 설치 정보를 로컬 보관한다. 이 파일은 기존 설정 내용을 포함할 수 있어 저장소 ignore 대상으로 둔다. 해제는 같은 제공자·설정·수신함 인수로 `remove`를 실행한다. 설치 후 다른 수정이 없으면 원본 바이트를 복구하고, 다른 수정이 있으면 이번에 추가한 항목만 제거한다. 원래 있던 동일 command는 보존한다. 원래 설정 파일이 없었다면 다른 수정이 없는 해제에서 새 파일도 제거한다.

설치 경로가 바뀌거나 작업 worktree를 지우기 전에는 기존 경로에서 `remove`하고 유지할 체크아웃에서 다시 설치한다. 설치 정의에는 스크립트 절대 경로가 들어간다. `OFFICE_HOOK_INBOX`를 해제하면 수신만 중지하고 기존 runtime hook 등록은 지우지 않는다. 수신함의 정제된 파일과 이미 저장된 근거를 자동 삭제하는 해제 작업도 아니다.

## 제한과 실패 처리

| 경계 | 값·동작 |
| --- | --- |
| hook 자체 | 정상적으로 Node가 시작된 뒤 750ms 종료 타이머, stdin 최대 1 MiB, stdout/stderr·승인 결정 없음, 오류 exit 0 |
| runtime 설정 | command timeout 2초. Node 시작 실패·OS 중단·런타임 자체 정책까지 무중단을 보장하지 않음 |
| 저장 | 파일 권한 0600, 폴더 0700 요청, `.tmp` → `.json` rename. Windows 접근 권한은 사용자 ACL 정책을 따름 |
| 큐 | 발신 시 디렉터리 항목 2,000개 이상이면 새 기록 생략. 동시 발신에 대한 엄격한 전역 잠금·총량 보장은 없음 |
| 소비 | 폴링당 100개, 파일당 8 KiB, 24시간 이상 오래되었거나 ±24시간 밖 수신 시각·손상·초과 파일 제외. 미연결 세션은 회전 검사하여 후속 패킷을 막지 않음 |
| 실패 | DB 쓰기 실패는 같은 파일·이벤트 키를 남겨 다음 poll에서 재처리. 수신함 오류가 JSONL 관찰 오류가 되지 않음 |
| 중복 | 같은 패킷 ID의 재처리는 SQLite key로 멱등. 개별 runtime 호출마다 새 UUID를 부여하므로 안정된 원본 ID가 없는 서로 다른 callback을 같은 사건으로 추측 병합하지 않음 |
| 정리 | 소비·제외한 `.json`만 제거. 서버가 꺼져 있으면 소비·만료 정리도 멈춤. 중단 때 남은 `.tmp`는 자동 소비하지 않으며 큐 상한 계산에는 포함 |

로컬 수신함은 같은 사용자 권한의 파일 입력이다. 네트워크 POST 수신기를 열지 않으며 외부 조회 중계기에 쓰기 API를 추가하지 않는다. 같은 계정의 다른 프로그램이 만든 위조 파일까지 신뢰성 있게 구별하는 보안 경계는 아니다. 설정 설치기는 자체 잠금과 쓰기 전 재확인으로 감지한 동시 수정을 거부하지만, 다른 편집기의 원자적 잠금을 보장하지 않는다.

## 검증과 인계

읽기 경로: [발신기](../../scripts/office-hook.mjs) → [수신기](../../server/hooks.ts)·[Collector](../../server/collector.ts) → [판정](../../server/normalize.ts) → [테스트](../../tests/hooks.test.ts)·[브라우저 확인](../../scripts/verify-hooks.js). 복구는 같은 ID의 패킷과 기존 SQLite 고유 키를 사용한다. 일반 snapshot의 근거 상한과 SSE 전송 형식은 유지하며 hook 상태·카운터·오류가 바뀔 때만 추가 갱신한다.

`yarn test` 272개와 `yarn build`의 타입 검사·Vite 빌드가 통과했다. [검증 기록](hook-observer-proof.json)에 환경과 실제 확인·미확인 항목을 남겼다.

단위·통합 테스트는 원문 제외, 미지원 이벤트 무시, 정확한 소유 세션, 상태 불변, 실패 후 재처리·중복, 만료·크기·손상·비활성화, 750ms stdin 중단, 임시 설정 설치·해제·기존 훅 보존·후속 수정 보존·원본 복구와 collector 재시작을 확인한다. 브라우저는 포트 4359와 메모리 DB에서 합성 사건을 넣은 실제 App/HTTP/SSE를 사용한다. 데스크톱·터치 모바일·가로 전환에서 근거 표시, 실행 상태 불변, 별도 수신함 오류와 가로 넘침을 확인한다. 운영 데이터·실제 휴대폰·실제 runtime dispatch 검증은 포함하지 않는다.

2순위 [PR #128](https://github.com/Polalise/YBH_Company/pull/128), 3순위 [PR #130](https://github.com/Polalise/YBH_Company/pull/130)과 독립적인 main 기반 변경이다. 2→3→4 순서로 합칠 때 shared/contracts, server/http, App·모바일·문서의 양쪽 변경을 보존해야 한다. 특히 3순위의 이력 DTO·source/kind 허용 목록에 hook 두 종류와 정확한 문구를 연결해야 과거 인계에 포함된다. 이 브랜치만으로 아직 머지하지 않은 3순위 구현을 변경했다고 주장하지 않는다.

예약 인계: 현재 한도 조회는 일반 사용 가능으로 나왔으나 모델별 적용 한도 식별자가 없어 자동 재개 heartbeat의 안전한 초기화 근거를 정하지 못했다. 예약하지 않았으며 실제 한도 중단 오류도 없었다.


## U002/U009 수신 시각의 명시적 문자열 형식

수신기는 packet.receivedAt이 문자열일 때만 기존 Date.parse 유효성·TTL 검사를 수행하고 UTC ISO로 정규화한다. 이전에는 ISO 문자열을 담은 배열도 Date 강제 변환으로 채택돼 Hook 시각 근거가 됐다. 배열·숫자·불리언·객체·null·누락은 이제 거절하며 resolve/append로 넘기지 않는다. 정상 ISO·offset·기존 RFC 문자열과 ±TTL 경계·60초 historical 경계는 기존대로 유지한다. 이 확인은 타입 경계이며 시계 정확성·실제 runtime 송신·사건/권한/실행 진위를 인증하지 않는다. 별도 DTO/API/DB/설정·등록·권한 변경은 없다.

검증: tests/hook-time-types.test.ts. 지원 Claude PermissionRequest/SessionEnd·Codex SessionEnd에서 수정 전 배열 시각 3건 채택을 기록하고, 수정 후 비문자열 거절27건과 정상/구형 문자열·만료 경계를 검사한다. 실제 collector·임시 SQLite·합성 로그/큐의 3개 표본은 잘못된 packet이 사건/세션/보드/직원/주의 원장을 변경하지 않으며 정상 packet 한 건만 History/인계·공개 투영에 남는지 확인한다. 같은 valid ID 재전달·재시작에서도 최초 수신 근거·seq를 유지하고 복원 Hook을 현재 승인/실행으로 승격하거나 자동 알림으로 재생하지 않는다. 원문 canary는 추가 노출하지 않는다.

기존 거절 처리 정책에 따라 잘못된 큐 packet은 삭제된다. 이번 시험은 소유한 임시 큐에만 입력하고 원본 바이트를 큐 밖 별도 파일로 먼저 보존했다. 운영 수신함·사용자 파일은 사용하지 않았다. 자동 격리 보관·이미 저장된 잘못된 시각의 DB 복구는 이번 범위가 아니다. 최초 시험은 History 출처를 문자열로 비교한 fixture 오류로 통합 3건이 실패했으며 실제 source.kind 계약으로 고쳐 재검증하고 실패 DB·로그를 보존했다.

실제 Hook 등록/runtime dispatch·OS 알림·공급자/설치 버전·브라우저/실기기·IME/NVDA·실제 장애·장시간·전체 U002/U009/#167 수용은 미완료다. 별도 검토는 동일 에이전트 관점이며 외부 독립 승인·CI가 아니다.


## U009 Hook 큐 파일 읽기 오류의 재시도와 보존

packet 파일의 lstat/open/read/close 등에서 code가 있는 파일 I/O 오류가 나면 내용을 손상으로 확정하지 않는다. 기존 바깥 오류 경로로 돌려 status:error·고정 문구·pending을 유지하고 packet을 지우거나 rejected로 집계하지 않는다. 다음 poll에서 같은 ID를 다시 확인하며 실제 정상 읽기·DB commit 뒤에만 기존 ACK 삭제를 수행한다. 다른 JSONL 관찰은 기존처럼 계속된다. JSON 구문/허용 형식·시각/크기 등 확인된 손상 packet은 기존 거절·삭제 정책을 유지하며 새 자동 격리 보관은 추가하지 않는다. 영구 I/O 오류는 해제 전까지 재시도 상태로 남고 유효 packet으로 인증하지 않는다.

검증: tests/hook-read-recovery.test.ts와 시험 helper tests/fixtures/hook-read-lock.ts. 시험에서 만든 Temp root의 UUID packet만 숨김 PowerShell 자식이 FileShare.Delete로 보유한다. PID·nonce·절대 경로를 확인하고 종료/설정 변경 대신 명시적 release로 handle을 닫는다. 수정 전 실제 Windows EBUSY 읽기 거절이 rejected1/pending0과 packet 유실로 이어짐을 기록하고 원본을 큐 밖에 보존했다. 수정 후 Claude PermissionRequest/SessionEnd·Codex SessionEnd의 3개 표본에서 읽기 실패 중 packet·seq·투영을 유지하고, 잠금 중 새 JSONL 결과를 계속 수집하며, release 뒤 Hook 한 번 저장·정상 ACK·History/인계·공개 경계·원본/canary·재시작/재전달의 최초 근거를 검증한다. 형식 손상 거절과 정상 packet 호환은 별도 시험이다.

처음 helper는 callback 닫기 구문 오류로 자식 시작 전에 변환 실패했다. 원본 helper·오류·빈 출력 파일을 보존하고 고친 뒤 실제 공유 잠금 baseline을 새 경로에 기록했다. 실제 공유 잠금은 합성 파일을 사용한 Windows 한정 시험이며 실제 디스크/전원/망 장애·타 OS·경로 교체 경쟁·모든 I/O/ACK 실패·실제 Hook 등록/공급자/OS 알림·브라우저/실기기·장시간·전체 U009/#167 수용을 대신하지 않는다. 이력 DB 복구·자동 격리·보안/접근권 변경은 없으며 별도 검토는 동일 에이전트 관점으로 외부 승인/CI와 구분한다.


## U009 실제 Windows ACK 삭제 거절 뒤 정합성 표본

검증 전용 tests/hook-ack-sharing.test.ts는 기존 commit 후 ACK 전 합성 오류·소유 자식 종료 시험과 별도로, packet을 읽을 수 있지만 unlink는 거절되는 실제 Windows FileShare.Read lease를 사용한다. 기존 소유 Temp/UUID/PID/nonce 제한 helper에 명시적인 delete-block 모드를 추가하고, 기본 read-block 모드는 그대로 유지한다. 정상 release를 기다리며 프로세스 강제 종료·실행 정책/보안 설정·운영 파일은 변경하지 않는다. 다른 OS에서는 Windows 한정 3건을 건너뛰며 수용했다고 주장하지 않는다.

Claude PermissionRequest/SessionEnd·Codex SessionEnd의 3개 표본은 읽기 성공과 실제 unlink 거절을 먼저 확인한다. 첫 poll은 Hook 한 건을 DB에 commit하지만 ACK 삭제가 거절되어 status:error·accepted0/pending1/rejected0으로 남는다. 같은 lease 아래 반복 poll·collector/Store 재개도 동일 key·최초 observedAt·seq를 보존한다. History/인계에는 이미 commit된 근거 한 건이 존재하므로 pending을 미저장·미실행/완료로 단정하지 않는다. release 뒤에는 seq 증가 없이 정상 ACK·watching·pending0이 되고, 같은 ID를 다시 전달해도 DB 근거는 늘지 않는다. accepted 처리 카운터를 유일 DB commit 건수나 업무 성공으로 해석하지 않는다.

원본 packet 사본·합성 JSONL 바이트·세션/보드/직원 투영·복원 주의 상태와 원문 canary 비노출을 확인하고 commit-before-ACK JSON 근거 및 최종 DB/trace를 고유 경로에 보존한다. 대상7건은 새 ACK3+기존 읽기/형식4를 구분한다. 제품 코드·API/DTO/DB schema·등록/알림/권한·자동 조회/실행은 추가하지 않는다.

이는 실제 파일 공유 삭제 거절의 제한된 관측이며 실제 디스크/전원/망 장애·모든 ACK/I/O/경로 교체 경쟁·대규모/장시간·실제 Hook runtime/공급자·브라우저/기기·IME/NVDA·전체 U009/#167 수용은 미완료다. 별도 검토는 동일 에이전트 관점으로 외부 독립 승인/CI와 구분한다.


## U009 독립 두 Hook 수신기의 같은 packet 경쟁 표본

검증 전용 tests/hook-competing-receivers.test.ts·tests/fixtures/hook-receiver.worker.ts는 같은 Temp 큐/SQLite를 여는 독립 Node 프로세스 두 개를 사용한다. PID·부모 PID·nonce·실행 파일·worktree·worker 경로를 확인하고, 두 수신기가 같은 packet을 읽어 명시적 세션/출처 확인을 마친 후 append 직전(트랜잭션 없음)에 준비한 marker를 검증한다. 하나의 소유 release 파일로 함께 진행시키며 특정 승자나 임의 사건 순서의 교환 가능성을 가정하지 않는다. 입력은 지원 Claude PermissionRequest/SessionEnd·Codex SessionEnd의 합성 packet/세션이며 실제 공급자나 collector discovery/runtime 전체를 실행하는 시험은 아니다.

독립 기대 원장은 해당 packet key의 DB 근거 한 건과 유일한 신규 append를 요구하고, 저장된 최초 observedAt을 실제 승자 callback의 관측 값과 대조한다. 신규 DB append는 정확히 하나다. ACK 삭제 성공은 수신기 한 개 또는 두 개에서 관측될 수 있으며, 처리 카운터를 유일 commit 수로 세지 않는다. 경쟁 오류/pending이 있는 수신기는 다음 명시적 poll에서 watching/pending0으로 회복되고, 둘 다 성공한 경우에도 다음 poll의 조용한 상태를 확인한다. 반복 poll·두 Store 종료 후 재개에서도 원본 사건·seq·세션/보드/직원 자료가 유지된다. History/인계에는 한 건만 남고 원문 canary가 노출되지 않는다. 원본 packet·합성 source·준비/결과/정상 종료 marker·DB/trace는 고유 경로에 보존한다.

worker는 직접 소유 Temp office-hook-receivers-* root·정해진 DB/inbox/source 경로와 parent identity만 허용하며, barrier/worker 수명이 제한된다. 정상 stop·Store close·IPC disconnect로 끝내고 다른 프로세스 종료·운영 파일/보안 설정은 건드리지 않는다. 최초 3건은 통과했으며 종료 후 남는 시험 timeout만 정리한 뒤 재검증했다. 제품 코드·API/DTO/DB schema·등록/알림·접근권 변경은 없다.

이 표본은 두 수신기의 한 packet 제한 경쟁이며 10/30명 부하·다중 source/프로젝트의 모든 순서·실제 OS/전원/디스크/망 장애·실제 Hook runtime/공급자/기기·장시간·전체 U009/#167 수용은 미완료다. 경쟁 오류가 관측된 경우 원시 오류 코드는 공개 state에 없으므로 고정 오류 상태와 다음 poll 회복만 대조하며 특정 오류 코드를 인증하지 않는다. 별도 검토는 동일 에이전트 관점으로 외부 독립 승인/CI와 구분한다.


U020 시각 타입 변경의 전체 회귀 중, Windows 합성 SessionEnd 표본에서 두 수신기 모두 unlink 성공/accepted1을 보고했지만 DB 사건과 신규 append는 한 건임을 보존 trace로 확인했다. 이전 시험의 반드시 한 ACK 오류라는 가정만 바로잡았다. 허용 상태는 watching/accepted1/pending0 또는 error/accepted0/pending1이며 최소 한 ACK 성공·rejected0·유일 저장과 최초 근거·반복/재시작 불변을 계속 요구한다. 최초 실패 DB와 정상 종료 자료를 보존하며 Hook 제품 동작·중복 방지 정책·오류 처리는 바꾸지 않는다. 이 시험 기대 수정은 별도 로컬 커밋으로 구분한다.


## U009/U010 Hook 입력의 손상 UTF-8 거절

Hook 발신 stdin과 수신 큐 파일은 바이트 전체가 유효한 UTF-8인지 확인한 다음 JSON을 해석한다. 이전에는 손상 바이트가 대체 문자로 치환되어 경로 등 다른 문자열 근거를 가진 정상 JSON으로 채택될 수 있었다. 발신기는 손상 stdin을 큐에 기록하지 않고 기존처럼 출력·결정 없이 exit 0으로 끝낸다. 수신기는 손상 큐 파일을 기존 형식 손상 거절로 집계·삭제하며 resolve/append로 넘기지 않는다. 파일 I/O 오류는 여전히 고정 오류·pending·packet 보존 경로를 사용한다. 새 격리 보관·재시도 정책·등록·설정·DTO/API/DB 변경은 없다.

검증은 tests/hook-utf8-integrity.test.ts의 합성 7건이다. 지원 Claude PermissionRequest/SessionEnd·Codex SessionEnd에 대해 7종 손상 바이트의 큐 거절21건·stdin 생략21건을 검사한다. 발신은 시험에서 생성한 자식만 실행하고 정상 종료를 기다린다. 정상 한글·emoji·실제 U+FFFD 문자는 허용하며 멀티바이트를 나눈 stdin 쓰기를 합친 후 해석한다. OS가 각 쓰기를 별도 read로 전달한다고 보장하는 시험은 아니다. 기존 구문 손상 거절·정상 whitelist도 유지한다.

Collector·임시 SQLite의 3건은 손상 packet이 seq·세션·보드·직원·주의 원장을 바꾸지 않고 정상 Hook만 History/인계·공개 경계에 저장되는지 확인한다. 같은 ID 재전달·재시작은 최초 근거와 seq를 유지하고 과거 Hook 알림을 재발송하지 않는다. 원문 canary를 추가 노출하지 않는다. 큐에서 거절·소비할 합성 파일의 원본 바이트는 먼저 큐 밖에 보존하고 모든 source·DB·trace를 남긴다.

이 변경은 바이트 유효성 경계이며 유효 UTF-8 문자열 자체의 경로·발신 진위나 권한을 인증하지 않는다. 이미 잘못 저장된 DB 자동 복구·부분 큐 쓰기/경로 교체 경쟁·모든 I/O/ACK 실패·실제 Hook 등록/runtime/공급자·OS 알림·실제 장애·브라우저/기기·IME/NVDA·장시간·전체 U002/U009/U010/#167 수용은 미완료다. 별도 검토는 동일 에이전트 관점이며 외부 독립 승인·CI와 구분한다.


## U009/U004 형식 손상 packet의 삭제 거절과 pending

JSON/UTF-8·허용 형식 검증에서 이미 거절된 packet도 실제 unlink 성공 전까지 큐에서 제거됐다고 표시하지 않는다. 이전에는 이 경로의 unlink 오류를 무시해, 파일이 남았는데 watching/pending0으로 표시할 수 있었다. 이제 삭제 실패는 기존 고정 수신함 오류와 pending에 남기고 다음 poll에서 다시 시도한다. 같은 배치의 뒤쪽 정상 packet은 계속 처리하며 오류 상태를 정상 처리 성공으로 덮지 않는다. 읽기 I/O·유효 packet commit/ACK·TTL·whitelist·DB/DTO/API·등록·권한 정책은 유지한다. 손상 packet은 resolve/append에 전달하지 않으며 새 자동 격리·강제 삭제·원본 복구는 없다.

rejected는 형식 거절을 시도한 횟수다. 같은 파일의 삭제가 여러 번 거절되면 증가할 수 있으며 유일 파일·삭제 성공·실제 사건 수가 아니다. pending과 rejected는 동시에 존재할 수 있다. 재시작은 수신기 카운터를 다시 시작하며 보관된 사건·상태를 새로 만들지 않는다. 삭제 성공 후에만 pending을 줄이고, 다음 빈 poll에서 정상 상태를 확인한다.

검증은 tests/hook-reject-ack-sharing.test.ts의 실제 Windows 공유 삭제 거절 표본8건이다. 기존 소유 Temp/UUID/PID/nonce 검증 helper의 delete-block 모드만 재사용한다. Claude PermissionRequest/SessionEnd·Codex SessionEnd의 JSON 구문/배열 시각 손상6건은 읽기 성공·실제 unlink 거절을 먼저 확인하고, 반복 poll·Collector/SQLite 재개·동시 정상 JSONL 결과 수집·release 후 정리·정상 Hook 수신·History/인계·canary·세션/보드/직원/주의 불변을 검사한다. 나머지 혼합 큐2건은 정렬상 앞의 손상 packet이 잠겨 있어도 뒤의 정상 packet을 한 번 처리하고 오류/pending을 보존하는지 검사한다. helper와 정상 ACK 동작은 바꾸지 않는다. 다른 OS에서는 Windows 한정 시험을 건너뛰며 수용으로 세지 않는다.

수정 전6건은 큐 파일 보존과 watching/pending0을 재현했다. 단순 오류 전파의 중간 수정은 이6건을 통과했지만 추가 혼합 큐2건에서 정상 packet 처리를 지연시켰다. packet별 삭제 실패를 고정 오류로 기록하고 다음 항목을 계속 처리하도록 보완한 뒤 관련32건을 통과했다. 최초/중간 실패 DB·큐 원본·합성 로그·trace를 고유 경로에 보존하고 정상 release로 소유 handle만 닫았다. 사용자/운영 파일·다른 프로세스·보안 설정은 변경하지 않았다.

이 표본은 Windows 공유 삭제 거절의 제한된 검증이며 모든 경로 교체/다중 수신기·전체 I/O/ACK 실패·실제 디스크/전원/망 장애·실제 Hook 등록/runtime/공급자·OS 알림·브라우저/기기·IME/NVDA·장시간·전체 U002/U004/U009/#167 수용은 미완료다. 별도 코드 검토는 동일 에이전트 관점이며 외부 독립 승인·CI와 구분한다.


## U009/U004 읽기 불가 packet 뒤의 정상 큐 진행

개별 packet의 lstat/open/read/close에서 기존 errno 분류의 파일 I/O 오류가 나면 그 항목을 그대로 보존하고 rejected·accepted로 처리하지 않는다. 고정 오류와 pending은 남기되 같은 배치의 다음 packet을 계속 확인한다. 이전에는 이 오류를 바깥으로 던져 배치를 끝냈기 때문에 정렬상 앞의 한 파일이 계속 읽기 거절되면 뒤의 읽기 가능한 정상 packet도 지연될 수 있었다. 같은 poll에서 뒤 정상 packet 처리가 성공해도 오류 상태를 덮지 않는다. 다음 poll에서 남은 파일을 다시 읽고 실제 읽기·commit·ACK 뒤에만 pending을 줄인다.

이 절의 변경 범위는 파일 읽기 I/O 분기에 한정한다. commit 후 ACK 삭제 거절의 배치 진행은 아래 후속 절의 현재 계약을 따른다. 형식 손상 거절·손상 packet 삭제 실패 처리, DB append 실패와 정상 packet ACK 실패의 기존 중단/재시도 경로, batch 상한·TTL·등록·권한·DTO/API/DB는 유지한다. 일반 사건의 순서가 교환 가능하거나 Hook이 실제 실행·승인·완료를 증명한다고 가정하지 않는다. 별개 packet ID는 별개 보관 근거이며 같은 ID 재전달은 기존 DB key로 중복 억제한다. accepted는 처리 시도 카운터이며 유일 DB commit 수가 아니다.

검증은 tests/hook-read-progress.test.ts의 Windows 한정 합성3건이다. Claude PermissionRequest/SessionEnd·Codex SessionEnd에서 정렬상 앞의 정상 packet은 시험 소유 read-block 공유 handle로 읽기를 실제 거절하고, 뒤의 정상 packet은 읽기 가능하게 둔다. 기존 Temp/UUID/PID/nonce helper만 재사용한다. 수정 전 실제 EBUSY와 함께 두 파일이 남고 뒤 정상 packet이 저장되지 않는3건 실패를 재현했다. 수정 후에는 오류/pending1·rejected0을 유지하면서 뒤 packet 한 건만 먼저 저장한다. 반복 poll·잠금 중 새 JSONL 결과 수집·Collector/SQLite 재개는 최초 저장 근거와 상태를 보존한다. 정상 release 뒤 앞 packet도 한 번 저장·ACK되고, 두 ID를 다시 전달해도 DB seq/원본 근거가 늘지 않는다. History/인계·공개 canary·세션/보드/직원/주의 원장을 함께 검사하며 원본·실패 DB·trace를 고유 경로에 남긴다.

관련35건은 신규3건과 기존 읽기/정상 ACK·손상 정리·UTF-8·정상 Hook 회귀를 구분한다. 다른 OS에서는 Windows 시험을 건너뛰며 수용으로 세지 않는다. 실제 디스크/전원/망 장애·모든 I/O/ACK·경로 교체/다중 수신기/부하·실제 Hook runtime/공급자·OS 알림·브라우저/기기·IME/NVDA·장시간·전체 U002/U004/U009/#167 수용과 기존 DB 복구는 미완료다. 별도 코드 검토는 동일 에이전트의 검토이며 외부 독립 승인·CI가 아니다.


## U009/U004 commit 후 ACK 삭제 거절 뒤의 배치 진행

정상 packet의 append가 성공한 뒤 unlink가 거절되면, 이미 저장된 근거와 큐 파일을 모두 유지하고 고정 오류·pending으로 남긴다. 그 삭제 실패만 항목별로 처리해 같은 배치 뒤의 정상 packet을 계속 수신한다. 뒤 항목의 성공이 poll 오류를 정상으로 덮지 않는다. accepted/pending은 각 파일의 실제 삭제 성공 후에만 갱신하고, 같은 ID 재시도는 기존 DB key로 중복 저장을 억제한다. pending을 미저장·실행 대기·실패 상태로 해석하지 않는다. accepted도 고유 DB commit 건수가 아니다.

append 호출은 삭제 try/catch 밖에 둔다. 따라서 DB/append 오류는 기존 바깥 오류 경로로 배치를 중단하고 해당 파일과 뒤 파일을 재시도 대상으로 보존한다. 파일 읽기·형식 거절/정리·batch 상한·TTL·whitelist·Collector/reducer/Store·DTO/API/schema·등록/권한은 바꾸지 않는다. 강제 삭제·원본 수정·자동 격리·DB 복구·도구 실행은 추가하지 않는다.

검증은 tests/hook-ack-progress.test.ts의4건이다. 실제 Windows 공유 삭제 EBUSY3건은 Claude PermissionRequest/SessionEnd·Codex SessionEnd의 두 packet을 사용하며, 앞 파일만 시험 소유 delete-block handle로 잡는다. 수정 전 앞 근거만 commit되고 뒤 정상 packet이 지연되는 실패3건을 재현했다. 수정 후에는 두 ID 모두 한 번 저장하되 오류/pending1·accepted1·rejected0을 유지한다. 반복 poll·잠금 중 JSONL 진행·Collector/SQLite 재개에서 최초 근거를 보존하고 정상 release 후 앞 파일 ACK는 seq를 증가시키지 않는다. 두 ID 재전달·History/인계·공개 canary·세션/보드/직원/주의 원장 불변도 검사한다. 기존 소유 Temp/UUID/PID/nonce helper를 그대로 사용하고 정상 release로만 닫는다.

나머지1건은 append callback에서 저장 전 예외를 합성 주입한다. 실제 SQLite/디스크 오류 시험으로 부르지 않는다. 첫 호출에서 두 파일을 남기고 뒤 append를 하지 않으며, 명시적 재시도 뒤 두 건이 저장되고 원본·세션은 보존되는지 검사한다. 관련39건은 신규4와 기존 읽기·거절 정리·ACK·UTF-8·정상 Hook 회귀를 구분한다. 초기 시험 생성은 들여쓰기 anchor 불일치로 파일 쓰기 전에 중단됐고, 미생성을 확인한 뒤 anchor를 고쳐 진행했다. 원본 packet·합성 로그·최초 실패 DB·trace는 고유 경로에 보존한다.

이 표본은 Windows 파일 공유 삭제 거절과 별도 합성 append 예외의 제한된 검증이다. 다른 OS·모든 I/O/ACK·경로 교체/다중 수신기/부하·실제 디스크/전원/망 장애·실제 Hook runtime/공급자·OS 알림·브라우저/기기·IME/NVDA·장시간·전체 U002/U004/U009/#167 수용은 미완료다. 일반 사건 순서의 교환 가능성이나 Hook의 실제 실행/승인/완료를 인증하지 않는다. 별도 코드 검토는 동일 에이전트의 검토이며 외부 독립 승인·CI가 아니다.


## U009 100개 초과 Hook 큐의 제한된 backlog 검증

제품 코드 변경 없이 tests/hook-batch-backlog.test.ts가 기존 100개 배치 상한과 회전·논리 재시작·중복 근거를 검증한다. 지원 Claude PermissionRequest/SessionEnd·Codex SessionEnd의3건은 한 세션과 실제 임시 inbox/SQLite/HistoryReader·인계 경로를 사용한다. Collector의 provider discovery나 실제 runtime을 실행하는 시험은 아니다.

각 고정 큐는218개 파일이다. 등록 세션에 정확히 대응하는7개, 미연결 ID205개와 다른 checkout/source2개, 만료2개, JSON 손상2개를 둔다. 정상7개의 독립 기대 key 원장을 기준으로 저장 근거를 대조하며 내부 회전 순서 알고리즘을 기대 결과로 복제하지 않는다. I/O 오류가 없는 이 고정 표본에서 poll마다 resolve 시도 수와 거절 증분의 합이100을 넘지 않고 pending이 실제 잔여 파일 수와 같은지 검사한다. 제한된20 poll 예산 내 정상7개에 도달했음을 확인하며, 이를 임의 신규 유입·모든 스케줄의 일반 공정성 증명으로 확대하지 않는다.

첫 정상 근거 뒤 Store를 닫고 같은 DB와 새 HookInbox를 연다. 이는 논리 재시작이며 OS 강제 종료가 아니다. 최초 ID를 다시 전달하고 관측 시계를 poll마다 전진시켜도 원래 observedAt·seq가 보존되는지 확인한다. 모든 정상 ID 재전달 뒤에도 유일 근거7개만 남고, 미연결207개는 자동 제외·직원/프로젝트 생성 없이 원본 바이트 그대로 유지된다. 거절은 만료/손상4개만 포함하며 정상 거절 정책으로 삭제하기 전 원본 바이트를 별도 manifest에 보존한다.

세션·활동·activeTools·실패 결과·보드·직원 자료 불변, 과거 permission 알림 재발송 억제, 다른 프로젝트/source가 저장 근거에 섞이지 않음, History/인계7개 key와 원문 canary 비노출을 확인한다. 합성 원본 manifest·실제 잔여 큐·DB·trace를 고유 경로에 남기고 기존 사용자 자료는 사용하지 않는다. 관련42건은 신규3과 기존 I/O/ACK/형식·정상 Hook 회귀를 구분한다.

이 검사는218개 큐 파일의 제한된 조합으로, 218명 에이전트·대규모/지속 유입·성능·전체 큐2000 상한·물리 장애·실제 Hook 등록/runtime/공급자·OS 알림·Collector/HTTP/SSE 전체 흐름·브라우저/기기·IME/NVDA·장시간·전체 U002/U004/U009/#167 수용을 증명하지 않는다. 제품 동작·API/DTO/DB schema·권한·설정은 바꾸지 않았으며 별도 검토는 동일 에이전트의 검토로 외부 독립 승인·CI와 구분한다.


## U002/U009 Collector·loopback JSON/SSE·History 인계 조합 검증

제품 변경 없이 tests/collector-hook-http.test.ts의3건이 Claude PermissionRequest/SessionEnd·Codex SessionEnd 합성 입력을 실제 Collector/임시 SQLite에서 소유 loopback 로컬 HTTP와 중계 gateway까지 연결한다. Codex/Claude 형식의 p 대상·q 대조 세션 로그를 사용하고 Work catalog는 시험에서 명시적으로 빈 자료로 둔다. API는 기존 snapshot/history/events만 읽으며 새 API·권한·설정·외부 연결을 추가하지 않는다.

각 inbox는106개 파일(미연결101·정상3·만료1·손상1)이다. 두 poll 뒤 정상 Hook3개만 저장되고 미연결101개는 보존된다. Hook만으로 세션·활동·도구·결과·수동 보드·직원 자료는 변하지 않는다. 정상 JSONL 도구 실패/턴 반환을 별도로 추가한 뒤에는 그 명시적 사건만 상태에 반영된다. 대상 p만 바뀌고 q 대조 세션은 그대로다.

로컬 SSE는 보관 cursor 뒤의 observation3개와 snapshot을, 중계 SSE는 새 전체 snapshot을 확인한다. 이후 클라이언트를 끊고 소유 서버를 정상 종료한 뒤 Collector/Store·소유 서버를 논리적으로 재생성한다. 재전달된 같은 Hook ID는 최초 observedAt·historical·key/seq를 바꾸지 않는다. 재접속한 로컬 SSE는 Hook3개와 새 도구 결과/턴 반환2개를 replay하며, 중계 SSE는 최종 snapshot으로 수렴한다. 양쪽 JSON snapshot/history의 no-store·최종 seq·대상 결과, p/q 조회 분리, History/인계의 Hook3개·전체 대상7개, 원문 canary 비노출과 과거 주의 알림 억제를 검사한다.

서버는127.0.0.1의 OS 할당 임시 포트만 사용한다. 모든 스트림과 두 세대의 소유 로컬/gateway 서버를 정상 종료하고 listening=false·오류 없음의 cleanup 기록을 남긴다. 원본 로그·packet 바이트 manifest·미연결 잔여 큐·DB·HTTP/SSE/인계 근거는 고유 경로에 보존한다. 운영 포트·DB·실제 사용자 세션은 사용하지 않는다.

앞선 정상 논리 재생성 표본은 identity SSE에 한정했다. 해당 시점의 native 로그 gzip/Brotli 결과를 Hook 수용으로 합치지 않았으며, 현재 합성503·Hook 중계 압축 검증은 아래 후속 절을 따른다. 논리 재생성은 OS 강제 종료/전원 차단/실제 망 장애가 아니며 loopback gateway는 외부 인증·TLS·실제 휴대폰/브라우저·설치 공급자 버전·실제 Hook runtime/OS 알림을 검증하지 않는다. 모든 순서/부하·성능·실제 저장장애·장시간·전체 U002/U009/U010/U011/#167 수용은 미완료다. 별도 검토는 동일 에이전트의 시험 검토로 외부 독립 승인·CI와 구분한다.

이 조합의 초기 전체 실행은 런타임 TS1106/MJS78을 통과했지만 신규 수동 보드 fixture의 필수 studioSeat 누락으로 타입 검사 TS2741에서 멈췄으며 빌드는 실행하지 않았다. 원본 실패 로그·DB·cleanup 자료를 보존하고 document 값을 명시한 fixture 보완 뒤 타입 검사와 최종 전체 검증을 다시 수행한다. 제품 코드는 바꾸지 않는다.


## U002/U009/U010 합성 snapshot503 중 Hook 수신과 중계 압축 회복

제품 변경 없이 tests/collector-hook-http.test.ts를 지원 Hook3종×중계 identity/gzip/Brotli의9건으로 확장한다. 로컬 SSE는 identity로 유지하고 중계 응답의 실제 content-encoding과 스트림 해제를 검사한다. 앞선106개 큐의 정상 Hook3개 이후, 시험 소유 upstream의 snapshot 경로에만 합성503과 비공개 canary 오류 본문을 주입한다. 중계 SSE가 닫히고 중계 GET은 no-store503·고정 정제 오류를 반환하는지 확인하며, 실제 망 장애나 로컬 모든 경로의 중단이라고 해석하지 않는다.

snapshot503 중 새 Hook1개와 별도 native 도구 실패/턴 반환2개를 입력해 실제 Collector/임시 SQLite가 계속 저장하는지 검사한다. 기존 Hook3개의 최초 근거를 유지하고 새 Hook은 phase·도구 실패 결과를 되살리거나 완료로 승격하지 않는다. 전체 DB 사건10개·대상 History8개 중 Hook4개의 독립 ID를 대조하며, 같은 ID 재전달·논리 Store/Collector 재개도 seq/최초 observedAt·historical을 보존한다.

소유 서버를 정상 종료하고 새 loopback 임시 포트로 논리 재생성한 뒤 명시적으로 재접속한다. 로컬 SSE는 기존 cursor 뒤의 Hook3·native 결과/반환2·outage 중 Hook1과 snapshot을 전달하고, 세 중계 인코딩은 최신 전체 snapshot으로 수렴한다. 같은 endpoint의 자동 장애 복구나 OS 프로세스 강제 종료 시험이 아니다. 양쪽 JSON/history·프로젝트 분리·인계·과거 주의 억제·원문 canary 비노출·수동 보드/직원/대조 세션 보존은 유지한다.

outage 중 packet은 기존 원본 manifest를 덮어쓰지 않는 별도 LF 종료 JSON 사본으로 먼저 보존한다. 최초106개 큐의 미연결101개·원본 로그·DB·추가 packet·압축/503 근거·cleanup을 고유 경로에 남긴다. 모든 서버는127.0.0.1의 OS 할당 포트이며 두 세대의 소유 로컬/gateway 서버만 정상 종료한다. 실제 사용자/운영 자료나 외부 공급자·모델 호출·보안 설정 변경은 없다.

이9개 조합은 합성 HTTP 오류와 논리 재생성의 제한된 검증이다. 실제 외부 인증/TLS·망/전원/저장 장애·공급자 설치 버전/Hook runtime/OS 알림·브라우저/기기·IME/NVDA·임의 순서/부하/성능/장시간·전체 U002/U009/U010/U011/#167 수용은 미완료다. 별도 검토는 동일 에이전트의 시험 검토이며 외부 독립 승인·CI가 아니다.
