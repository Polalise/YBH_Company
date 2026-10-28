# 2~10순위 통합 기준과 운영 갱신

2026-10-29 · 사용자 요청 ‘2~10 전부 merge하고 운영에 반영’ · 이슈 #149.

6순위 #140은 이미 main에 있다. 나머지 원본 PR head를 아래 순서로 통합 브랜치에 merge commit으로 포함하고 충돌을 조정했다. squash/cherry-pick으로 원본 head를 대체하지 않는다. 10순위 #148의 base는 선행 8순위 브랜치에서 main으로 전환했다. 이 통합 PR을 main에 merge commit으로 머지한 뒤 모든 원본 PR이 MERGED인지 확인한다.

| 순위 | PR | 실제 첫 구현 범위 |
| --- | --- | --- |
| 2 | #128 | 카드의 명시적 GitHub PR·검사·리뷰·머지 관측 |
| 3 | #130 | 최근 보관 근거 조회·수동 인계 초안·복사/내보내기 |
| 4 | #133 | 선택적 권한 요청·세션 종료 Hooks 관측 |
| 5 | #136 | 지속 직원 프로필·명시적 세션 연결·수동 프로젝트 노트 |
| 6 | #140 | 방 배치 개발 도구 · 이미 머지 |
| 7 | #142 | 실제 제공자 기록의 사용량·한도 근거 |
| 8 | #144 | 사용자 시작형 Windows Codex 읽기 전용 단일 실행 |
| 9 | #146 | 수동 프로젝트 노트 검색·출처/버전 확인 제안 |
| 10 | #148 | 한 파일 버전·두 AI 역할·두 순차 발언 자동 검토 실험 |

각 기능의 상세 계약·보관·한계는 해당 design 문서를 따른다. 전체 자동 배정·벡터/모델 기억·무제한 회의·전면 3D 도입 완료를 뜻하지 않는다.

## 통합 조정

- server/index.ts와 HTTP 옵션에 GitHub 검증/조회, 과거 근거, directory, 소유 실행, 회의를 모두 연결했다. GitHub의 비동기 카드 URL 검증은 board 저장에만 적용하고 directory 저장에는 적용하지 않는다.
- collector snapshot에 directory·Hooks 상태를 함께 보관하고, SSE 변경 서명에 directory generation/revision과 Hooks 오류/대기 변경을 함께 포함한다.
- 공유 계약은 Hooks kind/source, 수동 프로필, 사용량/한도 메타데이터를 동시에 지원한다.
- 데스크톱과 모바일에 기록/인계·Hooks 상태·직원/기억·사용량·PR·실행·회의 진입을 함께 유지한다. 프로필 표시를 실제 관측 증거로 바꾸지 않는다.
- 합성 검증 서버의 모든 기존 시나리오를 조합하고, 개발/출처/레이아웃 문서의 기존 진입점을 보존했다.
- 원격 중계기는 일반 관찰과 수동 directory 조회를 유지하며 `/api/meetings`·`/api/execution`은 GET/HEAD까지 차단한다.

## 검증

통합 코드에서 `yarn test` **356개**, `yarn test:remote` **7개**, 타입 검사와 production build가 통과했다. 원본 각 순위 테스트를 삭제하거나 완화하지 않았다.

4367 포트·in-memory DB의 실제 React/HTTP/SSE와 합성 어댑터를 사용해 기존 `verify-github.js`, `verify-history.js`, `verify-hooks.js`, `verify-staff.js`, `verify-usage.js`, `verify-memory.js`, `verify-execution.js`, `verify-meetings.js`를 순차 통과했다. 각 스크립트의 데스크톱/터치 모바일·다중 창·저장 충돌·전송 확인·비재실행·카드 불변 검사를 유지했다. 이 통합 브라우저 검사는 모델 호출 0회이며, 실제 휴대폰/외부 Google 로그인 검증과 구분한다. 6순위 레이아웃 도구는 기존 통과 테스트와 이미 운영 반영된 코드를 유지했다.

재현: 별도 linked worktree에서 의존성을 설치하고 빌드한 뒤 `OFFICE_PORT=4367`로 `scripts/mobile-runtime-probe.ts`를 실행한다. `node scripts/prepare-priority-release-check.mjs`로 조합 스크립트를 만들고 Playwright CLI에서 그 서버를 연 뒤 `run-code --filename output/release/verify-integration.js`를 실행한다. 각 스크립트가 독립 검증하는 단계를 바꿀 때만 다시 검사한다. 끝나면 해당 검증 서버와 브라우저를 종료한다.

## 운영 반영 절차와 확인 범위

main의 미추적 사용자 파일은 건드리지 않는다. 운영 DB의 일관된 SQLite 백업과 기존 카드 개수/revision을 확인하고, 검증한 통합 commit을 포함한 origin/main으로 fast-forward한다. 운영 checkout에서 `office-server.ps1 restart`의 빌드 성공 후 재시작 절차를 사용한다. 4310 `/api/snapshot`, 실제 해시 자산, history/directory/GitHub/실행/회의 API와 관찰기 복구를 확인한다. 초기 snapshot의 starting과 실제 watching 복구는 구분한다.

설치된 원격 중계기는 저장소와 다른 사본이므로 기존 stop → install-remote-gateway.ps1 → start 절차로 갱신한다. ngrok 인증·주소·Google 단일 계정/조회 전용 정책을 재설정하지 않는다. 정책/토큰 내용은 출력하거나 Git에 저장하지 않는다. 새 중계기의 일반 snapshot 200과 실행/회의 403, 예약 작업과 ngrok 터널 상태를 확인한다. 외부 인증 세션 없이 로그인 성공을 주장하지 않는다.

실행 enabled/meetingsEnabled와 Hooks, 브라우저 알림, GitHub 주기 조회는 기존 opt-in 계약을 유지한다. 배포만으로 새 모델 실행·회의·메시지·Hooks 설치를 자동 시작하지 않는다. 실행은 유효한 별도 worktree 설정과 사용자 시작 전 확인이 필요하다. 사용자 요청은 배포 승인이지 무제한 실행·쓰기 권한 확대가 아니다.

운영 갱신 결과는 로컬 `output/release-20261029/deployment-proof.json` 및 이슈 #149의 완료 기록에 실제 확인 후 남긴다. 이 문서의 배포 절차 자체를 운영 성공 근거로 사용하지 않는다. 개발 채팅의 적용 모델별 한도 식별이 불명확해 한도 재개 heartbeat는 등록하지 않았으며 실제 한도 중단 오류는 관측하지 않았다.
