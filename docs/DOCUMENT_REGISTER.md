# docs 전체 파일 관리 대장

조사·분류 기준일: 2026-10-29 (한국 시간). 최초 기준: main e10eabb, 이슈 #151. 전체 **898개 파일**을 경로별로 한 번씩 등록한다. 기준 main의 추적 파일 850개, 미추적 후보 원문 1개, 이 대장 1개로 시작했다. 이후 파일 수는 아래 검사 명령으로 갱신한다.

[탐색 인덱스](../INDEX.md) · [문서 안내](README.md) · [Agent 지침](../AGENTS.md) · [Claude 지침](../CLAUDE.md)

## 범위와 읽는 방법

docs/ 아래의 모든 실제 파일(숨김·미추적·Git 무시 파일 포함)을 재귀 조사한다. Markdown뿐 아니라 TXT·PDF·HTML·JSON·이미지·영상도 개별 행으로 관리한다. 문서 밖의 코드·원본 에셋·output/은 이 대장 범위 밖이다. Git에 넣지 않을 로컬 자료가 발견되면 자동 제외하지 말고 보존 위치·이유를 먼저 결정한다. 심볼릭 링크는 자동으로 따라가지 않는다.

각 행의 역할과 구분은 문서의 제목·도입부·적용 범위, 기존 INDEX/README와 연결된 안내를 대조한 결과다. JSON은 파싱해 필드 구조도 확인했다. 이미지·영상·PDF는 기존 안내의 용도와 파일 존재를 조사했으며 이번 작업에서 전부 다시 열어 시각·내용을 검증하지 않았다. 외부 링크·연구 주장·전체 본문의 최신성, 과거 검사 재현, 운영 성공 여부는 이번 목록 조사로 확정하지 않는다.

| 구분 | 사용할 때의 의미 |
| --- | --- |
| 현재 기준 | 해당 범위의 사용법·확정 계약. 현재 사용자 지시·실제 코드·루트 README와 대조한다. |
| 검증 이력 | 기록 당시의 구현·시험·심사·측정·캡처·출처 자료. 현재 성공을 보장하지 않는다. |
| 연구 | 외부 자료 조사·문헌·기술 비교. 조사 시점과 출처를 확인한다. |
| 제안 | 후속 설계·로드맵·시각 시안·프롬프트·가상 설정·후보. 구현 승인이나 완료와 구분한다. |
| 관리 안내 | 목록·읽기 경로·유지 절차. 제품 계약을 대신하지 않는다. |

복합 문서는 구분을 함께 표시한다. 행의 적용 한계와 본문 절의 표시가 전체 파일 태그보다 구체적이다. 관련 안내는 자료의 해석 진입점이며 모든 첨부를 직접 만든 프로그램이나 완전한 출처 보증을 뜻하지 않는다.

## 안내·지침 점검과 보완

- INDEX.md와 docs/README.md에는 2026-10-29 기능·보존 연구 연결이 있으나 전체 파일 대장이 없었다. INDEX의 공통 확인일(2026-10-21)은 이번 탐색 구조 확인일로 갱신했다. 모든 연구·검증의 날짜를 일괄 갱신한 것은 아니다.
- docs/README.md에서 디자인 계획의 미구현·도구 실패를 현재 상태처럼 설명하던 부분은 기록 당시 범위로 고치고 후속 구현 진입점을 연결했다.
- AGENTS.md·CLAUDE.md에는 대장 갱신·누락 검사 절차가 없었다. 두 지침에 같은 유지 의무를 추가했다. 별도 docs/AGENTS.md·CLAUDE.md는 조사 시 없었다.
- 초기 LIBRARY_RUNTIME/FULL_IMPLEMENTATION/FULL_OFFICE와 이후 NAVIGATION·가구·접점 문서는 단계별 이력으로 유지한다. 과거 의자 수·키보드 트레이·정적 자세 제한은 후속 계약과 함께 읽는다.
- 본문 전수 개정·중복 삭제·연구 사실 검증은 수행하지 않았다. 기존 원문은 유지하며, 이 대장의 분류를 기능 완료 판정으로 사용하지 않는다.

## 유지·누락 검사

새 문서의 역할·적용 한계는 [분류 및 생성 스크립트](../scripts/docs-register.mjs)의 명시적 항목에 등록한다. 새 첨부 묶음은 관련 안내·파일 형식별 해석을 점검한다. 역할이 바뀐 기존 문서는 분류와 필요한 INDEX/README 진입점도 함께 고친다.

~~~powershell
node scripts/docs-register.mjs
node scripts/docs-register.mjs --check
~~~

첫 명령은 실제 파일 목록으로 이 대장을 재생성한다. 두 번째는 쓰기 없이 전체 행·분류·연결·파일 수와 생성 결과를 비교하고 누락·중복·사라진 파일·미등록 Markdown·알 수 없는 형식·깨진 연결·JSON 오류에 실패한다. 파일 이름만 바꿔도 재생성과 참조 점검이 필요하다. 생성 파일을 손으로 수정하지 않는다. 관리 상태는 전 행이 **목록·역할 분류 완료 / 본문 최신성 전수 검증 미실시**이며, 과거 심사 판정은 각 원문에서 확인한다.

한도 재개 예약: 조회 결과의 secondary 및 모델 범위가 null이라 적용되는 모든 초기화 조건을 확인하지 못해 이번 작업의 heartbeat를 등록하지 않았다. 실제 한도 오류는 관측하지 않았다.

## 최초 정비 검증 기록

2026-10-29: 독립적인 재귀 파일 열거와 대장 행 집합 대조에서 852개가 일치했다. 숨김 TXT 추가·미분류 Markdown 추가·깨진 JSON 추가를 임시 재현해 검사 실패를 확인하고 임시 파일을 제거했다. 대장과 INDEX·README·지침의 로컬 파일 링크 2,014개가 존재했다(외부 URL과 절 anchor 검증 제외). main의 미추적 동물 후보 원문은 SHA-256 동일성을 확인해 보존했다. 기존 테스트 356개, 원격 중계 테스트 7개, 타입 검사·production build가 통과했다. 운영 서버·DB는 변경하지 않았다. 이 수치는 최초 정비 당시 기록이며 이후 실행 결과는 해당 작업에서 다시 확인한다.

## 형식별 집계

| 형식 | 파일 수 |
| --- | ---: |
| .html | 9 |
| .json | 192 |
| .md | 108 |
| .pdf | 1 |
| .png | 417 |
| .txt | 88 |
| .webm | 20 |
| .webp | 63 |
| 전체 | 898 |

## 전체 파일 목록

경로는 저장소 루트 기준이며 각 링크로 원문을 연다. 폴더별로 나누되 모든 파일은 정확히 한 행이다.

### docs

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/AI_OFFICE_REFERENCE_CENSUS.json](<AI_OFFICE_REFERENCE_CENSUS.json>) | 연구·검증 이력 | 98회 링크·73개 URL·243개 활용점·확인 방법과 가능한 blob SHA | 전수 목록 대조의 근거. README/제품 설명을 코드 전체·성능·실행 검증으로 승격하지 않음 | [docs/AI_OFFICE_REFERENCE_CENSUS.md](<AI_OFFICE_REFERENCE_CENSUS.md>) |
| [docs/AI_OFFICE_REFERENCE_CENSUS.md](<AI_OFFICE_REFERENCE_CENSUS.md>) | 연구·제안 | AI Office 원문 73개 URL의 활용점·코드 대응·제약 | 원 URL 72개/공식 대체1개 확인. 포크·제품 중복과 설명/실행을 구분 | [docs/README.md](<README.md>) |
| [docs/AI직원_로컬LLM_Codex_분담설계_조사.md](<AI직원_로컬LLM_Codex_분담설계_조사.md>) | 연구·제안 | 로컬 직원 상태·기억과 Codex 실행·자원 분담 | 모델 설치·성능 측정·유료 실행 완료 기록이 아님 | [docs/README.md](<README.md>) |
| [docs/AI직원_성격_관계_기억_연구설계.md](<AI직원_성격_관계_기억_연구설계.md>) | 연구·제안 | 성격·감정·관계·기억·성장·저장·평가 설계 | 연구 확인·설계 제안·가상 예시를 본문 표기로 구분 | [docs/README.md](<README.md>) |
| [docs/AI직원_회사_조직_인물_설정집_v1.0.pdf](<AI직원_회사_조직_인물_설정집_v1.0.pdf>) | 제안 | AI 직원 회사·조직·가상 인물·관계·생활 설정집 v1.0 | 가상 설정 예시. 실제 구현·모델 성능·실행 권한의 근거가 아님 | [docs/AI직원_성격_관계_기억_연구설계.md](<AI직원_성격_관계_기억_연구설계.md>) |
| [docs/ARTIFACT_PROVENANCE.md](<ARTIFACT_PROVENANCE.md>) | 현재 기준·관리 안내 | U008 공통 sidecar·과거 자료 반입·검토된 기계 변환/캡처/아이콘 staging | 일부 등록 recipe만 확인. 전체 시각·이관·자동 기록·권리 미완료 | [docs/README.md](<README.md>) |
| [docs/CURRENT_CONTRACT.md](<CURRENT_CONTRACT.md>) | 현재 기준 | 제품 지원·로컬/원격 접근·12방/40 작업점·모바일의 코드 대응 | 문서별 코드 대조 기준 참조. 후보 검증·기능 통합·실제 운영·장시간 후속 검증을 구분 | [docs/README.md](<README.md>) |
| [docs/DOCS_AUDIT_EVIDENCE.json](<DOCS_AUDIT_EVIDENCE.json>) | 검증 이력 | 기준852개 파일 조사·해시·중복·83개 문서별 처분의 고정 스냅샷 | 자동 후보와 확정 문제를 구분. 현재 전체 문서 수·최신 운영 상태와 구분 | [docs/DOCS_AUDIT_PLAN.md](<DOCS_AUDIT_PLAN.md>) |
| [docs/DOCS_AUDIT_PLAN.md](<DOCS_AUDIT_PLAN.md>) | 검증 이력·제안 | 기준852개 본문·코드 대조 조사와 문서별 갱신·보존 계획 | 기준f2c15a8의 주요 코드 관련 주장·경계 조사. 모든 문장·외부 연구·픽셀의 현재 진실성 인증이 아님 | [docs/README.md](<README.md>) |
| [docs/DOCUMENT_REGISTER.md](<DOCUMENT_REGISTER.md>) | 관리 안내 | docs 전체 파일의 역할·자료 구분·적용 한계와 누락 검사 | 목록 조사이며 모든 본문·외부 출처·실행 결과의 최신성 재검증은 아님 | [docs/README.md](<README.md>) |
| [docs/FEATURE_ADOPTION_RESEARCH.md](<FEATURE_ADOPTION_RESEARCH.md>) | 연구·제안 | 선별1차자료 기반 기능18개 도입 후보와 적용 조건 | 조사 당시 README/명세·일부 코드·소규모 실험. 전체 구현·외부 실행 검증이 아님 | [docs/README.md](<README.md>) |
| [docs/FEATURE_RESEARCH_SOURCES.json](<FEATURE_RESEARCH_SOURCES.json>) | 연구·검증 이력 | 18개 후보의 외부 원문·blob·로컬 소실험·참조 후보 목록 | 선별 조사 스냅샷이며 후보 URL 전체의 내용·권리·실행 검증이 아님 | [docs/FEATURE_ADOPTION_RESEARCH.md](<FEATURE_ADOPTION_RESEARCH.md>) |
| [docs/IMPROVEMENT_BACKLOG.json](<IMPROVEMENT_BACKLOG.json>) | 제안·관리 안내 | 통합 개선의 기준 데이터·525개 원본 대응·의존성·출처 hash | 구조 검사는 의미 통합/우선순위의 객관적 진실성을 보증하지 않음. A12 오탐 제외 유지 | [docs/IMPROVEMENT_BACKLOG.md](<IMPROVEMENT_BACKLOG.md>) |
| [docs/IMPROVEMENT_BACKLOG.md](<IMPROVEMENT_BACKLOG.md>) | 제안·관리 안내 | 전체 개선 88개 통합 적용 항목의 P0~P4·현행 범위·선행·완료 기준 | 기존 첫 구현·원본 조사를 보존한 적용 판단. 구현 승인·성능/배포 성공의 증거가 아님 | [docs/README.md](<README.md>) |
| [docs/IMPROVEMENT_CHECKLIST.md](<IMPROVEMENT_CHECKLIST.md>) | 제안·관리 안내 | 통합 개선 88개 항목의 우선순위별 실행 체크·수동 진행 기록 | 체크는 제안된 확장/정비의 완료 확인. 기존 제한 기능·문서 생성·배포/권한 승인을 완료로 확대하지 않음 | [docs/README.md](<README.md>) |
| [docs/INTEGRATED_IMPLEMENTATION_REGISTER.json](<INTEGRATED_IMPLEMENTATION_REGISTER.json>) | 연구·검증 이력 | 138개 항목의 원문 절/행·코드 출발점·절별 대응·평가 지표 | 절 단위 연결은 자연어 의미의 자동 완전성·현재 기능 실행 검증과 구분 | [docs/INTEGRATED_IMPLEMENTATION_REGISTER.md](<INTEGRATED_IMPLEMENTATION_REGISTER.md>) |
| [docs/INTEGRATED_IMPLEMENTATION_REGISTER.md](<INTEGRATED_IMPLEMENTATION_REGISTER.md>) | 연구·제안 | 통합 연구서 구현·기반·정책·검증·실험138개 항목과 코드 출발점 | 독립 신규 기능 수·외부 자료 재검증·장기 설계 구현 완료와 구분 | [docs/README.md](<README.md>) |
| [docs/READING_CURRENT_AND_HISTORY.md](<READING_CURRENT_AND_HISTORY.md>) | 관리 안내 | A07/A09/A10의 계약·연구·검증 이력 읽기 경계와 처분 | 원문 보존 및 범위별 정리. 전체 문장·외부 출처·모든 캡처 재검증이 아님 | [docs/README.md](<README.md>) |
| [docs/README.md](<README.md>) | 관리 안내 | 주요 문서의 역할·우선순위와 통합 원칙 | 전체 파일 목록은 이 대장, 현재 계약은 코드·루트 README와 대조 | [INDEX.md](<../INDEX.md>) |
| [docs/REMOTE_ACCESS.md](<REMOTE_ACCESS.md>) | 현재 기준 | 개인 휴대폰 조회 전용 중계·ngrok·운영 갱신 절차 | 로컬 비밀 설정과 실제 외부 인증 성공은 별도 확인 | [docs/README.md](<README.md>) |
| [docs/U011_VISUAL_REVIEW_2026-11-01.md](<U011_VISUAL_REVIEW_2026-11-01.md>) | 검증 이력 | 합성 데스크톱 12방 자동 검사와 직접 이미지 검토 | 정적 표본만 확인. 고정 golden·차이 이미지·전체 조합·실기기 미완료 | [docs/README.md](<README.md>) |
| [docs/YBH_Company_AI_Agent_Office_Research.md](<YBH_Company_AI_Agent_Office_Research.md>) | 연구 | 보존 원문: 공개 가상 사무실·수집 기술 참고자료 | 2026-10-28 조사 원문. 현재 프로젝트 대응은 웹 조사·통합 로드맵 우선 | [docs/README.md](<README.md>) |
| [docs/YBH_Company_Integrated_Research_2026-10-28.md](<YBH_Company_Integrated_Research_2026-10-28.md>) | 연구·제안 | 보존 원문: 관측·협업·인지·관계·자율 사회의 장기 기술 설계 | 실제 저장소 검사·모델 벤치마크·구현 검증 결과가 아님 | [docs/README.md](<README.md>) |
| [docs/YBH_Company_Pre10_Research_2026-10-28.md](<YBH_Company_Pre10_Research_2026-10-28.md>) | 연구·제안 | 보존 원문: 초기 기획·조사·레퍼런스의 이력 | 2026-10-20~21 전후 구상. 현재 구현 상태를 재검사한 결과가 아님 | [docs/README.md](<README.md>) |
| [docs/공간확장_작업분해_공동검토_GitHub_설계제안.md](<공간확장_작업분해_공동검토_GitHub_설계제안.md>) | 제안 | 공간 확장·작업 분해·공동 검토·GitHub 연동 제안 | 후속 첫 구현과 장기 자동화 제안을 분리. 전용 계약 우선 | [docs/README.md](<README.md>) |
| [docs/공개구현_비교_초기설계_조사.md](<공개구현_비교_초기설계_조사.md>) | 연구·제안 | 공개 구현 비교와 초기 제품·시각 설계 | 조사 당시 설명. 외부 실행·벤치마크 결과와 구분 | [docs/README.md](<README.md>) |
| [docs/관찰기_확정범위_Claude_휴대폰_로드맵.md](<관찰기_확정범위_Claude_휴대폰_로드맵.md>) | 현재 기준·검증 이력·제안 | 현행 계약 진입점과 초기 승인·Claude/휴대폰 제안 보존 | 초기 본문의 미구현·범위 설명은 당시 기록. 현재 계약은 CURRENT_CONTRACT와 코드로 구분 | [docs/README.md](<README.md>) |
| [docs/구현_검증이력_관찰한계.md](<구현_검증이력_관찰한계.md>) | 검증 이력 | 기능별 구현·회귀 검증·관측 한계의 누적 이력 | 과거 통과 기록은 현재 테스트·운영 상태의 증거가 아님 | [docs/README.md](<README.md>) |
| [docs/동물직원_미니어처사무실_디자인제안.md](<동물직원_미니어처사무실_디자인제안.md>) | 연구·제안 | 동물 캐릭터·가구·제작 순서의 개선 방향 | 당시 화면 진단이며 현재 DESIGN을 바꾸는 확정안이 아님 | [docs/README.md](<README.md>) |
| [docs/렌더링_실행관리_협업_구조조사.md](<렌더링_실행관리_협업_구조조사.md>) | 연구·제안 | 렌더러·맵·실행·worktree·협업의 초기 조사 | 제안 타입·일정·성능 예시를 현재 계약으로 사용하지 않음 | [docs/README.md](<README.md>) |
| [docs/미도입기능_우선순위_도입제안.md](<미도입기능_우선순위_도입제안.md>) | 제안·검증 이력 | 후속 10개 묶음의 우선순위와 도입 후 전용 문서 연결 | 1~10순위의 제한된 첫 구현과 원래 제안 전체를 구분 | [docs/README.md](<README.md>) |
| [docs/사무실_화면콘셉트_3종_모의데이터.html](<사무실_화면콘셉트_3종_모의데이터.html>) | 제안 | 시안·에셋 비교 갤러리 또는 모의 화면 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/README.md](<README.md>) |
| [docs/아이소메트릭_화면_공간_행동_기준.md](<아이소메트릭_화면_공간_행동_기준.md>) | 현재 기준·연구·제안 | 화면·방·활동 표현 원칙과 시각 레퍼런스 | 후속 배치·접점 문서가 세부 좌표와 가림을 대체할 수 있음 | [docs/README.md](<README.md>) |
| [docs/에이전트세션_가상사무실_웹조사_통합로드맵.md](<에이전트세션_가상사무실_웹조사_통합로드맵.md>) | 연구·제안 | 공개 구현·공식 수집 경로·현재 코드 대응과 단계별 도입 조건 | 2026-10-28 조사 근거. 외부 실행·후속 기능 완료와 구분 | [docs/README.md](<README.md>) |
| [docs/이벤트_복구_실행관리_설계제안.md](<이벤트_복구_실행관리_설계제안.md>) | 연구·제안 | 이벤트·복구·실행 관리의 초기 설계 | 전체 Task/Run/Approval/Scheduler가 현재 구현됐다는 뜻이 아님 | [docs/README.md](<README.md>) |
| [docs/참조저장소_자료_출처목록.md](<참조저장소_자료_출처목록.md>) | 연구·관리 안내 | 외부 저장소·게시물·공식 문서·시각 자료의 출처 진입점 | 자료 검토와 실제 코드·이미지 도입을 구분 | [docs/README.md](<README.md>) |
| [docs/추가후보_동물_20.txt](<추가후보_동물_20.txt>) | 제안 | 동물 직원 추가 후보 20종과 디자인 특징의 원문 목록 | 조사 당시 main 미추적 파일을 바이트 그대로 보존. 채택·제작 승인과 구분 | [docs/동물직원_미니어처사무실_디자인제안.md](<동물직원_미니어처사무실_디자인제안.md>) |

### docs/design

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/01-user-briefing-prompt.txt](<design/01-user-briefing-prompt.txt>) | 제안 | 01-user-briefing: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/01-user-briefing.png](<design/01-user-briefing.png>) | 제안 | 01-user-briefing.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/02-floor-layout-prompt.txt](<design/02-floor-layout-prompt.txt>) | 제안 | 02-floor-layout: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/02-floor-layout.png](<design/02-floor-layout.png>) | 제안 | 02-floor-layout.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/03-inspection-room-prompt.txt](<design/03-inspection-room-prompt.txt>) | 제안 | 03-inspection-room: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/03-inspection-room.png](<design/03-inspection-room.png>) | 제안 | 03-inspection-room.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/04-testing-room-prompt.txt](<design/04-testing-room-prompt.txt>) | 제안 | 04-testing-room: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/04-testing-room.png](<design/04-testing-room.png>) | 제안 | 04-testing-room.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/05-shared-review-room-prompt.txt](<design/05-shared-review-room-prompt.txt>) | 제안 | 05-shared-review-room: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/05-shared-review-room.png](<design/05-shared-review-room.png>) | 제안 | 05-shared-review-room.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/06-production-studio-prompt.txt](<design/06-production-studio-prompt.txt>) | 제안 | 06-production-studio: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/06-production-studio.png](<design/06-production-studio.png>) | 제안 | 06-production-studio.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/07-break-lounge-prompt.txt](<design/07-break-lounge-prompt.txt>) | 제안 | 07-break-lounge: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/07-break-lounge.png](<design/07-break-lounge.png>) | 제안 | 07-break-lounge.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/08-quota-waiting-lounge-prompt.txt](<design/08-quota-waiting-lounge-prompt.txt>) | 제안 | 08-quota-waiting-lounge: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/08-quota-waiting-lounge.png](<design/08-quota-waiting-lounge.png>) | 제안 | 08-quota-waiting-lounge.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/ASSETS.md](<design/ASSETS.md>) | 제안·검증 이력 | 첫 두 공간 정적 포즈·개별 가구 후보와 출처 | 원본 후보·배포 이미지·런타임 적용을 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/ASSET_GALLERY.html](<design/ASSET_GALLERY.html>) | 제안 | 시안·에셋 비교 갤러리 또는 모의 화면 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) | 검증 이력 | 고정 예시를 쓰는 소규모 Canvas 검증실 결과 | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/ATTENTION.md](<design/ATTENTION.md>) | 현재 기준·검증 이력 | 입력 요청·명시적 권한 Hook·실패 사건·기본-off 선택 알림 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) | 현재 기준·검증 이력 | 중앙 공동 공간·방·복도 연결과 조율·검증 기록 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/FILE_IDENTITY_LIMITS.md](<design/FILE_IDENTITY_LIMITS.md>) | 현재 기준·검증 안내 | U014 기본-off 물리 파일 ID·사건 binding·제한 기록상 겹침 advisory | 실제 쓰기 시간·충돌 인증·잠금·소유권·자동 중단 아님. 수동 선언/과거 복원과 분리 | [docs/design/README.md](<design/README.md>) |
| [docs/design/FLOOR_ASSETS.md](<design/FLOOR_ASSETS.md>) | 제안·검증 이력 | 연결형 플로어의 추가 원본 에셋 후보 13종 | 알파·이음매·배치 보정 전 후보. 앱 반영 완료와 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/FLOOR_ASSET_GALLERY.html](<design/FLOOR_ASSET_GALLERY.html>) | 제안 | 시안·에셋 비교 갤러리 또는 모의 화면 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/FULL_IMPLEMENTATION.md](<design/FULL_IMPLEMENTATION.md>) | 검증 이력 | 전체 디자인 구현 진행표와 결과 문서 연결 | 2026-10-25 진행 이력. FULL_OFFICE 이후 보완 문서 우선 | [docs/design/README.md](<design/README.md>) |
| [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) | 검증 이력 | 12개 공간·16종·대표 작업석·보행 첫 통합 결과 | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/README.md](<design/README.md>) |
| [docs/design/GITHUB_STATUS.md](<design/GITHUB_STATUS.md>) | 현재 기준·검증 이력 | 명시적 PR 검사/주석·파일 hash/HEAD blob·수동 검토와 diff 연결 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/HISTORY_HANDOFF.md](<design/HISTORY_HANDOFF.md>) | 현재 기준·검증 이력 | 과거 조회/인계·자료 버전/삭제 무효화·명시 보관 preview/apply·선택 native 정제 사본 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/HISTORY_REVIEW.md](<design/HISTORY_REVIEW.md>) | 현재 기준·검증 안내 | U021 고정 사본/논리 타임라인·7형식과 U022 조건부 도구 결과/UTC 밀도/물리 세대 언급 분석 | 실제 Office 과거 화면·도구 재실행·전체 상태/시계차 인증 아님. 표본/형식/취소·버전 무효화 한계 유지 | [docs/design/README.md](<design/README.md>) |
| [docs/design/HOOK_OBSERVER.md](<design/HOOK_OBSERVER.md>) | 현재 기준·검증 이력 | 선택적 Hooks 관찰·등록/복구·v1/v2 어댑터·값 없는 입력 진단 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/IMPLEMENTATION_PLAN.md](<design/IMPLEMENTATION_PLAN.md>) | 제안 | 디자인 반영·제작·도구 준비 계획 | 미구현 설명은 당시 계획. 후속 FULL_OFFICE 및 접점 문서와 대조 | [docs/design/README.md](<design/README.md>) |
| [docs/design/LAYOUT_EDITOR.md](<design/LAYOUT_EDITOR.md>) | 현재 기준·검증 이력 | 공통 방 배치 편집·접점 검증 도구 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) | 검증 이력 | 자료실·직원 4종의 첫 실제 화면 연결 결과 | 초기 단계 이력. 전체 공간·종별 후속 구현과 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/LOCAL_DOC_SEARCH.md](<design/LOCAL_DOC_SEARCH.md>) | 현재 기준·검증 안내 | U019 metadata CLI와 별도 본문 허용5문서·수동 노트·정제 History 로컬 검색/명시 원문 | 전체 홈/미허용 문서·비공개 추론·원격 공개 없음. 분류·상한/부분 범위와 실제 검색 품질 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/MEMORY_RETRIEVAL.md](<design/MEMORY_RETRIEVAL.md>) | 현재 기준·검증 이력 | 수동 기억 검색·출처 기반 규칙 제안 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) | 제안·검증 이력 | 모바일 초상·프레임·작업석 에셋과 초기 조합 검사 | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/README.md](<design/README.md>) |
| [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) | 현재 기준·검증 이력 | 착석·가림·자산 안정성·복도·카메라·합성 성능 보완 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/README.md](<design/README.md>) |
| [docs/design/NAVIGATION_HELP.md](<design/NAVIGATION_HELP.md>) | 현재 기준·검증 안내 | U015 카드 탐색·U017 전역 명령 팔레트/5동작·프로젝트/목록 찾기·초점 이동 | 자동 실행·원문 검색/조회 확장 아님. PC/터치 브라우저와 실제 IME·NVDA·실기기 수용 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/OBSERVATION_DATA_BOUNDARY.md](<design/OBSERVATION_DATA_BOUNDARY.md>) | 현재 기준·검증 안내 | 관찰·건강도·U015 문맥 DTO의 허용 필드·상한과 로컬·원격 직렬화 경계 | 전체 기존 snapshot 무누출·실제 런타임·운영 인증 보장 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/OBSERVER_HEALTH.md](<design/OBSERVER_HEALTH.md>) | 현재 기준·검증 안내 | U004 건강도·명시 snapshot doctor와 U001 선택파일 메타데이터 진단 | 설치/실행 결합·등록·생존·완료 인증 아님. 실환경 시계/지연 수용 후속 | [docs/design/README.md](<design/README.md>) |
| [docs/design/OWNED_EXECUTION.md](<design/OWNED_EXECUTION.md>) | 현재 기준·검증 이력 | 사용자 시작형 읽기 전용 단일 실행 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/PRIORITY_RELEASE.md](<design/PRIORITY_RELEASE.md>) | 현재 기준·검증 이력 | 출시·검증·작업 및 검토 생성·편집·삭제 보호 계약 | 절차와 실제 배포 결과는 구분. opt-in·실행 전 확인 유지 | [docs/design/README.md](<design/README.md>) |
| [docs/design/PROJECT_PINS.md](<design/PROJECT_PINS.md>) | 현재 기준·검증 안내 | U018 범위별 지속 핀/북마크·개인 이름/색·기록 checkout 구역 | origin/workspace/자료세대는 머신 인증 아님. 손상 저장 덮어쓰기·서버/장치 동기화 없음 | [docs/design/README.md](<design/README.md>) |
| [docs/design/README.md](<design/README.md>) | 관리 안내·제안 | 콘셉트 시안·프롬프트·출처 manifest의 통합 목록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/README.md](<README.md>) |
| [docs/design/REVIEW_MEETINGS.md](<design/REVIEW_MEETINGS.md>) | 현재 기준·검증 이력 | 두 역할·한 파일 버전의 자동 검토 실험 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/SESSION_CONTEXT.md](<design/SESSION_CONTEXT.md>) | 현재 기준·검증 안내 | U015 Codex·Claude 제한 기록 모델·브랜치의 수집/공개/작업대 표시 | 현재 실행 모델·Git 상태·비용 인증 아님. Work·실제 공급자/기기 미관측은 별도 표시 | [docs/design/README.md](<design/README.md>) |
| [docs/design/SESSION_RELATIONS.md](<design/SESSION_RELATIONS.md>) | 현재 기준·검증 안내 | U012 직접/제한 탐색과 받은 관계 최대5000개 전체 트리/cluster·색·검색 | 목록 밖 부모·중복/순환·공급자/프로젝트 경계 유지. 실제 팀·위임·수명·가용성 인증/전체 원본 조회 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/SESSION_TASK_LINKS.md](<design/SESSION_TASK_LINKS.md>) | 현재 기준·검증 안내 | U015 공통5영역/중앙 작업대·수동 담당/완료 카드·버전 확인 왕복 | 수동 카드·관측/Work·이력 조건 준비와 실제 작업·완료·권한 분리. 실기기·스크린리더 별도 미검증 | [docs/design/README.md](<design/README.md>) |
| [docs/design/SESSION_TIMES.md](<design/SESSION_TIMES.md>) | 현재 기준·검증 안내 | U015 PC·모바일 수신 시각 정보 구분 | 실제 작업 시간·시계 정확도·완료 인증 아님. Work 목록 시각과 턴 시작 대응 분리 | [docs/design/README.md](<design/README.md>) |
| [docs/design/STAFF_PROFILES.md](<design/STAFF_PROFILES.md>) | 현재 기준·검증 이력 | 직원 프로필·수동 프로젝트 노트 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/TASK_DEPENDENCIES.md](<design/TASK_DEPENDENCIES.md>) | 현재 기준·검증 안내 | U026 선행·파일/검토/검사·slot dry-run과 선택적 새 소유 실행 게이트 | 수동 완료·기록상 검사와 실제 업무 성공 분리. 자동 시작·기존 세션 제어·실기기 수용 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/THOUGHT_PROGRESS.md](<design/THOUGHT_PROGRESS.md>) | 현재 기준·검증 이력·제안 | 공개 생각·진행 요약의 허용 범위·구현 계획과 검증 | 비공개 분석 수집·완료 자동 판정·Work 내부 이벤트 지원과 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/TOOLCHAIN.md](<design/TOOLCHAIN.md>) | 현재 명시 계획·검증 이력 | design:check의 무실행 계획 안내와 2026-10-25 도구 설치·실행 이력 | 현재 checker는 plan-only. 과거 11항목9/2와 원문 보존, native/브라우저 현재 가용성·권리 미확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/TOOL_REQUEST_SUMMARY.md](<design/TOOL_REQUEST_SUMMARY.md>) | 현재 기준·검증 안내 | U015 PC·모바일 작업대의 수신 도구 요청 표식 구성 | 실제 동시 실행·전체 호출·직원 수·완료 판정 아님. 실기기 수용은 별도 미확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/USAGE_EVIDENCE.md](<design/USAGE_EVIDENCE.md>) | 현재 기준·검증 이력 | 로컬 사용량/한도·별도 기간 원장·사용자 버전 요율의 비용 시나리오 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) | 현재 기준·검증 이력 | 검증 전용 평면·서버실 다중 작업점·탭별 카메라 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/VISUAL_REGRESSION.md](<design/VISUAL_REGRESSION.md>) | 현재 기준·검증 안내 | 고정 Windows/Chromium 시각 캡처·수동 승인 immutable baseline·차이 비교와 합성 시연 | 합성 자료·직접 검토 범위와 환경 일치를 구분. 실제 업무/기기/권리 인증이나 자동 baseline 교체 없음 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-comparison-v1-prompt.txt](<design/animal-employees-comparison-v1-prompt.txt>) | 제안 | animal-employees-comparison-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-comparison-v1.png](<design/animal-employees-comparison-v1.png>) | 제안 | animal-employees-comparison-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-penguin-fox-wolf-tiger-v1-prompt.txt](<design/animal-employees-penguin-fox-wolf-tiger-v1-prompt.txt>) | 제안 | animal-employees-penguin-fox-wolf-tiger-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-penguin-fox-wolf-tiger-v1.png](<design/animal-employees-penguin-fox-wolf-tiger-v1.png>) | 제안 | animal-employees-penguin-fox-wolf-tiger-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-pig-hedgehog-otter-raccoon-dog-v1-prompt.txt](<design/animal-employees-pig-hedgehog-otter-raccoon-dog-v1-prompt.txt>) | 제안 | animal-employees-pig-hedgehog-otter-raccoon-dog-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-pig-hedgehog-otter-raccoon-dog-v1.png](<design/animal-employees-pig-hedgehog-otter-raccoon-dog-v1.png>) | 제안 | animal-employees-pig-hedgehog-otter-raccoon-dog-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-red-panda-hamster-deer-sheep-v1-prompt.txt](<design/animal-employees-red-panda-hamster-deer-sheep-v1-prompt.txt>) | 제안 | animal-employees-red-panda-hamster-deer-sheep-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/animal-employees-red-panda-hamster-deer-sheep-v1.png](<design/animal-employees-red-panda-hamster-deer-sheep-v1.png>) | 제안 | animal-employees-red-panda-hamster-deer-sheep-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/asset-lab-verification.json](<design/asset-lab-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (assets, cases, interactions, errors, checkedAt) | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) |
| [docs/design/asset-verification.json](<design/asset-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (verifiedSources, verifiedAssets, exports, atlasFrames, atlasPages) | 원본 후보·배포 이미지·런타임 적용을 구분 | [docs/design/ASSETS.md](<design/ASSETS.md>) |
| [docs/design/attention-verification.json](<design/attention-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checkedOn, scope, unitTests, build, browser) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/ATTENTION.md](<design/ATTENTION.md>) |
| [docs/design/development-room-concept-v1-prompt.txt](<design/development-room-concept-v1-prompt.txt>) | 제안 | development-room-concept-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/development-room-concept-v1.png](<design/development-room-concept-v1.png>) | 제안 | development-room-concept-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/floor-asset-verification.json](<design/floor-asset-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, assets, exports, passed, runtimeReady) | 알파·이음매·배치 보정 전 후보. 앱 반영 완료와 구분 | [docs/design/FLOOR_ASSETS.md](<design/FLOOR_ASSETS.md>) |
| [docs/design/full-art-verification.json](<design/full-art-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (version, assets, files, species, characterFrames) | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |
| [docs/design/full-office-verification.json](<design/full-office-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, issue, scope, tests, typecheck) | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |
| [docs/design/full-working-set.json](<design/full-working-set.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (scope, budgets, limits, includes, notMeasured) | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |
| [docs/design/github-verification.json](<design/github-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checkedOn, scope, unitTests, build, browser) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/GITHUB_STATUS.md](<design/GITHUB_STATUS.md>) |
| [docs/design/history-handoff-proof.json](<design/history-handoff-proof.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, issue, unitTests, build, browser) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/HISTORY_HANDOFF.md](<design/HISTORY_HANDOFF.md>) |
| [docs/design/hook-observer-proof.json](<design/hook-observer-proof.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, issue, installedRuntimeChecks, unitTests, build) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/HOOK_OBSERVER.md](<design/HOOK_OBSERVER.md>) |
| [docs/design/information-search-room-concept-v1-prompt.txt](<design/information-search-room-concept-v1-prompt.txt>) | 제안 | information-search-room-concept-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/information-search-room-concept-v1.png](<design/information-search-room-concept-v1.png>) | 제안 | information-search-room-concept-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/layout-editor-proof.json](<design/layout-editor-proof.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, issue, baselineMain, canonicalMigration, tests) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/LAYOUT_EDITOR.md](<design/LAYOUT_EDITOR.md>) |
| [docs/design/library-room-concept-v1-prompt.txt](<design/library-room-concept-v1-prompt.txt>) | 제안 | library-room-concept-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/library-room-concept-v1.png](<design/library-room-concept-v1.png>) | 제안 | library-room-concept-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/library-runtime-verification.json](<design/library-runtime-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, branch, automated, browser, actualCollectorSmoke) | 초기 단계 이력. 전체 공간·종별 후속 구현과 구분 | [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) |
| [docs/design/manifest.json](<design/manifest.json>) | 검증 이력 | 파일·참조·출처/선택 기록 (updated, count, images) | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/meeting-room-concept-v1-prompt.txt](<design/meeting-room-concept-v1-prompt.txt>) | 제안 | meeting-room-concept-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/meeting-room-concept-v1.png](<design/meeting-room-concept-v1.png>) | 제안 | meeting-room-concept-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/meeting-room-concept-v2-prompt.txt](<design/meeting-room-concept-v2-prompt.txt>) | 제안 | meeting-room-concept-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/meeting-room-concept-v2.png](<design/meeting-room-concept-v2.png>) | 제안 | meeting-room-concept-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/memory-evaluation.json](<design/memory-evaluation.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, method, fixtureCases, passed, total) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/MEMORY_RETRIEVAL.md](<design/MEMORY_RETRIEVAL.md>) |
| [docs/design/navigation-verification.json](<design/navigation-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (issue, date, tests, typecheck, build) | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/office-foundation-verification.json](<design/office-foundation-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, scope, automated, browser, regression) | 2026-10-25 진행 이력. FULL_OFFICE 이후 보완 문서 우선 | [docs/design/FULL_IMPLEMENTATION.md](<design/FULL_IMPLEMENTATION.md>) |
| [docs/design/owned-execution-proof.json](<design/owned-execution-proof.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, issue, baselineMain, runtime, live) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/OWNED_EXECUTION.md](<design/OWNED_EXECUTION.md>) |
| [docs/design/production-asset-verification.json](<design/production-asset-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (assets, characters, objects, frames, alpha) | 원본 후보·배포 이미지·런타임 적용을 구분 | [docs/design/ASSETS.md](<design/ASSETS.md>) |
| [docs/design/review-meeting-proof.json](<design/review-meeting-proof.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, state, roles, manualTaskState, conclusion) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/REVIEW_MEETINGS.md](<design/REVIEW_MEETINGS.md>) |
| [docs/design/runtime-asset-verification.json](<design/runtime-asset-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (assets, characters, libraryObjects, frames, alpha) | 초기 단계 이력. 전체 공간·종별 후속 구현과 구분 | [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) |
| [docs/design/server-room-concept-v1-prompt.txt](<design/server-room-concept-v1-prompt.txt>) | 제안 | server-room-concept-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/server-room-concept-v1.png](<design/server-room-concept-v1.png>) | 제안 | server-room-concept-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/staff-profiles-proof.json](<design/staff-profiles-proof.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, issue, unitTests, remoteTests, build) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/STAFF_PROFILES.md](<design/STAFF_PROFILES.md>) |
| [docs/design/toolchain-verification.json](<design/toolchain-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checkedAt, node, output, checks, errors) | 현재 checker는 plan-only. 과거 11항목9/2와 원문 보존, native/브라우저 현재 가용성·권리 미확인 | [docs/design/TOOLCHAIN.md](<design/TOOLCHAIN.md>) |

### docs/design/2026-10-23-room-concepts

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/2026-10-23-room-concepts/README.md](<design/2026-10-23-room-concepts/README.md>) | 제안·관리 안내 | 기존 공간 콘셉트 8종 제작 묶음의 보존 안내 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |

### docs/design/action-cycles

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) | 현재 기준·검증 이력 | 기물별 대기·열람·조작 및 반복 동작 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/action-cycles/verification.json](<design/action-cycles/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (synthetic, base, at, rooms, species) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |

### docs/design/action-cycles/clips

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/action-cycles/clips/bench.webm](<design/action-cycles/clips/bench.webm>) | 검증 이력 | bench.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/clips/board.webm](<design/action-cycles/clips/board.webm>) | 검증 이력 | board.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/clips/coffee.webm](<design/action-cycles/clips/coffee.webm>) | 검증 이력 | coffee.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/clips/monitor.webm](<design/action-cycles/clips/monitor.webm>) | 검증 이력 | monitor.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/clips/rack.webm](<design/action-cycles/clips/rack.webm>) | 검증 이력 | rack.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/clips/search.webm](<design/action-cycles/clips/search.webm>) | 검증 이력 | search.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/clips/shelf.webm](<design/action-cycles/clips/shelf.webm>) | 검증 이력 | shelf.webm: 동작 검증 영상 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |

### docs/design/action-cycles/rooms

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/action-cycles/rooms/editing.png](<design/action-cycles/rooms/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/executing.png](<design/action-cycles/rooms/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/input.png](<design/action-cycles/rooms/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/lounge.png](<design/action-cycles/rooms/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/meeting.png](<design/action-cycles/rooms/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/planning.png](<design/action-cycles/rooms/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/production.png](<design/action-cycles/rooms/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/quota.png](<design/action-cycles/rooms/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/reading.png](<design/action-cycles/rooms/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/review.png](<design/action-cycles/rooms/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/searching.png](<design/action-cycles/rooms/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |
| [docs/design/action-cycles/rooms/testing.png](<design/action-cycles/rooms/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/action-cycles/README.md](<design/action-cycles/README.md>) |

### docs/design/close-reach

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/close-reach/README.md](<design/close-reach/README.md>) | 현재 기준·검증 이력 | 가까운 작업 위치·고정 길이 팔·팔꿈치 경로 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/README.md](<design/README.md>) |
| [docs/design/close-reach/verification.json](<design/close-reach/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (synthetic, base, at, rooms, species) | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |

### docs/design/close-reach/after

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/close-reach/after/bench.png](<design/close-reach/after/bench.png>) | 검증 이력 | bench.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/after/board.png](<design/close-reach/after/board.png>) | 검증 이력 | board.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/after/coffee.png](<design/close-reach/after/coffee.png>) | 검증 이력 | coffee.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/after/monitor.png](<design/close-reach/after/monitor.png>) | 검증 이력 | monitor.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/after/rack.png](<design/close-reach/after/rack.png>) | 검증 이력 | rack.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/after/search.png](<design/close-reach/after/search.png>) | 검증 이력 | search.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/after/shelf.png](<design/close-reach/after/shelf.png>) | 검증 이력 | shelf.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |

### docs/design/close-reach/before

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/close-reach/before/bench.png](<design/close-reach/before/bench.png>) | 검증 이력 | bench.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/before/board.png](<design/close-reach/before/board.png>) | 검증 이력 | board.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/before/coffee.png](<design/close-reach/before/coffee.png>) | 검증 이력 | coffee.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/before/monitor.png](<design/close-reach/before/monitor.png>) | 검증 이력 | monitor.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/before/rack.png](<design/close-reach/before/rack.png>) | 검증 이력 | rack.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/before/search.png](<design/close-reach/before/search.png>) | 검증 이력 | search.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |
| [docs/design/close-reach/before/shelf.png](<design/close-reach/before/shelf.png>) | 검증 이력 | shelf.png: 구현·회귀 비교 캡처 | 팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용 | [docs/design/close-reach/README.md](<design/close-reach/README.md>) |

### docs/design/connected-floor

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/connected-floor/central-desktop.png](<design/connected-floor/central-desktop.png>) | 검증 이력 | central-desktop.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |
| [docs/design/connected-floor/empty-mobile.png](<design/connected-floor/empty-mobile.png>) | 검증 이력 | empty-mobile.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |
| [docs/design/connected-floor/library-desktop.png](<design/connected-floor/library-desktop.png>) | 검증 이력 | library-desktop.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |
| [docs/design/connected-floor/overview-desktop.png](<design/connected-floor/overview-desktop.png>) | 검증 이력 | overview-desktop.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |
| [docs/design/connected-floor/overview-mobile.png](<design/connected-floor/overview-mobile.png>) | 검증 이력 | overview-mobile.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |
| [docs/design/connected-floor/result.json](<design/connected-floor/result.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, scope, coordination, tests, artwork) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |
| [docs/design/connected-floor/server-desktop.png](<design/connected-floor/server-desktop.png>) | 검증 이력 | server-desktop.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/CONNECTED_FLOOR.md](<design/CONNECTED_FLOOR.md>) |

### docs/design/contact-poses

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) | 현재 기준·검증 이력 | 착석·종별 체형·손목과 도구 접점 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/README.md](<design/README.md>) |
| [docs/design/contact-poses/verification.json](<design/contact-poses/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (synthetic, base, capturedAt, rooms, species) | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |

### docs/design/contact-poses/rooms

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/contact-poses/rooms/editing.png](<design/contact-poses/rooms/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/executing.png](<design/contact-poses/rooms/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/input.png](<design/contact-poses/rooms/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/lounge.png](<design/contact-poses/rooms/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/meeting.png](<design/contact-poses/rooms/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/planning.png](<design/contact-poses/rooms/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/production.png](<design/contact-poses/rooms/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/quota.png](<design/contact-poses/rooms/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/reading.png](<design/contact-poses/rooms/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/review.png](<design/contact-poses/rooms/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/searching.png](<design/contact-poses/rooms/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |
| [docs/design/contact-poses/rooms/testing.png](<design/contact-poses/rooms/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조 | [docs/design/contact-poses/README.md](<design/contact-poses/README.md>) |

### docs/design/contact-surfaces

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) | 현재 기준·검증 이력 | 실제 표면 접촉·키오스크 접근·손과 소품 가림 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/README.md](<design/README.md>) |
| [docs/design/contact-surfaces/verification-summary.json](<design/contact-surfaces/verification-summary.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (synthetic, desktop, mobile, tests, assets) | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |

### docs/design/contact-surfaces/after

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/contact-surfaces/after/board.png](<design/contact-surfaces/after/board.png>) | 검증 이력 | board.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |
| [docs/design/contact-surfaces/after/coffee.png](<design/contact-surfaces/after/coffee.png>) | 검증 이력 | coffee.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |
| [docs/design/contact-surfaces/after/desk-draw.png](<design/contact-surfaces/after/desk-draw.png>) | 검증 이력 | desk-draw.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |
| [docs/design/contact-surfaces/after/desk-read.png](<design/contact-surfaces/after/desk-read.png>) | 검증 이력 | desk-read.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |
| [docs/design/contact-surfaces/after/desk-type.png](<design/contact-surfaces/after/desk-type.png>) | 검증 이력 | desk-type.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |
| [docs/design/contact-surfaces/after/search.png](<design/contact-surfaces/after/search.png>) | 검증 이력 | search.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |
| [docs/design/contact-surfaces/after/shelf.png](<design/contact-surfaces/after/shelf.png>) | 검증 이력 | shelf.png: 구현·회귀 비교 캡처 | 2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지 | [docs/design/contact-surfaces/README.md](<design/contact-surfaces/README.md>) |

### docs/design/details/01-library

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) | 제안·검증 이력 | 01-library: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/01-library/a-empty-v1-prompt.txt](<design/details/01-library/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/a-empty-v1.png](<design/details/01-library/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/b-furniture-v1-prompt.txt](<design/details/01-library/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/b-furniture-v1.png](<design/details/01-library/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/b-furniture-v2-prompt.txt](<design/details/01-library/b-furniture-v2-prompt.txt>) | 제안 | b-furniture-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/b-furniture-v2.png](<design/details/01-library/b-furniture-v2.png>) | 제안 | b-furniture-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/b-furniture-v3-prompt.txt](<design/details/01-library/b-furniture-v3-prompt.txt>) | 제안 | b-furniture-v3: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/b-furniture-v3.png](<design/details/01-library/b-furniture-v3.png>) | 제안 | b-furniture-v3.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/c-interaction-v1-prompt.txt](<design/details/01-library/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/c-interaction-v1.png](<design/details/01-library/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/c-interaction-v2-prompt.txt](<design/details/01-library/c-interaction-v2-prompt.txt>) | 제안 | c-interaction-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/c-interaction-v2.png](<design/details/01-library/c-interaction-v2.png>) | 제안 | c-interaction-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/d-state-occlusion-v1-prompt.txt](<design/details/01-library/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/d-state-occlusion-v1.png](<design/details/01-library/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/d-state-occlusion-v2-prompt.txt](<design/details/01-library/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/d-state-occlusion-v2.png](<design/details/01-library/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/d-state-occlusion-v3-prompt.txt](<design/details/01-library/d-state-occlusion-v3-prompt.txt>) | 제안 | d-state-occlusion-v3: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |
| [docs/design/details/01-library/d-state-occlusion-v3.png](<design/details/01-library/d-state-occlusion-v3.png>) | 제안 | d-state-occlusion-v3.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/01-library/README.md](<design/details/01-library/README.md>) |

### docs/design/details/02-development

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) | 제안·검증 이력 | 02-development: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/02-development/a-empty-v1-prompt.txt](<design/details/02-development/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/a-empty-v1.png](<design/details/02-development/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/b-furniture-v1-prompt.txt](<design/details/02-development/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/b-furniture-v1.png](<design/details/02-development/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/c-interaction-v1-prompt.txt](<design/details/02-development/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/c-interaction-v1.png](<design/details/02-development/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/d-state-occlusion-v1-prompt.txt](<design/details/02-development/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |
| [docs/design/details/02-development/d-state-occlusion-v1.png](<design/details/02-development/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/02-development/README.md](<design/details/02-development/README.md>) |

### docs/design/details/03-user-briefing

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) | 제안·검증 이력 | 03-user-briefing: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/03-user-briefing/a-empty-v1-prompt.txt](<design/details/03-user-briefing/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/a-empty-v1.png](<design/details/03-user-briefing/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/b-furniture-v1-prompt.txt](<design/details/03-user-briefing/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/b-furniture-v1.png](<design/details/03-user-briefing/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/c-interaction-v1-prompt.txt](<design/details/03-user-briefing/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/c-interaction-v1.png](<design/details/03-user-briefing/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/c-interaction-v2-prompt.txt](<design/details/03-user-briefing/c-interaction-v2-prompt.txt>) | 제안 | c-interaction-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/c-interaction-v2.png](<design/details/03-user-briefing/c-interaction-v2.png>) | 제안 | c-interaction-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/d-state-occlusion-v1-prompt.txt](<design/details/03-user-briefing/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/d-state-occlusion-v1.png](<design/details/03-user-briefing/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/d-state-occlusion-v2-prompt.txt](<design/details/03-user-briefing/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |
| [docs/design/details/03-user-briefing/d-state-occlusion-v2.png](<design/details/03-user-briefing/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/03-user-briefing/README.md](<design/details/03-user-briefing/README.md>) |

### docs/design/details/04-planning-room

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) | 제안·검증 이력 | 04-planning-room: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/04-planning-room/a-empty-v1-prompt.txt](<design/details/04-planning-room/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/a-empty-v1.png](<design/details/04-planning-room/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/b-furniture-v1-prompt.txt](<design/details/04-planning-room/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/b-furniture-v1.png](<design/details/04-planning-room/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/c-interaction-v1-prompt.txt](<design/details/04-planning-room/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/c-interaction-v1.png](<design/details/04-planning-room/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/d-state-occlusion-v1-prompt.txt](<design/details/04-planning-room/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |
| [docs/design/details/04-planning-room/d-state-occlusion-v1.png](<design/details/04-planning-room/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/04-planning-room/README.md](<design/details/04-planning-room/README.md>) |

### docs/design/details/05-information-search

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) | 제안·검증 이력 | 05-information-search: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/05-information-search/a-empty-v1-prompt.txt](<design/details/05-information-search/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/a-empty-v1.png](<design/details/05-information-search/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/b-furniture-v1-prompt.txt](<design/details/05-information-search/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/b-furniture-v1.png](<design/details/05-information-search/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/c-interaction-v1-prompt.txt](<design/details/05-information-search/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/c-interaction-v1.png](<design/details/05-information-search/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/c-interaction-v2-prompt.txt](<design/details/05-information-search/c-interaction-v2-prompt.txt>) | 제안 | c-interaction-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/c-interaction-v2.png](<design/details/05-information-search/c-interaction-v2.png>) | 제안 | c-interaction-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/d-state-occlusion-v1-prompt.txt](<design/details/05-information-search/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/d-state-occlusion-v1.png](<design/details/05-information-search/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/d-state-occlusion-v2-prompt.txt](<design/details/05-information-search/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |
| [docs/design/details/05-information-search/d-state-occlusion-v2.png](<design/details/05-information-search/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/05-information-search/README.md](<design/details/05-information-search/README.md>) |

### docs/design/details/06-server-room

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) | 제안·검증 이력 | 06-server-room: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/06-server-room/a-empty-v1-prompt.txt](<design/details/06-server-room/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/a-empty-v1.png](<design/details/06-server-room/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/b-furniture-v1-prompt.txt](<design/details/06-server-room/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/b-furniture-v1.png](<design/details/06-server-room/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/c-interaction-v1-prompt.txt](<design/details/06-server-room/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/c-interaction-v1.png](<design/details/06-server-room/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/d-state-occlusion-v1-prompt.txt](<design/details/06-server-room/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |
| [docs/design/details/06-server-room/d-state-occlusion-v1.png](<design/details/06-server-room/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/06-server-room/README.md](<design/details/06-server-room/README.md>) |

### docs/design/details/07-inspection-room

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) | 제안·검증 이력 | 07-inspection-room: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/07-inspection-room/a-empty-v1-prompt.txt](<design/details/07-inspection-room/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/a-empty-v1.png](<design/details/07-inspection-room/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/b-furniture-v1-prompt.txt](<design/details/07-inspection-room/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/b-furniture-v1.png](<design/details/07-inspection-room/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/c-interaction-v1-prompt.txt](<design/details/07-inspection-room/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/c-interaction-v1.png](<design/details/07-inspection-room/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/d-state-occlusion-v1-prompt.txt](<design/details/07-inspection-room/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/d-state-occlusion-v1.png](<design/details/07-inspection-room/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/d-state-occlusion-v2-prompt.txt](<design/details/07-inspection-room/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/d-state-occlusion-v2.png](<design/details/07-inspection-room/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/d-state-occlusion-v3-prompt.txt](<design/details/07-inspection-room/d-state-occlusion-v3-prompt.txt>) | 제안 | d-state-occlusion-v3: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |
| [docs/design/details/07-inspection-room/d-state-occlusion-v3.png](<design/details/07-inspection-room/d-state-occlusion-v3.png>) | 제안 | d-state-occlusion-v3.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/07-inspection-room/README.md](<design/details/07-inspection-room/README.md>) |

### docs/design/details/08-testing-room

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) | 제안·검증 이력 | 08-testing-room: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/08-testing-room/a-empty-v1-prompt.txt](<design/details/08-testing-room/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/a-empty-v1.png](<design/details/08-testing-room/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/b-furniture-v1-prompt.txt](<design/details/08-testing-room/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/b-furniture-v1.png](<design/details/08-testing-room/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/c-interaction-v1-prompt.txt](<design/details/08-testing-room/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/c-interaction-v1.png](<design/details/08-testing-room/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/d-state-occlusion-v1-prompt.txt](<design/details/08-testing-room/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/d-state-occlusion-v1.png](<design/details/08-testing-room/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/d-state-occlusion-v2-prompt.txt](<design/details/08-testing-room/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |
| [docs/design/details/08-testing-room/d-state-occlusion-v2.png](<design/details/08-testing-room/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/08-testing-room/README.md](<design/details/08-testing-room/README.md>) |

### docs/design/details/09-shared-review

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) | 제안·검증 이력 | 09-shared-review: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/09-shared-review/a-empty-v1-prompt.txt](<design/details/09-shared-review/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/a-empty-v1.png](<design/details/09-shared-review/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/b-furniture-v1-prompt.txt](<design/details/09-shared-review/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/b-furniture-v1.png](<design/details/09-shared-review/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/c-interaction-v1-prompt.txt](<design/details/09-shared-review/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/c-interaction-v1.png](<design/details/09-shared-review/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/c-interaction-v2-prompt.txt](<design/details/09-shared-review/c-interaction-v2-prompt.txt>) | 제안 | c-interaction-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/c-interaction-v2.png](<design/details/09-shared-review/c-interaction-v2.png>) | 제안 | c-interaction-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/d-state-occlusion-v1-prompt.txt](<design/details/09-shared-review/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/d-state-occlusion-v1.png](<design/details/09-shared-review/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/d-state-occlusion-v2-prompt.txt](<design/details/09-shared-review/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |
| [docs/design/details/09-shared-review/d-state-occlusion-v2.png](<design/details/09-shared-review/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/09-shared-review/README.md](<design/details/09-shared-review/README.md>) |

### docs/design/details/10-production-studio

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) | 제안·검증 이력 | 10-production-studio: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/10-production-studio/a-empty-v1-prompt.txt](<design/details/10-production-studio/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/a-empty-v1.png](<design/details/10-production-studio/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/b-furniture-v1-prompt.txt](<design/details/10-production-studio/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/b-furniture-v1.png](<design/details/10-production-studio/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/c-interaction-v1-prompt.txt](<design/details/10-production-studio/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/c-interaction-v1.png](<design/details/10-production-studio/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/d-state-occlusion-v1-prompt.txt](<design/details/10-production-studio/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |
| [docs/design/details/10-production-studio/d-state-occlusion-v1.png](<design/details/10-production-studio/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/10-production-studio/README.md](<design/details/10-production-studio/README.md>) |

### docs/design/details/11-break-lounge

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) | 제안·검증 이력 | 11-break-lounge: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/11-break-lounge/a-empty-v1-prompt.txt](<design/details/11-break-lounge/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/a-empty-v1.png](<design/details/11-break-lounge/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/b-furniture-v1-prompt.txt](<design/details/11-break-lounge/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/b-furniture-v1.png](<design/details/11-break-lounge/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/c-interaction-v1-prompt.txt](<design/details/11-break-lounge/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/c-interaction-v1.png](<design/details/11-break-lounge/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/d-state-occlusion-v1-prompt.txt](<design/details/11-break-lounge/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |
| [docs/design/details/11-break-lounge/d-state-occlusion-v1.png](<design/details/11-break-lounge/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/11-break-lounge/README.md](<design/details/11-break-lounge/README.md>) |

### docs/design/details/12-quota-waiting

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) | 제안·검증 이력 | 12-quota-waiting: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/12-quota-waiting/a-empty-v1-prompt.txt](<design/details/12-quota-waiting/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/a-empty-v1.png](<design/details/12-quota-waiting/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/b-furniture-v1-prompt.txt](<design/details/12-quota-waiting/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/b-furniture-v1.png](<design/details/12-quota-waiting/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/c-interaction-v1-prompt.txt](<design/details/12-quota-waiting/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/c-interaction-v1.png](<design/details/12-quota-waiting/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/d-state-occlusion-v1-prompt.txt](<design/details/12-quota-waiting/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/d-state-occlusion-v1.png](<design/details/12-quota-waiting/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/d-state-occlusion-v2-prompt.txt](<design/details/12-quota-waiting/d-state-occlusion-v2-prompt.txt>) | 제안 | d-state-occlusion-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |
| [docs/design/details/12-quota-waiting/d-state-occlusion-v2.png](<design/details/12-quota-waiting/d-state-occlusion-v2.png>) | 제안 | d-state-occlusion-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/12-quota-waiting/README.md](<design/details/12-quota-waiting/README.md>) |

### docs/design/details/13-floor-layout

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) | 제안·검증 이력 | 13-floor-layout: 상세 시안 선택·차이·시각 검토 기록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/13-floor-layout/a-empty-v1-prompt.txt](<design/details/13-floor-layout/a-empty-v1-prompt.txt>) | 제안 | a-empty-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/a-empty-v1.png](<design/details/13-floor-layout/a-empty-v1.png>) | 제안 | a-empty-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/b-furniture-v1-prompt.txt](<design/details/13-floor-layout/b-furniture-v1-prompt.txt>) | 제안 | b-furniture-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/b-furniture-v1.png](<design/details/13-floor-layout/b-furniture-v1.png>) | 제안 | b-furniture-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/c-interaction-v1-prompt.txt](<design/details/13-floor-layout/c-interaction-v1-prompt.txt>) | 제안 | c-interaction-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/c-interaction-v1.png](<design/details/13-floor-layout/c-interaction-v1.png>) | 제안 | c-interaction-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/c-interaction-v2-prompt.txt](<design/details/13-floor-layout/c-interaction-v2-prompt.txt>) | 제안 | c-interaction-v2: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/c-interaction-v2.png](<design/details/13-floor-layout/c-interaction-v2.png>) | 제안 | c-interaction-v2.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/d-state-occlusion-v1-prompt.txt](<design/details/13-floor-layout/d-state-occlusion-v1-prompt.txt>) | 제안 | d-state-occlusion-v1: 이미지 생성·편집 프롬프트 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |
| [docs/design/details/13-floor-layout/d-state-occlusion-v1.png](<design/details/13-floor-layout/d-state-occlusion-v1.png>) | 제안 | d-state-occlusion-v1.png: 디자인 생성 시안·수정 버전 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/13-floor-layout/README.md](<design/details/13-floor-layout/README.md>) |

### docs/design/details

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/details/COMMON.md](<design/details/COMMON.md>) | 제안 | 상세 시안 제작 범위·공통 비율·상태 표현 기준 | 해당 시안 제작 기준. 실제 치수·CSS 크기·앱 계약으로 확정하지 않음 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/OBJECTIVE.txt](<design/details/OBJECTIVE.txt>) | 제안 | 상세 시안 제작 요청·승인 목표 원문 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/README.md](<design/details/README.md>) | 제안·관리 안내 | 상세 시안 52개 선택본과 수정 전 16개의 목록 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/details/VERIFICATION.md](<design/details/VERIFICATION.md>) | 검증 이력 | 상세 시안 목표·파일·참조·선택본의 완료 검토 | 시안 파일 검토와 실제 앱의 충돌·동작 검증은 별도 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/manifest.json](<design/details/manifest.json>) | 검증 이력 | 파일·참조·출처/선택 기록 (expected, artifacts, finalCount) | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/plan.json](<design/details/plan.json>) | 제안 | 시안 배치·제작 계획 데이터 (expectedImages, rooms, commonPrompt) | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |
| [docs/design/details/verification.json](<design/details/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (selectedCount, expectedCount, roomCount, allVersions, decodedPngCount) | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/details/README.md](<design/details/README.md>) |

### docs/design/foundation

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/foundation/desktop.png](<design/foundation/desktop.png>) | 검증 이력 | desktop.png: 구현·회귀 비교 캡처 | 2026-10-25 진행 이력. FULL_OFFICE 이후 보완 문서 우선 | [docs/design/FULL_IMPLEMENTATION.md](<design/FULL_IMPLEMENTATION.md>) |
| [docs/design/foundation/floor.png](<design/foundation/floor.png>) | 검증 이력 | floor.png: 구현·회귀 비교 캡처 | 2026-10-25 진행 이력. FULL_OFFICE 이후 보완 문서 우선 | [docs/design/FULL_IMPLEMENTATION.md](<design/FULL_IMPLEMENTATION.md>) |
| [docs/design/foundation/mobile.png](<design/foundation/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | 2026-10-25 진행 이력. FULL_OFFICE 이후 보완 문서 우선 | [docs/design/FULL_IMPLEMENTATION.md](<design/FULL_IMPLEMENTATION.md>) |

### docs/design/full

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/full/desktop.png](<design/full/desktop.png>) | 검증 이력 | desktop.png: 구현·회귀 비교 캡처 | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |
| [docs/design/full/mobile.png](<design/full/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |
| [docs/design/full/rooms.png](<design/full/rooms.png>) | 검증 이력 | rooms.png: 구현·회귀 비교 캡처 | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |
| [docs/design/full/species.png](<design/full/species.png>) | 검증 이력 | species.png: 구현·회귀 비교 캡처 | NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체 | [docs/design/FULL_OFFICE.md](<design/FULL_OFFICE.md>) |

### docs/design/interactions

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/interactions/README.md](<design/interactions/README.md>) | 현재 기준·검증 이력 | 착석·기물 접점·접근과 이석의 초기 보완 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/README.md](<design/README.md>) |
| [docs/design/interactions/REVIEW.md](<design/interactions/REVIEW.md>) | 검증 이력 | interactions/REVIEW.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/contacts.html](<design/interactions/contacts.html>) | 검증 이력 | 구현 화면·접점 비교 갤러리 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/desktop-room.png](<design/interactions/desktop-room.png>) | 검증 이력 | desktop-room.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/desktop-room.png.json](<design/interactions/desktop-room.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/desktop.png](<design/interactions/desktop.png>) | 검증 이력 | desktop.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/desktop.png.json](<design/interactions/desktop.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/loading.json](<design/interactions/loading.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (sampleFrames, loadingFrames, seatCountStable, standingFallback, regression) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/mobile-room.png](<design/interactions/mobile-room.png>) | 검증 이력 | mobile-room.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/mobile-room.png.json](<design/interactions/mobile-room.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/mobile.png](<design/interactions/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/mobile.png.json](<design/interactions/mobile.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/regression.json](<design/interactions/regression.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (serverActors, seated, rackWorkers, stations, verificationActors) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-1.png](<design/interactions/species-group-1.png>) | 검증 이력 | species-group-1.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-1.png.json](<design/interactions/species-group-1.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-2.png](<design/interactions/species-group-2.png>) | 검증 이력 | species-group-2.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-2.png.json](<design/interactions/species-group-2.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-3.png](<design/interactions/species-group-3.png>) | 검증 이력 | species-group-3.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-3.png.json](<design/interactions/species-group-3.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-4.png](<design/interactions/species-group-4.png>) | 검증 이력 | species-group-4.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species-group-4.png.json](<design/interactions/species-group-4.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/tool-gap.png](<design/interactions/tool-gap.png>) | 검증 이력 | tool-gap.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/tool-gap.png.json](<design/interactions/tool-gap.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/transition-worst.json](<design/interactions/transition-worst.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (distance, elapsed, from, to) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/transition.json](<design/interactions/transition.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (samples, maxGroundStep, stages, start, end) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/verification.json](<design/interactions/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (cases, contacts, transition, mobileOverflow, browserErrors) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |

### docs/design/interactions/rooms

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/interactions/rooms/editing.png](<design/interactions/rooms/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/editing.png.json](<design/interactions/rooms/editing.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/executing.png](<design/interactions/rooms/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/executing.png.json](<design/interactions/rooms/executing.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/input.png](<design/interactions/rooms/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/input.png.json](<design/interactions/rooms/input.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/lounge.png](<design/interactions/rooms/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/lounge.png.json](<design/interactions/rooms/lounge.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/meeting.png](<design/interactions/rooms/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/meeting.png.json](<design/interactions/rooms/meeting.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/planning.png](<design/interactions/rooms/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/planning.png.json](<design/interactions/rooms/planning.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/production.png](<design/interactions/rooms/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/production.png.json](<design/interactions/rooms/production.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/quota.png](<design/interactions/rooms/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/quota.png.json](<design/interactions/rooms/quota.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/reading.png](<design/interactions/rooms/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/reading.png.json](<design/interactions/rooms/reading.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/review.png](<design/interactions/rooms/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/review.png.json](<design/interactions/rooms/review.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/searching.png](<design/interactions/rooms/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/searching.png.json](<design/interactions/rooms/searching.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/testing.png](<design/interactions/rooms/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/rooms/testing.png.json](<design/interactions/rooms/testing.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |

### docs/design/interactions/species

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/interactions/species/editing-bear.png](<design/interactions/species/editing-bear.png>) | 검증 이력 | editing-bear.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-bear.png.json](<design/interactions/species/editing-bear.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-cat.png](<design/interactions/species/editing-cat.png>) | 검증 이력 | editing-cat.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-cat.png.json](<design/interactions/species/editing-cat.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-deer.png](<design/interactions/species/editing-deer.png>) | 검증 이력 | editing-deer.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-deer.png.json](<design/interactions/species/editing-deer.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-dog.png](<design/interactions/species/editing-dog.png>) | 검증 이력 | editing-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-dog.png.json](<design/interactions/species/editing-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-fox.png](<design/interactions/species/editing-fox.png>) | 검증 이력 | editing-fox.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-fox.png.json](<design/interactions/species/editing-fox.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-hamster.png](<design/interactions/species/editing-hamster.png>) | 검증 이력 | editing-hamster.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-hamster.png.json](<design/interactions/species/editing-hamster.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-hedgehog.png](<design/interactions/species/editing-hedgehog.png>) | 검증 이력 | editing-hedgehog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-hedgehog.png.json](<design/interactions/species/editing-hedgehog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-otter.png](<design/interactions/species/editing-otter.png>) | 검증 이력 | editing-otter.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-otter.png.json](<design/interactions/species/editing-otter.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-penguin.png](<design/interactions/species/editing-penguin.png>) | 검증 이력 | editing-penguin.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-penguin.png.json](<design/interactions/species/editing-penguin.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-pig.png](<design/interactions/species/editing-pig.png>) | 검증 이력 | editing-pig.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-pig.png.json](<design/interactions/species/editing-pig.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-rabbit.png](<design/interactions/species/editing-rabbit.png>) | 검증 이력 | editing-rabbit.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-rabbit.png.json](<design/interactions/species/editing-rabbit.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-raccoon-dog.png](<design/interactions/species/editing-raccoon-dog.png>) | 검증 이력 | editing-raccoon-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-raccoon-dog.png.json](<design/interactions/species/editing-raccoon-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-red-panda.png](<design/interactions/species/editing-red-panda.png>) | 검증 이력 | editing-red-panda.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-red-panda.png.json](<design/interactions/species/editing-red-panda.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-sheep.png](<design/interactions/species/editing-sheep.png>) | 검증 이력 | editing-sheep.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-sheep.png.json](<design/interactions/species/editing-sheep.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-tiger.png](<design/interactions/species/editing-tiger.png>) | 검증 이력 | editing-tiger.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-tiger.png.json](<design/interactions/species/editing-tiger.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-wolf.png](<design/interactions/species/editing-wolf.png>) | 검증 이력 | editing-wolf.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/editing-wolf.png.json](<design/interactions/species/editing-wolf.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-bear.png](<design/interactions/species/lounge-bear.png>) | 검증 이력 | lounge-bear.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-bear.png.json](<design/interactions/species/lounge-bear.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-cat.png](<design/interactions/species/lounge-cat.png>) | 검증 이력 | lounge-cat.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-cat.png.json](<design/interactions/species/lounge-cat.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-deer.png](<design/interactions/species/lounge-deer.png>) | 검증 이력 | lounge-deer.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-deer.png.json](<design/interactions/species/lounge-deer.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-dog.png](<design/interactions/species/lounge-dog.png>) | 검증 이력 | lounge-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-dog.png.json](<design/interactions/species/lounge-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-fox.png](<design/interactions/species/lounge-fox.png>) | 검증 이력 | lounge-fox.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-fox.png.json](<design/interactions/species/lounge-fox.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-hamster.png](<design/interactions/species/lounge-hamster.png>) | 검증 이력 | lounge-hamster.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-hamster.png.json](<design/interactions/species/lounge-hamster.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-hedgehog.png](<design/interactions/species/lounge-hedgehog.png>) | 검증 이력 | lounge-hedgehog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-hedgehog.png.json](<design/interactions/species/lounge-hedgehog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-otter.png](<design/interactions/species/lounge-otter.png>) | 검증 이력 | lounge-otter.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-otter.png.json](<design/interactions/species/lounge-otter.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-penguin.png](<design/interactions/species/lounge-penguin.png>) | 검증 이력 | lounge-penguin.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-penguin.png.json](<design/interactions/species/lounge-penguin.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-pig.png](<design/interactions/species/lounge-pig.png>) | 검증 이력 | lounge-pig.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-pig.png.json](<design/interactions/species/lounge-pig.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-rabbit.png](<design/interactions/species/lounge-rabbit.png>) | 검증 이력 | lounge-rabbit.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-rabbit.png.json](<design/interactions/species/lounge-rabbit.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-raccoon-dog.png](<design/interactions/species/lounge-raccoon-dog.png>) | 검증 이력 | lounge-raccoon-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-raccoon-dog.png.json](<design/interactions/species/lounge-raccoon-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-red-panda.png](<design/interactions/species/lounge-red-panda.png>) | 검증 이력 | lounge-red-panda.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-red-panda.png.json](<design/interactions/species/lounge-red-panda.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-sheep.png](<design/interactions/species/lounge-sheep.png>) | 검증 이력 | lounge-sheep.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-sheep.png.json](<design/interactions/species/lounge-sheep.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-tiger.png](<design/interactions/species/lounge-tiger.png>) | 검증 이력 | lounge-tiger.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-tiger.png.json](<design/interactions/species/lounge-tiger.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-wolf.png](<design/interactions/species/lounge-wolf.png>) | 검증 이력 | lounge-wolf.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/lounge-wolf.png.json](<design/interactions/species/lounge-wolf.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-bear.png](<design/interactions/species/planning-bear.png>) | 검증 이력 | planning-bear.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-bear.png.json](<design/interactions/species/planning-bear.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-cat.png](<design/interactions/species/planning-cat.png>) | 검증 이력 | planning-cat.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-cat.png.json](<design/interactions/species/planning-cat.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-deer.png](<design/interactions/species/planning-deer.png>) | 검증 이력 | planning-deer.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-deer.png.json](<design/interactions/species/planning-deer.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-dog.png](<design/interactions/species/planning-dog.png>) | 검증 이력 | planning-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-dog.png.json](<design/interactions/species/planning-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-fox.png](<design/interactions/species/planning-fox.png>) | 검증 이력 | planning-fox.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-fox.png.json](<design/interactions/species/planning-fox.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-hamster.png](<design/interactions/species/planning-hamster.png>) | 검증 이력 | planning-hamster.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-hamster.png.json](<design/interactions/species/planning-hamster.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-hedgehog.png](<design/interactions/species/planning-hedgehog.png>) | 검증 이력 | planning-hedgehog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-hedgehog.png.json](<design/interactions/species/planning-hedgehog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-otter.png](<design/interactions/species/planning-otter.png>) | 검증 이력 | planning-otter.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-otter.png.json](<design/interactions/species/planning-otter.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-penguin.png](<design/interactions/species/planning-penguin.png>) | 검증 이력 | planning-penguin.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-penguin.png.json](<design/interactions/species/planning-penguin.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-pig.png](<design/interactions/species/planning-pig.png>) | 검증 이력 | planning-pig.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-pig.png.json](<design/interactions/species/planning-pig.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-rabbit.png](<design/interactions/species/planning-rabbit.png>) | 검증 이력 | planning-rabbit.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-rabbit.png.json](<design/interactions/species/planning-rabbit.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-raccoon-dog.png](<design/interactions/species/planning-raccoon-dog.png>) | 검증 이력 | planning-raccoon-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-raccoon-dog.png.json](<design/interactions/species/planning-raccoon-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-red-panda.png](<design/interactions/species/planning-red-panda.png>) | 검증 이력 | planning-red-panda.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-red-panda.png.json](<design/interactions/species/planning-red-panda.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-sheep.png](<design/interactions/species/planning-sheep.png>) | 검증 이력 | planning-sheep.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-sheep.png.json](<design/interactions/species/planning-sheep.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-tiger.png](<design/interactions/species/planning-tiger.png>) | 검증 이력 | planning-tiger.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-tiger.png.json](<design/interactions/species/planning-tiger.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-wolf.png](<design/interactions/species/planning-wolf.png>) | 검증 이력 | planning-wolf.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/planning-wolf.png.json](<design/interactions/species/planning-wolf.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-bear.png](<design/interactions/species/reading-bear.png>) | 검증 이력 | reading-bear.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-bear.png.json](<design/interactions/species/reading-bear.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-cat.png](<design/interactions/species/reading-cat.png>) | 검증 이력 | reading-cat.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-cat.png.json](<design/interactions/species/reading-cat.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-deer.png](<design/interactions/species/reading-deer.png>) | 검증 이력 | reading-deer.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-deer.png.json](<design/interactions/species/reading-deer.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-dog.png](<design/interactions/species/reading-dog.png>) | 검증 이력 | reading-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-dog.png.json](<design/interactions/species/reading-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-fox.png](<design/interactions/species/reading-fox.png>) | 검증 이력 | reading-fox.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-fox.png.json](<design/interactions/species/reading-fox.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-hamster.png](<design/interactions/species/reading-hamster.png>) | 검증 이력 | reading-hamster.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-hamster.png.json](<design/interactions/species/reading-hamster.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-hedgehog.png](<design/interactions/species/reading-hedgehog.png>) | 검증 이력 | reading-hedgehog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-hedgehog.png.json](<design/interactions/species/reading-hedgehog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-otter.png](<design/interactions/species/reading-otter.png>) | 검증 이력 | reading-otter.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-otter.png.json](<design/interactions/species/reading-otter.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-penguin.png](<design/interactions/species/reading-penguin.png>) | 검증 이력 | reading-penguin.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-penguin.png.json](<design/interactions/species/reading-penguin.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-pig.png](<design/interactions/species/reading-pig.png>) | 검증 이력 | reading-pig.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-pig.png.json](<design/interactions/species/reading-pig.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-rabbit.png](<design/interactions/species/reading-rabbit.png>) | 검증 이력 | reading-rabbit.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-rabbit.png.json](<design/interactions/species/reading-rabbit.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-raccoon-dog.png](<design/interactions/species/reading-raccoon-dog.png>) | 검증 이력 | reading-raccoon-dog.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-raccoon-dog.png.json](<design/interactions/species/reading-raccoon-dog.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-red-panda.png](<design/interactions/species/reading-red-panda.png>) | 검증 이력 | reading-red-panda.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-red-panda.png.json](<design/interactions/species/reading-red-panda.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-sheep.png](<design/interactions/species/reading-sheep.png>) | 검증 이력 | reading-sheep.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-sheep.png.json](<design/interactions/species/reading-sheep.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-tiger.png](<design/interactions/species/reading-tiger.png>) | 검증 이력 | reading-tiger.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-tiger.png.json](<design/interactions/species/reading-tiger.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-wolf.png](<design/interactions/species/reading-wolf.png>) | 검증 이력 | reading-wolf.png: 구현·회귀 비교 캡처 | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |
| [docs/design/interactions/species/reading-wolf.png.json](<design/interactions/species/reading-wolf.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (prompt, source, captureScript) | 키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체 | [docs/design/interactions/README.md](<design/interactions/README.md>) |

### docs/design/lab

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/lab/character.png](<design/lab/character.png>) | 검증 이력 | character.png: 구현·회귀 비교 캡처 | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) |
| [docs/design/lab/library.png](<design/lab/library.png>) | 검증 이력 | library.png: 구현·회귀 비교 캡처 | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) |
| [docs/design/lab/mobile.png](<design/lab/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) |
| [docs/design/lab/reading.png](<design/lab/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) |
| [docs/design/lab/typing.png](<design/lab/typing.png>) | 검증 이력 | typing.png: 구현·회귀 비교 캡처 | 관제 API·운영 데이터 연결 결과가 아님 | [docs/design/ASSET_LAB.md](<design/ASSET_LAB.md>) |

### docs/design/layout-phase1

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) | 현재 기준·검증 이력 | 시안의 공유 방 배치와 독립 가구 첫 반영 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/README.md](<design/README.md>) |
| [docs/design/layout-phase1/REVIEW.md](<design/layout-phase1/REVIEW.md>) | 검증 이력 | layout-phase1/REVIEW.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/desktop.png](<design/layout-phase1/desktop.png>) | 검증 이력 | desktop.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/desktop.png.json](<design/layout-phase1/desktop.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/development-live.png](<design/layout-phase1/development-live.png>) | 검증 이력 | development-live.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/development-live.png.json](<design/layout-phase1/development-live.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/mobile.png](<design/layout-phase1/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/mobile.png.json](<design/layout-phase1/mobile.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/overview-empty.png](<design/layout-phase1/overview-empty.png>) | 검증 이력 | overview-empty.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/overview-empty.png.json](<design/layout-phase1/overview-empty.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/overview-live.png](<design/layout-phase1/overview-live.png>) | 검증 이력 | overview-live.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/overview-live.png.json](<design/layout-phase1/overview-live.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/server-desktop.png](<design/layout-phase1/server-desktop.png>) | 검증 이력 | server-desktop.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/server-desktop.png.json](<design/layout-phase1/server-desktop.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/server-mobile.png](<design/layout-phase1/server-mobile.png>) | 검증 이력 | server-mobile.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/server-mobile.png.json](<design/layout-phase1/server-mobile.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/verification-desktop.png](<design/layout-phase1/verification-desktop.png>) | 검증 이력 | verification-desktop.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/verification-desktop.png.json](<design/layout-phase1/verification-desktop.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/verification-mobile.png](<design/layout-phase1/verification-mobile.png>) | 검증 이력 | verification-mobile.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/verification-mobile.png.json](<design/layout-phase1/verification-mobile.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/verification.json](<design/layout-phase1/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (rooms, cases, regression, browserErrors, operatingServerTouched) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |

### docs/design/layout-phase1/rooms

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/layout-phase1/rooms/editing.png](<design/layout-phase1/rooms/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/editing.png.json](<design/layout-phase1/rooms/editing.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/executing.png](<design/layout-phase1/rooms/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/executing.png.json](<design/layout-phase1/rooms/executing.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/input.png](<design/layout-phase1/rooms/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/input.png.json](<design/layout-phase1/rooms/input.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/lounge.png](<design/layout-phase1/rooms/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/lounge.png.json](<design/layout-phase1/rooms/lounge.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/meeting.png](<design/layout-phase1/rooms/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/meeting.png.json](<design/layout-phase1/rooms/meeting.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/planning.png](<design/layout-phase1/rooms/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/planning.png.json](<design/layout-phase1/rooms/planning.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/production.png](<design/layout-phase1/rooms/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/production.png.json](<design/layout-phase1/rooms/production.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/quota.png](<design/layout-phase1/rooms/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/quota.png.json](<design/layout-phase1/rooms/quota.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/reading.png](<design/layout-phase1/rooms/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/reading.png.json](<design/layout-phase1/rooms/reading.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/review.png](<design/layout-phase1/rooms/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/review.png.json](<design/layout-phase1/rooms/review.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/searching.png](<design/layout-phase1/rooms/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/searching.png.json](<design/layout-phase1/rooms/searching.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/testing.png](<design/layout-phase1/rooms/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |
| [docs/design/layout-phase1/rooms/testing.png.json](<design/layout-phase1/rooms/testing.png.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (origin, source, captureScript, prompt) | 첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선 | [docs/design/layout-phase1/README.md](<design/layout-phase1/README.md>) |

### docs/design/mobile-layout-fix

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) | 현재 기준·검증 이력 | 모바일 카드 상단 정렬·가로 필터·본문 배치 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/README.md](<design/README.md>) |
| [docs/design/mobile-layout-fix/browser-verification.json](<design/mobile-layout-fix/browser-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, geometry, errors, scope) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/empty-landscape.png](<design/mobile-layout-fix/empty-landscape.png>) | 검증 이력 | empty-landscape.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/filter-open-740.png](<design/mobile-layout-fix/filter-open-740.png>) | 검증 이력 | filter-open-740.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/finish-review.md](<design/mobile-layout-fix/finish-review.md>) | 검증 이력 | mobile-layout-fix/finish-review.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/landscape-568.png](<design/mobile-layout-fix/landscape-568.png>) | 검증 이력 | landscape-568.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/landscape-740.png](<design/mobile-layout-fix/landscape-740.png>) | 검증 이력 | landscape-740.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/portrait-320.png](<design/mobile-layout-fix/portrait-320.png>) | 검증 이력 | portrait-320.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/portrait-360.png](<design/mobile-layout-fix/portrait-360.png>) | 검증 이력 | portrait-360.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/regression-compact-390.png](<design/mobile-layout-fix/regression-compact-390.png>) | 검증 이력 | regression-compact-390.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/regression-desktop-1280.png](<design/mobile-layout-fix/regression-desktop-1280.png>) | 검증 이력 | regression-desktop-1280.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/regression-detail-390.png](<design/mobile-layout-fix/regression-detail-390.png>) | 검증 이력 | regression-detail-390.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/regression-tasks-390.png](<design/mobile-layout-fix/regression-tasks-390.png>) | 검증 이력 | regression-tasks-390.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |
| [docs/design/mobile-layout-fix/regression-verification.json](<design/mobile-layout-fix/regression-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, canvasDrawsPer2Seconds, scope) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/mobile-layout-fix/README.md](<design/mobile-layout-fix/README.md>) |

### docs/design/mobile-room-interactions

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) | 현재 기준·검증 이력 | 모바일 12개 방·공유 가구·16종 기물 상호작용 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/mobile-room-interactions/gallery.html](<design/mobile-room-interactions/gallery.html>) | 검증 이력 | 구현 화면·접점 비교 갤러리 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/verification.json](<design/mobile-room-interactions/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (synthetic, scope, tests, rooms, combinations) | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |

### docs/design/mobile-room-interactions/after

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-room-interactions/after/editing.png](<design/mobile-room-interactions/after/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/executing.png](<design/mobile-room-interactions/after/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/input.png](<design/mobile-room-interactions/after/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/lounge.png](<design/mobile-room-interactions/after/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/meeting.png](<design/mobile-room-interactions/after/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/planning.png](<design/mobile-room-interactions/after/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/production.png](<design/mobile-room-interactions/after/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/quota.png](<design/mobile-room-interactions/after/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/reading.png](<design/mobile-room-interactions/after/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/review.png](<design/mobile-room-interactions/after/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/searching.png](<design/mobile-room-interactions/after/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/after/testing.png](<design/mobile-room-interactions/after/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |

### docs/design/mobile-room-interactions/before

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-room-interactions/before/editing.png](<design/mobile-room-interactions/before/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/executing.png](<design/mobile-room-interactions/before/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/input.png](<design/mobile-room-interactions/before/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/lounge.png](<design/mobile-room-interactions/before/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/meeting.png](<design/mobile-room-interactions/before/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/planning.png](<design/mobile-room-interactions/before/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/production.png](<design/mobile-room-interactions/before/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/quota.png](<design/mobile-room-interactions/before/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/reading.png](<design/mobile-room-interactions/before/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/review.png](<design/mobile-room-interactions/before/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/searching.png](<design/mobile-room-interactions/before/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/before/testing.png](<design/mobile-room-interactions/before/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |

### docs/design/mobile-room-interactions/clips

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-room-interactions/clips/bench.webm](<design/mobile-room-interactions/clips/bench.webm>) | 검증 이력 | bench.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/board.webm](<design/mobile-room-interactions/clips/board.webm>) | 검증 이력 | board.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/coffee.webm](<design/mobile-room-interactions/clips/coffee.webm>) | 검증 이력 | coffee.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/draw.webm](<design/mobile-room-interactions/clips/draw.webm>) | 검증 이력 | draw.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/lounge-seat.webm](<design/mobile-room-interactions/clips/lounge-seat.webm>) | 검증 이력 | lounge-seat.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/meeting.webm](<design/mobile-room-interactions/clips/meeting.webm>) | 검증 이력 | meeting.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/monitor.webm](<design/mobile-room-interactions/clips/monitor.webm>) | 검증 이력 | monitor.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/quota-seat.webm](<design/mobile-room-interactions/clips/quota-seat.webm>) | 검증 이력 | quota-seat.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/rack.webm](<design/mobile-room-interactions/clips/rack.webm>) | 검증 이력 | rack.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/read.webm](<design/mobile-room-interactions/clips/read.webm>) | 검증 이력 | read.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/search.webm](<design/mobile-room-interactions/clips/search.webm>) | 검증 이력 | search.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/shelf.webm](<design/mobile-room-interactions/clips/shelf.webm>) | 검증 이력 | shelf.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/clips/typing.webm](<design/mobile-room-interactions/clips/typing.webm>) | 검증 이력 | typing.webm: 동작 검증 영상 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |

### docs/design/mobile-room-interactions/contacts

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-room-interactions/contacts/editing-dev-1.webp](<design/mobile-room-interactions/contacts/editing-dev-1.webp>) | 검증 이력 | editing-dev-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/editing-dev-2.webp](<design/mobile-room-interactions/contacts/editing-dev-2.webp>) | 검증 이력 | editing-dev-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/editing-standing-wait-2.webp](<design/mobile-room-interactions/contacts/editing-standing-wait-2.webp>) | 검증 이력 | editing-standing-wait-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/editing-standing-wait-3.webp](<design/mobile-room-interactions/contacts/editing-standing-wait-3.webp>) | 검증 이력 | editing-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/executing-bench.webp](<design/mobile-room-interactions/contacts/executing-bench.webp>) | 검증 이력 | executing-bench.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/executing-computer-1.webp](<design/mobile-room-interactions/contacts/executing-computer-1.webp>) | 검증 이력 | executing-computer-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/executing-computer-2.webp](<design/mobile-room-interactions/contacts/executing-computer-2.webp>) | 검증 이력 | executing-computer-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/executing-console.webp](<design/mobile-room-interactions/contacts/executing-console.webp>) | 검증 이력 | executing-console.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/executing-rack-1.webp](<design/mobile-room-interactions/contacts/executing-rack-1.webp>) | 검증 이력 | executing-rack-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/executing-rack-2.webp](<design/mobile-room-interactions/contacts/executing-rack-2.webp>) | 검증 이력 | executing-rack-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/input-board-check.webp](<design/mobile-room-interactions/contacts/input-board-check.webp>) | 검증 이력 | input-board-check.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/input-briefing.webp](<design/mobile-room-interactions/contacts/input-briefing.webp>) | 검증 이력 | input-briefing.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/input-standing-wait-2.webp](<design/mobile-room-interactions/contacts/input-standing-wait-2.webp>) | 검증 이력 | input-standing-wait-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/input-standing-wait-3.webp](<design/mobile-room-interactions/contacts/input-standing-wait-3.webp>) | 검증 이력 | input-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/lounge-coffee.webp](<design/mobile-room-interactions/contacts/lounge-coffee.webp>) | 검증 이력 | lounge-coffee.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/lounge-lounge-1.webp](<design/mobile-room-interactions/contacts/lounge-lounge-1.webp>) | 검증 이력 | lounge-lounge-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/lounge-lounge-2.webp](<design/mobile-room-interactions/contacts/lounge-lounge-2.webp>) | 검증 이력 | lounge-lounge-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/lounge-standing-wait-3.webp](<design/mobile-room-interactions/contacts/lounge-standing-wait-3.webp>) | 검증 이력 | lounge-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/meeting-round-seat-1.webp](<design/mobile-room-interactions/contacts/meeting-round-seat-1.webp>) | 검증 이력 | meeting-round-seat-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/meeting-round-seat-2.webp](<design/mobile-room-interactions/contacts/meeting-round-seat-2.webp>) | 검증 이력 | meeting-round-seat-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/meeting-round-seat-3.webp](<design/mobile-room-interactions/contacts/meeting-round-seat-3.webp>) | 검증 이력 | meeting-round-seat-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/meeting-round-seat-4.webp](<design/mobile-room-interactions/contacts/meeting-round-seat-4.webp>) | 검증 이력 | meeting-round-seat-4.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/planning-round-seat-1.webp](<design/mobile-room-interactions/contacts/planning-round-seat-1.webp>) | 검증 이력 | planning-round-seat-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/planning-round-seat-2.webp](<design/mobile-room-interactions/contacts/planning-round-seat-2.webp>) | 검증 이력 | planning-round-seat-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/planning-round-seat-3.webp](<design/mobile-room-interactions/contacts/planning-round-seat-3.webp>) | 검증 이력 | planning-round-seat-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/planning-round-seat-4.webp](<design/mobile-room-interactions/contacts/planning-round-seat-4.webp>) | 검증 이력 | planning-round-seat-4.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/production-board-check.webp](<design/mobile-room-interactions/contacts/production-board-check.webp>) | 검증 이력 | production-board-check.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/production-design-desk.webp](<design/mobile-room-interactions/contacts/production-design-desk.webp>) | 검증 이력 | production-design-desk.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/production-standing-wait-2.webp](<design/mobile-room-interactions/contacts/production-standing-wait-2.webp>) | 검증 이력 | production-standing-wait-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/production-standing-wait-3.webp](<design/mobile-room-interactions/contacts/production-standing-wait-3.webp>) | 검증 이력 | production-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/quota-round-seat-1.webp](<design/mobile-room-interactions/contacts/quota-round-seat-1.webp>) | 검증 이력 | quota-round-seat-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/quota-round-seat-2.webp](<design/mobile-room-interactions/contacts/quota-round-seat-2.webp>) | 검증 이력 | quota-round-seat-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/quota-round-seat-3.webp](<design/mobile-room-interactions/contacts/quota-round-seat-3.webp>) | 검증 이력 | quota-round-seat-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/quota-round-seat-4.webp](<design/mobile-room-interactions/contacts/quota-round-seat-4.webp>) | 검증 이력 | quota-round-seat-4.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/reading-read-1.webp](<design/mobile-room-interactions/contacts/reading-read-1.webp>) | 검증 이력 | reading-read-1.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/reading-read-2.webp](<design/mobile-room-interactions/contacts/reading-read-2.webp>) | 검증 이력 | reading-read-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/reading-shelf.webp](<design/mobile-room-interactions/contacts/reading-shelf.webp>) | 검증 이력 | reading-shelf.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/reading-standing-wait-3.webp](<design/mobile-room-interactions/contacts/reading-standing-wait-3.webp>) | 검증 이력 | reading-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/review-board-check.webp](<design/mobile-room-interactions/contacts/review-board-check.webp>) | 검증 이력 | review-board-check.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/review-review-desk.webp](<design/mobile-room-interactions/contacts/review-review-desk.webp>) | 검증 이력 | review-review-desk.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/review-standing-wait-2.webp](<design/mobile-room-interactions/contacts/review-standing-wait-2.webp>) | 검증 이력 | review-standing-wait-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/review-standing-wait-3.webp](<design/mobile-room-interactions/contacts/review-standing-wait-3.webp>) | 검증 이력 | review-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/searching-reference-read.webp](<design/mobile-room-interactions/contacts/searching-reference-read.webp>) | 검증 이력 | searching-reference-read.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/searching-search.webp](<design/mobile-room-interactions/contacts/searching-search.webp>) | 검증 이력 | searching-search.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/searching-standing-wait-2.webp](<design/mobile-room-interactions/contacts/searching-standing-wait-2.webp>) | 검증 이력 | searching-standing-wait-2.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/searching-standing-wait-3.webp](<design/mobile-room-interactions/contacts/searching-standing-wait-3.webp>) | 검증 이력 | searching-standing-wait-3.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/testing-board-check.webp](<design/mobile-room-interactions/contacts/testing-board-check.webp>) | 검증 이력 | testing-board-check.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/testing-rack-check.webp](<design/mobile-room-interactions/contacts/testing-rack-check.webp>) | 검증 이력 | testing-rack-check.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/testing-reproduce.webp](<design/mobile-room-interactions/contacts/testing-reproduce.webp>) | 검증 이력 | testing-reproduce.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/contacts/testing-run.webp](<design/mobile-room-interactions/contacts/testing-run.webp>) | 검증 이력 | testing-run.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |

### docs/design/mobile-room-interactions/filmstrips

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-room-interactions/filmstrips/bench.webp](<design/mobile-room-interactions/filmstrips/bench.webp>) | 검증 이력 | bench.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/board.webp](<design/mobile-room-interactions/filmstrips/board.webp>) | 검증 이력 | board.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/coffee.webp](<design/mobile-room-interactions/filmstrips/coffee.webp>) | 검증 이력 | coffee.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/draw.webp](<design/mobile-room-interactions/filmstrips/draw.webp>) | 검증 이력 | draw.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/lounge-seat.webp](<design/mobile-room-interactions/filmstrips/lounge-seat.webp>) | 검증 이력 | lounge-seat.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/meeting.webp](<design/mobile-room-interactions/filmstrips/meeting.webp>) | 검증 이력 | meeting.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/monitor.webp](<design/mobile-room-interactions/filmstrips/monitor.webp>) | 검증 이력 | monitor.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/quota-seat.webp](<design/mobile-room-interactions/filmstrips/quota-seat.webp>) | 검증 이력 | quota-seat.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/rack.webp](<design/mobile-room-interactions/filmstrips/rack.webp>) | 검증 이력 | rack.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/read.webp](<design/mobile-room-interactions/filmstrips/read.webp>) | 검증 이력 | read.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/search.webp](<design/mobile-room-interactions/filmstrips/search.webp>) | 검증 이력 | search.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/shelf.webp](<design/mobile-room-interactions/filmstrips/shelf.webp>) | 검증 이력 | shelf.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |
| [docs/design/mobile-room-interactions/filmstrips/typing.webp](<design/mobile-room-interactions/filmstrips/typing.webp>) | 검증 이력 | typing.webp: 구현·회귀 비교 캡처 | 이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분 | [docs/design/mobile-room-interactions/README.md](<design/mobile-room-interactions/README.md>) |

### docs/design/mobile-runtime

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) | 현재 기준·검증 이력 | 실제 App 모바일 관측 화면·snapshot/SSE·상태 보존 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/README.md](<design/README.md>) |
| [docs/design/mobile-runtime/code-review.md](<design/mobile-runtime/code-review.md>) | 검증 이력 | mobile-runtime/code-review.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/compact-390.png](<design/mobile-runtime/compact-390.png>) | 검증 이력 | compact-390.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/desktop-1280.png](<design/mobile-runtime/desktop-1280.png>) | 검증 이력 | desktop-1280.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/desktop-draft-verification.json](<design/mobile-runtime/desktop-draft-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, scope) | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/detail-390.png](<design/mobile-runtime/detail-390.png>) | 검증 이력 | detail-390.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/error-architecture.png](<design/mobile-runtime/error-architecture.png>) | 검증 이력 | error-architecture.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/error-decode.png](<design/mobile-runtime/error-decode.png>) | 검증 이력 | error-decode.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/error-image.png](<design/mobile-runtime/error-image.png>) | 검증 이력 | error-image.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/error-timeout.png](<design/mobile-runtime/error-timeout.png>) | 검증 이력 | error-timeout.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/errors-verification.json](<design/mobile-runtime/errors-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, scope) | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/functional-verification.json](<design/mobile-runtime/functional-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, canvasDrawsPer2Seconds, scope) | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/pending-verification.json](<design/mobile-runtime/pending-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, scope) | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/phone-landscape.png](<design/mobile-runtime/phone-landscape.png>) | 검증 이력 | phone-landscape.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/rotation-verification.json](<design/mobile-runtime/rotation-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, scope) | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/tasks-390.png](<design/mobile-runtime/tasks-390.png>) | 검증 이력 | tasks-390.png: 구현·회귀 비교 캡처 | 초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |
| [docs/design/mobile-runtime/ui-review.md](<design/mobile-runtime/ui-review.md>) | 검증 이력 | mobile-runtime/ui-review.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/mobile-runtime/README.md](<design/mobile-runtime/README.md>) |

### docs/design/mobile-v1

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-v1/asset-verification.json](<design/mobile-v1/asset-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (status, catalogFiles, characterFrames, characterResolutionFiles, selectedSourceImages) | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/browser-verification.json](<design/mobile-v1/browser-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, expectedFailureRequests, scope) | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/compact-390.png](<design/mobile-v1/compact-390.png>) | 검증 이력 | compact-390.png: 구현·회귀 비교 캡처 | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/detail-390.png](<design/mobile-v1/detail-390.png>) | 검증 이력 | detail-390.png: 구현·회귀 비교 캡처 | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/detail-768.png](<design/mobile-v1/detail-768.png>) | 검증 이력 | detail-768.png: 구현·회귀 비교 캡처 | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/review-board.html](<design/mobile-v1/review-board.html>) | 제안 | 시안·에셋 비교 갤러리 또는 모의 화면 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/review-manifest.json](<design/mobile-v1/review-manifest.json>) | 검증 이력 | 파일·참조·출처/선택 기록 (배열 16개) | 실제 모바일 UI는 mobile-runtime 이후 문서 우선 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |
| [docs/design/mobile-v1/review.md](<design/mobile-v1/review.md>) | 검증 이력 | mobile-v1/review.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/MOBILE_ASSETS.md](<design/MOBILE_ASSETS.md>) |

### docs/design/mobile-waiting

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) | 현재 기준·검증 이력 | 모바일 연결 갱신·생각과 대기 자리 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/mobile-waiting/asset-error-390.png](<design/mobile-waiting/asset-error-390.png>) | 검증 이력 | asset-error-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/browser-verification.json](<design/mobile-waiting/browser-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, failures, scope) | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/compact-390.png](<design/mobile-waiting/compact-390.png>) | 검증 이력 | compact-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/desktop-1280.png](<design/mobile-waiting/desktop-1280.png>) | 검증 이력 | desktop-1280.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/detail-320.png](<design/mobile-waiting/detail-320.png>) | 검증 이력 | detail-320.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/detail-390.png](<design/mobile-waiting/detail-390.png>) | 검증 이력 | detail-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/errors-verification.json](<design/mobile-waiting/errors-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, scope) | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/finish-review.md](<design/mobile-waiting/finish-review.md>) | 검증 이력 | mobile-waiting/finish-review.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/regression-compact-390.png](<design/mobile-waiting/regression-compact-390.png>) | 검증 이력 | regression-compact-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/regression-desktop-1280.png](<design/mobile-waiting/regression-desktop-1280.png>) | 검증 이력 | regression-desktop-1280.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/regression-detail-390.png](<design/mobile-waiting/regression-detail-390.png>) | 검증 이력 | regression-detail-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/regression-tasks-390.png](<design/mobile-waiting/regression-tasks-390.png>) | 검증 이력 | regression-tasks-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/regression-verification.json](<design/mobile-waiting/regression-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (checks, errors, canvasDrawsPer2Seconds, scope) | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/validation.json](<design/mobile-waiting/validation.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (status, unitTests, typecheckAndProductionBuild, waitingAssetFiles, authoredSpecies) | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |
| [docs/design/mobile-waiting/waiting-390.png](<design/mobile-waiting/waiting-390.png>) | 검증 이력 | waiting-390.png: 구현·회귀 비교 캡처 | 갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분 | [docs/design/mobile-waiting/README.md](<design/mobile-waiting/README.md>) |

### docs/design/navigation

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/navigation/desktop.png](<design/navigation/desktop.png>) | 검증 이력 | desktop.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/navigation/floor.png](<design/navigation/floor.png>) | 검증 이력 | floor.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/navigation/mobile.png](<design/navigation/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/navigation/scene-editing.png](<design/navigation/scene-editing.png>) | 검증 이력 | scene-editing.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/navigation/scene-lounge.png](<design/navigation/scene-lounge.png>) | 검증 이력 | scene-lounge.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/navigation/scene-reading.png](<design/navigation/scene-reading.png>) | 검증 이력 | scene-reading.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |
| [docs/design/navigation/server.png](<design/navigation/server.png>) | 검증 이력 | server.png: 구현·회귀 비교 캡처 | 측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조 | [docs/design/NAVIGATION.md](<design/NAVIGATION.md>) |

### docs/design/office-proposal

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) | 제안·검증 이력 | office-proposal: 실제 에셋 기반 배치·동선 시안 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/office-proposal/REVIEW.md](<design/office-proposal/REVIEW.md>) | 검증 이력 | office-proposal/REVIEW.md: 독립 코드·화면 심사 기록 | 당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/assets.json](<design/office-proposal/assets.json>) | 검증 이력 | 파일·참조·출처/선택 기록 (assetCount, assets) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/desktop.png](<design/office-proposal/desktop.png>) | 제안·검증 이력 | desktop.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/development.png](<design/office-proposal/development.png>) | 제안·검증 이력 | development.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/floor-overview.png](<design/office-proposal/floor-overview.png>) | 제안·검증 이력 | floor-overview.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/floor-plan.json](<design/office-proposal/floor-plan.json>) | 제안 | 시안 배치·제작 계획 데이터 (version, entrance, corridors, rooms, trips) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/mobile-overview.png](<design/office-proposal/mobile-overview.png>) | 제안·검증 이력 | mobile-overview.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/mobile.png](<design/office-proposal/mobile.png>) | 제안·검증 이력 | mobile.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/preview.html](<design/office-proposal/preview.html>) | 제안 | 실행 가능한 오프라인 사무실 시안 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/server-route.png](<design/office-proposal/server-route.png>) | 제안·검증 이력 | server-route.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/verification.json](<design/office-proposal/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (rooms, workpoints, doors, syntheticActors, viewCoordinateChecks) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |

### docs/design/office-proposal/rooms

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/office-proposal/rooms/editing.png](<design/office-proposal/rooms/editing.png>) | 제안·검증 이력 | editing.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/executing.png](<design/office-proposal/rooms/executing.png>) | 제안·검증 이력 | executing.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/input.png](<design/office-proposal/rooms/input.png>) | 제안·검증 이력 | input.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/lounge.png](<design/office-proposal/rooms/lounge.png>) | 제안·검증 이력 | lounge.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/meeting.png](<design/office-proposal/rooms/meeting.png>) | 제안·검증 이력 | meeting.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/planning.png](<design/office-proposal/rooms/planning.png>) | 제안·검증 이력 | planning.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/production.png](<design/office-proposal/rooms/production.png>) | 제안·검증 이력 | production.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/quota.png](<design/office-proposal/rooms/quota.png>) | 제안·검증 이력 | quota.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/reading.png](<design/office-proposal/rooms/reading.png>) | 제안·검증 이력 | reading.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/review.png](<design/office-proposal/rooms/review.png>) | 제안·검증 이력 | review.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/searching.png](<design/office-proposal/rooms/searching.png>) | 제안·검증 이력 | searching.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |
| [docs/design/office-proposal/rooms/testing.png](<design/office-proposal/rooms/testing.png>) | 제안·검증 이력 | testing.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/office-proposal/README.md](<design/office-proposal/README.md>) |

### docs/design/room-ergonomics

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) | 현재 기준·검증 이력 | 방별 가구 사용 면·의자·네 자리 원탁과 대기 위치 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/README.md](<design/README.md>) |
| [docs/design/room-ergonomics/verification.json](<design/room-ergonomics/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (synthetic, base, capturedAt, rooms, mobile) | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |

### docs/design/room-ergonomics/rooms

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/room-ergonomics/rooms/editing.png](<design/room-ergonomics/rooms/editing.png>) | 검증 이력 | editing.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/executing.png](<design/room-ergonomics/rooms/executing.png>) | 검증 이력 | executing.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/input.png](<design/room-ergonomics/rooms/input.png>) | 검증 이력 | input.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/lounge.png](<design/room-ergonomics/rooms/lounge.png>) | 검증 이력 | lounge.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/meeting.png](<design/room-ergonomics/rooms/meeting.png>) | 검증 이력 | meeting.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/planning.png](<design/room-ergonomics/rooms/planning.png>) | 검증 이력 | planning.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/production.png](<design/room-ergonomics/rooms/production.png>) | 검증 이력 | production.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/quota.png](<design/room-ergonomics/rooms/quota.png>) | 검증 이력 | quota.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/reading.png](<design/room-ergonomics/rooms/reading.png>) | 검증 이력 | reading.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/review.png](<design/room-ergonomics/rooms/review.png>) | 검증 이력 | review.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/searching.png](<design/room-ergonomics/rooms/searching.png>) | 검증 이력 | searching.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |
| [docs/design/room-ergonomics/rooms/testing.png](<design/room-ergonomics/rooms/testing.png>) | 검증 이력 | testing.png: 구현·회귀 비교 캡처 | 이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조 | [docs/design/room-ergonomics/README.md](<design/room-ergonomics/README.md>) |

### docs/design/room-studies-v2

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/room-studies-v2/01-reading-people.png](<design/room-studies-v2/01-reading-people.png>) | 제안·검증 이력 | 01-reading-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/01-reading-plan.png](<design/room-studies-v2/01-reading-plan.png>) | 제안·검증 이력 | 01-reading-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/01-reading.png](<design/room-studies-v2/01-reading.png>) | 제안·검증 이력 | 01-reading.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/02-editing-people.png](<design/room-studies-v2/02-editing-people.png>) | 제안·검증 이력 | 02-editing-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/02-editing-plan.png](<design/room-studies-v2/02-editing-plan.png>) | 제안·검증 이력 | 02-editing-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/02-editing.png](<design/room-studies-v2/02-editing.png>) | 제안·검증 이력 | 02-editing.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/03-input-people.png](<design/room-studies-v2/03-input-people.png>) | 제안·검증 이력 | 03-input-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/03-input-plan.png](<design/room-studies-v2/03-input-plan.png>) | 제안·검증 이력 | 03-input-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/03-input.png](<design/room-studies-v2/03-input.png>) | 제안·검증 이력 | 03-input.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/04-planning-people.png](<design/room-studies-v2/04-planning-people.png>) | 제안·검증 이력 | 04-planning-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/04-planning-plan.png](<design/room-studies-v2/04-planning-plan.png>) | 제안·검증 이력 | 04-planning-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/04-planning.png](<design/room-studies-v2/04-planning.png>) | 제안·검증 이력 | 04-planning.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/05-searching-people.png](<design/room-studies-v2/05-searching-people.png>) | 제안·검증 이력 | 05-searching-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/05-searching-plan.png](<design/room-studies-v2/05-searching-plan.png>) | 제안·검증 이력 | 05-searching-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/05-searching.png](<design/room-studies-v2/05-searching.png>) | 제안·검증 이력 | 05-searching.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/06-executing-people.png](<design/room-studies-v2/06-executing-people.png>) | 제안·검증 이력 | 06-executing-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/06-executing-plan.png](<design/room-studies-v2/06-executing-plan.png>) | 제안·검증 이력 | 06-executing-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/06-executing.png](<design/room-studies-v2/06-executing.png>) | 제안·검증 이력 | 06-executing.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/07-review-people.png](<design/room-studies-v2/07-review-people.png>) | 제안·검증 이력 | 07-review-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/07-review-plan.png](<design/room-studies-v2/07-review-plan.png>) | 제안·검증 이력 | 07-review-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/07-review.png](<design/room-studies-v2/07-review.png>) | 제안·검증 이력 | 07-review.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/08-testing-people.png](<design/room-studies-v2/08-testing-people.png>) | 제안·검증 이력 | 08-testing-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/08-testing-plan.png](<design/room-studies-v2/08-testing-plan.png>) | 제안·검증 이력 | 08-testing-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/08-testing.png](<design/room-studies-v2/08-testing.png>) | 제안·검증 이력 | 08-testing.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/09-meeting-people.png](<design/room-studies-v2/09-meeting-people.png>) | 제안·검증 이력 | 09-meeting-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/09-meeting-plan.png](<design/room-studies-v2/09-meeting-plan.png>) | 제안·검증 이력 | 09-meeting-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/09-meeting.png](<design/room-studies-v2/09-meeting.png>) | 제안·검증 이력 | 09-meeting.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/10-production-people.png](<design/room-studies-v2/10-production-people.png>) | 제안·검증 이력 | 10-production-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/10-production-plan.png](<design/room-studies-v2/10-production-plan.png>) | 제안·검증 이력 | 10-production-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/10-production.png](<design/room-studies-v2/10-production.png>) | 제안·검증 이력 | 10-production.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/11-lounge-people.png](<design/room-studies-v2/11-lounge-people.png>) | 제안·검증 이력 | 11-lounge-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/11-lounge-plan.png](<design/room-studies-v2/11-lounge-plan.png>) | 제안·검증 이력 | 11-lounge-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/11-lounge.png](<design/room-studies-v2/11-lounge.png>) | 제안·검증 이력 | 11-lounge.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/12-quota-people.png](<design/room-studies-v2/12-quota-people.png>) | 제안·검증 이력 | 12-quota-people.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/12-quota-plan.png](<design/room-studies-v2/12-quota-plan.png>) | 제안·검증 이력 | 12-quota-plan.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/12-quota.png](<design/room-studies-v2/12-quota.png>) | 제안·검증 이력 | 12-quota.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) | 제안·검증 이력 | room-studies-v2: 실제 에셋 기반 배치·동선 시안 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/README.md](<design/README.md>) |
| [docs/design/room-studies-v2/geometry-check.json](<design/room-studies-v2/geometry-check.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (actorRadius, stationCount, rooms) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/layout.json](<design/room-studies-v2/layout.json>) | 제안 | 시안 배치·제작 계획 데이터 (version, date, notes, studies, assets) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/overview.png](<design/room-studies-v2/overview.png>) | 제안·검증 이력 | overview.png: 합성 배치 시안·검사 화면 | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/render-check.json](<design/room-studies-v2/render-check.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (errors, reports) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/review-board.html](<design/room-studies-v2/review-board.html>) | 제안 | 시안·에셋 비교 갤러리 또는 모의 화면 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/review-manifest.json](<design/room-studies-v2/review-manifest.json>) | 검증 이력 | 파일·참조·출처/선택 기록 (배열 36개) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |
| [docs/design/room-studies-v2/verification.json](<design/room-studies-v2/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (rooms, images, sourceAndDeploymentHashes, workpoints, clippedActors) | 시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분 | [docs/design/room-studies-v2/README.md](<design/room-studies-v2/README.md>) |

### docs/design/room-studies

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/room-studies/01-reading-people.png](<design/room-studies/01-reading-people.png>) | 제안·검증 이력 | 01-reading-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/01-reading.png](<design/room-studies/01-reading.png>) | 제안·검증 이력 | 01-reading.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/02-editing-people.png](<design/room-studies/02-editing-people.png>) | 제안·검증 이력 | 02-editing-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/02-editing.png](<design/room-studies/02-editing.png>) | 제안·검증 이력 | 02-editing.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/03-input-people.png](<design/room-studies/03-input-people.png>) | 제안·검증 이력 | 03-input-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/03-input.png](<design/room-studies/03-input.png>) | 제안·검증 이력 | 03-input.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/04-planning-people.png](<design/room-studies/04-planning-people.png>) | 제안·검증 이력 | 04-planning-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/04-planning.png](<design/room-studies/04-planning.png>) | 제안·검증 이력 | 04-planning.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/05-searching-people.png](<design/room-studies/05-searching-people.png>) | 제안·검증 이력 | 05-searching-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/05-searching.png](<design/room-studies/05-searching.png>) | 제안·검증 이력 | 05-searching.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/06-executing-people.png](<design/room-studies/06-executing-people.png>) | 제안·검증 이력 | 06-executing-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/06-executing.png](<design/room-studies/06-executing.png>) | 제안·검증 이력 | 06-executing.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/07-review-people.png](<design/room-studies/07-review-people.png>) | 제안·검증 이력 | 07-review-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/07-review.png](<design/room-studies/07-review.png>) | 제안·검증 이력 | 07-review.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/08-testing-people.png](<design/room-studies/08-testing-people.png>) | 제안·검증 이력 | 08-testing-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/08-testing.png](<design/room-studies/08-testing.png>) | 제안·검증 이력 | 08-testing.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/09-meeting-people.png](<design/room-studies/09-meeting-people.png>) | 제안·검증 이력 | 09-meeting-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/09-meeting.png](<design/room-studies/09-meeting.png>) | 제안·검증 이력 | 09-meeting.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/10-production-people.png](<design/room-studies/10-production-people.png>) | 제안·검증 이력 | 10-production-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/10-production.png](<design/room-studies/10-production.png>) | 제안·검증 이력 | 10-production.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/11-lounge-people.png](<design/room-studies/11-lounge-people.png>) | 제안·검증 이력 | 11-lounge-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/11-lounge.png](<design/room-studies/11-lounge.png>) | 제안·검증 이력 | 11-lounge.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/12-quota-people.png](<design/room-studies/12-quota-people.png>) | 제안·검증 이력 | 12-quota-people.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/12-quota.png](<design/room-studies/12-quota.png>) | 제안·검증 이력 | 12-quota.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/README.md](<design/room-studies/README.md>) | 제안·검증 이력 | room-studies: 실제 에셋 기반 배치·동선 시안 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/README.md](<design/README.md>) |
| [docs/design/room-studies/gallery-verification.json](<design/room-studies/gallery-verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (rooms, images, assetHashes, gallery, errors) | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/layout.json](<design/room-studies/layout.json>) | 제안 | 시안 배치·제작 계획 데이터 (version, date, projection, notes, studies) | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/overview.png](<design/room-studies/overview.png>) | 제안·검증 이력 | overview.png: 합성 배치 시안·검사 화면 | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/review-board.html](<design/room-studies/review-board.html>) | 제안 | 시안·에셋 비교 갤러리 또는 모의 화면 | 시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/review-manifest.json](<design/room-studies/review-manifest.json>) | 검증 이력 | 파일·참조·출처/선택 기록 (배열 24개) | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |
| [docs/design/room-studies/verification.json](<design/room-studies/verification.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (rooms, images, assetCount, errors, reports) | 이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님 | [docs/design/room-studies/README.md](<design/room-studies/README.md>) |

### docs/design/runtime

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/runtime/desktop.png](<design/runtime/desktop.png>) | 검증 이력 | desktop.png: 구현·회귀 비교 캡처 | 초기 단계 이력. 전체 공간·종별 후속 구현과 구분 | [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) |
| [docs/design/runtime/library.png](<design/runtime/library.png>) | 검증 이력 | library.png: 구현·회귀 비교 캡처 | 초기 단계 이력. 전체 공간·종별 후속 구현과 구분 | [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) |
| [docs/design/runtime/mobile.png](<design/runtime/mobile.png>) | 검증 이력 | mobile.png: 구현·회귀 비교 캡처 | 초기 단계 이력. 전체 공간·종별 후속 구현과 구분 | [docs/design/LIBRARY_RUNTIME.md](<design/LIBRARY_RUNTIME.md>) |

### docs/design/verification-layout

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/design/verification-layout/result.json](<design/verification-layout/result.json>) | 검증 이력 | 검사·측정·캡처 메타데이터 (date, scope, tests, typecheck, build) | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) |
| [docs/design/verification-layout/server-desktop.png](<design/verification-layout/server-desktop.png>) | 검증 이력 | server-desktop.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) |
| [docs/design/verification-layout/server-mobile.png](<design/verification-layout/server-mobile.png>) | 검증 이력 | server-mobile.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) |
| [docs/design/verification-layout/verification-desktop.png](<design/verification-layout/verification-desktop.png>) | 검증 이력 | verification-desktop.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) |
| [docs/design/verification-layout/verification-mobile.png](<design/verification-layout/verification-mobile.png>) | 검증 이력 | verification-mobile.png: 구현·회귀 비교 캡처 | 기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인 | [docs/design/VERIFICATION_LAYOUT.md](<design/VERIFICATION_LAYOUT.md>) |

### docs/provenance

| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |
| --- | --- | --- | --- | --- |
| [docs/provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md](<provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md>) | 현재 기준·검증 안내 | U047 명시 로컬 설치 도구의 버전·파일/lock·license/notice SHA receipt | 현재 선택 파일 증빙이며 과거 실행 귀속·법률 권리 승인·전체 플랫폼 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/floor-v4-legacy.json](<provenance/floor-v4-legacy.json>) | 검증 이력 | 기존 floor-v4 후보 파일의 해시·출처 반입 기록 | 과거 실행 정보·권리 미확인. runtimeReady 검증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/floor-v4-reviews-import-audit.json](<provenance/floor-v4-reviews-import-audit.json>) | 검증 이력 | 리뷰 출력 경로·선언 해시 및 5 manifest 전후 제한 집계 | 89 참조 미해결·mobile 후보 49건 미병합. 전체 저장소/권리 완료 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/floor-v4-reviews-legacy.json](<provenance/floor-v4-reviews-legacy.json>) | 검증 이력 | 기존 floor-v4 리뷰 출력 26개와 manifest의 보완 해시 기록 | 과거 실행·권리 unknown. 재생성·시각·runtimeReady 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/full-v3-import-audit.json](<provenance/full-v3-import-audit.json>) | 검증 이력 | full-v3 39레코드의 명시적 경로·선언 해시·누락 감사 | 176 참조 중 28 native 미해결. 원본 보존·제한 조사이며 실행/권리 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/full-v3-legacy.json](<provenance/full-v3-legacy.json>) | 검증 이력 | full-v3 manifest의 원본·프롬프트·참조 108파일 해시 반입 | native 28개·과거 실행·권리 unknown. 전체 자료 이관 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/mechanical-transform-acceptance-2.json](<provenance/mechanical-transform-acceptance-2.json>) | 검증 이력 | 추가5개 runtime·가구·room-study·waiting 변환 UUID/도구/단계/해시 요약 | 앞선14개와 분리한 실행 이력. 원본 run은 ignored output이며 공개 채택·시각/권리 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/mechanical-transform-acceptance-3.json](<provenance/mechanical-transform-acceptance-3.json>) | 검증 이력 | 추가6개 파일검증/production recipe와 runtime4단계의7회 UUID·도구·해시 요약 | 기계25개 recipe의 후속 이력. ignored 원본 run·기존 snapshot 포함. 공개 채택·시각/권리 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/mechanical-transform-acceptance-4.json](<provenance/mechanical-transform-acceptance-4.json>) | 검증 이력 | 추가6개 floor/mobile/작업 집합 recipe 실제 UUID·도구·해시·실패2회 요약 | 총31개 recipe 중 후속6개 실행. 기존 snapshot 포함·원본 권리/시각/GPU 피크 인증·공개 채택 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/mechanical-transform-acceptance.json](<provenance/mechanical-transform-acceptance.json>) | 검증 이력 | 검토된14개 기계 변환 실행 UUID·source/tool/hash·snapshot·로컬 sidecar 요약 | 원본 run은 ignored output. 전체 해시 재감사·새 창작/과거 실행·시각/권리 인증이나 공개 채택 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/mobile-v1-import-audit.json](<provenance/mobile-v1-import-audit.json>) | 검증 이력 | 기존 mobile-v1 기록의 바이트 동일 분리와 전후 제한 집계 | proof·과거 실행·권리 unknown. 전체 이관/수용 gate 완료 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/mobile-v1-legacy.json](<provenance/mobile-v1-legacy.json>) | 검증 이력 | 기존 mobile-v1 원본·프롬프트·참조·catalog 50개 파일 반입 | 과거 실행·권리·루트 proof 및 catalog 내부 출력 미검증 | [docs/README.md](<README.md>) |
| [docs/provenance/native-source-history-audit.json](<provenance/native-source-history-audit.json>) | 검증 이력 | 원88개 basename의 명시 로컬 reachable Git 이력 조회·경계/한계 | 원본 부재·과거 창작 실행·권리 인증 아님. reflog/unreachable/다른 사용자 폴더는 범위 밖 | [docs/README.md](<README.md>) |
| [docs/provenance/root-design-source-import-audit.json](<provenance/root-design-source-import-audit.json>) | 검증 이력 | root manifest의 253참조·선언 해시·누락 감사 | 58 native 경로 미해결. 해시 무결성만 확인하며 시각/실행/권리 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/root-design-source-legacy.json](<provenance/root-design-source-legacy.json>) | 검증 이력 | root design-source 58레코드의 원본·프롬프트·참조 120파일 해시 | sourceFile 58개·과거 실행·권리 unknown. 전체 폴더 이관 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/runtime-v1-legacy.json](<provenance/runtime-v1-legacy.json>) | 검증 이력 | runtime-v1 원본·프롬프트·참조 7파일의 legacy 해시 반입 | sourceFile 2개·과거 실행·권리 unknown. 전체 이관/런타임 인증 아님 | [docs/README.md](<README.md>) |
| [docs/provenance/unresolved-reference-audit.json](<provenance/unresolved-reference-audit.json>) | 검증 이력 | 미확인 89참조의 유형·중복·추적 파일/텍스트 대조와 proof 해시 | 88 native 위치·실행·권리 unknown. root HTML은 허용 범위 밖이며 미해결 count 유지 | [docs/README.md](<README.md>) |
