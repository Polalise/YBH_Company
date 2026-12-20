# 착석과 도구별 상호작용 개선

> 2026-11-09 현재 읽기 경계: 아래는 2026-10-28 #108의 구현·시험 이력이다. 팔이 포함된 자세에 손목을 덧그리는 설명과 별도 모바일 장면 제한은 후속 [접촉 표면](../contact-surfaces/README.md)의 팔 없는 몸통·공통 접점 및 [모바일 방 상호작용](../mobile-room-interactions/README.md)보다 우선하지 않는다. 현재 [MobileScene](../../../src/mobile/MobileScene.tsx)은 같은 [Office](../../../src/Office.tsx)와 [12방 공통 계약](../../CURRENT_CONTRACT.md)을 사용한다. 아래 원문과 당시 검증은 보존한다.

2026-10-28 · #108. #104의 가구 방향 보완 뒤 남은 공중 착석, 무릎에 놓인 손, 몸이 등받이에 묻힘, 종별 크기 불일치와 서서 하는 기물 조작을 보완한다. 이 문서가 이전 상호작용/가구 문서의 정적 뒤쪽 자세 제한을 대체한다.

## 변경

| 대상 | 결과 |
| --- | --- |
| 자료실·검사실·정보검색실 독서석 | 골반을 좌판 높이에 등록. 새 독서 의자와 늘어진 정강이의 자세를 사용하고 열린 책의 페이지에 손을 연결 |
| 개발실·사용자 자리·서버실·실험실 컴퓨터석 | 새 작업 의자, 전방으로 뻗은 팔, 상판 안쪽 키보드·마우스. 몸은 고정하고 손목만 작은 타이핑 동작 |
| 제작 스튜디오 | 실제 화면에 닿는 스타일러스와 짧은 그리기 동작. 펜 작업은 관측된 도구 활동 중에만 표시 |
| 회의실·공동 미팅룸·충전실 | 네 개의 동일한 패딩 좌석 사용. 등받이가 머리/몸을 덮던 문제를 없애고 좌판 → 직원 순서로 합성. 앞/뒤 자세의 골반 등록을 구분 |
| 서가·랙 | 서서 팔을 뻗는 새 자세와 손이 닿는 책등/하단 패널 접점 |
| 요청·결과 보드 | 보드에 더 가까운 접근점. 지지대 대신 실제 보드 면에 마커가 닿음 |
| 키오스크·커피 | 직원 키에 맞는 낮은 터치스크린과 커피 코너 에셋, 전면 조작부에 손 연결 |
| 서버 정비대·콘솔 | 낮춘 정비대, 이용 방향에 맞춘 입력 장치와 모니터. 모니터링은 조작을 만들지 않고 열람 자세 유지 |

방 원점·크기·출입구·정원은 유지한다. 의자 충돌 폭을 .54→.68u로 맞췄으며 접근 경로를 다시 검사했다. 관측 기록의 의미·이벤트/수집기·운영 DB 스키마는 바꾸지 않는다.

## 에셋과 접점

내장 Imagegen으로 16종 작업 착석·서서 팔 뻗기와 의자/키오스크/커피/원탁 좌석을 제작했다. [원본·프롬프트·참조 해시](../../../assets/design-source/contact-poses/source.json)는 별도 보존한다. 새 32개 캐릭터 프레임과 5개 가구를 배포하며, 기존 뒤쪽 차분한 착석 16종도 골반 기준으로 재등록했다.

생성 격자의 경계가 팔·발을 자르지 않도록 알파 연결 성분으로 완전한 실루엣을 분리한다. 귀·뿔을 포함한 전체 높이가 아니라 목–골반 높이와 실측 골반점을 사용한다. 작업 착석의 1.25 배율은 골반 원점에 적용하므로 머리·몸·발이 함께 출렁이지 않는다. 앉은 자세의 바닥 선택 링은 좌판 등록과 분리한다.

손과 도구는 `src/office/contact-rig.ts`의 기물별 마스터 좌표에 연결한다. 새 원본의 팔 자세 위에 작은 커프·손목과 펜을 Canvas로 합성한다. 과도한 팔 연장은 숨기지 않고 검증 실패로 보고한다. 뒤쪽 전신을 매 프레임 바꾸는 대신 손목 위상만 움직이며, 접점 메타데이터를 `data-actors`에 기록한다.

## 검증

- 최신 main의 #109 모바일 배치 변경까지 통합. 전체 테스트 **235개**, 타입 검사·빌드 통과.
- 카탈로그 **347항목 / 694배포 파일**의 원본·참조·마스터·배포 해시 및 크기 검사.
- 격리 `127.0.0.1:4408`의 실제 production HTTP/SSE와 빌드된 앱, 합성 직원으로 재현. 수집기와 운영 DB는 열지 않는다.
- 같은 fixture를 변경하는 브라우저 검증은 동시에 실행하지 않는다. SSE 방 전환은 인원수뿐 아니라 모든 직원의 실제 방 ID까지 기다린다.
- 데스크톱 **12개 방**, 16종×11접점 **176조합**: 컴퓨터·독서·펜·회의·대기·키오스크·커피·보드·랙·정비대·서가.
- 손목 위상 변화 중 골반 고정, 모션 줄이기 정지, 도구 공백과 관측 끊김 중 착석 유지/작업 동작 중지, 390px 모바일12상태와 가로 넘침 검사. 브라우저 오류0건.
- [검증 JSON](verification.json), [자료실](rooms/reading.png), [개발실](rooms/editing.png), [회의실](rooms/planning.png), [서버실](rooms/executing.png), [스튜디오](rooms/production.png), [휴게실](rooms/lounge.png), [충전실](rooms/quota.png).

```powershell
node scripts/prepare-contact-chairs.mjs
node scripts/prepare-contact-poses.mjs
node scripts/verify-full-art.mjs
yarn test
yarn build
# 별도 터미널, 운영 포트 금지
$env:OFFICE_PORT='4408'
yarn tsx scripts/library-runtime-probe.ts
# output/playwright/contact-poses/{rooms,species,motion,mobile} 디렉터리 준비 후
npx --yes --package @playwright/cli playwright-cli -s=contact108 open http://127.0.0.1:4408
npx --yes --package @playwright/cli playwright-cli -s=contact108 run-code --filename scripts/verify-contact-poses.js > output/contact-verification.log
node scripts/save-contact-verification.mjs
node scripts/contact-review-sheets.mjs
```

전체 캡처 갤러리는 채팅의 `output/playwright/contact-poses-final/index.html`에 보존한다. 재생성 순서는 위와 같으며 이전 `prepare-seated-back.mjs`를 마지막에 실행하면 최신 골반 등록을 덮어쓴다.

## 표현 범위

이는 2D 작업 연출이며 실제 손동작·회의 참석·커피 소비나 작업 성공의 증거가 아니다. 걷기–착석은 기존 접근 보간 뒤 자세 전환이며 해부학적 앉기 리그가 아니다. 회의·대기는 차분히 앉은 자세, 안락의자는 기존 휴식 자세를 사용한다. 모바일은 별도의 간략 장면이다.

사용량 조회는 ordinaryUsageAllowed=true/주간61%였지만 모델별 적용과 5시간 구간이 null이라 초기화 시점을 확정할 수 없어 임의 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

인계: INDEX·루트 지침 → 확정 범위/행동 기준 §5~7·scoped DESIGN → 상호작용/가구 기록과 렌더러·카탈로그·충돌·접근 코드를 확인했다. 후속 종·기물 추가 시 실루엣 분리, 골반 등록, 실제 기물 표면 좌표와 종별 캡처를 함께 검증한다.
