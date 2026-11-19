# 관찰 메타데이터·건강도의 공개 경계 (#165)

기준 main은 #168·#169·#170·#171이 반영된 `b70cff1`이다. 원본 보안 HEAD `14b521a`를 보존하고 `codex/165-p0-health-boundary`에서 최신 코드와 U004 건강도를 재통합했다. 미병합 #167의 실행기·U009 fixture는 이 브랜치에 포함하지 않는다. 이 문서는 해당 보안 후속 코드의 계약이며 main 반영 여부·운영 배포와 구분한다.

## 허용 필드와 상한

`observer.support`: provider/surface/signal/status/reasonCode/scope만 공개한다. 구현에 존재하는 5개 공급자·표면 경로와 5개 신호의 25개 조합을 허용한다. 같은 조합은 한 번만, 입력 앞 100개 중 출력 최대 25개다. status와 reasonCode의 모순은 제외한다. unknown은 unverified-path와 함께 유지한다. runtimeVersion·verifiedAt은 실제 런타임 검증 근거가 없으므로 공개하지 않는다.

`sessions[].observation`: surface/signal/basis/coverage/restoredOnly 및 lastOccurredAt/lastObservedAt/lastLiveObservedAt만 공개한다. 공급자·표면별 지원 신호만 허용하며 입력 앞 100개 중 출력 최대 5개, 중복 조합은 제외한다. 시간은 길이가 제한된 유효 UTC ISO 시각으로 정규화한다. 복원 이력, 수신 시각 누락, 마지막 수신보다 뒤인 live 시각은 live 근거로 공개하지 않는다. Work는 metadata/unknown 범위와 수신 시각만 유지한다.

prompt, 비공개 reasoning, 인증값, 원문 도구 입출력, 설정 객체, raw error, 파일 경로 등 알 수 없는 필드는 위 두 DTO에서 복사하지 않는다. 허용 필드 자체도 열거값·시각·boolean으로 제한한다. 새 객체로 재구성하며 원본·Store·상태·작업 권한을 변경하지 않는다. snapshot 외곽의 sessions 배열·세션 객체·0 이상의 안전한 lastSeq와 존재하는 observer 객체를 검사해 손상 시 응답을 거부한다. 구형 자료에서 해당 필드가 없으면 그대로 유지한다.

## U004 건강도 허용 목록

health는 schema=ybh-observer-health/v1, scope=bounded-observation-metadata 및 local/hooks/catalog 객체가 맞을 때만 공개한다. 형식·버전이 다르거나 필요한 snapshot 배열이 없으면 해당 선택 필드를 생략한다. 구형 자료에 없던 건강도를 새로 만들지 않는다.

원래 health 객체는 복사하지 않고 [건강도 생성기](../../shared/observer-health.mjs)로 다시 구성한다. 상태·카운터는 snapshot의 제한된 원본 메타데이터에서 계산한다. 입력 health의 임의 state·records 등 수치를 신뢰하지 않는다. local의 issues는 입력 앞 16개만 정해진 코드로 필터링하고 출력은 최대 7개, hooks 최대 2개, catalog 최대 1개, limitations는 고정 4개다. 날짜는 해당 생성기의 UTC 형식·길이 검사를 거친다. 카운터는 0 이상의 안전한 정수 또는 null이며 모르는 값을 0으로 바꾸지 않는다.

local은 state/issues/files/sessions/records/restoredRecords/liveRecords/parseErrors/unsupported와 lastPollAttemptAt/lastPollCompletedAt/lastSuccessfulCheckAt/lastEventObservedAt/lastLiveEventObservedAt/lastLiveReceiptStatus 및 선택 lastCompletedPollParseErrors/lastCompletedPollUnsupported/lastCompletedPollDurationMs만 공개한다. lastLiveReceiptStatus는 보관 자료에서 재계산한 8개 고정 코드만 제공하며 주입된 상태 문자열을 신뢰하지 않는다. 완료 poll 증가분은 완료 UTC 시각과 누적 카운터가 함께 유효하고 증가분이 누적 값 이하인 안전한 정수인 경우만 공개하며, 잘못된 값은 null·구형 부재는 부재로 유지한다. hooks는 state/issues/accepted/rejected/pending/lastPollAttemptAt, catalog는 state/issues/sessions/lastSuccessfulCheckAt만 공개한다. raw 오류·prompt·설정·인증값·임의 필드 및 임의 권한은 전달하지 않는다. 시도·완료·마지막 로컬 성공·사건 수신 의미는 [건강도 계약](OBSERVER_HEALTH.md)을 유지한다.

## 표면별 행렬

| 자료/행위 | 로컬 | 원격 |
| --- | --- | --- |
| U001 지원표·관찰 메타데이터 및 U004 건강도 | JSON·초기 SSE·후속 broadcast에서 같은 허용 필드 적용 | JSON 및 주기적 SSE에서 독립적으로 같은 제한 적용 |
| 기존 snapshot·events·directory·history·인계 | 기존 정제·조회 계약 유지 | 기존 조회 계약 유지 |
| execution·meetings 미리보기·결과·본문 | 기존 Host/Origin/manual intent·형식·크기 검사 유지 | GET/HEAD를 포함해 차단, upstream 미접촉 |
| 변경 요청 | 기존 로컬 수동 변경 계약 | GET/HEAD 외 메서드 거부 |

검사 위치는 [공통 경계](../../shared/observation-boundary.mjs), [로컬 HTTP](../../server/http.ts), [원격 중계](../../scripts/remote-gateway.mjs)다. 정제된 관찰 메타데이터가 실행·완료·권한 승격의 근거가 되지 않는다.

## 검증과 남은 범위

합성 canary로 허용되지 않은 필드 유출을 검사한다. 건강도 중첩 객체·잘못된 버전·과장된 카운터·긴 issues·잘못된 시각과 원본 불변/멱등성도 검사한다. 격리된 임시 loopback 서버에서 로컬 JSON·초기 SSE·broadcast 및 원격 JSON·SSE를 검사하며 기존 Host/Origin/manual intent·본문 제한·원격 메서드·execution/meetings 차단 회귀를 함께 실행한다. snapshot 오류 응답의 raw canary, 잘못된 JSON·외곽 형식·16MiB 초과 응답 및 다음 구형 정상 응답의 회복도 검사한다. 원격 `/api/snapshot`의 upstream 오류는 원문 대신 고정된 503으로 전달한다. SSE는 시작 전 고정 503, 시작 후 실패는 연결 종료로 처리한다. 이 정책을 다른 모든 upstream 경로의 새 정제 보장으로 확대하지 않는다. 실제 운영 설정·데이터·외부 모델을 사용하지 않는다.

이 후속은 U001 신규 필드와 U004 건강도의 직렬화 경계다. 기존 snapshot의 다른 모든 필드를 새 allowlist로 바꾸거나 전체 비밀 탐지를 보장하지 않는다. 기존 자유 텍스트 마스킹, History·인계의 정제는 해당 기존 계약의 범위이며 이번 canary 성공을 전체 데이터 무누출 인증으로 확대하지 않는다. 실제 기기·공급자 Hook 런타임·운영 인증/터널 설정은 미검증이다. Work 정리를 전체 데이터 삭제 완료로 표현하지 않는다. U010 전체 완료는 후속 독립 검토와 통합 평가가 필요하다.

U004 선택 `lastCompletedPollDurationMs`는 유효한 완료 시각과 함께 0 이상의 안전한 정수 또는 null만 재구성한다. 원본 단조시계 값·시작 시각·설정·오류를 복사하지 않는다. 부재는 측정 없음이며 0으로 채우지 않는다. 이는 처리 구간 소요로서 사건 수신 지연·벽시계 차·건강함 인증이 아니다.

U004 선택 `local.lastLiveEventObservedAt`는 health 입력값을 전달하지 않고 선택된 codex/claude 소유 세션과 같은 project/source를 가진 명시적 historical:false 사건에서만 재계산한다. 안전한 양수 seq와 유효 lastSeq 범위·UTC 수신 시각을 검사하고 저장 순서 중복/수신 시각 역전은 미확인으로 둔다. raw 사건 본문·경로·발생 시각은 공개 진단에 복사하지 않는다. Hook/Work/복원/플래그 부재는 새 수신 근거로 삼지 않는다. 기존 lastEventObservedAt·상태·카운터의 의미는 바꾸지 않는다.

## U015 문맥 메타데이터 추가

sessions[].context의 모델100자·브랜치200자·고정 source·유효 UTC 시각은 [문맥 계약](SESSION_CONTEXT.md)을 따른다. 로컬/독립 원격 JSON·SSE에서 공통 allowlist로 재구성하고 unknown/prompt/도구 출력/git remote·임의 필드를 복사하지 않는다. 구형 부재·활동 시각·실행 권한 계약은 유지한다. 이 추가를 현재 모델/브랜치·비용/완료 인증이나 전체 공급자 검증으로 해석하지 않는다.

## U001 관측 메타데이터의 실제 달력 시각

관측 생성기와 상세 표시의 [공통 시각 판별](../../shared/observation-support.ts)은 명시 시간대·실제 달력 날짜·시/분/초·밀리초 최대3자리·길이 최대35자를 확인한다. 2월30일·윤년이 아닌 2월29일·24시·초과 정밀도·시간대 부재·손상/비문자 값은 자동 보정하지 않는다. 유효한 오프셋 입력은 같은 순간의 UTC로 정규화하고, 실제 미래 시각은 현재 시각과 비교해 삭제하지 않는다. 이는 달력 검증이며 시계 정확성·지연·현재 활동 인증이 아니다.

생성기는 사건/수신 시각이 모두 유효한 사건만 해당 세션의 관측 요약에 반영하고 Work 목록의 수신 시각이 유효하지 않으면 메타데이터를 만들지 않는다. 상세 화면도 손상된 시각을 미확인으로 표시하며 잘못된 달력 시각으로 새 신호 수신을 만들지 않는다. 원본 사건·Store·상태·건강도 카운터는 변경하거나 복구하지 않는다. 이미 다른 단계에서 보정되어 유효한 문자열이 된 과거 시각의 원래 값을 역추적하지 않는다.

[회귀](../../tests/observation-support.test.ts)는 수정 전 생성기와 상세에서 2개 실패로 자동 보정을 재현하고, 윤년/오프셋·기존 복원/부분/미확인·원본 불변을 검사한다. 기존 공개 경계의 UTC 필드 허용 목록·DTO·API·조회·수집 경로와 지원 표는 유지한다. 전체 U001/U004 수용은 별도다.

## 통합 저장소 진단의 공개 경계

#329의 observer.storage는 publicStorageState로 재구성한다. integrity·backup 고정 상태, 최대32개 입력의 알려진 issue 코드(중복 제거), 0 이상의 안전한 generations 또는 null, 유효 UTC 점검·백업 시각과 안전한 소요 정수만 전달한다. 경로·오류 원문·임의 추가 객체는 복사하지 않는다. 상태나 issues 컨테이너가 잘못되면 storage를 생략하고 건강도는 unknown으로 둔다. 구형 부재는 유지하며 유효한 손상·백업 실패·축소 경고는 보존한다. PC·모바일 안내도 같은 정제를 사용한다. 운영 DB 복구·전체 snapshot 비밀 탐지는 보장하지 않는다.

합성 회귀 tests/storage-observation-boundary.test.ts는 수정 전 추가 필드 노출과 잘못된 issues의 화면 예외를 재현하고 원본 불변·정규화를 확인한다. tests/http.test.ts와 scripts/remote-gateway.test.mjs는 격리 loopback JSON·SSE 및 로컬 broadcast/후속 원격 갱신을 검사한다. 실제 운영 DB·공급자나 터널 수용과 구분한다.

U014 선택 fileOperationIdentity는 shared/file-operation-identity.mjs의 사건/source/live/시각/ID 허용 필드 검사로 로컬 JSON·초기 observation SSE·후속 snapshot·원격 snapshot에 투영한다. 경로·본문·알 수 없는 필드는 제거한다. 수신 시점의 제한적 경로 해석이며 실행 시점 identity·구간·충돌/잠금/완료 인증은 아니다. 자세한 지원/보류는 GITHUB_STATUS.md의 U014 식별 수집 기반 절을 따른다.

U014 sourceStreamId는 새 live Codex/Claude tool 요청/결과의 원본 수신 세대에 한정한64자리 해시다. publicFileOperationEvent가 원문 대신 형식·source·kind·live·시각을 검사해 전달하며 최초 영속 값을 덮어쓰지 않는다. 해당 구간 비교는 실제 실행/충돌 인증과 별개다.
