# 검증 전용 평면과 서버실 다중 작업 지점

> 공간·모바일 현재 기준 (#164): [공통 계약](../CURRENT_CONTRACT.md)의 room-designs.json 12방·40 작업점과 서버실6/다른방4 표시 상한을 따른다. 모바일은 같은 Office 렌더러·12방 정의를 사용한다. 아래 원문 작성 당시의 좌표 예시·시안·시험 수는 그 범위에 한정하며 공통 원본과 구분한다.

2026-10-26 · 이슈 #47. 사용자가 승인한 첫 구현 범위의 결과다. 운영 서버에는 아직 반영하지 않았다.

## 구현

- `layoutFor(view)`가 방 원점·크기·바닥 외곽·장애물·진입점을 제공한다. 렌더링과 경로 탐색이 같은 평면을 사용한다. 검증 탭은 서버실·검사실·실험실을 연결한 L자 구역이며, 화면 맞춤은 그 구역의 크기를 사용한다.
- 서버실은 8×6.5, 나머지 방은 기존 4×4를 유지한다. 서버실은 전체·검증·방 확대에서 동일한 로컬 크기와 기물 배치를 사용한다. 전체 배치는 커진 서버실과 겹치지 않게 재배치한 중간 단계다. 전체 층 상세 시안의 건축·중앙 공간은 후속 #50 범위다.
- 작업·협업 탭도 실제 포함 방을 압축 배치한다. 자료실은 기존 단일 방 확대다. 자료실의 구획 확장, 나머지 방의 다중 기물 사용은 후속 범위다.
- 서버실 작업 지점은 `computer-1`, `computer-2`, `rack-1`, `rack-2`, `bench`, `console`의 여섯 곳이다. 컴퓨터 두 곳은 기존 착석/타이핑 자세, 랙·정비대·콘솔은 기물을 향한 기존 서 있는 자세를 사용한다. 랙 패널을 만지는 전용 손동작 프레임은 제작하지 않았다.
- ID별 예약을 유지하고 삭제·방 변경 때 해제한다. 정원 초과 시 추가 인원을 목록으로 안내하고 선택한 직원을 여섯 자리 중 하나에 우선 표시한다. 다른 방은 네 명, 통합 화면은 최대 24명이다. 숨겨진 직원의 실제 대기나 참석을 추정하지 않는다.
- 탭별 확대/이동 상태를 저장한다. 탭 전환은 새 평면에 즉시 투영하며 관측된 방 이동으로 연출하지 않는다. 같은 평면에서 활동이 바뀌면 기존 두 명 한도의 경로 이동을 사용한다.

## 에셋과 재현

새 랙은 내장 `image_gen` 도구로 기존 서버실 조립체를 참고해 생성했다. [프롬프트](../../assets/design-source/server-rack-v1.prompt.txt), [원본 및 참조 해시](../../assets/design-source/server-rack-v1.json), [원본 PNG](../../assets/design-source/server-rack-v1.png)를 보존한다. 기존 책상·의자·모니터·수납장을 재사용하며, 가구 크기는 방 확대와 독립적이다.

```powershell
node scripts/prepare-server-rack.mjs
node scripts/build-full-catalog.mjs
node scripts/verify-full-art.mjs
yarn test
yarn build
```

준비 스크립트는 보존한 원본에서 마스터·1x/2x·추가 가구 목록을 재생성한다. 전체 카탈로그 재생성도 `server-furniture.json`을 포함한다. 원본 생성 자체의 비결정성과, 파생 에셋의 재현 가능성을 구분한다.

## 검증

- 전체 테스트 122개, 타입 검사·빌드 통과. 새 평면의 모든 작업 지점 접근·연속 경로·예약 유지/해제·선택 우선 표시·반대 방향 이동 충돌 방지를 포함한다.
- `verify-full-art.mjs`: 원본 27묶음, 카탈로그 279개, 배포 파일 558개의 출처·해시·크기·피벗 검증 통과. 16종과 기존 보행 프레임 수는 유지한다.
- 실제 App/HTTP/SSE를 사용하는 격리 fixture(4397)에서 검증 구역 10명, 서버실 6명/착석2/랙2, 순서 변경, 정원 초과3, 클릭 선택, 카메라 복원을 확인했다. 1440×1000 및 390×844 Chromium에서 브라우저 실행 오류0, 모바일 직원 잘림·페이지 가로 넘침 없음.
- 아래 화면은 합성 검증 데이터이며 실제 직원 활동·기기 터치·군중 보행·모든 종의 손 접점을 검증한 자료가 아니다. 책상 앞뒤의 정밀 신체 합성, 새 패널 조작 애니메이션은 후속이다.

[검증 기록](verification-layout/result.json) · [검증 구역](verification-layout/verification-desktop.png) · [서버실](verification-layout/server-desktop.png) · [서버실 모바일](verification-layout/server-mobile.png) · [검증 구역 모바일](verification-layout/verification-mobile.png)

재현 시 격리 fixture를 별도 터미널에서 실행하고 Playwright CLI로 검사한다. fixture는 수집기와 DB를 열지 않으며 운영 포트는 거부한다. 완료 후 fixture를 종료한다.

```powershell
$env:OFFICE_PORT='4397'
$env:OFFICE_STATE_FILE="$PWD/output/verification-layout/unused.sqlite"
yarn tsx scripts/library-runtime-probe.ts
# 별도 터미널
npx --yes --package @playwright/cli playwright-cli -s=ybh-verification open http://127.0.0.1:4397 --headed
npx --yes --package @playwright/cli playwright-cli -s=ybh-verification run-code --filename scripts/verify-verification-layout.js
```

## 후속 인계

읽은 기준: 루트 INDEX/AGENTS/CLAUDE, 관찰기 확정 범위, 화면·행동 기준 §5~7, 루트/office DESIGN, FULL_OFFICE/NAVIGATION, 관련 렌더링·상태·경로 코드. 전체 층 후속 담당과 #47 → #50 순서로 합의했다. #50은 이 API를 재사용하고 서버실 로컬 크기·작업 지점·장애물 및 검증 평면을 보존한다. 다른 방의 크기를 변경할 때는 가구·작업 지점·장애물을 함께 재설계한다.

한도 재개 예약: 계정 조회는 사용 가능/주간18% 사용을 반환했으나 모델별 적용 한도와 5시간 구간은 null이었다. 전역 지침의 모델별 한도 불명확 조건에 따라 heartbeat는 등록하지 않았다. 실제 한도 중단은 관측하지 않았다.
