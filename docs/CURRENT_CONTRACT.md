# 현재 제품·접근·공간 계약

2026-11-08 · 문서 재대조 · 기준 origin/main `30dbd06` · 이슈 #164 (최초 병합 후 대조: 2026-11-01, becd25b)

이 문서는 해당 기준의 지원·설정·제한을 설명한다. 기능 구현, 기본 활성화, 실제 운영 성공은 서로 다른 판단이다. 과거 승인과 당시 실행 결과는 [현재 안내와 이력의 읽기 경계](READING_CURRENT_AND_HISTORY.md)에 따라 보존한다. 이 문서 작성은 서버 실행·배포·외부 인증 성공의 증거가 아니다.

## 프로젝트와 관찰

`config/projects.json`은 Nest(nest)·Loop(loop)·DevSpace Office(office) 세 프로젝트를 등록한다. `workspaceRoot`는 관제 범위 표시이고 임의 명령의 작업 경로나 폴더 자동 등록 기준이 아니다. linked worktree는 Git common directory로 같은 프로젝트에 묶지만 checkout과 세션은 구분한다.

| 입력 경로 | 기준 코드의 지원·제한 | 설정·확인 경계 | 근거 |
| --- | --- | --- | --- |
| Codex 로컬 기록 | rollout의 지원되는 세션·턴·도구 사건과 제한된 메타데이터. CLI/앱 전체 버전의 완전 지원은 보장하지 않음 | 관찰 대상 프로젝트 수정 없이 기록 읽기. 실제 원본 버전과 부분/과거 기록을 구분 | [collector](../server/collector.ts), [normalize](../server/normalize.ts) |
| Claude Code 기록 | JSONL 도구 요청·결과·턴과 부모/하위 세션 연결 | 제공자별 정확한 출처와 등록 checkout으로 연결 | [Claude 어댑터](../server/claude.ts) |
| 선택 Hooks | Claude 권한 요청·세션 종료, Codex 메인 세션 종료 | 기본 꺼짐. 도구 활동은 기존 JSONL을 유지. 요청은 승인·실행 증거가 아니고 종료는 업무 완료가 아님 | [Hooks 계약](design/HOOK_OBSERVER.md), [수신함](../server/hooks.ts) |
| Hooks 과거 조회 | permission.requested·session.ended를 저장→snapshot→History→TXT/JSON v2 인계에 연결. 기존 프로젝트·기간·커서·크기 제한 유지 | [PR #168](https://github.com/Polalise/YBH_Company/pull/168) 병합 반영. v1 텍스트 읽기 호환을 유지하나 외부 JSON 소비자는 별도 확인. 배포/실사용 등록 완료가 아님 | [HistoryReader](../server/history.ts), [History DTO](../shared/history.ts) |
| ChatGPT Work | 로컬 동기화 목록 메타데이터와 명시적 연결 | 본문·도구 이력·실행 상태를 관찰한다고 해석하지 않음. 마지막 성공과 stale을 구분 | [Work 어댑터](../server/work.ts) |
| 사용량·한도 | 실제 제공되는 로컬 기록의 수치와 적용 범위 | 계정·모델 범위나 잔여량이 없으면 미확인. 비용·구독 잔여량을 임의 환산하지 않음 | [사용량 계약](design/USAGE_EVIDENCE.md) |

원문 prompt·비공개 추론·도구 출력·인증값을 기본 수집하지 않는다. 공개 진행 요약의 제한적 정제는 모든 민감정보 탐지를 보장하지 않는다. 기록이 없다는 사실을 성공·완료·정상 지연 0ms로 바꾸지 않는다.

## 로컬 API와 원격 경계

서버는 `127.0.0.1`에 바인딩한다. Host/Origin 검사는 로컬 앱 경계이며 사용자별 인증 체계나 읽기 격리의 보장이 아니다. [HTTP 핸들러](../server/http.ts)와 [서버 시작](../server/index.ts)을 기준으로 한다.

| 기능 | 로컬 동작 | 별도 조건·제한 |
| --- | --- | --- |
| snapshot·SSE·History·GitHub 상태·directory | 조회 | 지원 경로/조회 상한 적용. PR 상태 관찰은 PR 작성·승인·병합 기능이 아님 |
| 작업 보드 `/api/board` | 수동 POST 편집 | Origin·`X-Office-Intent: manual`·JSON·본문 상한·revision 등 입력 검사 |
| 직원/노트 `/api/directory` | 수동 POST 편집 | 동일한 로컬 변경 경계. 수동 프로필·노트와 관측 사실은 분리 |
| 소유 실행 `/api/execution` | 조회와 prepare/start/cancel POST | 기본 꺼짐·사용자 확인·별도 linked worktree·읽기 전용·동시 1개. 기존 세션 제어/자동 재개 아님 |
| 검토 회의 `/api/meetings` | 제한된 조회·사용자 시작 POST | 별도 opt-in·한 파일 버전·두 역할/두 순차 발언·수동 결론 |

개인 휴대폰 조회는 별도 [원격 중계기](../scripts/remote-gateway.mjs)와 [운영 안내](REMOTE_ACCESS.md)를 따른다. 중계기는 GET/HEAD만 허용하고 `/api/execution`·`/api/meetings`는 조회도 차단한다. 외부 인증은 ngrok 계층 담당이며 이 문서만으로 실제 로그인 성공을 주장하지 않는다. 새 API를 추가하면 원격 공개 범위를 별도 분류해야 한다.

[소유 실행](design/OWNED_EXECUTION.md)의 read-only·networkAccess=false·approvalPolicy=never와 외부 도구 차단은 기존 범위다. 선택 worktree 밖 읽기까지 격리된다는 뜻은 아니다. 사용자의 이 저장소 개발 승인과 제품의 실행 권한·운영 배포 승인은 별개다.

## 공간·작업점·모바일

공통 배치 원본은 [room-designs.json](../src/office/room-designs.json)이며 [room-design.ts](../src/office/room-design.ts)가 Study로 읽는다. 아래 크기는 그 로컬 평면 단위다. **작업점 합계 40개는 표시 정원이나 동시에 실행 가능한 작업 수가 아니다.** 정원은 [layout.ts](../src/office/layout.ts)의 roomCapacity, 실제 표시 대상은 [runtime.ts](../src/office/runtime.ts)의 sceneSessions를 따른다.

<!-- room-contract:start -->
| ID | 방 | 크기 | 작업점 | 방 표시 상한 |
| --- | --- | --- | ---: | ---: |
| reading | 자료실 | 7.5 × 6.5 | 3 | 4 |
| editing | 개발실 | 7.2 × 5.8 | 2 | 4 |
| input | 사용자 자리 | 6.5 × 5.8 | 2 | 4 |
| planning | 회의실 | 6.8 × 6.4 | 5 | 4 |
| searching | 정보검색실 | 6.5 × 5.8 | 2 | 4 |
| executing | 서버실 | 8 × 6.8 | 6 | 6 |
| review | 검사실 | 6.3 × 5.6 | 2 | 4 |
| testing | 실험실 | 7.7 × 6.4 | 4 | 4 |
| meeting | 공동 미팅룸 | 7.2 × 6.8 | 5 | 4 |
| production | 제작 스튜디오 | 6.8 × 5.8 | 2 | 4 |
| lounge | 휴게실 | 6 × 5.6 | 3 | 4 |
| quota | 충전실 | 5.5 × 5.2 | 4 | 4 |
<!-- room-contract:end -->

12방·작업점 40개. 전체/작업 등 묶음 뷰는 최대 24명을 표시하며, 방별 상한과 선택 세션 우선 대체를 함께 적용한다. 상태점·말풍선·외형·착석 연출은 실제 업무 성공의 근거가 아니다. 현재 좌석·접근점·장애물·접점은 공통 room-designs.json과 [접촉 표면](design/contact-surfaces/README.md), [배치 편집](design/LAYOUT_EDITOR.md)을 따른다. 상태점은 [Office](../src/Office.tsx)의 독립 dotAnchor에 붙으며 선택·말풍선·이웃 배치나 sprite 경계에 따라 모서리로 옮기지 않는다. [초기 전체 공간](design/FULL_OFFICE.md)과 [당시 검증 평면](design/VERIFICATION_LAYOUT.md)의 좌표·대표 좌석·말풍선 모서리 정책은 작성 시점의 이력으로 구분한다.

모바일 [MobileScene](../src/mobile/MobileScene.tsx)은 데스크톱과 같은 [Office](../src/Office.tsx) 렌더러·12방 정의를 사용한다. 과거 3방 모바일 시안은 현재 구현 범위가 아니다. 화면 전환 조건은 [useMobileViewport](../src/mobile/use-mobile.ts)의 너비 680px 이하 또는 터치/거친 포인터에서 1024px 이하이며, 방 선택은 관측된 활동을 바꾸지 않는다.

## 기준 검사의 의미

`node scripts/check-current-contracts.mjs`는 공통 방 원본·정원 코드와 이 표, 프로젝트 등록 목록 및 주요 로컬 링크를 검사한다. HTTP/정책 동작은 기존 HTTP·원격 테스트로 별도 확인해야 한다. 표 일치는 실행·화면·외부 자료·실제 기기·운영 상태 검증을 대신하지 않는다.

U008의 [공통 출처 sidecar](ARTIFACT_PROVENANCE.md)는 첫 형식·검사기와 기존 floor-v4 한 묶음 반입까지 제공한다. 전체 이관·자동 실행 기록은 후속이다. 이 문서를 과거 캡처 전체의 출처 검증 완료로 사용하지 않는다.

## 기능 개발과 후속 검증

기존 관제 기능 개발을 우선한다. U009의 장시간 지속시험·시험 장치 안전 종료는 [#332](https://github.com/Polalise/YBH_Company/issues/332)로 분리해 기존 기능 목표 달성 뒤 진행하며, 모든 기능 개발의 선행 조건으로 삼지 않는다. 현재 통합된 동작과 별도 후보의 검증·통합 상태는 [검증 이력의 읽기 경계](READING_CURRENT_AND_HISTORY.md#재개-후-검증-상태와-기능-작업의-순서)에서 구분한다.
