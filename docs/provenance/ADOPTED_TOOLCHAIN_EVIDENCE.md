# 명시 선택 설치 도구의 증빙 receipt

2026-11-22 · #395 · U047. `scripts/adoption-toolchain-receipt.mjs`는 선택한 로컬 설치 파일의 현재 bytes와 패키지 선언을 읽는다. 도구·브라우저·패키지 스크립트 실행, 설치, 네트워크 요청, 원본 이미지/사용자 홈/브라우저 캐시 자동 탐색은 하지 않는다. 출력은 stdout JSON이며 파일 저장은 호출자가 별도 경로를 선택한다. HTTP 표면이나 자동 수집기는 없다.

```powershell
node scripts/adoption-toolchain-receipt.mjs --root <명시-project-절대경로> --cli <명시-playwright-cli.js-절대경로>
```

`--node`는 별도 Node 실행 파일 선택, `--browser`는 명시 브라우저 실행 파일 선택이다. `--browser-version`은 `--browser`와 함께 받는 운영자 선언이며 파일을 실행해 확인한 버전이 아니다. 선택하지 않은 브라우저는 `not-selected`다. 설치된 driver의 browsers.json에 적힌 브라우저 버전/revision도 설치·실행 관측과 구분한다. 실제 브라우저 경로가 없는 상황에서 사용자 캐시를 자동으로 찾아 채우지 않는다.

## 기록 범위

| 대상 | 읽는 근거 | 의미와 제한 |
| --- | --- | --- |
| Project | package.json/yarn.lock SHA, 선택 package version과 lock selector의 정확한 이름·버전·integrity 문자열 | 설치 content의 npm tarball integrity 검증이나 실행 증명이 아니다. 다른 이름의 접미사 일치는 허용하지 않는다. |
| Node | 현재 receipt 실행 Node의 executable SHA, process.version, 인접 설치 root의 LICENSE/NOTICE | 별도 `--node`는 파일 SHA만 확인하고 버전은 unknown이다. 현재 process.version도 과거 실행이나 서명된 배포본 인증이 아니다. |
| Sharp / AssetPack | 프로젝트 Sharp, AssetPack, 내부 Sharp의 manifest·명시 entry와 package-root license/notice SHA | 프로젝트 Sharp와 AssetPack 내부 Sharp를 분리한다. package MIT/Apache 선언과 실제 license 파일 존재도 분리한다. |
| Sharp native / libvips | 현재 platform/arch의 고정 @img 패키지 경로, 버전별 .node 후보, libvips DLL, versions.json 및 license/notice | versions.json의 vips 버전은 배포본 선언이다. OS에서 실제 로드된 모듈이나 전체 전이 라이선스 감사가 아니다. 배포 구조가 다른 후보의 누락도 그대로 기록한다. |
| Playwright | 프로젝트 test/driver와 명시 CLI/직접 driver 의존성의 manifest·entry·browsers.json·license/notice | CLI의 선언 버전과 선택 sibling 설치 버전의 정확 일치를 별도 기록한다. 프로젝트 yarn.lock에 없는 외부 CLI를 프로젝트 lock으로 인증하지 않는다. 일반 npm resolution 전체를 재현하지 않는다. |
| Vite 등 | Vite entry, plugin-react/esbuild/TypeScript/tsx manifest와 package-root license/notice | 현재 선택된 파일 범위다. 전체 JS import graph·native 실행 도구·빌드 과정 전체의 파일 closure가 아니다. |
| 공식 출처 | Node/Sharp/AssetPack/Playwright/Vite 등 upstream의 고정 HTTPS 링크 | CLI가 다운로드하지 않는다. 링크만으로 선택된 binary·버전·권리를 인증하지 않는다. |

같은 FD의 regular-file 통계(dev/ino/birth/size/mtime/ctime) 전후 일치와 SHA256을 확인한다. UNC/device/ADS·private 경로·ancestor/파일 symlink와 junction을 공유 native-local-file 경계에서 거절한다. 각 파일의 선택 시점 검증이며 전체 설치를 하나의 원자적 snapshot으로 인증하지 않는다. 경로 교체의 모든 OS 경합이나 물리 저장장치/네트워크 mount를 인증하지 않는다.

전체 최대96 file 시도·합계1GiB, 파일당512MiB, manifest/license metadata2MiB, root당 license/notice12개다. 버전·license·선언 범위를 제한하고 원문 LICENSE/코드/절대 설치 경로를 출력하지 않는다. 읽기 실패·alias·크기 상한은 고정 `unavailable-or-refused`, license 부재는 별도 상태다. 접근 불가와 실제 미설치를 단정적으로 구분하지 않는다. 이 로컬 읽기는 OS hard I/O timeout이나 sandbox가 아니다.

## 이번 현재 설치 관측과 남은 unknown

소유 WT의 첫 receipt는 Node24.16.0, Sharp0.35.5, AssetPack1.7.0와 내부 Sharp0.34.5, 프로젝트 Playwright1.64.1, Vite7.3.7을 확인했다. 명시 외부 CLI는0.1.25이며 직접 driver는1.66.0-alpha-2026-11-18이다. 두 계열을 같은 실행 도구로 합치지 않는다. Windows native 배포본은 `Apache-2.0 AND LGPL-3.0-or-later`를 선언하므로 Sharp 본체의 Apache 선언만으로 그 범위를 대표하지 않는다. 이 문서는 법률 판단이나 권리 승인서가 아니다.

현재 Node 설치 root와 AssetPack root의 LICENSE/NOTICE가 발견되지 않으면 그 상태를 그대로 남긴다. 공식 Node LICENSE와 AssetPack upstream의 MIT 설명은 출처 참고이며 설치 파일의 누락을 자동 해소하지 않는다. 실제 browser executable 경로는 미선택이다. 패키지 root 밖의 모든 third-party notice, 전체 transitive graph, native 바이너리 배포 서명, 실제 폰트/자산 권리는 미확인이다. 전체 전이 의존성의 법률적 승인을 이 기능의 새 필수 조건으로 추가하지 않으며, 실제 선택한 직접/native 구성요소와 확인 범위를 기록한다.

기존 기계19 recipe(14+5)와 시각19 사례의 source/tool/hash 기록은 과거 검증 이력이다. 새 receipt가 현재 설치 bytes를 읽었다고 과거 실행에 소급 귀속하지 않는다. 향후 실행기에 연결할 때 실행 시작 전 receipt의 schema/hash·선택 범위·실제 사용할 파일을 보존하고, 실행 종료 뒤 같은 범위를 다시 확인해 변화를 표시해야 한다. `run-visual-capture.mjs`는 현재 browser를 `reported-in-visual-manifest`로만 적으므로, 명시 CLI/driver/browser receipt를 실제 실행에 연결하는 후속 작업은 남아 있다. 이 변경은 기존 실행기나 실행 결과를 수정하지 않는다.

회귀는 소유 임시 package/CLI/alias를 사용해 실행 금지 canary, 원문/절대경로 출력 배제, 외부 CLI 버전 분리, lock 정확 이름, 경로 거절과 argument 경계를 확인한다. 현재 설치 receipt는 ignored output에 보존하며 자동 public 채택·전체 U047 완료를 표시하지 않는다.

공식 1차 자료: [Node license](https://github.com/nodejs/node/blob/main/LICENSE), [Sharp 설치·native 배포](https://sharp.pixelplumbing.com/install/), [AssetPack upstream](https://github.com/pixijs/assetpack), [Playwright CLI](https://github.com/microsoft/playwright-cli), [Playwright 브라우저](https://playwright.dev/docs/browsers), [Vite upstream](https://github.com/vitejs/vite). 공식 출처 확인과 로컬 설치 파일 해시는 서로 다른 근거다.

## 버전별 공식 원문 추가 대조 (2026-11-22)

위 로컬 읽기 receipt와 별도로 명시 HTTPS 주소3개를 제한 조회했다. 설치/브라우저/패키지 실행은 없으며, 설치 root에 LICENSE가 없었다는 관찰을 바꾸지 않는다. 원문은 로컬 ignored output에 보존하고 여기에는 읽은 버전·주소·바이트·SHA256만 기록한다.

| 공식 자료 | 바이트 | 읽은 원문의 SHA256 |
| --- | ---: | --- |
| [node-shasums-v24.16.0.txt](https://nodejs.org/dist/v24.16.0/SHASUMS256.txt) | 2967 | `e20ebbf68d33f42d196a7a11b8a91d422fa37b759c0a51aa4857977135cc5e95` |
| [node-license-v24.16.0.txt](https://raw.githubusercontent.com/nodejs/node/v24.16.0/LICENSE) | 156926 | `4573185d56580da2b890ba34a85a409257640f1c5632eade4300137266194d18` |
| [assetpack-license-v1.7.0.txt](https://raw.githubusercontent.com/pixijs/assetpack/v1.7.0/LICENSE) | 1063 | `23d5e4dd11f4380d7666b4d69c301f947d8ad475a0cd9a6f04e2db890b48c414` |

Node의 공식 v24.16.0 SHA 목록에 있는 win-x64/node.exe는 `b3094d0b49f9ad602262a9921551737bb97637c05dd357a06ae98188d7290aa3`이며, 현재 receipt에서 읽은 Node 실행 파일92,279,112바이트의 SHA와 일치했다. 이는 공개 배포 해시와의 파일 일치 확인이며, detached signature·전체 런타임/빌드·과거 실행·권리 승인 인증은 아니다. Node 버전별 LICENSE는 본체 및 포함 라이브러리의 고지를 함께 제공하며, AssetPack v1.7.0의 공식 LICENSE는 MIT 고지다.

조회 시각은 `2026-11-21T23:46:39.357Z`이다. 이 별도3회 조회를 로컬 receipt의 networkRequests:0이나 실제 도구 실행 결과로 합치지 않는다. 원88이미지의 원본/창작 실행·권리, 선택하지 않은 browser binary 등 남은 unknown은 그대로다.
