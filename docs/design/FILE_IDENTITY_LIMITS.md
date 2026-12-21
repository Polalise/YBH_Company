# 파일 대상 식별 한계 (U014 첫 단위)

선택 세션의 기존 snapshot에서 파일 대상 **표시 기록의 유무**만 확인하고 정규 파일 식별·작업 구간·겹침은 미평가로 둔다. 실제 충돌 탐지나 전체 U014 완료가 아니다. [U013의 제한 SHA 문자열 대조](GITHUB_STATUS.md)도 실제 파일 동일성을 증명하지 않는다.

> 2026-11-22: 위 내용은 기존 snapshot 진단의 계약이다. 후속 로컬 명시 파일 근거와 opt-in 기록 구간은 아래 U014 절을 따른다. 과거 표시명에서 실제 경로/구간을 복원하지 않는다.

공통 진단은 표시용 이름/사건 당시 checkout 미확인/검증된 작업 구간 없음/겹침 미평가를 고정 문구로 설명한다. 보관 범위에 대상이 없으면 미확인으로 표시하며 충돌 없음으로 바꾸지 않는다. 연결 미확인은 마지막 받은 자료임을 표시한다. 과거·복원·부분 자료가 포함될 수 있으며 시간 임계값·현재 작업·진행/완료를 추정하지 않는다.

선택 session ID가 현재 목록에서 유일하고 프로젝트와 공급자·도구 사건 출처가 맞는 보관 자료만 표시 기록 유무에 사용한다. Work·구형 공급자 미확인·누락/중복 참조는 파일 대상 가용성을 미확인으로 둔다. 다른 세션·프로젝트의 같은 이름이나 checkout을 모으지 않는다.

기존 WorkTarget.name은 정제·최대100자·대상 최대3개인 표시 메타데이터다. checkout 밖 원본의 basename과 다른 긴 이름이 같은 문자열이 될 수 있고 그 손실이 개별 필드에 모두 표시되지 않는다. Session.checkout은 현재 목록 값이며 사건 당시 checkout 계약이 아니다. common Git directory는 저장소 묶음이지 동일 working tree/파일 ID가 아니다. 이 진단은 어떤 경로 문자열도 결합·비교·정규화하거나 실제 파일/Git을 조회하지 않는다.

[순수 진단](../../src/file-identity-diagnostic.ts)과 [공통 표시](../../src/FileIdentityDiagnostic.tsx)를 PC/모바일의 선택 세션 근거에 연결한다. 일반 section/list와 native details/summary만 추가하며 새 초점/선택·알림·자동 중단·상태 변경·DTO/API/DB는 없다. 새 UI에는 원문 경로·이름·명령·본문·세션 제목을 출력하지 않는다. 기존 근거 표시와 수집/보관/공개 경계는 변경하지 않는다.

[단위 회귀](../../tests/file-identity-diagnostic.test.ts)와 [SSR 회귀](../../tests/file-identity-diagnostic-view.test.ts)는 basename/긴 이름 손실·다른 checkout/프로젝트·복원/누락·상태 불변·민감 canary를 검사한다. 합성 PC/모바일 키보드/터치와 실제 기기·NVDA·장시간은 구분한다. 정규 식별 계약·사건 checkout·실측 구간·실제 충돌 탐지는 후속이다.

## U014 선택 파일과 기록상 도구 구간 (#343)

[파일 근거](GITHUB_STATUS.md#u013-명시적-파일commit검사-근거-연결-343)에서 명시적으로 선택한 실제 파일의 dev/ino/birthtime 기반 물리 세대 ID와 checkout ID를 사용한다. 같은 basename/내용 hash만으로 파일을 합치지 않으며 다른 working tree는 common Git directory가 같아도 별도다. hardlink처럼 실제 같은 물리 파일인 경우만 ID가 같다. 삭제 후 재생성·이동/실제 FS metadata의 한계와 검사 시점 이후 변경을 구분하며 전역 파일 잠금/소유권으로 사용하지 않는다.

관찰 수집의 `OFFICE_FILE_WORK=1`은 **기본 꺼짐**이다. 켠 서버가 새로 받은 최근2분 이내의 Codex/Claude 편집 요청 중 raw 절대 파일 경로 또는 명시 cwd+상대 경로가 있는 제한 형식만 검사한다. 기존 등록 세션의 해당 checkout 밖·다른 프로젝트·UNC/장치·ADS·예약 이름·`.git`·링크/junction·32단계 초과·20target 초과는 거부한다. basename/잘린 이름·일반 shell/JS wrapper·추정 cwd·과거 복원·시각 불명확/미래5초 초과·오래된 요청·이미 없는 파일은 보강하지 않는다. 파일 내용을 읽지 않고 기본 형식 v1은 물리 ID·checkout ID·수신 시각·형식과 사건 식별의 binding hash만 해당 local event JSON에 보관한다. 이 binding은 행 이식을 발견하기 위한 일치 검사이며 발신자 인증/실제 쓰기 증명이 아니다.

보강 필드 `fileWork`는 로컬/원격 snapshot과 SSE observation 재생에서 제거한다. History/인계 DTO에도 추가하지 않는다. 로컬 전용 근거 API가 최근 최대2,000개 보관 사건을 대조하며 요청 시 현재 등록 checkout을 다시 확인한다. PR #373의 로컬 수동 이력 분석도 별도로 같은 사건 binding/관측 시각/출처를 검증한 물리 세대 ID 상위20개와 각 checkout ID 최대4개를 반환한다. 이 분석은 현재 checkout/파일을 재검사하지 않아 currentState=not-checked로 표시하며 요청 언급 수를 실제 변경량으로 바꾸지 않는다. snapshot/SSE/History/인계 DTO의 보강 필드 제거는 유지한다. 현재 snapshot의 session ID가 유일하고 project/provider/source가 맞으며, proof의 checkedAt이 행 observedAt과 같고 사건 key·tool/turn·세션/프로젝트·source·시각 binding이 맞아야 한다. 선택 checkout 또는 현재 checkout이 바뀌거나 확인 불가능하면 이전 구간을 현재 세션에 이식하지 않는다.

시작/결과와 턴 경계로 **기록상 구간**을 표시한다. 다른 턴의 늦은 결과·역순·중복/모호 호출은 성공으로 보정하지 않는다. 양쪽 종료가 확인된 구간의 시간 교집합 또는 현재 snapshot에도 양쪽 tool ID가 남아 있는 열린 호출 기록만 같은 물리 파일의 참고 안내로 표시한다. 끝이 없는 구간을 무한 기간으로 확장하지 않는다. 이 시각은 제공자 기록상 시각이며 실제 편집 시간/충돌을 측정한 값은 아니다. window 밖/미지원/재시작 복원만 있는 경우 **겹침 미확인**이며 충돌 없음으로 표시하지 않는다.

별도의 **수동 작업 구간 선언**은 서버 시각의 시작/종료와 선택 근거를 연결한다. 관측 구간과 source를 분리하며 실제 파일 작업/활동으로 승격하지 않는다. 선언은 재시작 후에도 보관될 수 있으나 종료 선언 부재가 실제 실행 중을 뜻하지 않는다. 어떤 안내도 다른 세션의 자동 중단·잠금·상태 변경·알림·편집 권한을 만들지 않는다.

구현/회귀: [opt-in metadata](../../server/file-work.ts)·[구간 순수 판별](../../shared/file-work.ts)·[구간/출처/checkout/이식 회귀](../../tests/file-work.test.ts)·[파일/수동 구간 API 회귀](../../tests/task-evidence.test.ts). 실제 제공자 전체 schema·실제 장애/실기기·동시 공격의 완전 격리는 이 제한 기능의 보장이 아니다.

수집은 collector의 비동기 단일 worker·대기열 없음·사건 최대200개·후보 최대20개·500ms 기한을 적용한다. 기한 종료 후 원래 관측만 처리하고 실제 I/O 종료까지 새 수집을 건너뛰며 늦은 결과는 저장하지 않는다. Git 연결 metadata는 파일당4096바이트다. Claude는 원본 main session ID와 명시 cwd가 일치하는 요청만 지원하며 하위 에이전트 경로를 추정하지 않는다.

PR335 후보 `a65dbc051911e01cc956c01133ad56dd1787d3b9`의 `server/file-operation-identity.ts`를 대조하고 bounded metadata·단일 worker·기한 후 결과 폐기 원칙을 적용했다. 전체 후보나 shell/JS operand 추출은 가져오지 않았다. 수신 형식과 인증 한계는 현재 코드와 위 계약이 기준이다.

구간 대조는 입력2,000행·교차 비교10,000회·안내100개에서 실제 계산/할당을 중단한다. 상한 초과는 `limited`와 일부 미평가로 표시하며 빈 결과를 실제 겹침 없음으로 바꾸지 않는다. 최악 입력 회귀는 다수 종료 구간의 무교집합과 다수 열린 호출의 출력 상한을 각각 검사한다.

### 선택한 저장소의 파일 ID 보관 (#335 후속)

`OFFICE_FILE_WORK=1`과 함께 `config/projects.json`의 해당 등록 프로젝트에 `"repositoryFileIdentity": true`를 지정하면 새 편집 요청에만 `ybh-file-work/v2`를 사용한다. 전역 수집이 꺼져 있으면 보강하지 않는다. 전역 수집만 켜고 프로젝트 설정을 생략하거나 불리언 true 이외의 값을 쓰면 v1 JSON과 사건 지문을 그대로 유지한다. 기존 행을 변환하지 않으며 재분류로 저장소 ID를 추가하거나 교체하지 않는다.

등록 루트와 세션 checkout의 Git common directory가 일치하는지 파일 검사 전후에 확인한다. 확인한 common directory와 checkout 기준 상대 경로(구분자 `/`)를 두 원소의 JSON 배열로 직렬화해 SHA-256으로 저장한다. 따라서 같은 저장소의 linked checkout에서 같은 상대 경로의 저장소 ID가 같아도 checkout과 물리 세대는 구별한다. 로컬 `fileWork.repositoryFileIdentities`는 `physicalIdentities`와 같은 순서로 최대 20개이며, 두 배열과 checkout ID·경로 근거·일부 여부를 사건 지문에 함께 묶는다. 서로 다른 hardlink 경로는 같은 물리 ID에 각각 연결될 수 있다.

v2는 각 대상까지 세션 checkout 아래의 디렉터리를 확인한다. 중간에 `.git` 파일이나 디렉터리가 있거나 그 유무를 확인할 수 없으면 요청 전체를 보강하지 않는다. 중첩된 별도 저장소와 같은 common directory를 쓰는 중첩 checkout에 모두 적용한다. 세션 자체가 등록된 저장소의 linked checkout이면 그 루트 안에서 검사한다.

같은 원본 위치와 기록을 다른 세션에서 다시 받아 저장 키가 바뀔 때는 새 수신 건의 원래 v2 지문을 먼저 검사한다. 검증된 근거만 최종 키로 다시 묶고, 기존 세션의 행과 최초 수신 근거는 유지한다. 이미 저장된 손상 행을 소급 복구하지 않는다.

파일 경로 원문과 내용은 이 보강에 저장하지 않는다. 저장소별 ID는 공개 응답·로컬 비교 결과·내보내기에서 제외한다. 경로 이동·파일 교체·hardlink도 [이력 비교의 연결 모순](HISTORY_REVIEW.md)으로 나타날 수 있어 실제 편집 충돌을 뜻하지 않는다. [합성 회귀](../../tests/recorded-file-identity.test.ts)에서 저장 형식, 두 공급자의 수집, 공개 제외와 기간 경계를 검증한다.
