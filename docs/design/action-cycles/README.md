# 기물별 대기·열람·조작 구분

> 2026-11-09 현재 읽기 경계: 아래는 2026-10-28 #111의 구현·시험 이력이다. 당시 모바일 별도·간략 장면 제한은 현재 계약이 아니다. 현재 모바일은 [공통 계약](../../CURRENT_CONTRACT.md)의 12방과 [MobileScene](../../../src/mobile/MobileScene.tsx) → [Office](../../../src/Office.tsx)를 공유한다. 후속 [모바일 방 상호작용](../mobile-room-interactions/README.md)과 [접촉 표면](../contact-surfaces/README.md)을 먼저 확인한다. 아래 승인·수치·당시 제한은 원문으로 보존한다.

2026-10-28 · #111. 사용자가 수락한 ‘자세 + 반복 동작 + 기물 반응’ 제안을 반영한다. #108의 손 접점은 유지하면서, 팔을 계속 뻗은 정적 자세를 작업 흐름으로 바꾼다.

## 상태와 행동

| 상태 | 표현 |
| --- | --- |
| 대기 | 팔을 내리고 발을 고정. 기물 반응 없음. 선택/호버는 `대기 · 활동 확인 대기` |
| 열람 | 고개를 천천히 기울이고 화면 영역을 번갈아 확인. 손은 실제 표면에 닿기 전에서 멈추며 가끔 가리킴. `열람 · 화면 확인 중` |
| 조작 | 팔 뻗기 → 접촉·조작 → 손 떼기 → 확인. 해당 기물의 조작부에만 약한 반응. `조작 · 랙 점검 중` 등 구체적 동사 |

| 기물 | 흐름 |
| --- | --- |
| 서가 | 책등 접근 → 책 꺼내기 → 양손으로 펼쳐 확인 → 되돌리기 → 팔 내리기. 꺼낸 동안 선택한 슬롯을 어둡게 표시 |
| 서버 랙 | 하단 패널 접촉·짧은 조작 → 팔 내림 → 패널 확인. 접촉 때만 해당 조작부 강조 |
| 키오스크 | 화면 터치 → 손 떼기 → 결과 영역 확인. 터치 반응과 읽는 영역을 구분 |
| 보드 | 마커로 짧은 선 그리기 → 팔 내림 → 확인. 사용자 입력 대기는 마커 없이 열람 자세 |
| 정비대 | 입력 동작 → 손 떼기 → 확인. 기존 키보드 높이·지지면 유지 |
| 콘솔 | 고개·시선 이동, 화면 영역 강조, 가끔 가리키기. 버튼 누르기나 타이핑을 만들지 않음 |
| 커피 | 버튼 → 추출 대기/물줄기 → 컵 집기·확인 → 컵 되돌리기 → 팔 내림. 컵은 항상 하나 |

각 직원의 시계는 ID와 작업점/관측 자격에 연결한다. 리스트 순서로 외형이나 동작 속도를 바꾸지 않는다. 동시에 시작하더라도 ID별 주기가 조금씩 다르다. 발·골반은 팔 동작과 분리해 고정한다.

## 에셋과 합성

내장 Imagegen으로 **16종 몸통 레이어**와 **컵 없는 커피 머신**을 제작했다. [원본·프롬프트·참조 해시](../../../assets/design-source/action-cycles/source.json)를 보존하며 기존 원본은 교체하지 않는다. 알파 연결 성분으로 전체 실루엣을 분리하고 실측 소매 연결점–바닥 높이로 등록한다. 귀·뿔의 전체 높이 때문에 몸을 줄이지 않는다.

런타임은 같은 몸통에 앞/뒤 팔을 합성하고 등록된 목 위치에서만 고개를 작게 기울인다. 몸통/발 이미지를 전신 흔들림으로 움직이지 않는다. 서가의 열린 책은 기존 에셋을 재사용하며, 별도 컵은 Canvas 도형으로 그린다. 새 커피 머신에는 컵이 구워져 있지 않으므로 컵을 집었을 때 중복되지 않는다. 직원이 없어도 기물에는 컵 하나가 남는다.

캐릭터 위 상시 문구는 추가하지 않는다. 선택된 직원의 기존 DOM 설명과 몸 위에 마우스를 올렸을 때 구체적인 동사를 보여준다. 선택 설명은 내부 반복 단계마다 알림을 내지 않고 업무 종류나 관측 자격이 바뀔 때 갱신한다.

## 관측 경계와 모션 줄이기

관측 연결 + 최근 활동 + active phase + 활성 도구가 있어야 작업한다. 콘솔·독서는 열람, 명시적 사용자 입력은 조작이 아닌 확인으로 표현한다. 도구 공백·반환·오래된 기록·관측 끊김은 조작과 기물 반응을 중지한다. 화면 밖·숨김에서는 동작 시계를 진행하지 않는다.

모션 줄이기는 조작의 정적 접촉 자세 또는 열람의 정적 가리키기와 동사 문구를 유지한다. 대기와 같은 자세로 만들지 않는다. 반복 동작의 끝은 성공 판정이 아니며, 새 완료 체크나 작업 성공 추정은 추가하지 않는다. 이 장면은 관측 활동의 2D 연출이며 실제 손동작·책 이동·커피 소비를 측정하지 않는다.

## 검증

- 전체 테스트 **241개**, 타입 검사·빌드, **364에셋 / 728배포 파일** 원본·참조·마스터·배포 해시 검사 통과.
- 격리 production HTTP/SSE fixture **127.0.0.1:4411**. 수집기/운영 DB를 열지 않고 합성 기록으로 재현한다.
- 데스크톱 **12개 방**, **16종×7기물 112조합**의 몸통/팔/상태 캡처.
- 실제 Canvas의 기물 주변을 기록한 **7개 WebM 영상**(각 약10초). 도달·접촉·손 떼기·확인, 책 반환, 추출·컵 집기·반환, 열람을 확인했다.
- 각 영상에서 발 좌표 고정, 동작 단계 및 손/고개 변화, 커피 컵 항상1개·서가 책 최대1개를 검사. 42개 시점의 영상을 다시 디코딩해 정지 화면으로 검토.
- 7기물 모션 줄이기 정지 및 도구 공백, 관측 끊김, 직원 없는 커피 코너, 선택/호버 동사, 390px 모바일 서버실 가로 넘침 검사. 브라우저 오류0건.
- [검증 JSON](verification.json) · [서가](clips/shelf.webm) · [랙](clips/rack.webm) · [키오스크](clips/search.webm) · [보드](clips/board.webm) · [정비대](clips/bench.webm) · [콘솔](clips/monitor.webm) · [커피](clips/coffee.webm).

재현: `node scripts/prepare-action-cycles.mjs` → `node scripts/verify-full-art.mjs` → `yarn test` → `yarn build`. 별도 터미널에서 `OFFICE_PORT=4411`로 `yarn tsx scripts/library-runtime-probe.ts`를 실행한다. `output/playwright/action-cycles/{rooms,species,states,clips,frames}`를 만든 뒤, Playwright CLI로 `scripts/verify-action-cycles.js`를 한 번에 하나만 실행하고 출력을 `output/action-cycles.log`에 저장한다. `node scripts/save-action-cycles.mjs`로 전체성 검증과 갤러리를 만든다. 생성한 로컬 갤러리의 file URL을 CLI 브라우저에 연 뒤 `scripts/review-action-videos.js`와 `action-filmstrips.mjs`로 영상을 디코딩한 QA 화면을 만든다. `action-species-sheets.mjs`는 16종의 소매 접점을 비교하는 QA 도구다.

전체 영상·비교 갤러리는 채팅의 `output/playwright/action-cycles-final/index.html`에 보존한다. 모바일은 별도 간략 장면이므로 이 새 팔 연출을 그대로 적용한 것은 아니다.

인계: INDEX·루트 지침 → #108 기록·scoped DESIGN → 접점/렌더러·에셋·선택 설명을 확인했다. 후속 기물/종 추가 시 상태 자격, 관절 등록, 소품 수, 영상 전체 주기를 함께 검사한다. 사용량은 ordinaryUsageAllowed=true/주간65%였으나 모델별 적용과 5시간 초기화 구간이 null이라 임의 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.


## #431 U008 보관 영상 후속 QA의 현재 경계

위 #111의 생성/Canvas 검증/권리 주장은 역사적 기록으로 보존한다. 현재 review-action-videos.js의 직접 page URL·fixed screenshot 쓰기와 action-filmstrips.mjs의 default/임의 폴더 열거 쓰기는 거절한다. 새 명시 진입점은 node --import tsx scripts/run-action-video-review.mjs --root <현재 linked worktree> --cli <명시 기존 CLI>다. 기존 보관 clips의 shelf/rack/search/board/bench/monitor/coffee7개만 현재 bounded same-FD로 읽고 각각의 bytes/SHA·현재 읽기 시각·선택 source/도구 버전과 새 UUID run을 연결한다. 원 생성 순간부터 불변이나 생성기의 실행 귀속/권리를 인증하지 않는다.

소유 in-memory static gallery가 선택7 WebM과 정확한 단일 byte range만 응답하며 제품 HTTP/API/DB/운영 포트·기존 Office fixture는 사용하지 않는다. 기존 검토된 CLI의 빈 global/session registry·child 환경·명시 launch/global 설정과 선택 CLI source 전후 검사를 재사용한다. 각 영상의 현재 browser metadata duration과6시점0.5/1.7/3.3/5.1/7.1/9.1초의 실제 currentTime/decoded mediaTime을 검사한다. 무한 metadata duration은 현재 browser에서 한 번 끝 seek 후 finite duration을 확인하고, 확인되지 않으면 실패로 보존한다. 다른 codec/FFmpeg 설치·캐시 탐색이나 영상 재생성으로 우회하지 않는다. 현재 42PNG 전체 decode 후 같은6개를3×2·caption30px로 합성해7filmstrip을 새 run에 보존한다.

빈/부분 결과·잘못된 시점·입력/도구 변경·PNG 실패·소유 CLI/gallery 종료 미확인은 성공 sidecar를 만들지 않는다. 선택 영상7SHA와 source/end 해시 및 정제된42frame/7filmstrip 연결을 함께 기록한다. 현재 decoder/Sharp의 표시 버전과 선택 설치 source는 실제 binary/전체 dependency/라이선스 인증과 구분한다. 원 Canvas/UI·기물 동작·실기기·새 영상·원 권리·장시간 수용을 재검증한 결과가 아니다. 이 세션의 시험/build/실제 QA 자식 명령 TEMP/TMP는 자기 F 드라이브 output의 전용 임시 폴더로 지정하며 OS/user/app 영구 환경은 바꾸지 않는다.

첫 실제sourcea62c3e2의runa60617ff-6768-455f-937b-a82ba41616d2는 browser157.0.8103.80에서7영상×6seek/decoded mediaTime·42PNG fullDecode 및CLI/gallery 종료/source-end를 확인했지만 전체 capture는 실패/성공sidecar없음으로 보존한다. encoded media520×440과 CSS locator screenshot520×441을 같다고 본 Node 검사가 filmstrip 직전에 거절했기 때문이다. 이를 성공으로 바꾸거나 원 PNG를 덮어쓰지 않는다. 후속 검사는 native/media와 실제PNG를 분리하고 각 축0..1 outward rounding 및 key별6장 같은 실제geometry만 허용한다. 무제한 치수 완화·resize/crop은 하지 않는다.

이 실패 자료의 후속은 node --import tsx scripts/action-video-postprocess.mjs --root <현재 worktree> --run <명시 원UUID> --source <원40자리SHA>다. 원request/capture/review/proof/status의 현재FD bytes SHA·기록된42PNG hash/전체decode·현재7WebM SHA와 원source/run을 연결한 새UUID에7filmstrip과 후처리 근거를 쓴다. 원 전체 capture의 실패/sidecar없음·원 실제 디코딩과 현재 사후 읽기/합성은 구분한다. 새processing observedAt 이후의 현재 일관성 증거일 뿐 과거 실행부터 변조 없었음을 소급 인증하지 않는다. UI/browser 재실행·영상 재생성은 없다.

2026-11-22 사후 합성 1회는 sourcef31366157519d201810aa3ef2879b5e769cd4c66(clean), observedAt2026-11-22T04:08:41.228Z의 새run1e1ca110-40c8-4a15-a61e-cbf94da3d5b5/record742996df-6bfc-40ea-ae89-c61d965c9068다. 별도 bounded reader로 file-integrity-only valid/73files(입력63개10,606,246B·request/report·출력8개)를 확인했다. 원42PNG/현재7WebM/원metadata5/원decoder와gallery입력2개를 현재 읽어 연결한7filmstrip9,436,049B는 모두1560×942/fullDecode다. 7장 모두 원6프레임의RGBA 픽셀 행 전체가3×2의해당위치와일치했고 대표shelf1장은직접열람해6시점caption을확인했다. 원영상10.170285~10.171163초의7개metadata는이번실제읽기에서모두finite였으며Infinityfallback분기의실제검증으로세지않는다.

원sourcea62c3e21e67149ec095ee20c18e0fa0dad90dcb3/runa60617ff-6768-455f-937b-a82ba41616d2는여전히전체capture실패/sidecar없음이며원reportSHA90ef6fca95c2790db8b57621ed2c383585b0c1d8053f63bebd96309a99eca4f6과42PNG를덮어쓰지않았다. 현재post-read/합성과원decoder실행은별개이며uiRerun=false/browserCalls=0다. sourcef313661의관련10/0fail0skip76.58s·타입build39.87s(Vite20.96s)·remote18·docs898/링크2340을확인했다. 초기a62의관련6/빌드통과는현재후속코드검증과구분한다. sourcef313661뒤EOF기록만추가한head를실제decoder재실행으로표시하지않는다. 개별full반복은관제의family통합full1회와구분해생략하며hostedCI사전계정실패를수동재실행하거나결제/한도를변경하지않는다.
