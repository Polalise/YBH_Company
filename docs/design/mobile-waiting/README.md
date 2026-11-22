# 모바일 연결 갱신·생각/대기 자리

2026-10-28 · 이슈 #103. 기존 모바일 UI를 유지하면서 연결 갱신과 작업 위치 미확인 직원의 별도 표현을 추가했다.

## 동작

- 상단 오른쪽 44px 갱신 버튼이 최신 snapshot을 받은 뒤 공유 SSE를 교체한다. 페이지 이동 없이 프로젝트·검색·직원 선택·탭·한글 작업 초안·스크롤을 유지한다. 연결 중에는 중복 탭을 막고 진행/성공/실패·명시적 재시도를 안내한다. 최초 GET부터 첫 SSE까지 10초 기한이다. 서버 자체를 재시작하는 버튼은 아니다.
- 실제 업무 위치가 없는 기록만 오피스 방에서 분리해 아래 생각·대기 자리에 표시한다. 선택 직원을 우선해 최대3명과 나머지 인원 링크를 제공한다. 알려진 방·수동 위치 지정은 바꾸지 않는다.
- 요청 처리 중인 기록에만 생각 동작을 사용한다. 과거·미래 시각·재구성·연결 끊김은 정적으로 표시하고, Work 목록 메타데이터를 앉혀 작업 중이라고 표현하지 않는다. 휴식/물리 위치/비공개 추론을 추정하지 않으며 DB의 stage를 변경하지 않는다.
- 같은 앉은 자세를 위치 미확인 직원의 상세 카드에도 합성한다. 움직임 줄이기·화면 밖·숨김·연결 끊김·이미지 실패에서는 동작을 중지한다. 그림 오류에도 텍스트를 유지하고 별도 그림 재시도를 제공한다.

## 에셋

`assets/design-source/mobile-waiting-v1/`에 내장 image_gen으로 생성한 4종 원본 시트와 쿠션, 정확한 프롬프트 sidecar를 보존했다. 외형 기준은 기존 mobile-v1의 종별 초상화다. API 키/별도 과금 CLI를 사용하지 않았다.

배포 `public/office-assets/mobile-waiting-v1/`는 종별 정적 앉기1+생각3프레임, 총16 PNG와 쿠션1, 코드로 만든 타원 접지 그림자1로 **18개 파일**이다. 투명 원본의 연결된 캐릭터 경계를 찾아 직사각형 추출·동일 종 공통 배율·발 기준점 정렬로 내보냈다. 원본 RGBA를 유지하며 임의 alpha mask를 만들지 않았다. 균등 격자는 토끼 발/귀 경계를 건드려 원본 연결 요소 경계 추출로 보완했다. 12종의 새 그림을 제작한 것은 아니며 기존 해당 종의 정적 이미지를 사용한다.

재현: `node scripts/prepare-mobile-waiting.mjs`. source/output SHA256, 사각 추출 경계와 기준점은 catalog.json에 있다. 캐릭터의 alpha/빈 여백/가장자리 잘림과 프레임 차이, 원본·출력 해시를 `tests/mobile-waiting.test.ts`에서 검사한다. 정밀한 리깅/실기기 FPS 인증은 아니다.

## 검증

- `yarn build`: 타입 검사와 production 빌드 통과.
- `yarn test`: 전체 **227개 통과**.
- `scripts/mobile-runtime-probe.ts`: 4336 포트, 메모리 Store, 실제 HTTP/SSE/보드 핸들러와 명시적인 합성 데이터. 운영 DB를 사용하지 않는다.
- `scripts/verify-mobile-waiting.js`: 연결만 갱신·초안/선택/프로젝트/검색/스크롤 보존·중복 탭·단일 SSE,503/10초pending/명시복구, 최대3명+더보기,4종합성/기존종fallback,320/390/430px,blink/reduced/offscreen,미래/Work 구분.
- `scripts/verify-mobile-waiting-errors.js`: 생각 프레임404에서 오류 안내/텍스트 보존/동작 중지/명시적 재시도, 모바일↔데스크톱 상태·고유ID·단일연결.
- 기존 runtime 회귀5그룹도 같은 4336 fixture에서 통과했다. 상태 재구성 중 선택 직원은 중립 방 대신 정적 대기 영역에 표시하도록 기존 검사를 갱신했다.

브라우저 Result는 `browser-verification.json`, `errors-verification.json`, `regression-verification.json`에 보존한다. 캡처는 모두 합성 기록이다. 초기 동작 검사는 대상이 viewport 밖에 있어 재생되지 않는 정상 상황에서 대기했고, 대상이 실제 보이는 위치로 스크롤한 뒤 재생/화면 밖 정지를 각각 검증하도록 수정했다. 최초 데스크톱 캡처는 로딩 상태여서 독립 검토가 recapture를 요청했고 ready 상태 확인 후 재캡처했다.

확인 범위는 PC Chromium 모바일 viewport와 실제 코드 경로다. 실제 휴대폰 Safari/Android 통신망·배터리 성능이나 원격 접속 설정을 인증하지 않는다.

## 결과 화면

- [상단 연결 갱신](compact-390.png)
- [생각·대기 자리](waiting-390.png)
- [상세 카드](detail-390.png)
- [320px](detail-320.png)
- [그림 오류](asset-error-390.png)
- [준비 완료 데스크톱](desktop-1280.png)

독립 검토: [finish-review.md](finish-review.md). 지속 디자인 계약: `src/mobile/DESIGN.md`.

## #401 연결/대기 회귀의 격리 capture

기존 verify-mobile-waiting.js와 verify-mobile-waiting-errors.js는 이제 명시 owned profile waiting/waiting-errors에서만 실행한다. `node scripts/run-mobile-runtime-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로> --case waiting` 또는 `--case waiting-errors`를 사용한다. root/CLI만 명시하며 base/token/임의 script는 받지 않는다. 수동4336 fixture가 아니라 새 UUID 메모리 fixture와 전용 CLI 세션을 만들고 종료를 확인한다.

갱신 중 문서·선택/검색/프로젝트/한글 초안·스크롤 보존, 중복 갱신 억제,503/10초 대기와 명시 복구, 최대3대기 자리/overflow·4종/기존종·관측 미확인·이미지 실패·화면 경계의 기존 검증 의도를 보존한다. PNG는 고정 docs 파일을 갱신하지 않고 profile 고정 allowlist에 따라 capture-staging에 기록한다. 실패·정제 report·부분 PNG/종료 증거도 별도 run에 남긴다. 합성 touch/DPR2이며 물리 휴대폰·실제 직원/모델 실행 수용은 아니다.
