# 공통 검증 자료 기록 v1 (U008)

[현재 제품 계약](CURRENT_CONTRACT.md)과 별도로 자료의 파일 동일성·기록 종류·실행 근거를 보존한다. 검사는 파일을 읽고 SHA-256을 대조한다. 명령 실행, 이미지 생성·수정, 다운로드, 운영 상태 조회는 하지 않는다.

## 형식과 보장 범위

`schema: ybh-artifact-provenance/v1`, 새 기록의 `recordId`·`recordedAt`, `kind`, `assurance: file-integrity-only`, `rights: {status: unknown}`, `execution`, `parent`, `files`가 공통 필드다. `recordedAt`은 이번 기록 작성 시각이며 과거 생성·캡처 시각이 아니다.

| 종류 | 실행 정보 | 의미 |
| --- | --- | --- |
| `legacy-import` | `execution: null`, `parent: null` | 기존 자료 반입. 과거 runId·정확한 실행 시각·환경을 추정해서 채우지 않는다. |
| `execution-record` | runId, startedAt, endedAt, command, reportedResult | 실행자가 보고한 기록. `execution-evidence` 파일이 필수다. 결과는 passed/failed/unknown이며 검사기는 실행 사실·성공을 독립 인증하지 않는다. |
| `reuse` | 부모의 execution을 그대로 상속 | 새 recordId·기록 시각과 부모 경로·해시를 갖는다. 새 실행으로 계산하지 않는다. 실행 정보·파일 목록 변경은 거부한다. |

`files`는 저장소 상대 `path`, 소문자 SHA-256 `sha256`, `role`(input/output/reference/source-manifest/execution-evidence)을 갖는다. 같은 경로는 한 번만 기록한다. 재사용 부모는 해시 및 내용까지 재귀 검사하며 최대 16단계로 제한한다. 관련 파일이 바뀌면 기존 기록을 수정하지 말고 새 기록을 만들고 재검증한다.

필수 필드와 중첩 객체 필드는 고정하며 알 수 없는 추가 필드는 거부한다. 시각은 실제 달력에 존재하는 UTC ISO 시각이고 ID는 UUID 형태여야 한다. Windows 후행 점·공백·예약 장치명과 같은 파일의 대소문자 중복도 거부한다.

v1의 권리 상태는 항상 미확인이다. 파일 해시와 기존 manifest의 생성 도구 표기는 라이선스·저작권·출처 진위를 인증하지 않는다. 실행·픽셀 품질·실제 기기·runtimeReady를 파일 동일성에서 도출하지 않는다. 명령이나 로그를 담기 전에 비밀값·개인 경로·개인 정보를 수동 검토해야 한다. 검사기는 비밀값 자동 제거기가 아니다.

## 사용과 안전 경계

`node scripts/artifact-provenance.mjs --check docs/provenance/floor-v4-legacy.json`

성공 출력의 `status: valid`는 형식 및 현재 파일 해시 일치다. `execution: unknown` 또는 `operator-reported; not re-executed`, `rights: unknown`을 함께 읽는다. 실패는 비정상 종료로 보고된다.

기록 작성자는 [검사기](../scripts/artifact-provenance.mjs)의 `legacyRecord`·`fileRecord`·`validate`·`writeExclusive`를 사용할 수 있다. `writeExclusive`는 검사를 통과한 기록을 호출자가 선택한 새 경로에만 배타적으로 쓴다. 기존 경로 덮어쓰기는 실패한다. 출력 위치도 같은 저장소의 허용 디렉터리 아래로 제한하고 정션·심볼릭 링크를 거부한다. 작업자는 승인된 워크트리 내로 지정해야 한다. 실행 기록은 실제 실행 종료 후 별도로 작성하며, 테스트용 합성 자료를 실제 실험으로 등록하지 않는다.

검사 대상은 docs/assets/public/output/scripts/tests/src/server/shared 아래의 일반 파일이다. 절대 경로, 상위 경로 이동, 역슬래시·대체 스트림, 숨겨진 Git·첨부·환경 파일 및 심볼릭 링크·정션은 거부한다. 신뢰하지 않는 작업자가 동시에 파일을 교체할 수 있는 환경의 보안 경계로 사용하지 않는다.

## 기계적 변환의 격리 실행 (#379 진행 중)

[staging 실행기](../scripts/run-asset-stage.mjs)는 검토한 기존 Node 생성기를 새 `output/artifact-staging/run-UUID/work`에서 실행한다. 원본 입력은 별도 `inputs`에 배타 보존하며 출력 snapshot은 `outputs`와 파일 무결성 sidecar로 남긴다. 공개 자산을 자동 채택하지 않는다. 기존 generation/native/권리·시각 검토를 인증하지 않는 기계적 변환 기록이다. 같은 출력 바이트가 다시 나와도 실제 변환 실행의 새 UUID와 기존 자료 재사용을 구분한다.

첫 적용7개 recipe는 `office-v1`(정규화·패킹·gallery·기존 파일 검사), `pack-office-v1`, `runtime-catalog`, `full-catalog`, `mobile-webp`, `asset-gallery`, `verify-office-v1`이다. `yarn design:assets:prepare/pack/verify`도 이 격리 경로를 사용한다. 개별 등록 스크립트를 일반 checkout CWD에서 직접 실행하면 쓰기 전에 거절한다. `build-runtime-catalog`의 순수 projection은 import할 수 있지만 쓰기 함수는 같은 보호를 적용한다.

후속7개 `full-characters`, `full-rooms`, `server-rack`, `seated-back`, `contact-poses`, `contact-surfaces`, `action-cycles`를 포함해 첫 두 묶음은14개 recipe다. 기존 full-v3 관련 PNG/metadata 변환을 원래 입력 사본에서 실행하며 helper/import된 catalog producer도 같은 실행 context에 묶는다. 외부 native 경로나 선택 species를 argv로 추가하는 방식은 거절한다. full-characters/full-rooms는 원래 독립 변환 범위의 snapshot이며 다른 단계와 합친 완전한 catalog·시각 수용을 자동 보장하지 않는다. 기존 source.json의 `tool`/선택·보정 주석을 재계산한 출력은 원래 창작/모델 실행을 새로 증명하지 않는다.

예: `node scripts/run-asset-stage.mjs --root <현재-linked-worktree-절대경로> --recipe runtime-catalog`. CLI root는 실행기와 같은 worktree여야 한다. 먼저 선택 browser/tool source를 커밋한다. 고정 공개 경로를 갱신하려면 산출물을 직접 검토한 뒤 별도 명시 채택이 필요하며, 이 실행기는 채택/원본 삭제 기능을 제공하지 않는다. `full-catalog`는 입력 manifest를 work 안에서만 다시 만들고 원래 manifest는 보존한다.

실행 기록은 source commit·선택 source digest·명령 이름·실제 시각·Node/OS/architecture·관련 설치 package 버전/manifest/entry SHA·원본 입력 SHA를 묶는다. AssetPack 내부 sharp와 프로젝트 sharp도 구분한다. 패키지의 declaredLicense는 권리 승인이 아니다. 원래 작업 경로/전체 환경/원래 argv/자격 증명이나 raw child error를 기록하지 않는다. 반입 입력은 정해진 Git tracked 자산과 공개 코드/lock에 한정하며 현재 입력 bytes를 스냅샷한다. 브라우저/tool source의 clean 검증을 전체 자산 tree의 미수정 인증으로 확대하지 않는다.

입력/출력 각각 파일4096개·파일32MiB·총512MiB, child 명령120초·출력64KiB를 적용한다. 출력 크기 검사는 변환 종료 뒤의 검증이며 OS 디스크 quota가 아니다. 변환 실패/입력 변경/출력 경계 실패는 실패 report와 이미 만든 work/input을 보존하며 성공 sidecar를 만들지 않는다. 출력의 `same-bytes-as-input-snapshot/changed-from-input-snapshot/new-path`, `removedFromIsolatedWork`는 격리 work의 바이트 비교다. 동일 바이트를 썼는지/재사용했는지까지 독립 인증하지 않으며 원본 삭제를 뜻하지 않는다.

이 보호는 검토된 신뢰 생성기의 CWD·입력/출력·해시 경계이지 OS sandbox가 아니다. 악성 생성기의 다른 절대 경로 쓰기를 차단한다고 주장하지 않는다. 입력/출처 변경을 발견하면 `sourceCheck=changed`로 실패하고 보존됐다고 표시하지 않는다. symlink/junction·private/Windows 모호 경로를 거부하며 사용자/다른 세션 프로세스나 운영 서버/DB를 제어하지 않는다.

현재 실제 검증: runtime-catalog1출력, mobile-webp318 snapshot 항목, office-v1(검사 추가 전)632항목, full-catalog860항목이 새 UUID에서 실행·원본 대조·유효 sidecar를 통과했고 공개 채택은0이다. 이어 clean source `24e8235`의 office-v1 run `61060009-4b3e-4e2c-a619-ac44ed1d0ba2`는4단계 모두 exit0,633개 snapshot과58원본/56선택자산/112export/112atlas프레임/10페이지 검사를 기록했다. 원본 대조는 `matched-checked-inputs-at-end`, 공개 채택0이다. snapshot에는 변경 없는 기존 자료도 포함되므로 이를633/860개 새 창작 자산으로 세지 않는다. 원래89개 미해결 원본/proof와 권리 unknown, 아직 등록하지 않은 다른 생성/캡처 경로는 남아 있다. **전체 U008/U047 완료가 아니다.**

후속 source `cff4c47`에서는7개 모두 새 UUID 변환·최종 입력 대조·유효 sidecar를 통과했다. full-rooms와 full-characters는 각1261개, 나머지5개는 각1263개 출력 snapshot이며 변경 없는 기존 자료를 포함한다. 공개 채택0·권리 unknown·시각 미평가다. 실행별 입력은 Git tracked 자산2260개/약291MB를 포함해 기존 source metadata의 참조를 보존했다. 경계 검사는 private/credential 경로와 key 파일도 거절하며 현재 보존 원본을 변경하지 않는다.

추가로 source `f1e5c03`에서 standalone pack-office-v1(145항목)·asset-gallery(1항목)·verify-office-v1(1항목)도 각각 새 UUID·유효 sidecar·원본 입력 대조를 통과했다. [14개 recipe의 실행 요약](provenance/mechanical-transform-acceptance.json)은 각 source commit/input digest·실제 도구 metadata·시각/단계·snapshot 관계와 로컬 proof 문서 hash를 남긴 검증 이력이다. 원래 run은 ignored output에 보존하고 Git에는 대량 입력/출력을 복제하지 않는다. 이 요약은 각 실행 시 runner 검증과 문서 hash를 기록하며 모든 보존 산출물을 다시 해시 감사하거나 독립 실행한 결과가 아니다.

추가5개 `runtime-v1`, `pack-runtime-v1`, `contact-chairs`, `room-study-assets`, `mobile-waiting`를 포함해 당시19개 recipe였다. runtime-v1은 이전 생성기 내부의 패킹 spawn을 제거하고 실행기가 정규화→패킹→인덱스를 각각 별도 단계로 수행한다. 서로 다른 sharp/libvips를 한 프로세스에 섞지 않으며 각 단계의 종료/기한/실제 script hash를 기록한다. 별도 인덱스 단계는 pilot 페이지·cat/dog pivot을 보존하고 외부 atlas image 경로를 거절한다. standalone pack-runtime-v1은 atlas 패킹만 수행하며 완전한 인덱스 재계산은 runtime-v1 경로다.

[추가5개 실행 요약](provenance/mechanical-transform-acceptance-2.json)은 source `de21eb3`의 각각 새 UUID·유효 sidecar·최종 입력 대조를 기록한다. runtime-v1은3단계/12개 snapshot, pack-runtime-v1은10개, contact-chairs는1262개, room-study-assets는11개, mobile-waiting은37개 snapshot이다. 기존 파일도 포함되며 공개 채택0·시각 미평가·권리 unknown이다. HTML gallery의 상대 자산 참조를 확인할 때는 입력이 보존된 격리 work 트리를 사용한다. 단일 outputs HTML snapshot을 독립 배포용 자산 bundle로 해석하지 않는다.

## P0 실행 보고서와 읽기 전용 목록 (#167)

[기준 실행기](../scripts/verify-p0-baseline.mjs)는 실행마다 `output/p0/baseline-<runId>.json`을 만들고, 보고서와 잠금을 닫은 뒤 [보고서 연결기](../scripts/run-provenance.mjs)가 같은 이름의 `.provenance.json`에 보고서 SHA-256을 기록한다. 같은 보고서는 기존 기록을 재사용하고 바이트가 바뀌거나 연결 기록이 손상되면 덮어쓰지 않는다. 단계 결과와 출처 기록 성공은 각각 확인한다. 실행은 자체 보고이며 검증 범위는 파일 무결성이다. 로컬 경로가 포함될 수 있어 자동 공유하지 않는다.

`node scripts/provenance-inventory.mjs --check`는 [선택한 manifest 5개](../scripts/provenance-inventory.mjs)의 명시 참조와 legacy sidecar 6개를 읽는다. 누락·잘못된 경로·선언 해시 불일치·유효한 기록에 없는 파일은 실패한다. `native`·`sourceFile`·`proof`는 경로를 추측하지 않고 `unresolved-reference`로 집계한다. [현재 참조 매핑](provenance/current-source-reference-mapping.json)의 보존 사본 및 proof 확인과 [과거 목록](P0_REGRESSION_SCOPE.md)의 경로 판정을 구분한다. 목록 검사에는 반입·쓰기 기능이 없다.

목록 검사는 읽기 전후에 참조 파일과 manifest·sidecar의 단일 링크를 확인한다. 각 manifest의 경로와 SHA-256은 유효한 sidecar의 `source-manifest` 항목과 일치해야 한다. `references`는 경로 문자열 또는 `file` 경로가 있는 객체의 배열이며, 명시한 SHA-256은 소문자 16진수 64자리 문자열이어야 한다.

이 연결은 P0 실행 보고서에 한정된다. 아래 #164의 신규 반입 보류와 U009 합성 CI 소크·U021 출력에 대한 합의는 별도로 남는다.

## 앞선 첫 형식 적용과 미완료의 이력

[기존 floor-v4 반입 기록](provenance/floor-v4-legacy.json)은 원본 [manifest](../assets/design-source/floor-v4/manifest.json), 후보 이미지·프롬프트·참조의 현재 바이트를 묶는다. 원본에 기재된 해시와 현재 바이트를 반입 시 대조했다. 원본 manifest와 이미지는 변경하지 않았다. 원본의 `runtimeReady: false` 및 후보 보정 필요 상태를 유지하며 생성 재실행·시각 QA를 수행했다는 뜻이 아니다.

이 적용은 U008의 첫 형식·검사기·기존 자료 한 묶음이다. 전체 과거 캡처 이관, 각 생성/내보내기 경로의 자동 기록, 권리 근거 조사, 실제 생성 실행의 환경·버전 수집은 남아 있다. U008 전체 완료로 표시하지 않는다.

검사기 테스트: `node --test scripts/artifact-provenance.test.mjs`. 합성 execution-record는 형식 검사 테스트이며 실제 도구 실행 결과가 아니다.

## 실행별 캡처 staging API의 첫 구현

[캡처 staging API](../scripts/capture-staging.mjs)의 captureToStaging(root, metadata, producer, {runId, signal})는 승인된 워크트리의 output/capture-staging/run-UUID에만 새 실행을 할당한다. 같은 UUID는 배타적 mkdir로 거부하며, 기존 output/playwright/contact-surfaces와 원본·공개 에셋을 이동·교체·삭제하지 않는다. 이 API는 브라우저·명령·모델·업로드를 스스로 실행하지 않는다. 신뢰한 producer가 writeOutput(상대 이름, Buffer/Uint8Array)로 출력하고 true를 반환해야 완료 후보가 된다.

metadata는 fixtureId, synthetic, sourceCommit(미확인이면 unknown), invocation 배열, browser{name,version}, viewport{width,height,deviceScaleFactor}, inputs(허용된 저장소 상대 파일 경로)다. Node/platform/arch는 API가 수집하고 commit·browser·viewport·명령은 호출자 보고 값이다. 명령 문자열은 실행하지 않는다. 실행 전 입력 바이트를 inputs/에 복사하고 출력은 outputs/ 아래에 wx로 쓴다. 입력 파일당 16 MiB/합계 64 MiB, 출력 파일당 32 MiB/최대 256개·합계 256 MiB를 제한한다. 원본 위치·해시와 보관본 위치를 기록하되 sidecar는 보관본을 참조하므로 이후 checkout이 바뀌어도 과거 실행을 현재 입력으로 오인하지 않는다.

새 파일명도 중복·대소문자 별칭·상위 이동·Windows 예약명·링크 경로이면 거부한다. producer가 쓰기 예외를 잡아도 해당 실행은 실패한다. producer 종료 후에는 writeOutput이 닫히며, true·출력 1개 이상·입력 원본/보관본/출력/요청 기록의 해시 불변을 확인한 뒤 닫힌 capture-report.json을 배타적으로 쓴다. 그 뒤에만 공통 v1 execution-record sidecar를 배타적으로 생성하고 status: recorded를 반환한다. 권리는 unknown, 보장은 file-integrity-only, 의미/픽셀 검증은 항상 not-evaluated다. synthetic 파일을 실제 이미지/브라우저 시험으로 계산하지 않는다.

예외·불완전 반환·빈 결과·취소·파일 변경이면 실패/취소 보고서와 부분 파일을 보존하고 성공 sidecar는 만들지 않는다. signal 취소는 협조적이며 임의 프로세스를 종료하지 않는다. report나 sidecar 생성 실패/충돌은 예외로 반환하고 기존 파일을 덮어쓰지 않는다. 보고서의 captureStatus가 completed여도 sidecar 생성 실패일 수 있으므로 API 성공과 유효 sidecar를 함께 확인한다. 새 실행을 자동 정리·자동 재시도하지 않는다.

이것은 trusted callback용 파일 기록 API이며 JS sandbox·비밀값 자동 제거기가 아니다. 직접 fs를 쓰는 callback이나 동시 비신뢰 파일 교체는 보호 범위 밖이다. 입력·명령·메타데이터의 비밀값은 호출 전에 검토한다. 기존 capture-contact-surfaces.js는 고정 파일 쓰기를 제거하고 staged writer를 요구한다. 인자 없는 직접 run-code 호출은 파일/브라우저 접근 전에 명시적으로 거부된다. 호스트 연결과 기존 Playwright CLI 경유는 아래 절을 따른다. 전체 생성/내보내기 자동 기록·실제 Office 장면 수용·권리 조사는 미완료다.

합성 임시 파일 검사: node --test scripts/capture-staging.test.mjs scripts/artifact-provenance.test.mjs. 기존 고정 출력 sentinel·원본 보존, 완료 후 sidecar·새 실행 구분, 손상/경로 경계·미완료·취소·최종화 충돌을 검사하며 실제 캡처·공개 에셋 교체·외부 모델 호출은 하지 않는다.

## 기존 contact 캡처의 staging 연결

[캡처 함수](../scripts/capture-contact-surfaces.js) → [호스트 연결](../scripts/contact-capture.mjs) → [CLI 진입점](../scripts/run-contact-capture.mjs)으로 실행한다. 함수는 screenshot에 path를 넘기지 않고 PNG 바이트만 반환받아 writeOutput으로 전달한다. 기존 output/playwright/contact-surfaces 자료를 덮어쓰지 않는다. 방·작업점 식별자는 경로용 토큰으로 제한하고 보고서는 허용된 actor/geometry/phase 필드와 고정 오류 코드만 기록한다. 원문 오류·추가 필드·임시 쓰기 capability는 보고서에 복사하지 않는다. 이는 전체 자동 비밀값 제거를 보장하지 않는다.

호스트는 명시적 http://127.0.0.1:port fixture만 받으며 4310/4311·외부 주소를 거부한다. GET /__probe/capture-identity가 kind:ybh-contact-capture-fixture/v1, synthetic:true, 요청한 id를 반환해야 CLI 실행을 허용한다. 식별 요청은 redirect를 따르지 않는다. 캡처 context는 service worker와 다른 origin의 요청을 차단하고 scenario 요청의 redirect도 따르지 않는다. 기존 합성 서버가 이 식별 계약을 제공하지 않으면 안전하게 실패하며 운영 서버에 endpoint를 추가하지 않는다.

CLI VM에는 파일 모듈을 직접 불러올 수 있다고 가정하지 않는다. 호스트가 새 임시 loopback 수신기를 열고, 토큰·Host·Origin·메서드·PNG 헤더/크기·허용 파일명 검사를 거쳐 실행별 staging에만 쓴다. 쓰기와 참조된 방/직원/단계 이미지가 일치해야 완료한다. producer가 끝나면 이 수신기는 닫는다. CLI의 exit 0만으로 성공을 판단하지 않고 구조화된 결과·report·유효 sidecar를 함께 확인한다.

CLI 예: node scripts/run-contact-capture.mjs --root <승인된-linked-worktree> --base http://127.0.0.1:<fixture-port> --fixture <fixture-id> --cli <기존-playwright-cli.js> [--commit <SHA>]. root/base/id/CLI는 명시해야 하며 설치나 다운로드는 하지 않는다. sourceCommit은 호출자가 보고한 값이며 없으면 unknown이다. 실행기는 매번 새 UUID CLI 세션을 만들고 open/snapshot/run-code/close를 같은 세션에만 보낸다. 취소된 signal은 정리 close에 재사용하지 않는다. open 응답 유실도 자기 세션만 정리하고, close 실패는 cleanup:unconfirmed와 자기 세션 ID를 보고한다. 기존 세션·프로세스 목록을 검색/종료하거나 실패를 숨겨 재시도하지 않는다. 세션 ID는 보존된 request의 invocation에도 남긴다.

실패·취소·중복 이름·잘못된 경로·page/context 오류는 부분 PNG와 실패 보고서를 보존한다. 재개는 새 run으로 수행하며 이전 실행을 덮어쓰지 않는다. [최소 HTML fixture](../scripts/fixtures/contact-capture-fixture.mjs)는 이 연결만 검사하는 별도 loopback 표면이며 실제 Office 기하·가구·이미지 품질 기준이 아니다. 이 fixture에서 기존 CLI/실제 Chromium을 거친 PNG 5개와 상세 보고서·sidecar 연결 및 기존 출력 sentinel 보존을 확인했다. 방/직원/단계 조합과 실패·경로·인증·취소·정리 실패는 합성 페이지/실행기로 별도 검사한다. 기존 이력의 12방·50작업/대기 위치·35추가 단계 재현과 현재 제품 시각 수용, 다른 플랫폼·권리·전체 경로 이관은 미완료다.

관련 전체 검사: node --test scripts/contact-capture.test.mjs scripts/capture-staging.test.mjs scripts/artifact-provenance.test.mjs. 테스트의 고의적 예외·실패는 실제 저장장애/실제 CLI 장애와 구분하고 임시 파일을 보존한다.

최소 HTML fixture의 unsafeStation 옵션은 시험용 잘못된 작업점 경로를 공급한다. 정상 경로와 이 음수 경로는 실제 CLI의 성공·부분 기록·실패 후 새 run 복구를 검증하는 용도이며 실제 Office 장애를 재현한 것으로 계산하지 않는다.

## 실제 Office 합성 fixture 식별 연결

[library-runtime fixture](../scripts/library-runtime-probe.ts)의 createLibraryRuntimeFixture({port,distRoot})는 실제 빌드 UI·HTTP/SSE 처리기를 사용하지만 수집기·Office DB·사용자 세션 파일을 열지 않는다. 기본 생성 함수는 임시 포트 0을 사용하고 4310/4311·특권/잘못된 포트를 거부한다. import만으로 서버가 시작되지 않으며 close는 자기 서버/클라이언트에만 적용된다. 기존 고정 output/library-runtime/fixture.json은 쓰지 않고 CLI stdout과 식별 endpoint로 id/base를 제공한다. 기존 파일 소비자는 새 출력 계약으로 명시적으로 전환해야 한다.

GET /__probe/capture-identity는 surface:office-built-ui, scenarioProtocol:contact-room/v1, synthetic:true, id와 src/rooms.ts의 공식 12개 방 ID를 선언한다. control endpoint는 올바른 loopback Host·Origin·GET을 확인하고, 알 수 없는 contact-room은 상태를 바꾸지 않고 거부한다. 이는 공개 운영 API가 아니며 운영 서버에 식별 경로를 추가하지 않았다. fixture의 표면 선언은 빌드/권리의 독립 인증이 아니다.

캡처 CLI는 --surface office-built-ui, --rooms JSON배열, --phases on/off, --fixture-inputs JSON배열을 추가로 받는다. 예: --rooms '["reading"]' --phases off --fixture-inputs '["scripts/library-runtime-probe.ts"]'. 쉘에서는 JSON 값을 한 인자로 인용한다. 요청한 방/단계 범위는 요청 invocation과 상세 보고서에 남고, 식별 응답은 허용 필드만 fixture-identity.json으로 해시 보존한다. fixture 입력 파일은 공통 경로·원본 복사 검사에 포함되며 private 경로·중복·누락은 허용하지 않는다. 표면/시나리오/선언 방이 맞지 않으면 브라우저를 실행하지 않는다.

실제 기존 Playwright CLI와 이 합성 Office fixture에서 자료실 4위치·단계 제외의 연결을 확인했다. 방 이미지 1개와 위치 이미지 4개, 식별/상세 보고서를 새 staging에 기록하고, sidecar 해시와 기존 출력 sentinel 보존·소유 세션/서버 종료를 확인했다. 전용 HTML 모형 검증과 구분되는 실제 Office renderer 연결 시험이지만 전체 시각 수용은 아니다. 기존 dist를 읽었으며 현재 빌드와 sourceCommit의 동일성을 자동 인증하지 않는다. 전체 12방·모든 동작 단계·다른 플랫폼·변경 전후 시각 비교·전체 생성/자료 이관·권리는 미완료다.

관련 계약 시험: node node_modules/tsx/dist/cli.mjs --test tests/office-contact-fixture.test.ts. 캡처 연결/출처 관련 mjs 시험과 함께 실행한다. Host 시험은 Fetch가 헤더를 정규화할 수 있어 실제 node:http 요청을 사용한다. 모든 자료는 합성이고 기존 원본·고정 출력은 보존한다.
## 모바일 아이콘의 독립 staging 내보내기

`node node_modules/tsx/dist/cli.mjs scripts/export-mobile-icons.tsx --staging --root <기존-격리-출력-root> [--source-commit <보고된-SHA>]`만 지원한다. 인자 없는 과거 명령과 임의 출력 인자는 실패하며, 고정 `public/office-assets/mobile-v1/icons` 쓰기는 비활성화했다. import만으로 파일을 만들지 않는다. sourceCommit 기본값은 unknown이며 호출자가 보고한 값이지 실행·빌드 동일성 인증이 아니다.

각 실행은 지정한 root의 `output/icon-staging/run-UUID`를 배타적으로 만들고 `inputs`, `outputs`, request, export-report와 완료 시 provenance를 보존한다. SVG 16개는 24×24·stroke 1.8·aria-hidden 설정의 고정 이름으로만 생성한다. 출력은 모두 wx 쓰기이며 기존 실행·공개 파일·라이선스·sidecar를 교체하거나 삭제하지 않는다. SVG 검사는 고정된 신뢰 렌더러의 구조 계약 검사이며 임의 SVG를 안전하게 수입하는 sanitizer가 아니다. 실제 아이콘 시각·접근성 수용은 별도다.

설치된 Lucide/React/React DOM/tsx의 package.json·LICENSE와 선택한 코드 파일, 내보내기 코드, 원본 package.json·yarn.lock의 바이트를 검사·해시한 뒤 새 입력 경로에 보존한다. root 파일과 node_modules 경로는 공통 localFile의 입력 허용 범위 밖이므로 아이콘 전용 고정 목록으로만 읽고, 보존된 사본은 기존 허용된 output 경로에서 v1 검사한다. 공통 경로 허용 목록이나 캡처 API를 확장하지 않는다. 선택한 설치 파일의 증거이며 전체 전이 의존성·패키지 배포본의 진위·완전한 재현성 인증이 아니다. 설치 버전은 request에 기록하고 원본 lockfile도 함께 보존하되 lockfile에 맞춰 재설치하거나 자동 변경하지 않는다.

라이선스 원문은 줄바꿈까지 그대로 출력·보존한다. 현재 설치본과 기존 공개 LICENSE는 LF 정규화 내용은 같으나 바이트는 다르므로 각각의 해시를 구분한다. package의 라이선스 표기는 근거이며 권리 판정이 아니다. 모든 v1 sidecar와 manifest의 rights는 unknown이다. 생성기는 Lucide/React 내보내기로 기록하며 기존 혼합 catalog의 built-in image_gen 표기를 아이콘 생성 근거로 복사하지 않는다. 기존 공개 catalog는 변경하지 않는다.

정상 실행은 16 SVG, LICENSE, icon-manifest와 입력·request·report 해시가 모두 확인된 뒤에만 execution-record sidecar를 만들고 status:recorded를 반환한다. 실패·취소는 부분 출력과 고정 실패 코드를 남기고 성공 sidecar를 만들지 않는다. 입력·보존본 변조도 실패한다. report의 completed는 렌더/파일 검사의 완료이며 API의 recorded와 유효 sidecar가 확인돼야 전체 기록 완료다. 보고서/sidecar 충돌·기록 실패는 덮어쓰지 않고 오류와 안전한 run 식별자를 반환한다. 입력 누락·잘못된 메타데이터·사전 취소는 생성 전 거부된다. 아카이브 도중 저장 실패 등은 기록 자체가 불가능할 수 있으므로 남은 폴더를 보존·조사하고 자동 정리/재시도하지 않는다. renderer는 신뢰 코드이며 같은 사용자 권한의 임의 파일 쓰기를 격리하는 sandbox가 아니다.

합성 회귀는 임시 루트에서 기존 SVG/LICENSE/sidecar sentinel, 실패·취소·과대/활성 SVG·입력/보존본 변조·run/출력/최종화 충돌·경로 이탈을 검사한다. 실제 설치 렌더러 연결 테스트도 임시 출력 루트만 사용하고 공개 파일은 전후 해시로 보존을 확인한다. `node --test scripts/icon-export-staging.test.mjs scripts/artifact-provenance.test.mjs` 및 `node node_modules/tsx/dist/cli.mjs --test tests/icon-export.test.ts`로 실행한다. 공개 에셋 반영·기존 자료 전체 이관·권리 인증·모든 export 경로 연결은 미완료다. prepare-mobile-assets/document-mobile-assets/verify-mobile-pack는 기존 공개/문서 파일 쓰기와 일부 삭제가 있으므로 이 격리 시험에 연쇄 실행하지 않는다.
## runtime-v1 원본 묶음의 제한적 legacy 반입

[legacy 기록](provenance/runtime-v1-legacy.json)은 `assets/design-source/runtime-v1/manifest.json`의 명시적 참조 한 묶음만 대상으로 한다. manifest 1개, 고양이·개 idle-se 원본 PNG 2개, 프롬프트 2개, 공유 참조 PNG 2개의 현재 바이트 해시를 기록한다. 선언된 원본/참조 SHA256과 실제 파일을 대조했고 두 원본의 PNG 크기 1254×1254 및 alpha 메타데이터도 현재 파일에서 확인했다. 새 sidecar만 배타적으로 추가했으며 원본·기존 sidecar·공개 catalog/에셋은 수정하지 않았다.

기록은 legacy-import / file-integrity-only / execution:null / parent:null / rights:unknown이다. recordedAt은 이번 반입 시각이며 이미지 생성·과거 실행 시각이 아니다. 프롬프트 파일과 manifest의 내용은 보존된 자료이지 실제 모델 실행이나 권리 인증이 아니다. `/artifacts/0/sourceFile`, `/artifacts/1/sourceFile`의 exec-*.png 이름은 검증된 저장소 상대 원본 경로가 아니어서 unknown으로 남겼다. 이 이름을 추정해 사용자 폴더·Temp·외부 저장소에서 찾지 않았다.

동일 참조가 두 artifact에 반복되므로 파일 경로별로 중복 제거해 7개를 기록한다. 이 묶음은 기존 floor-v4 반입 및 미병합 #167의 mobile-v1 반입과 겹치는 파일이 없음을 확인했다. 참조된 rabbit 원본의 전체 상위 계보나 다른 manifest를 확장 조사하지 않았다. 기존 파일 경계·배타적 쓰기·해시/변조 검증은 공통 artifact-provenance 검사와 합성 회귀를 사용한다. 원본을 바꾸면 검사는 실패해야 하며 기존 sidecar를 자동 재생성해서 통과시키지 않는다.

전체 자료 이관·sourceFile 원본 두 개의 위치/과거 실행·권리·시각/실제 런타임 수용은 미완료다. #167에 보존된 과거 inventory snapshot은 이 후속 sidecar를 반영하지 않으므로 해당 inventory를 다음에 갱신할 때 knownSidecars와 목록을 함께 재검토해야 한다. 이 반입은 #167의 통합 수용 gate를 충족시키거나 이슈 전체를 닫는 근거가 아니다.

## full-v3 bounded legacy import

[The legacy sidecar](provenance/full-v3-legacy.json) records 108 unique existing files from `assets/design-source/full-v3/manifest.json`: the manifest, sources, prompts and explicit references. [The import audit](provenance/full-v3-import-audit.json) preserves all 176 reference occurrences (148 present and 28 unresolved native filenames), with 109 declared SHA256 checks and zero missing repository paths. All 39 records were inspected, including two not selected by the manifest; selected does not certify visual acceptance. Original bytes and existing sidecars were preserved.

This is legacy-import / file-integrity-only with execution:null, parent:null and rights:unknown. recordedAt is import time. Manifest tool labels, prompt text and normalization claims are historical statements, not verified execution or rights evidence. No explicit license path is declared; no license or native file location was inferred. Public reference files are hashed only, not replaced. The 28 native basenames remain unresolved; no user folders, Temp locations or external services were searched.

The audit is a bounded report, not a new provenance schema or proof of whole-repository migration. Existing inventory snapshots remain unchanged and do not yet include this sidecar. Full migration, licensing, historical execution, all capture/export coverage and U009/U011 acceptance remain incomplete. Validate with `node scripts/artifact-provenance.mjs --check docs/provenance/full-v3-legacy.json` and the existing provenance fixture tests.

## root design-source bounded legacy import

[The root legacy sidecar](provenance/root-design-source-legacy.json) records 120 unique existing files referenced explicitly by `assets/design-source/manifest.json`, including the manifest, sources, prompts and references. [The audit](provenance/root-design-source-import-audit.json) covers 58 artifact records and 253 reference occurrences: 195 present repository paths, 58 unresolved sourceFile basenames, zero missing declared repository paths and 137 matching declared SHA256 values. Repeated references are not distinct migrated originals. The root manifest is one bounded input, not a crawl of the design-source directory.

Original files, public references and existing sidecars are byte-preserved. This is legacy-import / file-integrity-only / execution:null / parent:null / rights:unknown; recordedAt is import time. No explicit license path exists in the manifest and no license, rights, sourceFile location or historical generation was inferred. Historical visualReview, transparency and geometry metadata are retained in the unchanged manifest, not certified by this hash import. No user folders, external models or operational servers were accessed.

Existing inventory snapshots are preserved and do not yet include this sidecar. Whole-repository migration, unresolved original locations, execution and rights evidence, complete capture/export and U009/U011 acceptance remain incomplete. Validate with `node scripts/artifact-provenance.mjs --check docs/provenance/root-design-source-legacy.json` and the existing provenance fixture tests.

## floor-v4 existing review export supplement

[The supplemental legacy record](provenance/floor-v4-reviews-legacy.json) hashes the existing manifest and 26 review PNG exports explicitly declared by its 13 asset records. The earlier floor-v4 legacy record and every original/export remain unchanged; no export was regenerated. [The audit](provenance/floor-v4-reviews-import-audit.json) includes exact paths, all 26 matching declared hashes, zero missing files and a bounded before/after inventory. These outputs have output roles because the historical manifest lists them as exports; execution remains unknown.

Across the five selected manifests there are 555 repeated reference occurrences: 466 present paths and 89 unresolved references. Before this supplement 75 present occurrences lacked a main-branch sidecar; afterwards 49 remain, all in mobile-v1. That mobile record is preserved in Draft PR #167 and has not been merged; this supplement does not duplicate it or waive its gates. Root, full-v3, runtime and floor-v4 now have zero uncovered present occurrences within this bounded inventory, which does not prove whole-repository coverage. The 89 unknown original/proof references remain unresolved.

The new record is legacy-import / file-integrity-only / execution:null / parent:null / rights:unknown. Import time is not creation time. No explicit license path is declared and none was inferred. Runtime readiness, visual acceptance, alpha/geometry claims, historical execution and licensing are not certified. Whole U008 migration/automatic trace and U009/U011 acceptance remain incomplete. Check the sidecar with `node scripts/artifact-provenance.mjs --check docs/provenance/floor-v4-reviews-legacy.json` and run the existing provenance tests.

## independent mobile-v1 legacy extraction

[The mobile-v1 record](provenance/mobile-v1-legacy.json) is copied byte-for-byte from original commit `32a609069f3a661eaeb38885cd8afc73de73ad5b`, preserved in Draft PR #167. It retains recordId `3ddbe3ea-db5c-4578-b8ad-1f7378e1ea20` and recordedAt `2026-11-01T06:46:43.661Z`; extracting it does not create another execution or import event. Its SHA256 is `61c8a9b09e5c843a0541e7cb867cf11c0eb32ae6c0898e5eaee91c7748e006ef`. [The audit](provenance/mobile-v1-import-audit.json) records history, exact references and bounded inventory.

The sidecar contains 50 existing files: manifest, 23 originals, 23 prompts, two references and one catalog. The manifest has 49 resolvable path occurrences with 23 matching declared hashes, plus one unresolved proof reference. The root proof HTML is outside the allowed provenance directories and was not imported or searched elsewhere. The catalog bytes are hashed; catalog-internal outputs and runtimeIntegrated claims are not expanded or verified. Original files, public assets and all existing records remain unchanged.

The record remains legacy-import / file-integrity-only / execution:null / parent:null / rights:unknown. Manifest tool labels and past usage claims do not prove generation or rights. No explicit license path was declared or inferred. Across only the five selected manifests, uncovered present occurrences now reach zero: 555 references = 466 present plus 89 still unresolved. This is file coverage within that bounded set, not whole-repository migration, original recovery, licensing or execution certification. Earlier audit/inventory reports are preserved historical snapshots.

PR #167 remains untouched and Draft; its full U009 gates still apply. Identical sidecar content avoids divergent import identities. Future main synchronization must reconcile documentation/registry additions without dropping either history. Whole U008 automatic trace, catalog expansion, historical execution/rights and U009/U011 acceptance remain incomplete. Validate with `node scripts/artifact-provenance.mjs --check docs/provenance/mobile-v1-legacy.json` and existing provenance tests.

## unresolved reference classification

[The read-only classification audit](provenance/unresolved-reference-audit.json) distinguishes the 89 unresolved references in five selected manifests: sourceFile 60, native 28 and proof 1, with 89 unique basenames and no duplicates. A basename comparison against 3,502 tracked paths found no native match for the 88 exec PNG names. Searching 1,213 tracked text files, including the large proposal HTML by streaming, found no additional native evidence beyond manifest mentions. No user folders, attachments, external caches or services were searched. This bounded result does not establish absence elsewhere.

All 88 associated repository source copies still match their declared SHA256 values. Their existence does not establish byte identity with unavailable native originals. The origin directories are not declared, so expected absolute locations remain unknown. No placeholder files were created and no originals were moved or renamed.

The proof basename resolves to existing root `mobile-proof.html`, a source entry referencing `src/mobile-proof/main.tsx`. It was read and hashed, not executed. Worktree SHA256 is `a27949127d828bc60b50b25e3fcffa690f9eac3de07935655be83911ff830122`; Git blob SHA256 is `d9f81d38e06c7f8ef9f48fe3bfa15269a1b300fc3591e96da69caa33567679d5`. Raw bytes differ by CRLF/LF and match only after that explicitly separate normalization. Neither hash proves the historical proof execution. The root HTML remains outside the provenance allowlist; no contract expansion or file copy was performed, and parser-level unresolved count remains 89.

Recovering the 88 originals requires a concrete source location supplied or explicitly authorized by the user. Recording root HTML in a sidecar requires a separately designed contract decision; this audit does not change the allowlist. Rights and historical execution require independent evidence. Whole U008/U009/U011 acceptance and #167 Draft gates remain incomplete.

## 기능 검증과 후속 장시간 시험의 기록 분리

관찰 기능의 회귀·타입·통합 검증과 시험 장치의 순수 모델·실제 OS 안전성·장시간 수용은 각각 다른 실행 범위로 기록한다. 구체적인 결과와 미실행 항목은 [검증 상태 기록](READING_CURRENT_AND_HISTORY.md#재개-후-검증-상태와-기능-작업의-순서)에서 확인한다. 같은 결과의 재인용에 새 실행 시각을 부여하거나 실행별 수치를 합산하지 않는다. 기존 sidecar·과거 검증·중단 증거는 보존한다.

## 파일 검증·production 격리 후속 (#379)

추가6개 production-v2·verify-runtime-v1·verify-production-v2·verify-floor-v4·verify-full-v3·verify-mobile-v1을 포함해 등록 recipe는25개다. runtime-v1은 현재 정규화→패킹→인덱스→파일 검증4단계다. 새7회 실행은 각각 새 UUID·입력 대조·유효 sidecar를 통과했으며 [실행 요약](provenance/mechanical-transform-acceptance-3.json)에 source a5d7823/0dc8026과 도구/단계/해시를 보존했다. 앞선14+5 요약은 당시 실행으로 유지한다. 최초 verify-mobile-v1 실패 run b6cc6221도 성공 sidecar 없이 보존했다. Windows CRLF 체크아웃 SVG16개가 카탈로그의 LF 해시와 달랐으며, 새 격리 단계는 CRLF→LF만으로 기록 SHA가 정확히 일치할 때만 사본을 변환한다. 다른 바이트 변경은 거절하고 원래 체크아웃 입력은 보존한다. 최종 run34805267은2단계/19개 snapshot으로 통과했다.

검증 보고서는 현재 시각·파일/hash 검사만 기록하며 과거 육안 검토를 새 검토로 표시하지 않는다. floor runtimeReady:false·원본 nativeIdentity:unverified·시각 미평가·권리 unknown을 유지한다. 공개 채택/원본 삭제는0이다. Manifest의 명시 참조만 허용 경로/파일 상한 안에서 반입하고 호출 간 입력 목록을 공유·누적하지 않는다.

[88개 원본 basename의 로컬 Git 조사](provenance/native-source-history-audit.json)는 428개 refs/889개 reachable commit에서 정확 경로 이름 일치0·오류0을 기록한다. shallow/promisor는 확인 범위에서 false이며 조회는60초/32MiB로 제한했다. reflog·unreachable·삭제 refs·다른 사용자 폴더/Temp/첨부는 탐색하지 않았다. 원본 부재·창작 실행·권리 증명이 아니며 원본 위치 질문과 미등록 legacy 경로는 계속 미확인이다.

## #393 모바일회전캡처

현재 문서에 연결된 `scripts/verify-mobile-runtime-rotation.js` 한 개를 `scripts/run-mobile-runtime-capture.mjs` → `scripts/mobile-runtime-capture.mjs` → 기존 `captureToStaging`으로 이관했다. `yarn build` 후 `node scripts/run-mobile-runtime-capture.mjs --root . --cli <existing-playwright-cli.js>`를 등록된 linked checkout에서 실행한다. 직접 레거시 호출은 page 접근과 쓰기 전에 거절한다. 다른 verifier를 일괄 차단하거나 이미 이관한 것으로 표시하지 않는다.

읽기 inventory에서 `verify-mobile-runtime.js`, `verify-mobile-runtime-errors.js`, `verify-mobile-assets.js`, `verify-mobile-layout-fix.js`, `verify-mobile-waiting.js`의 고정 문서 캡처와 `render-room-studies.mjs`, `render-room-studies-v2.mjs`, `verify-room-studies-v2.mjs`, `verify-contact-loading.mjs`, `verify-layout-phase1.mjs`, `verify-office-interactions.mjs`, `verify-office-proposal.mjs`, `verify-room-ergonomics.mjs`의 브라우저/이미지·JSON 경로를 확인했다. 특히 `verify-room-studies-v2.mjs`는 PNG/JSON 파일 검사 뒤 Chromium과 HTML 평가를 실행하므로 순수 파일 QA로 분류하지 않는다. 이들은 이번 실행 대상이 아니고 원본과 과거 산출물을 보존한다. 이 제한된 목록은 저장소 전체 export census가 아니다.

새 adapter는 외부 base/identity/token 입력을 받지 않는다. 직접 만든 IPC 자식의 고유 nonce와 토큰, loopback 임의 포트(4310/4311 거절), 합성 memory Store, modelCalls=0을 대조한다. fixture import는 listen/DB/환경 쓰기를 하지 않으며 호출마다 상태가 독립적이다. 브라우저는 Playwright CLI의 고유 세션·새 touch/DPR2 context만 사용하고 service worker와 다른 origin 요청을 차단한다. 회전/선택 유지·30명 목록 페이지와 포커스·최대 확대 라벨·화면 밖 redraw 중지의 기존 네 조건을 유지한다.

PNG는 경로 없는 screenshot에서 최대16MiB의 토큰 한정 출력 채널로 보내며 이름·PNG 헤더·폭/높이를 제한한다. 이는 신뢰한 producer의 입력 제한이지 악성 PNG decoder 격리나 이미지 내용 검증이 아니다. JSON은 고정 schema/허용 값과 실패 코드만 기록한다. CLI 출력512KiB·fixture 출력256KiB를 제한하고 원문 오류/일시 capability를 로그에 보관하지 않는다. 실패 시 새 실행의 부분 파일과 고정 report를 보존하며 성공 sidecar를 만들지 않는다. 자체 fixture/CLI를 정리하고 정리 미확인도 실패로 남긴다.

실행마다 선택 소스·프로젝트 설정·현재 JS/CSS 및 worker 빌드를 별도 입력 구역으로 복사하고 SHA를 보존한다. 빌드 sourceCommit/inputDigest와 현재 파일 지문 및 종료 시 선택 파일을 대조한다. CLI 버전·선택 entry/package SHA와 Node/플랫폼/아키텍처는 설치/실행 환경 메타데이터다. 전체 패키지 인증, 전체 의존성·에셋 원본 보존, 비협력 프로세스와의 원자적 잠금 또는 완전한 환경 재현을 주장하지 않는다. sidecar는 file-integrity-only이며 권리 unknown, 의미/시각 수용은 별도다. 기존 docs/public 이미지·과거 run은 변경하지 않고 실제 기기/운영/모델 수용이나 전체 U008 완료로 확대하지 않는다.

#393 수용 기록: committed source `93fc23a91d9db0ebc70e35baea22c3338d6a906f`와 일치하는 빌드에서 Playwright CLI0.1.25/Chromium157.0.8103.80으로 네 조건을 확인했다. run607965ef-e479-4ec5-b9c8-7ad9af1cb4e6의 PNG1688×13848(1,183,885bytes)와 허용 JSON, valid/file-integrity-only sidecar64개 파일은 해당 worktree의 `output/capture-staging`에 보존한다. CLI 환경은 builder metadata 및 선택 CLI entry/package SHA로 구분하며 전체 설치 인증을 주장하지 않는다. 기존 문서 PNG/public과 실패 run을 보존했다. 원문 예외 대신 고정 step/failureKind와 소유 합성 화면의 허용 숫자/enum만 남긴다.

낡은 canvas ready/animated/draw-count 및 옛 DOM label selector는 현재 공통 Office에 없다. 실제 캔버스를 화면에 넣고 현재 layout/actors를 확인한 뒤 실제 clearRect의 양성 증가→화면 밖0을 비교한다. 현재 이름·장소 DOM label의 비어 있지 않은 개수와 scene bounds, 실제 그린 overlay의 canvas bounds 및 camera/label 충돌을300%에서 확인한다. 소유 context의 계측은 복구 후 종료한다. 빌드와 source fingerprint가 모두 clean이어야 하며 테스트용 synthetic buildRoot도 이를 우회하지 못한다. 실제 CLI는 현재 checkout의 dist만 사용한다. 정리는 exit0에 더해 fixture TCP listener 거절과 생성한 이름 하나의 CLI registry/socket 비연결을 확인한다. 전역 list/다른 session 열거·시작·종료는 하지 않는다. 설치 CLI 내부 metadata helper가 바뀌거나 정리가 미확인이면 성공을 거절한다.

최종 #393 수용 갱신: cleanup exit-code 확인을 보완한 committed source `a14bf53b74883a976e2c5d995a0a6108f03ca317`의 run `a023b68d-89d3-46dd-addb-632731f8cccb`가 네 조건/errors[]·PNG1,236,606bytes·유효 sidecar64파일을 통과했다. 소유 fixture58753의 정상 자식 종료/TCP 거절과 해당 이름의 CLI 연결 종료를 확인했다. source/clean/inputDigest·선택27개 SHA 사후 대조도 일치했다. 앞선 성공과 실패3개는 그대로 보존한다. 로컬 전체1832개/관련7개/원격18개·타입/빌드와 해당 PR head에 연결된 CI 성공(8분57초) 후 PR #398을 main `20a92bc`로 머지했다. 이는 관찰된 정리 신호이며 모든 OS 자손 프로세스의 독립 census나 실기기 수용 인증은 아니다.

## #399 room-studies 캡처와 갤러리 QA

`run-room-capture.mjs --root <linked-worktree> --cli <existing-playwright-cli.js> --case render-v1|render-v2|verify-v2`는 `node --import tsx`로 실행한다. 세 구형 `.mjs` 진입점은 고정 docs 쓰기/브라우저 시작 전에 이 대체 명령을 안내하고 거절한다. root stage core와 기존 PNG/public/과거 run은 변경하지 않는다. 다른 capture/export 전체의 이관으로 확대하지 않는다.

render-v1은24PNG+overview와 layout/verification/review-manifest/review-board, render-v2는36PNG+overview와 layout/geometry/render-check/review-manifest/review-board/verification을 새 UUID에 보존한다. 둘 다 새 이미지의 실제1440/390px decode·깨짐0·넘침없음을 검사한다. verify-v2는 명시적으로 기존 docs의36PNG/36reports/38작업점·선언된 원본/배포/참조 SHA를 독립 검사하고 새 verification을 기록한다. current 공통40과 버전고정legacy layout38을 분리하며 renderer의 기본 동작을38로 바꾸지 않는다. 현재 v2 renderer가 eager-load하는 sit-back2개는 역사적33과 별도 실제35 의존성으로 기록하고 해당 배포/선언source 바이트도 선택한다. 과거 픽셀 동일성이나 운영 통합/실제 좌석 물리 수용은 미확인이다.

선택 입력은 logicalpath·roles·원바이트 수·SHA·canonical base64를 gzip NDJSON 묶음으로 보존한다. 선택파일256개, 개별 원문8MiB/전체 원문64MiB, 묶음 serialized12MiB/전체 serialized96MiB, 압축파일16MiB/전체 압축64MiB 및32묶음 상한은 서로 다른 의미다. `captureToStaging`의 파일16MiB/총64MiB 상한을 완화하지 않는다. gzip의 base64 증가분·복원 원문·실제 디스크 압축량을 각각 센다. 작성한 디스크 묶음을 maxOutputLength로 해제한 뒤 strict UTF8/정형 JSON/canonical base64/SHA·전역 예산·경로/중복을 검사하고 선택 원본을 다시 대조한다. decoder는 메모리 검증만 하며 logicalpath로 파일을 추출하지 않는다. canonical 경로는 선택한 저장소 코드/프로젝트/시안/자산만 허용한다. 이 선택은 전체 저장소·전이 의존성·미확인 native 원본/권리의 보존이 아니다.

실제 실행에서 v1은103선택파일37.91MB raw/50.56MB serialized/35.88MB 압축, v2새렌더는116개31.20/41.62/28.95MB, 보존v2검사는151개60.62/80.85/57.79MB였다. 입력 수는 각각 core6/5/9개(선택 index와 gzip 묶음)다. 이 값은 해당 source/run의 측정이며 미래 파일 증가를 자동 승인하지 않는다. 상한을 넘으면 일부 입력을 빼지 않고 실패·부분 파일을 보존하며 sidecar 성공을 거절한다.

fixture는 직접 생성한 token·임의127.0.0.1 포트·선택 모듈/자산 allowlist만 사용한다. Vite config/env 파일·public 자동 제공·watch/HMR를 끄고 소유 staging cache만 사용한다. 운영4310/4311·수집기·SQLite·provider/model은 사용하지 않는다. 브라우저는 고유 CLI session/fresh context·same-origin route·service-worker 차단을 사용한다. PNG1600×1200/파일8MiB, renderer JSON2MiB, binding memory sink8KiB, 공통 CLI child512KiB와 기존 output 총상한을 지킨다. 실패는 고정 stage/code만 보존하며 raw 예외·arguments·일시 capability는 기록하지 않는다. own CLI 이름 하나의 registry/socket 비연결과 TCP listener 종료를 확인하며, Vite teardown이 실패해도 HTTP 종료를 수행하고 미확인은 실패로 남긴다.

U047 연결은 #396의 명시 설치 receipt를 사용한다. 선택 CLI/driver source·Node/직접 패키지의 알려진 파일 SHA를 실행 전/후 대조한다. 설치 protocol의 Browser.getBrowserCommandLine 선언은 enable-automation 조건이며 성공 관측이 아니다. own browser에서 사용할 수 있으면 arguments의 argv0만 메모리 sink에서 선택해 현재 파일 SHA/receipt에 연결하며 raw argv/profilepath는 저장하지 않는다. 이 경로도 OS에 매핑된 실행 이미지·서명/전체 패키지 인증이나 법적 권리 승인을 뜻하지 않는다. 미지원/불가이면 browser binding unknown을 보존하고 driver revision·버전·캐시 경로로 채우지 않는다. receipt의 singular LICENSE/NOTICE/COPYING 이름과2MiB text 한계를 명시하며, 선택 폴더에서 LICENSES.chromium.html 고정 이름을 확인한 경우에만 별도 presence/size 한계를 기록한다. receipt에 없다는 이유로 license 미존재를 주장하지 않는다.

실제 source/run은 v1 `2106fb10`/fe2f4248-d9ff-493d-a718-cdd18e41afa0, v2새렌더 `e784a2e8`/5f3be7b7-215e-491d-8831-b067f4d3e5e5, 보존v2검사 `e784a2e8`/15018d26-85c4-409c-8c8f-a59e7fe66674다. 모두 Chromium157의 갤러리/기하 조건과 own 정리가 통과했다. 앞선 v2 부족의존성 실패 df395da8은 부분 보존했다. 세 실행의 CDP 경로는 unavailable/unknown으로 남았고 browser executable은 선택하지 않았다. CLI/driver 등 알려진60파일 SHA 전후 일치는 전체 도구 인증이나 browser binary 인증으로 확대하지 않는다. sidecar는 file-integrity-only/권리unknown이며 전체 U008/U047 완료 판정은 이 세 실행만으로 대신하지 않는다.

압축64MiB는 선택 묶음 집합과 core 입력 복사에 각각 적용되는 상한이다. 준비 구역과 capture inputs의 두 보관본이 공존하며, 과거 run 합계나 전체 작업공간/OS 디스크 quota를 뜻하지 않는다. 원문 자산·보존된 실패/성공 run의 정리는 이 실행기의 기능이 아니다.

#404 검토 후 입력 경계는 공통 `assetRelativePath`를 재사용한다. 알려진 private/credentials/secrets/token·key 경로와 Windows device/trailing-dot 등을 파일을 열기 전에 거절하며, writer와 메모리 decoder에 같은 정책을 적용한다. 실제 private/device 파일을 읽지 않고 순수 경로 및 소유한 가짜 source/bundle 부정 회귀로 검증한다. 기존 세 actual source/run과 이미지 수용은 그대로 보존하고, 새 guard import가 선택 source 집합에 추가되는 차이만 별도 집계한다.

## #401 현재 모바일 App 5개 profile의 capture staging

기존 rotation wrapper/export와 CLI 세션 소유권 계약을 유지하고 run-mobile-runtime-capture의 명시 case allowlist에 runtime/runtime-errors/waiting/waiting-errors/layout을 추가한다. 각 profile은 정해진 source·checklist·PNG 이름/폭·초기 viewport/DPR만 사용한다. 외부 base/token/script/build override는 CLI에서 거절한다. source-clean/build digest·고유 owned fixture/CLI·원문 오류 배제·종료/끝 입력 대조와 실패 보존은 기존 capture 계약을 따른다. 고정 docs PNG를 교체하지 않는다.

runtime은 명시 light preference의 선택/상태·Office canvas/그리기0을 먼저 확인하고 UI full 선택 뒤 실제 clearRect를 RAF 기회와 대조한다. 제품 기본값 full을 변경하지 않고 옛 전용 모바일5Hz draw 정책을 공유 Office에 재인증하지 않는다. rotation 동작·mobileRuntimeCliSession/mobileCaptureRoot export 호환은 유지한다. 다른 미이관 writer는 자동 비활성화하지 않는다. profile별 정제 report/source-trace/identity/종료 JSON과 PNG는 새 UUID의 실행 근거이며 합성 자료·물리기기/권리/전체 U008 수용과 구분한다.

#401 측정 범위 보완: lazy 이미지는 실제 대상 카드/이미지를 스크롤한 뒤 complete/naturalWidth를15초 상한으로 확인한다. 상세·작업 캡처는 검사한 대상을 포함하는 viewport이며 긴 전체 문서를 상한 없이 저장하지 않는다. 반환 검사는 특정 sprite 이름 대신 양성 actor의 work gesture wait/idle/progress0을 확인하고, reduced/disconnect/stale/수집오류는 실제 clearRect 정지로 별도 대조한다. 이 값은 보관·합성 UI 신호이며 실제 업무 완료/성과 인증이 아니다.

## #403 floor/mobile 변환과 작업 집합의 격리 재현

추가6개 recipe는 `floor-review-v4`, `floor-runtime-v4`, `floor-runtime-register-v4`, `mobile-png-v1`, `mobile-documentation-v1`, `full-working-set`이다. 앞선25개를 포함해 총31개다. [실제 실행 요약](provenance/mechanical-transform-acceptance-4.json)에 source별 UUID·도구·단계·입력/출력·sidecar 문서 hash와 실패2회를 보존했다. 앞선5개는 source `7225067`, 최종 작업 집합은 `42a728d`다. 기존 snapshot도 포함하고 공개 채택은0이다.

floor/mobile metadata는 과거 생성기 주장을 검증된 현재 사실로 복사하지 않는다. 원래 생성기/시각/권리·runtime 통합은 미확인으로 표시하며 이번 변환 시각과 원본/출력/프롬프트/참조/부모 manifest SHA를 따로 기록한다. floor 검토는 runtimeReady false를 유지하며 등록 recipe의 catalog 선택은 배포나 운영 채택을 뜻하지 않는다. 기존 고정 경로의 직접 실행과 `--register` 임의 인자는 거부한다.

작업 집합은 현재 OfficeAssets의 loose-image 선택과 별도 study catalogue(always2x)를 대조한다. 처음은 study3개 누락, 첫 보완은 full catalogue의 v1 재사용 경로를 과도하게 거부해 실패했다. 두 UUID와 sidecar 없음 상태를 보존하고, 실제 loader/현재 전체 catalogue 회귀 후 수정했다. 최종141파일의 encoded/decoded 계획은1x 1,736,621/20,807,680B, 2x5,426,139/61,997,056B로 기존8MiB/64MiB 제한을 유지한다. 실제 GPU/브라우저 순간 최대 메모리 측정은 아니다.

`.ts` 생산자는 runner의 명시 `nodeImports:['tsx']`만 허용하고 현재 선택된 tsx entry를 절대경로로 전달한다. 실제 tsx와 그 해석 결과인 esbuild의 metadata/hash를 남긴다. 신뢰 생산자의 CWD·추적·사후 출력 한계이며 OS sandbox·의존성 전체 인증·과거 실행/권리 승인은 아니다. U008/U047 전체 완료는 계속 보류한다.

독립 검토에서 runtime 치환 ID의 출력 경로 삽입, 일부 Windows device 토큰 허용, 일반 floor prompt/hash 미대조를 발견해 수정했다. 치환 ID와 모든13개 source/prompt/reference를 첫 이미지 처리 전에 확인하고 동일 prompt bytes를 PNG에 넣으며 각 PNG에 destination guard를 적용한다. source `b157759`의 별도 등록 run `4712172b-7e74-4318-ab93-d007bcaac65e`는2단계/859snapshot·유효 sidecar·입력 최종 대조·공개 채택0으로 통과했다. 위 요약에는6개 recipe의 성공7회를 각각의 source로 보존한다. 후속 inventory의 non-string/배열 ID 거부는 fake decoder 회귀로 별도 확인했으며 이 단순 필터 보완 뒤 이미지를 다시 생성했다고 주장하지 않는다. 원래 정상 자료에서 경로 이탈 쓰기나 device 접근을 관측한 것은 아니다.

## #408 독립 mobile-proof 조합 capture

별도 합성 `/mobile-proof.html`과 verify-mobile-assets.js의 고정 docs PNG3개를 `run-mobile-proof-capture.mjs`의 단일 명시 profile로 옮긴다.8개 기존 의도는 현재 공유 scene의 실제 actor/픽셀/그리기·동일 직원/위치·4개 폭·연결/모션/빈 상태·catalog503/복구로 대조한다. App 모바일 profile/기존실행/기계recipe/원본은 바꾸지 않는다. 모바일 시안의 현재 측정 계약과 명령은 [후속 경로](design/MOBILE_ASSETS.md#408-별도-mobile-proof-조합-캡처의-격리-경로)에 있다.

전용 정적 fixture는 built entry와 해시 검증 bundle·명시 공개 자산만 token GET/HEAD로 제공하며 앱 API/DB/소스/dev fallback이 없다. core runner와 CLI 세션 API는 변경하지 않는다. 실제 요청한 공개 자산의 hash-only 근거와 archived source/bundle을 구분하며 끝 입력 대조/전체8체크+PNG3+소유서버·CLI 종료가 성공 조건이다. 실패자료와 과거 고정산출물은 보존한다. 합성 touch/DPR2/file-integrity-only/rights unknown이며 실제 직원·실기기·전체 U008 수용이나 source 전체 보관을 주장하지 않는다.

#408 경계·추적 보완: 공개 collection/확장자 확인 뒤 공통 assetRelativePath로 private/credentials 및 Windows device 이름을 파일 선택 전에 거절한다. 장치 반례는 문자열만 검사하고 소유한 가짜 private 파일은 고정404/본문 미노출로 검증한다. 선택 입력에는 CLI 권한 helper(native-local-file.ts)와 공개 자산 경로 helper(asset-stage.mjs)를 명시해 보관·끝 해시를 대조한다. 선택 source14개이며 전체 dependency closure 인증은 아니다. 기존8b38e7b 실제8체크/PNG3장과 이 후속 경로·추적 회귀/CI는 별도 범위다.

## #416 단계별 검증과 남은 경로의 읽기 분류

현재 task의 새 캡처·경계 수정·로컬 통합과 GitHub CI/머지 판정은 [체크리스트의 #416 기록](IMPROVEMENT_CHECKLIST.md)을 함께 읽는다. 계정 결제 또는 지출 한도 안내로 CI가 시작되지 않은 상태는 코드 검사 성공/실패와 별개다. 직접 확인한 저장소 필수 요건은 로컬 테스트·타입·빌드이며, hosted CI 미실행과 정상 권한의 실제 머지를 각각 기록한다. 과거 이미지를 새 실행으로 세지 않는다.

main `0249174`/분석 source `e400ff1`의 읽기 분류는 기존94개 정적 참조에서 관리 오탐·다른 담당 경로19행을 제외한75행을13가족으로 묶었다. **75개 미구현 task나 모든 간접 staging의 부재를 확정한 조사가 아니다.** room/rotation은 원94행부터 제외돼 중복 차감하지 않았다. 로컬 상세 행·현재 파일 SHA는 관제 검증 이력에 보존하며 이 요약은 source/fixture를 실행한 결과가 아니다.

| 가족 | 정적 참조 행 | 취급 |
| --- | ---: | --- |
| 탐색·관계·포커스 | 9 | 가장 작은 프로젝트 탐색 묶음은 #417에서 분리 |
| 보드·링크·근거 저장 | 7 | 기존 proof/ACK·409·초안 보존과 캡처 출처 연결을 구분 |
| 이력·메모리 | 5 | 기존 읽기·범위·취소 fixture 재사용 여부부터 확인 |
| 관측·세션·주의·상태 | 13 | 수집 범위 확대 없이 명시 합성 case의 소유권 조율 필요 |
| 직원·실행·회의·GitHub | 5 | 현재 fixture의 역할과 실제 모델 실행을 구분 |
| Office 공간·카메라·접점 | 9 | 현재 Office 회귀와 검증 자료 출처를 구분 |
| 모바일 lifecycle 후속 | 2 | 이미 이관한 runtime6개와 중복 처리하지 않음 |
| 실시간 Canvas 영상 | 3 | webm 기간·phase·해상도·바이트·부모 해시 보존 필요 |
| 영상 디코딩·샘플 QA | 2 | 명시 원 영상과 도구 경로의 별도 계약 필요 |
| 사후 합성·보고서 | 7 | 원 frame/video 부모를 연결하며 고정 과거 packet을 최신 실행으로 승격하지 않음 |
| 역사 비교 전용 | 5 | 당시 입력에 한정하며 current build를 before로 바꾸지 않음 |
| 설치 도구 종합검사 | 1 | 도구별 역할/명시 경로를 먼저 확인하며 설치·탐색을 자동 실행하지 않음 |
| 정확한 문서 역할 미확인 | 7 | 정확 파일명 검색 부재를 미사용/폐기 근거로 세지 않음 |

원94행 밖에서 현재 문서가 가리키는 별도 QA6개는 직접 image/video writer가 발견되지 않아75행에 더하지 않았다. 기능 미완료나 삭제 대상으로 판정한 것이 아니다. 원래 생성·권리와 미해결 원본, 실기기·장시간 수용의 미확인은 이 분류로 해소되지 않는다.

## #415 소규모 asset-lab 검증과 기록의 격리

별도 합성 asset-lab.html의2개 해상도 audit/8개 고유 경우/9개 CSS-scale PNG를 `run-asset-lab-capture.mjs`의 정적 named profile로 이관한다. proof 기본 동작과 공통 stage core/CLI는 유지한다. 현재 명령과 aggregate36pose의 한계는 [검증실 후속 경로](design/ASSET_LAB.md#415-검증실의-명시-capture동일-run-결과-수용)를 따른다. 새 영상이나 모델/공급자 실행은 없다.

기존 record-asset-lab-result.mjs는 무인자 고정 로그→현재 시각→고정 docs 덮어쓰기를 거절하고, 명시한 UUID/source의 완결 report/PNG/close/hash 검증 결과를 읽기 반환한다. 기존 실행시각·출력·실패자료를 소급 갱신하지 않는다. source20개/HTML/bundle의 선택 사본과 공개 자산 hash-only를 구분하며 전체 dependency/native binary/권리 인증으로 확대하지 않는다. file-integrity-only와 실제 합성 브라우저 검증·단위 mock을 별도 기록하고 전체 U008/실기기/미술 접점 수용을 주장하지 않는다.

#415의 atlas page JSON은 선택 index의 정확한 명시 명단10개로 한정한다. 새 runner의 빈 소유 registry/명시 child config와 source-contract 버전검사는 해당 실행부터 기록하며 기존 환경을 상속한78326f6의 실패를 새 경계 검증으로 소급하지 않는다. CLI/driver source SHA와 config SHA는 선택 근거이고 실제 browser binary binding은 unknown이다.

## 422 History loaded-search capture family

`run-history-search-capture.mjs` migrates only the maintained loaded50 metadata-search browser verifier/probe from fixed screenshots/manual ready-token files into owned staging. The static source/build selection, explicit existing isolated CLI, new synthetic SQLite/real HTTP, token-bound fixed PNG writer, parent nonce IPC closure/listener check and digest-only source/manual invariant are recorded per run. Successful output is exactly three CSS-scale viewport PNGs plus fixed normalized report/proof/trace/status. Result validation uses bounded no-alias reads, verified JSON buffers and SHA-checked full PNG decode; raw DB/source/token/PID are not execution outputs. This is integrity/procedure evidence with rights and actual browser executable binding unknown, not full U008 or device/provider/performance certification.

## #425 공통 캡처 읽기 상한

`captureToStaging`은 입력을 읽기 전에 같은 파일 descriptor의 정규 파일·크기를 확인하고, 입력별16MiB와 남은 합계64MiB 중 작은 값으로 읽는다. 읽기 전후 descriptor와 현재 경로의 크기·파일 식별·수정 시각을 비교해 교체·증가를 거부한다. 원본 끝 검사와 보관 입력·출력·요청·보고서 검사에도 이 읽기를 쓰며, 마지막 sidecar 검증은 이미 등록한 경로와 기록 당시 byte 길이만 허용한다. 요청·보고서는 각각2MiB, 출력은 기존32MiB/합계256MiB 제한을 유지한다.

`readArtifactBytes`는 명시 상한이 필요한 동기 읽기 helper다. `writeExclusive`의 선택적 네 번째 reader는 기존 세 인자 호출을 유지하며 거부 후 기본 읽기로 돌아가지 않는다. 이 보강은 공통 캡처의 읽기/검증 경계에 한정된다. 다른 기본 `validate`/`fileRecord` 호출 전체가 새 상한으로 바뀐 것은 아니고, 임의 producer를 OS sandbox로 격리하거나 원본 생성·권리를 인증하지 않는다. 최종 sidecar 검증 실패 시 기존 보고서·부분 파일을 보존하고 성공 sidecar를 만들지 않는다.

## #430 declared-surface named capture profile

기존 mobile-runtime runner의 정적 `declared-surface` case만 실행 표면 선언 회귀의 12case/4PNG와 소유 fixture/CLI·선택 source·동일 run 수용을 연결한다. 기존6profile과 factory/API는 유지한다. crop은 bounded element dimensions, page는 실제 CSS viewport폭으로 분리하며 timestamp 고정 경로 쓰기는 거절한다. 새 case의 JSON은 검증한 같은 버퍼만 해석하고 PNG는 expectedSHA 후 전체 디코딩한다. 과거 선언/실제 런타임 인증과 file-integrity-only를 혼동하지 않는다.

## #433 employee-profile named capture

직원 profile verifier의 고정 timestamp PNG2개를 기존runner의 정적 employee-profile case로 연결한다. PC사용자기록v1/mobile가상v2의 명시단계·정확manual저장2/위조400거절1·관측/별도수동자료불변과 소유실행 종료를 같은run에 묶는다. memory ID유지를disk persistence로승격하지 않고, report는내용을복사하지않는정제수치·출처제약으로기록한다. 새case만선택source/격리CLI·known-role/path bijection/bounded동일JSON버퍼·PNGexpectedSHA/전체decode를수용한다. 기존factory/commoncore/7profile규격은유지한다.

## #442 staff notes/link capture

기존 verify-staff의 fixed PNG2개를 기존 runner의 정적 staff case로 묶는다. 원 노트·링크·외형·경합·읽기전용 mock·응답 누락 AC를 유지하며 정상ack/commit후응답abort/semantic400·409를 구분한다. source와 원관측/fixture세션추가·pre-delete PNG시점을 명시하고, 원문 대신 정제 수치·boolean/known phase를 기록한다. mock 외부 HTTP forward0은 browser-route 구성 범위이며 모든 OS/network0이나 실제 gateway/auth 인증이 아니다. Node+tsx bootstrap/소유 fixture와 CLI·기존 bounded reader 패턴을 재사용하며 원8profile/factory/commoncore를 확장하지 않는다.

## #446 수동 기억 검색의 격리 캡처

기존 `verify-memory.js`의 고정 output/playwright 쓰기는 `run-mobile-runtime-capture.mjs --case memory`의 명시 root/기존 CLI 경로와 UUID staging으로 대체한다. 제품/fixture API와 기존9profile은 유지한다. PC·모바일 각각 seed9노트/2직원/revision1 주입, 수동 note.save/delete2회/revision1→2→3, 실패·지연GET, stub 복사 수용/거절, 원관측 불변 및 삭제 후 PNG 시점을 구분한다. 원문/복사 내용은 report에 복제하지 않고 bounded 메타데이터·내용 해시만 기록한다.

선택 source/build/archive manifest와 종료 시 fingerprint, 독립 writer/CLI/fixture 정리 및 같은 검증 JSON bytes·PNG 재해시/decode를 확인한다. 클립보드는 소유 브라우저 stub으로 OS 읽기/쓰기0이며 OS 복사 성공 인증이 아니다. 이 경로는 합성 메모리 서버의 규칙 기반 검토 검사다. 모델 호출/주입·자율 실행·원격 provider·사용자 기존 자료 변경은 수행하지 않으며 과거 평가/현재 source별 실제 실행/후속 reader 변경을 분리한다.

## #449 소유 실행·회의의 합성 예산 캡처

기존 `verify-owned-budgets.js`의 고정 budgets-363 PNG 쓰기는 기존 runner의 명시 `--case owned-budget`와 UUID staging으로 연결한다. 실제 verifier의 반환 `{report}`와 runner 소비 계약을 VM 조기실패 검사로 직접 확인하고 source/end·정제 수치·독립 정리·bounded 동일 JSON/PNG reader를 사용한다. 기존10profile 기본 경로와 생산API/shared core는 유지하고 capture전용 root옵션만 아래처럼 제한한다.

두 화면 각각 fixture reset/seed4개와 HTTP POST7개를 구분하며 개별120+회의240=360은 예약 시간이다. fakeDriver 자체 close와 manager 종료 메타데이터를 실제 모델 worker/OS 종료 근거로 확대하지 않는다. PNG는 회의 후 reload에서360이 남은 시점이고, raw run/thread/PID·실경로·프롬프트/답변·token/설정·파일본문은 정제 report에 복제하지 않는다. 명시 thread 비용조회도 표본 부재를0으로 만들지 않는다. 실제 source/run·사후 reader·과거 U041 단위/실기동 검증과 한계를 각각 보존한다.

#449 budget fixture의 capture전용 선택 실행root는 새UUID budget-fixture의 실등록 synthetic checkout으로만 제한한다. 기본10profile에 상속된 root/mode 환경변수가 유입되지 않게 제거하고 Store/listener 전 경로/등록을 확인한다. 사용자/YBH Git 등록 변경이나 Git 메타데이터 위조는 하지 않으며 새 합성 repo/worktree는 보존한다. source archive29개 선택 안에서 새helper·execution-config·registry·git-read-environment를 기록하고 App/Mobile/contracts/boundary 원문4개는 제외한다. 전체 source/end fingerprint와 builtbytes는 계속 묶지만 전체 dependency 원문 archive를 인증하지 않는다.

## #460 GitHub 합성 관측의 명시 capture profile

`run-mobile-runtime-capture --case github`는 기존 메모리 fixture의 repository/read/clock 주입만 사용한다. 외부 fetch mock이나 실 GitHub/gh/origin/계정 조회가 아니며 원격 검사 성공으로 세지 않는다. 원8flag+기존 opt-in 단언을9×2로 명시하고 원 query·수동 완료·SSE 불변 및 merge/foreground-polling 뒤 PC/모바일/가로 PNG3시점을 보존한다. 기존11profile/factory/API/제품은 유지한다. 같은run request/identity/report/source/end/status·정확3PNG를 sidecar로 연결하며 bounded 검증에 읽은 동일Buffer로 JSON parse/PNG decode를 수행하고 추가/누락/다른 역할·해시·잘못된 단계는 거절한다. 현재source의 파일 검증·실제 브라우저 촬영·이후 문서 갱신은 따로 기록하며 실환경/권리/이전 실행 인증으로 확대하지 않는다. 자세한 범위는 [GitHub 계약 #460](design/GITHUB_STATUS.md)을 따른다.

실제 source fa55d54/run3693f07f-3069-466e-a099-362f30947efd의1회/18.685초 기록은 입력64개·출력7개·73파일/3PNG를 같은 strict reader로 수용했다. 각 화면은 reset된 별도 메모리 단계에서 수동 POST2(정상1/거절1)·loopback 조회11/합성 read9·원 수동 완료/board revision1·관측 불변과 hidden/timer 복원·모든 소유 종료를 확인했다. 현재 계정/원격 조회는0이다. PNG는 원 scroll 위치의 heading/control/수동 카드이며 합성 시계와 미기록 artifact의 이전 조회/미확인 표시를 남긴다. 전체 facts 시각 수용·현재 wall-clock·실기기/권리 인증으로 확대하지 않는다. 원래8flag와 opt-in 단언의 명시9flag·이전 검사 source와 이후 문서 기록의 차이는 GitHub 계약의 #460 결과 절에 보존한다.


## #454 History 취소 캡처의 범위

기존 `verify-history-cancel.js`는 명시 `run-history-search-capture.mjs --case cancel`의 UUID staging adapter로 연결한다. 기본 loaded-search/factory/API는 유지하고 고유 writer/reader만 추가한다. realverifier VM 반환 envelope·실제 fetch callback과 기존 factory의 identity31/80·first50/stableversion/proof/close를 브라우저 실행 전에 검사한다. 논리 조회6회·원 AC는 유지하며 browser-forward/handler 수신 진단은 실제 backend 완료·취소나 새 count AC가 아니다.

PNG는 최종 새 조회 성공 뒤 PC1360×950/모바일 가로740×390 시점이며 이미지당8MiB·합계16MiB·pixelcap/full decode, JSON2MiB/합계12MiB, input64/64MiB의 기존 경계를 적용한다. 입력/출력 bijection·같은 검증 JSON bytes·PNG 재해시·source/end·독립 소유 종료를 확인한다. 원 top-level probe/고정 output/playwright는 새 실행 경로로 사용하지 않으며 과거 자료는 보존한다. 새 실행이 실제 네트워크·SQL 취소·OS 클립보드·기기·공급자/모델·권리나 전체 의존성 archive를 인증하지 않는다.

#460의 보관 `hiddenQueries:10`은 숨김 진입 전 누적 조회수이며 숨김 중 요청 수가 아니다. 원 비교에서 숨김 동안 증분0/복귀 뒤 누적11을 확인했다. 이 명칭 설명은 기존 run/JSON/코드 변경이나 추가 실행 없이 보완한 것이다.


### 합성 layout-editor 실행 근거 (#467)

`run-layout-editor-capture.mjs`는 명시 선택한 기존 격리 CLI와 guarded library fixture만 사용한다. source/catalog의 고정 35개 선택을 기존 room pack으로 묶고, 현재 빌드 entry/bundles·두 카탈로그·프로젝트 설정을 입력으로 보존한다. pre-read 한도는 64개/16MiB 개별/64MiB 합계이며 pack 역할이나 공통 한도를 확대하지 않는다. 출력은 원래 두 PNG와 네 UI JSON export, identity/report/trace/status이다. 네 export는 UI commit을 그대로 실행한 Blob의 바이트이며 OS 다운로드를 만들지 않는다.

`readLayoutEditorResult`는 sidecar에서 허용 경로·역할·개수와 request/report/source/end의 일대일 연결을 검사한 뒤, 제한된 동일 FD Buffer를 provenance 검증과 pack decode/JSON/PNG 전체 decode에 재사용한다. 완료 상태는 원래 12방·두 탭 lock/revision·원래 단언과 필수 종료 근거를 모두 요구한다. 가짜 executor 검사는 기록 배선 검증이며 실제 브라우저 성공, 전체 dependency closure, 물리 기기 또는 원본 권리 인증으로 세지 않는다. 운영 배치/DB/apply 실행이나 외부 서비스는 이 재현 범위에 없다.


#467 실제 수용은 clean `bc5ce5939d5decb99f38e0cff18598e6f64d2a11` / run `43e8f3ac-f402-4e83-82d8-91d732cc37eb` / record `59bc4740-2f3c-49ab-9518-57e6ca502588`의 18.283초 실행이다. 39 inputs/2,313,634B, 10 outputs, 51 sidecar files와 source/catalog35·원UI export4·PNG2·소유 종료를 same-buffer reader와 별도 관제 reader가 확인했다. 초기/원복 JSON은 바이트와 SHA가 같으며 네 JSON의 합은188,418B, PNG 합225,099B이다. 후속 read receipt는 현재 읽기 시점의 파생 기록이며 원실행 이후 모든 파일의 소급 불변 인증은 아니다. 원run·고정 PNG/JSON을 덮어쓰거나 추가 촬영하지 않았다. 운영 JSON/DB/apply·외부 API·OS 다운로드·모델 실행은 없으며 실기기/권리/전체 렌더 이미지 의존성은 수용 범위가 아니다.
## U008 workspace 범위·자료 버전 캡처 (#465)

명시 `node --import tsx scripts/run-history-search-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js> --case workspace-scope`만 사용한다. 기본 loaded-search와 cancel은 별개다. 한 고유 staging run의 legacy 단계는 버전 미제공 과거 호환으로 identity/report/source trace에 표시하며, versioned 단계는 실제 서로 다른 SQLite 버전을 그대로 사용한다. 두 단계의 child/stateRoot/DB2개씩은 분리하고 소유 사본을 보존한다. 성공6PNG의 시점/viewport와 scope-only 보존 대비 version-first 무효화는 HISTORY_HANDOFF #465를 따른다. 오류 화면은 단계별 desktop/mobile-failure 이름으로만 부분 실패에 보존하며 성공 수용 근거가 아니다.

선택 source30개(고유27개+package/lock/Vite 설정)와 명시 build roster만 최대64입력/파일16MiB/합64MiB로 읽고 아카이브한다. 읽기 전 개수/잔여 예산, 기록한 원래 size를 적용한 end 재읽기, 요청/보고/sidecar index·경로·category/logical/SHA 일대일 연결과 검증한 동일 JSON bytes를 사용한다. 성공6PNG와 부분 실패 PNG는 개별16MiB/전체96MiB, JSON개별2MiB/합16MiB 상한이다. 완결성·버전/증거 불변·모든 소유 정리가 확인되어야 성공 sidecar를 수용한다. 바이트 무결성과 선택 범위 기록이며 전체 dependency closure·과거 원본 권리·실행 파일 귀속/호스트 인증은 unknown이다. 외부 모델/공급자·실 OS clipboard 쓰기·공개 고정 이미지 덮어쓰기를 수행하지 않는다. 실제 실행 결과는 해당 source/run 수용 기록과 구분한다.

#465 실제 source/run: `d34ba2c84f61bd917d2f17125d2b993586711cd1` / `0114d014-e5f9-45c9-ab53-d41bbd44940c`, record `dc0ad929-01bd-4a4d-a7a9-38894a5626bf`. 선택 입력은 실제60개이고 성공6PNG는 legacy PC109169B/portrait47001B/landscape32467B, versioned PC82119B/portrait39253B/landscape22450B다. 단계별 논리 조회8/handler수신8은 별도 계층으로 확인했고 앱 쓰기0·모델/공급자0·각DB 전후digest/version 불변·writer/CLI/각child·listener·server·Store 정리를 확인했다. 원 viewport·최종시점 그대로의 PNG는 보류/버전무효화 안내를 중심으로 보여 준다. 특히 versioned 메모는 프레임 밖이므로 메모 보존/History0행/선택0은 별도 DOM 수용으로 기록하며 PNG가 모든 상태를 동시에 보여 주었다고 하지 않는다. 단일 실행 뒤 재촬영하지 않았다. 후속 수용 문서만의 변경은 실제 실행 source와 구분한다.


## 관계 작업대 staging (#475)

명시 `run-relation-workbench-capture.mjs`는 기존 exported memory fixture/capture identity/workbench-seed와 격리 CLI/child environment를 재사용한다. source44개는 기존 source-role pack으로만 보관하며 index/build metadata·선택 JS/CSS/worker·프로젝트 설정과 함께 입력64/16MiB개별/64MiB합계 pre-read를 유지한다. 기록한 실제 size 상한의 end 재읽기와 정확한 reported/request/staged-index/original/SHA/capture 입력 연결을 요구한다.

원래 두 화면의 관계65/작업대5영역/수동카드/Work/Claude/불변 단언과 마지막 fullPage PNG2를 보존한다. fullPage 전 실DOM치수와 기존 page bytes/pixel한도를 검사하고 같은Buffer 전체 decode/치수로 대조한다. snapshot 원문은 보관하지 않고 전후 세션68·event/seq·수동board 지문4개를 정제한다. setup reset/seed GET2와 UI nonGET0·브라우저 snapshot/SSE 발행진단을 혼합하지 않는다. output은 정제proof4/PNG2/identity/report/trace/status이며 모든 소유 종료를 확인해야 성공 sidecar를 수용한다. 실제 검증 source/run·후속 문서·통합 head는 구분하며 원본권리·실기기·전체 dependency 또는 U008 완료 인증이 아니다.


#475 실제 clean source `fc4fa997d6bc0c4f0934cdf30bd1462a916b6355` / run `e57f3fa3-3053-45db-bb55-a183c1c25775` / record `6f3317eb-2554-4224-a72b-f895802e6a5a`는19.616초에 입력36/1,449,279B·선택source44·출력10/sidecar48·원fullPage PNG2 합1,654,835B를 기록했다. 원시점PC1360×9056/mobile390×11228과 실DOM치수·전체 decode, 정제proof4와 원단언/소유 종료를 같은reader로 수용했다. 65는탐색Codex관계수, 전체세션68/events67/화면별seq88·169는분리된실측이며 원불변oracle은sessions/board다. setup GET2/화면·UI snapshot/SSE발행1/1·History/nonGET0도 혼합하지 않는다. 후속read receipt는 현재읽기파생이며 소급무변조/전체의존성·권리·실기기·장시간 인증이 아니다. 원자료/실행source는 보존하고 추가촬영0을 유지한다.
## U008 복수 수동 카드 선택 캡처 (#474)

명시 `node --import tsx scripts/run-session-card-choices-capture.mjs --root <등록된-linked-worktree> --cli <기존-playwright-cli.js>`가 기존 격리 CLI 환경/소유 세션을 재사용한다. `session-card-choices-probe.ts`의 공유 factory는 import 시 비활성이고 legacy 직접 진입과 capture IPC를 나눠 같은 원 seed를 사용한다. 캡처 identity/report/source는 실제 stable Store 버전 사용을 명시한다. 원3/31/80/13·revision7,12/10/2대안·동명2/3·명시2/3/10과 성공4PNG의 원시점/규격은 SESSION_TASK_LINKS #474를 따른다. task24 검색·workspace 버전 전환 수용을 이 검증으로 대체하지 않는다.

선택 source31개와 package/lock/Vite3, 현재 build28chunks+index/visual metadata2의 명시 roster는 합64입력 상한 안에서만 허용한다. source 선택은 전체 dependency closure가 아니며 새 source/청크 증가 때 상한을 늘리지 않는다. 읽기 전 count/remaining·파일16MiB/합64MiB와 원래 기록 size의 end 재읽기, 전체 source/build 전후 지문, reported/request/capture/index-original/category/logical/SHA 일대일 대응·동일 검증 JSON bytes를 사용한다. JSON개별2MiB/합12MiB·PNG개별16MiB/합64MiB와 실제 디코딩 상한을 적용하고 성공 reader는 원4PNG만 수용한다. 실패 PNG는 고정 이름과 실제 PC/모바일 portrait/landscape 규격의 부분진단이며 성공을 대신하지 않는다. handler 수신과 브라우저의 명시 조회 수를 별도 계층으로 기록한다. 소유 종료/근거 불변이 확인돼야 성공 sidecar를 만들며 source hash는 권리·실행 파일·원격 호스트 진위 인증이 아니다.

#474 실제 source/run/record는 `ae0cd911ffbc1129884fa1e9bb31d1ef0e772550` / `b80d998e-ec88-4622-8f18-e3bee29c4a88` / `a2f09eaa-6eb3-400e-8115-7cb9a04bba2c`다. 실제 입력64/1,604,213B·출력9(성공4PNG+5JSON)·sidecar75파일과 source/end, 안정된 실제 Store 버전/전후 proof·소유 종료를 같은 reader로 재수용했다. PNG4는 1360×950/95378B,1360×950/44638B,390×844/28399B,740×390/20749B다. mobile target은 원 회전 후 촬영 순서의 결과로10번 카드가 프레임 밖이고 foreign-card가 보인다. 이는 회전 전 정확 focus/회전 후 초안·overflow DOM 수용과 구분하며 전역 private DOM 제거·모든 타깃의 동시 시각 수용이 아니다. 한 번의 실제 실행 뒤 retake0, 앱 POST/모델/공급자0이며 후속 문서/중앙 진입점 통합을 실제 재실행으로 세지 않는다.


## board-maintenance editing staging (#481)

명시 `run-board-maintenance-capture.mjs --case editing`은 기존receipt factory/newcase와격리CLI를재사용하며 기존18cases/제품/API는유지한다. 원두탭 manual변경/409·초안/최종tasks0와reload전fullPagePNG1을수용한다. 현재선택1440×1000/DPR1과실DOM치수·기존16MiB/16Mp/height16000 상한을기록하고역사적viewport규격으로주장하지않는다.

source28개는기존source-role pack,build28/index/metadata/project는직접입력으로64/16MiB/64MiB pre-read·기록actualsizeend·전체reported/request/staged-index/original/SHA/capturejoin을사용한다. 원fixture의최종빈board·빈directory/numerictrace만허용한caseJSON과정제projection·cleanup을런타임output으로보관하며초기input으로소급하지않는다. 원소스의예상9성공+4091과실handler/primary-peer발행은구분하며새countgate·전체board불변/nonGET0을만들지않는다. 성공reader는같은Buffer재투영/PNG전체decode·writer/CLI/fixture/peer/context종료를요구한다. 실제source/run·후속문서/통합head는별도이며rights/실기기/장시간·전체U008인증은아니다. evidence case는이번지원에서제외한다.


#481 실제source/run/record는 `2112fd3f06bb2fc2599e60d5ce54f5dd18c70bed` / `c7536e84-dc8a-4b45-bb10-94fe55761075` / `b3d3e22a-b1fc-483e-926b-c9ccb664543f`다. supported entry6args와실tryblock파싱을교차확인한뒤28.536초 실제1회로입력36/1,394,981B·출력10/sidecar48·source28·원시점fullPagePNG1(1440×6675/355812B)을수용했다. rawcase1375B의해시/정제handler10tuple/cleanup과원7checkpoint·모든소유종료·source/end를확인했다. browser primary3/peer7·responses9성공/4091과handler10·notifications9는분리된실측이며새countgate가아니다. setupnewcase POST1은별도이고boardr0→9/최종tasks0은원manual변경시나리오다. 옛f477에서actual0을유지했고교정된2112에서만촬영했다. 후속read receipt는현재읽기파생으로소급불변인증이아니며원PNG/자료/실행source는보존했다. 현재선택viewport·실제원DOM치수와전체PNGdecode를과거규격/전체UI·기기·권리·장시간/전체U008 인증으로확대하지않는다.
#477 task-draft의 보고 명령 정정은 NAVIGATION_HELP #472의 후속 절을 따른다. 새 기록은 entry가 받는 root/CLI 옵션만 사용하고 경로를 가린다. 기존 fe566/run762aa의 논리 `--case` 표기는 실제 entry argv와 동일한 기록으로 세지 않으며 원 자료는 보존한다. 명령 필드·시각·성공값은 실행자가 보고한 자료이고 실제 OS argv/실행 image의 독립 인증과 구분한다.

## U008 문맥·시각의 독립 metadata case 캡처 (#480)

`run-session-metadata-capture.mjs`는 명시 root/기존CLI/고정 `session-context|claude-context|session-times`만 받는다. 공통 helper/reader와 원 probe에서 추출한 한 seed/Store/server factory를 사용하고, 각 case의 freshchild/stateRoot/Store·identity/report·source roster·원 oracle/PNG 시점은 분리한다. 같은 고정 source에서 사전 계획한 독립3run(각 CLI120초/실제1회)이며 실행 도중 tracked source 변경·자동 retry/split·시간 증액·case 대체 수용은 하지 않는다. legacy direct wire와 capture-only actual stable Store version 사용을 분리한다.

각 case는 선택 source30개+package/lock/Vite3와 현재 build28chunks/index/visual metadata2, 합63입력으로 고정해64파일/개별16MiB/총64MiB의 pre-read 한도와 기록 actualsize end 읽기를 따른다. case별 source allowlist·실제 build metadata roster·reported/request/original/archive-index/category/logical/SHA/capture fulljoin을 확인하고 검증한 동일 JSON Buffer만 해석한다. PNG hash/전체 decode·원3장/부분 failure 이름/실규격·JSON개별2MiB/합12MiB·PNG개별16MiB/합64MiB 상한과 독립Store/SSE/TCP/child/writer/CLI boundedclose를 적용한다. 선택 source/지문을 전체 dependency graph·원본 권리/실행 파일 귀속 인증으로 확대하지 않는다.

Context 두 case는 마지막 클라이언트 합성 metadata 갱신 뒤/error전 PNG3장을 찍고, times는PC/portrait error전·landscape error후에 찍는다. 캡처 report는 초기 realHTTP/SSE와 client synthetic snapshot/error를 구분하며 context의History0과 times의History1/view·appPOST0을 독립 집계한다. 일부 관측 metadata·literal시각/선택/초안 보존의 합성 수용이며 실제 로그/Provider/Git/clock/통신망·OS clipboard·실기기/권리 수용은 아니다. 출력은 고유 staging이며 과거/공개 고정 PNG를 덮어쓰거나 역사 경로를 자동 비활성화하지 않는다.

#480 원실행 source는 세 case 모두 `2287c90770146b45275db3a37821ecbe812a0015`이며 사전 계획대로 각각 독립1회씩 수용했다. session-context run `a83ac5cc-54ae-40c8-9e21-211fd31f7f99`/record `a187ca9d-0ba9-4c73-bc1d-3a4ce844d387`은63inputs/1,573,442B,claude-context run `3cbdb252-746f-4625-9e47-3d64d3905940`/record `610aae97-47d2-4316-ba61-9c4d76aedffe`은63/1,574,745B,times run `5d08d128-2d2b-4dbd-b205-f357fc98acee`/record `41ee9323-8dec-4445-9475-0d404672b9ba`은63/1,606,646B다. 각8출력(원3PNG+5JSON)/73sidecar파일과source/end·실Storeversion/proof·소유closed를동일/관제reader가확인했다. 문맥 두case는History0/handler0,times는화면별1·handler합2를별도집계했고앱POST/모델/provider0이다. contextPNG104655/45238/30693B,Claude102997/43612/30052B,times111599/43413/32886B의원규격/전후error시점은각계약을따르며실제9장직접열람과DOM의여러상태단언을구분한다. 같은source에서관련34·타입/build31.69초·remote18·문서검사를통과했고3run끝날때까지trackedsource변경0,추가촬영0이다. 이후문서/통합head를같은실행source나새provider/시각/실기기/권리수용으로세지않는다.

#480 사후 통합은 main `11666a808609f2285a3b4722c03c0443851f14bc`와 양쪽 출처 EOF를 보존한 union `18eb201e5f54b513487373dd28f7c25721a14f35`에서 타입/빌드31.87초·root 명령/기존단언 영향2개·문서898/2390을 확인했다. 원 실행2287과 final union의 선택 source30+project3, 새 dist의 index+28파일 SHA가 case마다 원 actual archive와 같음을 별도 대조했다. source head를 기록하는 visual-build metadata는 비교에서 제외했으며 새 전체 dependency graph·새 UI 재실행·Provider/실기기/권리 수용이 아니다. root477의 reported 명령1줄/회귀·중앙 문서와 원 metadata3run의 실행 범위를 구분한다. 이 사후 통합 문구만의 추가 뒤에는 코드/선택 bytes를 바꾸지 않았다.

## 사용자 ChatGPT 생성 확인과 로컬 원본 연결 (#497)

2026-11-23 사용자는 남은 U008 자료를 로컬 프로젝트 산출물에서 찾도록 지시하며 **“전부 Chat GPT로 내가 생성한 것들임”**이라고 확인했다. 이 프로젝트 에셋의 생성 주체·서비스는 `user-attested: user / ChatGPT` 근거로 수용한다. 창작 주체를 계속 unknown으로만 취급하거나 같은 사실의 재확인을 요구하지 않는다. 외부 패키지·브라우저·도구의 라이선스를 이 선언으로 대체하지 않는다.

로컬 파일의 현재 SHA/크기 및 선언된 SHA와의 일치는 파일 대조 근거이고, 사용자 확인은 생성 출처 근거다. 두 근거를 연결하되 실제로 찾지 않은 과거 exec basename·생성 모델/시각·프롬프트·원 실행 파일을 발견했다고 적지 않는다. 기존 파일과 정확히 같은 바이트로 확인된 보존본은 현재 참조 대상으로 명시할 수 있으며 새 생성이나 과거 생성 실행의 재현으로 세지 않는다. 이전 audit/sidecar는 당시의 관측 이력으로 보존하고 후속 연결 결과를 별도로 남긴다.


## #379 고정 산출물 쓰기 진입점

`scripts/`의 실행 명령과 호출되는 writer에서 저장소 고정 `docs/` 검증·디자인 자료, `public/` 배포 에셋, `assets/design-source/`·`assets/design-exports/`의 원본·내보내기 경로를 확인했다. 표의 쓰기 차단은 과거 문서에 남아 있는 명령을 직접 실행해도 적용된다.

| 분류 | 진입점 | 대상과 근거 |
| --- | --- | --- |
| staging 적용 | `run-asset-stage.mjs`, `design:assets:prepare/pack/verify` | `asset-stage.mjs`의 31개 recipe가 생성·카탈로그·패킹·파일 검증을 실행별 `work/` 사본에 한정한다. 고정 문서 갤러리·검증 JSON의 생산자는 `build-asset-gallery.mjs`, `prepare-floor-assets.mjs`, `verify-office-assets.mjs`, `verify-runtime-assets.mjs`, `verify-floor-assets.mjs`, `verify-full-art.mjs`, `normalize-mobile-svg-inputs.mjs`, `verify-mobile-pack.mjs`, `document-mobile-assets.mjs`, `measure-full-working-set.ts`다. 성공 시 입력·출력 기록과 sidecar를 남기고 공개 채택은 별도다. |
| staging 적용 | `export-mobile-icons.tsx`, `stage-office-install-icons.mjs` | 모바일 아이콘 SVG와 설치 아이콘 PNG는 명시 staging 내보내기만 지원한다. |
| staging 적용 | `run-room-capture.mjs`, `run-proposal-capture.mjs`, `run-mobile-runtime-capture.mjs`, `run-mobile-proof-capture.mjs`, `run-contact-capture.mjs`, `run-mobile-cycle-capture.mjs`, `run-mobile-video-review.mjs`, `run-action-video-review.mjs`, `action-video-postprocess.mjs`, 나머지 명시 캡처 runner | 캡처·갤러리 검증·영상 후처리의 결과를 고유 실행의 `output/capture-staging/`에 기록한다. 보존 영상의 디코딩과 새 Canvas 영상 생산에는 각각 별도 실행 기록이 생긴다. |
| 기존 차단 유지 | `render-room-studies.mjs`, `render-room-studies-v2.mjs`, `verify-room-studies-v2.mjs`, `build-office-proposal.ts`, `verify-office-proposal.mjs` 직접 실행과 기존 모바일 adapter의 레거시 호출 | 고정 경로 실행을 거절한다. 위 runner가 명시 case의 격리 캡처를 제공한다. |
| 차단 | `build-mobile-room-evidence.ts`, `collect-mobile-room-verification.mjs` | `docs/design/mobile-room-interactions/`의 전후 PNG, 접점 WebP, 검증 JSON, WebM, 갤러리 및 고정 로컬 인덱스 쓰기를 거절한다. 보관된 비교 자료를 다시 출판하려면 전후 캡처와 원 실행의 출처를 확인해야 한다. 새 동작 캡처와 보존 영상 검토는 위 runner를 쓴다. |
| 차단 | `verify-room-studies.mjs` | 기존 v1 리뷰 보드의 `gallery-verification.json`을 보호한다. 새 v1 갤러리 QA는 `run-room-capture.mjs --case render-v1` 실행에 포함된다. |
| 차단 | `verify-contact-loading.mjs`, `verify-office-interactions.mjs`, `verify-layout-phase1.mjs`, `save-contact-surfaces.mjs` | `docs/design/` 아래 `interactions`, `layout-phase1`, `contact-surfaces`의 이미지·검증 JSON·HTML을 보호한다. 비교 묶음의 재발행 또는 같은 검증의 재개에는 원 입력을 명시한 격리 실행이 필요하다. 새 접점 캡처는 `run-contact-capture.mjs`에서 별도로 지원한다. |
| 차단 | `record-full-art.mjs`, `record-runtime-source.mjs` | `assets/design-source/full-v3/`·`runtime-v1/`의 직접 반입을 거절한다. 원본 이미지의 배타 복사만으로는 같은 디렉터리의 메타데이터·프롬프트·manifest를 보호할 수 없다. |
| 차단 | `audit-docs.mjs --publish` | 고정 `docs/DOCS_AUDIT_EVIDENCE.json` 및 대응 계획 문서를 보호한다. 기본 조사와 `--probe-history`의 로컬 `output/docs-audit/` 결과 경로는 유지한다. |
| 해당 없음 | `artifact-provenance.mjs --check`, `adoption-toolchain-receipt.mjs`, `check-design-toolchain.mjs` | 파일 읽기 검사 또는 표준출력 영수증·계획이다. |
| 차단 | `verify-room-ergonomics.mjs`의 `OFFICE_CAPTURE_DIR` | 임의 경로 지정은 브라우저 시작 전에 거절한다. 기본 실행은 심볼릭 링크·정션을 거절하고 새 `output/room-ergonomics/run-*`에 로컬 자료를 남긴다. 실패 시에도 해당 실행에만 검증 JSON을 쓰며 로컬 결과는 반입 근거로 쓰지 않는다. |
| 해당 없음 | `verify-mobile-rooms.js`의 레거시 비영상 분기, `save-action-cycles.mjs`, `save-contact-verification.mjs`, `design-render-probe.py` | 로컬 검토 출력이나 명시 경로의 보조 작업이다. 저장소의 고정 문서·배포 경로를 생산하는 명령으로 등록되어 있지 않으며 그 로컬 출력은 반입 근거로 쓰지 않는다. |
| 해당 없음 | `office-shell-build.ts`를 사용하는 `yarn build`, `apply-room-layout.ts`, `docs-register.mjs`, `improvement-backlog.mjs` | 각각 빌드 디렉터리, 제품 배치 소스, Markdown 문서 관리가 쓰기 대상이다. |

고정 경로 차단 회귀는 보호 대상의 합성 바이트를 둔 별도 작업 디렉터리에서 진입점을 실행한다. 거절 메시지·비정상 종료와 파일·디렉터리 목록 및 기존 바이트 불변을 대조한다. 차단된 브라우저 검증은 브라우저나 fixture를 시작하지 않는다.

기존 참조 매핑의 현재 바이트 검증과 사용자 ChatGPT 생성 확인은 각 근거 범위를 유지한다. 원 실행 입력이나 원본 경로·해시, 재사용 권리, 채택 도구의 버전·플랫폼·실행 근거를 확인하지 못하면 해당 원본의 재생성·신규 반입·공개 채택을 보류한다. basename, 일치하는 사본의 해시, 과거 README나 도구 영수증으로 빠진 근거를 채우지 않는다. 원본 미확인 상태에서도 기존 보존본의 읽기 검사와 권리 `unknown`을 명시한 격리 변환 기록은 가능하다.

## #164 반입·재생성과 소비자 적용 범위

**U008 격리 재생성에는 적용, 전체 반입·재생성 추적은 미충족.** [PR #542](https://github.com/Polalise/YBH_Company/pull/542)가 병합된 `7db092c`에서 다시 대조했다. 등록된 31개 기계 변환은 성공 시 공통 sidecar에 실행 ID와 입력·출력의 파일별 SHA-256을 남기고 도구 버전·소스 커밋을 담은 `request.json`과 실행 결과를 담은 `report.json`을 연결한다. 지원하는 캡처도 공통 staging으로 입력·출력과 실행별 근거를 기록한다. [변환 실행기](../scripts/run-asset-stage.mjs) · [변환 수용 기록](provenance/mechanical-transform-acceptance-4.json) · [캡처 staging](../scripts/capture-staging.mjs)

**신규 반입은 보류.** #542 이후 `full-v3`와 `runtime-v1` 반입 명령은 고정 경로에 쓰기 전에 종료한다. 차단 회귀는 기존 파일 바이트와 디렉터리 목록을 대조한다. 두 반입 경로의 대체 격리 절차와 원본·생성 버전을 연결한 새 반입 기록은 확인되지 않았다. 보류 해제에는 원본 경로·해시, 생성 버전, 재사용 권리를 남기는 격리 반입 근거가 필요하다. [full-v3 반입](../scripts/record-full-art.mjs) · [runtime-v1 반입](../scripts/record-runtime-source.mjs) · [차단 회귀](../tests/fixed-artifact-writes.test.ts)

**기존 보존본은 제한적으로 추적 가능.** 현재 참조 매핑은 88개 이미지의 manifest 선언 SHA-256과 보존 사본, 사용자가 확인한 생성 출처를 연결한다. proof HTML은 현재 위치와 해시가 기록돼 있다. 과거 exec 원본 경로와 생성 모델·시각은 여전히 미확인이다. [현재 참조 매핑](provenance/current-source-reference-mapping.json)

| 소비자 | 현재 적용 판정과 근거 |
| --- | --- |
| U009 합성 CI 소크 | **공통 manifest 미적용, 제외 제안.** `schema: 1`인 `summary.json`은 부하·정합성·종료 지표를 담는다. `bundleSha256`은 실행 직전 빌드한 Node leaf 파일의 SHA-256이다. 워크플로는 실행 ID·시도 번호로 구분한 `reports/`를 Actions에 14일 보존한다. 이 범위는 합성 시험의 운영 지표와 종료 증거이므로 CI의 실행 식별과 자체 형식을 사용한다. 번들 해시의 검증 대상은 leaf 하나로, 보고서의 파일별 무결성과 U009 장시간·보호 Job 수용은 별도 근거가 필요하다. [소크 실행기](../scripts/soak-ci-runner.mjs) · [워크플로](../.github/workflows/soak.yml) · [수용 범위](design/PRIORITY_RELEASE.md#u009-503-ci-소크-대체-증거) |
| U021 논리 replay | **공통 manifest 미적용, 제외 제안.** `version: 1`은 결과 형식이고 `inputDigest`는 선택 범위와 정제한 저장 순번 사건의 SHA-256이다. 앱의 `sourceVersion`은 현재 자료와 결과의 일치 여부를 확인하고 자료가 바뀌면 결과를 무효화하는 데 쓰인다. 읽기 전용 논리 투영과 사용자가 내려받는 파생 파일은 같은 결과 형식에서 기간·버전·digest를 보존하므로 이 범위의 식별에는 자체 계약을 적용한다. `inputDigest`의 검증 범위는 논리 입력이며 DB 원본이나 PNG·GIF 등 출력 파일의 바이트를 검증하려면 별도 파일 해시가 필요하다. [논리 계산](../server/recorded-replay.ts) · [앱 응답](../server/history-workbench.ts) · [내보내기 계약](design/HISTORY_REVIEW.md#로컬-논리-재생비교-349) |

U011 시각 회귀 캡처와 U013 파일 근거 캡처는 공통 sidecar를 사용한다. U009·U021도 결과를 별도 실행에서 검증 자료로 반입하거나 재생성해 보존할 때에는 U008의 파일 단위 기록을 적용한다. 위 제외 제안은 합성 CI 보고서와 논리 replay의 기본 출력에 한정하며 소비자 합의는 미확인이다. **#164 종료는 보류한다.** 전체 반입·재생성 추적과 두 소비자의 적용 범위 합의가 남았다. [시각 캡처 실행기](../scripts/run-visual-capture.mjs) · [파일 근거 캡처](../scripts/task-evidence-capture.mjs) · [이슈 #164](https://github.com/Polalise/YBH_Company/issues/164)

## task-evidence 현재 재현의 격리 staging (#487)

현재 명시 명령은 `node --import tsx scripts/run-task-evidence-capture.mjs --root <등록된 전용 워크트리> --cli <기존 명시 CLI>`의4개 옵션 인자뿐이다. 과거 task-evidence-probe의 top-level Git/DB/server 시작은 guarded exported factory로 바꾸고 직접 진입은 시작 전 거절한다. entry의 실제 tryblock과 Node argv를 통해 보고 명령을 교차검사하며 논리 case/owned-session을 실행 옵션인 것처럼 기록하지 않는다. 이전343 검증은 당시 이력으로 보존한다.

매 runUUID/fixture-state 아래 새 독립 repository와 probe branch의 실등록 checkout·emptyconfig/template/hooks만 만든다. 상속 GIT_*·global/system 설정/속성/제외파일·프로토콜/replace/fsmonitor/gpg/자동maintenance를 격리하고 Git명령은10초/128KiB로 제한한다. UNC/device/relative/alias·기존 state 재사용을 거절하고 예상 gitdir pointer를 follow 전에 대조·backlink/실등록을 Store/listener 전 확인한다. 자기 Git/DB 자료는 삭제하지 않고 운영/사용자/YBH Git·예산helper·제품/API를 변경하지 않는다.

원 sample/session1/task1/review1·실 TaskEvidenceManager·HEAD/blob/hash와 synthetic GitHub 함수/실행 view-only403을 유지한다. PC1440×1000/mobile390×844 touch/isMobile/reduced 두 단계의 원단언을 그대로 수행한다. 원PNG2는 검토연결/게이트/수동구간 종료 표시 뒤 **file/card변경 전** viewport 시점이다. 이후 file-change의 오래된 성공 무효화·cardr2의 명시 차단·executionPOST0을 검사한다. capture/review/gate/interval-start/interval-end/refresh/refresh의7POST/단계와 reset/change/card-change 소유제어·before/captured/after 진단GET·handler 기록을 분리하고 새 count AC/전체불변을 추정하지 않는다. 새12초 wait override 없이 원래 Playwright대기와 CLI120초를 유지하며 실패는 고유 partialPNG/고정오류로 보존하고 자동retry/fallback/시간증대하지 않는다.

선택source38개는기존source-role boundedpack,build/index/project는직접입력으로64개/16MiB개별/64MiB합계 pre-read·actualsize end/fullmetadata roster·reported/request/index-original-SHA/capturejoin을사용한다. runtime Git HEAD/blob/파일SHA/버전·phaseproof6/handler closure는실행중관측 output이며초기input으로소급하지않는다. .git/SQLite/샘플본문을sidecar에복제하지않고정확allowlist/해시·정제metadata와같은Buffer JSON/PNG전체decode·Store/SSE/server/context/CLI/writer독립정리를연결한다. 성공은2PNG+phaseproof6+metadata7의15outputs이며실제결과는해당source/run으로후속기록한다. 실제GitHub/CI/모델/권한·물리파일의미래불변·바이너리귀속·전체dependency/권리/실기기/장시간/전체U008 인증이아니다.


#487 실제1회는 clean `71773dde61a525901e8822a4176bae868e19eec7`, run `2668bee7-c1c2-4648-bf71-da8e6470d818`/record `32c5dc31-a3cc-417e-a40f-36b495ab0c6e`에서2026-11-22T09:27:02.394Z–09:27:33.167Z(30.773초)에 완료했다. 입력36개/1,439,054B·선택source38·출력15개·sidecar53파일이며 원변경전 PNG는1440×1000/126,154B·390×844/56,560B다. 동일/관제 strict reader의 해시/전체decode와 두 이미지 직접 열람을 확인했고 추가 촬영하지 않았다. desktop은SHA/HEADblob·검토/게이트·종료interval를 보여주고 mobile은ready/hash/review/gate·구간설명까지 보여주며 종료interval은 하단프레임 밖이다. 원viewport/스크롤시점은 그대로이며 모든DOM상태의 화면전체 동시시각수용이 아니다. 구간종료는 DOM단언/정제proof와 구분한다.

각phase의 UI7POST/200과handler총14개·reset/change/card-change6개·before/captured/after6진단은 별도 기록이다. 파일변경 뒤 fresh/eligible false, 카드r2 뒤 명시 task/artifact/files/review 차단을 확인했다. 마지막refresh도HTTP200과차단근거이며409가 아니다. 각단계의session1/event0/seq0은 이 합성fixture의 측정값이며 모든현실관측의 불변을 뜻하지 않는다. 독립Git/등록WT와27B샘플의 SHA/HEADblob 일치를 확인한 뒤 수동검토/게이트·종료구간을 연결했다. 마지막샘플은 의도된18B변경으로 남고 board/task revision2·eligiblefalse이며, 이소유Git/SQLite는 삭제하지 않았다. executionPOST/모델/provider/실GitHub/gh/origin/API조회0,contextclose2와Store/fixture/SSE/TCP/writer/CLI종료·source/end가 모두true다. 실제브라우저 함수는 합성GitHub/review/403실행표면과 실로컬파일·Git근거의 조합이며 실CI·실행권한·원본권리·실기기 인증으로 바꾸지 않는다.

작은검증은 factory4(불변1d2116d)·capture6(546a83b, 후속타입주석만변경)·기존근거/Git환경15, 타입/freshbuild17.79초·remote18·문서898/2390을 통과했다. 초기 fake의 고정샘플bytes25와 실제27 불일치로 브라우저 전 실패한자료는 그대로 보존했고 fake가 실제Git값을 사용하도록 교정했다. 이어 테스트타입 두곳을 보완했다. 이실패를 실제UI실패로 세거나 서로 다른source의 검사를 새전체결과로 합산하지 않는다. 신규12초 대기override는 실제실행 전에 제거해 원대기/CLI120초를 유지했다.


후속 main `b9a53b6`의 attention/meetings staging 통합은 원실행과 별도다. union `d989dbd5a37fdc70eb98eb9204349f1c664a00ef`에서 원 actual archive를 다시 decode해 선택source38개, project4개, index+배포28개(합29)의 현재bytes/SHA가 모두 같음을 확인했다. source identity를 담은 visual-build.json은 이 바이트동일 비교에서 제외하고 새commit/inputDigest·final-files28 일치를 별도 확인했다. 통합 타입/freshbuild16.07초·문서898/2390을 통과했고 helper/factory변경·fake/full중복·UI재실행은 없다. 이후 변경은 이결과 문단뿐이며 원717/run2668의 재실행이나 전체dependency/실GitHub/권리 수용으로 설명하지 않는다.
