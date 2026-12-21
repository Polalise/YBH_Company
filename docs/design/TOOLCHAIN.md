# 디자인 제작 도구 설치·검증

전체 검사 2026-12-21 · [구현·이미지 에셋 실행 계획](IMPLEMENTATION_PLAN.md) · [11건 결과와 배포본 해시, 과거 기록](toolchain-verification.json)

## Windows x64에서 전체 도구 또는 Blender와 Firefox 검사하기 (#28)

`yarn design:check`와 `yarn design:check --plan`은 기존 계획만 출력한다. 실제 실행은 [진입 스크립트](../../scripts/run-design-check.mjs)에서 아래 두 명령 중 하나를 받았을 때만 [검사기](../../scripts/check-design-sxs.mjs)로 연결한다. `full`은 11건 전체, `sxs`는 Blender와 Firefox 3건을 검사한다. Node 24와 프로젝트 의존성, 신뢰할 수 있는 Windows x64 휴대용 배포본이 필요하다. 설치·검색·기존 영수증 읽기를 자동으로 수행하지 않는다.

~~~powershell
yarn design:check --execute full --tools $tools --output $output
yarn design:check --execute sxs --tools $tools --output $output
~~~

`$tools`와 `$output`에는 드라이브 문자로 시작하는 기존 로컬 디렉터리의 절대경로를 지정한다. 두 경로를 모두 검사한 뒤에만 디렉터리를 조회한다. 실제 경로 기준으로 설치 폴더는 저장소 및 출력 폴더와 각각 분리해야 하며 서로 포함할 수 없다. `$output`은 새 시험 폴더를 만들 수 있는 전용 경로여야 한다. `$tools` 아래에 `sxs`는 첫 두 배포본, `full`은 여섯 배포본의 전체 구조를 유지한다.

| 실행 파일 상대경로 | 배포 ZIP 또는 MSI SHA-256 |
| --- | --- |
| `blender-4.5.10/blender-4.5.10-windows-x64/blender.exe` | `ef6d846b8015f47ade6df3f9322ce17419080a5d922fa562b6c966064fe30dce` |
| `ms-playwright/firefox-1555/firefox/firefox.exe` | `410e14bca6099c089c2092df67803320aab70433a754aae356c4c2e990cf6b77` |
| `krita-5.3.4.1/krita-x64-5.3.4.1/bin/krita.exe` | `eda810059a120171d30d4661c7684c73a8feb72b01ad5709531cbebe6b84d032` |
| `tiled-1.12.2/SourceDir/PFiles/Tiled/tiled.exe` | `11a0e6c97cc105e07a57ea9995f2704617986722de4ab699d286dab0d2becc3f` |
| `ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe` | `5af4c82cf4b351ec4bad4c71dcf938af14fccea8a0eb0d5c2a7b49ccc922698c` |
| `ms-playwright/webkit-2370/Playwright.exe` | `350cbf3b526414a83cd09c2481a4d134e67f4d52850093d703545dee6fdcb047` |

Blender·Krita·Tiled·lessmsi는 [고정 배포 정보](../../scripts/design-tools.lock.json)와 대조했다. lessmsi 2.12.9는 Tiled MSI 추출에만 사용했다. Playwright 1.64.1 브라우저 3종의 ZIP 해시는 내려받은 파일의 관측값이다. [검사 기록](toolchain-verification.json)의 `distributions`에 공식 출처와 버전, 해시를 기록했다. 검사기는 실행 파일과 Blender의 두 매니페스트, Firefox의 `mozglue.dll` 등 선택 파일의 해시를 확인한다. `full`은 누락·변조가 확인되면 기능 검사 전에 중단한다. DLL 전체의 무결성이나 배포 권리까지 검증하지 않는다.

실행마다 `$output/design-full-*` 또는 `$output/design-sxs-*`에 새 프로필과 `report.json`, 렌더의 `blender.log`·`blender.png`, 브라우저별 Canvas 촬영 PNG를 쓴다. 종료 코드 0은 요청한 범위의 성공, 1은 검사 실패, 2는 인자 오류다. 기존 `latest.json`과 아래 과거 기록을 갱신하지 않는다.

### 2026-12-21 전체 실행

- [x] [#28](https://github.com/Polalise/YBH_Company/issues/28)의 [원래 검사](../../scripts/legacy/check-design-toolchain.mjs.txt) 11건을 `--execute full` 한 번에 통과했다. `errors: []`, `notRun: []`, `fullToolchain: true`, 종료 코드 0을 확인했다. 처음에는 Firefox 첫 탭 준비가 약 33초 걸려 30초 제한을 넘겼다. Firefox 시작 제한을 60초로 조정한 뒤 전체 실행이 87.03초에 끝났다.

| 검사 | 건수 | 확인 결과 |
| --- | ---: | --- |
| 실행 파일 | 3 | Blender 4.5.10, Krita 5.3.4.1, Tiled 1.12.2 해시 일치 |
| sharp, AssetPack | 2 | PNG와 알파 포함 32×32 무손실 WebP, 회전 없는 2프레임 아틀라스와 PNG 디코딩 |
| Krita, Tiled | 2 | CLI 버전 5.3.4.1과 종료 코드 0, JSON으로 내보낸 `seat-01` 포인트의 `role=seat` 유지 |
| Blender | 1 | Cycles CPU 정사영 64×64 RGBA 렌더에서 완전 투명 3,379픽셀과 불투명 641픽셀 |
| Playwright Canvas | 3 | Chromium headless shell 156.0.8078.4, Firefox 157.0, WebKit 27.2에서 (8,8) [204,85,51,255]와 (0,0) [0,0,0,0] 확인. 64×64 촬영 PNG의 (8,8)도 각각 일치 |

실행 보고서의 SHA-256은 `296ea430e252024757805796f65ebed4da425e76d6633c0475e41b68c24b7d78`이다. [검사 기록](toolchain-verification.json) 최상위에 해당 실행의 검사별 산출물 해시와 결과를 담고, `historical`에 10월 기록을 보존했다. 도구 검사는 앱의 시각 검수나 실제 Safari 기기 검증을 포함하지 않는다.

### 2026-12-21 Side-by-Side 원인 대조와 두 도구 검사

Windows 26320.9877에서 원본 배포본 두 개는 바로 실행됐다. 별도 시험 폴더에 실행 파일만 복사하면 각각 Windows 오류 14001과 Application의 SideBySide 이벤트 33이 발생했다. 10월 기록과 동일한 두 사설 어셈블리를 찾지 못해 Windows가 활성화 컨텍스트를 만들지 못했다.

- Blender는 `blender.crt` 1.0.0.0과 `blender.shared` 1.0.0.0을 요구한다. 이벤트가 지목한 `blender.crt`에는 번들 VC 런타임 등이 포함된다. 각 하위 폴더에 매니페스트를 복원한 뒤 `CreateActCtxW`가 성공했다.
- Firefox는 `mozglue` 1.0.0.0을 요구한다. 같은 폴더에 매니페스트가 내장된 `mozglue.dll`을 복원한 뒤 `CreateActCtxW`가 성공했다.

실제 실행은 전체 배포본을 사용했다. 10월 당시에도 일부 파일의 존재가 기록돼 있다. 당시 배포본과 OS 빌드가 남아 있지 않아 그때 탐색에 실패한 구체적 이유나 시스템 VC 런타임 누락을 단정할 수 없다.

| 명시 실행 결과 | 64×64 PNG SHA-256 |
| --- | --- |
| Blender 4.5.10 LTS 실행 파일 확인, Cycles CPU 정사영 RGBA 렌더. 완전 투명 3,379픽셀과 불투명 641픽셀 | `7a7bdd46c1b776d365e85ebe68983a3ba1c04c24fba5b28fd13c518bf1e9e9c5` |
| Firefox Canvas의 (8,8)은 [204,85,51,255], (0,0)은 [0,0,0,0]. 촬영 PNG의 (8,8)도 일치 | `e1c0e3cf1cb2ee3887e9dd3d0b10aefd47c7b6b9b02883302ed813707fb4a777` |

위 표는 앞선 `--execute sxs`의 독립 기록이다. 전체 검사 추가 후에도 같은 범위에서 3건 통과, `errors: []`, 종료 코드 0, `fullToolchain: false`, `notRun` 8건을 확인했다.

## 기본 계획 전용 스크립트 (#455 · 2026-11-22)

기본 계획은 [계획 전용 모듈](../../scripts/check-design-toolchain.mjs)에서 만든다. `node scripts/check-design-toolchain.mjs --plan`과 무인자 `yarn design:check`는 같은 `status: plan-only`/`execution: not-run`을 출력한다. 이때 애플리케이션이 요청하는 파일 읽기/쓰기·설치 receipt 조회·도구/native/TS/Sharp/Playwright import·브라우저 실행·설치/캐시 탐색·네트워크 요청은 0이다. Node가 모듈을 로드하는 동작은 이 집계에서 제외한다. import만으로는 출력도 없다. 계획 모듈을 직접 실행하면 무인자와 `--plan`만 허용하고 나머지 인자는 종료 코드 2로 거절한다. 기존 `output/design-toolchain/latest.json`과 과거 결과는 읽거나 덮어쓰지 않는다.

[명시 설치 receipt와 browser pin](../provenance/ADOPTED_TOOLCHAIN_EVIDENCE.md), [기존 명시 기계변환 recipe](../ARTIFACT_PROVENANCE.md)는 각자의 선택·실행 경계를 유지하며 이 checker가 호출하지 않는다. 이미 기록된 Sharp/AssetPack 변환을 새 probe로 복제하지 않는다. Krita/Tiled/Blender·Playwright Test의 Chromium/Firefox/WebKit 실행은 이 entry에서 지원하지 않으며 현재 가용성은 미확인이다. 기존 Chrome pin 실행1회는 선택 파일/설정/소유 smoke의 근거일 뿐 여기의3엔진 검증이나 실행 binary·전체 권리·과거 귀속 인증이 아니다. 이 변경은 U008/U047 완료나 원래 기능 AC 축소를 뜻하지 않는다.

원 checker의 고정 [legacy 원문](../../scripts/legacy/check-design-toolchain.mjs.txt)은 실행/import하지 않는 텍스트로 보존했다. 원 commit `c628aba2ef91fc080a7d5e76c0010edf82d91145`, Git blob `8550aadc546d400f7e7ddf4503ac95e21b5ffdfd`,7,157바이트/SHA256 `ed7a8a2d79aa18faadfe4729361af8ac71dcec87fedb2a922dd96ee3d86af47b`다. Git 원문 bytes의 보존이며 과거 Windows 작업 폴더 raw bytes를 소급 인증하지 않는다. 아래 설치/재현 명령·11항목 중9통과/2실패·Blender/Firefox 차단 및90개 회귀 검사는 **2026-10-25의 이력** 그대로다. 이를 현재 실행 성공으로 바꾸거나 자동 재실행하지 않는다.

검증 source `581581e`는 명시 Node entry import/무인자/--plan/거절 인자·원 Git blob bytes/SHA·application IO/child 실행 canary와 음성 대조의 작은2검사를 통과했다(1.074초). 같은 source의 타입·fresh production build는31.41초에 통과했다. 최초 canary는 Node loader의 entry 읽기까지 막아 실패했으므로, 정확한 entry/소유 음성 대조 파일의 `getSourceSync` 읽기만 분리 허용한 뒤 application IO/실행 canary가 계속 거절되는지 확인했다. 이 검사에서 기존 디자인 도구·브라우저·변환 probe는 실행하지 않았고, 의존성의 독립 frozen install은 package lifecycle을 막는 `--ignore-scripts`로 수행했다. 이후 변경은 이 결과 문단뿐이며 과거 도구 가용성/권리 성공으로 세지 않는다.

## 2026-10-25 이력 · 설치 위치와 실행

데스크톱 도구는 사용자 전용 `%LOCALAPPDATA%/YBH-DesignTools`에 설치했다. ZIP과 MSI 파일은 공식 배포 URL에서 받았고, 고정 SHA-256이 일치한 뒤 추출했다. 설치된 것은 사용자 폴더의 실행 가능한 배포본이며 Windows 시작 메뉴·파일 연결 등록은 하지 않았다.

프로젝트 패키지는 이번 작업 워크트리의 node_modules에 설치하고 package.json/yarn.lock에 고정했다. main에는 PR 머지 후 해당 checkout에서 `yarn install --frozen-lockfile`을 해야 한다. node_modules를 다른 워크트리와 링크하지 않는다. 브라우저는 Playwright의 사용자 캐시 `%LOCALAPPDATA%/ms-playwright`에 설치했다.

~~~powershell
yarn design:open krita
yarn design:open tiled
yarn design:check
~~~

`design:open`은 명시적으로 선택한 편집기 창을 연다. Blender도 `yarn design:open blender` 형식이지만 현재 실행 차단 상태이므로 준비 완료로 취급하지 않는다.

다른 PC/새 환경의 설치 명령:

~~~powershell
yarn install --frozen-lockfile
yarn design:tools:install
yarn design:browsers:install
yarn design:check
~~~

설치 스크립트는 기본 사용자 폴더와 다운로드 캐시를 사용한다. 사용자 지정 경로는 `scripts/install-design-tools.ps1 -InstallRoot <경로>`로 정하고, 검사/열기에서는 같은 경로를 `YBH_DESIGN_TOOLS` 환경 변수로 전달한다. 기존 설치 영수증이 같은 버전·해시이고 실행 파일이 있으면 건너뛴다. 비어 있지 않은 불완전 설치 폴더를 덮어쓰거나 자동 삭제하지 않는다.

## 설치와 실제 사용 가능 여부

| 대상 | 고정 버전 | 설치 확인 | 실제 검증 결과 |
| --- | --- | --- | --- |
| Krita | 5.3.4.1 | 공식 ZIP 해시·실행 파일 확인 | CLI 시작/버전 출력 통과 |
| Tiled | 1.12.2 | 공식 MSI 해시·실행 파일 확인 | point/custom property 포함 맵을 JSON으로 내보내기 통과 |
| Blender LTS | 4.5.10 | 공식 ZIP 해시·실행 파일 확인 | 실행 차단: Windows Side-by-Side에서 blender.crt 어셈블리 탐색 실패 |
| lessmsi | 2.12.9 | GitHub 배포 해시·실행 파일 확인 | Windows Installer 서비스 없이 Tiled 파일 추출 성공 |
| sharp | 0.35.5 | devDependency/lockfile 고정 | PNG 생성·RGBA 유지·32px lossless WebP 변환 통과 |
| AssetPack | 1.7.0 | devDependency/lockfile 고정 | 두 프레임 아틀라스·JSON 출력·회전 비활성·이미지 디코딩 통과 |
| Playwright Test | 1.64.1 | devDependency/lockfile 고정 | Chromium 156.0.8078.4와 WebKit 27.2에서 Canvas 투명 이미지 그리기/픽셀 검사/촬영 통과 |
| Playwright Firefox | 157.0 / revision 1555 | 브라우저 파일 설치 확인 | 실행 차단: Windows Side-by-Side에서 mozglue 어셈블리 탐색 실패 |

Playwright 브라우저는 테스트 전용 번들이다. 실제 사용자의 Chrome·Firefox 설치나 실제 Safari 장치 검증을 대신했다고 주장하지 않는다.

이번 검사에서 독립 항목 11개 중 9개가 통과하고 Blender 렌더와 Firefox 실행 2개가 실패했다. 여기에는 실행 파일 존재 확인 3개가 포함되므로 이를 기능 검사 9개 통과로 해석하지 않는다. `design:check`는 이 실패를 숨기지 않고 종료 코드 1을 반환한다.

## 확인된 문제와 대응

1. Tiled의 Windows Installer administrative extraction이 1622, 명시 로그를 제외한 1회 확인이 1619로 실패했다. 서비스를 통한 설치 반복을 중단하고 lessmsi로 검증된 MSI 내용을 추출했다. lessmsi는 출력 경로 마지막의 역슬래시를 요구하므로 설치 스크립트에 이를 고정했다. 작업 폴더에 잘못 풀린 파일은 검증한 도구 폴더로 옮겨 정리했다.
2. 프로젝트 sharp와 AssetPack 내부 sharp/libvips를 같은 Node 프로세스에서 불러오면 colourspace 오류가 발생했다. 패킹을 별도 프로세스 `scripts/pack-design-probe.mjs`로 분리한 뒤 실제 두 프레임 출력을 확인했다. 이후 생산 파이프라인도 변환/패킹을 별도 명령으로 유지한다.
3. Blender·Firefox는 파일 존재나 설치 완료 표시만으로 성공 처리하지 않았다. 직접 실행과 작업 디렉터리 변경 확인도 같은 Side-by-Side 오류로 실패했다. Windows Application 로그의 SideBySide 이벤트 33에서 각각 blender.crt와 mozglue가 확인됐다. 시스템에 VC runtime DLL이 존재하는 사실도 확인했으나 원인 해결 근거는 아니다. 추가 재설치·OS 구성 변경을 반복하지 않았다.
4. 설치 중 AssetPack의 부가 기능용 optional cpu-features 네이티브 컴파일 경고와 일부 전이 의존성 경고가 있었다. 필요한 이미지 패킹 경로는 실제 출력 검사를 통과했다. 이 경고만을 이유로 Visual Studio 컴파일러 전체를 설치하지 않았다.

현재 첫 두 공간은 검증된 Krita/PNG 제작 경로와 Chromium·WebKit으로 준비할 수 있다. Blender 기반 반복 렌더링과 Firefox 교차 검증은 실행 문제가 해소되고 검사에 통과하기 전까지 미완료 항목으로 둔다. [실행 차단 추적 #28](https://github.com/Polalise/YBH_Company/issues/28)에 근거와 완료 조건을 기록했다. 누락된 두 항목을 지원 문의·진단 기록 확보만으로 해결됐다고 표시하지 않는다.

## 검사 스크립트 범위

- `scripts/install-design-tools.ps1`: 다운로드·SHA-256·버전별 사용자 폴더·설치 영수증. Tiled는 MSI를 실행하지 않고 내용만 추출.
- `scripts/design-tools.lock.json`: 다운로드 버전·URL·해시와 해시 원문 위치.
- `scripts/check-design-toolchain.mjs`: sharp 변환, 별도 프로세스 패킹, Krita CLI, Tiled object map export, Blender CPU 정사영 투명 렌더, 세 브라우저의 실제 Canvas 픽셀과 스크린샷.
- `scripts/design-render-probe.py`: 환경 확인용 구체의 RGBA 렌더. 제작용 가구/직원이나 시안 일치 증거가 아님.
- `scripts/open-design-tool.mjs`: 사용자 설치 영수증에서 실행 파일을 찾아 편집기 열기.
- 원본 상세 로그/진단 출력: `output/design-toolchain/latest.json`과 그 파일이 가리키는 검사 폴더. Git 제외.
- 이 기록은 도구 준비 범위다. 실제 앱의 새 디자인, 충돌·이동·CSS 축소·성능 검증을 통과한 것은 아니다.
- 저장소 회귀: `yarn test` 90개 통과, `yarn build` 타입검사와 Vite production build 통과. 앱 runtime 의존성과 실행 동작은 이번 작업에서 바꾸지 않았다.

## full-v3·runtime-v1 원본 한 건의 격리 반입 (#164·#379)

기존 `record-full-art.mjs`와 `record-runtime-source.mjs`의 직접 쓰기는 계속 차단한다. [격리 실행기](../../scripts/stage-design-source.ts)는 **사람이 원본과 재사용 허가 범위를 대조한 뒤** 해당 묶음의 사본만 만든다. 원본·프롬프트·참조 파일과 근거 자료를 함께 보관할 수 있는지 확인하고 개인 정보·비밀값·대화 원문을 제외한다. 실제 생성 기록, 생성 도구와 버전, 허가 근거 중 하나라도 확인할 수 없으면 실행하지 않는다. 파일명이나 보존 사본의 SHA만으로 원본을 대체하지 않는다.

검토할 묶음은 다음 순서로 구성한다. 해시는 파일의 실제 바이트에 대한 소문자 SHA-256이다. [합성 예시와 거절 조건](../../tests/design-source-stage.test.ts)을 참고한다.

| 입력 | 기록할 내용 |
| --- | --- |
| 원본 PNG, `prompt.txt`, 참조 PNG | 원본은 경로 구분자가 없는 영숫자·하이픈·밑줄 이름과 `.png` 확장자, 알파 채널이 필요하다. runtime-v1은 투명 픽셀 10% 이상이다. 참조는 0~8개로 `ref-0.png`부터 순서대로 둔다. |
| `generation.txt`, `reuse.txt` | 첫 줄에 각각 `generationId`와 `grantId`를 정확히 적는다. 그 아래에 생성 경위와 재사용 허가 범위를 각각 설명한다. 두 기록 모두 설명이 필요하다. |
| `generation.json` | `native` 원본 파일명, `sha256` 원본 해시, `promptSha256`, `references` 참조 해시 배열, `tool`, `version`, `platform`, `generationId`, `evidenceSha256` 생성 근거 해시. 버전에는 숫자를 포함한다. |
| `reuse.json` | `decision`은 `granted`, `scope`는 `isolated-staging-only`로 한정한다. `grantId`, `generationSha256` 생성 JSON 해시, `evidenceSha256` 허가 근거 해시를 함께 둔다. |
| `review.json` | `schema`는 `ybh-design-source-review/v1`이다. `family`, `asset`, 양의 정수 `revision`, `generationSha256`, `reuseSha256` 두 JSON의 해시를 담는다. full-v3은 `characters/<id>` 또는 `rooms/<id>`, runtime-v1은 `characters/cat/idle-se-v1` 또는 `characters/dog/idle-se-v1`의 1차본이다. |

**설명 행 작성법** — 이름과 값을 `:` 또는 `=`로 구분하는 필드를 쓰면 `Description` 또는 `설명`에 근거 문장을 적는다. `reuse.txt`에서는 `Permission`도 허용한다. 영문 필드명은 대소문자를 구분하지 않는다. 다른 필드의 값이나 별도 행으로 빈 설명 칸을 채울 수 없다. 필드가 없는 기존 기록은 독립된 설명 문장을 한 줄로 적을 수 있다.

원본이 `reviewed.png`인 합성 예시에서 `generation.txt`의 둘째 줄은 `Description: The fixture generated reviewed.png.`, `reuse.txt`의 둘째 줄은 `Permission: I grant isolated staging of reviewed.png`로 쓸 수 있다. 파일명을 문장 끝에 인용할 때는 생성 기록에서 `produced`, `generated`, `created` 뒤에, 허가 기록에서 `use of`, `reuse of`, `staging of` 뒤에 검토한 `native`를 붙인다. 끝의 마침표는 생략할 수 있다. 해시 인용은 설명 문장 끝에 `SHA256 <원본 해시>`로 적고 `generation.json`의 `sha256`과 일치시킨다.

설명에는 두 ID, 필드명, 구두점, `job-42` 같은 식별자를 제외하고도 설명하는 말이 남아야 한다. `Description: run-601 - grant-601`이나 `Generation ID run-601`만으로는 부족하다. 파일명과 해시를 `Filename`과 `SHA256` 행으로 나누거나 `SHA256 (파일명) = <해시>`, `<해시>  파일명`, `파일명 <해시>`로 적은 목록도 설명에서 제외한다. 공백과 따옴표가 있는 파일명에도 같은 기준을 적용한다.

검토자가 확인한 `review.json`의 해시를 별도로 보관한다. 커밋한 격리 워크트리의 `output/design-inbox/<family>/<검토 해시>/`에 위 파일을 둔다. 텍스트와 JSON은 UTF-8 각 64 KiB, PNG는 각 16 MiB·16,777,216픽셀, 묶음은 64 MiB까지다. 검토 해시는 검토 후 바뀐 파일을 거절하는 데 사용한다. 실행기가 발급 주체나 법적 효력을 인증할 수 없으므로 받은 파일에서 해시만 계산해 자동 승인하지 않는다.

```text
node --import tsx scripts/stage-design-source.ts --family <full-v3 또는 runtime-v1> --reviewed-sha256 <검토 해시>
node scripts/artifact-provenance.mjs --check output/design-staging/run-<실행 UUID>/stage.provenance.json
```

세 JSON은 중복 키를 허용하지 않는다. 실행기와 두 보조 모듈은 실행 중인 워크트리의 HEAD가 추적하는 파일이어야 한다. 로드 시점의 경로·내용을 대조하며 입력과 모듈의 단일 링크 및 파일 식별 정보를 읽기 전후와 복사 후에 확인한다. 검사 사이의 모든 변경을 차단하는 운영체제 잠금은 제공하지 않는다.

성공 시 실행별 새 디렉터리에 입력과 원본 사본, 실행기 소스, 커밋·명령·시각·플랫폼·Node·Sharp 버전을 담은 `report.json`과 공통 sidecar가 남는다. 실패한 디렉터리는 재사용하지 않는다. 매 실행은 **사본을 만든 기록**이다. 모델을 호출하지 않으며 과거 생성은 운영자 보고로 남기고 공통 sidecar의 권리 상태는 `unknown`으로 유지한다. 고정 manifest·기준선·배포 파일 변경과 공개 채택은 수행하지 않는다.

기존 추적 파일의 기계적 재생성은 [변환 실행기](../../scripts/run-asset-stage.mjs)의 별도 실행이다. full-v3에는 `full-characters`·`full-rooms`·`full-catalog`·`verify-full-v3`, runtime-v1에는 정규화·패킹·인덱스·검증을 묶은 `runtime-v1`을 사용한다. 각 실행은 추적 파일에서 새로 시작하며 위 반입 사본을 자동 소비하지 않는다.

## 공식 자료

- [Krita 다운로드](https://krita.org/en/download/) / [PNG 시퀀스 내보내기](https://docs.krita.org/en/reference_manual/render_animation.html)
- [Blender LTS](https://www.blender.org/releases/4-5/) / [4.5.10 배포 해시](https://download.blender.org/release/Blender4.5/blender-4.5.10.sha256)
- [Tiled 다운로드](https://www.mapeditor.org/download.html) / [객체·다각형·사용자 속성](https://doc.mapeditor.org/en/stable/manual/objects/)
- [lessmsi 명령줄의 출력 경로 규칙](https://github.com/activescott/lessmsi/wiki/Command-Line)
- [sharp 출력](https://sharp.pixelplumbing.com/api-output/) / [AssetPack 패킹](https://pixijs.io/assetpack/docs/guide/pipes/texture-packer/)
- [Playwright 설치](https://playwright.dev/docs/intro) / [스크린샷 비교와 환경 고정](https://playwright.dev/docs/test-snapshots)
