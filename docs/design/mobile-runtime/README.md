# 실제 모바일 관측 화면

> 2026-11-09 현재 기준: 모바일 간략 보기는 [MobileScene](../../../src/mobile/MobileScene.tsx)에서 공통 [Office](../../../src/Office.tsx) 렌더러·12방 선택·공통 좌석/접점·표시 상한을 사용한다. [현재 제품 계약](../../CURRENT_CONTRACT.md)과 후속 [모바일 방 상호작용](../mobile-room-interactions/README.md)이 현행 기준이다. 아래 최대 3방·420ms·c603ac4·173개 시험 등의 설명은 2026-10-27 최초 모바일 구현 이력이며 현재 장면 또는 전체 시험 수가 아니다.

2026-10-27 · #67 / PR #70. 별도 시안 경로 대신 앱 `/`에서 모바일 UI를 사용한다. `src/App.tsx`의 기존 snapshot/SSE와 필터·외형 상태를 공유한다. 너비 680px 이하, 또는 터치/coarse 입력이고 1024px 이하이면 모바일 화면을 선택한다. 그 밖의 데스크톱은 기존 화면을 사용한다.

## 동작

- 간략 보기는 관측된 직원·작업실 최대 3곳을 조합한 Canvas와 직원 목록, 최근 이력을 표시한다. 직원 선택과 장소 설명은 HTML 버튼으로도 제공한다. 고정 배너 속 가짜 직원은 없다.
- 상세 보기는 2열 직원 카드, 선택 직원의 실제 작업·파일/웹 대상·관측 시각·상태 근거와 외형 선택을 표시한다. 8명 단위 더 보기로 긴 목록을 제한한다. 가로 회전에도 상세 보기와 선택을 유지한다.
- 장소는 업무 목적의 시각화다. 수동 지정과 마지막 관측을 구분한다. Work 목록 메타데이터·재구성 중인 기록은 실행/장소를 단정하지 않는다. 실패·입력 대기·응답 반환·과거/끊김도 작업 중 애니메이션과 구분한다.
- 새 그림체 4종과 기존 나머지 12종을 각각의 실제 종 이미지로 표시한다. 요청된 작업석·배경을 재사용한다. 이번 UI 통합 때문에 추가 이미지 제작은 필요하지 않았다.
- 작업 탭은 기존 TaskBoard와 실제 저장 API를 사용한다. 탭 전환과 모바일→데스크톱→모바일, 데스크톱→모바일→데스크톱 전환 중 각 화면의 편집 초안을 보존한다. React Activity로 한번 방문한 각 트리의 상태와 DOM 입력을 유지하고 숨김 상태의 효과는 중지한다. 서로 다른 화면의 초안을 합치거나 자동 저장하지 않으며 페이지 새로고침까지 보존하는 기능은 아니다. 비공개 추론을 수집하지 않는다.
- 이미지·건축 메타데이터와 최초 snapshot/SSE에 10초 기한을 둔다. 오류를 표시하고 명시적 재시도로 복구한다. 장면 오류는 프로젝트/빈 화면 전환 뒤에도 보존해 자동 반복 요청을 막는다.
- 읽기/타이핑 프레임은 420ms 단위로 예약한다. 화면 밖·숨김·연결 끊김·오류·동작 줄이기에서는 반복 그리기를 중지한다. 물리 휴대폰의 배터리/FPS 측정 결과는 아니다.

## 검증과 재현

`yarn build`는 타입 검사와 production 빌드를 포함한다. 최신 main c603ac4를 정상 merge한 상태에서 전체 테스트 173개가 통과했다. 브라우저 결과는 이 폴더의 `*-verification.json`과 캡처를 참고한다. 캡처의 세션은 모두 명시적인 합성 데이터다.

검증 서버: `OFFICE_PORT=4334`와 별도 `OFFICE_STATE_FILE`을 지정하고 `yarn tsx scripts/mobile-runtime-probe.ts`를 실행한다. 실제 앱 빌드·HTTP/SSE·보드 핸들러에 메모리 Store와 합성 데이터를 연결한다. 운영 4310 서버나 운영 SQLite는 사용하지 않는다. 동일 서버 상태를 바꾸므로 아래 브라우저 검사는 순서대로 실행한다.

```powershell
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live open http://127.0.0.1:4334
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-runtime.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-runtime-errors.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-pending.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-runtime-rotation.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-desktop-draft.js
```

320/390/430/680px, 데스크톱1280px, touch/DPR2의390↔844 회전, 긴 한국어 이름 30명, 검색·선택·장소/이력 변경, 외형16종, SSE 단일 연결, 실제 보드 POST, 연결/이미지404·디코딩·응답 보류와 명시적 복구를 검사한다. 실기기 Safari/Android 인증·원격 접속·운영 배포 완료를 의미하지 않는다.

초기 회전 검사의 화면 밖 중지 대기는 timeout이었다. 원인은 합성 데이터의 이력이 짧아 실제로 캔버스를 화면 밖에 놓지 못한 검사 조건이었다. 이력을 갖춘 30명 fixture로 수정하고 `getBoundingClientRect().bottom < 0`를 먼저 검증한 뒤 그리기 횟수가 증가하지 않는 것을 확인했다. 상세 탭 상태는 App으로 올려 실제 방향 전환 중 유지하도록 보완했다.

추가 대칭 경계 검사에서는 데스크톱에서 시작한 미저장 한글 초안이 모바일을 거친 뒤 사라지는 실제 회귀를 재현했다(`desktop draft form lost across mobile boundary`). desktopVisited와 대칭 Activity 경계를 추가해 수정했다. 데스크톱 시작 초안의 보존·서버 자동 저장 없음·숨겨진 desktop canvas의 clearRect 횟수 중지·고유 ID·상세 포커스·단일 SSE를 별도 `desktop-draft-verification.json`에 기록한다.

| 간략 | 상세 |
| --- | --- |
| ![간략](compact-390.png) | ![상세](detail-390.png) |

독립 검토: [코드](code-review.md), [UI](ui-review.md). 디자인 계약: `src/mobile/DESIGN.md`. 기존 합성 시안 `/mobile-proof.html`은 별도 에셋 검증 자료로 유지한다.
