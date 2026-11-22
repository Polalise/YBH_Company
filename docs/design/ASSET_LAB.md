# 캐릭터·공간·가구 사용 소규모 구현 검증

2026-10-25. [제작 에셋](ASSETS.md)을 실제 Canvas 2D로 불러와 P0~P2의 작은 단위로 확인했다. 실행 화면은 `/asset-lab.html`이다. 고정 예시 데이터만 사용하며 관제 API·SQLite·운영 서버에 연결하지 않는다. 기존 관제 화면은 기존 진입점을 유지한다.

## 세 가지 경우와 판정

| 경우 | 구현하고 확인한 내용 | 판정과 남은 일 |
| --- | --- | --- |
| 캐릭터 | 토끼·곰 36개 정적 자세, 1x/2x 아틀라스, 48/64 CSS px 기준, 클릭·키보드 선택, 동일 키 표시 | 소규모 렌더/선택 통과. 36개가 실제 Canvas에 비어 있지 않게 그려지는지 자동 검사했다. 연속 프레임·보행·실제 세션 정체성 연결은 아직 없다. |
| 공간 | 자료실·개발실 4×4u 바닥, 양쪽 벽, 책상·의자·수납·소품, ±30° 투영과 역투영 | 조합 렌더 통과. 바닥/벽은 실제 투영 사각형에 맞췄다. 생성된 둥근 벽 모서리의 이음매·정확한 가구 풋프린트·충돌은 미확정이다. |
| 캐릭터가 사용할 때 | 가구 앞·뒤, SE 독서·타이핑 착석, 하체→작업면→상체 합성, 가림 전환 비교 | 시험 합성까지 구현. 범용 착석 통과가 아니다. 모니터 후면/시선 방향·두 손과 키보드 접점·가구별 정밀 마스크·좌석 예약은 후속 보완 대상이다. |

독서와 타이핑은 현재 SE 정적 자세에 맞춘 시험 보정값이다. `workstation`의 화면 오프셋과 상체 분할선은 이 두 가구/자세에만 적용한다. 유기적 외곽을 새 도형으로 그리지 않고 원래 PNG 알파를 유지하며 상·하체 그리기 순서만 나눈다. 다른 방향·종·동작 전체에 안전한 가림층이라고 일반화하지 않는다. 착석 시 발 링이 가려져도 머리 위 선택 점과 직원 선택 버튼을 유지한다.

## 실제 검증

[브라우저 결과 JSON](asset-lab-verification.json)은 CLI의 실제 반환값을 기록한 것이다.

- 1x: 56/56개, 누락 0개, 아틀라스 4페이지. 2x: 56/56개, 누락 0개, 6페이지.
- 캐릭터 36개 자세 렌더, 클릭·키보드 선택, 가구 앞뒤/착석 시 표시 키와 장면 일치.
- 가림 해제/적용 및 앞/뒤 위치의 Canvas 픽셀이 달라지는지 검사. 이 검사는 미술적 접점의 정확성을 보증하지 않는다.
- 이미지 HTTP 404·메타데이터 HTTP 503을 주입해 대체 표시와 정상 재로딩 확인. 정상 경로 전체 검사와 현재 장면의 누락 시험을 구분한다.
- Chromium 1440×1000/DPR 1, 390×844/DPR 2 및 reduced-motion 설정. 좁은 화면에서 문서 전체의 가로 넘침 없이 장면 내부를 중앙에서 스크롤한다. 실제 모바일 기기나 Safari/Firefox 검증은 아니다.
- 테스트 96개, 타입 검사/빌드 통과. PNG 파일 검증도 통과했다. 정지 렌더이며 프레임 ticker가 없다. FPS/장시간 GPU 메모리/전체 인원 성능은 측정하지 않았다.
- 독립 화면 검토의 `ship` 판정은 이 검증실에 한정한다. 전체 P0~P2나 생산용 착석 완료 판정이 아니다.

## 화면 기록

아래 PNG는 고정 예시 데이터를 브라우저에서 캡처한 화면이며, 새 디자인 생성 이미지가 아니다.

| 캐릭터 | 공간 |
| --- | --- |
| ![토끼·곰 단독 검증](lab/character.png) | ![자료실 조합](lab/library.png) |

| 독서 합성 | 타이핑 합성·미통과 항목 표시 |
| --- | --- |
| ![독서 착석](lab/reading.png) | ![타이핑 시험 합성](lab/typing.png) |

[좁은 화면 DPR 2 전체 캡처](lab/mobile.png)도 함께 보존한다.

## 실행과 재검증

이 기능을 포함한 작업 트리에서 `yarn design:lab`을 실행하고 `http://127.0.0.1:4318/asset-lab.html`을 연다. 이 명령은 프런트엔드 전용이며 관측 수집기·DB를 기동하지 않는다. 검증 후 서버는 Ctrl+C로 종료한다. production 빌드에도 `asset-lab.html`을 별도 진입점으로 포함한다.

자동 브라우저 검증은 서버 실행 중 다음 순서로 사용한다. Chrome 전용 검증 세션을 열고 검사한 뒤 닫는다. 전체 출력은 `output/playwright/` 아래에 남는다.

```powershell
npx --yes --package @playwright/cli playwright-cli -s=ybh-asset-lab open http://127.0.0.1:4318/asset-lab.html --browser chrome
yarn design:lab:verify
npx --yes --package @playwright/cli playwright-cli -s=ybh-asset-lab close
```

결과 JSON을 갱신할 때는 CLI 출력 전체를 `output/playwright/lab-verification.log`에 저장한 뒤 `node scripts/record-asset-lab-result.mjs`를 실행한다. 성공 결과가 없거나 경우 수가 맞지 않으면 기록하지 않는다.

## 코드 경계와 다음 순서

- `src/office/geometry.ts`: 30° 투영/역투영·깊이 순서·선택 사각형. 클릭 영역은 물리 충돌 영역과 다르다.
- `src/office/assets.ts`: 카탈로그·아틀라스 지연 로딩, 동시 요청 공유, 실패 캐시 제거와 재시도. 해상도 변경은 새 로더를 사용한다.
- `src/office/layouts.ts`: 선택 키와 두 작업석의 시험 보정값. Tiled importer나 이동 그래프가 아니다.
- `src/office/renderer.ts`: 실제 프레임 crop, DPR backing, 공간 합성·착석 순서·선택 영역. 이벤트가 바뀔 때만 그린다.
- `src/asset-lab/`: React 검증실과 전용 스타일. 이전 요청의 결과가 현재 경우/해상도에 섞이지 않게 로더·선택 키·누락 조건이 일치할 때만 표시한다.
- `scripts/prepare-office-assets.mjs`: 기존 출력 픽셀을 유지하면서 공통 캔버스의 `bounds`를 배포 카탈로그에 추가했다. 가구의 물리 풋프린트가 아니라 실제 그림의 경계다.

다음은 **모니터 후면과 가구 가림층 확보 → 두 작업석의 손·좌석 접점 확정 → 실제 세션 외형/선택 연결 → 충돌·통로·좌석 예약 → 연속 동작** 순서다. 앞 단계가 통과하기 전에 나머지 공간 전체를 같은 방식으로 확장하지 않는다.

## #415 검증실의 명시 capture·동일 run 결과 수용

현재 재검증은 `node scripts/run-asset-lab-capture.mjs --root <등록 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로>`로 새 UUID·정적 fixture·CLI 세션을 소유한다. 위의4318 개발서버/npx/고정 로그 명령은 과거 실행 절차이며, 고정 경로의 직접 verifier와 무인자 recorder는 page·과거 로그/문서에 접근하기 전에 거절한다. 설치·외부 base/token/임의 script/build 경로를 입력받지 않고 운영 API/DB를 제공하지 않는다. 현재 proof 기본 profile을 보존하고 정적으로 허용된 asset-lab profile만 추가했다.

1x/2x의56개 로딩 audit2개,8개 고유 경우,3개 상호작용 의도와 PNG9장을 모두 갖춰야 성공 sidecar를 남긴다.18개 자세/방향 선택에서 canvas 전체의 양성 픽셀을 확인하는 aggregate 검사이며 두 캐릭터의 개별36개 실루엣 분할·미술 접점·실제 업무 실행 인증이 아니다. PNG는 scale:css라 desktop1440px/mobile390px 폭이며 mobile DPR2의 backing 검사와 구분한다. fallback PNG는 실제 장면과 오류를 함께 포함하는 bounded full-page, 나머지는 기존 viewport/full-page 의도에 맞춘다. 영상은 만들지 않는다.

정적 fixture는 해당 built entry·해시 검증 JS/CSS·v1 공개 자산만 token과 정확 자기 Origin GET/HEAD로 제공하며 소스/개발서버 fallback이 없다. private/device/alias는 기존 공통 경로·stable FD gate로 차단한다. desktop/mobile context와 생성한 CLI 이름만 종료하고 TCP/registry/socket의 관측된 종료를 확인한다. 모든 OS 자손의 독립 census나 OS sandbox는 아니다. 선택 source20개·HTML/설정/bundle을 archive하고, 실제 요청 공개 자산은 hash-only로 기록한다. source/end 대조·정제 report·PNG 제한/전체decode·종료가 성공 조건이다. 선택 설치 Sharp/Libvips 보고 버전과 package SHA는 native binary/runtime 인증이 아니며 전체 dependency closure를 보관했다고 주장하지 않는다.

결과 수용은 `node scripts/record-asset-lab-result.mjs --root <같은 worktree> --run <UUID> --source <기록된40자리sourceCommit>`로 명시한다. 동일 run/source의 sidecar·report·9PNG·종료·hash가 완결돼야 정제 JSON을 반환하며 고정 docs를 갱신하지 않는다. startedAt/finishedAt은 원 실행 값을 유지하고 과거 로그에 현재 checkedAt을 부여하지 않는다. 실패·부분 파일과 과거 PNG/검증 JSON은 보존한다. 실제 Chromium 합성 수용과 단위 stub 검증은 각각의 source와 실행으로 구분하며 file-integrity-only/rights unknown·물리기기/FPS/장시간 GPU/관측 통합 미확인을 유지한다.

#415 경계 보완: v1 atlas-index에 명시된10개 page JSON만 추가 선택하며 일반 JSON fallback을 허용하지 않는다. 요청한 page의 private/device/상한/alias를 공통 gate와 stable FD로 대조한다. 새 단일 runner는 CLI0.1.25/driver1.66.0-alpha-2026-11-18의 지원 source 계약을 먼저 확인하고, 새 UUID의 빈 global/session registry·명시 chromium/channel chrome/headless/isolated/serviceWorkers block을 child에만 적용한다. 부모의 endpoint/global/NODE_OPTIONS/provider 설정은 넘기지 않으며 close/probe에도 같은 환경을 사용한다. 설치·CDP 접속·browser pin 탐색은 하지 않고 실제 browser binary binding은 unknown이다. 이 변경을 기존 proof 기본 CLI에 일괄 적용하지 않는다.

415 후속 결과 수용기는 동일 run의 알려진 역할·경로와 128개 파일 상한을 먼저 확인하고, 검증 전용 FD reader로 입력당 16 MiB/입력 합계 64 MiB, PNG당 16 MiB, JSON당 2 MiB 및 출력·근거 누적 상한을 적용한다. 파일 증가·별칭·해시 불일치 시 기본 무제한 reader로 돌아가지 않고 거절한다. 이 reader 보완은 e63 실제 캡처 이후의 검증 소스 변경이며 기존 실행 시각이나 PNG를 재작성하지 않는다.
