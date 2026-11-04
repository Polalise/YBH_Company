# 받은 시각 정보 (U015)

PC·모바일 인스펙터는 마지막 수신 Session의 turnStartedAt·lastEventAt·lastObservedAt을 공통 순수 판별과 컴포넌트로 표시한다. 보관된 턴 시작·보관된 기록 시각·자료 수신을 구분하며 시각 차이·wall clock age·실제 작업/대기 시간·완료/현재 실행은 계산하지 않는다. 개별 필드 시각이며 시계 정확도나 같은 전체 업무의 시작/끝을 인증하지 않는다.

턴 시작은 명시 Codex/Claude 공급자·유효 세션/프로젝트/턴 ID·active/returned/interrupted·복구 표식 없음일 때만 제공 필드를 표시한다. ID/상태 미확인·복구 중은 시작 대응 미확인이다. 시작 미제공을 세션 최초 사건으로 채우지 않는다. Work는 턴 시작을 표시하지 않고 기존 lastEventAt을 대화 목록 갱신, lastObservedAt을 목록 자료 수신으로만 표시한다. 이는 server/work.ts의 source_updated_at/목록 읽기 시각이며 메시지·도구 실행 시각이 아니다. 공급자/세션 참조 미확인은 모든 시각의 의미를 미확인으로 둔다.

35자 이내의 명시 시간대가 있는 초 단위 ISO 날짜와 최대3자리 소수만 받는다. 실제 달력/윤일·시분초·offset을 왕복 검사하고 UTC 밀리초로 표기한다. local date·손상·없는 값·객체는 unknown이며 원문을 표시하거나 coercion하지 않는다. 개별 유효 시각의 역전은 정렬/수정하지 않고 시각 순서 대응 미확인을 표시한다. 초기 일부 수집과 연결 미확인은 별도로 안내한다. 원래 ID·경로·제목·원문은 새 패널에 출력하지 않는다.

새 API/DB/DTO·수집·저장/조회·타이머·전역 이벤트·실행·외부 호출은 없다. 순수 판별 src/session-times.ts → 공통 src/SessionTimes.tsx → tests/session-times.test.ts·session-times-integration.test.ts 순서로 확인한다. 실제 합성 collector→JSON→SSR은 수신 시각 필드·업무 상태/원본 불변과 비공개 값 제외를 검사하며 실제 공급자·장시간/실기기·IME/NVDA 수용을 인증하지 않는다. 전체 U015 작업대·모델/브랜치 DTO와 #167 gate는 미완료다.

재현용 scripts/session-times-probe.ts는 새 증거 폴더·격리 빌드 폴더 인자로 실행하고, 전용 Playwright CLI 세션에서 scripts/verify-session-times.js를 사용한다. 임의 loopback 포트·새 합성 DB·전용 TEMP/TMP/프로필만 사용하며 browser-ready.json 소유 토큰의 POST /__stop으로 정상 종료하고 근거를 보존한다. 연결 오류는 합성 EventSource 오류이며 실제 통신망 장애 수용과 구분한다.

로컬 lastEventAt은 초기 발견/시각 복구의 timeHint로도 채워지므로 마지막 실제 사건으로 인증하지 않는다. 보관된 기록 시각으로 표시하고 발견·복원 보조 값 가능성과 전체 사건 최종 시각 미확인을 안내한다. lastObservedAt도 그 보관 필드의 자료 수신이며 모든 사건 수신/현재 연결을 인증하지 않는다.
