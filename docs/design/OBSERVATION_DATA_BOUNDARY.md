# U001 관찰 메타데이터의 공개 경계 (#165)

이 첫 구현은 #168의 U001 DTO에 의존한다. `codex/165-p0-observation-boundary`는 #168 HEAD `1bbd977`에서 분기했으며 main 적용 전 #168의 선행 병합 또는 같은 변경의 통합이 필요하다. #167·#169는 이 브랜치에 포함하지 않는다.

## 허용 필드와 상한

`observer.support`: provider/surface/signal/status/reasonCode/scope만 공개한다. 구현에 존재하는 5개 공급자·표면 경로와 5개 신호의 25개 조합을 허용한다. 같은 조합은 한 번만, 입력 앞 100개 중 출력 최대 25개다. status와 reasonCode의 모순은 제외한다. unknown은 unverified-path와 함께 유지한다. runtimeVersion·verifiedAt은 실제 런타임 검증 근거가 없으므로 공개하지 않는다.

`sessions[].observation`: surface/signal/basis/coverage/restoredOnly 및 lastOccurredAt/lastObservedAt/lastLiveObservedAt만 공개한다. 공급자·표면별 지원 신호만 허용하며 입력 앞 100개 중 출력 최대 5개, 중복 조합은 제외한다. 시간은 길이가 제한된 유효 UTC ISO 시각으로 정규화한다. 복원 이력, 수신 시각 누락, 마지막 수신보다 뒤인 live 시각은 live 근거로 공개하지 않는다. Work는 metadata/unknown 범위와 수신 시각만 유지한다.

prompt, 비공개 reasoning, 인증값, 원문 도구 입출력, 설정 객체, raw error, 파일 경로 등 알 수 없는 필드는 위 두 DTO에서 복사하지 않는다. 허용 필드 자체도 열거값·시각·boolean으로 제한한다. 새 객체로 재구성하며 원본·Store·상태·작업 권한을 변경하지 않는다. snapshot 외곽의 sessions 배열·세션 객체·0 이상의 안전한 lastSeq와 존재하는 observer 객체를 검사해 손상 시 응답을 거부한다. 구형 자료에서 해당 필드가 없으면 그대로 유지한다.

## 표면별 행렬

| 자료/행위 | 로컬 | 원격 |
| --- | --- | --- |
| U001 지원표·관찰 메타데이터 | JSON·초기 SSE·후속 broadcast에서 같은 허용 필드 적용 | JSON 및 주기적 SSE에서 독립적으로 같은 제한 적용 |
| 기존 snapshot·events·directory·history·인계 | 기존 정제·조회 계약 유지 | 기존 조회 계약 유지 |
| execution·meetings 미리보기·결과·본문 | 기존 Host/Origin/manual intent·형식·크기 검사 유지 | GET/HEAD를 포함해 차단, upstream 미접촉 |
| 변경 요청 | 기존 로컬 수동 변경 계약 | GET/HEAD 외 메서드 거부 |

검사 위치는 [공통 경계](../../shared/observation-boundary.mjs), [로컬 HTTP](../../server/http.ts), [원격 중계](../../scripts/remote-gateway.mjs)다. 정제된 관찰 메타데이터가 실행·완료·권한 승격의 근거가 되지 않는다.

## 검증과 남은 범위

합성 canary로 허용되지 않은 필드 유출을 검사한다. 격리된 임시 loopback 서버에서 로컬 JSON·초기 SSE·broadcast 및 원격 JSON·SSE를 검사하며 기존 Host/Origin/manual intent·본문 제한·원격 메서드·execution/meetings 차단 회귀를 함께 실행한다. snapshot 오류 응답의 raw canary, 잘못된 JSON·외곽 형식·16MiB 초과 응답 및 다음 구형 정상 응답의 회복도 검사한다. 원격 `/api/snapshot`의 upstream 오류는 원문 대신 고정된 503으로 전달한다. SSE는 시작 전 고정 503, 시작 후 실패는 연결 종료로 처리한다. 이 정책을 다른 모든 upstream 경로의 새 정제 보장으로 확대하지 않는다. 실제 운영 설정·데이터·외부 모델을 사용하지 않는다.

이 첫 단위는 U001 신규 필드의 직렬화 경계다. 기존 snapshot의 다른 모든 필드를 새 allowlist로 바꾸거나 전체 비밀 탐지를 보장하지 않는다. 기존 자유 텍스트 마스킹, History·인계의 정제는 해당 기존 계약의 범위이며 이번 canary 성공을 전체 데이터 무누출 인증으로 확대하지 않는다. 실제 기기·공급자 Hook 런타임·운영 인증/터널 설정은 미검증이다. Work 정리를 전체 데이터 삭제 완료로 표현하지 않는다. U010 전체 완료는 후속 독립 검토와 통합 평가가 필요하다.
