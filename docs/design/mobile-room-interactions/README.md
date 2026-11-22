# 모바일 방·기물 상호작용

2026-10-28 · #117. `/`의 모바일 화면만 변경한다. 데스크톱 방 배치, 수집기, 활동 분류, 운영 DB는 변경하지 않는다.

## 발견한 문제와 수정

변경 전 운영 빌드를 복사한 격리 서버에서 12개 방을 각각 캡처했다. 기존 모바일은 3종 작업석을 화면 좌표로 조합하고 방마다 한 명만 남겼다. 방별 전체 가구·통로가 없으므로 가구가 없는 7개 방에서는 기물별 상호작용 자체가 불가능했다. 바닥이 비었다는 사실을 정상 배치로 판정하지 않았다.

| 방 | 변경 전 위치·문제 | 원인 / 반영한 개선 |
|---|---|---|
| 자료실 | 중앙 독서석만 표시. 의자와 골반의 등록 기준이 다르고 서가 이용이 없음 | 고정84px 의자/96px 전신 합성 → 실제 독서 의자·좌판·책상 안 열린 책과 서가 접근점을 함께 사용 |
| 개발실 | 중앙 컴퓨터석만 표시. 키보드가 정면, 직원은 정면을 향해 손이 떨어짐 | 고정 정면 프레임 → 책상 작업면 방향의 뒤쪽 착석·키보드 접점과 손목 입력 |
| 사용자 자리 | 중앙 빈 바닥에 서 있음. 컴퓨터/질문 보드 없음 | 중립 작업석 치환 → 실제 컴퓨터석·요청 보드. 입력 대기를 조작으로 표시하지 않음 |
| 회의실 | 빈 바닥·서 있는 직원. 회의용 자리 없음 | 공통 중립 처리 → 원탁·패딩 좌석 4개. 좌판 뒤에 몸이 가려지지 않는 깊이 순서 |
| 정보검색실 | 빈 바닥. 검색 단말과 자료 열람이 구별되지 않음 | 공통 중립 처리 → 낮은 키오스크 화면과 독서석·서가. 단말의 실제 화면에 고정 길이 팔 접촉 |
| 서버실 | 일반 개발 책상 1개. 랙·정비대·콘솔 누락 | 개발 작업석 재사용 → 컴퓨터 2석·랙 2곳·정비대·열람 콘솔 6개 예약. 통로와 접근 여유 유지 |
| 검사실 | 자료실과 같은 독서석. 검사 보드 누락 | 독서석 치환 → 독서석·결과 보드의 목적과 접점 유지 |
| 실험실 | 일반 컴퓨터석. 테스트 랙·재현/결과 보드 누락 | 개발 작업석 치환 → 실제 재현석·컴퓨터·랙·보드의 개별 접점 |
| 공동 미팅룸 | 빈 바닥. 테이블이나 좌석 없음 | 공통 중립 처리 → 원탁 4개 자리와 공유 보드. 실제 참석을 확정하지 않음 |
| 제작 스튜디오 | 빈 바닥. 펜 디스플레이 없음 | 공통 중립 처리 → 펜 화면과 스타일러스 접촉. 관측 공백에는 그리기를 멈춤 |
| 휴게실 | 빈 바닥. 의자·커피 기물 없음 | 공통 중립 처리 → 안락의자·커피 조작부와 별도 컵. 침묵을 휴식으로 분류하지 않음 |
| 충전실 | 빈 바닥. 테이블·충전 대기 좌석 없음 | 공통 중립 처리 → 4개 패딩 좌석과 테이블. 한도 회복·작업 재개를 연출로 확정하지 않음 |

## 구현

모바일 `MobileScene`이 기존 `Office`의 방 단위 렌더러를 사용한다. 같은 가구 좌표, 장애물, 자리 예약, 좌판 등록, 깊이, 고정 길이 팔과 소품 소유를 사용하므로 데스크톱용 원본을 별도 화면 좌표로 늘이거나 재등록하지 않는다. 16종이 각자의 실제 전신을 사용한다. 기존 검증된 에셋으로 표현 가능해 새 이미지 생성은 필요하지 않았다.

- ‘둘러볼 방’에서 12개 방을 탐색한다. 방 탐색은 세션 활동·장소를 변경하지 않는다. 선택 직원이 바뀌면 그 직원의 관측 방을 따른다.
- 한 번에 한 방을 표시한다. 방당 최대4명, 서버실6명. 정원 초과 직원은 상세 목록에서 선택한다. 빈 방도 둘러볼 수 있지만 직원을 만들지 않는다.
- 확대 .5–3배, 끌기, 화면 맞춤과 키보드 제어. 방 선택·확대 버튼은 최소44px. 가구·손은 확대해서 확인할 수 있다. 캔버스 바깥은 페이지 스크롤 영역이다.
- 직원 이름/상태 버튼은 가구 위에 덮지 않고 장면 아래에 놓는다. 선택은 같은 세션의 상세로 연결한다.
- 준비/손 뻗기→접촉→손 떼기→확인, 서가의 꺼내기/열람/반환, 커피 조작/추출/컵 잡기/확인/반환은 기존 `workFrame` 연출을 사용한다. 컴퓨터/독서/펜은 기존의 좌판 고정·작은 손목 동작이며 착석 전신을 흔들지 않는다.
- 서 있는 기물 작업의 상완 .18u·전완 .17u를 유지한다. 손이 닿도록 직원의 접근점이 가구 가까이에 있는 기존 공간 계약을 사용한다. 발과 골반은 팔 동작과 분리한다.
- 모션 줄이기, 관측 끊김, 화면 밖/문서 숨김에서는 동작을 멈춘다. 도구 공백에는 현재 자세를 유지하고 조작을 표시하지 않는다.
- Work/복원 중/위치 미확인은 방 직원에 포함하지 않고, 기존 생각·대기 자리 및 메타데이터 설명을 유지한다.
- 가구/직원 이미지 실패는 부모의 오류 상태에 보존한다. 화면 전환으로 자동 재시도하지 않으며 명시적 버튼으로 복구한다. 숨긴 데스크톱과 카메라 도움말 ID가 충돌하지 않도록 접두사를 쓴다.
- 5초 주기 관측 시계는 SSE 직후에도 현재 시각으로 분류한다. 새 기록이 이전 tick보다 뒤라는 이유로 잠깐 과거/미확인으로 표시되던 문제를 함께 보완했다.

## 검증과 자료

최종 결과와 재현 명령은 이 절에 기록한다. 원본 캡처/주기 영상은 `output/playwright/mobile-rooms/`에 보존하고, 리뷰에 필요한 비교 자료는 이 폴더에 둔다. 캡처의 직원은 명시적인 합성 데이터이며 실제 직원 활동 캡처로 제시하지 않는다. 운영 확인은 별도 읽기 전용으로 수행한다.

## 표현 한계

방/손동작/기물 반응은 관측 활동의 2D 시각화다. 신체 센서 기록, 실제 회의 참석·커피 소비나 작업 성공의 증거가 아니다. 전신 앉기/이석은 경로와 접점 보간 후 래스터 자세를 바꾸는 기존 방식이며 관절별 해부학적 앉기 리그는 아니다. 대화·대기 좌석과 안락의자는 차분한 착석으로 표현한다. 실제 휴대폰 Safari/Android의 성능을 PC Chromium 터치 검증만으로 확정하지 않는다.

인계: INDEX·AGENTS·CLAUDE, 제품 범위, 행동 기준 §5–7, scoped DESIGN과 모바일/접점/동작/고정 팔 문서를 확인했다. 사용량은 주간74%였으나 모델별 적용·5시간 한도가 null이라 유효한 초기화 이후 시각을 확정할 수 없어 임의 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

### 최종 결과

- **244개 테스트**, 타입 검사·production 빌드 통과.
- 12개 방 변경 전후 캡처를 직접 검토했다. 기존 화면은 운영 빌드를 복사한4428 격리 서버, 수정본은4427의 실제 App·HTTP/SSE로 재현했다.
- **50개 예약 자리 × 16종 = 800개 확대 캡처**. 실제 좌판·작업면·손 접점·가림과 외형별 실루엣을 방별 시트로 직접 확인했다. 원본 PNG는 로컬 출력, 리뷰용50개 WebP 시트는 `contacts/`에 보존한다.
- **13개 전체 주기 영상**: 서가·랙·검색 단말·보드·정비대·콘솔·커피·입력·독서·펜·회의 좌석·안락의자·충전 좌석. 각 영상에서0.5/1.7/3.3/5.1/7.1/9.1초를 실제 WebM 디코딩해 직접 비교했다. 책/컵 중복 없음, 앉은 골반/서 있는 발 고정, 서 있는 팔 길이 상한·팔꿈치 굽힘 방향 유지. 16종 전체는 정지 접점과 기존192개 서 있는 접점의 전체 주기 수치 검사로 검증했으며, 모든 외형의800조합을 각각 영상 녹화했다는 뜻은 아니다.
- 모바일 입력·펜은 접점 접근→조작→손목 거두기→확인을 추가했다. 펜은 손과 함께 이동하며 길이를 늘여 화면에 붙이지 않는다. reduced-motion의 접촉 자세는 기존800캡처와 동일하고, 바뀐 두 동작 영상은 최종 빌드에서 다시 기록했다. 새 단위 검사는3개 크기와6개 접촉 위상에서 펜 길이/원본 손목·도구 등록이 불변인지 확인한다.
- 대기/도구 공백·관측 끊김·모션 줄이기, 화면 밖 그리기 중지, 기록 순서 변경 시 자리 유지, 위치 변경,12개 빈 방, 이미지 실패 유지/명시 재시도, 숨긴 desktop과 고유 ID를 검사했다.
- 320/430 세로·740/568 가로·키보드 높이340에서 넘침 없음. 기존 카드 정렬/가로 필터6그룹과 연결 갱신/초안/생각·대기6그룹 회귀 검사도 통과했다.
- 초기 순서 검사는 착석 보간0.28초 중간을 비교해 실패했다. 보간 종료를 명시적으로 기다린 최종 검사에서는 자리가 유지됐다. 화면 밖 검사는 짧은 문서가 충분히 스크롤되지 않아 실패했으므로340px 높이에서 실제 Canvas가 화면 위로 벗어났는지 먼저 확인했다. 브라우저의 정지 영상 seek 캡처는 이전 프레임을 반복해 증거에서 제외하고, FFmpeg로 원본 WebM을 디코딩했다. 진단 실패를 제품 개선이나 영상 검증 성공으로 세지 않았다.

[검증 JSON](verification.json) · [방별 전후·16종 접점·영상 갤러리](gallery.html) · [책 전체 주기](clips/shelf.webm) · [커피 전체 주기](clips/coffee.webm) · [펜 들기/접촉](clips/draw.webm)

| 자료실 전 | 자료실 후 |
|---|---|
| ![전](before/reading.png) | ![후](after/reading.png) |

| 서버실 전 | 서버실 후 |
|---|---|
| ![전](before/executing.png) | ![후](after/executing.png) |

재현: `yarn install --frozen-lockfile` → `yarn test` → `yarn build`. `OFFICE_PORT=4427`·임시 `OFFICE_STATE_FILE`로 `yarn tsx scripts/library-runtime-probe.ts`를 실행한다. `playwright-cli -s=mobile-rooms117 open http://127.0.0.1:4427/#rooms` 후 `run-code --filename scripts/verify-mobile-rooms.js`를 실행하고 hash를 `species`, `cycles`, `states`로 바꾸어 같은 검사를 순서대로 수행한다. 같은 fixture를 동시에 변경하지 않는다. 산출물 폴더는 `output/playwright/mobile-rooms/{before,after,species,clips,frames}`다. 변경 전 재현은 별도 빌드 복사본을 `OFFICE_DIST_ROOT`로4428에 제공한다. `build-mobile-room-evidence.ts` → `review-mobile-room-videos.mjs` → `collect-mobile-room-verification.mjs`로 비교 자료를 생성한다. FFmpeg는 `FFMPEG_PATH` 또는 설치된 Playwright 번들에서 찾는다. 연결/카드 회귀는 `mobile-runtime-probe.ts`를4429에서 격리해 기존 검증 스크립트의 base와 출력 경로만 바꾸어 수행했다.


## #437 U008 보관 모바일 영상의 현재 디코딩·후처리

위 #117의 FFmpeg 검증과 browser stale-seek 실패, 원 verification.json 및13개 WebM은 원래 시점의 기록으로 보존한다. 새 현재 browser RVFC 검사는 그 FFmpeg 결과나 원 Canvas·기물 동작·800조합·변경 전 화면을 재검증/대체 인증하지 않는다. 기존 review-mobile-room-videos.mjs 직접 FFmpeg 자동 cache/PATH 탐색·고정 output/docs 쓰기는 거절하며, 현재 명시 진입점은 node --import tsx scripts/run-mobile-video-review.mjs --root <현재 linked worktree> --cli <명시 기존 CLI>다. 현재 지원 codec/RVFC/요청시점의 실제 mediaTime을 확인할 수 없으면 실패를 보존하고 중단한다. 새 codec/FFmpeg 설치·자동 fallback·캐시 탐색·120초 증액·영상 새 생성은 없다.

선택키는 shelf/rack/search/board/bench/monitor/coffee/typing/read/draw/meeting/lounge-seat/quota-seat13개, 시점은0.5/1.7/3.3/5.1/7.1/9.1초6개다. 원script의 static 예외 meeting/lounge-seat/quota-seat3개를 유지하며 나머지10개는 현재 decoded RGBA digest가6표본 중2개 이상 달라야 한다. 근거는 main db3fe35001e8551038120481147c676b0331299b의 원 script Git blob21a162630a23af350706cc8d831893ac19072208이다. 기존 PNG-file hash 기반 FFmpeg 검증과 새 RGBA 기반 browser 표본은 동일 실행/동일 decoder로 표시하지 않는다.

한 소유 static gallery/run에13원영상·현재선택source/도구·원 verification의 역사참조 SHA를 입력으로 묶고,78PNG와13개filmstrip의PNG/WebP 쌍을 출력한다. 원래 resize340×310·3×2·caption28px·1020×676·WebP quality90을 유지하며, native media와 CSS locator screenshot의 각축0..1 outward rounding/6장같은실제geometry와PNG전체decode를검사한다. sourceFrames의PNG/RGBA SHA와resize후RGBA SHA를각filmstrip에연결한다. family선택입력≤47개/공통64MiB, frame총128MiB와PNG/WebP strip합96MiB/출력107개를기존공통256MiB/256파일안에서검사한다. 이바이트상한은OSquota가아니다. current clip seek 디코딩은13×10.5초 Canvas 녹화와다르며120초내완료여부는실제새run에서만판정한다.

기존 reviewed isolated CLI의빈registry/child allowlist/명시launch·global설정/선택driver source전후검사를그대로재사용하고,기존7key action-video계약/제품/Office fixture/공통stage는변경하지않는다. 첫Node+명시tsx entry bootstrap은선택Sharp native의process-local VIPSHOME초기화를setup으로분리한뒤CLI/browser/output무작업import와무인자거절을검사한다. 처음모든env불변을요구한시험과잘못가정한Sharp index.js경로의실패는보존하고설치된실제ESM entry를확인해교정했다. child TEMP/TMP는어떤Git밖인지확인한소유unique F sibling/marker로만지정하며실제경로는개인receipt에두고OS/user/app영구환경은바꾸지않는다.

실측은 clean source64bcc80fd077f5db98b8ba263f128ef06c3a6e9c에서 정확히1회 수행했다. run2de1f07f-19e1-4b13-8cd1-8f7de4551aca, record2a267e33-00e0-4247-a5c7-59ce90e40f3a, 현재읽기2026-11-22T04:38:45.345Z, capture31.136초다. 입력38개8,272,052B·출력107개·sidecar검사147파일 valid(file-integrity-only)이며,78PNG19,065,890B와13stripPNG9,021,042B/WebP842,576B를 기록했다. Browser157.0.8103.80의 현재 codec/RVFC에서13영상 모두 초기duration이유한했고,6개시점RGBA가각각달랐다. 원 media680×620과PNG680×621의outward rounding을검사했다. 원영상·역사verification SHA는불변이며현재browser binary귀속과권리는unknown이다.

후속 bounded reader가78개원프레임SHA/RGBA와13개PNG/WebP의전체decode1020×676을검사하고,각PNG strip의3×2셀에대해resize된340×310전체RGBA행이원프레임과정확히일치함을확인했다. WebP는손실형식이므로픽셀동일성으로표시하지않는다. draw대표1장의6개caption/배치를직접열람했으며전체시각QA나원Canvas동작재검증으로확대하지않는다. cliClosed/galleryClosed true, errors빈배열, API/model/provider0, sourceClean/endMatched true다. 세부원장은소유output/mobile-video-437/ACCEPTANCE.json과동일run capture-staging에보존한다.

동일code source에서관련6검사(70.91초),타입·production build(53.89초),remote18검사,docs898/links2340을통과했다. family전체검사는중복실행하지않고root통합회귀로남긴다. 이실측뒤변경은이EOF결과기록뿐이며새source의UI재실행으로세지않는다. 원FFmpeg/stale-seek이력·원13WebM·Canvas·실기기·권리수용을현재디코딩결과로소급인증하지않는다.

## #443 U008 새 모바일 Canvas 영상의 격리 생산

#117의 `verify-mobile-rooms.js#cycles` 고정 출력 재현은 새 run의 출처 연결이 없었으므로 직접 쓰기를 거절한다. 현재 명시 진입점은 `node --import tsx scripts/run-mobile-cycle-capture.mjs --root <현재 linked worktree> --cli <명시 기존 CLI>`다. 기존 #437의 보관13영상 현재 디코딩과 구분하며, 원 WebM/FFmpeg/stale-seek/verification·800조합·변경 전 화면·244개 검사 집계는 변경하거나 자동 재실행하지 않는다.

인증된 `createLibraryRuntimeFixture`의 새 명시 `captureProfile:mobile-cycles`만 `contact-room` 및 고정9방을 허용한다. 기본 camera6시나리오/identity와 비capture legacy 동작은 유지하며 capture:false로 인증을 우회하지 않는다. 실제 App·built UI·합성 메모리 snapshot/SSE만 사용하고 DB/collector/모델/provider를 실행하지 않는다. 명시 full 보기·390×844/DPR3/touch·원래 zoom/center/ready RAF 장벽을 사용한다.

한 UUID run의 동일 fixture/소유 CLI에서13개 고정 key를 순서대로 별도 run-code 호출한다. 각 호출120초를 유지하고 각 영상10.5초를 녹화하므로 전체 최소136.5초와 개별 CLI 한도를 혼동하지 않는다. 680×620/16fps VP9, 원 anchor1/armErrors0·standing6개 phase/hands>5·coffee컵1·books≤1을 유지한다. WebM≤8MiB/개·합104MiB, telemetry frames/elbows≤5000 및 JSON 상한을 적용하고 case별 즉시 보관한다. AC 실패도 유효한 수치 evidence를 남긴 뒤 남은 case를 중단하며 자동 retry/fallback/timeout 증액은 없다. recorder/RAF/track을 finally에서 정리하고 Blob bytes는 소유 writer에 전송하여 OS 다운로드가 없다.

선택 source/build는 시작 전 입력으로 보관한다. 실행 중 실제 요청한 `office-assets` 공개 자산은 안전한 상대 경로·응답 성공/선언 길이(있을 때)·개별/총 예산을 검사하며, body 읽기 전에 소유 writer가 같은 FD로 검증한 dist/public 원본 길이를 확인한다. browser response SHA↔dist/public SHA↔Git blob/현재 commit↔기존 bounded input-pack의 개별 SHA를 연결한다. 동적으로 선택한 원본 pack/index는 이번 capture의 output/sidecar에 포함하고 시작 전 입력으로 소급 등록하지 않는다. 임의 경로/디렉토리 탐색·API/user body 수집은 하지 않는다. 원본 bytes 전체와 source/build fingerprint는 종료 시 다시 대조하고 fixture/SSE/listener/writer/CLI 종료가 확인되지 않으면 성공 sidecar를 발급하지 않는다. 권리·실기기·브라우저 실행파일 귀속은 미확인이다.

실제 생산 기록은 두 실행을 구분한다. 최초 clean541730d42fb1ea58f2b2fd9a0a3c00d3ae01b102/run820f93a3-8c7a-41f3-88cc-fae9572e4310은 첫 shelf WebM689,370B를 쓴 뒤 결과 형식 불일치로 실패했다. raw callback은 직접 case DTO를 반환했지만 소비부와 fake 검사가 잘못된 report 중첩을 기대했다. 이 실패 run/영상/asset60개 흔적·성공 sidecar 부재를 보존하며 첫 영상의 원AC 통과를 소급하지 않는다. 실제 callback을 브라우저 없이 조기 navigation 실패까지 실행하는 반환형식 회귀로 거짓 양성을 닫고 소비부를 직접 DTO 검증으로 교정했다. 별도로 응답 callback은 Promise를 push하기 전에1,000개 상한을 검사하며 실제 callback에2,500번 입력하는 회귀로 배열1,000개/고정오류16개 상한을 확인했다. 정확9방 제한은 최초 코드에 이미 있었고 변경하지 않았다.

원인 교정 후 독립 검토를 받은 clean96e2323f77197a1c888a761eef1af7055bd9a3a5에서 승인된 새1묶음을 실행했다. run48455fd2-2a3b-4cc8-9a84-c86fbc92c988, recorde4f753d7-c696-482c-b121-0e21ef723e87, 2026-11-22T05:29:07.840Z–05:32:55.922Z/전체228.082초다. 개별10.5초 녹화와 각 CLI120초는 유지했다. 입력58개1,564,944B·출력31개·sidecar91파일 valid(file-integrity-only), 영상13개 합8,732,194B다. 정확13case 원 anchor1/armErrors0/standing phase·hands/cup/books 수치 검사가 통과했다. 소유 fixture/SSE/listener/writer/CLI 종료 true, source/end 일치 true, errors빈배열, DB/모델/provider0을 확인했다.

실제 요청한 공개 자산100개4,322,135B를 기존 bounded pack1개4,051,457B와 index로 이번 capture output에 보관했다. 별도 reader와 root 독립 검토가 응답 SHA↔dist/public bytes↔pack/index 개별 SHA↔Git blob/현재 종료 대조를 확인했다. 영상별 file SHA/header 및 agent의 bounded EBML 검사는 VP9/680×620/각168blocks/마지막 block시각10,445–10,452ms를 확인했다. 이는16fps 기록의 컨테이너·시각 검사이며 codec frame 전체 decode나13영상 시각 수용 인증이 아니다. root는 별도 스크립트의 header 검사 범위를 구분해 확인했다. 자동78프레임 디코딩은 실행하지 않았다. 원13WebM과 역사 verification14개가 Git 원본과 같은 것도 별도로 확인했다.

후속 ignored reader의 첫 시도는 공통 readArtifactBytes가 dist를 거절해 중단했다. tracked producer 변경 없이 dist 원본 읽기만 기존 stableVisualFile(distRoot,선택상대경로,8MiB)로 좁혀 교정했으며 생산·replay를 다시 실행하지 않았다. reader/수용 요약은 소유 output/mobile-cycle-443에 보존한다. 원 실행 시점부터 무변조·전체 권리·실기기·브라우저 binary 귀속을 인증하지 않는다.

초기 a40 source의 관련22검사/remote18과 교정96e source의 wire·pure·profile 및 direct fake13 관련6검사(36.64초), 타입·fresh build(36.54초)를 구분한다. main8dcddad 통합 head69453644b0d85187e093ea0bca806460d560bd67에서는 제품 src/shared/public/server·producer가 불변이고 재사용 mobileRuntimeCliSession/mobileCaptureRoot의 선택 함수 SHA가 동일함을 확인했다. 새 build의28개 JS/CSS/worker 파일 SHA도 실제96e 기록과 모두 같았다. 통합 후 영향 관련7검사/remote18·타입/fresh build31.99초를 통과했다. 실제 영상은 다시 만들지 않았으며 큰 전체회귀는 root 통합으로 남긴다. 이후 변경은 이 EOF 결과기록뿐이다.
