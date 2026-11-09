# 모바일 production UI 독립 코드 검토

> 2026-11-09 관리 경계: 이 심사 원문은 [같은 묶음의 작성일·범위](README.md)에 속한다. 아래 ship/fix·정적 검토·실행 수·미실행 제한은 당시 판단으로 보존하며 현재 제품/실제 휴대폰 인증으로 승격하지 않는다. 후속 공통 장면은 [모바일 방 상호작용](../mobile-room-interactions/README.md), 현재 기준은 [제품 계약](../../CURRENT_CONTRACT.md)을 따른다.

## 2026-10-27 desktop Activity 대칭 보존 변경의 한정 재검토

`src/App.tsx`의 추가 diff만 검토했다. 초기 viewport에 맞춘 `desktopVisited`와 방문 effect를 추가하고, 기존 desktop 조건 렌더를 반대 mode의 두 번째 Activity로 감싼 변경이다. 한번 방문한 desktop 트리는 mobile 구간에서 hidden으로 유지되고, 복귀 시 동일한 React 위치의 트리가 visible로 돌아오므로 viewport 전환만으로 TaskBoard state/DOM 초안을 unmount하는 원인을 제거했다. 처음부터 mobile인 경우 미방문 desktop은 생성하지 않는다.

이 한정 범위에서 새 실질 코드 문제를 찾지 못했다. shared snapshot/SSE 및 recovery state는 두 Activity 바깥 App에 그대로 하나만 존재하고, 숨겨지는 desktop 자식의 effect cleanup 경계도 Activity에 포함된다. desktop/mobile ID prefix 분리와 desktop 범위로 한정한 상세 focus selector는 그대로 유지된다. 변경에서 POST나 자동 저장 호출을 추가하지 않았다.

기존 코드의 desktop→mobile→desktop 초안 유실은 `output/mobile-runtime/desktop-draft-before.txt`의 재현 오류를 확인했다. 추가된 `verify-mobile-desktop-draft.js`는 한글 초안 복원, 자동 저장 없음, hidden desktop canvas draw 정지, 중복 ID 없음, desktop 상세 focus 및 단일 SSE를 검사한다. 새 빌드 뒤 실행 예정인 probe의 결과를 이 정적 재검토에서 미리 통과로 판정하지 않는다. 코드 수정은 하지 않았으며 이 검토는 보안·실제 휴대폰 기기 인증이 아니다.

## 2026-10-27 Activity 초안 보존 변경의 한정 재검토

대상은 `src/App.tsx`의 Activity 도입 diff와 해당 선택/포커스 호출 경로뿐이다. 모바일 트리를 한번 방문한 뒤 `Activity mode="hidden"`으로 유지하는 구조는 모바일 state/DOM 초안을 보존하며, snapshot/SSE effect는 Activity 바깥 App에 하나만 유지된다. 기존 자식 effect의 cleanup을 Activity 숨김 수명에 맡기는 구성 자체에는 이번 변경 범위에서 별도 확정 문제를 찾지 못했다. 자동 POST를 새로 호출하는 코드도 없다. 아래 1건은 후속 소스 재확인에서 해결로 판정했다.

### [P2 / 해결·resolved] 숨겨진 모바일 상세가 데스크톱 포커스 대상보다 먼저 선택된다

후속 판정: App의 selector가 `.app .inspector #thought-details`로 제한되어 숨겨진 모바일 상세를 선택하지 않는다. `ThoughtDetails`와 `TaskBoard`는 기본값이 빈 optional `idPrefix`를 도입하고 모바일에서만 `mobile-`을 전달한다. 해당 section/heading ID와 `aria-labelledby`가 함께 prefix되어 desktop 기본 계약을 유지하면서 모바일 중복 ID를 없앴다. 이 지적의 소스 수정은 해결로 확인했다. runtime probe에는 DOM 중복 ID 없음과 실제 데스크톱 상세 버튼 클릭 후 해당 panel focus 확인이 추가됐다. 실행 중인 새 probe의 통과 결과는 아직 판정 근거로 사용하지 않았다. 아래는 최초 발견 이력이다.

- 위치: `src/App.tsx`의 `document.querySelector('#thought-details')`를 사용하는 상세 선택 effect와 새 Activity/desktop 형제 렌더.
- 재현 조건: 모바일을 한번 방문해 선택 직원의 `ThoughtDetails`가 렌더된 뒤 1280px 데스크톱으로 전환하고 사무실의 `생각·활동 상세 보기`를 누른다.
- 원인/결과: Activity는 숨겨진 모바일 DOM을 보존하고 그 뒤에 desktop DOM을 렌더한다. `ThoughtDetails`는 고정 ID `thought-details`/`thought-heading`을 쓰므로 두 트리에 같은 ID가 존재한다. App의 전역 querySelector는 먼저 나타나는 숨겨진 모바일 section을 잡아, 새로 선택한 데스크톱 inspector로 focus/scroll이 이동하지 않는다. 초안 보존 전에는 모바일 트리가 unmount되어 이 중복 경로가 없었다.
- 수정 방향: 데스크톱 상세 ref 또는 `.app .inspector`에 한정한 selector를 사용하고, 가능하면 상세 ID/label 연결도 인스턴스별로 분리한다. 모바일 방문→데스크톱 상세 선택에서 실제 표시된 panel에 focus가 도착하는지 검증한다.
- 검증 스크립트 참고: 기존 `verify-mobile-runtime.js`의 `.mobile-office` count가0이어야 한다는 assertion은 DOM 보존 설계와 맞지 않는다. 데스크톱에서 모바일 트리가 hidden임을 검사하도록 바꿔야 한다. 이는 제품 결함과 별개로 테스트 계약 갱신 사항이다.

이번 재검토에서 브라우저를 별도로 실행하지 않았다. 부모 작업에서 실행 중인 한글 초안→desktop→mobile 유지·자동 POST 없음 검증의 결과를 미리 통과로 판정하지 않는다. 실제 휴대폰 인증 범위도 아니다.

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
