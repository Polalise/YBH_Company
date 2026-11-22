# 모바일 간략·상세 보기 에셋과 조합 검증

> 공간·모바일 현재 기준 (#164): [공통 계약](../CURRENT_CONTRACT.md)의 room-designs.json 12방·40 작업점과 서버실6/다른방4 표시 상한을 따른다. 모바일은 같은 Office 렌더러·12방 정의를 사용한다. 아래 원문 작성 당시의 좌표 예시·시안·시험 수는 그 범위에 한정하며 공통 원본과 구분한다.

2026-10-26 · 이슈 #67. 사용자 선택 시안의 첫 제작 범위인 고양이·토끼·강아지·곰과 자료실·서버실·개발실을 제작하고, 별도 모바일 화면에서 조합했다. 2026-10-27에는 실제 관측 앱의 모바일 UI에도 통합했다. 최신 구현·검증 범위는 [모바일 실제 화면](mobile-runtime/README.md)을 따른다. 운영 서버 재시작·원격 휴대폰 접속 설정은 포함하지 않는다.

## 제작 결과

| 분류 | 제작 및 배포 |
| --- | --- |
| 직원 기준·초상화 | 4종의 후드 의상·털색·얼굴을 고정한 투명 원본 4장. 512px 카드 초상과 128px 작은 목록 이미지를 각각 내보냄 |
| 동작 | 종별 기본 앞/뒤·착석·대기·읽기2·타이핑2·앞보행4·뒤보행4, 합계64프레임. 1x/2x128파일 |
| 장소 배경 | 직원 없는 자료실·서버실·개발실·위치 미확인4장. 카드에서 직원 초상과 별도 합성 |
| 작업석 | 단독 전경 책상3종과 공통 후경 의자1종. 원래 생성한 앞뒤 패널형3종은 정합 실패로 배포에서 제외 |
| UI | Lucide 기반 SVG16종과 ISC 라이선스. 글자·이름·위치·상태는 이미지에 포함하지 않음 |
| 메타데이터 | 원본·출력 SHA256, 원본 프롬프트, native alpha 경계, 프레임 피벗·해상도·출처 및 후보 선택 기록 |

배포 카탈로그는 **160개 파일 항목**이다. 1x/2x를 합친128파일은 고유 동작128개가 아니라 **64프레임의 두 해상도**다. 선택한 원본16장과 채택하지 않은 후보7장(잘린 작업석 패널3장, 동작 보정 후보4장)을 구분해 보존했다.

## 확인 과정에서 발견하고 보완한 것

1. 생성 도구는2048px 요청을 그대로 출력하지 않았다. 캐릭터 원본은1254px, 배경은1448×1086px이며 실제 크기에서 내보냈다.
2. 4×4 시트를 균등 분할하면 귀·발을 잘랐다. 원본 alpha≥64의 연결 요소16개를 찾아 각각의 직사각형 경계로 추출하고, 원본 RGBA를 유지했다. 임의 가림 마스크나 배경 제거로 실루엣을 만들지 않았다.
3. 패널형 작업석은 가운데 경계를 넘거나 앞판이 중복됐다. 단독 책상3종과 의자를 추가 생성하고 후경 의자→직원→전경 책상으로 합성했다.
4. 여백을 늘린 동작 시트 보정본은 일부 보행 반복과 불필요한 책 소품이 생겼다. 연결 요소 추출로 원본 잘림을 해결할 수 있어 보행 차이가 더 뚜렷한 원본을 선택했다.
5. 모바일 합성에서 모니터가 얼굴을 가린 것을 확인해 직원과 전경 책상의 위치·크기를 보정했다. 작업·상태·위치 글자와 탭/제목 상태도 검토했다.

## 화면과 범위

- `/mobile-proof.html`은 실제 React/CSS/Canvas로 만든 조합 검증 화면이다. 간략/상세 전환, 동물 선택→같은 직원 카드, 최근 작업·위치 표시, 실제 읽기/타이핑 프레임 반복을 제공한다.
- 검증용 Session은 명시적으로 합성 데이터다. 원래 `roomId()`를 사용하므로 일반 명령·빌드는 서버실, 테스트 stage는 실험실 분류를 유지한다. 방 위치는 업무 목적의 시각화다.
- 초기 예시는 활동3명·마지막 실패1명이다. 작업실 변경·끊김·빈 상태·초기화 도구는 실제 에이전트 작업을 실행하지 않는다.
- 바닥/벽은 기존 건축 자산을 재사용한다. 상세 배경4장은 카드용이며 거대한 고정 배너로 사용하지 않는다.
- 기존16종 중 이번 새 그림체는4종이다. 나머지12종의 새 초상화·프레임을 제작했다고 주장하지 않는다.
- 3개 작업석에서 합성 가능성을 확인한 것이며 전체 연결형 층, 모든 가구와 동물의 정밀 손 접점·의자/발·군중 이동·실기기 성능 인증이 아니다.

## 재현

의존성은 해당 worktree에서 `yarn install --frozen-lockfile`로 설치한다. 다른 checkout의 node_modules를 링크하지 않는다.

현재 아이콘 내보내기는 [U008 staging 절차](../ARTIFACT_PROVENANCE.md)의 명시적 격리 출력 명령만 사용한다. PNG 내보내기·문서화·파일 검사는 아래 새 UUID recipe를 사용하며 기존 고정 경로의 무인자 명령은 거부한다. 뒤의 정적 서버/브라우저는 과거 제작 이력이다. 각 recipe는 기존 입력을 보존하고 공개 자동 채택을 하지 않으며 원래 생성/권리 unknown과 현재 변환을 구분한다.

```powershell
$stageRoot = (Get-Location).Path
if (-not (Test-Path -LiteralPath (Join-Path $stageRoot '.git') -PathType Leaf)) { throw '등록된 linked worktree에서 실행하세요.' }
node scripts/run-asset-stage.mjs --root "$stageRoot" --recipe mobile-png-v1
node scripts/run-asset-stage.mjs --root "$stageRoot" --recipe verify-mobile-v1
node scripts/run-asset-stage.mjs --root "$stageRoot" --recipe mobile-documentation-v1
yarn build
yarn test
```

다음 정적 서버/직접 verifier는 과거 제작 명령의 보존 기록이다. 현재 조합 캡처는 아래 #408의 명시 runner를 사용한다.

```powershell
# 운영 관제 서버와 DB를 사용하지 않는 정적 Vite 서버
yarn vite --host 127.0.0.1 --port 4327 --strictPort
# 다른 터미널에서 해당 서버가 가동 중일 때
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-assets open http://127.0.0.1:4327/mobile-proof.html
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-assets run-code --filename scripts/verify-mobile-assets.js
```

검증 후 Vite와 검증 브라우저를 종료한다. 앱 API·운영4310·`.office/office.sqlite`를 사용하는 서버를 시작하지 않는다.

## 자료 위치

- [원본·정확한 프롬프트 목록](../../assets/design-source/mobile-v1/manifest.json)
- [배포 카탈로그](../../public/office-assets/mobile-v1/catalog.json)
- [에셋 갤러리](mobile-v1/review-board.html)
- [파일 검증](mobile-v1/asset-verification.json), [화면 검증](mobile-v1/browser-verification.json), [독립 검토](mobile-v1/review.md)
- [간략 화면](mobile-v1/compact-390.png), [상세 화면](mobile-v1/detail-390.png), [넓은 화면](mobile-v1/detail-768.png)

픽셀 변화·연결/감소 모션 정지·오류 복구·작업실 변경은 합성 Chromium 검증 범위다. Safari/실제 Android·iPhone, 백그라운드 OS 복귀, 실제 관측 snapshot/SSE 연결은 아직 검증하지 않았다. 정밀한 캐릭터 손과 모니터 방향은 추가 작업석별 제작 보정 대상으로 남긴다.

한도 조회는 일반 사용 가능을 반환했지만 모델별 한도와 보조 창이 null이었다. 자동 재개 초기화 조건을 확정할 수 없어 heartbeat는 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

## #408 별도 mobile-proof 조합 캡처의 격리 경로

`node scripts/run-mobile-proof-capture.mjs --root <등록 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로>`는 새 UUID의 전용 정적 fixture와 이름 있는 CLI 세션을 소유한다. source와 일치하는 clean build가 필요하며 외부 base/token/script/build 경로는 CLI 입력으로 받지 않는다. 고정 docs PNG를 쓰던 verify-mobile-assets.js의 직접 run-code는 page 접근 전에 거절한다. 위의 과거 제작 결과와 파일·원본 프롬프트·해시는 갱신하거나 새 실행으로 소급하지 않는다.

이 표면은 현재 App 관측 UI가 아니라4명 합성 직원의 별도 조합 시안이다. 기존8개 체크(320/390/430/768 네 폭 포함)와 compact390/detail390/detail768 PNG3장을 명시 allowlist로 보존한다. 현재 MiniOffice는 공유 MobileScene/Office를 사용하므로 옛 canvas ready/animated 속성과 이름·방 버튼은 현행 계약이 아니다. 실제 양성 actor/픽셀 변화·clearRect와 독립 RAF 기회, 방 선택→같은 직원/장소,4카드/이미지 조합·글자/overflow, 위치 변경·끊김/복구·reduced 정지, 빈 상태·정확 catalog503 요청과 명시 재시도를 대조한다. 과거64 native frame의 직접 재생 인증으로 확대하지 않는다.

fixture는 선택한 mobile-proof HTML·빌드 metadata의 해시가 맞는 JS/CSS 및 정해진 공개 office-assets 경로의 regular 파일만 제공한다. 모든 GET/HEAD와 이미지 출력은 token으로 한정하고 API·DB·소스·개발서버 fallback·디렉터리 탐색을 제공하지 않는다. 공개 자산은 실제 요청한 상대경로/바이트수/SHA를 bounded stable FD 읽기와 종료 대조로 기록하며 자산 전체 바이트를 archive했다는 뜻이 아니다. HTML·선택 소스·JS/CSS·설정은 별도 입력 사본으로 보존한다. PNG·정제 report·source/hash·종료 JSON은 새 capture-staging에 저장하며 실패/부분 출력도 보존한다. 서버/TCP/해당 CLI 이름의 종료와 전체 체크/PNG가 있어야 file-integrity-only sidecar를 기록한다. 권리 unknown·물리 휴대폰/Safari/배터리/FPS·실제 관측/작업 성과는 미확인이다.

#408 경계·추적 보완: 공개 collection/확장자 확인 뒤 공통 assetRelativePath로 private/credentials 및 Windows device 이름을 파일 선택 전에 거절한다. 장치 반례는 문자열만 검사하고 소유한 가짜 private 파일은 고정404/본문 미노출로 검증한다. 선택 입력에는 CLI 권한 helper(native-local-file.ts)와 공개 자산 경로 helper(asset-stage.mjs)를 명시해 보관·끝 해시를 대조한다. 선택 source14개이며 전체 dependency closure 인증은 아니다. 기존8b38e7b 실제8체크/PNG3장과 이 후속 경로·추적 회귀/CI는 별도 범위다.
