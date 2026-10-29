# 참조 자료 기반 기능 도입 후보와 적용 가능성

조사일: 2026-10-29 (한국 시간). 코드 기준: main `f2c15a8` / 이슈 #155. [참조 출처 목록](참조저장소_자료_출처목록.md), [웹 조사·통합 로드맵](에이전트세션_가상사무실_웹조사_통합로드맵.md), [보존 연구](YBH_Company_Integrated_Research_2026-10-28.md)를 현재 코드와 연결해 다음 도입 범위를 다시 판단했다.

[근거·URL 후보 목록](FEATURE_RESEARCH_SOURCES.json) · [관리 대장](DOCUMENT_REGISTER.md) · [문서 안내](README.md)

## 1. 추천 방향

**먼저 관측 근거를 더 믿고 찾을 수 있게 만들고, 그다음 직원의 기억·협업과 소유 실행을 넓히는 순서가 적합하다.** 현재 사무실·보드·프로필·검색·PR 관측·제한 실행은 이미 있다. 외부 프로젝트의 전체 실행 엔진·게임·기억 스택을 교체 도입하는 것보다 현재 기반 위에 작은 기능을 추가하는 편이 연결 비용과 검증 범위를 줄인다. 이는 아래 원문과 내부 코드에 근거한 프로젝트 적용 판단이며 외부 제품 간 성능 비교 결론은 아니다.

첫 묶음 추천은 **① 공급자별 지원·출처 표시 ② Hooks 사건의 이력·주의 경계 정리 ③ 부모–하위 에이전트 관계 탐색 ④ 작업–파일–버전–PR 근거 연결**이다. 문서 정비와 별개로 사용자에게 바로 관제·검토 효용을 주는 변화다.

Exa 검색6회에서 결과후보30건을 검토하고, 공식 사이트·저장소 원문27개 URL과 GitHub 파일4개를 읽었다. 원문은 공개 설명/명세 수준과 실제 코드 확인을 구분했다. 내부 루트 참조 Markdown17개에서 기계 추출한 URL후보374개·저장소후보103개 중 주제별 핵심 자료를 선별했으며 **모든 링크·저장소를 전수 재검증한 것은 아니다**. 같은 프로젝트의 fork·검색 중복을 독립 증거로 세지 않았다. 방법·선별 원문·파일 blob SHA와 나머지 후보는 근거 JSON에 남겼다.

기존 연구의 관찰·실행·직원 인격·세계 시뮬레이션을 모두 다루되, 현재 지원·부분 지원·후속 제안을 구분했다. 원문을 읽었다는 사실은 설치·계정 연결·성능·라이선스 전수 감사·실행 성공의 뜻이 아니다. 이번 작업은 기능 구현·운영 변경·모델 설치/호출을 하지 않은 연구다. 이전 [문서 본문 조사 PR #154](https://github.com/Polalise/YBH_Company/pull/154)는 미머지 상태로 별도 유지한다.

## 2. 이미 있는 기능과 실제 확장 지점

| 기능 | 현재 코드에서 확인한 범위 | 새로 해야 할 부분 |
| --- | --- | --- |
| 사건·알림 | [attention-state.ts](../src/attention-state.ts): input tool.started, 명시적 도구 실패, 연결 사건, 브라우저 확인 기록 | 권한 hook과 상태/이력/알림 지원표; 필요 시 안전한 사건 연결 |
| PR·검증 상태 | [github.ts](../server/github.ts): 명시적 PR·origin·head/검사/리뷰·머지 읽기 | 파일/commit/산출물 버전과 실제 근거를 연결하는 검토 동선 |
| 과거 조회·인계 | [history.ts](../server/history.ts), [shared/history.ts](../shared/history.ts): 최근30일·50건페이지·수동근거 묶음 | hook source/kind 포함 여부 명시와 지원 보완, 관계별 탐색 |
| Hooks | [hooks.ts](../server/hooks.ts): Claude PermissionRequest/SessionEnd, Codex 메인 SessionEnd; 기본꺼짐 | 도구 hook 전면 전환이 아니라 현재 두 사건의 소비 경로 완성부터 |
| 직원·기억 | [directory.ts](../shared/directory.ts), [memory.ts](../shared/memory.ts): 수동 직원/노트·프로젝트별 규칙 검색 | 문서 검색, 선택 context 패킷, 평가 후 선택적 의미 검색/페르소나 |
| 배치 도구 | [validation.ts](../src/layout-editor/validation.ts), [room-design.ts](../src/office/room-design.ts): 고정12방 Study·묶음편집·경로/접점 검사 | 검사 위치 시각화·리포트; 필요 시 제한된 Tiled 왕복 |
| 소유 실행·회의 | [execution.ts](../server/execution.ts), [meetings.ts](../server/meetings.ts): opt-in 읽기전용·동시1개·두 역할 | 실행 변경 전 검토 게이트·근거 보관·의존성 미리보기; 자동 스케줄링은 별도 |
| 사용량 | [usage.ts](../server/usage.ts), [usage-state.ts](../src/usage-state.ts): rollout 표본·적용계정/모델 미확인 | 계정/모델 범위가 증명되는 소유 연결에서만 보고값과 정책 예산 연계 |
| 장면·모바일 | [MobileScene.tsx](../src/mobile/MobileScene.tsx), [Office.tsx](../src/Office.tsx): 공유 Canvas·기물/접점·관측 의미 구분 | 대규모 엔진 교체보다 관계/근거 탐색·접근성·고정환경 회귀 보강 |

예전 도입 제안의 PR관측·이력·프로필·편집기·소유실행·기억·두역할 회의는 현재 제한된 첫 범위로 이미 들어왔다. 동일 항목을 신규 기능처럼 다시 제안하지 않는다. [기존 우선순위](미도입기능_우선순위_도입제안.md)와 [통합 계약](design/PRIORITY_RELEASE.md)의 나머지 범위만 후보로 다룬다.

## 3. 우선 도입 후보8개

적용성 **A**는 현재 타입·데이터로 시작 가능한 확장, **B**는 저장/수집/API 계약 추가가 필요한 확장, **C**는 런타임·모델·자원 평가를 먼저 해야 하는 실험이다. 이 표는 구현 검증 완료가 아닌 검토 판단이다. 규모는 달력 일수가 아니라 영향을 받는 계약의 상대적 크기다.

| 우선 | 기능·효용 | 현재 대비 최소 도입 범위 | 적용성·규모 | 근거 |
| --- | --- | --- | --- | --- |
| F01 | 공급자·실행 표면별 관측 지원표. 모르는 상태를 바쁘거나 완료로 오해하지 않음 | 세션/상세에 출처·마지막 확인·지원 이벤트·추정/명시근거·미지원 이유. Work 목록과 실제 도구 신호 분리 | A / 작음~중간: 공통타입·상세·모바일 | [Tower 명세](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/spec.md), [Pixel provider](https://github.com/pixel-agents-hq/pixel-agents/blob/main/core/src/provider.ts) |
| F02 | Hooks 사건의 소비 경로 완성. 권한 요청·종료 근거가 과거 조회에서 사라지는 문제 해소 | History DTO/source/kind·결과 문구·인계 연결. 주의 목록/알림은 지원 범위를 따로 결정하고 replay·중복 억제 유지 | A~B / 중간: 서버·이력·화면·회귀 | [Claude Hooks](https://code.claude.com/docs/en/hooks), [Pixel watcher](https://github.com/pixel-agents-hq/pixel-agents/blob/main/server/src/fileWatcher.ts) |
| F03 | 부모–하위 에이전트 관계 보기. 누가 위임했고 어떤 자식 결과가 남았는지 찾음 | 이미 있는 parentSessionId로 읽기전용 트리·선택 이동·누락부모 표시. 프로젝트·턴·원본ID 보존 | A / 작음~중간: UI·관계 검증 | [Tower 명세](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/spec.md), [Pixel provider의 subagent 이벤트](https://github.com/pixel-agents-hq/pixel-agents/blob/main/core/src/provider.ts) |
| F04 | 작업–파일–버전–PR 근거 체인. 결과 확인을 한 번에 이어 봄 | 카드의 artifact id/version에 명시적 상대경로·commit/hash·검증 근거를 연결. 읽기전용 diff·검토 진입. 수동완료는 유지 | B / 중간: 산출물타입·로컬Git읽기·화면 | [Vibe Kanban](https://github.com/BloopAI/vibe-kanban), [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) |
| F05 | 동일 파일 작업의 겹침 안내. 여러 세션 충돌을 미리 파악 | 같은 저장소·정규화된 경로·최근 관측 구간의 교집합을 ‘가능한 겹침’으로 표시. 수동 담당/실제 잠금과 구분 | B / 중간: 경로정체성·지속시간·UI | [Tower의 Possible overlap/Declared work](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/spec.md) |
| F06 | 수집 건강도·누락 진단. 화면 정지와 수집 실패를 구별 | provider별 최근 수신·parse/unsupported·hook pending/rejected·복구범위·수집 지연 분포를 로컬에서 보기 | A~B / 중간: 수집 지표·진단패널 | [Tower providerHealth](https://github.com/Kundara/AgentsOfficeTower/blob/master/docs/spec.md), [Claude Monitoring](https://code.claude.com/docs/en/monitoring-usage) |
| F07 | 문서·노트 출처 검색. 흩어진 docs와 직원 노트를 연결 | 대장 기반 허용문서의 제목/절/본문 검색·발췌·경로·기준/연구 구분. 현행 노트검색을 대체하지 않고 별도 문서 인덱스부터 | B / 중간: 문서 동기화·검색·수정/삭제 반영 | [SQLite FTS5](https://www.sqlite.org/fts5.html), [World Info의 context 분리](https://docs.sillytavern.app/usage/core-concepts/worldinfo/) |
| F08 | 검증 출처·시각 회귀 관리. 같은 캡처/결과를 독립 실행으로 세지 않음 | capture/run id·commit·명령·fixture·환경·원본hash·판정 연결. 고정 장면의 screenshot diff와 기존 기하/접점 검사 결합 | A~B / 중간: QA도구·증거 manifest | [Playwright 시각 비교](https://playwright.dev/docs/test-snapshots), [Tiled 속성](https://docs.mapeditor.org/en/stable/manual/custom-properties/) |

### F01~F03의 구체적인 완료 조건

- 공급자를 추가하지 않아도 현재 Codex/Claude/Work의 지원 차이를 설명할 수 있어야 한다. disabled/unconfigured는 오류와 구분하고 오래된 근거를 현재 신호로 표시하지 않는다. 새로운 confidence 숫자를 임의 확률처럼 만들기보다 ‘명시적 이벤트/기록 기반/메타데이터만’으로 시작한다.
- F02는 [server/history.ts](../server/history.ts) 10행 kinds 및 source 허용 목록과 [shared/history.ts](../shared/history.ts) source 타입이 hook을 제외하는 현재 경계를 먼저 해결해야 한다. [attention-state.ts](../src/attention-state.ts) 30~34행은 permission.requested를 입력 사건으로 만들지 않는다. 저장·snapshot·이력·인계·알림은 각기 다른 지원 경로다. 권한 요청을 실제 승인/실행으로 바꾸지 않는다.
- F03은 부모가 목록 밖이거나 이름이 같거나 이벤트가 역순인 사례를 검사한다. 제목으로 부모를 추정하지 않고, 자식의 성공과 부모 업무완료를 분리한다. 이번 조사만으로 부모에게 보고·다른 채팅 전송을 자동 실행하지 않는다.

Pixel Agents의 실제 provider 파일에는 도구·subagent 수명 이벤트가 있고 watcher에는 hook 활성 시 휴리스틱 억제/외부 세션 탐색의 공존이 있다. **그 구현의 permission 타이머 추정까지 YBH의 사실 판정으로 복사할 이유는 없다.** 어댑터 경계와 명시적 신호 우선순위만 참고한다. [provider 코드](https://github.com/pixel-agents-hq/pixel-agents/blob/main/core/src/provider.ts), [watcher 코드](https://github.com/pixel-agents-hq/pixel-agents/blob/main/server/src/fileWatcher.ts)

### F04~F06의 구체적인 완료 조건

- 파일은 프로젝트 common Git directory와 명시적으로 선택한 checkout을 기준으로 해석한다. PR head 변경·파일 변경 뒤 이전 검증 근거를 현재 버전의 성공으로 표시하지 않는다. 외부 파일을 임의로 열거나 원문 전체를 수집하지 않는다. 카드→변경 파일→검증→현재PR SHA를 왕복할 수 있어야 한다.
- F05는 현재 WorkTarget.name이 표시용 이름일 수 있다는 한계가 있다. 이름이 같은 `App.tsx` 두 개를 동일 파일로 합치지 않으려면 프로젝트·checkout·정규 상대경로의 별도 정체성이 필요하다. 실제 파일 잠금이나 정확한 편집 위치가 없으면 충돌 확정/소유권/자동 중단으로 표시하지 않는다.
- F06은 발생시각과 수집시각의 차이를 시계차·historical 복구와 분리한다. 데이터가 없으면 지연0ms/정상으로 만들지 않는다. 현재 parseErrors/unsupported/Hooks카운터를 재사용하고 대시보드부터 외부 OTel 서버를 필수로 만들지 않는다.

### F07~F08의 구체적인 완료 조건

- 검색의 새 효용은 **docs 본문과 절·원문 상태를 찾는 것**이다. 현행 노트200개에 대한 규칙검색은 이미 있으므로 ‘벡터 DB를 붙이면 좋아진다’는 이유만으로 교체하지 않는다. 인덱스는 명시적 프로젝트·허용폴더·문서hash에 묶고 추가/수정/삭제와 연구/현재기준 태그를 반영한다.
- 로컬 Node SQLite 3.53.0의 메모리DB에서 FTS5 unicode61/trigram 생성·검색을 확인했다. `하자검사 결과를 보관한다` 한 문장에 `하자` 두 글자는 두 FTS MATCH에서0건이었다. trigram은 `검사 결과` 구절을 찾았고 unicode61 구절은0건이었다. 이는 tokenizer 차이의 작은 기능실험이며 한국어 검색 품질 벤치마크가 아니다. FTS5 공식 문서도 trigram의 3문자미만 한계를 명시한다. 짧은 한글은 기존 부분일치 fallback 또는 별도 토큰 전략을 평가해야 한다. [공식 tokenizer 설명](https://www.sqlite.org/fts5.html#the_trigram_tokenizer)
- F08은 OS·브라우저·폰트·DPR·fixture 시각을 고정하고 차이 이미지를 사람이 채택한다. 픽셀 비교가 경로·접점·상태 의미 검사를 대신하지 않으며, 모든 baseline을 자동 갱신해 회귀를 숨기지 않는다. 같은 환경이 필요한 이유는 공식 문서에도 명시돼 있다. [Playwright](https://playwright.dev/docs/test-snapshots)

## 4. 조건을 충족한 뒤 적용할 후보10개

| 후보 | 도입하면 좋은 점·현재와의 차이 | 적용 가능성·선행 조건 | 최소 실험/중단 기준 | 근거 |
| --- | --- | --- | --- | --- |
| F09 배치 검사 시각화·제한 Tiled 왕복 | 편집기의 실패좌표·접근경로·도달 접점을 방 화면에서 설명. Tiled가 필요한 작업만 데이터 왕복 | A(검사 시각화)/B(Tiled import). 기존12방·Study·고정에셋·flip 제약 유지 | 기존검사 결과를 같은item/station에 표시. import는 명시적properties→Study 변환/검증·diff만. 임의회전/새타일/자산URL은 첫범위 제외 | [Tiled properties](https://docs.mapeditor.org/en/stable/manual/custom-properties/), [WorkAdventure map](https://docs.workadventu.re/map-building/tiled-editor/) |
| F10 공식 Codex 관찰 어댑터 실험 | 버전 불안정한 rollout을 보완하는 typed 조회·상태 경로 | B~C. 설치버전 schema·읽을 수 있는 thread 범위·서버 소유권 확인 | thread/list/read와 제한된 상태만 격리 검증. notLoaded를 종료로 판단하지 않음. 기존Desktop 프로세스 부착·turn/resume·실행을 관찰의 일부로 자동 수행하지 않음 | [공식 App Server](https://developers.openai.com/codex/app-server/), [Tower 어댑터 코드](https://github.com/Kundara/AgentsOfficeTower/blob/master/packages/core/src/adapters/codex-local.ts) |
| F11 OpenCode 읽기전용 공급자 | 다른CLI를 같은 프로젝트·근거 모델로 표시 | B. 실제사용 수요·별도 인증된server가 있을 때만 | 상태/children/event를읽는 allowlist·초기목록+SSE 재연결/중복 시험. POST·abort·prompt는 제외. 서버없음/버전미지원은 명시 | [OpenCode Server](https://opencode.ai/docs/server/) |
| F12 명시적 context 패킷 | 선택한 현재문서·노트를 한정된 맥락으로 재사용. 수동검색→원문확인→실행의 연결 | B. 내용전송 미리보기·버전·소유실행 계약 변경 필요 | 사용자선택·출처/hash·실제토크나이저 또는 바이트상한·만료. 수정/삭제 뒤 재확인. 관찰중인 원래세션에 자동주입하지 않음 | [World Info](https://docs.sillytavern.app/usage/core-concepts/worldinfo/), [Pixel Office memory](https://github.com/basriayaz/pixel-office) |
| F13 선택적 로컬 의미검색 | 동의어·표현차이로 놓친 문서를 찾을 가능성 | C. F07의 한국어 정답질문/출처세트·index/query 동일모델·자원평가 먼저 | 규칙/FTS 기준선 대 임베딩의 recall·잘못된상위결과·지연/RAM/VRAM 비교. 개선없으면 lexical 유지. 모델오류 때 fallback | [Ollama Embeddings](https://docs.ollama.com/capabilities/embeddings) |
| F14 버전 있는 직원 페르소나·경험 제안 | 이름/외형을 넘어 행동 규칙과 근거 있는 경험을 지속 | B~C. 가상설정·실제관측·사용자확인 사실·모델해석을 별도저장 | 직원한명·명시적특성/금지/약속·사건출처·수동승인된기억부터. 모르는기억/상충정보/삭제/프로젝트격리/장기일관성 평가 | [InCharacter](https://aclanthology.org/2024.acl-long.102/), [PersonaGym](https://aclanthology.org/2025.findings-emnlp.368/), [Generative Agents](https://arxiv.org/abs/2304.03442) |
| F15 규칙 우선의 작은 판단기 | 작업/기억 후보 분류·위험한 모호성의 사용자 검토 라우팅 | C. 결정적 규칙으로 해결하지 못한 실제사례·허용행동schema·오답기준 필요 | JSON형식·출처 유효성검사는 코드가 수행. LLM은 제안만, 실행/기억확정은 별도. schema통과/모델확률을 정확성으로 부르지 않음 | [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs), [TypeSafe System One](https://docs.typesafe.ai/concepts/system-one) |
| F16 소유 작업의 의존성 미리보기·검토 게이트 | 이미있는 dependsOn/카드revision/실행slot을 사용해 다음가능작업·검토필요를 설명 | B(조회·게이트)/C(자동실행큐). 현재 읽기전용/동시1개 제약 유지 | 처음엔 dry-run과 사용자시작만. 코드쓰기·자동worktree·스케줄러·자동재시도는 별도결정. 수동완료와 검토의견을 자동동치화하지 않음 | [Symphony SPEC](https://github.com/openai/symphony/blob/main/SPEC.md), [Paperclip](https://github.com/paperclipai/paperclip), [Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) |
| F17 소유실행 정책 예산·비용 보고 | 실행/회의별 호출상한·누적보고·시작전정책을 이해 가능하게 표시 | B~C. 계정/모델범위·사용량출처·소유실행 연결 증명 필요 | 준비/시작시 한도검사·실행횟수/시간상한·완료보고. 금액강제상한은 제공자측 enforcement없으면 보장하지 않음. 외부관찰세션을 예산으로 중단하지 않음 | [Paperclip budget](https://github.com/paperclipai/paperclip), [현재 사용량 계약](design/USAGE_EVIDENCE.md) |
| F18 선택적 로컬 OTel | 공급자/수집/소유실행의 도구지연·실패를 운영 지표로 연결 | B~C. F06과 metric이름/ID·보관·본문제외·버전고정 필요 | local collector/파일만으로 유용성을 확인. GenAI convention의 Development 상태를 고정버전으로 수용. prompt/output 기본수집·외부전송은 하지 않음 | [Claude Monitoring](https://code.claude.com/docs/en/monitoring-usage), [OTel agent spans](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md) |

### 공식 관찰과 실행의 구분

현재 [CodexDriver](../server/codex-driver.ts)·[ExecutionManager](../server/execution.ts)는 새로 만든 App Server/turn을 소유하고 읽기전용·networkAccess=false·동시1개·2분뒤중단요청으로 관리한다. **App Server를 이미 쓴다는 사실은 모든 기존 Codex/ChatGPT Work 세션의 live feed에 연결됐다는 뜻이 아니다.** F10은 schema·조회권한·실험 capability·연결범위부터 확인하는 작은 어댑터 실험이다. 공식 문서는 CLI로 생성한 schema가 해당 설치버전에 맞는다고 설명한다. [공식 문서](https://developers.openai.com/codex/app-server/)

OpenCode는 공식문서에 session상태·자식·SSE·인증 API가 있어 계약상 구현 가능한 후보지만, 이 PC에서 실제 설치·인증·동시실행을 검증하지 않았다. 기존웹조회중계기와 달리 agentserver 자체에 쓰기API가 있으므로 읽기 어댑터의 허용method/path를 제한한다. [OpenCode Server](https://opencode.ai/docs/server/)

### 직원의 기억·성격에 적용할 수 있는 범위

직원별 편집 가능한 프로필·업무원칙·약속·출처 있는 사건을 저장하고, 원문을 확인한 기억후보를 사람이 채택하는 단계는 현재 directory·note의 확장으로 설계 가능하다. 회고·계획·관계수치를 자동 생성하는 것은 다른 단계다. Generative Agents는 관찰·기억·회고·계획을 결합한 시뮬레이션 구조를 연구했고, Concordia는 환경을 판정하는 Game Master와 player를 분리한다. 이러한 분리는 관측과 가상생활을 다른 source로 저장하는 데 참고할 수 있지만 실제 업무성공을 증명하지 않는다. [원논문](https://arxiv.org/abs/2304.03442), [Concordia](https://github.com/google-deepmind/concordia)

페르소나 품질은 Big Five숫자나 모델크기만으로 판단하지 않는다. 역할에 맞는 말투뿐 아니라 정보부족·반례·약속충돌·근거없는기억·권한밖요청 상황에서 일관되는 행동을 평가해야 한다. InCharacter/PersonaGym의 평가방식을 참고하되 해당 논문의 점수를 YBH 직원의 성능으로 인용하지 않는다. [InCharacter](https://aclanthology.org/2024.acl-long.102/), [PersonaGym](https://aclanthology.org/2025.findings-emnlp.368/)

로컬PC는 RAM31.9GiB, i7-8700, RTX2060 VRAM6144MiB로 확인했다. `ollama` 명령은 PATH에서 찾지 못했다. 작은임베딩/구조화판단 실험의 후보 환경일 뿐, 선택모델의 적재·속도·한국어품질·동시Codex 작업 영향은 측정하지 않았다. 특정모델 설치·4B급쾌적동작·상시24시간추론을 보장하지 않는다. Jev의 제작자문서는 typed decision과 probability를 설명하지만 그것을 다운로드 가능한 로컬모델이나 개별결정의 정답보장으로 해석하지 않는다. [System One](https://docs.typesafe.ai/concepts/system-one)

## 5. 지금은 도입을 권하지 않는 방향

| 방향 | 판단 이유 | 다시 검토할 조건 |
| --- | --- | --- |
| 전체 엔진을 Pixi/Phaser/3D로 교체 | 현재공유Canvas/접점·깊이·모바일을 다시 검증해야 함. Pixi의 접근성도 opt-in DOM overlay가 필요해 엔진교체가 접근성자동해결은 아님 | 현행Canvas로 해결못하는 기능/측정된병목·같은fixture 비교·자산/접점 이전비용 확보. [Pixi 접근성](https://pixijs.com/8.x/guides/components/accessibility) |
| AI Town/Concordia를 운영관제 기반으로 통째 도입 | 게임세계·Game Master·모델/임베딩·백엔드 전제가 다름. 가상휴식/대화를 실관측으로 섞기 쉬움 | 별도 synthetic 세계모드·데이터경계·유휴계산예산·일관성평가가 필요한 제품요구가 확정될 때. [AI Town](https://github.com/a16z-infra/ai-town), [Concordia](https://github.com/google-deepmind/concordia) |
| 기존 관찰세션에 자동지시/승인·무한자율회의 | 현재 소유권·권한·비용/취소·수동완료 계약을 벗어남. 두역할 실험을 무제한회사운영으로 확대할 근거 부족 | 관찰과 구별된 새소유실행의 명시적권한·검토·복구·예산 검증 |
| 대화전문/개인웹채팅·비공개캐시를 자동수집 | 현행Work는 목록메타데이터. 외부프로젝트의 실험적관측경로가 YBH계정/정책의 지원증거는 아님 | 공식지원·실제접근권한·수집최소화 계약이 확인된 표면만 별도 어댑터로 검증 |
| 작은노트검색에 즉시 벡터/그래프DB 강제 | 기존200노트의 일치검색에 대한 품질부족 사례·평가셋이 없음. 자원·마이그레이션·삭제반영 부담 | F07의 baseline에서 필요한질문을 놓치는 정량근거, F13평가를 통과할 때 |
| Vibe Kanban을 새 기반 의존성으로 채택 | 현재README에 sunsetting 공지가 있음. API/제품의 지속지원 가정에 의존하면 안 됨 | 참고UX·독립설계에 한정하거나 유지주체/라이선스/핵심코드를 별도 평가. [README](https://github.com/BloopAI/vibe-kanban) |

이 판단은 참고자료를 버리라는 뜻이 아니다. UX·정체성·검증·이벤트 경계는 참고하고 코드/자산/설치 전체도입은 별도 결정한다. 라이선스는 실제 반입할 파일·의존성·각 미술자산까지 확인해야 하며 이번에는 외부코드/이미지를 반입하지 않았다.

## 6. 적용 순서와 검증 게이트

| 묶음 | 후보 | 먼저 결정할 것 | 통과 기준 |
| --- | --- | --- | --- |
| 1. 신뢰도·관계 | F01·F02·F03 | source/capability/부모ID와 hook소비 범위 | 같은사건의저장→목록→과거조회→인계가 일관되고 replay/동명이인/누락부모가 잘못된상태를 만들지 않음 |
| 2. 결과·충돌·진단 | F04·F05·F06·F08 | 파일/checkout/commit정체성·증거manifest·시계차 | 다른버전의CI를 현재성공으로 사용하지 않음. 겹침은 advisory. 지연/그림회귀에 재현가능한fixture가 있음 |
| 3. 검색·선택맥락 | F07·F12, 필요시F13 | 허용문서·변경감지·출처·검색평가·전송상한 | 삭제/수정반영·프로젝트격리·짧은한글·정답출처·미리보기 검증. 임베딩은baseline개선이 있을 때만 |
| 4. 선택적 공급자/도구 | F09·F10·F11·F18 | 실제사용수요·런타임schema·인증/비활성화·지표보관 | 격리된작은실험 통과, 미지원표면명시, 기존관찰·운영DB·계정설정 불변 |
| 5. 직원·실행 운영 | F14·F15·F16·F17 | 사실/가상/해석의 분리·검토게이트·실행소유권·정책예산 | 허위기억·무권한실행·다른세션지시가 없음. 모델품질·자원·취소/재시작 검증을 각각 충족 |

완료 조건 없이 외부데모의 화려함만으로 단계를 건너뛰지 않는다. 개발일수·전체비용은 측정하지 않았으므로 약속하지 않는다. 기능별로 한 이슈·별도worktree·PR에서 검증한다. 기존작업의 PR#154를 먼저 머지해야만 이번 연구가 유효한 것은 아니며, 구현 전 최신main과 지원경계를 다시 확인한다.

## 7. 내부 참조 자료를 어떻게 반영했는가

| 내부 자료 묶음 | 이번 판단에 사용한 내용 | 새 결론 |
| --- | --- | --- |
| [출처 목록](참조저장소_자료_출처목록.md)·[웹 조사](에이전트세션_가상사무실_웹조사_통합로드맵.md)·[AI Office 보존원문](YBH_Company_AI_Agent_Office_Research.md) | 관측신뢰도·공급자경계·프로젝트/하위에이전트·공개구현 비교 | F01~F06·F10/F11, 출처와소유권을 우선 |
| [초기 공개비교](공개구현_비교_초기설계_조사.md)·[렌더링/협업](렌더링_실행관리_협업_구조조사.md)·[이벤트/복구](이벤트_복구_실행관리_설계제안.md) | 복구·worktree·결과근거·장면과실행분리 | 이미있는복구 재구현 대신F04/F06/F08/F16로 연결 |
| [화면·행동 기준](아이소메트릭_화면_공간_행동_기준.md)·디자인시안/검증자료 | 표현의 의미·가림·접점·다중화면·읽기쉬움 | 엔진교체보다F08/F09 및 관계/근거탐색 |
| [공간확장](공간확장_작업분해_공동검토_GitHub_설계제안.md)·[미도입 우선순위](미도입기능_우선순위_도입제안.md) | 작업/담당/산출물·수동검토·미팅·실행 단계 | 첫구현 완료항목은 제외, F04/F12/F16/F17 잔여만 제안 |
| [로컬LLM분담](AI직원_로컬LLM_Codex_분담설계_조사.md)·[성격/관계/기억](AI직원_성격_관계_기억_연구설계.md)·[통합기술 보존원문](YBH_Company_Integrated_Research_2026-10-28.md) | 로컬상태 소유·기억출처·판단/실행분리·평가·자원계획 | F07/F12~F15, 모델도입보다사실/역할/출처/평가 먼저 |
| [초기기획 보존원문](YBH_Company_Pre10_Research_2026-10-28.md)·[확정범위](관찰기_확정범위_Claude_휴대폰_로드맵.md) | 출발목표와단계별승인·관찰독립성 | 현재관찰을 유지하면서 작은확장. 자율회사 전체승인으로 사용하지 않음 |

PDF회사설정집·동물후보TXT·이미지프롬프트는 직원/공간의 창작기획으로 유지한다. 해당원문의 설정·가상관계수치를 외부기술문서나 현재성능 근거로 쓰지 않았다. 이번 조사는 이 자료들의 새 픽셀/페이지 심사가 아니다.

## 8. 근거 수준과 남은 확인

- 이번 연구 브랜치에서 기존 테스트356개·원격중계 테스트7개·타입검사·production build가 통과했다. 연구 후보18개·선별URL27개·공개파일4개의 형식/누락, 보고서 내부파일링크43개, 관리대장854개와 안내링크2024개를 확인했다. 이 검사는 후보 기능의 구현·외부연동 성공 검증과 구분한다.
- GitHub 파일4개는 Pixel provider/watcher, Tower Codex 어댑터, Vibe README다. 기록한 SHA는 **파일 blob SHA**이며 실행커밋이나 벤치마크버전으로 부르지 않는다. 메타데이터 조회6개도 archived=false였지만 Vibe의 별도sunsetting 공지는 유지한다. 상세증거는 JSON에 있다.
- 공식 API·제작자 README의 기능은 ‘그 자료가 명시한 지원’으로 읽었다. Windows설치·실제계정·모든실패/취소·source의전체코드·성능/라이선스를 전수검증하지 않았다. 논문초록·방법의 참고가능성과 본제품효과 검증을 분리했다.
- 로컬FTS5 작은실험과 하드웨어탐색 외 외부프로젝트를 설치·실행하지 않았다. 모델호출0회, 운영서버/DB·ngrok·사용자Hooks·실행설정 변경0건이다. 현재계정의사용량/비용을 새로추정하지 않았다.
- 한도조회의secondary/적용모델범위가null이라 안전한초기화조건을 확인하지못해 이작업의heartbeat는 미등록이다. 실제한도중단오류는없었다.
