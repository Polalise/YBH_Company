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

## 첫 적용과 미완료

[기존 floor-v4 반입 기록](provenance/floor-v4-legacy.json)은 원본 [manifest](../assets/design-source/floor-v4/manifest.json), 후보 이미지·프롬프트·참조의 현재 바이트를 묶는다. 원본에 기재된 해시와 현재 바이트를 반입 시 대조했다. 원본 manifest와 이미지는 변경하지 않았다. 원본의 `runtimeReady: false` 및 후보 보정 필요 상태를 유지하며 생성 재실행·시각 QA를 수행했다는 뜻이 아니다.

이 적용은 U008의 첫 형식·검사기·기존 자료 한 묶음이다. 전체 과거 캡처 이관, 각 생성/내보내기 경로의 자동 기록, 권리 근거 조사, 실제 생성 실행의 환경·버전 수집은 남아 있다. U008 전체 완료로 표시하지 않는다.

검사기 테스트: `node --test scripts/artifact-provenance.test.mjs`. 합성 execution-record는 형식 검사 테스트이며 실제 도구 실행 결과가 아니다.

## 실행별 캡처 staging API의 첫 구현

[캡처 staging API](../scripts/capture-staging.mjs)의 captureToStaging(root, metadata, producer, {runId, signal})는 승인된 워크트리의 output/capture-staging/run-UUID에만 새 실행을 할당한다. 같은 UUID는 배타적 mkdir로 거부하며, 기존 output/playwright/contact-surfaces와 원본·공개 에셋을 이동·교체·삭제하지 않는다. 이 API는 브라우저·명령·모델·업로드를 스스로 실행하지 않는다. 신뢰한 producer가 writeOutput(상대 이름, Buffer/Uint8Array)로 출력하고 true를 반환해야 완료 후보가 된다.

metadata는 fixtureId, synthetic, sourceCommit(미확인이면 unknown), invocation 배열, browser{name,version}, viewport{width,height,deviceScaleFactor}, inputs(허용된 저장소 상대 파일 경로)다. Node/platform/arch는 API가 수집하고 commit·browser·viewport·명령은 호출자 보고 값이다. 명령 문자열은 실행하지 않는다. 실행 전 입력 바이트를 inputs/에 복사하고 출력은 outputs/ 아래에 wx로 쓴다. 입력 파일당 16 MiB/합계 64 MiB, 출력 파일당 32 MiB/최대 256개·합계 256 MiB를 제한한다. 원본 위치·해시와 보관본 위치를 기록하되 sidecar는 보관본을 참조하므로 이후 checkout이 바뀌어도 과거 실행을 현재 입력으로 오인하지 않는다.

새 파일명도 중복·대소문자 별칭·상위 이동·Windows 예약명·링크 경로이면 거부한다. producer가 쓰기 예외를 잡아도 해당 실행은 실패한다. producer 종료 후에는 writeOutput이 닫히며, true·출력 1개 이상·입력 원본/보관본/출력/요청 기록의 해시 불변을 확인한 뒤 닫힌 capture-report.json을 배타적으로 쓴다. 그 뒤에만 공통 v1 execution-record sidecar를 배타적으로 생성하고 status: recorded를 반환한다. 권리는 unknown, 보장은 file-integrity-only, 의미/픽셀 검증은 항상 not-evaluated다. synthetic 파일을 실제 이미지/브라우저 시험으로 계산하지 않는다.

예외·불완전 반환·빈 결과·취소·파일 변경이면 실패/취소 보고서와 부분 파일을 보존하고 성공 sidecar는 만들지 않는다. signal 취소는 협조적이며 임의 프로세스를 종료하지 않는다. report나 sidecar 생성 실패/충돌은 예외로 반환하고 기존 파일을 덮어쓰지 않는다. 보고서의 captureStatus가 completed여도 sidecar 생성 실패일 수 있으므로 API 성공과 유효 sidecar를 함께 확인한다. 새 실행을 자동 정리·자동 재시도하지 않는다.

이것은 trusted callback용 파일 기록 API이며 JS sandbox·비밀값 자동 제거기가 아니다. 직접 fs를 쓰는 callback이나 동시 비신뢰 파일 교체는 보호 범위 밖이다. 입력·명령·메타데이터의 비밀값은 호출 전에 검토한다. 기존 capture-contact-surfaces.js는 변경하지 않았고 아직 이 API를 호출하지 않는다. 따라서 기존 고정 경로의 직접 캡처 명령에 보호가 자동 적용된다고 하지 않는다. 실제 브라우저 어댑터 연결·실제 캡처 실행·전체 생성/내보내기 자동 기록·권리 조사는 미완료다.

합성 임시 파일 검사: node --test scripts/capture-staging.test.mjs scripts/artifact-provenance.test.mjs. 기존 고정 출력 sentinel·원본 보존, 완료 후 sidecar·새 실행 구분, 손상/경로 경계·미완료·취소·최종화 충돌을 검사하며 실제 캡처·공개 에셋 교체·외부 모델 호출은 하지 않는다.
