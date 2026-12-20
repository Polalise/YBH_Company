# 실제 에셋 기반 사무실 구현 시안

> 2026-11-09 현재 읽기 경계: 이 preview·floor-plan.json·PNG·해시·검증 결과는 2026-10-26 시안 묶음이다. 현재 원본 [room-designs.json](../../../src/office/room-designs.json)과 [공간 계약](../../CURRENT_CONTRACT.md)이 이 스냅샷보다 우선한다. 아래 재생성 명령은 당시 제작 절차이며 최신 데이터로 실행하면 이력 산출물을 바꿀 수 있다. 현행 검증은 별도 출력 경로에서 수행하고 기존 검토 산출물·해시는 보존한다.

## U008 proposal 전용 격리 경로 (#413)

현재 builder/verifier의 직접 실행은 고정 docs/public sidecar 및 `.impeccable/review`를 쓰지 않고 거절한다. 새 실행은 committed/clean linked checkout에서 `node --import tsx scripts/run-proposal-capture.mjs --root . --cli <기존-playwright-cli.js>`로 명시한다. 기존 38작업점/46이미지 문서·HTML·PNG는 역사로 보존한다. 현재 선택은 source에서 계산하며 초기 읽기 대조는 40작업점/47이미지였다. 기존 시안 UI의 38 표기도 수정하지 않고 현재 집계와 분리한다. 새 디자인이나 U011 재구현 작업이 아니다.

선택한 소스·세 카탈로그·PNG·명시 프롬프트·실제 경계 helper는 새 UUID의 bounded 입력 묶음과 hash 목록으로 보존한다. root HTML은 office-proposal.html 정확히 하나만 논리 입력으로 허용하며 공통 root/private allowlist를 확대하지 않는다. builder는 단일 HTML과 JSON을 메모리로 만들고 새 `output/capture-staging` run에만 전달한다. 원래 생성기·native 원본/권리·전체 의존성은 미확인이다. 기존 public PNG와 prompt companion을 덮어쓰지 않는다.

기존 전체/12방 좌표·확대/키보드·표시·합성 이동/정지/재개/도착·실제 이미지404/명시 재시도·390 viewport·파일 HTML 오프라인/모션 감소 검사를 유지한다. 키보드는 입력 전후 실제 변위를 비교한다. 저장 버튼의 PNG Blob을 소유 페이지 안에서 포착하고 native click/download를 억제하므로 OS 다운로드 동작의 검증은 아니다. 18개 PNG는 새 UUID 출력에서 헤더·크기·완전 디코딩을 확인한다. 화면 의미/원본 권리·물리 기기 수용으로 확대하지 않는다.

전용 runner는 소유 loopback fixture와 현재 선택된 CLI session만 사용하며 운영/API/SSE/SQLite/provider를 열지 않는다. 알려진 CDP 미가용 조건의 변화 근거가 없어 command-line 조회를 반복하지 않고 browser version/선택 tool 파일의 기록과 실제 binary 귀속 미확인을 분리한다. source/선택 파일의 사후 hash, 출력 전체, CLI/fixture/TCP 정리가 미확인이면 성공 sidecar를 만들지 않고 부분 파일을 보존한다. 실제 실행 수용 기록은 해당 PR/run의 source와 결과로 따로 남긴다.

실제 1회 기록: source 9f8115a397c5bc407b491db69a30faf63e8b7444의 run 67bee9ec-ec4d-4dbd-8174-ab15ece9a6b7은 선택91파일(그중PNG47개와경계helper)의사후SHA일치, 현재12방/40작업점/47이미지/합성24명·12방좌표·키보드변위-40을 확인했다. 18PNG 총20,137,868B와3,400,923B standalone을 새 UUID에 보존했으며 PNG는 staged bytes에서 전부 완전 디코딩했다. API/오프라인HTTP/OS다운로드0, fixture55309 정상닫힘/TCP거절과 해당CLI이름종료·오류0, valid/file-integrity-only sidecar를 확인했다. CLI0.1.25/driver1.66.0-alpha-2026-11-18/browser-reported157.0.8103.80, Vite7.3.7/tsx4.23.15 및 각 owner의 esbuild0.28.2 메타데이터를 기록했다. 실제 browser image 귀속·전체 설치/원본/권리·전체 시각 QA는 미확인이다.

위 9f 실행은 당시 common CLI의 전역 설정·환경 상속을 유지한 자기 이름 session 검증이다. 후속 runner는 414의 순수 child-env/config executor를 읽기 재사용해 새 UUID의 빈 global config/session registry와 명시 chrome channel·headless·isolated 설정을 전달한다. 선택된 CLI source contract와 config SHA를 전후 검사하고, provider/proxy/NODE_OPTIONS/HOME 등 parent 값을 자식에 전달하지 않는 가짜 회귀를 추가했다. 이 정책 보완은 별도 source/CI 검증이며 같은 UI18개를 다시 캡처하거나 9f의 실행을 새 정책 실행으로 재인용하지 않는다. pin/설치 탐색·CDP·OS 설정 변경을 추가하지 않는다.

이하 생성·브라우저 결과와 명령은 당시 기록이다.

2026-10-26 · #61 / PR #63. [방별 v2 에셋과 배치](../room-studies-v2/README.md)를 하나의 층으로 연결한 **실행 가능한 사무실 시안**이다. 관측 화면의 운영 데이터와는 별도이며, 직원은 방마다 두 명씩 배치한 명시적인 합성 예시다.

[시안 직접 열기 — 서버 없이 사용](preview.html) · [전체 층 원본 PNG](floor-overview.png) · [평면·가구·문·작업점·경로](floor-plan.json) · [검증 결과](verification.json) · [사용 에셋·출처 해시](assets.json)

![연결된 전체 사무실](floor-overview.png)

## 실제로 조작할 수 있는 것

- 전체 층과 12개 방 확대. 같은 가구·직원·작업점의 월드 좌표를 유지하고 카메라만 바꾼다.
- 방 이름/바닥 클릭 또는 방 목록으로 이동. 모바일 전체 보기에는 번호·이름·용도를 모두 읽을 수 있는 방 안내를 제공한다.
- 화면 끌기, 화살표 이동, +/− 확대, 맞추기/Escape. 확대 범위는 화면 맞춤 기준 65~300%다.
- 직원 표시와 동선 표시. 동선은 현재 선택한 방의 첫 작업점으로 이어진다.
- 「입구에서 이동」으로 고양이 한 명의 합성 이동 예시를 재생하고 멈춤/계속한다. 방에 있던 같은 고양이를 이동시키므로 인원이 중복되지 않는다. 도착하면 해당 작업점의 자세로 전환한다.
- OS의 모션 줄이기에서는 걷기를 재생하지 않고 도착 위치와 경로를 표시한다.
- 「시안 PNG 저장」은 선택한 전체 층/방을 2560×1800 PNG로 저장한다. 이미지를 잘리지 않게 다시 맞추며 직원/경로 표시 설정을 반영한다.
- 가구 로딩 실패는 오류와 「다시 불러오기」를 표시한다.

`preview.html`은 React 코드·CSS·선택한 PNG와 카탈로그를 한 파일에 넣은 오프라인 결과다. 별도 설치·서버·API 키 없이 브라우저에서 연다. 소스 프로젝트의 개발/프로덕션 빌드에서는 `/office-proposal.html` 경로로 같은 시안을 제공한다.

## 공간과 동선

뒤쪽에 회의실·검사실·실험실·서버실, 왼쪽에 정보검색실·자료실, 오른쪽에 개발실·제작 스튜디오를 배치했다. 공동 미팅룸은 중앙에 두고, 입구 앞에는 사용자 자리·휴게실·충전실을 놓았다. 크림 타일 바닥과 목재 외곽 기단은 한 장의 층으로 이어지며 방 안에는 오크 바닥을 적용한다.

각 방은 두 뒤쪽 벽과 낮은 절개 벽을 가진다. 전면에는 **폭 1.6u 출입구**와 문설주가 있다. 렌더링과 충돌 검사 모두 `wallsFor()`의 같은 선분을 사용한다. 방별 가구·좌석의 원본은 v2를 그대로 사용하고 전체 층 원점만 더한다. 서버실의 6개 의미 작업점 ID도 유지한다.

입구 → 공용 복도 → 대상 방 출입구 → 방 안 접근점 → 좌석/작업점으로 경로를 구성한다. 공용 복도는 다른 방의 내부를 가로지르지 않는다. 방 안에서는 반경 .25u의 몸체와 가구 영역을 검사하고, 마지막 착석 연결에서 자신의 의자만 예약 소유 대상으로 통과시킨다. **새 평면 좌표는 운영 앱의 현행 평면과 다르므로** 운영 반영 때는 방 원점·예약·이동·관측 연결을 함께 통합해야 한다.

이동 예시는 검증한 폴리라인을 보간한다. 현재 시안은 한 명의 보행을 확인하며, 여러 직원의 교차·자리 경쟁·관측에 따른 이동 상태를 구현했다는 뜻은 아니다.

## 실제 화면

[데스크톱 전체](desktop.png) · [개발실 확대](development.png) · [서버실 동선](server-route.png) · [모바일 전체](mobile-overview.png) · [모바일 방 확대](mobile.png)

| 방 확대 | 방 확대 | 방 확대 |
| --- | --- | --- |
| [자료실](rooms/reading.png) | [개발실](rooms/editing.png) | [사용자 자리](rooms/input.png) |
| [회의실](rooms/planning.png) | [정보검색실](rooms/searching.png) | [서버실](rooms/executing.png) |
| [검사실](rooms/review.png) | [실험실](rooms/testing.png) | [공동 미팅룸](rooms/meeting.png) |
| [제작 스튜디오](rooms/production.png) | [휴게실](rooms/lounge.png) | [충전실](rooms/quota.png) |

## 구현과 재현

| 경로 | 역할 |
| --- | --- |
| `src/office-proposal.tsx` / `.css` | 시안 탐색 화면과 카메라·이동·내보내기 조작 |
| `src/proposal/layout.ts` | 방 원점, 벽/문, 복도 그래프와 38개 이동 경로 |
| `src/proposal/scene.ts` | 전체/확대 공통 Canvas 렌더링과 깊이 정렬 |
| `src/proposal/assets.ts` | 실제 에셋 로딩, 오류 처리, 오프라인 파일 매핑 |
| `scripts/build-office-proposal.ts` | 동일 소스의 단일 HTML, 사용 자산 목록과 평면 JSON 생성 |
| `scripts/verify-office-proposal.mjs` | 실제 빌드/오프라인 브라우저 검사와 화면 캡처 |
| `tests/office-proposal.test.ts` | 38개 경로·벽/출입구·보간·방 비겹침 회귀 |

```powershell
yarn test
yarn build
yarn tsx scripts/build-office-proposal.ts
node scripts/verify-office-proposal.mjs
```

검증 스크립트는 4397에서 **정적 빌드만** 열고 브라우저와 서버를 종료한다. 운영 4310·관측 수집기·SQLite는 열지 않는다. 일반 개발 확인은 `yarn design:lab --port 4397`로 실행한 뒤 `/office-proposal.html`을 연다. 검토가 끝나면 해당 정적 서버를 종료한다.

새 이미지 생성은 이번 연결 작업에서 다시 실행하지 않았다. 총 46개 배포 이미지가 기존 5종 새 가구와 건축·가구·직원/보행 프레임을 구성한다. 원본/배포 PNG는 보존하며, 출처 또는 정확한 생성/편집 프롬프트를 PNG 메타데이터나 `.png.json` 동반 파일에 기록한다. 동반 파일은 픽셀과 기존 이미지 해시를 바꾸지 않는다.

## 확인한 결과와 한계

- 전체 테스트 **141개**, 타입 검사·프로덕션 빌드 통과. 기존 앱의 건축 함수는 선택적 벽 선분 인자만 추가해 기본 동작을 보존했다.
- 전체 보기 12개 방·12개 출입구·합성 직원 24명, 방 확대 12종의 원점/가구 좌표 일치, 38개 목적점 경로를 확인했다.
- 확대·키보드 이동·직원 표시, 보행 재생/정지/계속/도착과 인원 중복 없음, 실제 이미지 404 후 명시적 재시도 복구를 확인했다.
- 1920×1200 데스크톱과 390×844 모바일, 오프라인 HTML의 외부 요청 0건, 모션 줄이기, 페이지 가로 넘침 없음, 실행 오류 0건을 확인했다. 추가 독립 검토 결과는 [심사 기록](REVIEW.md)에 기록한다.
- 선언된 몸체/가구 영역의 경로 검사다. 모든 종의 손끝·앞/뒤 가림·착석, 군중 교차, 실제 방 출입문 애니메이션, 현행 관측 화면/SSE와 연결하는 운영 구현은 이 시안의 범위 밖이다. 장식이나 침묵만으로 휴식·한도 회복·성공·실제 회의 참석을 만들지 않는다.

작업: 실제 에셋을 연결한 사무실 구현 시안 / 읽음: INDEX·CLAUDE, v2 시안/좌표·CONNECTED_FLOOR·DESIGN·PRODUCT·건축/자산/길찾기 코드, impeccable 스킬 / 확인: 위 실행 결과 / 미확인: 위 경계 / 다음 조건: 운영 반영 요청 시 현재 전체 층·좌석 예약·관측 상태 연결을 함께 검토한다.

한도 조회는 사용 가능이었지만 모델별 적용 한도와 secondary가 null이어서 모든 초기화 조건을 확정하지 못했다. 전역 지침에 따라 임의 heartbeat를 등록하지 않았고 실제 한도 오류도 관측하지 않았다.
