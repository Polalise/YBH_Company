# 받은 도구 요청 구성 (U015)

PC·모바일 선택 상세는 같은 순수 판별과 공통 컴포넌트로 마지막 수신 세션의 activeTools 표식 구성을 표시한다. 정확한 Codex/Claude 공급자 필드, 세션/프로젝트 참조와 active/returned/interrupted 상태를 확인하며 각 own data key의 허용 활동 범주만 집계한다. 표식은 실제 동시 실행·전체 호출 수·직원 수·완료 판정이 아니다. 빈 목록도 유휴/완료로 승격하지 않는다. 원래 요청 ID·이름·경로·도구 인자/출력은 새 패널에 내보내지 않는다.

Work 목록·공급자/상태 미확인·복구 표식·손상 목록/활동/부분 플래그·500개 초과는 집계를 미확인으로 둔다. unknown을0으로 채우거나 초과분을 잘라 숫자를 만들지 않는다. __proto__/constructor 등 own opaque key와 null-prototype 데이터도 일반 키로 세며 accessor는 읽지 않는다. returned/interrupted의 비어 있지 않은 표식은 상태 대응 미확인이다. 초기 일부 수집과 연결 미확인을 구분하며 전체 이력/현재 실행을 인증하지 않는다.

새 API/DB·수집·저장·조회·알림·타이머·권한·실행은 추가하지 않는다. App이 받은 상태만 사용하며 세션·보드·인계/작업 초안·선택·카메라를 변경하지 않는다. 모델/브랜치 관측 DTO·통합 작업대 전체와 실제 공급자·실기기·IME/NVDA·장시간 및 전체 U015/#167 수용은 별도다.

최소 읽기: src/tool-request-summary.ts → src/ToolRequestSummary.tsx → tests/tool-request-summary.test.ts·tool-request-summary-integration.test.ts. 합성 Collector→실제 JSON→공통 SSR에서 요청3→결과 후2→반환 후0의 수신 표식과 원본 불변·비공개 키/인자 미출력을 확인한다. 실제 실행/공급자 호출이 아니다.

재현용 scripts/tool-request-summary-probe.ts는 새 증거 폴더와 격리 빌드 폴더 인자로 시작하며, scripts/verify-tool-request-summary.js를 전용 Playwright CLI 세션에서 실행한다. TEMP/TMP·프로필은 전용 경로, 서버는 임의 loopback 포트만 사용한다. browser-ready.json의 소유 토큰으로 POST /__stop을 호출해 정상 종료하고 합성 DB·증거를 보존한다. 연결 오류 표본은 합성 EventSource 오류이며 실제 통신망 장애 수용과 구분한다.


## #452 명시 실행별 캡처 경계

현재 받은 도구 요청 구성 검증은 `node scripts/run-nav-summary-capture.mjs --case tool-summary --root <현재 linked worktree> --cli <명시 기존 playwright-cli.js>`를 사용한다. runner는 먼저 tsx loader를 등록하므로 bare Node와 `node --import tsx` 진입을 지원한다. 인자 없는 legacy run-code는 브라우저·네트워크·고정 PNG 쓰기 전에 거절한다. 제품 동작과 원 assertions는 유지하며 이 절은 새로운 UI 기능이나 실제 IME·보조기술·기기 수용을 추가하지 않는다.

두 case는 기존 `project-quick-find-probe.ts --capture-owned`를 수정 없이 재사용한다. 실제 식별은 `ybh-project-find-fixture/v1`/SQLite 합성/15프로젝트·31세션·80이벤트이며 새 캡처 family(`action-search`/`tool-summary`)와 구분한다. 이전 tool-request-summary-probe의 top-level 서버를 import하거나 운영4310/4311·DB·provider·모델에 접속하지 않는다. 격리 child는 token/nonce·ready IPC·소유 stop·proof 전후 digest·listener 종료를 확인한다. CLI는 기존 projectFindCliSession의 child allowlist·빈 global·고유 session·명시 headless/isolated Chrome channel·SW block 및 실제 config 파일 전후 SHA 검사를 그대로 사용한다. 이 설정은 실행 binary 귀속 인증이 아니며 processImage/binaryBinding·권리는 unknown이다.

각 실행은 고유 UUID의 inputs/staging에 선택28 source와 project4파일, build metadata/index 및 최대30 JS/CSS/worker를 보존한다(전체64파일, 파일16MiB·총64MiB 읽기 전 예산). source clean/commit/digest와 선택 파일 SHA를 종료 시 다시 대조한다. 전체 의존성·원본 자산 archive라고 주장하지 않는다. typed report·fixture identity/proof·source/config trace·실제 소유 close flags와 PNG 전체 decode를 같은 sidecar로 확인하며 실패 실행은 성공 sidecar 없이 보존한다. 기존 문서 이미지와 이전 run은 덮어쓰지 않는다. strict reader는 `readNavSummaryResult`다.

원 PC→mobile 순서와 성공3 PNG(desktop1360×950, mobile390×844, landscape740×390)를 유지한다. 실패 이름은 desktop/mobile 두 종류이며 실패한 실제 viewport로 PNG를 검증한다. 실패 PNG2장을 강제로 만들지 않는다. viewport마다 명시 history 조회1회·application write0·source/manual proof 동일 및 작업/인계 초안·선택 근거 보존을 원 assertions로 확인한다. desktop/mobile 촬영은 합성 SSE error 전, mobile landscape는 마지막 받은 구성 유지 확인 뒤다. 합성 error는 실제 네트워크 단절 수용이 아니다.

이 절 작성 시 실제 capture는 아직 실행하지 않았다. 실제 source/run 수용은 추후 고정 source별로 별도 기록한다.

#452 실제 수용: source `9e4b0ad37149c0bbc16f7d4f6b9e213774d5564d` / case `tool-summary` / run `0f00ea14-74d9-4924-9f55-ef65083a8262`에서 소유 CLI 실제1회가 성공했다. strict reader가 동일Buffer의62입력·72sidecar파일·성공3PNG 전체 decode를 수용했고 start/end clean·commit/digest·선택SHA와 config전후 일치, fixture/proof·writer/TCP·named CLI 종료를 확인했다. 보고된 browser.version은157.0.8103.80이며 processImage/binaryBinding/권리는 unknown이다. 두 case 전체 실제2회 외 추가 capture는 없다. 이 source는 최신main c628aba 통합본이고, 이후 이 수용 문장 추가는 doc-only로 구분한다. 앞선 7b/36bd fake reader 실패와 e958 정제 교정·ac127 source-join/일관해시변조8종 거절, 최종union의 진입점/원assert AST·타입/build 수용을 실제 OS 실행과 합산하지 않는다.
