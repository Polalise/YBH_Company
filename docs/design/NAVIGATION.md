# 착석 표시·화면 안정성·복도와 카메라 개선

> 공간·모바일 현재 기준 (#164): [공통 계약](../CURRENT_CONTRACT.md)의 room-designs.json 12방·40 작업점과 서버실6/다른방4 표시 상한을 따른다. 모바일은 같은 Office 렌더러·12방 정의를 사용한다. 아래 원문 작성 당시의 좌표 예시·시안·시험 수는 그 범위에 한정하며 공통 원본과 구분한다.

## 최종 mixed 50 성능 보완

2026-10-27 · 이슈 #101. `46ad2ef`의 합성 50세션·세션당 122이벤트·화면 24명 부하에서 반복 재질 투영과 충돌 샘플링 비용을 확인했다. `architecture.ts`는 투영할 원본 평행사변형의 경계와 2픽셀 보간 여유만 그린다. 원본 자산·배치·깊이 순서는 유지한다. 소스 영역을 줄이면 브라우저 필터링의 미세한 차이는 발생하므로 픽셀 완전 동일을 주장하지 않는다.

`layout.ts`는 선분의 확장 경계와 겹치는 장애물·직원만 점 검사에 넘긴다. 기존 .025 샘플 간격·양끝 포함·실제 충돌 술어를 유지하고, 부동소수점 접선 경계는 보수적 여유로 포함한다. 매 호출에서 다시 선별하므로 동적 점유나 수정된 장애물이 캐시에 남지 않는다. 기존 경로 선택과 새로운 비선별 참조 비교가 통과했다.

같은 입력·검사 하니스의 단일 전후 관측에서 최대 long task는 345→99ms, 타이머 지연 p95는 34.1→15.7ms였다. 양쪽 모두 6,200이벤트·24명·단일 SSE·화면 오류/넘침 없음이다. 마지막 5초의 long task는 양쪽 0개였다. 수집 시간과 시간 기반 SSE 프레임 수는 서로 달랐으므로 전체 수집 처리량 향상이나 모든 기기에서의 FPS·지연 보장으로 해석하지 않는다. 잔여 99ms 긴 작업과 실기기 미검증은 한계다.

50%·DPR1/2·자료실·서버실 300% 비교에서 직원의 바닥 좌표와 이미지 경계는 동일했다. 픽셀 채널의 평균 차이는 모든 사례에서 0.008/255 미만이었다. 전체 검사 225개(직렬), 타입 검사·빌드, 실제 합성 HTTP/SSE 모바일 기능·오류/시간 초과 복구·회전·양방향 초안 보존을 확인한다. 원본 로그와 실패한 검사 조건도 세션별 `output/final-validation-20261027/`에 보존한다. 운영 반영은 별도 실행 결과로 확인한다.

2026-10-25 · 이슈 #40. 사용자 첨부 화면의 몸통 잘림과 깜빡임을 기준으로 이전 구현을 보완했다. 운영 배포 여부는 PR 상태와 별개로 확인한다.

## 수정한 원인

- **잘림:** 가구 조립체의 수평선 아래를 직원 위에 다시 그리면서 의자까지 몸통을 덮었다. 해당 재도색을 제거했다. 현재는 합쳐진 가구 배경 위에 직원 전체를 그린다. 정확한 책상·손·의자의 앞뒤 합성은 개별 전경 자산을 제작해야 한다. 임의 수평선으로 이를 대신하지 않는다.
- **깜빡임:** 필요한 이미지 목록이 바뀔 때 완료된 배치를 null로 돌려 벡터 대체 화면이 나타났다. 새 배치의 이미지가 준비될 때까지 기존 배치를 유지하고, Canvas의 실제 크기가 같으면 픽셀 버퍼를 초기화하지 않는다.
- **복구:** 이미지 오류는 키별로 명시적 재시도까지 유지한다. 실패한 키를 다시 요청하지 않으면서 새로 필요한 다른 정상 이미지는 계속 로드한다. 이전 배치의 다른 이미지가 대기 중이어도 실패를 즉시 기억한다. SSE에 따른 자산 목록 변화가 오류 안내와 재시도 버튼을 숨기거나 실패 요청을 반복하지 않는다.
- **연결 끊김:** 관찰이 중단되면 반복 애니메이션 프레임 예약을 멈춘다. 카메라 조작·크기 변경 등 명시적 화면 갱신은 유지하고, 재연결하면 관측된 활동의 애니메이션을 다시 시작한다. 격리 `scripts/mobile-runtime-probe.ts`에서 `scripts/verify-desktop-resilience.js`로 이미지 실패·정상 이미지 실제 그리기·재요청 억제·재시도·연결 끊김·카메라·재연결을 확인한다.

이미지 응답을 600ms 지연한 Chromium 비교에서 기존 72표본 중 이미지 그리기 0회인 프레임 2개, 수정 후 70표본 중 0개(프레임당 최소 61회 그리기)를 확인했다. 이 수치는 이 재현 조건의 장면 연속성 검사이며 모든 기기에서의 깜빡임 부재나 실제 새로고침 전체 원인의 증명은 아니다. 합성 SSE 갱신 검사에서는 최초 진입 외 문서 이동이 없었다.

## 복도·조작

- 방 크기는 4, 복도 폭은 **1 → 2**, 방 간격은 5 → 6이다. 연속된 따뜻한 바닥과 방향 표시를 더했다.
- 수평·수직 복도에서 진행 방향의 오른쪽 차선을 선호하는 경로 비용을 적용했다. 교차로·방 출입은 공유한다. 보행자 간 거리와 좌석 예약을 유지한다. 최대 두 명 경로 연출, 더 큰 갱신의 즉시 배치는 유지했다. 군중 시뮬레이션을 통과했다고 주장하지 않는다.
- **50~300%** 확대/축소, 화면 맞춤, 드래그 이동을 지원한다. Canvas 포커스 후 `+`/`-`, 방향키, `Home`, `Ctrl`/`⌘`+휠을 사용할 수 있다. 터치 화면은 드래그와 확대/축소 버튼을 사용한다.
- SSE는 카메라를 유지하고, 방 보기 변경·화면 맞춤은 기본 배율과 위치로 돌아간다. 확대 후에도 화면에 그려진 직원 위치로 선택한다. 확대한 화면의 가장자리가 잘리는 것은 뷰포트이며 화면 맞춤으로 전체를 복구한다.

## 시안과 전체 층이 다른 이유

[전체 층 상세 시안](details/13-floor-layout/a-empty-v1.png)은 중앙 미팅 공간을 중심으로 크기·밀도가 다른 방이 연결된 평면이다. 현재 코드는 동일한 4×4 방을 3×4 격자로 놓고 방마다 같은 바닥/벽과 가구 조립체를 사용한다. 시안의 외곽 형태·입구·중앙 공간·방별 크기와 문 구조를 구현한 상태가 아니다.

Canvas 2D가 이를 못 그리는 것은 아니다. 앞선 구현이 재사용 모듈과 고정 격자를 선택했고, 입체적으로 보이는 평면 이미지를 실제 분리된 가구 레이어처럼 취급한 것이 차이의 주된 원인이다. 이전 검증의 선택·연결·대표 좌석 통과는 전체 평면 충실도나 가림 품질을 보장하지 못했다.

시안에 가까운 다음 단계는 방별 크기/위치와 문·중앙 복도를 데이터로 설계하고, 벽·의자·책상·전경을 분리 제작해 같은 좌표에서 합성하는 것이다. 이번 수정은 그 평면 전체의 재제작을 완료했다고 하지 않는다. 넓은 복도·안정적인 표시·카메라 조작을 먼저 적용했다.

## 검증

테스트 **113개**, 타입 검사·빌드 통과. 반대 방향 수평/수직 차선과 먼 방 사이의 교차 이동을 검사했다. 기존 16종·12방·보행/착석·404/503 복구·연결 단절/재연결 브라우저 회귀 검사도 통과했다. 카메라 버튼·키보드·휠·드래그 70px·확대 후 선택·SSE 배율 유지·390px 페이지 넘침 없음 확인.

사용자 첨부 화면을 우선 근거로 삼은 독립 시각 검토는 **`disposition: ship`**, 수정 요구 없음이다. 네 검증 캡처와 표본 코드 범위의 판정이며 정지 이미지로 애니메이션이나 모든 환경의 깜빡임 부재를 독립 인증한 것은 아니다.

[검증 JSON](navigation-verification.json) · [전체 화면](navigation/desktop.png) · [착석 서버실](navigation/server.png) · [24명 전체 층](navigation/floor.png) · [모바일 화면 맞춤](navigation/mobile.png)

화면 자료는 명시적인 합성 검증 예시다. 실제 기기 터치·Safari·Firefox·군중 동시 보행의 성능을 검증한 것은 아니다. 재현: 격리 fixture `yarn tsx scripts/library-runtime-probe.ts`(4316)에서 `scripts/verify-office-camera.js`, `scripts/verify-full-office.js`를 Playwright CLI `run-code --filename`으로 실행한다.


## 사용자 첨부 화면 후속 수정 — 2026-10-26 · #44

위의 2026-10-25 기록 이후, 확대 시 이름의 화면 추종·보행 중 이름 재배치와 뒤쪽 복도의 직원이 서버 랙 위에 그려지는 문제를 보완했다.

- 방 이름은 바닥의 고정 앵커를 따른다. 직원/말풍선과 겹치거나 화면 밖으로 나가면 생략한다. 빈 화면 위치나 가장자리로 이름을 이동시키지 않는다. 보행 중 280개 표시 표본의 좌표 불변, 드래그 70/35px에서 11개 이름의 같은 변위, 300%에서 5개 이름의 투영 좌표를 검사했다.
- 벽은 원본의 투명 윤곽을 유지하는 32개 수직 구간으로 그리며 각 구간의 바닥 깊이로 직원과 정렬한다. 기기 픽셀 경계로 구간을 맞춰 이음새를 없앴다. 바닥을 먼저 그리고, 조립 가구도 직원과 함께 깊이 정렬하므로 뒤쪽 복도 직원 위에 벽·랙이 그려진다. 이전의 몸통을 자르던 수평 띠 재도색은 사용하지 않는다.
- 자료실·개발실의 대표 좌석을 `(1.5, 2.5)`로 옮기고 의자도 같은 좌표를 사용한다. 이동 목표와 렌더링 의자가 같은 함수에서 좌표를 얻는다. 책상/모니터/소품은 한 묶음으로 깊이 정렬한다. 자료실·개발실·휴게실의 착석 높이/수평 오프셋을 각각 보정했다. 휴게실·충전실은 실제 작업 도구가 있어도 휴식 착석 포즈를 쓴다.
- 새 좌석을 포함한 자료실↔개발실·서버실·휴게실 이동을 연속 충돌 검사로 확인했다. 기존의 1인 좌석 예약·3인 대기·최대 2인 보행 한도를 유지한다.

검증: 테스트 **118개**, 타입 검사·빌드 통과. 격리 4316 fixture에서 기존 `verify-full-office.js`(16종 외형·보행 앞뒤 4프레임·12방·착석·오류 복구·SSE 재연결·모바일 DPR2), `verify-office-camera.js`(버튼/키보드/휠/드래그·선택·SSE 카메라 유지), 새 `verify-scene-alignment.js`(보행 중 이름 고정·팬·300%) 통과. Windows의 세로 스크롤바 때문에 문서 폭 383px / 뷰포트 390px가 나오는 경우를 고려해 모바일 넘침 검사는 폭이 뷰포트 이하인지 검사한다.

최종 합성 예시: [자료실](navigation/scene-reading.png) · [개발실](navigation/scene-editing.png) · [휴게실](navigation/scene-lounge.png). 실제 세션·업무 성공의 증거가 아니며 운영 4310/DB에는 적용하지 않았다. 미술 재생성 없이 기존 자산을 사용했다.

한계: 열 개 방의 조립 가구는 여전히 한 장의 투명 이미지다. 방 사이/뒤쪽 복도의 앞뒤 합성은 보완했지만, 각 책상·팔걸이·손을 별도 레이어로 교차 합성한 상태는 아니다. 가구 안을 통과하지 않도록 현재 충돌 영역과 경로를 유지하며, 임의의 방 내부 위치에서 모든 개별 물체의 정확한 가림을 보장하지 않는다. 착석 시각 확인은 위 세 방의 곰 예시이며 16종×모든 방의 정밀 접점 전수 검수와 구분한다.

탐색·인계: INDEX의 착석/카메라 경로와 관련 구현·테스트를 읽었다. 원인은 동적 이름 배치, 배경으로 고정된 벽/가구, 의자와 분리된 공통 착석 좌표였다. 한도 조회는 ordinaryUsageAllowed=true, 주간 사용 16%였으나 모델별 적용 매핑(normalModelSlug=null)이 불명확해 전역 규칙에 따라 한도 재개 예약을 만들지 않았다. 실제 한도 오류는 관측하지 않았다.
## #424 Office camera 실행별 캡처

상단의113/118개 검사·4×4 시안 비교 등은 당시 범위와 결과다. 현재 카메라 캡처 진입은 `node --import tsx scripts/run-office-camera-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로>`이며 새 UUID staging에만 기록한다. 기존 `verify-office-camera.js` callback은 명시 adapter 없이는 브라우저/고정 PNG 쓰기 전에 이 대체 명령을 안내하고 거절한다. `verify-full-office.js`·contact 회귀와 그 수동 fixture 절차를 일괄 비활성화하지 않는다.

원 카메라 검사의125% 버튼·150% 키보드·70px 드래그·100% 맞춤·110% Ctrl+휠과 SSE 배율 유지·확대된 직원 선택·문서 navigation1회·390px overflow 기준을 유지한다. 기본 가벼운 화면에서는 기존 사무실 그림을 명시 선택하며, 현재 모바일의 `둘러볼 방`과 공유 Office renderer를 사용한다. 제품 TSX나 카메라 알고리즘을 바꾸는 기능 개발이 아니다. 이 검사는50~300%의 모든 경계·모든 키·실제 터치/기기·전체 애니메이션/시각 수용을 인증하지 않는다.

기존 library runtime factory의 메모리 상태·초기4종·24명 전체 층·port0·import 무활동·idempotent close를 재사용한다. 선택 capture mode만 각 호출의 token과 identity를 요구하며6개 카메라 scenario(reset/reverse/development/move/server/floor-24)를 허용한다. 기존 기본 contact identity/시나리오/CLI는 유지한다. 새 mode는 명시 dist의 regular/noalias index를 bounded read하고 운영4310/4311/실제 snapshot/DB/collector/model을 사용하지 않는다. SSE client.end 오류가 나도 destroy/listener close를 각각 시도하고 성공 flag를 보수적으로 기록한다.

성공 필수5PNG는 `images/camera-desktop.png`, `camera-server.png`, `camera-floor.png`1440×1000과 `camera-mobile-zoom.png`, `camera-mobile.png`의 현재 모바일 renderer crop이다. 모바일은390×844 안의 양수 치수와 실제 target bounds를 확인한다. 각 PNG8MiB·총40MiB·1440×1000 pixels 상한, 고정 이름·중복·전체 decode와 metadata/SHA를 검사한다. 오류는 고정 step/failureKind와 정제 오류 enum만 기록하고 부분 이미지/실패 보고서를 보존한다. 과거 고정 출력·docs/public·이전 run은 교체하지 않는다.

선택 code와 실제 배포 JS/CSS/index를64개·합계64MiB·개당16MiB 안에서 배타 보존하며 읽기 전에 남은 총 예산을 각 파일 cap에 적용한다. 시작/종료 source가 모두 clean이고 commit/inputDigest가 같으며 선택 원본 SHA까지 일치해야 성공한다. trace.end에 종료 관측과 범위를 구분한다. 전체 dependency/원본 에셋 보관·실행 바이너리/권리 인증은 아니다.

이미 검토된 projectFindCliSession을 API 변경 없이 재사용하여 전용 빈 global/session 설정·child allowlist·명시 chromium/channel chrome/headless/isolated·serviceWorkers block과 open 전/삭제 전 실파일 검사를 적용한다. 새 context는 자기 loopback만 허용한다. CLI named registry/socket·writer/fixture TCP·각 자원 close를 확인하며 source/config/이미지 manifest·유효 sidecar를 연결한다. 실행 파일은 선택하지 않아 binaryBinding/processImage·과거 parent·권리는 unknown이다. fake producer 회귀와 실제 built UI 실행은 별도 기록하며 hosted CI의 계정 pre-start 실패를 로컬 성공이나 CI 성공으로 바꾸지 않는다.


2026-11-22 source별 실행 기록: `fae3562`의 최초 bare Node 진입은 JSON import loader 오류로 fixture/browser 시작 전에 거절됐다. 위의 `node --import tsx` 진입과 무인자 거절 회귀로 보완했다. `88efe96` 실행 `55ea274e-b5c3-4894-a2a3-9aefdf75c43d`는 pan timeout, PNG0·유효 sidecar 없음으로 보존했다. DOM 배율 갱신 뒤 RAF로 기록되는 좌표를 baseline으로 읽기 전에 double RAF를 기다리도록 하고, viewport 안의 같은 canvas가 시작·70/35px 끝점 모두 실제 hit target인지 확인한다. 원70px·허용오차2px·15초 조건은 유지한다. `31aab91` 실행 `801c4663-f870-419c-aacd-adf150526d98`는 실제70/35px 팬·데스크톱 선택/SSE/navigation과 PNG3장을 통과했으나 mobile verification 실패·유효 sidecar 없음이다. React Activity가 숨긴 데스크톱 DOM을 보존하므로 전역 CSS canvas/ready 선택자를 현재 visible desktop 또는 mobile scene으로 좁혔다. 앞선 실패를 전체 성공으로 바꾸지 않는다.

고정 clean source `102fd2fd6b256d5cfbb2f0fade6a6d37c8f4076c`에서 원인 교정 후 실행 `bca0bbb6-c2c2-4ce1-a332-67974e28d086`은 완료했다. 기존8개 assertion·4개 wait 조건과3개 결과 묶음이 통과했고, 데스크톱1440×1000 PNG3장·모바일 renderer354×395 PNG2장을 전부 decode/SHA 대조했다. 모바일 target bounds는354×394로 bitmap과1px 이내이며 페이지/뷰포트390px·canvas354px, 팬70/35px을 확인했다. 선택 입력59개·출력10개·sidecar71파일은 file-integrity-only 검사 valid다. 시작/종료 clean·commit·inputDigest·선택 원본 SHA 및 실제 설정 파일 전후 대조가 모두 일치했다. 실제 보고 browser version은157.0.8103.80이다. 모든 실행의 own fixture/SSE client/listener·PNG writer·named CLI 종료는 true였고 DB/model/provider/운영 접속은0이다. binaryBinding/processImage·과거 parent·권리·실기기/터치 수용은 unknown/미검증을 유지한다.

최종 source 관련24개(camera13·기존 contact/selection11)·타입/build31.21초·remote18·문서 대장898/링크2340 통과. 실제 캡처는 위 `102fd2f` source 범위이며 뒤의 문서 기록 커밋과 구분한다. 개별 전체 회귀는 중복하지 않고 관제 통합 tree의 전체 회귀로 별도 확인한다. 정제 결과와 실패/성공 원본은 각 UUID의 `output/capture-staging`과 `output/mobile-runtime-capture/office-camera-*-audit.json`에 보존한다. GitHub hosted CI의 계정 pre-start 실패를 성공으로 표시하거나 재시도하지 않는다.
