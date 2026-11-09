# 시안 배치의 실제 관측 화면 반영 · 1차

> 2026-11-09 현재 읽기 경계: 아래는 2026-10-26 1차 반영 당시의 시안·원점·배치·검증 이력이다. 현재 원본은 [room-designs.json](../../../src/office/room-designs.json)과 [room-design.ts](../../../src/office/room-design.ts), 편집·접점은 [배치 편집 계약](../LAYOUT_EDITOR.md)을 따른다. 표시 정원·모바일 공유 렌더러는 [현재 공간 계약](../../CURRENT_CONTRACT.md), 이후 접점 변경은 [접촉 표면](../contact-surfaces/README.md)을 확인한다. 과거 시안의 좌표 일치를 현행 전체 좌표 일치로 해석하지 않는다.

2026-10-26 · #61 / PR #63. 사용자의 “시안 기반으로 엄격하게 구현, 1차는 배치만” 요청에 따라 **실제 `src/Office.tsx` 렌더러**를 변경했다. 운영 4310 서버·DB·main 작업 트리는 수정하지 않았다.

## 반영 기준

[연결 사무실 시안](../office-proposal/README.md)의 전체 층 원점·방 크기·벽·출입구, [v2 방별 배치](../room-studies-v2/README.md)의 개별 가구를 사용한다. 시안과 실제 화면은 `src/office/design-furniture.ts` 렌더러를 공유한다. 가구 키·원점·dx/dy·배율·반전·깊이·피벗을 그대로 읽으며 PNG 픽셀은 바꾸지 않았다. 이전의 방 전체 조립 이미지와 임의 벡터 가구는 관측 화면에서 제거했다.

전체 탭의 12개 방은 시안과 같은 세계 좌표다. 기존 작업/검증/협업 탭은 각 방의 내부 배치를 보존하면서 필요한 방만 따로 묶는 기존 동작을 유지한다. 확대 탭은 방의 로컬 원점을 0으로 옮겨 그리며 가구의 상대 좌표와 크기는 같다.

## 기존 동작 보존

방당 4명, 서버실 6명, 전체 24명 제한과 초과 세션 선택을 유지한다. 기존 착석 정책(일반 방 첫 작업자, 서버실 컴퓨터 2석, 공동 미팅룸 앞 2석)을 확장하지 않았다. 시안의 의자 접근점은 이동 목표이고, 착석 그림만 시안의 의자 좌표와 접점 보정으로 표시한다. 그림자·선택 링·상태 표시·선택 영역도 그 표시 위치에 맞춘다. 새 가구가 없는 추가 예약은 충돌 없는 대기 위치를 사용한다.

새 배치의 소수점 원점에 대응해 A* 마지막 구간을 충돌 검사 후 정확한 목표에 연결한다. 기존 두 명 이동 제한·많은 동시 변경의 최종 위치 배치·reduced motion은 유지했다. 새로운 작업 행동, 모든 의자 동시 사용, 손 접점 애니메이션, 뒤쪽 착석 프레임, 군중 이동은 이번 범위에 없다. 16종 전체의 모든 가구 접점을 전수 승인한 결과도 아니다.

## 검증

- `yarn test`: **144/144 통과**. 새 테스트는 시안 원점/벽/충돌 영역, 소수점 목표 도착, 새 가구의 DPR1 로딩과 오류 재시도를 검사한다.
- `yarn build`: 타입 검사 및 프로덕션 빌드 통과.
- `node scripts/verify-layout-phase1.mjs`: 격리 HTTP/SSE fixture(4398, 수집기·DB 없음)에서 12개 방의 전체/확대 가구 transform 동등성, 서버 6지점/2착석/2랙 작업자, 예약 유지, 초과 3명 선택, 카메라 복원, 클릭 선택, 390px 모바일 overflow/캐릭터 잘림, 브라우저 오류 없음 확인. [결과 JSON](verification.json).
- 기존 이미지 working-set 예산 검사에 새 5종 PNG를 포함했으며 64MiB 한도를 통과했다. 새 가구는 원본 2x 프레임으로 DPR1/2에서 같은 크기·피벗을 사용한다.
- UI detector: `src/Office.tsx` 보고 0건. 독립 시각 검토는 별도 REVIEW.md에 기록한다.

[전체 관측 예시](overview-live.png) · [개발실 4명](development-live.png) · [서버실](server-desktop.png) · [서버실 모바일](server-mobile.png) · [데스크톱 전체 화면](desktop.png) · [모바일 전체 화면](mobile.png)

서버실/검증실 PNG는 기존 검증 스크립트의 Canvas 영역 캡처다. Canvas 위에 있는 초과 인원 안내와 일부 카메라 바는 크롭 경계 밖이며, UI 전체는 desktop.png/mobile.png에서 확인한다. 기존 모바일 상단 상태 문구의 겹침은 이번 배치 변경에서 손대지 않은 관측 chrome의 후속 과제다.

방별 순수 Canvas 배치 이미지(직원 없음, 주변 DOM의 빈 상태 안내 제외):

| 자료실 | 개발실 | 사용자 자리 | 회의실 |
| --- | --- | --- | --- |
| [보기](rooms/reading.png) | [보기](rooms/editing.png) | [보기](rooms/input.png) | [보기](rooms/planning.png) |

| 정보검색실 | 서버실 | 검사실 | 실험실 |
| --- | --- | --- | --- |
| [보기](rooms/searching.png) | [보기](rooms/executing.png) | [보기](rooms/review.png) | [보기](rooms/testing.png) |

| 공동 미팅룸 | 제작 스튜디오 | 휴게실 | 충전실 |
| --- | --- | --- | --- |
| [보기](rooms/meeting.png) | [보기](rooms/production.png) | [보기](rooms/lounge.png) | [보기](rooms/quota.png) |

탐색/인계: INDEX의 사무실/배치 경로, CLAUDE.md, 확정범위 첫 구현/후속범위, NAVIGATION 현재 제약, 실제 Canvas·layout·floor-plan·navigation·assets 코드 및 기존 테스트, 연결 시안과 v2 좌표를 확인했다. 후속에서 의자 사용 정책/행동을 확장할 경우 station 예약·모든 종의 착석 접점·이동 검증을 함께 다시 확인해야 한다.

사용량 조회: ordinaryUsageAllowed=true, 주간 6%, normalModelSlug=null·secondary=null로 현재 모델별 모든 적용 한도의 초기화 근거가 불명확하다. 전역 지침에 따라 임의 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.
