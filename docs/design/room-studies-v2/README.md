# 방별 구현 시안 v2 — 독립 가구·착석·접근 경로

> 2026-11-09 현재 읽기 경계: 이 갤러리와 layout.json은 2026-10-26 검토 스냅샷이다. 아래 38 작업점과 당시 앱 좌표 차이는 그 시점의 기록이다. 현재 공통 원본은 [room-designs.json](../../../src/office/room-designs.json), 작업점 합계40과 표시 정원은 [현재 계약](../../CURRENT_CONTRACT.md)을 따른다. 스냅샷 수치·심사 원문을 현행 값으로 덮어쓰지 않는다. scripts/room-studies-v2-layout.ts는 현재 공통 데이터의 호환 re-export이며 아래 당시 원본·재현 보장과 구분한다. 현재 데이터로 재생성하면 옛38작업점/좌표/이미지와 달라질 수 있으므로 별도 출력에서 검증하고 보존된 시안 파일은 덮어쓰지 않는다.

2026-10-26 · #61 / PR #63. [이전 시안](../room-studies/README.md)의 엄격 심사에서 확인한 떠 있는 게시판, 원탁/의자 등록 불일치, 작업 구역 밀집과 구현 좌표 누락을 보완했다. **12개 방 × 가구 배치·작업/착석·접근 경로 = 36장**이다. 현재 앱에 적용하기 전의 재설계 제안이다.

[확대 갤러리](review-board.html) · [에셋·배치·작업점·충돌 영역](layout.json) · [경로 검사](geometry-check.json) · [이미지·갤러리 검사](verification.json)

![수정한 방별 구현 시안](overview.png)

## 심사 지적에 대한 수정

| 지적 | 실제 수정 | 확인 범위 |
| --- | --- | --- |
| 벽에서 떨어진 게시판/레일 | 해당 방 조립체를 모두 제거하고 두 지지대·바퀴가 있는 독립 이동식 보드 제작 | 사용자 자리·회의실·검사실·실험실·미팅룸·스튜디오의 보드 지지 구조 |
| 원탁/의자 높이·간격·방향 | 원탁의 바닥 중심을 원본 좌표 `(511.5,600)`, 의자 중심을 front `(255.5,330)` / back `(255.5,310)`으로 등록. 원탁 .9, 의자 1.2 배율과 반전 방향·방사 거리 1.35u 조정 | 원탁 네 자리 가구 배치와 앞을 보는 두 직원의 착석 예시. 뒤를 보는 착석 프레임은 미제작 |
| 빈 공간과 작업석 밀집 | 추가 가구를 일괄 반복하지 않고 작업·검토·검색·제작·대화·대기별로 재배치 | 12개 방의 선언된 바닥 점유 영역 비겹침 |
| 서 있는 직원만으로 착석 검증 | read/type/sit 정적 프레임으로 의자 접점 확인. 키보드·펜 디스플레이를 사용자 쪽으로 조정 | 각 방 첫 두 작업점의 실제 스프라이트 합성. 손끝/연속 동작의 정밀 접촉 보장은 아님 |
| 종별 방향 오류 | 고양이 se / 토끼 sw 등 카탈로그 `nativeFacing`과 목표 방향으로 반전 결정 | 책상 반대쪽을 보던 토끼와 보드를 보는 직원 방향 보정 |
| 출입·경로·좌석 좌표 누락 | 방별 entry, 독립 footprint, station at/approach/owner/pose/facing 추가 | 반경 .25u 직원의 38개 접근 경로와 마지막 좌석 연결 검사 |
| 검사실 설명에 없는 검사 보드 | 실제 체크리스트 이동식 보드와 문서 검토석 구성 | 설명과 보이는 가구 일치 |
| 휴게실/충전실의 반복 독서석 | 업무 책상을 제거하고 독립 안락의자 제작. 휴게실에는 커피 코너, 충전실에는 대기 좌석과 여백 | 두 방 모두 독립 좌석에 착석 예시. 실제 한도·회복·재개 이벤트를 만들지 않음 |

## 방별 보기

| 방 | 가구 배치 | 작업·착석 | 접근 경로 |
| --- | --- | --- | --- |
| 자료실 | [확대](01-reading.png) | [확대](01-reading-people.png) | [확대](01-reading-plan.png) |
| 개발실 | [확대](02-editing.png) | [확대](02-editing-people.png) | [확대](02-editing-plan.png) |
| 사용자 자리 | [확대](03-input.png) | [확대](03-input-people.png) | [확대](03-input-plan.png) |
| 회의실 | [확대](04-planning.png) | [확대](04-planning-people.png) | [확대](04-planning-plan.png) |
| 정보검색실 | [확대](05-searching.png) | [확대](05-searching-people.png) | [확대](05-searching-plan.png) |
| 서버실 | [확대](06-executing.png) | [확대](06-executing-people.png) | [확대](06-executing-plan.png) |
| 검사실 | [확대](07-review.png) | [확대](07-review-people.png) | [확대](07-review-plan.png) |
| 실험실 | [확대](08-testing.png) | [확대](08-testing-people.png) | [확대](08-testing-plan.png) |
| 공동 미팅룸 | [확대](09-meeting.png) | [확대](09-meeting-people.png) | [확대](09-meeting-plan.png) |
| 제작 스튜디오 | [확대](10-production.png) | [확대](10-production-people.png) | [확대](10-production-plan.png) |
| 휴게실 | [확대](11-lounge.png) | [확대](11-lounge-people.png) | [확대](11-lounge-plan.png) |
| 충전실 | [확대](12-quota.png) | [확대](12-quota-people.png) | [확대](12-quota-plan.png) |

## 에셋과 좌표

새 PNG 5종은 이동식 보드·펜 디스플레이·검색 키오스크·안락의자·커피 머신이다. 내장 ImageGen으로 생성했으며 [원본/프롬프트](../../../assets/design-source/room-studies-v2/)와 [배포 등록](../../../public/office-assets/room-studies-v2/catalog.json)에 보존했다. 펜 디스플레이는 투명 외곽 검토 편집의 입력과 정확한 편집 프롬프트도 보존한다. 새 에셋은 이 시안에서만 로드하며 운영 카탈로그에는 등록하지 않았다.

원본 알파를 유지한 비례 축소와 투명 프레임 배치만 수행한다. 알파 임계값 200은 실루엣 경계 측정에만 쓰며 픽셀 삭제·매트 생성에 사용하지 않는다. 앵커는 바닥/상판 지지점의 수동 추정값으로, 정밀 3D 측량값이 아니다. 책상 위 기기는 `support`로 지지 가구를 연결한다.

`scripts/room-studies-v2-layout.ts`가 새 배치의 원본이다. `items`는 독립 가구/소품, `obstacles`는 제안 바닥 점유 사각형, `stations`는 목적점과 접근점이다. 좌석 최종 진입 때는 자신의 의자만 예약 소유 대상으로 통과하고 다른 가구는 통과하지 못한다. 경로선은 가구 아래 바닥에 표시한다. 앞/오른쪽 외곽은 검토용 절개면이며 entry 표시가 실제 문 모델이나 건물 전체 연결을 대체하지 않는다.

서버실은 computer-1/2·rack-1/2·bench·console의 6개 의미 ID를 유지한다. **새 배치 좌표는 현재 앱 좌표와 다르다.** 방 크기 역시 제안값이므로 전체 층에 적용하려면 방 원점·문·예약·충돌·경로를 함께 통합해야 한다.

## 검증 결과와 남은 경계

- 12개 방의 작업·착석 이미지를 원본 크기로 검토했다. 보드 지지 구조, 좌석 비율/방향, 직원의 몸통 보존, 방별 구역 구분을 확인했고 원탁·토끼 방향·휴게실 좌석 방향·기기 위치를 보완했다.
- 38개 목적점의 경로/좌석 연결, 선언된 가구 영역 비겹침, 원본·배포 이미지 33종 해시, 36장의 1600×1200 출력과 가구/직원 잘림 없음, 1440/390px 갤러리 로딩·가로 넘침 없음이 통과했다.
- 전체 테스트 **138개**, 타입 검사와 프로덕션 빌드 통과. 새 테스트는 12개 방 경로와 소유 좌석, 지나치게 좁은 통로 거부, 다른 가구를 관통하는 마지막 진입 거부를 확인한다.
- 판정은 **수정 시안으로 검토 가능**이다. 선언된 영역 기준의 경로 검사이며 모든 래스터 발/그림자/내부 소품의 정확한 물리 점유, 실제 동시 보행, 16종 착석, 뒤를 보는 착석, 손끝/상판 가림 마스크·연속 동작, 앱 이벤트 연결을 완료했다는 뜻은 아니다. 관측 없는 휴식/한도 상태도 만들지 않았다.

```powershell
node --import tsx scripts/run-room-capture.mjs --root . --cli <existing-playwright-cli.js> --case render-v2
# 보존된 docs의38작업점/36이미지를 독립 재검사할 때:
node --import tsx scripts/run-room-capture.mjs --root . --cli <existing-playwright-cli.js> --case verify-v2
yarn test
yarn build
```

렌더링은 4399의 정적 Vite/Chromium만 사용하며 종료 시 서버/브라우저를 닫는다. 운영 4310과 DB는 건드리지 않는다. 생성 이미지는 저장된 원본으로 재현하며 재렌더 과정에서 다시 생성하지 않는다.

작업: 방별 시안 재작업 / 읽음: INDEX·CLAUDE, 기존 시안 심사·COMMON·IMPLEMENTATION_PLAN §2~6, 실제 Sprite/건축/좌표 계약, imagegen 스킬 / 확인: 독립 에셋·위 결과 / 미확인: 위 경계 / 다음 조건: 운영 통합 요청 시 현행 전체 층·예약·충돌 계약을 다시 대조한다.

한도는 사용 가능으로 조회됐으나 모델별 적용 한도와 secondary가 null이어서 모든 초기화 조건을 확정하지 못했다. 전역 지침에 따라 임의 heartbeat를 등록하지 않았으며 실제 한도 오류도 관측하지 않았다.


## #399 실행별 캡처와 역사적 표본

`render-v2`는 이 문서의 보존 layout.studies38개 작업점을 명시적으로 선택하고 현재 렌더러로36장1600×1200 PNG·overview·layout/geometry/render-check/review-manifest·review-board·verification을 새 UUID staging에 만든다. 생성한36장의1440/390px decode·깨짐0·넘침없음을 검사한 뒤에만 완료 후보로 기록한다. `verify-v2`는 새 렌더 run을 자동 선택하지 않고 기존 docs의 보존 layout/36PNG/36reports/38경로·선언한 원본/배포/참조 SHA를 독립 검사한다. 두 명령의 입력/출력 UUID와 source를 구분한다. 기존 docs/public와 옛 검토 수치는 바꾸지 않는다.

현재 공통 기본40개 작업점은 그대로다. 명시된legacy38과 현재40을 같은 수용으로 세지 않는다. 현재 v2 렌더러는 cat/rabbit sit-back 두 자산을 추가로 로드하므로 새 렌더의 실제 선택 자산은35개다. 역사적layout33개와 이2개현재렌더 의존성을 별도 필드로 기록하고 추가 원본 참조/배포 바이트도 SHA·입력 상한에 포함한다. 구형 render/verify 두 진입점은 고정 docs 쓰기 전에 대체 명령을 안내하고 거절한다.

위 명령은 이미 있는 자산을 읽는다. 자산 재생성·공개 채택은 별도 기계 recipe의 범위다. 실행은 소유 static/Vite·고유 Playwright CLI·임의loopback만 사용하며 수집기/DB/provider/model0이다. 직접 고정4399나 운영4310/4311을 사용하지 않는다. CDP 실행 파일 근거가 없으면 browser binding은unknown이며 설치 메타데이터나 과거 성공을 대신 붙이지 않는다. 입력 보존/권리/재현 한계는 [출처 계약 #399](../../ARTIFACT_PROVENANCE.md#399-room-studies-캡처와-갤러리-qa)를 따른다.
