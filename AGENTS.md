# Agent 자료 탐색

이 프로젝트에서 자료를 찾을 때는 먼저 [INDEX.md](INDEX.md)를 읽고, 작업별 최소 읽기 경로를 따른다. 문서 전체를 일괄 로딩하지 말고 관련 절과 코드부터 확인한다. 상위 지침의 필수 읽기 요구는 그대로 따른다.

제품 범위·문서 역할은 Index와 [docs/README.md](docs/README.md)를 참고한다. Index는 원문 지침·현재 사용자 지시·실제 코드 계약을 대체하지 않는다. 자료 위치·역할이 바뀌면 Index도 함께 갱신한다.

제품 목표와 개발 순서는 [PRODUCT.md](PRODUCT.md)의 두 관제 모드와 Phase 0~5를 따른다. 현재 지원과 접근 제한은 [현재 제품 계약](docs/CURRENT_CONTRACT.md)과 코드에서 확인한다. 목표만으로 기능 구현이나 권한 확대를 승인하지 않는다.

docs 전체 파일과 문서 성격은 [문서 관리 대장](docs/DOCUMENT_REGISTER.md)을 따른다. 파일 추가·이동·삭제·역할 변경 시 `scripts/docs-register.mjs`의 분류와 대장을 함께 갱신하고 `node scripts/docs-register.mjs --check`를 실행한다. 주요 진입점·역할 변경은 INDEX.md와 docs/README.md에도 반영한다. 현재 기준·검증 이력·연구·제안을 구분하며 목록 확인을 본문 최신성 검증으로 표현하지 않는다.

# 작업 방식: 워크트리 필수

여러 세션(Codex·Claude)이 한 작업 트리를 동시에 수정하면 파일이 섞이고 서로의 테스트 결과를 깨뜨린다. 그래서 모든 수정은 **세션마다 별도 Git 워크트리**에서 한다. 이 절은 [CLAUDE.md](CLAUDE.md)와 같은 내용이며 한쪽을 고치면 다른 쪽도 함께 고친다.

- **main 작업 트리(`F:\DevSpace\YBH_Company`)에서는 수정·커밋하지 않는다.** 읽기, 머지된 결과 확인, 운영 서버 실행에만 쓰고 미커밋 변경을 남기지 않는다.
- **시작**: 이슈를 만든 뒤 최신 `main`에서 워크트리와 브랜치를 함께 만든다. 브랜치는 `{역할}/{이슈번호}-{설명}`, 폴더는 저장소 옆 형제 폴더 `../YBH_Company-{설명}`으로 한다.
  `git worktree add ../YBH_Company-{설명} -b {역할}/{이슈번호}-{설명} main`
- **세션 하나에 워크트리 하나.** 같은 워크트리를 두 세션이 함께 쓰지 않는다. 다른 세션이 건드리는 파일과 겹칠 것 같으면 먼저 머지 순서를 정하고, 충돌은 늦게 머지하는 쪽이 푼다.
- **의존성은 워크트리마다 설치한다**(`yarn install --frozen-lockfile`). `node_modules`를 링크로 공유하지 않는다. 워크트리를 지울 때 원본이 손상될 수 있다.
- **검증용 서버는 격리한다.** `OFFICE_PORT`로 운영 포트(4310)와 다른 포트를, `OFFICE_STATE_FILE`로 임시 DB 경로를 지정해 띄우고, 확인이 끝나면 서버를 종료한다. 운영 서버와 `.office/office.sqlite`는 건드리지 않는다. 새 DB는 첫 탐색에 10초 안팎이 걸린다.
- **마무리**: 워크트리에서 테스트·타입체크·빌드를 통과시키고 커밋해 푸시한 뒤 PR(`Closes #이슈번호`)을 연다. 머지 후 `git worktree remove ../YBH_Company-{설명}`, `git branch -d`, `git push origin --delete`로 정리한다.
- 관제 앱은 등록한 프로젝트의 linked worktree를 Git common directory 기준으로 같은 프로젝트로 묶어 보여 주므로, 워크트리 세션도 관제 화면에 나타난다.

상위 지침과 충돌하면 상위 지침이 우선한다. 사용자가 이번 작업만 main에서 직접 하라고 명시한 경우는 예외다.
