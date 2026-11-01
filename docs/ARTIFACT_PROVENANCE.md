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

## P0 실행 보고서의 첫 자동 연결

[실행 보고서 연결기](../scripts/run-provenance.mjs)는 닫힌 output/p0/baseline-<runId>.json에 같은 이름의 .provenance.json을 생성한다. invocation 배열·Node/platform/arch·HEAD와 sourceBefore/After·단계 결과는 해시로 고정된 원본 보고서에 남는다. 현재 checkout의 코드 파일을 과거 입력인 것처럼 추가하지 않으므로 이후 브랜치 전환으로 과거 보고서의 파일 해시가 바뀌지 않는다. Git SHA/소스 해시 추적이며 모든 입력 파일의 별도 원본 아카이브가 완성됐다는 뜻은 아니다.

실행기는 report handle과 배타 잠금 정리 뒤 companion을 만든다. report에는 companion의 상대 이름만 두고, companion만 report의 SHA-256을 참조하므로 자기 해시를 갱신하는 순환을 만들지 않는다. report의 passed는 모든 기록된 단계 성공·생략 없음·sourceStable과 일치해야 한다. 중단/실패는 failed로 남기며 running·불일치·환경 누락은 거부한다. 정리 실패 후 성공 보고서를 인증하지 않는다. companion 생성 실패는 비정상 종료이며, baselineStatus 단독으로 출처 연결 완료를 판단하지 않는다.

같은 닫힌 보고서의 재확인은 기존 recordId/runId와 바이트를 그대로 재사용한다. 변경된 보고서나 손상/다른 내용의 companion은 거부하고 덮어쓰지 않는다. 새 --run은 별도 runId·보고서·companion이다. 생성된 명령 문자열은 기록일 뿐 실행하지 않는다. 권리는 unknown이며 이 자동 연결도 file-integrity-only다. 보고서에는 로컬 경로가 있을 수 있어 외부 반출은 별도 검토하며 자동 업로드하지 않는다.

이 연결은 U008의 검증 실행기 한 경로에 대한 첫 적용이다. 기존 캡처·모델 생성·내보내기 전체의 버전/원본 추적과 권리 조사는 여전히 미완료다. 테스트: node --test scripts/run-provenance.test.mjs. 실패/중단 보고서 사례는 합성 fixture이며 실제 OS 강제 종료 수용 시험과 구분한다.

## 한정된 자료 목록과 mobile-v1 추가 반입

[목록 검사기](../scripts/provenance-inventory.mjs)는 design-source manifest 5개의 명시적 파일 참조만 읽는다. 전체 디렉터리 검색, catalog 내부 확장, 과거 output 캡처 이관은 포함하지 않는다. [목록 스냅샷](provenance/source-inventory.json)은 present 466건과 unresolved-reference 89건을 기록하며 숫자는 중복을 포함한 참조 건수다. 확인 가능한 경로의 누락·선언 해시 불일치는 없었다. 반입 후 유효 sidecar에 포함되지 않은 present 참조는 376건이며 고유 파일 수가 아니다.

명령: node scripts/provenance-inventory.mjs --check. 종료 0은 선택 범위의 확인 가능한 경로·선언 해시와 존재하는 sidecar 검사가 통과했다는 뜻이다. absent sidecar·미이관·unresolved-reference는 완료로 간주하지 않는다. 기존 sourceFile/native의 외부 파일명이나 루트 proof 경로는 허용 경로로 추정하지 않으며 미확인으로 남긴다. 목록에는 현재 SHA-256이 있으나 과거 생성 출처·권리·실행 인증은 없다. 원본에 없는 필드는 보충하지 않는다.

[mobile-v1 반입 기록](provenance/mobile-v1-legacy.json)은 기존 manifest·원본 23개·프롬프트 23개·참조 2개·catalog 1개, 총 50개 일반 파일을 묶는다. 선언된 원본 해시를 대조했고 원본·기존 floor-v4 sidecar는 변경하지 않았다. manifest의 proof 항목은 저장소 루트 HTML이므로 v1 허용 경로 밖이며 이번 묶음에 포함하지 않았다. catalog의 내부 파일과 runtimeIntegrated 표기는 재검증하지 않았다. execution: null, rights: unknown, assurance: file-integrity-only를 유지한다. 기존 생성 도구 표기를 새 실행 근거로 취급하지 않는다.

importLegacyGroup은 누락·잘못된 경로·해시 불일치가 있으면 반입하지 않고 새 목적지만 배타적으로 쓴다. 해결되지 않은 외부 원본 식별자는 반환 목록으로 남긴다. 동시에 다른 작성자가 자료를 교체하는 환경의 보안 경계는 아니며 단일 소유 워크트리에서 사용한다. node --test scripts/provenance-inventory.test.mjs의 합성 fixture는 실제 생성·캡처를 실행한 근거가 아니다. U008 전체 이관·자동 기록·권리 조사는 여전히 미완료다.
