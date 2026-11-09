# 자료실·직원 4종 실제 화면 적용

> 2026-11-09 읽기 경계: 아래는 2026-10-25 단계의 구현·검증 기록이다. 현재 공간·정원·12방 모바일은 [공통 계약](../CURRENT_CONTRACT.md), 공통 원본은 [room-designs.json](../../src/office/room-designs.json), 후속 접점은 [접촉 표면](contact-surfaces/README.md)을 따른다. 당시4종·대표 작업석·도형 방 제한과 검증 수는 원문대로 보존한다.

2026-10-25 · 이슈 #34. 검증실 다음 단계로 실제 `App → Office`에 자료실과 고양이·강아지·곰·토끼를 연결했다. 첫 캐릭터 비교표의 네 종을 우선 대상으로 삼았다. 이 브랜치의 구현이며 운영 main의 배포 완료를 뜻하지 않는다.

## 적용 범위

- 자료실의 바닥·크림 벽·책장·책상·의자·램프·책·화분을 이미지로 그린다. 전체/작업 보기에서도 자료실에 적용하며, 다른 공간은 기존 도형을 유지한다.
- 직원은 네 종의 남동향 서 있는 포즈를 사용한다. 세션 ID의 고정 해시로 외형을 정하므로 검색·정렬·프로젝트·제공자·활동 변경으로 종이 바뀌지 않는다. 외형은 성격·역량·실행 상태의 근거가 아니다.
- 자료실 확대는 최대 네 명을 표시한다. 목록에서 선택한 자료실 세션은 우선 포함한다. 전체 보기와 목록에서 나머지를 확인한다. 실제 관측·기존 가시성 규칙을 유지하며, 빈 데이터에 예시 직원을 넣지 않는다.
- Canvas 클릭, 세션 목록, 상세 패널이 같은 ID를 선택한다. 실제 처리 중·확인 대기·응답 반환 표시는 기존 기록 계약을 따른다.
- 이미지 누락 시 기본 도형을 유지하고 다시 불러오기 버튼을 제공한다. 1x/2x 아틀라스와 모바일 전체 방 맞춤을 지원한다. 움직임 줄이기와 화면 밖/숨김 상태에서는 연속 그리기를 중단한다.

**보류:** 착석 결합·가구 앞뒤의 범용 가림·방향별 보행 애니메이션·다른 공간의 이미지 전환. 방 이동 시 기존 위치 이동에 서 있는 이미지를 사용한다. 검증실의 제한된 Pass를 이 기능들의 완료로 확대하지 않는다.

## 파일과 재생성

`src/office/runtime.ts`는 외형·가시성·네 자리, `sprites.ts`는 투영된 이미지와 자료실, `use-runtime-assets.ts`는 로딩·실패·재시도를 담당한다. `src/Office.tsx`가 실제 관측 데이터와 선택을 연결한다.

추가 고양이·강아지의 투명 원본·프롬프트·참조 해시는 `assets/design-source/runtime-v1/`에 보존했다. 곰·토끼와 자료실 9개 자산은 기존 v1 원본을 재사용한다. 배포 카탈로그 `public/office-assets/runtime-v1/`는 총 13개이며 기존 56개 파일의 계약을 유지한다.

```powershell
node scripts/prepare-runtime-assets.mjs
node scripts/verify-runtime-assets.mjs
node scripts/verify-office-assets.mjs
yarn test
yarn build
```

1x 전송 약 0.79 MiB/해제 약 11.37 MiB, 2x 전송 약 2.78 MiB/해제 약 47.06 MiB. 프레임 26개의 알파는 원본과 일치하고 가시 RGB 채널 오차는 최대 1/255다. [기계 검증](runtime-asset-verification.json)을 참조한다.

## 검증 결과와 한계

- 전체 자동 테스트 **99개 통과**, TypeScript 검사·프로덕션 빌드 통과. 기존 56개 에셋 및 새 13개 런타임 자산 검사 통과.
- 실제 빌드 진입점과 HTTP/SSE 핸들러를 쓰는 격리 서버에서 네 종 클릭/목록/상세 일치, SSE 재정렬, 검색·프로젝트 필터, 네 명 정원, 상태 변경, 연결 복구, 이미지 404 복구, 빈 데이터 처리를 확인했다. 합성 데이터는 화면에 `검증 예시 · 실제 세션 아님`으로 표시한다.
- Chromium 1440×1000 및 모바일 390×844/DPR2에서 확인했다. 모바일 페이지와 Canvas의 가로 넘침 없이 방 전체를 화면에 맞춘다. 선택 설명은 그림 아래 HTML 캡션으로 분리했다. 데스크톱 움직임 줄이기 비교는 가장자리 픽셀의 채널 차이가 최대 1/255였으며 픽셀 단위 완전 동일성은 주장하지 않는다. 모바일 연속 해시는 관찰값이며 정지 동일성의 합격 근거로 쓰지 않는다.
- 별도 실제 수집 서버에서도 기록 63건, 이미지 ready, 세션 선택 및 상세 패널, 자료실 진입을 확인했다. 이 확인은 읽기 전용이며 실제 세션을 임의로 자료실로 옮기거나 새 에이전트 작업을 실행하지 않았다. 원문 제목·ID·화면은 결과 문서에 저장하지 않는다.
- 운영 4310 및 운영 DB를 사용하지 않았다. 위 검증은 모든 제공자의 새 활동·장시간 안정성·Firefox/WebKit의 검증을 대신하지 않는다.

[브라우저 결과](library-runtime-verification.json) · [데스크톱 화면](runtime/desktop.png) · [자료실 확대](runtime/library.png) · [모바일 자료실 영역](runtime/mobile.png)

Impeccable 마무리 검토: 선택 라벨의 직원 가림, 모바일 방 잘림, 디자인 규칙 누락을 수정했다. 후속 판정에서 발견한 캡션/범례 겹침은 범례를 독립된 문서 흐름 행으로 옮겨 해결했다. 두 화면의 경계 검사와 재캡처를 확인한 최종 판정은 **ship**이며, 검토한 수정 범위에 대한 판정이다.

재현은 서로 다른 터미널에서 빌드 후 `yarn tsx scripts/library-runtime-probe.ts`와 아래 명령을 실행한다. 이 보조 서버의 전용 시나리오 경로는 운영 앱에 포함되지 않는다.

```powershell
npx --yes --package @playwright/cli playwright-cli -s=ybh-library-runtime open http://127.0.0.1:4316
npx --yes --package @playwright/cli playwright-cli -s=ybh-library-runtime run-code --filename scripts/verify-library-runtime.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-library-runtime close
```

## 다음 적용 조건

이전 도구/에셋/검증실 PR을 먼저 반영한 다음 이 PR을 반영한다. 다음 공간이나 착석 구현은 해당 장면의 가림·충돌·선택 검증을 통과시킨 뒤 확장한다.
