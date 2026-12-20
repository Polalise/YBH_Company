# 고정 환경 시각 회귀와 합성 시연

2026-11-22 · #371 · U011/U050. 기존 [2026-11-01 검토](../U011_VISUAL_REVIEW_2026-11-01.md)는 당시 이력으로 보존한다. 이 절차는 실제 제공자 업무·물리 휴대폰·자산 권리의 수용 검증이 아니다.

## 시연

`/demo.html`은 실제 로그/API/SSE/DB/모델을 사용하지 않는 고정 12방 시연이다. PC/모바일 관제의 **합성 시연** 링크로 연다. 방·고정 부모/자식·예시 입력/캐시/출력/추론 토큰과 brief JSON/TXT를 볼 수 있다. 이전/다음·일시정지·1/2/4장면/초·움직임 줄이기·합성 연결 끊김 표시를 제공한다. 페이지/장면/brief/내보내기에 합성 표시를 유지한다. URL의 세션 ID나 임의 API 객체를 brief에 넣지 않는다.

## 빌드와 격리 캡처

[빌드 추적](../../scripts/visual-build-source.mjs)은 clean HEAD의 선택 runtime 파일을 실제 bytes로 확인하고 최종 Vite JS/CSS 파일 해시를 `dist/visual-build.json`에 기록한다. 선언한 UTF-8 텍스트의 CRLF 변환만 허용한다. staged/untracked/편집 runtime·symlink·별도 Git 환경·promisor 저장소는 승인용 clean 출처로 인정하지 않는다. 빌드 전후와 캡처 전후에 다시 대조한다. 해시는 출처 서명이나 권리 증명이 아니다.

1. runtime 변경을 커밋하고 `yarn build`한다. 승인용 캡처는 clean 소스와 일치하는 빌드가 필요하다.
2. 격리 fixture를 `OFFICE_PORT=4393`, `OFFICE_STATE_FILE=:memory:`로 `npx tsx scripts/synthetic-demo-probe.ts`에서 실행한다. 4310/4311·운영 DB를 사용하지 않는다.
3. `node scripts/run-visual-capture.mjs --root <worktree 절대경로> --base http://127.0.0.1:4393 --cli <설치된 playwright-cli.js 절대경로>`를 실행한다. CLI와 fixture는 명시적으로 지정하며 임의 설치·모델 호출을 하지 않는다. 실행별 CLI 세션은 종료한다. fixture도 검증 후 종료한다.

캡처는 [공통 staging](../ARTIFACT_PROVENANCE.md)의 새 UUID에 공개 입력 코드 사본·19개 PNG·manifest·coverage·파일 무결성 sidecar를 남긴다. 실패 자료를 삭제하거나 동일 UUID를 재사용하지 않는다. 수신 sink는 수명 제한 loopback·임시 capability·PNG/크기/개수 제한이며 capability를 기록하지 않는다. 고정 public 자산/이전 캡처를 덮어쓰지 않는다.

고정 profile은 Windows OS release/version·CPU architecture·Node·Chromium 버전·ko-KR/UTC·6개 설치 폰트 SHA/3개 regular 폰트 측정·DPR2·PC1600×1100/모바일390×844·Playwright controlled clock `2026-11-01T12:00:00.000Z`다. 폰트를 복사·재배포하지 않는다. 정적 사례는 reduced motion, 동작 사례는 고정 시계에서200/800ms를 진행한다. 서비스 워커와 외부 origin을 차단한다.

12개 PC 방, 모바일3방, 연결 끊김1개, 동작2개, 이미지 로딩 실패1개를 캡처한다. 렌더 dataset을 고정 방 계약과 대조해 **40개 작성 작업점** 중 실제 배치되는38개와 추가 대기12곳을 포함한 **50개 배치 슬롯**, 16종 표식을 구분한다. 기획실/회의실의 다섯 번째 board-check 작업점2개는 기존4인 제한 밖이므로 실제 렌더 검증으로 세지 않고 coverage에 명시한다. facing은 작성 작업점 계약에서 확인한다. 모든 종×자세×방향×프레임의 픽셀 조합을 검사했다는 뜻은 아니다. 접점/팔 길이/경로/합성 레이어의 기존 의미·기하 회귀도 함께 실행한다.

## 직접 검토와 새 기준 승인

원본 PNG와 필요 부분을 직접 열어 잘림·가림·자리·연결 끊김/오류 표시·모바일 가독성을 확인한다. contact sheet는 개요용이며 축소본만으로 세부 픽셀을 수용하지 않는다. 승인 packet은 `schema=ybh-visual-review/v1`, runId/environmentHash, `reviewer=agent-direct-image-review`, 사례별 id/sha256/verdict=accept/note를 가진 로컬 `output/` JSON이다. note에 실제 확인 범위를 남긴다. 프로그램은 이 자기 보고가 진실한지 인증할 수 없다.

`node scripts/visual-regression.mjs approve --run <UUID> --review output/<검토packet>.json --id <새버전>`은 packet과 캡처/sidecar/PNG의 해시·크기·환경을 확인한 뒤 `tests/visual-baselines/<새버전>`을 **배타 생성**한다. 기존 디렉터리가 있으면 실패하며 overwrite/update 옵션이 없다. 기준 PNG와 baseline.json은 리뷰 가능한 Git 자료로 커밋한다. 원래 자산의 권리는 unknown으로 상속하며 새 권리 승인을 주장하지 않는다.

## 재캡처·차이 판정

`node scripts/visual-regression.mjs compare --run <새UUID> --baseline <기준버전>`은 환경/fixture/사례 일치를 먼저 확인한다. 다르면 `incompatible`(exit3)이며 통과가 아니다. 동일 환경에서는 RGBA를 정확 비교해 새 UUID의 `output/visual-diffs`에 빨강 차이 PNG와 changedPixels/totalPixels 보고서를 생성한다. 모두0일 때만 `match`(exit0), 차이는 `different`(exit2)이며 직접 판정해야 한다. 잘못된 입력/무결성은 exit1이다. 어떤 결과도 기준을 수정하지 않는다.

코드 출처 commit/inputDigest는 각 run의 근거이고 환경 동일성 키와는 분리한다. 같은 fixture에서 구현 변경의 화면 차이를 비교할 수 있다. OS/브라우저/폰트 업데이트는 기존 기준 통과로 간주하지 않고 새 환경의 직접 검토와 별도 버전을 요구한다. CI의 Linux/다른 폰트에서 Windows baseline을 자동 승인하지 않는다.

PR #382 통합 source `24e8235`의 새 run `931c9f1d-215e-42c6-b257-083f2e4e05f5`는19개 캡처·coverage·API0/pageerror0을 기록했다. 최초 reader는 새 고정 `office-shell-worker.js` trace 경로를 거절했다. 해당 경로만 허용하고 다른 root/private/traversal JS를 거절하는 회귀5개를 확인한 뒤, 보존된 동일 캡처를 수정 reader로 검증·비교해19개 모두0픽셀 차이/`match`를 얻었다. 기준은 수정하지 않았다. 이 reader 정정은 캡처를 재실행하거나 새 픽셀 검토를 했다는 뜻이 아니다.

## 수용 기록

2026-11-22 · clean source `898e4a0`(main `4d1bd8d` 통합)의 run `855d91d5-d6bb-4ebd-a7c4-4aa86f8cb0d9`에서19개 PNG/manifest/coverage를 기록했다. 19개 contact sheet를 직접 보고 모바일 서버실/충전실, 연결 끊김,200/800ms 동작, 이미지 실패는 원본 PNG도 직접 열어 배치·가림·읽기와 안내를 확인했다. 모든 미세 픽셀/종×자세×방향 조합을 수용했다고 주장하지 않는다. 동작 두 프레임의 정확 차이14,375/3,322,368픽셀도 직접 열어 캐릭터 영역 변화로 확인했다.

직접 검토 packet의 사례별 해시/범위 설명을 확인해 [Windows/Chromium157 기준 v1](../../tests/visual-baselines/windows-chromium157-v1/baseline.json)을 배타 승인했다. 새 run `d61e8a55-a0c9-4c78-bd07-f7502cb9c35c`의 동일 환경 재캡처는 **19개 모두 changedPixels=0, match**, 기준 수정 없음이었다. [Git에 남긴 수용 요약](../../tests/visual-acceptance/windows-chromium157-v1.json)은 sourceBuild/환경 hash·coverage·비교 숫자·직접 검토 한계를 보존한다. 원본 staging의 input 사본/sidecar와 차이 PNG는 local ignored output에 보존하며 이 요약을 원본 출처 인증으로 해석하지 않는다.

의미/접점/팔/합성/배치 회귀35개와 별도 coverage 회귀, 수정 후 타입/빌드·원격17개, 실제 PC1440/모바일390px 시연12방/공유 JSON/시간 압축/끊김/민감 query 배제는 통과했다. 후자의 API/SSE 요청0·pageerror0·overflow0이다. 이미지 로딩 실패의 alert가2개여서 최초 캡처가 strict 선택에 실패한 run과,40개 정의를 모두4인 배치로 잘못 가정한 coverage 실패 run은 실패로 보존했다. 최종 고정 head `9eac9ee`의 최신 main 합집합 전체1712개·CI를 확인하고 PR #378이 `6a10fc2`에 머지됐다. 최신 소스의 별도 재캡처552aa574도19개 모두0픽셀 차이/기준 불변으로 통과했다. U011/U050의 위 제한 기능을 완료로 갱신하며 물리/권리·전체 조합 수용으로 확대하지 않는다.
