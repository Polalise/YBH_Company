# AI Agent Office Research 참고자료 전수 활용 목록

조사일: 2026-10-29 · 구분: **연구·제안** · 기준 코드: main `f2c15a8` · 이슈 #157

[조사 대상 원문](YBH_Company_AI_Agent_Office_Research.md) · [기계 판독 목록·출현 위치·확인 방법](AI_OFFICE_REFERENCE_CENSUS.json) · [문서 관리 대장](DOCUMENT_REGISTER.md)

## 범위와 결과

사용자의 “자료에 있는 모든 참고 자료에서 적용하거나 참고할 내용이 하나라도 있으면 리스트업” 요청에 맞춰, 선별 후보나 적용 순위를 정하지 않고 **모든 참고 URL을 개별 검토**했다.

- 원문 외부 링크 **98회**, 중복 URL을 합친 **73개**를 모두 목록에 포함했다. 링크가 여러 번 나와도 한 행으로 기록하고 모든 원문 행·절을 JSON에 보존했다.
- **73개 모두에서 참고점을 기록**했다. 그중 원래 URL 본문 확인은 **72개**, 원래 링크 수집 실패 뒤 버전 명시 공식 문서로 확인한 자료는 **1개(R49)**다. 원 URL 자체가 정상이라고 보증하지 않는다.
- 이 숫자는 도입할 독립 기능의 개수가 아니다. 같은 제품의 저장소·배포 안내·데모, 같은 상위 코드를 설명하는 포크와 폴더/README URL도 각각 포함한다.
- “모든 참고 자료”는 **원문이 직접 명시한 전체 외부 URL**을 뜻한다. 각 외부 페이지가 다시 링크하는 모든 문헌·저장소를 무한 재귀 조사한 결과는 아니다. R49의 보완 링크는 원문 73개에 추가 계산하지 않았다.
- GitHub 저장소는 현재 기본 브랜치 README, 특정 파일 URL은 그 파일, 제품·공식 문서는 본문을 확인했다. README·제품 안내의 기능 주장은 외부 코드 전체 검사·설치·실행 검증과 구분한다. **외부 실행 검증 0건**이다.
- 확인 방법·가능한 Git blob SHA·원문 위치·제약을 JSON에 기록했다. 웹 문서는 조사 날짜의 본문이며 고정 커밋 자료가 아니다. 검색/수집 실패는 GitHub 파일 API 또는 다른 본문 추출 경로로 보완했다.
- 원문과 과거 조사 기록은 보존했다. 이 목록은 기능 구현·모델 사용·자동 승인·외부 공유를 승인하는 문서가 아니다.

R01~R73은 **원문 첫 링크 출현 순서**다. 원문 표의 01~42 번호와 다르며, 아래 표의 순서는 우선순위가 아니다.

## 1. 직접적인 가상 사무실 저장소 — 30개

| ID · 참고 자료 | 적용하거나 참고할 내용 | YBH 적용 위치·목적 | 확인 조건·한계 |
| --- | --- | --- | --- |
| R01 · [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) | 영역별 자리 배정; Hooks 공급자 인터페이스; 레이아웃·외부 에셋 가져오기/내보내기; 팀원과 일회성 자식의 별도 수명 | 수집기 확장·프로젝트 구역·편집기 왕복 개선 · `shared/contracts.ts` | 일부 공급자는 로드맵. 코드와 외부 타일셋의 권리는 별개 |
| R02 · [Pixel Office (bignutchanon)](https://github.com/bignutchanon/pixel-office) | Claude/Codex 병렬 표시; cwd별 프로젝트 묶음; 공급자 색·컨텍스트 HUD; Windows 시작 경로 | 프로젝트/공급자 필터와 사용량 상세 보완 · `shared/usage.ts` | 같은 폴더의 연결선은 협업 증거가 아니며 비용은 추정 |
| R03 · [Claude Office](https://github.com/paulrobello/claude-office) | 모든 터미널을 모으는 Command Center; 서버보다 먼저 열린 세션 복구; 이벤트 분배 통합; 조회 페이지화·유휴 퇴거 | 중앙 관제·재시작 복구·장기 이벤트 보관 설계 · `src/Office.tsx` | README 변경 이력 기준. 다른 버전의 기능·시험 수를 현재 실행 성과로 전용하지 않음 |
| R04 · [Agents Office 3D](https://github.com/cernadasjuan/agents-office) | 도구별 책상/책장/칠판 이동; 부모·자식 표시; PID 확인; 등각 시점 | 기존 방별 활동 매핑의 설명과 부모 관계 시각화 · `src/Office.tsx` | 도구로 추정한 활동과 실제 사용자 업무 단계를 구분. Three.js 전환은 별도 판단 |
| R05 · [Agent Visualiser](https://github.com/JoelHutchinson/agent-visualiser) | JSONL/OTel/재생의 공통 메시지; tool-call ID 중복 제거; 어댑터에서 원문 명령·내용 제거; 부모 트리 | 통합 입력·이력 재생·최소 정보 전송 · `server/history.ts` | 침묵 시간 기반 대기를 확정 상태로 가져오지 않음. 유료 에셋 별도 |
| R06 · [Pixel Crew](https://github.com/juinwei7/Pixel-Crew) | 가상 오피스와 전문 다중 패널 작업대 병행; 실제 데몬 터미널; 다중 탭 배치 충돌 처리 | 관제/상세 작업대 전환과 배치 동기화 · `server/execution.ts` | 실행·승인 UI는 앱 소유 세션에 한정하는 별도 계약 필요 |
| R07 · [The Agent Office](https://github.com/bas3line/agent-office) | 기존 세션 관찰과 새 에이전트 고용 분리; 로컬·샌드박스·SSH 실행 위치; 내장 터미널 | 세션 소유권·실행 호스트 표시 · `server/execution.ts` | 테이블 뒤집기 같은 실패 연출은 업무 전체 실패의 증거가 아님 |
| R08 · [AgentSystemLabs Agent Office](https://github.com/AgentSystemLabs/agent-office) | 저장소별 층; 입력 요청 빨간 신호와 N 키 이동; 저성능/휴대폰용 /lite | 프로젝트 계층·다음 주의 사건 이동·가벼운 관제 화면 · `src/attention-state.ts` | 진행 중 프로젝트라는 설명. 자동 clone·실행·공유는 별도 도입 |
| R09 · [NosytLabs/agent-office](https://github.com/NosytLabs/agent-office) | 데모 데이터와 실제 세션 분리; 설정 변경 없는 연결 안내; Ctrl+K 탐색; 다음 입력 요청 이동 | 연결 진단·최초 사용 안내·명령 팔레트 · `src/attention-state.ts` | Native Windows 동작 미검증 안내. reported 사용량과 estimate 구분 |
| R10 · [esteban-dcp/AgentOffice](https://github.com/esteban-dcp/AgentOffice) | MCP 상태 푸시 인터페이스; GitHub PR/이슈/브랜치 보드; 독립 데스크톱 포장 | 범용 관찰 입력·업무 카드의 외부 근거 연결 · `shared/contracts.ts` | MCP를 연결한 도구만 이벤트 발생. 모든 CLI 자동 지원으로 해석 금지 |
| R11 · [KalebKE/PixelOffice](https://github.com/KalebKE/PixelOffice) | 작은 정규 이벤트 upsert/touch/end; 안정 식별자와 occurredAt으로 늦은 갱신 거절; 실패해도 본업을 막지 않는 Hook; 설치 병합·제거 | 지연·역순·재전송 처리와 Hook 등록 복구 · `shared/contracts.ts` | Java 엔진 이식보다 이벤트 계약 참고. Hook 등록은 사용자 설정 변경 |
| R12 · [percheniy/office-for-claude-agents](https://github.com/percheniy/office-for-claude-agents) | 부모 ID 기반 팀 클러스터; 원격 서버별 ID; 10/60분 만료 읽기 전용 공유 | 계보·호스트 구분·기간 제한 관측 공유 · `src/Office.tsx` | Codex basic 안내. 원격 제어 권한과 보기 링크를 분리 |
| R13 · [josephndex/pixel-office](https://github.com/josephndex/pixel-office) | 단일 상태 저장소; 공급자별 Hook 처리기; Claude/Hermes/Codex 입력을 동일 ingress로 정규화 | 현재 수집기의 공급자 등록·정규화 모듈 개선 · `shared/contracts.ts` | Codex에 Hooks가 없다는 README 버전 설명은 현재 버전 일반 사실로 사용하지 않음 |
| R14 · [leex5818-sketch/pixel-agents](https://github.com/leex5818-sketch/pixel-agents) | 한국어 한 줄 요약 캐시; 도구·파일/명령 툴팁; 일반/자식별 방 배치; API 키 없이 시각화 | 한국어 상세 UX와 선택적 요약 · `src/Office.tsx` | 3초 idle 이동은 실제 휴식 증거가 아님. 모델 요약은 비용·외부 전송을 별도 동의 |
| R15 · [kareemodev777/agent-office](https://github.com/kareemodev777/agent-office) | 작업 설명 기반 역할 추론; 부모 선; 미니맵; 작은 위젯 보기; 세션 검색 | 직원 역할 표시·큰 사무실 탐색·상시 작은 관제 · `src/Office.tsx` | 추론 역할을 수동 프로필과 구분. 토큰·비용 추정과 kill 권한 별도 |
| R16 · [alminisl/agent-office](https://github.com/alminisl/agent-office) | 프로젝트별 개인 칸막이; 영속 이름; 세션으로 돌아가기; 선택 테마·낮밤 | 프로젝트 구역·직원 라벨·시각 선호 · `src/Office.tsx` | 성격·경력·휴식 장식은 실제 행동이나 성과가 아님 |
| R17 · [mshadmanrahman/agent-arcade](https://github.com/mshadmanrahman/agent-arcade) | 캐릭터 클릭 모델/브랜치/작업/시간/자식 상세; 점선 계보; 세션별 색; 출입 애니메이션 | 직원 인스펙터·동일 세션 색상·수명 표현 · `src/Office.tsx` | 퇴장과 작업 완료의 의미를 공급자 이벤트에 맞게 분리 |
| R18 · [Neolio42/pixel-office](https://github.com/Neolio42/pixel-office) | shfmt 기반 Bash 구문 분석; 복합 명령 위험 분류; 승인 요청 시각화 | 명령 설명·위험 사유 표시의 연구 · `src/attention-state.ts` | 기본 자동 승인 정책은 가져오지 않음. 관찰 기능과 승인 실행 분리 |
| R19 · [fakeou/agent-office](https://github.com/fakeou/agent-office) | tmux 세션 지속; xterm WebSocket 재연결; 원격 릴레이; 모바일 단말 UI | 연결 상태와 프로세스 생존의 분리·소유 터미널 복구 · `server/execution.ts` | tmux 기반으로 Windows 직접 적용 제한. 원격 인증 별도 |
| R20 · [awangdev/claude-office](https://github.com/awangdev/claude-office) | 절차적 CanvasTexture 스프라이트; 단순 등각 공간; 호버 정보; 적은 프레임의 관찰 연출 | 가벼운 시안·정보 툴팁·렌더 비용 비교 · `src/Office.tsx` | 30초 무활동을 idle로 단정하는 규칙은 배제 |
| R21 · [gukosowa/agents-in-the-office](https://github.com/gukosowa/agents-in-the-office) | Rust watcher→타입 이벤트→상태 저장소→NPC 분리; IndexedDB 이력; 자식 배지; 주의 상태 카메라 강조 | 관측/투영 분리·로컬 이력 캐시·선택적 포커스 · `shared/contracts.ts` | Codex는 계획 단계. 강제 카메라 이동은 사용자 선택 필요 |
| R22 · [t-soda/claude-code-park](https://github.com/t-soda/claude-code-park) | 실제 적용 Hooks/Skills/Agents 설정 표시; Hook 발생 타임라인; 기간별 도구/실패/사용량 | 어떤 설정이 적용됐는지와 Hook 수신 진단 · `src/attention-state.ts` | macOS 전용 경로·터미널 복귀 방식은 Windows에 그대로 적용 불가 |
| R23 · [Glsme/agent-monitor](https://github.com/Glsme/agent-monitor) | Agent Teams의 팀·태스크 파일; 담당자/메시지 수/타임라인; 대시보드와 6개 방; 뷰 간 일관 색상 | 팀과 자식 구분·공유 작업 담당·색상 일관성 · `shared/contracts.ts` | 일반 자식 세션과 팀원을 혼동하지 않음. 파일 스키마 버전 확인 |
| R24 · [Kostakurta8/roundtable](https://github.com/Kostakurta8/roundtable) | 원문 읽기 전용 결정적 재생·되감기; GIF/PNG 공유; 자식별 사용량·최대 동시성; 명시적 시연 | 회고 재생·관측 화면 내보내기·병렬도 분석 · `server/history.ts` | Windows 실사용 검증과 Linux CI 구분. 내보내기 전 민감 정보 제거 |
| R25 · [einfachstarten/pixel-office](https://github.com/einfachstarten/pixel-office) | 역할 있는 자식의 출입; 구체적 도구 말풍선; 세션 색 선택; 제거 절차 | 위임·복귀 연출·도구 표시·등록 해제 안내 · `src/Office.tsx` | JRPG 스타일·Phaser 엔진 전체 이식은 필수 아님 |
| R26 · [acost1a/vibeoffice](https://github.com/acost1a/vibeoffice) | 외부 JSONL 조회와 SDK로 고용한 세션 제어 분리; 역할별 직원; 직원 상세 | 외부/소유 세션 배지와 제어 가능 범위 · `server/execution.ts` | 넘어짐·커피·배포 카운터 장식을 실제 실패/승인/배포 성공으로 사용하지 않음 |
| R27 · [fedevgonzalez/pixel-office](https://github.com/fedevgonzalez/pixel-office) | 독립 서버·다중 머신·레이아웃 보존·테마/반려동물·원작 출처 표시 | 호스트 계층·배치 공유·에셋 출처 관리 · `src/Office.tsx` | Pixel Agents 파생. 동일 기능을 새 독립 검증 사례로 중복 계산하지 않음 |
| R28 · [Sunwood-ai-labs/pixel-agents-hub](https://github.com/Sunwood-ai-labs/pixel-agents-hub) | 공급자 정규화·공용 런타임·독립 웹 UI·레이아웃 왕복이라는 상위 프로젝트 구조 | 중앙 허브 설계의 비교 기준으로 활용 · `shared/contracts.ts` | 현 README는 상위 Pixel Agents 설명. 자체 Codex/원격 중앙 허브 구현은 확인 못함 |
| R29 · [shenyuanv/pixel-office](https://github.com/shenyuanv/pixel-office) | 상위 Pixel Agents의 캐릭터·자식 연결·배치 저장/교환 구조 | 포크 변경점·상위 버전 추적 기준 · `src/Office.tsx` | 독자 기능은 README로 확인 못함. 별도 구현 증거로 계산하지 않음 |
| R30 · [Doc-Code/agent-office](https://github.com/Doc-Code/agent-office) | 여러 화이트보드 모드; 세션 자동 추적 설정; 배경 작업자 표시; 선택적 이름/업무 요약; 키보드 전환 | 중앙 업무 보드·백그라운드 작업 상세·설정 보존 · `server/history.ts` | 이전 Claude Office 계열 버전. 최신 R03과 중복·시점 차이를 구분 |

## 2. 제품·확장 배포 안내 — 4개 URL

| ID · 참고 자료 | 적용하거나 참고할 내용 | YBH 적용 위치·목적 | 확인 조건·한계 |
| --- | --- | --- | --- |
| R31 · [확장 페이지](https://marketplace.visualstudio.com/items?itemName=pablodelucca.pixel-agents) | 작업 폴더별 Areas; 레이아웃 undo/redo; 공유 에셋 팩; Hooks/추정 모드; Debug View 연결 진단 | 편집 UX·공급자 수집 상태 안내 · `src/layout-editor/validation.ts` | R01과 같은 제품의 배포 안내. 두 개의 독립 기능으로 세지 않음 |
| R32 · [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=paulerbrt.agent-desk) | 프로젝트/머신 범위 전환; 최소 필드 이벤트; 기존 Hooks 보존/자체 항목만 제거; 올바른 작업 공간에서만 재개 링크 | 관측 범위·데이터 최소화·세션 복귀 가능 여부 · `src/attention-state.ts` | 다른 프로젝트의 입력 배지는 유지하되 재개 불가 사유를 보여주는 UX 참고 |
| R33 · [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=bulletproof-sh.ctrl) | 여러 데몬 통합 /observe; 세션 인스펙터; 읽기 공유 QR; 배치 프리셋; 선택 알림 | 다중 호스트 관제·보기 공유·설정 프리셋 · `src/Office.tsx` | 제품 설명 확인이며 소스·라이선스 검증 아님. tmux/제어 별도 |
| R34 · [공식 사이트](https://www.bulletproof.sh/) | 암호화 릴레이 공유 안내; 턴별 도구·시간·사용량 상세; 다중 데몬; 테마·글꼴 | 인스펙터·원격 관측·사용자 시각 선호 · `src/Office.tsx` | 사이트와 확장 페이지의 테마 수·공급자 수가 다름. 암호화 구현·비교 우위 주장 미검증 |

## 3. 전문 관제·이력·비용·분석 — 12개 URL

| ID · 참고 자료 | 적용하거나 참고할 내용 | YBH 적용 위치·목적 | 확인 조건·한계 |
| --- | --- | --- | --- |
| R35 · [camtrik/agent-trail](https://github.com/camtrik/agent-trail) | 다중 공급자 JSONL/SQLite 통합; 턴별 도구/자식 재생; 과거 본문 검색 API와 검색 스킬; 사용량 집계 | 과거 근거 검색·세션 재생·공급자 확장 · `server/history.ts` | 기록된 도구를 재실행하지 않는 replay. 원문 입력/출력 공개 범위 제한 |
| R36 · [cuteribs/agent-session-viewer](https://github.com/cuteribs/agent-session-viewer) | Claude/Codex/Copilot/OpenCode/VS Code 로그 어댑터; JSON/Markdown 내보내기; OpenCode SQLite/구형 JSON 호환; 감시 opt-in | 직원 상세와 원문 탐색·공급자별 버전 호환 · `server/history.ts` | 가격표를 현행 요금으로 복제하지 않음. 새 공급자 실제 파일 fixture 필요 |
| R37 · [afk-agents/afk-viewer](https://github.com/afk-agents/afk-viewer) | 늦게 온 도구 결과와 호출 결합; 생각/응답의 턴 재조립; 자식 그래프; 프로젝트 고정; 제거된 정보로 공유 내보내기 | 호출-결과 연결·부모 탐색·관측 내보내기 · `server/history.ts` | 비공개 추론을 새 수집 목표로 삼지 않음. 다중 루트 그래프 known gap도 회귀 사례 |
| R38 · [anaypaul/claude-session-visualizer](https://github.com/anaypaul/claude-session-visualizer) | 오류 밀도·이후 재시도/다른 접근 복기; 의존성 태스크 보드; 확장 가능한 실행 트리; 턴별 비용 | 실패 이후 복구 과정·계보·비교 회고 · `server/history.ts` | 실패 도구 횟수와 업무 실패를 구분. 사고 원문 노출을 도입 요건으로 사용하지 않음 |
| R39 · [QJ-Chen/agentlen](https://github.com/QJ-Chen/agentlen) | 프로젝트 범위 즐겨찾기; 지연 로딩 계층; 요약/프롬프트 스레드; 출처 파일; 불완전 제어 메시지 배지; 누적 사용량 정규화 | 세션 북마크·긴 이력 성능·불완전 데이터 설명 · `server/history.ts` | 수집 한도로 잘린 자료를 없는 결과로 해석하지 않음. 자동 요약 정확성 별도 |
| R40 · [RichSteini/CodexMonitor](https://github.com/RichSteini/CodexMonitor) | Codex 누적 토큰의 마지막 기록 사용; 캐시 입력 분리; reasoning 출력 중복 가산 방지; 편집 가능한 요율 | 현재 사용량 계약 유지·비용 계산 회귀 기준 · `shared/usage.ts` | API 환산 비용은 구독 결제액과 다름. 현행 코드는 이미 누적/증분 필드를 분리 |
| R41 · [jedarden/ccdash](https://github.com/jedarden/ccdash) | ASKING/WAITING/RESUMABLE/COMPLETE/PAUSED 구분; 근거 있는 완료; --doctor 진단; 일회 JSON/주의 요청 CLI | 명시적 상태·진단 보고·기계 판독 관제 · `src/attention-state.ts` | 재개 가능과 재개 승인은 다름. 시스템 자원과 모델 한도를 별도 표시 |
| R42 · [florianbruniaux/ccboard](https://github.com/florianbruniaux/ccboard) | 기본/전역/프로젝트/로컬 설정 차이; FTS5 검색; 실제 Skill 호출 통계; 모델 변경 이력; 예산 알림; 근거형 기억 | 설정 우선순위·기억 검색·스킬 사용 현황 · `shared/memory.ts` | Windows experimental. 성능 배수·요약/문맥 주입은 미재현이며 자동 적용하지 않음 |
| R43 · [physcom/claude-usage-dashboard](https://github.com/physcom/claude-usage-dashboard) | 일별 SQLite 집계 창고; 기간별 비용·캐시 적중 추이; 캐시된 무거운 수집; 프로젝트/세션 트리 | 보관 정책·기간 분석·수집 비용 절감 · `shared/usage.ts` | 과거 최대 블록·플랜 추정치를 실제 계정 한도로 쓰지 않음 |
| R44 · [KillrBee/sessions-viewer](https://github.com/KillrBee/sessions-viewer) | 두 세션 그래프 나란히 비교; 긴 대화 접기·지연 로딩; FTS5+퍼지 검색; 같은 도구의 유사 사용 | 전후 실패 비교·대규모 이력 탐색 · `server/history.ts` | 기본 HOST가 0.0.0.0인 예시를 로컬 기본값으로 복제하지 않음 |
| R45 · [szaher/claude-monitor](https://github.com/szaher/claude-monitor) | Hook+로그+과거 일괄 import; 배치·중복 제거; SQLite FTS5; 도구 성공률; JSON/CSV/HTML export | 수집 보강·전체 이력 검색·운영 보고서 · `server/history.ts` | Unix socket·설정 overwrite 경로는 Windows 및 기존 Hooks 보존에 맞춰 변경 |
| R46 · [문서 사이트](https://szaher.github.io/claude-monitor/) | 파일 읽기/쓰기 heatmap; 오류 추이; 세션 노트/태그; Git commit 연결; 기간 예산 경고 | 프로젝트 변경 집중도·세션 분류·커밋 근거 연결 · `server/history.ts` | 문서 사이트 설명. R45 README보다 넓은 기능은 코드·실행 확인 후 확정 |

## 4. 가상세계·렌더링·지도·에셋 — 10개 URL

| ID · 참고 자료 | 적용하거나 참고할 내용 | YBH 적용 위치·목적 | 확인 조건·한계 |
| --- | --- | --- | --- |
| R47 · [a16z-infra/ai-town](https://github.com/a16z-infra/ai-town) | 공유 세계 상태·트랜잭션; 사용자/에이전트 입력; 캐릭터 대화·사회화; 모델 선택 | 별도 가상 생활 실험의 구조 참고 · `shared/memory.ts` | 실제 작업 관제 도구가 아님. LLM 실행·임베딩·인증·비용 추가 |
| R48 · [AI Town ARCHITECTURE.md](https://github.com/a16z-infra/ai-town/blob/main/ARCHITECTURE.md) | 서버 상태/게임 UI/의사결정 분리; 입력 큐·tick/step; 위치 이력 버퍼 보간; 기억·임베딩 해시 캐시 | 관측 이벤트와 렌더 보간 분리·후속 기억 실험 · `shared/memory.ts` | 세계 메모리·입력 지연 한계를 함께 참고. 가상 대화를 실제 업무로 기록하지 않음 |
| R49 · [PixiJS 공식 문서](https://pixijs.com/guides/concepts/architecture/) | Renderer/Container/Assets/Ticker/이벤트/접근성 분리; 모듈형 확장 | 렌더 모듈 책임 분리·입력/접근성·자산 로더 비교 · `src/Office.tsx` | 원래 버전 없는 URL 본문 수집 실패. 별도 8.x 공식 경로로 확인; 엔진 교체 제안은 아님 · [확인한 8.x 공식 문서](https://pixijs.com/8.x/guides/concepts/architecture) |
| R50 · [PixiJS 8 Render Loop](https://pixijs.com/8.x/guides/concepts/render-loop) | Ticker→장면 그래프→GPU draw의 프레임 순서; 렌더/업데이트 분리 | 프레임 갱신과 서버 상태 전이·성능 측정 분리 · `src/Office.tsx` | PixiJS 8 개념을 현 Canvas 구조의 검토 기준으로 사용 |
| R51 · [Phaser Scene 문서](https://docs.phaser.io/phaser/concepts/scenes) | 장면 수명 init/preload/create/update; 여러 장면·오버레이; pause/resume/stop | 레이아웃 편집·오피스·오버레이 수명 관리 · `src/Office.tsx` | 현재 React 화면을 Phaser로 전면 재작성할 근거는 아님 |
| R52 · [Phaser Tilemap 가이드](https://docs.phaser.io/phaser-editor/scene-editor/game-objects/tilemap-object) | Tiled JSON 맵; 데이터인 Tilemap과 표시용 TilemapLayer 분리; 충돌/레이어 편집 | 배치 JSON·충돌·작업석/경로 분리와 파일 호환 · `src/layout-editor/validation.ts` | Phaser Editor 문서이며 현 방 JSON과 바로 호환되지 않음 |
| R53 · [Phaser Animation](https://docs.phaser.io/phaser/concepts/animations) | 프레임/아틀라스 애니메이션; 타이밍·지연·이벤트; pause/resume; export/load | 걷기·읽기·작업 동작 데이터와 전이 분리 · `src/Office.tsx` | 애니메이션 완료가 작업 완료라는 뜻은 아님 |
| R54 · [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) | CC0 3D 가구 140개: 책상·의자 등 실내 시안 자원 | 새 가구 형태·기물 크기·3D 시험 시안 · `src/layout-editor/validation.ts` | 현재 2D 자산에 바로 합성 불가. 사용 시 출처·원본 파일별 manifest |
| R55 · [Kenney Building Kit](https://kenney.nl/assets/building-kit) | CC0 3D 건축 80개 및 애니메이션 표기 | 건물/다층 오피스 형태와 저비용 프로토타입 · `src/layout-editor/validation.ts` | 전면 3D 채택과 별개. 스타일·투영·용량 평가 필요 |
| R56 · [Kenney Roguelike/RPG Pack](https://kenney.nl/assets/roguelike-rpg-pack) | CC0 16×16 2D 타일·가구·마을/UI 요소 1,700개 | 맵 편집 테스트·임시 타일·장식과 UI 시안 · `src/layout-editor/validation.ts` | 기존 고해상도 동물/가구와 해상도·스타일을 섞기 전 검토 |

## 5. 공식 수집·통합·추적·GitHub 계약 — 13개 URL

| ID · 참고 자료 | 적용하거나 참고할 내용 | YBH 적용 위치·목적 | 확인 조건·한계 |
| --- | --- | --- | --- |
| R57 · [Anthropic — How to configure hooks](https://claude.com/resources/articles/how-to-configure-hooks) | Hook 설정 위치·matcher·입출력·종료 코드; 디버깅·최소 자동화 예시 | 등록 안내·관찰 Hook 진단·fixture 만들기 · `shared/contracts.ts` | 소개 글 기준일과 최신 R58 스키마를 구분. 예시 자동 승인은 별도 권한 |
| R58 · [Claude Code — Hooks reference](https://code.claude.com/docs/en/hooks) | 명시적 세션/도구/권한/자식 생명주기; HTTP·비동기 등 Hook 스키마 | 실제 permission/session-end의 이력·주의 목록 연결 보완 · `shared/contracts.ts` | CLI 버전별 지원 확인. 관찰 알림을 실제 승인 응답과 분리 |
| R59 · [Claude Code — Agent Teams](https://code.claude.com/docs/en/agent-teams) | 리드/독립 팀원·공유 태스크·메시지; 자식과 팀원 비교; 정리·제한 | 부모-자식과 동료 팀 관계의 별도 데이터 모델 · `shared/contracts.ts` | 실험 기능·활성화 조건을 버전별 확인. 팀 자동 실행은 이번 조사 범위 밖 |
| R60 · [OpenAI — Codex App Server 개요](https://learn.chatgpt.com/docs/app-server) | 초기화·기능 협상; thread/turn/item; 이력·승인·실시간 스트림; 원격 연결 | 앱이 소유한 Codex 통합의 공식 전송 계약 · `server/execution.ts` | 기존 모든 외부 Work/CLI 세션 자동 제어·감지 보장 아님 |
| R61 · [OpenAI — Codex as a platform](https://developers.openai.com/blog/codex-as-a-platform) | SDK·app-server 등 통합 층의 용도 구분; 제품 업무 흐름에 맞는 harness 구성 | 관찰 수집기/제품 클라이언트/배치 실행의 경계 결정 · `server/execution.ts` | 소개 사례의 성능·효과를 YBH 검증으로 쓰지 않음 |
| R62 · [openai/codex app-server README](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md) | 재연결 승인 재생; 사람 확인 체크포인트; 프로젝트 신뢰; thread 목록 제외·read-state; 오류 종류 | 소유 실행의 승인·재연결·이력 UX · `server/execution.ts` | 확인 시 README는 실험·세부 확장 중심. 일반 프로토콜은 R60과 함께 읽고 설치 버전 고정 |
| R63 · [openai/codex protocol v2 Turn 타입](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/src/protocol/v2/thread_data.rs) | SessionSource·ThreadSource·Thread/Turn 상태·GitInfo 등 실제 Rust 타입과 serde 매핑 | 출처/하위 에이전트/상태의 파서 계약 fixture · `shared/contracts.ts` | 생성 TS/JSON schema와 CLI 버전을 맞춤. 파일 경로·형식은 main 변경 가능 |
| R64 · [OpenCode Plugin 공식 문서](https://dev.opencode.ai/docs/plugins/) | v1 plugin 이벤트·세션/도구/권한 Hook; 로컬/전역 플러그인; 로그·compaction 예시 | OpenCode 관찰 어댑터의 이벤트 입력 후보 · `shared/contracts.ts` | v1과 v2를 혼합하지 않음. 공개 예시가 모두 현재 설치형식과 같지는 않음 |
| R65 · [OpenCode 새로운 플러그인 가이드](https://opencode.ai/v2/docs/build/plugins/) | v2 Plugin.define; server/TUI/GUI/RPC 분리; 플러그인 저장소·패키지 로딩; v1 이행 | OpenCode 버전별 연결·서버 전용 관찰 플러그인 · `shared/contracts.ts` | 실제 설치 버전 fixture 필요. GUI 실험 API 등 안정성 구분 |
| R66 · [OpenTelemetry GenAI agent semantic conventions](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md) | create/invoke agent·workflow/plan·execute tool·skill span; 부모/자식 trace | 공급자 공통 추적·도구 지연/실패·계보 상관관계 · `shared/contracts.ts` | Development 상태 규약. 버전 고정·민감 payload 제외·기존 이벤트 ID 중복 제거 |
| R67 · [GitHub REST — Pull requests](https://docs.github.com/en/rest/pulls/pulls) | PR 상태·head/merge SHA·관련 diff/commits; issue API와 PR API 경계 | 기존 PR 카드의 정확한 버전 근거·상세 조회 · `server/github.ts` | 머지 가능 여부·리뷰·CI를 동일 완료 상태로 합치지 않음 |
| R68 · [GitHub REST — Check runs](https://docs.github.com/en/rest/checks/runs) | 검사 결과/결론·head SHA·annotations·다시 요청 상태; 권한 구분 | 검사 실패의 행별 진단과 현재 head 연결 · `server/github.ts` | 조회와 GitHub App 검사 쓰기 권한 구분. 머지·배포 성공으로 확대하지 않음 |
| R69 · [GitHub Webhooks](https://docs.github.com/en/webhooks/webhook-events-and-payloads) | check_run/check_suite/pull_request 등 사건 payload; action별 구분; delivery headers·payload 제한 | 선택 Webhook 갱신·중복/순서·재수집 설계 · `server/github.ts` | 서명 검증·이벤트 ID·재전달·주기적 정합성 조회 설계가 추가로 필요 |

## 6. 폴더·공식 문서 진입점·데모 — 4개 URL

| ID · 참고 자료 | 적용하거나 참고할 내용 | YBH 적용 위치·목적 | 확인 조건·한계 |
| --- | --- | --- | --- |
| R70 · [OpenAI Codex app-server GitHub](https://github.com/openai/codex/tree/main/codex-rs/app-server) | app-server 폴더 진입점에서 R62 README와 구현 위치를 연결 | 프로토콜 설명과 서버 구현의 추적 경로 · `server/execution.ts` | R62와 동일 본문을 폴더 README로 확인. 독립 기능·검증 사례가 아님 |
| R71 · [PixiJS documentation](https://pixijs.com/) | 2D WebGPU/WebGL 렌더링 엔진과 공식 문서의 진입점 | Canvas 부하가 실제 병목일 때 GPU 대안 비교 · `src/Office.tsx` | 홈페이지 성능 표현은 현재 YBH 벤치마크가 아님 |
| R72 · [Phaser documentation](https://docs.phaser.io/) | Phaser 문서의 장면·자산·입력·모바일 프레임워크 안내와 부적합 용도 | 새 실험 엔진 선택·수명/에셋 설계 탐색 · `src/Office.tsx` | 현 2D Canvas를 유지한 채 개념만 차용 가능 |
| R73 · [Roundtable 데모](https://kostakurta8.github.io/roundtable/) | STAGED REPLAY 표시; 시간 압축·세션 brief; 자식 발언/토큰을 연결한 시연 | 민감 로그 없는 공개 데모·재생 UX·요약 카드 · `server/history.ts` | 실제 사용자 세션이 아니라는 원문 표시를 유지. 데모로 실세션 품질 보증 불가 |

## 7. 현재 코드에 적용할 때의 해석

다음은 외부 제품의 구현 보증이 아니라 위 자료를 현재 코드와 연결한 **적용 판단**이다. 상세 경로는 JSON의 `codeAreas`를 따른다.

| 분야 | 현 코드에서 확인한 기준 | 자료를 활용할 방향 |
| --- | --- | --- |
| 수집·주의·이력 | `shared/contracts.ts`는 hook·permission.requested·session.ended를 받지만, `server/history.ts`는 6종 kind와 rollout/claude 출처만 허용한다. `src/attention-state.ts`의 사건 분류도 실제 permission Hook을 직접 다루지 않는다. | R05·R11·R58의 명시 이벤트·동일 입력/재생 계약을 활용해 기존 수집부터 이력·주의 목록까지의 누락을 먼저 대조한다. 이 문서에서 코드를 수정하지 않았다. |
| 계보·팀 | Session에 `parentSessionId`가 있으며 수동 프로필·작업 관계도 있다. | R01·R17·R23·R59의 팀/자식 구분, 선·색·클러스터를 기존 관계의 화면 확장으로 검토한다. 같은 cwd만으로 협업선을 만들지 않는다. |
| 사용량 | `shared/usage.ts`는 누적값을 합산하지 않는 계약이며 `server/usage.ts`는 total/last와 계정·모델 범위 unknown을 구분한다. | R40은 기본 원칙의 재검증 근거다. R35·R39·R43의 기간 집계·모델별 분석·가격 버전을 추가할 수 있으나 실결제·실한도와 구분한다. |
| 이력·검색·기억 | 현재 이력 API에는 보관 기간·조회/스캔 제한이 있으며 기억 검색은 수동 노트 기반이다. | R24·R35~R46의 replay·FTS·북마크·오류 전후 비교·부분 자료 배지를 후속 범위로 검토한다. 원문 전체·비공개 추론 수집을 전제로 삼지 않는다. |
| 화면·편집 | Canvas 기반 데스크톱/모바일과 공유 방 JSON·접점 검증이 있다. | R01·R15·R31·R49~R56의 구역·작은 보기·편집 왕복·수명 관리·에셋 규격을 선택 차용한다. PixiJS/Phaser/3D 전환부터 할 필요는 없다. |
| 소유 실행·공유 | `server/execution.ts`의 제한된 소유 실행과 외부 조회 세션은 별개다. | R06·R07·R19·R26·R60~R62의 소유권/재연결/승인 계약을 참고한다. 외부 세션 제어와 공개 공유는 별도 설계·검증 범위다. |
| GitHub | `server/github.ts`는 명시한 PR의 검사·리뷰·머지를 관찰한다. | R46·R67~R69의 commit/head SHA·행별 실패 진단·선택 Webhook으로 근거를 보강한다. 명령 문자열만으로 머지/배포 완료를 만들지 않는다. |
| 가상 생활 | 현재 실제 관측과 시각 연출을 분리하는 기준을 유지한다. | R47~R48은 별도 시뮬레이션 연구에 활용한다. 기억·감정·사회화 모델의 비용·평가 없이 실제 직원 상태로 편입하지 않는다. |

## 8. 과장하거나 그대로 복제하지 않을 내용

- R28·R29는 읽은 README만으로 독자 기능이 확인되지 않았다. **쓸 참고점은 상위 구조**이며, 자체 중앙 허브/Codex/원격 구현을 검증했다고 쓰지 않는다.
- R31/R01, R33/R34, R45/R46, R47/R48, R62/R70, R24/R73은 같은 계열의 다른 자료다. 문서별 차이는 보존하되 독립 기능이나 복수 실행 검증으로 중복 합산하지 않는다.
- R13·R21 등의 예전 “Codex Hooks 없음/계획” 문구, R33/R34의 서로 다른 테마·지원 수, R42의 Windows experimental처럼 시점·제품 표면이 다르면 표시를 유지한다. 설치 버전 검증 없이 현재 일반 사실로 복제하지 않는다.
- R18의 자동 승인, R20/R14의 시간 경과에 따른 idle/휴게실, R43의 플랜 한도 추정은 현재 제품의 확정 상태·권한 기준으로 가져오지 않는다.
- 모든 라이선스를 검사한 것은 아니다. Kenney 3개는 원 배포 페이지의 CC0 표기를 확인했으며, 다른 제품의 코드·유료 에셋·공유 릴레이의 암호화·성능 수치는 추가 검증 대상이다.
- 자동 요약·기억 주입·외부 공유·고용/종료·설정 설치는 아이디어 목록이며 이번 조사의 실행 결과가 아니다.

## 9. 관리·검증과 인계

검증 결과(2026-10-29): 원문 98회/73개 URL과 JSON 집합·출현 행 및 Markdown 73행이 정확히 일치했다(누락·추가·중복 0). 모든 적용 코드 경로가 존재하며 문서 대장 854개/로컬 링크 검사와 `git diff --check`를 통과했다. `yarn build`(타입 검사 포함), 원격 테스트 7개를 통과했다. `yarn test`는 355/356 통과이며 기존 Hook fail-open 테스트 1개가 `elapsed < 2500ms` 조건에서 실패했다. 빌드 종료 후 해당 테스트만 한 번 재검사해 1/1 통과(본문 1,256ms)했다. 전체 테스트를 한 번에 전부 통과했다고 기록하지 않는다. 런타임 코드·테스트는 수정하지 않았다.

JSON의 모든 행에는 원문 URL·라벨·출현 행/절, 활용점, 적용 목적, 코드 경로, 제약과 확인 방법이 있다. 원문 URL 집합과 JSON을 비교해 누락/추가/중복을 검사하고, Markdown의 R01~R73 및 참조 코드 경로 존재도 검사한다. 재조사 시 URL과 출현 위치를 다시 추출하고 확인 방법·시점을 갱신한다.

이번 작업은 #157의 별도 워크트리에서 수행했다. 기존 문서 본문 감사 #154, 18개 선별 후보 조사 #156과 독립된 목록이며, 그 두 PR의 머지나 구현을 포함하지 않는다.

한도 조회에서 현재 모델에 적용되는 모든 한도/초기화 범위를 식별할 수 없어 사용자 지침의 not-before를 충족하는 한도 재개 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

