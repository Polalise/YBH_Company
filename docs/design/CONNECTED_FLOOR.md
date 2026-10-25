# 중앙 공동 공간을 중심으로 연결한 전체 층

2026-10-26 · 이슈 #50. [기준 시안](details/13-floor-layout/c-interaction-v2.png)의 방 관계를 실제 전체 탭에 적용했다. 별도의 큰 배경 이미지를 붙이지 않고, 논리 좌표의 바닥·벽·출입구와 독립 가구를 조합한다.

![전체 층 · 합성 검증 기록](connected-floor/overview-desktop.png)

## 다른 세션과 먼저 합의한 경계

사용자가 「회의실 탭별 레이아웃 로드맵」 채팅 `01a1739c-6c53-7cc2-87b9-a3702337ba3f`와 사전 조율하도록 요청했다. 실제 사용자 요청과 상대 작업을 읽고 양방향 메시지로 다음 분담·순서를 합의한 뒤 구현했다.

| 담당 | 범위·통합 계약 |
| --- | --- |
| 상대 세션 [PR #53](https://github.com/Polalise/YBH_Company/pull/53) | SceneLayout/PlacedRoom, 방별 기물 위치·예약·길찾기, 서버실 8×6.5와 6개 작업 지점, 검증 탭의 L자 평면을 먼저 고정 |
| 이 세션 | 위 커밋 `bb5a95a`를 통합하고 전체 탭의 임시 격자를 시안 관계로 교체. 서버실의 내부 치수·기물/작업 지점·장애물과 검증 탭의 원점/외곽은 보존 |
| 겹치는 파일 | `layout.ts`, `Office.tsx`, `full-assets.ts`, `sprites.ts`, 카탈로그·검사·문서. 공통 API를 별도로 재작성하지 않고 선행 커밋을 통합한 뒤 후속 충돌을 이 세션에서 처리 |
| 인접 영향 | 커진 다른 방이 기존 작업/협업 탭에서 겹치지 않도록 포장 간격만 조정. 각 탭의 새로운 업무 구역 설계나 서버실 행동 추가는 별도 로드맵 범위 |

상대 세션이 #53을 main과 운영 서버에 반영한 것과 이 후속 구현의 배포는 별개다. 이 작업은 운영 4310·운영 DB를 수정하지 않는다.

## 실제 바뀐 구조

- 뒤쪽에 회의실·검사실·실험실·서버실, 왼쪽에 정보검색실·자료실, 오른쪽에 개발실·제작 스튜디오를 놓았다. 앞쪽은 엘리베이터·사용자 자리·휴게실·충전실이다.
- 중앙 미팅 공간은 7.5×7의 열린 공용 바닥으로 만들었다. 각 방과 중앙 사이의 크림 복도가 하나의 층으로 이어진다. 방별 크기를 유지한 채 전체/목적 탭/방 확대에서 원점만 바꾼다.
- `floor-plan.ts`의 벽 선분에서 그리는 벽과 충돌 영역을 함께 만든다. 출입구 두 끝의 문설주도 같은 간격에서 파생한다. 뒤/왼쪽을 무조건 닫아 두던 구조를 공간 방향에 맞는 문으로 바꿨다.
- 기존 가구를 방 그림과 함께 확대하지 않는다. 커진 자료실에는 긴 독서 작업대를, 개발실/스튜디오에는 보조 책상·모니터·의자를 별도로 배치했다.
- 중앙의 원탁·의자 4개는 독립 자산이다. 두 착석 지점과 테이블 옆 두 확인 지점의 좌표를 예약 계약과 공유한다. 이 좌표는 표현 준비이며 실제 공동 참석의 새 근거를 만들지 않는다.
- 자료실의 책·램프를 같은 책상 접점에 등록하고, 완전한 좌석 직원보다 먼저 그려 상체가 책상 이미지에 지워지지 않게 했다. 범용 손/상판 가림 마스크가 완성됐다는 뜻은 아니다.

## 에셋과 재현

[원본 생성 기록](FLOOR_ASSETS.md)의 후보 13종에서 런타임 모듈 13종을 등록했다. 현재 전체 탭에서는 코너 모듈을 제외한 필요한 12종만 요청하며 방 확대에서는 필요한 묶음만 요청한다. 벽·문·기단은 실제 래스터 재질을 정확한 건축 면에 매핑하고, 바닥은 동일 투영의 면으로 합성한다. 넓은 외곽 번짐을 원본에서 임의로 잘라 새 그림이라고 하지 않는다.

원본 알파와 비율은 보존하고, 알파 200 이상 영역으로 측정한 경계에 2px 여유를 더해 빈 패딩을 정리·축소했다. 이 경계는 물리 풋프린트나 좌석 접점의 대체물이 아니다. 구조적 평면 매핑과 등록 좌표는 코드에서 따로 관리한다.

원탁은 높은 받침의 v1 대신 **짧은 다리의 v3**를 내장 ImageGen으로 추가 제작했다. `assets/design-source/floor-v4/runtime/`의 PNG·정확한 프롬프트·참조 해시를 보관하며 이전 원본은 보존했다. 별도 가림/리그를 생성한 것은 아니다. 배포 PNG 26개에는 원래 생성 프롬프트를 `impeccable:prompt` 텍스트 청크로 보존하며, 픽셀이나 네이티브 원본 바이트를 바꾸지 않는다.

```powershell
node scripts/prepare-floor-runtime.mjs --register
node scripts/build-full-catalog.mjs
node scripts/verify-full-art.mjs
yarn tsx scripts/measure-full-working-set.ts
yarn test
yarn build
# 별도 셸: 운영 수집기를 시작하거나 SQLite를 여는 서버가 아니다.
$env:OFFICE_PORT='4398'
$env:OFFICE_STATE_FILE='F:/DevSpace/YBH_Company-floor-assets/output/connected-floor/fixture.sqlite'
yarn tsx scripts/library-runtime-probe.ts
# Playwright CLI 세션에서 scripts/verify-connected-floor.js 실행
```

`prepare-floor-runtime.mjs`는 `floor-assets.json`과 1x/2x 출력을 만든다. `build-full-catalog.mjs`는 #53의 `server-furniture.json`과 새 `floor-assets.json`을 모두 보존한다. 전체 목록은 292개·해상도별 584개 파일이다. 후보 시안/네이티브 원본/런타임 출력의 역할은 구분한다.

## 검증과 실제 한계

- 자료실 상체 가림 회귀 사례와 최신 main의 진행 기록 변경을 통합한 **전체 테스트 132개**, 타입 검사·프로덕션 빌드 통과.
- 모든 방의 대표 위치와 중앙·서버실의 모든 작업 지점까지 입구 경로를 찾고 연속 구간이 벽/가구를 자르지 않음을 검사했다. 목적 탭의 방 비겹침·동일 내부 크기, 서버실 예약/자리 해제/정원 초과/양방향 이동 회귀도 통과했다.
- 실제 빌드 App + HTTP/SSE의 명시적인 합성 기록으로 12개 방·직원 19명, 서버실 6명/착석 2명/서로 다른 6지점, SSE 순서 변경 후 외형/자리 유지, Canvas 선택, 이미지 404와 명시적 재시도 복구를 확인했다. 1920px·390px에서 페이지 가로 넘침·직원 잘림·실행 오류는 없었다.
- 24기록/16종/보행 두 종의 2x 작업집합은 약 **6.60MiB 전송·57.63MiB 디코딩 추산**이다. 8/64MiB 기준 안이며 브라우저/GPU 순간 최고 메모리나 실기기 성능 실측은 아니다. [계산](full-working-set.json).
- 독립 시각 검토는 자료실 접점/상체 가림과 중앙 의자 간격을 두 차례 보완한 뒤 **ship**으로 판정했다. 마지막 판정은 이 두 항목이 해결됐다는 범위다. 기능 검사를 독립 재실행하거나 모든 시점·애니메이션을 인증한 것은 아니다.
- 디자인 감지기의 `#b35353` 색상 자문 1건은 이 작업 전부터 있던 실패 표시 색상이다. 이번 기능에서 바꾸지 않았으며 시각 검토의 두 수정 항목과 구분했다.

[데스크톱 전체](connected-floor/overview-desktop.png) · [자료실](connected-floor/library-desktop.png) · [중앙 공간](connected-floor/central-desktop.png) · [서버실 회귀](connected-floor/server-desktop.png) · [모바일](connected-floor/overview-mobile.png) · [빈 상태](connected-floor/empty-mobile.png) · [검사 기록](connected-floor/result.json)

시안과 픽셀 단위로 동일한 3D 모델은 아니다. 일부 기존 방은 여전히 합쳐진 가구 자산을 재사용한다. 검증 탭/서버실 기능을 보존하므로 시안 축소도보다 큰 서버실을 유지한다. 새 직원 행동, 군중 보행, 모든 장식 의자의 실제 사용, 자동 회의 참석이나 한도 재개는 추가하지 않았다.

작업/읽음: Index의 전체 디자인·기물/이동 경로, scoped DESIGN, NAVIGATION/FULL_OFFICE/ASSETS/IMPLEMENTATION_PLAN, 13-floor-layout/COMMON, 관제 계획의 확정/첫 구현/후속 범위. 확인: 렌더·좌표·예약·경로 계약과 위 검증. 미확인: 범용 가림/추가 자세/실제 모바일 GPU. 다음 확장은 해당 모듈과 개별 A/B 시안의 가구 계약을 먼저 읽는다.

한도 조회의 `ordinaryUsageAllowed=true` 외 `normalModelSlug=null`·`secondary=null`이어서 모든 적용 초기화 조건을 확정하지 못했다. 임의 heartbeat는 등록하지 않았고 실제 한도 오류는 관측하지 않았다.
