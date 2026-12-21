import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkStageAcceptance } from './check-stage-acceptance.mjs';

// 문서 성격은 본문의 적용 범위를 검토한 분류다. 새 본문 문서는 반드시 아래에 등록한다.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const register = 'docs/DOCUMENT_REGISTER.md';
const records = new Map();
function define(file, tags, role, boundary) {
  records.set(`docs/${file}`, { tags, role, boundary });
}
define('provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md', '현재 기준·검증 안내', 'U047 명시 로컬 설치 도구의 버전·파일/lock·license/notice SHA receipt', '현재 선택 파일 증빙이며 과거 실행 귀속·법률 권리 승인·전체 플랫폼 인증 아님');
define('design/SESSION_CONTEXT.md', '현재 기준·검증 안내', 'U015 Codex·Claude 제한 기록 모델·브랜치의 수집/공개/작업대 표시', '현재 실행 모델·Git 상태·비용 인증 아님. Work·실제 공급자/기기 미관측은 별도 표시');

define('design/TASK_DEPENDENCIES.md', '현재 기준·검증 안내', 'U026 선행·파일/검토/검사·slot dry-run과 선택적 새 소유 실행 게이트', '수동 완료·기록상 검사와 실제 업무 성공 분리. 자동 시작·기존 세션 제어·실기기 수용 아님');
define('design/LOCAL_DOC_SEARCH.md', '현재 기준·검증 안내', 'U019 metadata CLI와 별도 본문 허용5문서·수동 노트·정제 History 로컬 검색/명시 원문', '전체 홈/미허용 문서·비공개 추론·원격 공개 없음. 분류·상한/부분 범위와 실제 검색 품질 구분');
define('design/HISTORY_REVIEW.md', '현재 기준·검증 안내', 'U021 고정 사본/논리 타임라인·7형식과 U022 조건부 도구 결과/UTC 밀도/물리 세대 언급 분석', '실제 Office 과거 화면·도구 재실행·전체 상태/시계차 인증 아님. 표본/형식/취소·버전 무효화 한계 유지');
define('design/NAVIGATION_HELP.md', '현재 기준·검증 안내', 'U015 카드 탐색·U017 전역 명령 팔레트/5동작·프로젝트/목록 찾기·초점 이동', '자동 실행·원문 검색/조회 확장 아님. PC/터치 브라우저와 실제 IME·NVDA·실기기 수용 구분');
define('design/PROJECT_PINS.md', '현재 기준·검증 안내', 'U018 범위별 지속 핀/북마크·개인 이름/색·기록 checkout 구역', 'origin/workspace/자료세대는 머신 인증 아님. 손상 저장 덮어쓰기·서버/장치 동기화 없음');
define('design/SESSION_TIMES.md', '현재 기준·검증 안내', 'U015 PC·모바일 수신 시각 정보 구분', '실제 작업 시간·시계 정확도·완료 인증 아님. Work 목록 시각과 턴 시작 대응 분리');
define('design/TOOL_REQUEST_SUMMARY.md', '현재 기준·검증 안내', 'U015 PC·모바일 작업대의 수신 도구 요청 표식 구성', '실제 동시 실행·전체 호출·직원 수·완료 판정 아님. 실기기 수용은 별도 미확인');
define('design/SESSION_TASK_LINKS.md', '현재 기준·검증 안내', 'U015 공통5영역/중앙 작업대·수동 담당/완료 카드·버전 확인 왕복', '수동 카드·관측/Work·이력 조건 준비와 실제 작업·완료·권한 분리. 실기기·스크린리더 별도 미검증');
define('design/FILE_IDENTITY_LIMITS.md', '현재 기준·검증 안내', 'U014 기본-off 물리 파일 ID·사건 binding·제한 기록상 겹침 advisory', '실제 쓰기 시간·충돌 인증·잠금·소유권·자동 중단 아님. 수동 선언/과거 복원과 분리');
define('CURRENT_CONTRACT.md', '현재 기준', '제품 지원·로컬/원격 접근·12방/40 작업점·모바일의 코드 대응', '문서별 코드 대조 기준 참조. 후보 검증·기능 통합·실제 운영·장시간 후속 검증을 구분');
define('READING_CURRENT_AND_HISTORY.md', '관리 안내', 'A07/A09/A10의 계약·연구·검증 이력 읽기 경계와 처분', '원문 보존 및 범위별 정리. 전체 문장·외부 출처·모든 캡처 재검증이 아님');
define('U011_VISUAL_REVIEW_2026-11-01.md', '검증 이력', '합성 데스크톱 12방 자동 검사와 직접 이미지 검토', '정적 표본만 확인. 고정 golden·차이 이미지·전체 조합·실기기 미완료');
define('ARTIFACT_PROVENANCE.md', '현재 기준·관리 안내', 'U008 공통 sidecar·과거 자료 반입·P0 보고서/목록·검토된 기계 변환/캡처/아이콘 staging', '일부 등록 recipe만 확인. 전체 시각·이관·자동 기록·권리 미완료');
define('P0_REGRESSION_SCOPE.md', '현재 기준·검증 안내', 'P0 순차 검사·보고서 출처와 Hook 역순·삭제 복구 회귀', '기준 실행과 #166 수용을 구분. 과거 목록·장시간 시험은 별도');
define('provenance/root-design-source-legacy.json', '검증 이력', 'root design-source 58레코드의 원본·프롬프트·참조 120파일 해시', 'sourceFile 58개·과거 실행·권리 unknown. 전체 폴더 이관 아님');
define('provenance/root-design-source-import-audit.json', '검증 이력', 'root manifest의 253참조·선언 해시·누락 감사', '58 native 경로 미해결. 해시 무결성만 확인하며 시각/실행/권리 인증 아님');
define('provenance/full-v3-legacy.json', '검증 이력', 'full-v3 manifest의 원본·프롬프트·참조 108파일 해시 반입', 'native 28개·과거 실행·권리 unknown. 전체 자료 이관 아님');
define('provenance/full-v3-import-audit.json', '검증 이력', 'full-v3 39레코드의 명시적 경로·선언 해시·누락 감사', '176 참조 중 28 native 미해결. 원본 보존·제한 조사이며 실행/권리 인증 아님');
define('provenance/mobile-v1-legacy.json', '검증 이력', '기존 mobile-v1 원본·프롬프트·참조·catalog 50개 파일 반입', '과거 실행·권리·루트 proof 및 catalog 내부 출력 미검증');
define('provenance/unresolved-reference-audit.json', '검증 이력', '미확인 89참조의 유형·중복·추적 파일/텍스트 대조와 proof 해시', '88 native 위치·실행·권리 unknown. root HTML은 허용 범위 밖이며 미해결 count 유지');
define('provenance/current-source-reference-mapping.json', '현재 기준·검증 이력', '기존88개 이미지 참조의 선언SHA 동일 보존별칭·사용자 ChatGPT창작 확인과 root proof 메타데이터 연결', '옛audit/manifest 불변. exec원본·과거모델/시각 미확인, 검색2GiB중단·부분범위 및 user-attested와 법적감사 구분');
define('provenance/mechanical-transform-acceptance.json', '검증 이력', '검토된14개 기계 변환 실행 UUID·source/tool/hash·snapshot·로컬 sidecar 요약', '원본 run은 ignored output. 전체 해시 재감사·새 창작/과거 실행·시각/권리 인증이나 공개 채택 아님');
define('provenance/mechanical-transform-acceptance-2.json', '검증 이력', '추가5개 runtime·가구·room-study·waiting 변환 UUID/도구/단계/해시 요약', '앞선14개와 분리한 실행 이력. 원본 run은 ignored output이며 공개 채택·시각/권리 인증 아님');
define('provenance/mechanical-transform-acceptance-3.json', '검증 이력', '추가6개 파일검증/production recipe와 runtime4단계의7회 UUID·도구·해시 요약', '기계25개 recipe의 후속 이력. ignored 원본 run·기존 snapshot 포함. 공개 채택·시각/권리 인증 아님');
define('provenance/mechanical-transform-acceptance-4.json', '검증 이력', '추가6개 floor/mobile/작업 집합 recipe 실제 UUID·도구·해시·실패2회 요약', '총31개 recipe 중 후속6개 실행. 기존 snapshot 포함·원본 권리/시각/GPU 피크 인증·공개 채택 아님');
define('provenance/native-source-history-audit.json', '검증 이력', '원88개 basename의 명시 로컬 reachable Git 이력 조회·경계/한계', '원본 부재·과거 창작 실행·권리 인증 아님. reflog/unreachable/다른 사용자 폴더는 범위 밖');
define('provenance/mobile-v1-import-audit.json', '검증 이력', '기존 mobile-v1 기록의 바이트 동일 분리와 전후 제한 집계', 'proof·과거 실행·권리 unknown. 전체 이관/수용 gate 완료 아님');
define('provenance/runtime-v1-legacy.json', '검증 이력', 'runtime-v1 원본·프롬프트·참조 7파일의 legacy 해시 반입', 'sourceFile 2개·과거 실행·권리 unknown. 전체 이관/런타임 인증 아님');
define('provenance/floor-v4-reviews-legacy.json', '검증 이력', '기존 floor-v4 리뷰 출력 26개와 manifest의 보완 해시 기록', '과거 실행·권리 unknown. 재생성·시각·runtimeReady 인증 아님');
define('provenance/floor-v4-reviews-import-audit.json', '검증 이력', '리뷰 출력 경로·선언 해시 및 5 manifest 전후 제한 집계', '89 참조 미해결·mobile 후보 49건 미병합. 전체 저장소/권리 완료 아님');
define('provenance/floor-v4-legacy.json', '검증 이력', '기존 floor-v4 후보 파일의 해시·출처 반입 기록', '과거 실행 정보·권리 미확인. runtimeReady 검증 아님');
define('design/SESSION_RELATIONS.md', '현재 기준·검증 안내', 'U012 직접/제한 탐색과 받은 관계 최대5000개 전체 트리/cluster·색·검색', '목록 밖 부모·중복/순환·공급자/프로젝트 경계 유지. 실제 팀·위임·수명·가용성 인증/전체 원본 조회 아님');
define('design/OBSERVER_HEALTH.md', '현재 기준·검증 안내', 'U004 건강도·명시 snapshot doctor와 U001 선택파일 메타데이터 진단', '설치/실행 결합·등록·생존·완료 인증 아님. 실환경 시계/지연 수용 후속');
define('design/OBSERVATION_DATA_BOUNDARY.md', '현재 기준·검증 안내', '관찰·건강도·U015 문맥 DTO의 허용 필드·상한과 로컬·원격 직렬화 경계', '전체 기존 snapshot 무누출·실제 런타임·운영 인증 보장 아님');
const current = '현재 기준·검증 이력';
const history = '검증 이력';
const proposal = '제안';
const research = '연구·제안';
const runtime = '기록된 구현 범위만 적용. 운영 가동·배포 성공은 별도 확인';
const visual = '시각 검토용 예시. 실제 관측·정확한 치수·구현 완료의 근거가 아님';
define('README.md', '관리 안내', '주요 문서의 역할·우선순위와 통합 원칙', '전체 파일 목록은 이 대장, 현재 계약은 코드·루트 README와 대조');
define('design/VISUAL_REGRESSION.md', '현재 기준·검증 안내', '고정 Windows/Chromium 시각 캡처·수동 승인 immutable baseline·차이 비교와 합성 시연', '합성 자료·직접 검토 범위와 환경 일치를 구분. 실제 업무/기기/권리 인증이나 자동 baseline 교체 없음');
define('DOCUMENT_REGISTER.md', '관리 안내', 'docs 전체 파일의 역할·자료 구분·적용 한계와 누락 검사', '목록 조사이며 모든 본문·외부 출처·실행 결과의 최신성 재검증은 아님');
define('IMPROVEMENT_BACKLOG.md', '제안·관리 안내', '전체 개선 88개 통합 적용 항목의 P0~P4·현행 범위·선행·완료 기준', '기존 첫 구현·원본 조사를 보존한 적용 판단. 구현 승인·성능/배포 성공의 증거가 아님');
define('IMPROVEMENT_CHECKLIST.md', '제안·관리 안내', '통합 개선 88개 항목의 우선순위별 실행 체크·수동 진행 기록', '체크는 제안된 확장/정비의 완료 확인. 기존 제한 기능·문서 생성·배포/권한 승인을 완료로 확대하지 않음');
define('U027_STAGE_ACCEPTANCE.md', '제안·검증 이력', 'U027 관찰·업무·인지·사회 4단계와 최초 POC 3개·지표 15개별 입력·실측·잔여 조건', '문서 수용과 단계 합격, 허가·구현·배포·성능을 분리. 합성 회복·CI 소크는 U009 8시간 수용을 충족하지 않음');
define('IMPROVEMENT_BACKLOG.json', '제안·관리 안내', '통합 개선의 기준 데이터·525개 원본 대응·의존성·출처 hash', '구조 검사는 의미 통합/우선순위의 객관적 진실성을 보증하지 않음. A12 오탐 제외 유지');
define('DOCS_AUDIT_PLAN.md', '검증 이력·제안', '기준852개 본문·코드 대조 조사와 문서별 갱신·보존 계획', '기준f2c15a8의 주요 코드 관련 주장·경계 조사. 모든 문장·외부 연구·픽셀의 현재 진실성 인증이 아님');
define('DOCS_AUDIT_EVIDENCE.json', '검증 이력', '기준852개 파일 조사·해시·중복·83개 문서별 처분의 고정 스냅샷', '자동 후보와 확정 문제를 구분. 현재 전체 문서 수·최신 운영 상태와 구분');
define('FEATURE_ADOPTION_RESEARCH.md', research, '선별1차자료 기반 기능18개 도입 후보와 적용 조건', '조사 당시 README/명세·일부 코드·소규모 실험. 전체 구현·외부 실행 검증이 아님');
define('FEATURE_RESEARCH_SOURCES.json', '연구·검증 이력', '18개 후보의 외부 원문·blob·로컬 소실험·참조 후보 목록', '선별 조사 스냅샷이며 후보 URL 전체의 내용·권리·실행 검증이 아님');
define('AI_OFFICE_REFERENCE_CENSUS.md', research, 'AI Office 원문 73개 URL의 활용점·코드 대응·제약', '원 URL 72개/공식 대체1개 확인. 포크·제품 중복과 설명/실행을 구분');
define('AI_OFFICE_REFERENCE_CENSUS.json', '연구·검증 이력', '98회 링크·73개 URL·243개 활용점·확인 방법과 가능한 blob SHA', '전수 목록 대조의 근거. README/제품 설명을 코드 전체·성능·실행 검증으로 승격하지 않음');
define('INTEGRATED_IMPLEMENTATION_REGISTER.md', research, '통합 연구서 구현·기반·정책·검증·실험138개 항목과 코드 출발점', '독립 신규 기능 수·외부 자료 재검증·장기 설계 구현 완료와 구분');
define('INTEGRATED_IMPLEMENTATION_REGISTER.json', '연구·검증 이력', '138개 항목의 원문 절/행·코드 출발점·절별 대응·평가 지표', '절 단위 연결은 자연어 의미의 자동 완전성·현재 기능 실행 검증과 구분');
define('REMOTE_ACCESS.md', '현재 기준', '개인 휴대폰 조회 전용 중계·ngrok·운영 갱신 절차', '로컬 비밀 설정과 실제 외부 인증 성공은 별도 확인');
define('관찰기_확정범위_Claude_휴대폰_로드맵.md', '현재 기준·검증 이력·제안', '현행 계약 진입점과 초기 승인·Claude/휴대폰 제안 보존', '초기 본문의 미구현·범위 설명은 당시 기록. 현재 계약은 CURRENT_CONTRACT와 코드로 구분');
define('아이소메트릭_화면_공간_행동_기준.md', '현재 기준·연구·제안', '화면·방·활동 표현 원칙과 시각 레퍼런스', '후속 배치·접점 문서가 세부 좌표와 가림을 대체할 수 있음');
define('구현_검증이력_관찰한계.md', history, '기능별 구현·회귀 검증·관측 한계의 누적 이력', '과거 통과 기록은 현재 테스트·운영 상태의 증거가 아님');
define('이벤트_복구_실행관리_설계제안.md', research, '이벤트·복구·실행 관리의 초기 설계', '전체 Task/Run/Approval/Scheduler가 현재 구현됐다는 뜻이 아님');
define('렌더링_실행관리_협업_구조조사.md', research, '렌더러·맵·실행·worktree·협업의 초기 조사', '제안 타입·일정·성능 예시를 현재 계약으로 사용하지 않음');
define('공개구현_비교_초기설계_조사.md', research, '공개 구현 비교와 초기 제품·시각 설계', '조사 당시 설명. 외부 실행·벤치마크 결과와 구분');
define('동물직원_미니어처사무실_디자인제안.md', research, '동물 캐릭터·가구·제작 순서의 개선 방향', '당시 화면 진단이며 현재 DESIGN을 바꾸는 확정안이 아님');
define('공간확장_작업분해_공동검토_GitHub_설계제안.md', proposal, '공간 확장·작업 분해·공동 검토·GitHub 연동 제안', '후속 첫 구현과 장기 자동화 제안을 분리. 전용 계약 우선');
define('미도입기능_우선순위_도입제안.md', '제안·검증 이력', '후속 10개 묶음의 우선순위와 도입 후 전용 문서 연결', '1~10순위의 제한된 첫 구현과 원래 제안 전체를 구분');
define('AI직원_로컬LLM_Codex_분담설계_조사.md', research, '로컬 직원 상태·기억과 Codex 실행·자원 분담', '모델 설치·성능 측정·유료 실행 완료 기록이 아님');
define('AI직원_성격_관계_기억_연구설계.md', research, '성격·감정·관계·기억·성장·저장·평가 설계', '연구 확인·설계 제안·가상 예시를 본문 표기로 구분');
define('YBH_Company_AI_Agent_Office_Research.md', '연구', '보존 원문: 공개 가상 사무실·수집 기술 참고자료', '2026-10-28 조사 원문. 현재 프로젝트 대응은 웹 조사·통합 로드맵 우선');
define('YBH_Company_Integrated_Research_2026-10-28.md', research, '보존 원문: 관측·협업·인지·관계·자율 사회의 장기 기술 설계', '실제 저장소 검사·모델 벤치마크·구현 검증 결과가 아님');
define('YBH_Company_Pre10_Research_2026-10-28.md', research, '보존 원문: 초기 기획·조사·레퍼런스의 이력', '2026-10-20~21 전후 구상. 현재 구현 상태를 재검사한 결과가 아님');
define('에이전트세션_가상사무실_웹조사_통합로드맵.md', research, '공개 구현·공식 수집 경로·현재 코드 대응과 단계별 도입 조건', '2026-10-28 조사 근거. 외부 실행·후속 기능 완료와 구분');
define('참조저장소_자료_출처목록.md', '연구·관리 안내', '외부 저장소·게시물·공식 문서·시각 자료의 출처 진입점', '자료 검토와 실제 코드·이미지 도입을 구분');

const features = {
  ATTENTION: '입력 요청·명시적 권한 Hook·실패 사건·기본-off 선택 알림', GITHUB_STATUS: '명시적 PR 검사/주석·파일 hash/HEAD blob·수동 검토와 diff 연결',
  HISTORY_HANDOFF: '과거 조회/인계·자료 버전/삭제 무효화·명시 보관 preview/apply·선택 native 정제 사본', HOOK_OBSERVER: '선택적 Hooks 관찰·등록/복구·v1/v2 어댑터·값 없는 입력 진단',
  STAFF_PROFILES: '직원 프로필·수동 프로젝트 노트', LAYOUT_EDITOR: '공통 방 배치 편집·접점 검증 도구',
  USAGE_EVIDENCE: '로컬 사용량/한도·별도 기간 원장·사용자 버전 요율의 비용 시나리오', OWNED_EXECUTION: '사용자 시작형 읽기 전용 단일 실행',
  MEMORY_RETRIEVAL: '수동 기억 검색·출처 기반 규칙 제안', REVIEW_MEETINGS: '두 역할·한 파일 버전의 자동 검토 실험',
};
for (const [name, role] of Object.entries(features)) define(`design/${name}.md`, current, role, runtime);
define('design/PRIORITY_RELEASE.md', current, '출시·검증·작업 및 검토 생성·편집·삭제 보호 계약', '절차와 실제 배포 결과는 구분. opt-in·실행 전 확인 유지');
define('design/README.md', '관리 안내·제안', '콘셉트 시안·프롬프트·출처 manifest의 통합 목록', visual);
define('design/ASSETS.md', '제안·검증 이력', '첫 두 공간 정적 포즈·개별 가구 후보와 출처', '원본 후보·배포 이미지·런타임 적용을 구분');
define('design/ASSET_LAB.md', history, '고정 예시를 쓰는 소규모 Canvas 검증실 결과', '관제 API·운영 데이터 연결 결과가 아님');
define('design/FLOOR_ASSETS.md', '제안·검증 이력', '연결형 플로어의 추가 원본 에셋 후보 13종', '알파·이음매·배치 보정 전 후보. 앱 반영 완료와 구분');
define('design/IMPLEMENTATION_PLAN.md', proposal, '디자인 반영·제작·도구 준비 계획', '미구현 설명은 당시 계획. 후속 FULL_OFFICE 및 접점 문서와 대조');
define('design/TOOLCHAIN.md', '현재 기준·검증 이력', 'design:check 기본 계획과 Windows x64 전체 11건·Blender 및 Firefox 3건의 명시 실행', '2026-12-21 도구 검사 통과와 10월 실패 이력 구분. 앱 시각 검수·배포 권리 제외');
define('design/FULL_IMPLEMENTATION.md', history, '전체 디자인 구현 진행표와 결과 문서 연결', '2026-10-25 진행 이력. FULL_OFFICE 이후 보완 문서 우선');
define('design/FULL_OFFICE.md', history, '12개 공간·16종·대표 작업석·보행 첫 통합 결과', 'NAVIGATION 및 이후 가구·접점 문서가 세부 제한을 대체');
define('design/LIBRARY_RUNTIME.md', history, '자료실·직원 4종의 첫 실제 화면 연결 결과', '초기 단계 이력. 전체 공간·종별 후속 구현과 구분');
define('design/CONNECTED_FLOOR.md', current, '중앙 공동 공간·방·복도 연결과 조율·검증 기록', runtime);
define('design/NAVIGATION.md', current, '착석·가림·자산 안정성·복도·카메라·합성 성능 보완', '측정 조건·기록 시점에 한정. 이후 배치·접점 문서와 대조');
define('design/VERIFICATION_LAYOUT.md', current, '검증 전용 평면·서버실 다중 작업점·탭별 카메라', runtime);
define('design/MOBILE_ASSETS.md', '제안·검증 이력', '모바일 초상·프레임·작업석 에셋과 초기 조합 검사', '실제 모바일 UI는 mobile-runtime 이후 문서 우선');
define('design/THOUGHT_PROGRESS.md', '현재 기준·검증 이력·제안', '공개 생각·진행 요약의 허용 범위·구현 계획과 검증', '비공개 분석 수집·완료 자동 판정·Work 내부 이벤트 지원과 구분');

const groups = {
  'action-cycles': ['기물별 대기·열람·조작 및 반복 동작', runtime],
  'close-reach': ['가까운 작업 위치·고정 길이 팔·팔꿈치 경로', '팔 비율 기준 유지. 이후 contact-surfaces의 접촉·가림 보완과 함께 적용'],
  'contact-poses': ['착석·종별 체형·손목과 도구 접점', '이전 정적 뒤쪽 자세 제한 대체. 이후 action-cycles·contact-surfaces와 대조'],
  'contact-surfaces': ['실제 표면 접촉·키오스크 접근·손과 소품 가림', '2026-10-28 #119 접점 보완. 관측 자격·성공 판정 경계 유지'],
  'room-ergonomics': ['방별 가구 사용 면·의자·네 자리 원탁과 대기 위치', '이전 고정 의자·키보드 트레이 제한 대체. 이후 착석·접점 보완과 대조'],
  'layout-phase1': ['시안의 공유 방 배치와 독립 가구 첫 반영', '첫 배치 반영 이력. 이후 가구·착석·접점 문서 우선'],
  interactions: ['착석·기물 접점·접근과 이석의 초기 보완', '키보드 트레이·원탁 뒤 두 자리 제한은 이후 room-ergonomics/contact-poses가 대체'],
  'mobile-runtime': ['실제 App 모바일 관측 화면·snapshot/SSE·상태 보존', '초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체'],
  'mobile-waiting': ['모바일 연결 갱신·생각과 대기 자리', '갱신은 snapshot/SSE 교체. 실제 방·휴식·내부 추론과 구분'],
  'mobile-layout-fix': ['모바일 카드 상단 정렬·가로 필터·본문 배치', runtime],
  'mobile-room-interactions': ['모바일 12개 방·공유 가구·16종 기물 상호작용', '이전 간략 3종 작업석을 대체. 데스크톱·수집기·운영 DB 변경과 구분'],
};
for (const [folder, [role, boundary]] of Object.entries(groups)) define(`design/${folder}/README.md`, current, role, boundary);
define('design/mobile-runtime/README.md', current, '실제 App 모바일 관측 화면·snapshot/SSE·상태 보존·명시 Android OS/CDP/PWA 연결', '초기 3종 작업석·방당 한 명 설명은 mobile-room-interactions가 대체. emulator 계획/합성 protocol/실제 OS·PWA 추가 검증과 원 실기 Wi-Fi/LTE 수용 구분');
for (const folder of ['room-studies', 'room-studies-v2', 'office-proposal']) {
  define(`design/${folder}/README.md`, '제안·검증 이력', `${folder}: 실제 에셋 기반 배치·동선 시안`, folder === 'room-studies' ? '이전 비교안. room-studies-v2로 보완했으며 운영 적용 결과가 아님' : '시안·합성 예시의 검사. 운영 관측·예약 연결 완료와 구분');
}
define('design/2026-10-23-room-concepts/README.md', '제안·관리 안내', '기존 공간 콘셉트 8종 제작 묶음의 보존 안내', visual);
define('design/details/README.md', '제안·관리 안내', '상세 시안 52개 선택본과 수정 전 16개의 목록', visual);
define('design/details/COMMON.md', '제안', '상세 시안 제작 범위·공통 비율·상태 표현 기준', '해당 시안 제작 기준. 실제 치수·CSS 크기·앱 계약으로 확정하지 않음');
define('design/details/VERIFICATION.md', history, '상세 시안 목표·파일·참조·선택본의 완료 검토', '시안 파일 검토와 실제 앱의 충돌·동작 검증은 별도');
const rooms = ['01-library','02-development','03-user-briefing','04-planning-room','05-information-search','06-server-room','07-inspection-room','08-testing-room','09-shared-review','10-production-studio','11-break-lounge','12-quota-waiting','13-floor-layout'];
for (const room of rooms) define(`design/details/${room}/README.md`, '제안·검증 이력', `${room}: 상세 시안 선택·차이·시각 검토 기록`, visual);
for (const file of ['interactions/REVIEW.md','layout-phase1/REVIEW.md','office-proposal/REVIEW.md','mobile-runtime/code-review.md','mobile-runtime/ui-review.md','mobile-waiting/finish-review.md','mobile-layout-fix/finish-review.md','mobile-v1/review.md']) {
  define(`design/${file}`, history, `${file}: 독립 코드·화면 심사 기록`, '당시 제공된 코드·캡처와 심사 범위에 한정. fix/ship을 현재 전체 제품 판정으로 전용하지 않음');
}

function walk(folder) {
  return readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap(item => {
    const file = `${folder}/${item.name}`;
    if (item.isSymbolicLink()) throw new Error(`심볼릭 링크는 범위 확인 필요: ${file}`);
    return item.isDirectory() ? walk(file) : [file];
  });
}
const files = [...new Set([...walk('docs'), register])].sort();
const fileSet = new Set(files);
for (const file of records.keys()) if (!fileSet.has(file)) throw new Error(`삭제·이동된 분류 항목: ${file}`);
const legacyOwners = {
  foundation: 'FULL_IMPLEMENTATION.md', full: 'FULL_OFFICE.md', lab: 'ASSET_LAB.md',
  runtime: 'LIBRARY_RUNTIME.md', navigation: 'NAVIGATION.md', 'connected-floor': 'CONNECTED_FLOOR.md',
  'verification-layout': 'VERIFICATION_LAYOUT.md', 'mobile-v1': 'MOBILE_ASSETS.md',
};
const proofOwners = {
  'attention-verification.json':'ATTENTION.md','github-verification.json':'GITHUB_STATUS.md',
  'history-handoff-proof.json':'HISTORY_HANDOFF.md','hook-observer-proof.json':'HOOK_OBSERVER.md',
  'staff-profiles-proof.json':'STAFF_PROFILES.md','layout-editor-proof.json':'LAYOUT_EDITOR.md',
  'owned-execution-proof.json':'OWNED_EXECUTION.md','review-meeting-proof.json':'REVIEW_MEETINGS.md',
  'memory-evaluation.json':'MEMORY_RETRIEVAL.md','toolchain-verification.json':'TOOLCHAIN.md',
  'asset-verification.json':'ASSETS.md','asset-lab-verification.json':'ASSET_LAB.md',
  'floor-asset-verification.json':'FLOOR_ASSETS.md','library-runtime-verification.json':'LIBRARY_RUNTIME.md',
  'office-foundation-verification.json':'FULL_IMPLEMENTATION.md','navigation-verification.json':'NAVIGATION.md',
  'full-office-verification.json':'FULL_OFFICE.md','full-art-verification.json':'FULL_OFFICE.md',
  'runtime-asset-verification.json':'LIBRARY_RUNTIME.md','production-asset-verification.json':'ASSETS.md',
  'full-working-set.json':'FULL_OFFICE.md',
};
function ownerFor(file) {
  const planningOwners = {'IMPROVEMENT_BACKLOG.json':'IMPROVEMENT_BACKLOG.md','DOCS_AUDIT_EVIDENCE.json':'DOCS_AUDIT_PLAN.md','FEATURE_RESEARCH_SOURCES.json':'FEATURE_ADOPTION_RESEARCH.md','AI_OFFICE_REFERENCE_CENSUS.json':'AI_OFFICE_REFERENCE_CENSUS.md','INTEGRATED_IMPLEMENTATION_REGISTER.json':'INTEGRATED_IMPLEMENTATION_REGISTER.md'};
  if (path.posix.dirname(file) === 'docs' && planningOwners[path.posix.basename(file)]) return `docs/${planningOwners[path.posix.basename(file)]}`;
  if (file === register) return 'docs/README.md';
  if (proofOwners[path.posix.basename(file)] && path.posix.dirname(file) === 'docs/design') return `docs/design/${proofOwners[path.posix.basename(file)]}`;
  const sub = file.split('/')[2];
  if (legacyOwners[sub]) return `docs/design/${legacyOwners[sub]}`;
  let dir = path.posix.dirname(file);
  while (dir.startsWith('docs')) {
    const candidate = `${dir}/README.md`;
    if (candidate !== file && fileSet.has(candidate)) return candidate;
    dir = path.posix.dirname(dir);
  }
  return 'INDEX.md';
}
const textExtensions = new Set(['.md', '.txt', '.json', '.html']);
function classify(file) {
  const ext = path.posix.extname(file);
  const base = path.posix.basename(file);
  const owner = ownerFor(file);
  const scope = records.get(owner)?.tags.includes('관리 안내') ? visual : records.get(owner)?.boundary ?? visual;
  if (records.has(file)) return { ...records.get(file), owner };
  if (ext === '.md') throw new Error(`새 본문 문서의 분류가 필요합니다: ${file}`);
  if (file === 'docs/추가후보_동물_20.txt') return { tags: proposal, role: '동물 직원 추가 후보 20종과 디자인 특징의 원문 목록', boundary: '조사 당시 main 미추적 파일을 바이트 그대로 보존. 채택·제작 승인과 구분', owner: 'docs/동물직원_미니어처사무실_디자인제안.md' };
  if (ext === '.pdf') return { tags: proposal, role: 'AI 직원 회사·조직·가상 인물·관계·생활 설정집 v1.0', boundary: '가상 설정 예시. 실제 구현·모델 성능·실행 권한의 근거가 아님', owner: 'docs/AI직원_성격_관계_기억_연구설계.md' };
  if (ext === '.txt') return { tags: proposal, role: base === 'OBJECTIVE.txt' ? '상세 시안 제작 요청·승인 목표 원문' : `${base.replace(/-prompt\.txt$/, '')}: 이미지 생성·편집 프롬프트`, boundary: visual, owner };
  if (ext === '.json') {
    const data = JSON.parse(readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, ''));
    const keys = Array.isArray(data) ? `배열 ${data.length}개` : Object.keys(data).slice(0, 5).join(', ');
    const isLayout = ['layout.json','floor-plan.json','plan.json'].includes(base);
    const isSource = /manifest|^assets\.json$/.test(base);
    return { tags: isLayout ? proposal : history, role: `${isLayout ? '시안 배치·제작 계획 데이터' : isSource ? '파일·참조·출처/선택 기록' : '검사·측정·캡처 메타데이터'} (${keys})`, boundary: scope, owner };
  }
  if (ext === '.html') {
    const isRuntimeProof = /\/(interactions|mobile-room-interactions)\//.test(file);
    return { tags: isRuntimeProof ? history : proposal, role: file.includes('office-proposal/preview') ? '실행 가능한 오프라인 사무실 시안' : isRuntimeProof ? '구현 화면·접점 비교 갤러리' : '시안·에셋 비교 갤러리 또는 모의 화면', boundary: isRuntimeProof ? scope : visual, owner };
  }
  if (['.png','.webp','.webm'].includes(ext)) {
    const isConcept = file.startsWith('docs/design/details/') || path.posix.dirname(file) === 'docs/design';
    const isStudy = /\/(room-studies(?:-v2)?|office-proposal)\//.test(file);
    return { tags: isConcept ? proposal : isStudy ? '제안·검증 이력' : history, role: `${base}: ${ext === '.webm' ? '동작 검증 영상' : isConcept ? '디자인 생성 시안·수정 버전' : isStudy ? '합성 배치 시안·검사 화면' : '구현·회귀 비교 캡처'}`, boundary: isConcept ? visual : scope, owner };
  }
  throw new Error(`알 수 없는 파일 형식: ${file}`);
}
const entries = files.map(file => {
  if (textExtensions.has(path.posix.extname(file)) && file !== register) readFileSync(path.join(root, file), 'utf8');
  const record = { file, ...classify(file) };
  if (!existsSync(path.join(root, record.owner))) throw new Error(`없는 관련 안내: ${record.owner}`);
  return record;
});
const esc = value => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
const link = file => `[${esc(file)}](<${path.posix.relative('docs', file)}>)`;
const counts = new Map();
for (const { file } of entries) {
  const ext = path.posix.extname(file);
  counts.set(ext, (counts.get(ext) ?? 0) + 1);
}
const intro = `# docs 전체 파일 관리 대장

조사·분류 기준일: 2026-10-29 (한국 시간). 최초 기준: main e10eabb, 이슈 #151. 전체 **${entries.length}개 파일**을 경로별로 한 번씩 등록한다. 기준 main의 추적 파일 850개, 미추적 후보 원문 1개, 이 대장 1개로 시작했다. 이후 파일 수는 아래 검사 명령으로 갱신한다.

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
${[...counts].sort().map(([ext,count]) => `| ${ext} | ${count} |`).join('\n')}
| 전체 | ${entries.length} |

## 전체 파일 목록

경로는 저장소 루트 기준이며 각 링크로 원문을 연다. 폴더별로 나누되 모든 파일은 정확히 한 행이다.
`;
const sections = [];
for (const dir of [...new Set(files.map(file => path.posix.dirname(file)))]) {
  sections.push(`\n### ${dir}\n\n| 파일 | 구분 | 역할 | 적용 한계 | 관련 안내 |\n| --- | --- | --- | --- | --- |`);
  for (const item of entries.filter(entry => path.posix.dirname(entry.file) === dir)) {
    sections.push(`| ${link(item.file)} | ${item.tags} | ${esc(item.role)} | ${esc(item.boundary)} | ${link(item.owner)} |`);
  }
}
const output = `${intro}${sections.join('\n')}\n`;
// 대장과 기존 탐색 진입점의 로컬 파일 링크를 확인한다. 외부 URL·절 anchor의 최신성은 별도다.
let checkedLinks = 0;
for (const file of [register, 'INDEX.md', 'AGENTS.md', 'CLAUDE.md', 'docs/README.md', 'docs/design/README.md']) {
  const body = file === register ? output : readFileSync(path.join(root, file), 'utf8');
  for (const match of body.matchAll(/\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g)) {
    const target = match[1] ?? match[2];
    if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith('#')) continue;
    const local = decodeURIComponent(target.split(/[?#]/)[0]);
    const absolute = path.resolve(root, path.posix.dirname(file), local);
    if (absolute !== path.join(root, register) && !existsSync(absolute)) throw new Error(`깨진 파일 링크: ${file} -> ${target}`);
    checkedLinks++;
  }
}
if (process.argv.includes('--check')) {
  const stageLinks = checkStageAcceptance();
  console.log(`U027 합격표 검사 통과: 4단계·3개 POC·15개 지표, 로컬 링크 ${stageLinks}개 확인`);
  if (!existsSync(path.join(root, register)) || readFileSync(path.join(root, register), 'utf8').replaceAll('\r\n','\n') !== output) {
    throw new Error('문서 대장이 실제 파일·분류와 다릅니다. node scripts/docs-register.mjs 실행 후 diff를 검토하세요.');
  }
  console.log(`문서 대장 검사 통과: ${entries.length}개, 누락·중복 0, JSON 파싱·관련 안내·로컬 링크 ${checkedLinks}개 확인`);
} else {
  writeFileSync(path.join(root, register), output);
  console.log(`문서 대장 갱신: ${entries.length}개`);
}
