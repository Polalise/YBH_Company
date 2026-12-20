# 모바일 카드 정렬·가로 화면 보완

2026-10-28 · #107. 운영 화면 의도 대조에서 찾은 두 문제를 기존 모바일 디자인 안에서 수정했다.

## 변경

1. 직원 버튼을 상단 기준 flex column으로 만들어 같은 행에서 그림과 제목이 내용 길이에 따라 내려가지 않도록 했다. 세로 카드의 그림 너비/여백과 기존2열은 유지한다.
2. 너비540px 이상·높이500px 이하에서는 프로젝트·검색을 `필터·검색` 버튼으로 접는다. 적용된 필터는 점과 접근성 이름으로 알린다. 버튼을 열면 기존 프로젝트/검색 입력이 나타나며 값은 유지된다. 브랜드/연결 도움말을 한 행에 모으고 카드 그림은 작은 가로 미리보기, 하단 메뉴는 아이콘·글자를 나란히 배치해 본문 공간을 확보한다. 조작 영역44px을 유지한다.
3. 세로에서는 필터 입력이 항상 보이며, 휴대폰 세로 키보드 높이만 줄어도 접히지 않는다. 회전과 desktop→mobile 복귀에 미디어 상태를 다시 읽는다. 접기 상태는 명시적인 aria-expanded/aria-controls 버튼과 hidden 영역으로 관리해 native details의 자동 toggle과 React 상태가 어긋나지 않게 했다. 토글은 실제 표시 중인 expanded 값을 기준으로 한다.

## 전후 비교

기존 실제 운영 touch audit: 이미지/제목 top offset이 같은 행에서3px 대12.8~13.5px로 어긋났다. 740×360에서 bottom nav 시작289px, 제목336.5px, 첫 카드412.6px로 내용이 첫 화면 밖이었다.

수정 후 합성 긴/짧은 한국어 이름·요약을 섞어 같은 행의 그림/제목 offset 차이 <0.5px를 확인했다. 740×360에서 첫 직원 이름 top208.39/bottom258.77px, nav 시작306px로 이름 전체가 메뉴 위에 보인다. 568×320도 이름 전체 노출과 가로 overflow 없음을 검사했다.

## 검증

- `yarn build`: 타입 검사·production 빌드 통과.
- `yarn test`: 전체231개 통과.
- `scripts/mobile-runtime-probe.ts`, OFFICE_PORT4337: 실제 HTTP/SSE 핸들러와 메모리 Store, 명시적인 합성 데이터 layout scenario. 운영 DB를 사용하지 않는다.
- `scripts/verify-mobile-layout-fix.js`: 320/360 카드 정렬,740/568 가로 이름 노출,44px 조작, 필터 열기·적용 표시·회전 후 프로젝트/검색/선택/탭 유지, 세로 키보드 높이, 빈 상태, Enter 조작, desktop→mobile 재활성화6그룹 통과.
- 기존 모바일 runtime 회귀5그룹: 공유SSE, 검색/선택/외형, 연결복구, 상태 진실성, 초안/실제 보드 API 경로 통과.

브라우저 Result는 browser-verification.json과 regression-verification.json을 참조한다.

2026-11-09 증거 대조: regression-verification.json은 ../mobile-runtime/functional-verification.json과 SHA256 2C86B61801D8B934BB55B4C0A93ECD22DE30680075C75C07C402A267A2CAD4AB로 동일하다. 별도 실행 출처가 확인되기 전에는 이 회귀 JSON을 공유·참조 증거로 취급하고 두 독립 실행이나 추가 통과로 합산하지 않는다. 원본 JSON과 당시 본문은 보존한다. 캡처는 DPR3 touch/coarse PC Chromium 모바일 환경이며 실제 휴대폰 인증이 아니다. 실물폰/Android 실행 접근의 기존 차단을 우회하지 않았다.

초기 native details 구현에서 회전/재활성화 중 toggle 상태 경합을 확인해 명시적 제어 버튼으로 교체했다. 포커스된 검색 필드가 있던 회전에서는 입력을 보존하고 React의 미디어 상태가 반영된 후 접기 결과를 검사한다. 실패 시 남던 테스트 context도 finally로 정리해 SSE 개수 검사가 다른 검증 창의 연결을 잘못 세지 않게 했다.

## 화면

- [360px 세로](portrait-360.png), [320px 세로](portrait-320.png)
- [740px 가로](landscape-740.png), [568px 가로](landscape-568.png)
- [필터 열림](filter-open-740.png), [검색 결과 없음](empty-landscape.png)

독립 검토: finish-review.md. 현재 디자인 계약: src/mobile/DESIGN.md.

## #401 layout capture profile

verify-mobile-layout-fix.js는 `node scripts/run-mobile-runtime-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로> --case layout`으로 실행한다. 새 소유 메모리 fixture의 기존 layout scenario와 고유 CLI 세션을 사용하며 외부 base/token/임의 script를 받지 않는다. 직접 fixed-path run-code는 거절한다.

DPR3의360/320 portrait,740/568 landscape와 빈 화면5 PNG를 UUID staging으로 기록한다. 카드 상단 정렬·44px target·필터/검색/선택/탭·회전/키보드 높이·desktop 왕복 의도를 유지하며 비어 있는 card 배열의 정렬 검사를 성공으로 세지 않는다. 고정 docs 이미지를 덮어쓰지 않고 실패·부분 자료·서버와 CLI 종료 확인을 보존한다. 합성 터치 검증이며 물리 기기/IME/NVDA 수용이 아니다.
