# YBH WORKS 디자인 시안 통합 목록

이 문서는 콘셉트 시안 묶음의 안내다. 디자인 하위 폴더의 구현·검증·제안 및 모든 첨부 파일은 [docs 전체 파일 관리 대장](../DOCUMENT_REGISTER.md)에서 구분한다. 파일·역할 변경 시 이 목록과 대장을 함께 갱신한다.

모바일 화면 12개 방·16종 외형·기물별 전체 동작의 최신 결과는 [모바일 방 점검·반영](mobile-room-interactions/README.md)을 확인한다.

2026-10-28 [방별 가구 배치 개선](room-ergonomics/README.md)은 #104의 배치·정적 착석 검증 이력이다. 현재 공통 원본은 [제품 계약](../CURRENT_CONTRACT.md), 후속 몸통/손 접점은 [접촉 표면](contact-surfaces/README.md)을 따른다.

현재 착석·기물 접점은 [접촉 표면](contact-surfaces/README.md)과 [모바일 공통 방](mobile-room-interactions/README.md), [공통 공간 계약](../CURRENT_CONTRACT.md)을 먼저 확인한다. [초기 상호작용 검증](interactions/README.md)의 두 작업석·트레이 설명과 시험 수는 당시 이력이다.

시안 배치의 실제 관측 화면 1차 반영은 [구현·검증 기록](layout-phase1/README.md)을 먼저 확인한다. 전체 12개 방의 원점·크기·개별 가구를 시안과 공유하며, 행동 확장과 운영 서버 반영은 구분한다.

관리 위치: **`docs/design/`**. 갱신일: 2026-10-25.

디자인 시안 **18장**과 각 이미지의 **원본 생성 프롬프트 18개**를 이 폴더 바로 아래에서 관리한다. 캐릭터 비교표 4장(동물 16종), 공간·배치 시안 14장이다. 아래 이미지 이름을 누르면 원본 PNG가 열린다.

## 전체 목록

[모바일 간략·상세 에셋과 조합 검증](MOBILE_ASSETS.md)은 직원4종·배경4종·작업석·동작64프레임을 별도로 제작해 실제 React/Canvas 화면에 합성한 결과다. [에셋 갤러리](mobile-v1/review-board.html)와 [화면 캡처](mobile-v1/compact-390.png)를 제공하며, 운영 UI 교체와 실제 휴대폰 접속은 범위 밖이다.
[연결된 사무실 구현 시안](office-proposal/README.md)에서 실제 v2 에셋을 배치한 전체 층, 12개 방 확대, 38개 작업점의 접근 경로와 합성 직원 이동을 직접 조작한다. 서버 없이 여는 단일 HTML과 전체 층 PNG를 제공한다. 운영 앱 반영과 구분한다.

최신 [방별 구현 시안 v2](room-studies-v2/README.md)는 엄격 심사 지적을 반영해 12개 방을 독립 가구로 다시 구성했다. 새 에셋 5종, 가구/착석/접근 경로 36장과 38개 작업점 검사를 제공한다. 이전 24장은 비교용이며 운영 앱 반영과 구분한다.

2026-10-26 [실제 에셋 기반 방별 구현 시안](room-studies/README.md)을 추가했다. 12개 방의 가구 배치·직원 크기 비교 24장, 확대 갤러리와 실제 에셋/배치 좌표를 제공한다. 기존 PNG를 합성한 새 배치 제안이며 운영 앱 반영과 구분한다.

전체 탭의 중앙 미팅 공간·연결 복도·주변 12개 방·엘리베이터는 [연결형 전체 층 구현](CONNECTED_FLOOR.md)에 반영했다. 다른 세션의 #53 공통 API·서버실·검증 평면을 보존하며 새 건축/독립 가구를 합성한다. 캡처는 명시적인 합성 검증 기록이다.

연결형 전체 층 구현을 위한 [추가 에셋 13종 제작 기록](FLOOR_ASSETS.md)과 [검토 갤러리](FLOOR_ASSET_GALLERY.html)를 추가했다. 벽·출입구·바닥·엘리베이터·독립 가구 원본이며, 외곽 알파/접합/배치 보정 전 후보다. 앱에 적용한 결과와 구분한다.

착석 잘림·장면 연속성·넓은 양방향 복도와 확대/축소의 최신 변경은 [카메라·복도 개선 결과](NAVIGATION.md)에 기록했다. 전체 층 시안과 현재 모듈 격자의 차이와 한계도 함께 설명한다.

현재 적용 범위는 [12개 공간·16종·착석·보행 구현 결과](FULL_OFFICE.md)에서 관리한다. 원본·프롬프트·참조 해시는 `assets/design-source/full-v3/`, 배포 이미지는 `public/office-assets/full-v3/`, 검증 화면은 `docs/design/full/`에 모았다. 상세 시안 52장을 그대로 배경으로 사용하는 방식은 아니다.

먼저 적용한 **자료실과 고양이·강아지·곰·토끼**의 정지 포즈 검증은 [첫 적용 이력](LIBRARY_RUNTIME.md)에 보존했다. 현재 구현은 대표 작업석 착석과 16종의 보행 프레임까지 포함한다.

코드 적용의 첫 소규모 단위는 [캐릭터·공간·가구 사용 검증실](ASSET_LAB.md)에 구현 결과와 통과/보완 범위를 기록했다.

제작용 이미지 후보는 [첫 두 공간 에셋 안내](ASSETS.md)와 [전체 갤러리](ASSET_GALLERY.html)에서 확인한다. 원본·프롬프트·검토 정보와 배포용 1x/2x 파일을 연결해 관리한다.

실제 반영 준비는 [구현·에셋 실행 계획](IMPLEMENTATION_PLAN.md)과 [도구 설치·검증 현황](TOOLCHAIN.md)에 정리했다. 설치된 파일과 실제 실행 통과 여부를 구분하며, 시안이나 환경 검사 이미지는 완성된 제작 자산이 아니다.

[장소별 상세 시안 52종](details/README.md)에서 13개 대상의 빈 공간·가구·상호작용·상태/가림 최종 선택본 52장과 프롬프트·검토 기록을 확인한다. 수정 전 버전 16장도 함께 보존했다. [완료 검토·파일 검증](details/VERIFICATION.md)과 [다음 구현 준비물](details/COMMON.md)을 함께 확인한다. 아래 18장은 기존 콘셉트 목록이다.

| 구분 | 시안 PNG | 원본 생성 프롬프트 |
| --- | --- | --- |
| 캐릭터 | [고양이·강아지·곰·토끼](animal-employees-comparison-v1.png) | [프롬프트](animal-employees-comparison-v1-prompt.txt) |
| 캐릭터 | [펭귄·여우·늑대·호랑이](animal-employees-penguin-fox-wolf-tiger-v1.png) | [프롬프트](animal-employees-penguin-fox-wolf-tiger-v1-prompt.txt) |
| 캐릭터 | [레서판다·햄스터·사슴·양](animal-employees-red-panda-hamster-deer-sheep-v1.png) | [프롬프트](animal-employees-red-panda-hamster-deer-sheep-v1-prompt.txt) |
| 캐릭터 | [돼지·고슴도치·수달·너구리](animal-employees-pig-hedgehog-otter-raccoon-dog-v1.png) | [프롬프트](animal-employees-pig-hedgehog-otter-raccoon-dog-v1-prompt.txt) |
| 기본 공간 | [자료실](library-room-concept-v1.png) | [프롬프트](library-room-concept-v1-prompt.txt) |
| 기본 공간 | [회의실 1안](meeting-room-concept-v1.png) | [프롬프트](meeting-room-concept-v1-prompt.txt) |
| 기본 공간 | [서버실](server-room-concept-v1.png) | [프롬프트](server-room-concept-v1-prompt.txt) |
| 기본 공간 | [개발실](development-room-concept-v1.png) | [프롬프트](development-room-concept-v1-prompt.txt) |
| 기본 공간 | [정보검색실](information-search-room-concept-v1.png) | [프롬프트](information-search-room-concept-v1-prompt.txt) |
| 기본 공간 | [회의실 2안](meeting-room-concept-v2.png) | [프롬프트](meeting-room-concept-v2-prompt.txt) |
| 확장 공간 | [사용자 자리·브리핑석](01-user-briefing.png) | [프롬프트](01-user-briefing-prompt.txt) |
| 배치 | [전체 층 배치](02-floor-layout.png) | [프롬프트](02-floor-layout-prompt.txt) |
| 확장 공간 | [검사실](03-inspection-room.png) | [프롬프트](03-inspection-room-prompt.txt) |
| 확장 공간 | [실험실](04-testing-room.png) | [프롬프트](04-testing-room-prompt.txt) |
| 확장 공간 | [공동 미팅룸](05-shared-review-room.png) | [프롬프트](05-shared-review-room-prompt.txt) |
| 확장 공간 | [제작 스튜디오](06-production-studio.png) | [프롬프트](06-production-studio-prompt.txt) |
| 확장 공간 | [휴게실](07-break-lounge.png) | [프롬프트](07-break-lounge-prompt.txt) |
| 확장 공간 | [충전실](08-quota-waiting-lounge.png) | [프롬프트](08-quota-waiting-lounge-prompt.txt) |

## 한눈에 보기

### 캐릭터

| 시안 | 미리보기 |
| --- | --- |
| [고양이·강아지·곰·토끼](animal-employees-comparison-v1.png) | ![고양이·강아지·곰·토끼](animal-employees-comparison-v1.png) |
| [펭귄·여우·늑대·호랑이](animal-employees-penguin-fox-wolf-tiger-v1.png) | ![펭귄·여우·늑대·호랑이](animal-employees-penguin-fox-wolf-tiger-v1.png) |
| [레서판다·햄스터·사슴·양](animal-employees-red-panda-hamster-deer-sheep-v1.png) | ![레서판다·햄스터·사슴·양](animal-employees-red-panda-hamster-deer-sheep-v1.png) |
| [돼지·고슴도치·수달·너구리](animal-employees-pig-hedgehog-otter-raccoon-dog-v1.png) | ![돼지·고슴도치·수달·너구리](animal-employees-pig-hedgehog-otter-raccoon-dog-v1.png) |

### 기본 공간

| 시안 | 미리보기 |
| --- | --- |
| [자료실](library-room-concept-v1.png) | ![자료실](library-room-concept-v1.png) |
| [회의실 1안](meeting-room-concept-v1.png) | ![회의실 1안](meeting-room-concept-v1.png) |
| [서버실](server-room-concept-v1.png) | ![서버실](server-room-concept-v1.png) |
| [개발실](development-room-concept-v1.png) | ![개발실](development-room-concept-v1.png) |
| [정보검색실](information-search-room-concept-v1.png) | ![정보검색실](information-search-room-concept-v1.png) |
| [회의실 2안](meeting-room-concept-v2.png) | ![회의실 2안](meeting-room-concept-v2.png) |

### 확장 공간

| 시안 | 미리보기 |
| --- | --- |
| [사용자 자리·브리핑석](01-user-briefing.png) | ![사용자 자리·브리핑석](01-user-briefing.png) |
| [검사실](03-inspection-room.png) | ![검사실](03-inspection-room.png) |
| [실험실](04-testing-room.png) | ![실험실](04-testing-room.png) |
| [공동 미팅룸](05-shared-review-room.png) | ![공동 미팅룸](05-shared-review-room.png) |
| [제작 스튜디오](06-production-studio.png) | ![제작 스튜디오](06-production-studio.png) |
| [휴게실](07-break-lounge.png) | ![휴게실](07-break-lounge.png) |
| [충전실](08-quota-waiting-lounge.png) | ![충전실](08-quota-waiting-lounge.png) |

### 배치

| 시안 | 미리보기 |
| --- | --- |
| [전체 층 배치](02-floor-layout.png) | ![전체 층 배치](02-floor-layout.png) |

## 관리 규칙

- 새 시안과 프롬프트도 이 폴더에 함께 저장하고 위 목록을 갱신한다. `output/design`과 도구의 생성 원본 폴더는 통합 이전 복사본·백업의 위치다. 이후 관리 기준은 이 폴더다.
- 같은 시안의 변경안은 `-v2`, `-v3`처럼 별도 파일로 남긴다. 시안 검토만으로 확정 디자인·구현 완료를 선언하지 않는다.
- PNG와 같은 이름의 `-prompt.txt`를 함께 보존한다. 이미지 편집이 포함된 경우 후속 편집 프롬프트도 그 파일에 기록한다.
- [manifest.json](manifest.json)은 18개 이미지의 SHA-256과 통합 전 출처를 기록한다. 이미지가 추가·변경되면 함께 갱신한다.
- 시안·목록·프롬프트는 Git으로 관리한다. 다른 PC에서도 이 저장소의 `docs/design`만 확인하면 된다.

## 통합·검토 기록

- 기존 `output/design`의 초기 8장을 복사했고, 생성 원본 폴더에만 남아 있던 정보검색실·회의실 2안을 추가했다. 마지막 두 장의 원본 생성 프롬프트는 같은 채팅의 로컬 실행 기록에서 복구했다. 이미지와 프롬프트를 새로 생성하지 않았다.
- 기존 `2026-10-23-room-concepts`에 있던 PNG·프롬프트 8쌍은 이 폴더로 옮겼다. [당시 제작 묶음의 설명](2026-10-23-room-concepts/README.md)은 유지하고 새 이미지 위치로 링크를 갱신했다.
- 기존 `output/design`과 생성 원본 폴더의 백업은 보존했다. 통합본 이미지의 바이트가 각 원본과 일치하는지 SHA-256으로 확인했다.
- 내장 이미지 생성 도구로 제작한 시각 검토용 이미지다. 직원·화면·상태는 예시이며 실제 활동·자동 재개·검증 성공의 근거가 아니다. 작은 화면 가독성·정확한 치수·충돌·동선은 앱 적용 단계에서 별도 확인한다.
- 전체 층 배치는 개념도이고 축소된 소품은 개별 공간 시안과 다를 수 있다. 실제 적용은 개별 시안과 상태 계약을 함께 검토한다.
