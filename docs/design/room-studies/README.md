# 실제 에셋으로 배치한 방별 구현 시안

**후속 심사 반영:** 이 버전은 게시판 지지 구조·좌석 등록·접근 좌표 문제가 확인된 비교용 이전안이다. 최신 구현 시안은 [독립 가구·착석·접근 경로 v2](../room-studies-v2/README.md)를 사용한다.

2026-10-26 · 이슈 #61. 기존 콘셉트 그림을 다시 생성하는 대신, 현재 배포용 PNG **28종**을 실제 렌더러로 배치했다. 12개 방마다 **가구 배치본 / 직원 크기 비교본**을 제공한다. 방 크기와 가구 배치는 이번 제안이며 운영 앱에 적용한 결과가 아니다.

[방별 확대 갤러리](review-board.html) · [배치 좌표·에셋·출처 해시](layout.json) · [파일/화면 경계 검사](verification.json)

![12개 방 한눈에 보기](overview.png)

| 방 | 배치 의도 | 가구 배치 | 직원 크기 비교 |
| --- | --- | --- | --- |
| 자료실 | 뒤쪽 서가 2개와 독립 독서석 2개 | [확대](01-reading.png) | [확대](01-reading-people.png) |
| 개발실 | 작업석 2개를 엇갈리게 배치하고 앞쪽 여백 확보 | [확대](02-editing.png) | [확대](02-editing-people.png) |
| 사용자 자리 | 브리핑 가구와 독립 기록석 분리 | [확대](03-input.png) | [확대](03-input-people.png) |
| 회의실 | 기존 보드·회의 테이블과 보조 수납 | [확대](04-planning.png) | [확대](04-planning-people.png) |
| 정보검색실 | 검색 장비와 별도 자료 확인석 | [확대](05-searching.png) | [확대](05-searching-people.png) |
| 서버실 | 독립 랙 2개·콘솔 작업석 2개·정비 수납 2개 | [확대](06-executing.png) | [확대](06-executing-people.png) |
| 검사실 | 검사 장비와 별도 재검토 독서석 | [확대](07-review.png) | [확대](07-review-people.png) |
| 실험실 | 다기기 장비·별도 실행석·테스트 랙 | [확대](08-testing.png) | [확대](08-testing-people.png) |
| 공동 미팅룸 | 독립 원탁·의자 4개·기록석·서가 | [확대](09-meeting.png) | [확대](09-meeting-people.png) |
| 제작 스튜디오 | 제작 장비와 독립 편집석 분리 | [확대](10-production.png) | [확대](10-production-people.png) |
| 휴게실 | 소파·커피 테이블과 독립 독서석 | [확대](11-lounge.png) | [확대](11-lounge-people.png) |
| 충전실 | 휴식 가구와 별도 자료 확인석 | [확대](12-quota.png) | [확대](12-quota-people.png) |

## 실제 사용한 에셋과 배치 계약

- 배포 카탈로그 `public/office-assets/full-v3/catalog.json`과 `atlas-index.json`에서 실제 2x PNG를 읽는다. 단색 도형으로 가구를 대체하거나 가구를 새 방 배경에 구워 생성하지 않았다. 기존 원본·배포 PNG도 수정하지 않았다. 이번에는 추가 생성 없이 기존 에셋으로 구성했다.
- 책상·의자·램프·책·모니터·키보드·책장·수납·랙·원탁·미팅 의자·화분은 독립 배치다. 사용자 자리·회의실·정보검색실·검사실·실험실·제작 스튜디오·휴게실·충전실의 주요 가구 묶음은 기존 `rooms/*/assembly-v3`를 **하나의 조립체**로 쓴다. 내부 소품의 독립 이동이나 가림층 분리를 완료한 것으로 보지 않는다.
- 바닥/벽은 앱의 `roomArchitecture` 재질 매핑, 물체는 앱의 `drawSprite`를 재사용한다. 방은 30° 투영과 같은 1u 배율을 쓰고, 전체 폭에 맞춰 카메라 배율만 조절한다. 이미지의 전면·오른쪽은 내부 확인용 절개면이다.
- `layout.json`의 `studies[].items`에 에셋 키·바닥 앵커 x/y·높이 z·선택적 화면 보정 dx/dy·배율·반전·깊이 순서를 저장한다. dx/dy는 1u 화면 길이 단위다. 책상 위 소품은 기존 런타임의 상판 보정값을 사용한다. `assets[]`는 사용한 배포 파일 SHA-256·원본 참조·피벗·실루엣 경계다.
- 고양이·토끼는 서 있는 배치 확인 예시다. 실제 직원·세션·행동·승인·한도 회복을 의미하지 않는다. 의자 착석이나 모든 내부 경로·충돌·접근점 검증은 이번 이미지에 포함되지 않는다.

## 검토와 재현

12개 방 전체를 축소 개요로 검토하고 자료실·실험실·공동 미팅룸을 원본 크기로 확인했다. 24개 이미지가 1600×1200으로 출력되며 사용 에셋 28종의 로딩 실패·실행 오류·이미지 안전 경계 밖 가구는 0개다. 이 자동 경계 검사는 이미지 잘림 검사이며 물리적 가구 비겹침·길찾기 인증이 아니다.

기존 테스트 132개와 타입 검사·프로덕션 빌드가 통과했다. [갤러리 검사](gallery-verification.json)는 1440px·390px에서 이미지 24개 로딩, 깨진 이미지 0개, 가로 넘침 없음과 배포 이미지 28종의 해시 일치를 확인했다.

```powershell
yarn install --frozen-lockfile
node --import tsx scripts/run-room-capture.mjs --root . --cli <existing-playwright-cli.js> --case render-v1
yarn test
yarn build
```

렌더 스크립트는 격리 포트 4399의 정적 Vite 서버와 Chromium만 사용하고 완료/실패 시 종료한다. 수집기·운영 포트 4310·SQLite는 열지 않는다. `overview.png`, 24개 PNG, 좌표/출처 목록과 검사 결과를 재현한다. `review-board.html`은 Creative Production 0.1.25의 공통 `scripts/review_renderer.py`에 `review-manifest.json`과 `detail-review` 프리셋을 전달한 정적 검토 페이지다.

작업: 실제 에셋 기반 방별 구현 시안 / 읽음: INDEX, CLAUDE, FLOOR_ASSETS, CONNECTED_FLOOR, FULL_OFFICE, details/COMMON, ASSETS, 자산/좌표/렌더 코드 / 확인: 실제 PNG 합성·좌표·출처·화면 경계 / 미확인: 좌석/충돌/이동/조립체 내부 가림 / 다음 조건: 앱 반영 시 현재 방 크기·예약·길찾기 계약에 맞춰 별도로 통합한다.

한도 조회는 사용 가능이었으나 `normalModelSlug=null`, `secondary=null`로 모델별 모든 적용 초기화 조건을 확정하지 못해 전역 지침에 따라 임의 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측되지 않았다.


## #399 실행별 캡처 이관

위 재현 명령은 새 UUID의 `output/capture-staging/run-<UUID>`에24장1600×1200 PNG·overview·layout/verification/review-manifest·review-board를 보존한다. 현재 소스 렌더러에 보존된 이 시안의 layout.studies를 명시하고,1440/390px에서24장decode·깨짐0·넘침없음을 실제 CLI로 검사한다. 직접 `render-room-studies.mjs`는 쓰기 전에 대체 명령을 안내하고 거절한다. 별도 구형 `verify-room-studies.mjs`는 이 이관 대상이 아니며, 새 산출물의 갤러리 QA는 새 명령 안에서 수행한다.

기존 docs/public 이미지와 과거 산출물은 덮어쓰지 않는다. 기존 검토 HTML을 새 출력에 그대로 복사하고 상대 PNG 경로를 유지한다. 고유 토큰·임의loopback의 소유 static/Vite fixture와 기존 Playwright CLI만 사용하며 수집기·DB·실제provider/model은 시작하지 않는다. 현재 소스/자산으로 새로 그린 시안이며 과거 픽셀과의 동일성이나 운영 통합을 인증하지 않는다. 입력의 선택 범위·압축/원문 상한·출처/권리 한계는 [출처 계약 #399](../../ARTIFACT_PROVENANCE.md#399-room-studies-캡처와-갤러리-qa)를 따른다.
