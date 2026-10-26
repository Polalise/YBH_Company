# 모바일 production UI 독립 코드 검토

검토 기준: 최신 main `39a5033`을 통합한 작업 트리. 코드 수정 없이 정적 검토했다. 기존 runtime probe의 통과 결과는 부모 작업의 근거이며 이 검토에서 새 브라우저 실행으로 재확인한 결과는 아니다.

## 발견 사항 — 최초 검토 이력

2026-10-27 재검토: 아래 기존 3건만 재검토했으며 **3건 모두 해결(resolved)**로 판정했다. 수정된 소스와 저장된 실행 결과 `output/mobile-runtime/pending-cli.txt`, `errors-cli.txt`를 대조했다. pending 4개 조건 및 오류 6개 그룹의 결과는 모두 `errors: []`다. 이번 재검토에서 브라우저를 별도로 다시 실행하지 않았다. 검증 대상은 실제 production App과 synthetic 데이터의 HTTP/SSE 경로이며 실제 휴대폰 인증은 아니다.

### [해결 / resolved] [P2] 카드 이미지의 pending 요청에는 오류 전환 기한이 없다

현재 판정: `Picture`가 요청별 10초 timer, 일회성 오류 보고, fallback 및 명시 retry를 갖췄다. `src`/retry 변화와 cleanup에서 timer를 정리한다. `verify-mobile-pending.js`의 portrait/background pending 두 조건이 오류 전환과 retry 복구를 확인한 저장 결과가 있어 원래 지적을 해결로 처리한다. 아래는 최초 발견 이력이다.

- 위치: `src/mobile/MobileOffice.tsx:17`의 `Picture`.
- 조건/재현: portrait 또는 background PNG 요청을 연결 상태로 계속 보류한다. 404나 잘못된 PNG 응답을 보내는 경우와 구분한다.
- 결과: 이 컴포넌트는 `img.onError`만 받아 fallback과 상위 `imageError`를 설정한다. 응답이 끝나지 않아 error 이벤트도 발생하지 않으면 10초 후에도 직원 그림의 오류 안내 및 `직원 그림 다시 불러오기`가 나오지 않는다. 정보를 읽을 수는 있으나 이미지 복구 조작이 제공되지 않는다.
- 수정 방향: `src`/retry 단위로 bounded load/decode 상태를 관리하고 실패 시 같은 fallback·명시 retry 경로를 사용한다. 이전 요청의 타이머/핸들러는 취소해야 한다.
- 검증 누락: `verify-mobile-runtime-errors.js`는 카드 portrait404만 검사하며 pending10초 조건은 장면 shared-chair 요청에만 적용한다.

### [해결 / resolved] [P2] 초기 snapshot이 pending이면 모바일 연결 화면이 무기한 유지된다

현재 판정: App connect effect의 10초 deadline이 초기 snapshot fetch/body부터 첫 SSE snapshot 도착까지 적용되며 기한 초과 시 abort·SSE close·연결 오류를 설정한다. 명시 retry에서는 effect cleanup 후 새 deadline을 구성한다. 저장된 pending 검증의 snapshot 및 첫 SSE snapshot 두 조건이 연결 중 탈출과 retry 후 실제 SSE 복구를 확인해 원래 지적을 해결로 처리한다. 아래는 최초 발견 이력이다.

- 위치: `src/App.tsx:28`의 connect effect.
- 조건/재현: 최초 `/api/snapshot` 요청에 응답 헤더 또는 본문을 완료하지 않는다. HTTP503은 즉시 실패하므로 이 조건의 대체 검증이 아니다.
- 결과: fetch의 AbortController는 effect cleanup에서만 abort된다. 요청 기한이 없어 `connection='connecting'`이 유지되고 `data=null`인 동안 오류 안내와 `다시 연결` 버튼이 나타나지 않는다. SSE도 최초 snapshot 이후에 생성하므로 이 경로에서는 SSE 오류가 대신 복구 UI를 열어주지 못한다.
- 수정 방향: 초기 snapshot 요청과 JSON body 수신에 기한을 적용하고 timeout을 기존 연결 오류·재시도 경로로 보낸다. cleanup의 사용자 재연결 취소와 timeout을 구분한다.
- 검증 누락: 기존 초기 snapshot 검사는503만 주입한다.

### [해결 / resolved] [P2] 장면 오류 latch가 빈 프로젝트 전환으로 사라진다

현재 판정: `useSceneRecovery`의 failure/attempt 상태를 조건부 모바일 분기 바깥 App에서 보유하고 `MobileOffice`를 거쳐 `MobileScene`에 전달한다. 장면 unmount 및 모바일/데스크톱 교체로 latch가 초기화되지 않는다. 갱신된 오류 probe는 오류 후 empty 프로젝트로 실제 unmount한 뒤 other→원래 프로젝트로 복귀해 요청 횟수가 증가하지 않음을 확인한다. 404/decode/metadata503/pending 오류 그룹의 저장된 통과 결과와 소스를 대조해 원래 지적을 해결로 처리한다. 아래는 최초 발견 이력이다.

- 위치: `src/mobile/MobileScene.tsx:22`의 `failed` ref, `src/mobile/MobileOffice.tsx:53`의 조건부 mount.
- 조건/재현: 장면 필수 PNG404로 명시 오류를 표시한다. 장면에 등장할 세션이 없는 빈 프로젝트 또는 Work-only 프로젝트로 전환한 뒤 원래 프로젝트로 돌아온다. 같은 결과는 SSE 갱신으로 cast가 잠시 비었다가 채워져도 발생한다.
- 결과: `cast.length===0`이면 `MobileScene` 자체가 unmount된다. 돌아올 때 ref/retry가 초기화되어 사용자 retry 클릭 없이 같은 실패 URL들을 다시 요청한다. 따라서 프로젝트/SSE 변화 동안 오류 상태를 유지하는 계약이 cast의 존재 여부에 따라 달라진다.
- 수정 방향: 오류 latch와 명시 retry 세대를 unmount되지 않는 부모에 두거나 장면 컴포넌트를 유지해 오류를 명시 재시도까지 보존한다.
- 검증 누락: 현재 오류 probe가 전환하는 `other` 프로젝트에는 최근 searching 세션이 있어 cast가 유지된다. 이 테스트는 unmount 경로를 검사하지 않는다.

## 확인한 범위와 한계

읽은 코드: `src/mobile/state.ts`, `MobileScene.tsx`, `MobileOffice.tsx`, `use-mobile.ts`, `style.css`, `src/App.tsx`의 snapshot/SSE와 모바일 분기, `src/office-state.ts`, `src/rooms.ts`, `src/office/assets.ts`, 외형 registry, `tests/mobile-state.test.ts`, runtime 기능/오류/회전 probe와 synthetic server.

Work metadata와 실제 작업 분리, stale/future/disconnected/input/returned/failure 분기, 최신 detail 및 event별 위치 계산, 선택 우선 cast와 세 종별 공간 제한, 16종 외형 유지 URL, HTTP(S) 링크 allowlist와 React text escaping, metadata/image 오류 표시, reduced motion·hidden·offscreen draw 중단, planning/input의 neutral station 처리에는 이번 정적 검토에서 추가 확정 문제를 찾지 못했다. 장면의 neutral station은 read/type 소품을 그리지 않는다. 관측과 프로세스 생존 보증을 구분하는 하단 설명도 확인했다.

이 문서는 코드 검토 범위의 결과이며 보안 인증, 실제 휴대폰 기기 인증 또는 실제 Android/iOS 성능 보증이 아니다. 위 세 pending/unmount 재현은 코드 경로로 확인했으며 이번 리뷰에서 브라우저 주입을 별도로 실행한 결과로 표현하지 않는다.
