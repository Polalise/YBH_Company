# 실제 모바일 관측 화면

## 휴대폰 없는 환경의 에뮬레이터 판정 (#497)

2026-11-23 사용자는 여유 휴대폰이 없으므로 에뮬레이터 대체 가능성을 판단하도록 지시했다. Android 에뮬레이터의 지원 Chrome에서는 PWA/SW·정적 캐시/오프라인 안내·가상 OS 잠금/앱 전환/게스트 재부팅 뒤 snapshot/SSE 재동기화·403/오래된 상태 처리를 추가 검증할 수 있다. 실제 PWA 설치와 단순 바로가기는 구분한다. 가상 OS의 관측을 물리 기기/OEM 절전·메모리 정책이나 실제 AP/모뎀/통신사 handover 수용으로 올리지 않는다. 원 U039의 실기 완료 기준은 변경하지 않는다.

[Android 네트워크 문서](https://developer.android.com/studio/run/emulator-networking)는 가상 네트워크·Wi-Fi AP를, [Extended controls](https://developer.android.com/studio/run/emulator-extended-controls)는 셀룰러 상태/속도·지연 시뮬레이션을 설명한다. [로컬 서버 접근](https://developer.android.com/develop/ui/views/layout/webapps/access-local-server)의 localhost/adb reverse는 SW 시험에 사용할 수 있으나 실제 Wi-Fi/LTE 전환 경로를 우회할 수 있다. [Apple 공식 Simulator](https://developer.apple.com/documentation/Xcode/running-your-app-on-simulated-or-physical-devices)는 Mac/Xcode 경로여서 현재 Windows의 iOS 검증 수단으로 세지 않는다.

2026-11-23 17:44–17:46 KST의 한정 관측에서 PATH와 명시 SDK/Studio/AVD 기본 경로에는 emulator/sdkmanager/avdmanager/Studio/AVD가 없고 ADB만 있었다. 모든 사용자 폴더를 검색한 결과는 아니다. Windows Hypervisor Platform 활성과 hypervisor 존재는 확인했지만 [실제 에뮬레이터 가속](https://developer.android.com/studio/run/emulator-acceleration) 사용 가능 여부는 미확인이다. 이번에는 SDK/AVD 설치·기동·daemon/가상화/전원 설정 변경을 하지 않았다. 후속 준비안은 F 드라이브의 전용 SDK와 새 AVD 하나이며, 이 문단 자체를 에뮬레이터 실행/실기 성공 기록으로 세지 않는다.

## #503 Android OS 준비 probe

2026-11-24 새 전용 worktree에서 PATH와 위 명시 SDK/AVD 경로를 다시 확인했다. SDK/에뮬레이터/AVD는 없고 기존 `F:/platform-tools/adb.exe`만 있었다. 실행 중인 emulator/qemu/adb 프로세스는 없었다. 다른 사용자 폴더를 전수 검색하거나 기존 ADB를 실행하지 않았다. 독립 `yarn install --frozen-lockfile`은 exit0이며 선택 cpu-features 컴파일 경고가 있었다.

[공식 SDK repository](https://dl.google.com/android/repository/repository2-3.xml)와 [Google APIs image repository](https://dl.google.com/android/repository/sys-img/google_apis/sys-img2-3.xml)의 안정 후보는 emulator·platform-tools·`system-images;android-35;google_apis;x86_64`이고 모두 `android-sdk-license`(Android Software Development Kit License Agreement)를 참조한다. cmdline-tools/latest를 포함한 압축 합계는 약2.36GB다. preview emulator는 별도 preview 약관을 참조해 후보에서 제외했다. 이 조회는 약관 수락·설치·실제 가속 확인이 아니다. 새 계약은 사용자 결정 뒤 진행한다. 최신 command-line tools의 Java 요구와 현재 확인한 Java8/11을 구분하며 추가 JDK를 자동 설치하지 않는다.

`pwsh -NoProfile -File scripts/android-sdk-install.ps1 -Mode Plan -SdkRoot <새-F-SDK> -EvidenceRoot <새-F-근거디렉터리>`는 두 공식 repository XML·약관 원문·버전/URL/bytes/공식 SHA1을 고정한 `install-plan.json`과 SHA256을 만든다. plan은 metadata만 내려받고 약관을 수락하지 않는다. config 직접 생성 경로에서는 cmdline-tools를 제외해 압축2,203,617,852bytes의3패키지(emulator37.3.10/platform-tools37.0.3/Android35 Google APIs x86_64 r9)로 줄였다. 이번 계획은 `F:/CodexTemp/ybh-android-install-plan-503-final/install-plan.json`, SHA256 `77434858f441be7a88794358b48acd83475f83e3e67f809f5230bb9c947978b5`, 약관 원문 SHA256 `1f8729233617b193fd619213792ae16a41b95d2bbbf525dfe66998252ba68b16`이다.

사용자가 해당 약관 수락/설치를 결정한 뒤에만 같은 helper의 `-Mode Install -PlanFile <고정-plan> -PlanSha256 <plan-SHA256> -ApprovedLicenseSha256 <승인한-약관-SHA256>`을 사용한다. 승인 digest 누락·다른 plan/약관·기존 SDK 경로를 거절하며 archive bytes/공식 SHA1을 확인한 뒤 ZIP traversal/symlink/개당8GiB·총10GiB 상한 안에서 새 F SDK에만 푼다. 다운로드의 SHA256·버전·확장 바이트와 승인 digest는 설치 receipt에 별도 기록한다. metadata/약관/실행 성공을 혼동하지 않으며 실패한 partial SDK/근거를 자동 삭제하거나 기존 설치로 재시도하지 않는다. `installed-not-executed`는 emulator 실행·가속·U039 수용이 아니다.

최종 읽기 검토에서 확장10GiB가 ZIP마다 초기화되는 불일치를 찾아3패키지 합계의 잔여 예산을 다음 ZIP에 넘기도록 보완했다. 관련6개 재검사와 실제 작은 ZIP의6bytes/예산10bytes→다음 예산4bytes 거절·두 번째 파일 생성0을 확인했다. 이는 추출기 한도 검증이며 SDK 다운로드/설치/OS 실행은 아니다. 통합15개·타입/build47.91초는 이 tooling 보완 전 source의 별도 결과다. PR CI는 payment/spending 사유로 job 시작 전에 실패했고 재실행/결제 변경은 하지 않았다.

`node scripts/android-owned-probe.mjs --plan --sdk <설치된-F-SDK> --run-root <새-F-디렉터리>`는 디렉터리 생성·프로세스 실행 없는 계획이다. 명시 `--run`은 이미 설치된 패키지와 license 기록만 읽고 F의 Git 밖 새 run 디렉터리에 UUID AVD를 만든다. SDK 다운로드·약관 수락·기존 AVD 수정·기존 daemon 종료·가상화/전원 설정 변경은 수행하지 않는다. 새 AVD config를 직접 기록하므로 sdkmanager/avdmanager/Java에 의존하지 않는다.

실제 실행 경로는 WHPX `-accel-check`→private loopback ADB server→고유 emulator serial/AVD 이름·`ro.kernel.qemu=1`→가상 OS sleep/wake→Settings/Home 전환→boot_count 증가를 동반한 게스트 재부팅이다. 기본 console5580/ADB5581/server5041의 점유를 먼저 거절하며 server5037/운영4310/4311을 쓰지 않는다. child의 Android/User/AppData/TEMP/키 경로는 새 run 안에 둔다. ADB의 자동 emulator port scan/mDNS 연결은 끄고 USB는 존재하지 않는 UUID 필터로 제한한다. 근거는 [ADB 공식 명령 계약](https://android.googlesource.com/platform/packages/modules/adb/+/refs/heads/main/docs/user/adb.1.md)과 [port scan 구현](https://android.googlesource.com/platform/system/core/+/c08fd35976a3ab841c07694503a40e5487c75d74/adb/transport_local.cpp)이다.

명령은 private server에 직접 ADB protocol로 연결해 정확한 serial을 선택하며 server 소실 시 adb CLI의 daemon 자동 재기동을 하지 않는다. 부팅과 게스트 재부팅 뒤 소유 AVD를 확인하고 Nexus Launcher 전경을 각각 최대 90초 기다린 뒤 다음 단계에 진입한다. Settings→Home 전환에서는 같은 런처를 최대 15초 기다린다. 종료 직전 `ro.boot.qemu.avd_name`/가상 OS identity를 다시 확인한 자기 emulator만 `reboot -p`로 끄고 보유 server child handle을 종료한 뒤 exit와 세 port 폐쇄를 확인한다. 종료 증거 누락은 quarantine이며 임의 tree kill/다른 daemon 종료/재귀 삭제로 정리하지 않는다. 급작스러운 부모 프로세스 강제 종료에 대한 OS 수준 소유 종료 보장은 아직 없다. 출력은 bounded 정제 JSON이며 원문 log를 보관하지 않는다. 이 도구의 성공 명칭은 `os-probe-passed`다. 실제 OS 실행 이력은 아래 11월 26일 기록을 참고한다. Chrome/PWA 설치·SW 캐시·실제 App snapshot/SSE/403/stale 및 U039 실기 수용은 남아 있다.

### #503 후속 Android CDP/PWA 연결 (2026-11-25)

`node --import tsx scripts/android-pwa-runtime.mjs --plan --sdk <설치된-F-SDK> --run-root <새-F-디렉터리>`는 실행 없는 계획이다. `--run`은 앞의 설치/약관과 WHPX 전제를 요구하며, OS probe의 callback으로 부팅·화면 꺼짐·복귀·Settings→Home 전환·재부팅 단계에 앱 검사를 연결한다. 소유 게스트에서 Chrome APK를 확인한 뒤 패키지를 고정한 launcher intent를 요청한다. 요청 성공과 준비된 Chrome 전경 activity를 모두 확인해야 CDP를 진행하며, 대기는 소유 확인부터 최종 전경 확인까지 최대 15초다. FirstRun/Terms/Consent 등의 전경은 중단으로 기록하며 guest 약관·로그인을 자동 수락하지 않는다.

OS 보고서의 `chromeForeground`는 마지막 Chrome 관측 상태와 확인된 activity를 기록한다. 선택 진단에서 오류를 처리하면 OS의 `status`와 `failure`는 완료한 OS 검사와 정리 결과를 따른다. 필수 PWA callback에서 오류가 전파되면 라이프사이클 실행이 중단되고 PWA 성공 판정도 닫힌다.

`android-cdp.mjs`는 소유 AVD identity와 private ADB의 정확한 serial만 사용한다. ADB CLI나 전역5037 daemon을 호출하지 않고 포트0 forward, `norebind` reverse와 정확한 mapping 종료를 직접 protocol로 처리한다. 근거는 [ADB service 계약](https://android.googlesource.com/platform/packages/modules/adb/+/refs/heads/main/docs/dev/services.md)과 [Chrome Target 계약](https://chromedevtools.github.io/devtools-protocol/tot/Target/)이다. 자기 생성 about:blank target만 attach/close하고 기존 target·전역 browser/cache 종료는 거절한다. 응답 ID/session 일치·요청512개/동시16개·메시지512KiB/총16MiB·deadline을 검사하며 외부 WebSocket/HTTP·손상 응답·소유권 변경은 fail-close한다. Fetch guard는 자기 origin 요청만 계속하고 외부 요청을 차단한다.

합성 fixture와 기존 정적 cookie bridge를 재사용한다. cookie 한 개는 이 실행이 새로 만든 전용 AVD profile 안에서만 사용하는 고유 HttpOnly/Strict 이름이며 사용자 기존 기기/profile에는 쓰지 않는다. native SW 파일 등의 고정5개 GET만 cookie로 허용하고 API/SSE/scenario는 Bearer를 요구한다. localhost reverse는 SW 보안 origin을 위한 통로이며 실제 AP/모뎀 handover가 아니다. [Chrome Network](https://chromedevtools.github.io/devtools-protocol/tot/Network/)의 network emulation을 이용한 offline 검사도 가상 통신망 전환으로 세지 않는다.

새 앱 검사는 manifest, 서비스 워커의 정적-only cache, 가상 화면꺼짐의 실제 document.hidden/SSE 해제, 복귀·앱 전환·재부팅의 fresh snapshot/SSE1개, 게스트 재부팅 뒤 cache 보존, 고정 offline 안내/API snapshot 미캐시,403,오래된 작업 신호의0표시와 관찰 seq 불변에 연결돼 있다. Android Chrome 안에서 DOM 명령으로 UI를 조작하며 desktop viewport나 주입 visibility 이벤트를 Android OS 증거로 바꾸지 않는다. WebAPK/홈화면 설치를 수행하거나 설치 성공으로 기록하지 않는다.

실제 실행은 clean source와 같은 fresh build를 요구한다. 선택 source/배포 JS·CSS·worker/manifest/정적 shell의64파일/총64MiB 내 SHA와 끝의 동일 source를 확인하며 전체 의존성 archive로 해석하지 않는다. fixture child TEMP/TMP만 Git 밖 소유 run의 tmp로 지정한다. target/socket/정확한 forward·reverse/bridge/fixture/OS 각각의 종료 확인이 있어야 성공할 수 있고 생성 요청 뒤 미확인·근거 JSON 저장 실패는 성공을 차단한다. `pwa-inputs.json`·`pwa-probe.json`을 flush한 뒤 SHA receipt를 마지막에 기록한다. receipt의 파일 무결성은 실제 실행이나 원 실기 수용을 독립 인증하지 않는다.

2026-11-25 합성 검증 당시에는 SDK 약관 결정이 대기 중이었다. fake ADB/CDP·gate·HTTP observer 검사의 범위는 합성 데이터와 프로토콜이다. 이후 SDK 설치와 Android 실행은 아래 11월 26일 이력에 기록했으며, U039와 원래 부분33개 중 남은2개는 미완료다.

통합 clean source `c162cd7`의 관련4파일35개(34.75초)·타입/production build33.17초·문서899/링크2408·대장88/체크35를 통과했다. 기존 lifecycle fake UI는 자기 합성 unit build/PNG와 임시 메모리 fixture를 사용했으며 실제 browser/Android 캡처를 다시 수행하지 않았다. 생성 실패 때 cleanup 오표시와 근거 저장 실패 뒤 성공 반환을 검토에서 찾아 수정하고 각각의 반례를 검사했다. 마지막 읽기 검토에서 해당 문제의 해결과 추가 high severity 없음이 확인됐다. 이 결과 문단/체크리스트 날짜는 검증 source 뒤 문서만의 변경이며 전체 전수 회귀나 실제 emulator 성공으로 합산하지 않는다. TEMP/TMP는 Git 밖 marker가 있는 새 F 폴더를 해당 process에만 적용했다.

2026-11-22 · #369 후속: PC·모바일에 같은 수신 기록과 선택을 사용하는 `사무실 그림 / 가벼운 지도·목록 / 작은 관제`를 추가했다. 기존 공통 방·좌석·Work/위치 미확인 분류와 상세 접근을 재사용한다. 가벼운 목록은20개, 작은 관제는5개를 우선 표시하며 선택 참조를 유지한다. 전체 참조는 기존 목록에서 확인한다. 작은 관제는 앱 안의 작은 영역이며 OS 상시 위젯이나 별도 창을 만들지 않는다. 지도 방 선택도 기존 보기 상태를 공유한다. 표시/절전 설정만 이 브라우저에 저장하며 작업 상태나 관측 사건을 쓰지 않는다.

숨김·오프라인·pagehide는 fetch/SSE를 중지하고 마지막 화면/기존 보드 초안을 유지한다. 복귀 신호는 합쳐 새 snapshot→SSE 기준선을 받으며 소스의 순서/범위 검사를 유지한다. 손상 스트림은 기준선 복구1회 뒤 자동 반복을 멈추고 명시 재시도를 제공한다. 페이지 새로고침·기기 재부팅까지 초안을 저장한다는 계약은 아니다. Office는 document.hidden과 unmount에서 backing canvas를1×1로 줄이며, document.hidden/숨김 Activity/unmount에서는 장면/에셋 owner의 이미지·JSON·pending 작업 참조를 해제한다. 화면 밖·오프라인·절전은 지속 그리기를 멈추지만 마지막 그림과 backing buffer를 유지한다. hidden 중 실제 viewport resize와 처음 hidden mount에서도1×1을 유지하고 유효 bounds만 기억해 foreground에서 현재 크기로 복구한다. 숨김 Activity/재진입은 새 owner를 사용하고 완료가 늦은 작업이 폐기된 cache를 다시 채우지 못한다. JSON64·이미지512·batch512개의 논리 상한과 이미지/요청 기한은 실제 전체 프로세스/GPU 메모리 상한을 보장하지 않는다.

설치 manifest와 기존 `public/office.svg`의 기계적192/512 PNG 파생을 사용한다. [수동 채택 기록](../../../assets/design-source/office-install-icons/adoption.provenance.json)은 입력/출력 SHA와 실제 staging·환경·명령·수동 복사를 기록하며 권리는unknown이다. `node scripts/stage-office-install-icons.mjs --root <절대 격리 worktree>`는 새 `output/capture-staging`만 쓰고 고정 public 아이콘을 바꾸지 않는다. 최초 WIP의 직접 변환과 이후 실제 staging/수동 채택을 보고서에서 구분했다. build도 public 원본을 자동 덮어쓰지 않는다.

정적 안내 캐시는 사용자가 명시적으로 켤 때만 등록한다. API/SSE·활동 본문·인증 HTML·일반 앱 HTML·query/외부 origin/redirect 응답을 Cache API에 넣지 않는다. 고정 offline 안내·아이콘과 정확한 현재 빌드 SHA의 JS/CSS만 파일64개/파일1MiB/활성 버전8MiB 안에서 캐시한다. 설치 중에는 이전 활성 버전과 새 staging의 고정3개가 잠시 공존한다. 버전별 정리·실패 시 이전 활성 버전 보존·캐시/네트워크 바이트 변조 거절·명시 해제와 등록 해제를 검증한다. 네트워크 실패로 `/`를 열면 고정 안내만 표시하고403/인증 거부 응답을 offline 안내로 바꾸지 않는다. HTML의 build ID와 metadata가 다르면 설정을 거절한다. Vite 후처리 뒤 해시를 만들고 post-write 실파일을 대조해 후속 bundle 변조도 build 실패로 처리한다.

합성 HTTP/SSE fixture에서 PC1440/모바일390의 선택/보기·캐시·offline/online·403·응답 유실·반복 malformed delta·60개 복귀 신호와 미저장 보드 초안 보존을 검증했다. `scripts/verify-light-mobile-lifecycle.js`, `scripts/verify-mobile-lifecycle-resume.js`는 운영4310/4311을 거절하는 격리 Playwright CLI probe다. visibility/pageshow는 주입한 신호이며 실제 휴대폰 잠금·앱 전환 성공으로 세지 않는다.

`scripts/verify-office-hidden-resize.js`는 실제 viewport 변경과 Activity 전환을 별도 검증한다. 수정 전0047에서는 injected hidden 상태라도1440→1200 resize 뒤638×470 buffer가 다시 남고 draw는0이었다. 보완 뒤 화면 밖 buffer878×470 유지, hidden resize/처음 hidden full mount/hidden 모바일 Activity mount에서1×1 유지, foreground에서 현재 모바일 bounds354×350 복구를 확인했다(errors[], 모델0). 운영과 무관한44942 in-memory Node fixture를 실제 종료/재기동한 별도 흐름도0047에서 확인했다. 연결 실패 표시와 미저장 초안을 유지한 뒤 기존seq137→새seq7·102→8개 참조의 fresh baseline을 자동 수신했다. 이 소유 서버 프로세스 시험은 실제 휴대폰 재부팅·상시 운영 서버 수용이 아니다.

`scripts/measure-office-lifecycle.js`는 별도 소유 브라우저에서102개 합성 참조/기존 장면24명 상한·1440×1000/DPR1을 사용해 canvas draw 시작/renderer CPU/CDP JS heap을 짧게 측정한다. Edge159.0.4402.13의1.8초 표본에서 그림34.6 draw-start/s·renderer CPU1.9481초, 실제 화면 밖0draw/0.0067초, 주입 hidden0draw/0.0342초·canvas1×1, 명시 절전0draw/0.0059초, 작은 관제0draw/0.0075초였다. 강제GC 없는 JS used는21,748,508→12회 owner 교체 뒤21,802,988bytes였고 미수집 listener 증가도 관측해 별도 `scripts/measure-office-retention.js`의 강제GC 진단과 구분한다. 화면 표시 FPS·전체 RSS·native bitmap/GPU·실제 배터리·장시간 안정성·물리 휴대폰 성능 목표를 인증한 값이 아니다.

추가 강제GC 진단은60회 뒤25초 정지 대기와 동일 warmcycle을 더했다. JS used는60회10,420,460→25초 뒤10,453,356→80회+25초10,530,416→100회+25초10,618,532bytes로 증가했다. 같은 구간 DOM12038/listeners580/Documents2는 유지됐으나 이 수치만으로 JS plateau·누수 없음·전체 브라우저/엔진의 장시간 메모리 상한을 판정하지 않는다. 개별 I/O10초와 순차2단계20초를 넘는 대기 뒤에도 증가해 단순 pending timeout 해소로 설명하지 않았다.

`scripts/inspect-office-retention-control.js`는 GC heap snapshot을64MiB 이내로 모아 보유 타입/이름만 집계하고 문자열 내용은 반환하지 않는다. 기록한 build(source5ac11f4, dirty, inputDigest1481f652…)의 실제 minified class를 대조한 결과,25초quiescent 뒤20→60회 owner 교체에서 OfficeAssets(gh)0→0·AssetBatches(U)0→0·AbortController0→0·AbortSignal2→2·Promise4→4·Image0→0·Canvas2→2였다. DOM12042/listeners567/Documents2도 유지됐다. JS used 증가251,388bytes의 대부분은 InstructionStream150,080·TrustedByteArray58,404·ProtectedFixedArray24,780·Code6,192bytes 등 code 영역이었다. 별도 native NetworkResourcesData62,360bytes도 관측했으며 이를 JS used에 더하지 않았다. 같은80개 selectOption을 plain HTML에 수행한 control도 JS38,092bytes/code 증가가 있었다. 클래스 별칭은 해당 bundle에서만 유효하고 변경 시 추정하지 않고 probe를 거절한다.

마지막 bulk 대조는 반복 locator 평가를 제외하고 한 page.evaluate 안에서 실제 full mount/widget disposal을 반복했다. 총100회/평가3개, 각25초 뒤 GC의20회9,576,732→60회9,741,580→100회9,938,192bytes와 DOM12041/listeners567/Documents2 고정을 기록했다. 따라서 JS 증가 전부를 driver 탓으로 돌리거나 plateau·전체 누수0을 선언하지 않는다. 자원 owner의 참조 해제·기한/논리 cache 상한·숨김/화면 밖 pause와 같은 사건이 프레임마다 재발생하지 않는 계약은 별도 회귀/관측seq 불변으로 검증한다. 장기·엔진 code cache·native/GPU/RSS·실기기 수용은 이 유한 표본의 보증 범위 밖이다.

U039는 **실기기 수용 미완료**다. 직접 연결 확인에서 사용 가능한 휴대폰이 없으며 실제 Wi‑Fi/LTE 전환·잠금·앱 전환·재부팅·설치/인증·오래된 상태 표시는 실기기로 확인하지 못했다. 아래2026-10-27 설명과 캡처는 최초 구현 이력이다.

> 2026-11-09 현재 기준: 모바일 간략 보기는 [MobileScene](../../../src/mobile/MobileScene.tsx)에서 공통 [Office](../../../src/Office.tsx) 렌더러·12방 선택·공통 좌석/접점·표시 상한을 사용한다. [현재 제품 계약](../../CURRENT_CONTRACT.md)과 후속 [모바일 방 상호작용](../mobile-room-interactions/README.md)이 현행 기준이다. 아래 최대 3방·420ms·c603ac4·173개 시험 등의 설명은 2026-10-27 최초 모바일 구현 이력이며 현재 장면 또는 전체 시험 수가 아니다.

2026-10-27 · #67 / PR #70. 별도 시안 경로 대신 앱 `/`에서 모바일 UI를 사용한다. `src/App.tsx`의 기존 snapshot/SSE와 필터·외형 상태를 공유한다. 너비 680px 이하, 또는 터치/coarse 입력이고 1024px 이하이면 모바일 화면을 선택한다. 그 밖의 데스크톱은 기존 화면을 사용한다.

## #503 전용 SDK 설치 및 Android 실행 대조 (2026-11-26)

[GitHub #503](https://github.com/Polalise/YBH_Company/issues/503)의 11월 24~25일 기록은 약관 동의 전의 준비와 합성 검증 이력이다. 이후 사용자가 SDK 약관에 동의했다. `F:/CodexTools/ybh-android-503-sdk`의 소유자 marker, 고정 plan 및 약관 SHA256을 `F:/CodexTemp/ybh-android-install-plan-503-final/installation.json`과 대조했다. 설치 receipt는 emulator 37.3.10, platform-tools 37.0.3, Android 35 Google APIs x86_64 r9을 기록한다. receipt의 SHA256은 `5cdc60581411552751f8ce97433d5bcfda3ff761f092df2de0f146ac75a6deff`다.

기존 실행은 main `4599d70791126e7c48841bd7dbcae6a48b811e7f`에서 수행했다. 최초 PWA 및 OS 진단은 boot에서 실패했다. 이어 `node --import file:///F:/CodexTemp/ybh-u039-loopback-diagnostic-20261126.mjs --input-type=module`로 `runAndroidOwnedProbe`를 호출한 run `13d83549-d164-4a28-9d28-ce4ee5d7299e`는 Android 15 부팅·절전·깨우기를 통과하고 앱 전환에서 제한 시간에 도달했다. `F:/CodexTemp/ybh-u039-android-os-loopback-20261126/os-probe.json`의 전체 상태는 `failed`다. 같은 로더를 `node --import tsx --import file:///F:/CodexTemp/ybh-u039-loopback-diagnostic-20261126.mjs scripts/android-pwa-runtime.mjs --run --sdk F:/CodexTools/ybh-android-503-sdk --run-root F:/CodexTemp/ybh-u039-android-pwa-loopback-20261126`에 적용한 run `0972767f-b00b-46f6-b977-3568f100b25a`도 실패했고 Chrome 검사 결과는 비어 있다. 해당 `pwa-receipt.json`의 입력·결과 SHA256은 실제 두 파일과 일치한다. 이 실행들의 JSON과 receipt를 보존했다.

main에 빠져 있던 리스너 변경을 실행 source [`806bb29`](https://github.com/Polalise/YBH_Company/commit/806bb2924e17fa48b32faa977f9192988a40934e)의 공식 probe에 반영했다. Windows ADB는 `-L tcp:localhost:<전용 포트>`의 `localhost`를 IPv4 루프백으로 해석한다. 클라이언트는 `127.0.0.1`에 직접 연결한다. 전용 5046 실행에서 Windows 리스너 목록에 `127.0.0.1:5046`만 확인했고 소유 SDK의 ADB 명령행과 대조했다. 루프백 접속은 성공했고 같은 PC의 비루프백 IPv4 주소 세 곳의 접속은 응답 제한 시간에 도달했다. [ADB 소켓 구현](https://android.googlesource.com/platform/packages/modules/adb/+/30e74acef93318b07a2de7ffca5086dde868ad01/socket_spec.cpp)

| 실행 명령과 근거 | 판정 |
| --- | --- |
| `node scripts/android-owned-probe.mjs --run --sdk F:/CodexTools/ybh-android-503-sdk --run-root F:/CodexTemp/ybh-u039-official-os-806bb29` · `454cb7d1-638b-445a-8f4b-db318735dd5e` · `os-probe.json` SHA256 `a9b1026baf54edb031944d8627cd7b73ce5a33eadf31d615c94f955258337509` | WHPX, Android 15/API 35 부팅·절전·깨우기 통과. Settings→Home 전환 시간 초과. 게스트 재부팅에 도달하기 전에 종료. |
| `node --import tsx scripts/android-pwa-runtime.mjs --run --sdk F:/CodexTools/ybh-android-503-sdk --run-root F:/CodexTemp/ybh-u039-official-pwa-806bb29` · `bbc64630-774a-4864-9df1-3149946dfb36` | 게스트 부팅 단계에서 실패. `sourceMatched=true`, PWA 검사 0개. receipt의 report SHA256 `43b370dfdf00f2214e660070b070e9878c954538c2a557f1211d4281030f30c3` 일치. |
| `node --import tsx --input-type=module`로 `runAndroidPwaProbe(androidProbePlan({...}))` 호출 · SDK 동일 · `F:/CodexTemp/ybh-u039-official-pwa-alt-806bb29` · console 5584, private ADB 5046 · `bfd3183a-13b8-49f8-81ea-b88a76ef9334` | Android 15/API 35 부팅과 소유 AVD 확인 후 booted 콜백을 마치기 전에 실패. `sourceMatched=true`, PWA 검사 0개. `pwa-receipt.json`의 input SHA256 `9c40ec596792147fa2ad9efa7a19fe97ce8114fe695127f7d71d3b9fc7f715b0` 및 report SHA256 `d7dacbc41e11fd4ebb2eefdc5668923b8d0f3c59f8a5718d1928dfa54ac11692`를 실제 두 파일과 대조했다. |
| `node --input-type=module`로 동일 source의 `runAndroidOwnedProbe` 호출 · SDK 동일 · `F:/CodexTemp/ybh-u039-launcher-ready-806bb29` · console 5586, private ADB 5047 · `f6b7a8d6-2ab7-4559-9a78-8511e89dddad` | **`os-probe-passed`**. Android 15/API 35에서 WHPX·부팅·가상 절전·깨우기·Settings→Home 전환·`boot_count` 증가를 동반한 게스트 재부팅 통과. `os-probe.json` SHA256 `6fb158a2dfeed42b28b15822336810f8e7d2f078863bdf90d8cda0fc3281fd1c`. |

OS 통과 실행은 booted 콜백에서 Nexus Launcher 전경을 기다린 뒤 공식 probe의 OS 검사를 수행했다. 실행 명령 전문은 `F:/CodexTemp/ybh-u039-launcher-ready-806bb29-command.ps1`에 있다. OS probe는 별도 receipt를 생성하지 않아 결과 JSON의 SHA256을 대조했다. 소유 emulator와 ADB 종료, 전용 포트 폐쇄는 각 `os-probe.json`의 `emulatorExited`, `adbServerExited`, `portsClosed`를 확인했다. 마지막 진단 뒤 전용 SDK 실행 프로세스와 검사 포트의 리스너가 사라진 것도 확인했다.

OS 통과 실행의 종료 단계에서 Chrome 전경 확인을 시도했을 때 전경 activity는 `com.google.android.apps.nexuslauncher/com.google.android.apps.nexuslauncher.NexusLauncherActivity`였다. 당시 `launcher-chrome-diagnostic.json`의 SHA256은 `af22d830aeb4b431d3bc3dc23b5df2a8df13751e214aa97a03c68ff696afaf15`다. Chrome 설정이나 동의 입력 없이 종료했다.

후속 Chrome 전경 진단은 source `d2d542066d0990d7fba19de34fc06d37087aacf0`의 소유 AVD에서 run `d1fd83b9-9e64-409c-892a-0d38cad98803`으로 실행했다. Nexus Launcher 준비 뒤 `pm path com.android.chrome`로 패키지를 확인하고 private ADB 5048 / emulator 5588에서 `am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p com.android.chrome`를 실행했다. 시스템 응답 `Status: ok`와 전경 창이 모두 `com.android.chrome/org.chromium.chrome.browser.firstrun.FirstRunActivity`를 가리켰다. 화면 문구는 캡처하지 않았으며 초기 설정 입력 전에 전용 에뮬레이터와 ADB를 종료하고 포트 폐쇄를 확인했다.

명령 전문은 `F:/CodexTemp/ybh-u039-chrome-launch-diagnostic-d2d5420-command.ps1`에 있다. 같은 이름의 디렉터리 안 `chrome-launch-diagnostic.json`의 SHA256은 `3ea790ed1272dbf6a3e7b74001cba355910d70d9bf00abcb4f9566e1e311528f`다. 콜백이 OS 단계 전에 의도적으로 종료하므로 이 run의 `os-probe.json`에는 `failed`가 기록된다. 앞선 Android OS PASS는 별도 run의 결과다. 당시 PWA 보고서 3건은 모두 boot 또는 booted 단계 실패, PWA 검사 0개, `actualAndroidAcceptance=false`를 기록했다. `FirstRunActivity`는 위의 별도 Chrome 런처 진단에서 관측했다. 미검증 항목은 매니페스트, 서비스 워커의 정적 캐시와 재부팅 후 보존, 오프라인 고정 안내, 화면 꺼짐 시 SSE 해제, 복귀·앱 전환·재부팅 후 snapshot/SSE 재동기화, 403 접근 거부, 오래된 상태 표시다.

U039는 부분 구현이다. 실기에서 PWA 홈 화면 설치·실행 및 인증, 실제 Wi‑Fi↔LTE 전환, 제조사 절전 정책, 잠금·앱 전환·재부팅 후 연결 복귀, 403·오래된 상태 표시를 확인해야 한다.

## 동작

- 간략 보기는 관측된 직원·작업실 최대 3곳을 조합한 Canvas와 직원 목록, 최근 이력을 표시한다. 직원 선택과 장소 설명은 HTML 버튼으로도 제공한다. 고정 배너 속 가짜 직원은 없다.
- 상세 보기는 2열 직원 카드, 선택 직원의 실제 작업·파일/웹 대상·관측 시각·상태 근거와 외형 선택을 표시한다. 8명 단위 더 보기로 긴 목록을 제한한다. 가로 회전에도 상세 보기와 선택을 유지한다.
- 장소는 업무 목적의 시각화다. 수동 지정과 마지막 관측을 구분한다. Work 목록 메타데이터·재구성 중인 기록은 실행/장소를 단정하지 않는다. 실패·입력 대기·응답 반환·과거/끊김도 작업 중 애니메이션과 구분한다.
- 새 그림체 4종과 기존 나머지 12종을 각각의 실제 종 이미지로 표시한다. 요청된 작업석·배경을 재사용한다. 이번 UI 통합 때문에 추가 이미지 제작은 필요하지 않았다.
- 작업 탭은 기존 TaskBoard와 실제 저장 API를 사용한다. 탭 전환과 모바일→데스크톱→모바일, 데스크톱→모바일→데스크톱 전환 중 각 화면의 편집 초안을 보존한다. React Activity로 한번 방문한 각 트리의 상태와 DOM 입력을 유지하고 숨김 상태의 효과는 중지한다. 서로 다른 화면의 초안을 합치거나 자동 저장하지 않으며 페이지 새로고침까지 보존하는 기능은 아니다. 비공개 추론을 수집하지 않는다.
- 이미지·건축 메타데이터와 최초 snapshot/SSE에 10초 기한을 둔다. 오류를 표시하고 명시적 재시도로 복구한다. 장면 오류는 프로젝트/빈 화면 전환 뒤에도 보존해 자동 반복 요청을 막는다.
- 읽기/타이핑 프레임은 420ms 단위로 예약한다. 화면 밖·숨김·연결 끊김·오류·동작 줄이기에서는 반복 그리기를 중지한다. 물리 휴대폰의 배터리/FPS 측정 결과는 아니다.

## 검증과 재현

`yarn build`는 타입 검사와 production 빌드를 포함한다. 최신 main c603ac4를 정상 merge한 상태에서 전체 테스트 173개가 통과했다. 브라우저 결과는 이 폴더의 `*-verification.json`과 캡처를 참고한다. 캡처의 세션은 모두 명시적인 합성 데이터다.

검증 서버: `OFFICE_PORT=4334`와 별도 `OFFICE_STATE_FILE`을 지정하고 `yarn tsx scripts/mobile-runtime-probe.ts`를 실행한다. 실제 앱 빌드·HTTP/SSE·보드 핸들러에 메모리 Store와 합성 데이터를 연결한다. 운영 4310 서버나 운영 SQLite는 사용하지 않는다. 동일 서버 상태를 바꾸므로 아래 브라우저 검사는 순서대로 실행한다.

```powershell
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live open http://127.0.0.1:4334
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-runtime.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-runtime-errors.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-pending.js
npx --yes --package @playwright/cli playwright-cli -s=ybh-mobile-live run-code --filename scripts/verify-mobile-desktop-draft.js
```

회전 검사는 #393부터 별도 실행 구역을 사용한다. `yarn build` 뒤 현재 linked worktree와 이미 설치된 `@playwright/cli`의 `playwright-cli.js`를 명시한다.

```powershell
node scripts/run-mobile-runtime-capture.mjs --root . --cli <existing-playwright-cli.js>
```

이 명령은 자체 생성한 임의 loopback 포트의 합성·메모리 fixture와 고유 CLI 세션만 사용하고 종료한다. 외부 주소·운영 snapshot·사용자 토큰을 받지 않는다. 회전/선택 유지, 30명 목록 페이지와 포커스, 최대 확대의 라벨 충돌, 화면 밖 그리기 중지를 검사하며 현재 가벼운 보기 기본값에서 명시적으로 사무실 그림을 선택한다. PNG와 허용 JSON은 `output/capture-staging/run-<UUID>`에만 저장한다. 직접 `verify-mobile-runtime-rotation.js` 호출은 쓰기 전에 대체 명령을 안내하고 거절한다. 기존 문서 이미지와 과거 결과는 덮어쓰지 않는다. 다른 레거시 캡처 명령은 이번 이관 대상이 아니며 위 목록을 새 staging 보장으로 해석하지 않는다.

완료 sidecar는 입력·출력 바이트 무결성 기록이며 실제 휴대폰, 권리, 전체 의존성·에셋 원본의 수집이나 U008 전체 완료를 보증하지 않는다. 상세 경계는 [출처 계약의 #393 절](../../ARTIFACT_PROVENANCE.md#393-모바일회전캡처)을 따른다.

320/390/430/680px, 데스크톱1280px, touch/DPR2의390↔844 회전, 긴 한국어 이름 30명, 검색·선택·장소/이력 변경, 외형16종, SSE 단일 연결, 실제 보드 POST, 연결/이미지404·디코딩·응답 보류와 명시적 복구를 검사한다. 실기기 Safari/Android 인증·원격 접속·운영 배포 완료를 의미하지 않는다.

초기 회전 검사의 화면 밖 중지 대기는 timeout이었다. 원인은 합성 데이터의 이력이 짧아 실제로 캔버스를 화면 밖에 놓지 못한 검사 조건이었다. 이력을 갖춘 30명 fixture로 수정하고 `getBoundingClientRect().bottom < 0`를 먼저 검증한 뒤 그리기 횟수가 증가하지 않는 것을 확인했다. 상세 탭 상태는 App으로 올려 실제 방향 전환 중 유지하도록 보완했다.

추가 대칭 경계 검사에서는 데스크톱에서 시작한 미저장 한글 초안이 모바일을 거친 뒤 사라지는 실제 회귀를 재현했다(`desktop draft form lost across mobile boundary`). desktopVisited와 대칭 Activity 경계를 추가해 수정했다. 데스크톱 시작 초안의 보존·서버 자동 저장 없음·숨겨진 desktop canvas의 clearRect 횟수 중지·고유 ID·상세 포커스·단일 SSE를 별도 `desktop-draft-verification.json`에 기록한다.

| 간략 | 상세 |
| --- | --- |
| ![간략](compact-390.png) | ![상세](detail-390.png) |

독립 검토: [코드](code-review.md), [UI](ui-review.md). 디자인 계약: `src/mobile/DESIGN.md`. 기존 합성 시안 `/mobile-proof.html`은 별도 에셋 검증 자료로 유지한다.

## #401 명시 모바일 회귀 capture profiles

`run-mobile-runtime-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로> --case <profile>`은 자신이 띄운 UUID별 메모리 fixture와 전용 CLI 세션만 사용한다. 외부 base/token/임의 script/빌드 경로 CLI 입력은 없다. 생략한 case는 기존 rotation이다. runtime/runtime-errors/waiting/waiting-errors/layout을 추가했으며 각 profile의 고정 PNG 이름·폭·검증 체크가 전부 있어야 성공 sidecar가 생긴다. 실행 전 커밋한 source와 같은 clean build가 필요하다.

기존 verify-mobile-runtime.js와 verify-mobile-runtime-errors.js의 직접 run-code는 파일/브라우저를 건드리기 전에 거절된다. 두 검사는 이제 위 owned runner의 runtime/runtime-errors로 실행한다. 기존 pending/desktop-draft 등 이번 범위 밖 도구는 일괄 비활성화하지 않았다. 각 profile이 독립 fixture를 소유하므로 수동4334 fixture를 별도로 시작하거나 bearer token을 넘기지 않는다.

runtime은 합성 초기 preference를 light로 명시해 선택/상태 표시와 shared Office canvas 미생성·그리기0을 먼저 확인한다. 제품 DEFAULT_DISPLAY는 full이며 바꾸지 않았다. 이어 UI로 full을 선택해 shared renderer를 검사한다. 과거 모바일 전용 draw-count와2초10draw 기준은 현재 renderer에 적용되지 않는다. 실제 clearRect와 독립 RAF 기회를 세어 draw>0과 기회당1회(+경계3회) 한계를 검사하고, reduced motion/화면 밖 중지는 별도 의미로 보존한다. 이를5Hz 보장·실기기 배터리/FPS 인증으로 해석하지 않는다.

기존 snapshot/SSE·처리/입력/실패/Work 의미·검색/선택/외형·실제 메모리 보드 POST·초안/뷰포트 보존, 이미지404/잘못된PNG/metadata503/대기시간초과와 명시 복구 의도를 유지한다. 표현이 바뀐 renderer/selector는 그 의도로 대조하며 빈 DOM 배열의 every만으로 통과하지 않는다. PNG/정제 report/source-trace/fixture identity/종료 상태는 새 capture-staging UUID에 남고 고정 docs PNG는 교체하지 않는다. 실패·부분 자료도 보존하며 서버/클라이언트 종료 확인 실패를 성공으로 세지 않는다.

#401 측정 범위 보완: lazy 이미지는 실제 대상 카드/이미지를 스크롤한 뒤 complete/naturalWidth를15초 상한으로 확인한다. 상세·작업 캡처는 검사한 대상을 포함하는 viewport이며 긴 전체 문서를 상한 없이 저장하지 않는다. 반환 검사는 특정 sprite 이름 대신 양성 actor의 work gesture wait/idle/progress0을 확인하고, reduced/disconnect/stale/수집오류는 실제 clearRect 정지로 별도 대조한다. 이 값은 보관·합성 UI 신호이며 실제 업무 완료/성과 인증이 아니다.


## #436 light/mobile lifecycle 캡처 경계

현재 `verify-light-mobile-lifecycle.js` 한 개의 재현 진입은 `node --import tsx scripts/run-light-lifecycle-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로>`다. 명시 adapter 없는 legacy callback은 browser/고정 PNG 쓰기 전에 대체 명령을 안내하고 거절한다. `verify-mobile-lifecycle-resume.js`와 다른 기존 검증을 함께 비활성화하지 않는다. 정지 캡처/새 출처 연결은 실제 휴대폰·OS 설치·재부팅·네이티브 배경 수용의 완료가 아니다.

기존 PC1440×1000/DPR1·모바일390×844/DPR2에서 light20개/widget5개 상한·선택 참조 유지·reload 선호·관찰 seq 불변/SSE1개·정적 캐시의 허용 파일·잘못된 네트워크/손상된 이전 cache bytes 거절·실패 업데이트의 현재 cache 보존·offline 실제 관측 데이터 없음·명시 cache 해제·작업 API 변경 없음·가로 넘침 없음 조건을 유지한다. 이 case의 새 own browser context에서만 `serviceWorkers: allow`를 선택한다. 공통 CLI의 기본 block/전용 빈 global 설정/child 환경 allowlist는 유지하고, 사용자 origin/cache·OS/전역 설정을 변경하지 않는다. API/관측 본문을 cache에 넣는 기능을 추가하지 않는다.

기존 mobile runtime factory를 새 own child에서 직접 읽기 재사용한다. port0·UUID/token identity·메모리 Store·고유 state directory와 선택 배포 build를 사용하며 운영4310/4311/DB/실제 snapshot/collector/model/provider에 연결하지 않는다. owner disconnect/stop listener는 동적 import/fixture 생성 전에 등록한다. 생성 도중 취소·ready callback 실패는 own close를 시도한다. 종료 proof·자기 child exit·loopback listener 종료를 별도로 대조하고 실패/강제 종료를 cleanup 성공으로 바꾸지 않는다. child 출력은128KiB를 넘으면 거절하며 원문 stdout/stderr는 보관하지 않는다.

성공 PNG는 desktop1440×1000과 mobile780×1688 각각1장이다. 별도 desktop/mobile failure PNG 허용 이름과 성공2장을 혼합하지 않는다. 개당8MiB·총40MiB·최대1440×1000 pixels 안에서 PNG 전체 decode·정확한 치수·SHA와 중복/경로/token을 검사한다. 원문 error/body/URL/session ID 대신 고정 phase·failureKind·bounded numeric diagnostics만 남긴다. 미완료 run과 부분 산출물을 보존하고 유효 sidecar 없는 실패를 성공으로 판정하지 않는다.

선택 source·배포 JS/CSS/HTML·shell metadata를 개당16MiB/64개·합계64MiB 안에서 읽기 전 남은 예산으로 보존한다. 시작/종료 clean·동일 commit/inputDigest·선택 원본 SHA와 CLI launch config 실파일 전후 비교가 성공 조건이다. 전체 dependency/원본 자산 archive나 실행 바이너리 귀속/권리 인증이 아니다. 선택 config의 browserName chromium/channel chrome/headless/isolated와 실제 보고 browser version을 구분하며 processImage/binaryBinding·과거 parent·권리는 unknown이다. pure/fake 검사와 실제 built UI 수용은 source별로 별도 기록한다.


초기 clean source `df22c83a180cabea8ba7858a267d0fe58c02f816`의 실제 실행 `886e5c79-2529-4224-9777-c95d54653e36`은 desktop install 단계에서 실패했다. 성공 PNG0·desktop failure PNG1·유효 sidecar 없음으로 보존하며, fixture/child/listener·writer·CLI 종료 및 선택 source 전후 일치는 모두 true였다. 이 자료만으로 서비스 워커 요청의 인증 누락이나 제품 오류를 확정하지 않는다.

선택 Node24 내장 `_http_server` source의 `http.server.response.finish` channel과 request/response/socket/server 키를 읽기 확인한 후, 새 own child에서 자기 fixture localPort만 관찰한다. worker·manifest·offline HTML·두 아이콘의 고정 enum과 status/Authorization 존재 bool별 수만 남긴다. 응답 객체당1회·총256개 상한·subscriber 예외 격리·종료 시 구독 해제를 적용한다. 본문·헤더 값·원URL·세션 ID를 남기거나 HTTP 요청을 변경하지 않는다. 원문 오류 대신 고정 install 하위 단계와 안내 상태 enum을 추가해 이후 진단 실패와 실제 수용을 구분한다. factory/API/제품/전역 monkeypatch·권한 완화는 없다.


진단 source `661e39e251b4fe46c0cbe9b8f3c0aa9b00edc038`의 실행 `a40a01cc-5cf1-4382-89db-74bc0d4b9543`도 install/enable-status에서 실패했다. own HTTP finish는 manifest200/Authorization 있음1건과 worker403/Authorization 없음1건, preload0건으로 관측됐고 예외/상한 초과는0이었다. native 서비스 워커 등록 파일 요청이 context extra headers를 전달하지 않는 경계가 확인됐다. 성공 PNG0·failure PNG1·sidecar 없음과 모든 소유 종료/source 전후 일치를 보존한다.

이 case 전용 auth bridge는 방금 직접 생성·identity 검증한 backend handle만 내부 WeakMap으로 허용한다. 자기127.0.0.1 host/port/origin과 nonce를 검사하고, 새 own context의 HttpOnly session cookie는 고정worker·manifest·offline HTML·두 아이콘 GET에만 허용한다. API/SSE/scenario는 여전히 명시 Bearer가 필요하며 cookie만으로는403이다. GET/HEAD 이외·범위 밖 쿠키 요청·외부 target·HTTP redirect는 거절하고 Cookie를 backend로 전달하지 않는다. worker/manifest/static 응답 바이트를 수정하거나 선행 integrity로 차단하지 않아 tamper·bad-update·기존 cache 보존 검사는 원래 브라우저에서 수행한다. client/upstream 각각64개·요청4096개·응답당16MiB/전체64MiB 상한과 독립 close/관측/TCP 종료를 기록한다. 공통 factory/API/제품/CLI default block은 변경하지 않는다. 이 추가 fixture 인증 연결은 실제 사용자 인증·설치 수용의 증명이 아니다.


고정 clean source `b5b90342fa08b22cc30720754184d97e3d9897bc`의 원인 교정 실행 `f0557f3c-bdca-44be-b263-efb5ee9a5746`은 PC/mobile 원23개 assertion을 완료했다. 성공 PNG는1440×1000/DPR1과780×1688/DPR2 각각1장이며 전체 decode·SHA를 대조했다. 입력61개·출력9개·sidecar72파일 검사는 valid/file-integrity-only다. 양쪽 widget5개·offline 고정 안내·model0, 실제 보고 browser157.0.8103.80을 기록한다. bridge는 Bearer258건/static cookie4건·13,886,246bytes를 원바이트로 연결했고 거절/오류0이었다. backend의 선택 정적 finish16건은 모두200/Authorization 있음이며 예외/상한 초과0이다. 시작/종료 source clean·같은 commit/inputDigest·선택 원본 SHA와 CLI 설정 실파일 전후가 일치했다. proxy client/upstream/server/listener·backend child/listener·writer·named CLI의 종료 확인은 모두 true다.

같은 source에서 전용16개+기존 offline-shell9개=관련25개·타입/build31.29초를 통과했다. 후속 변경은 이 source별 수용 문서 기록뿐이며 UI/응답 전달 코드를 바꾸거나 추가 실제 캡처를 하지 않는다. 최종 remote/문서 검사는 별도 기록한다. 앞선 두 실패와 그 failure PNG/sidecar 없음은 그대로 보존한다. 물리 기기·실제 사용자 인증/설치·전체 시각/권리·실행 binary/processImage·과거 parent는 미검증/unknown이다. hosted CI가 계정 사유로 시작하지 못하면 성공으로 표시하거나 재시도하지 않으며, 로컬 검사·PR 검토·일반 merge 판정을 구분한다.


최신 main `2f8f8a6`를 합친 union `e13b538`은 별도 source다. 우리 helper/runner/verifier의 실제 보관 bytes·공통 CLI 세션/root 검사 함수 본문과 배포28파일 SHA가 B5와 같음을 대조했다. union 관련25개·타입/build37.44초·remote18·문서898/링크2352 통과와 실제 B5 실행을 구분한다. 이 마지막 문서 기록 후 코드 수정·추가 실제 캡처·개별 전체 회귀 반복은 없다.


## #447 복귀 회귀의 metadata/실패 경계

`node --import tsx scripts/run-light-lifecycle-capture.mjs --root <현재 linked worktree 절대경로> --cli <기존 playwright-cli.js 절대경로> --case resume`는 기존 실행기의 명시 case다. case를 생략한 cache 기본 흐름·원23개 검사·owncontext SWallow/정적 cookie bridge는 바꾸지 않는다. resume는 자기 context의 SWblock과 직접 생성/identity 확인한 메모리 fixture의 Bearer만 사용한다. cookie 쓰기·authbridge 호출은0이며 공유 factory/API·제품·다른 capture 프로필을 수정하지 않는다. legacy resume callback은 명시 adapter 없이는 browser/고정 failure PNG 쓰기 전에 대체 명령을 안내하고 거절한다.

원래 PC1440×1000/모바일390×844에서 hidden/offline/403/응답 유실 동안 같은 미저장 보드 초안 유지, 주입60개 복귀 신호→fresh snapshot1/SSE1, 첫 bad-delta 기준선1회·반복 bad-delta 자동 요청0·수동 복구, 관찰 seq/작업 POST 불변을 유지한다. visibility/pageshow·응답 유실은 주입한 신호이며 실제 잠금/네이티브 background/LTE 복구 수용이 아니다. 성공 이미지를 만들지 않고 정제 결과·숫자 counter·source/end/config·종료 JSON5개와 sidecar만 남긴다. 성공 reader는 두 case·동일 seq·snapshot/protocol delta1/1/0·SSE1·성공PNG0과 허용 파일 역할/SHA/경로·예산·독립 종료를 다시 검사한다.

실패 때만 `images/resume-failure.png`1장을 실제 page viewport/phase와 함께 보존한다. CSS scale1440×1000 또는390×844·개당8MiB·최대1440×1000 pixels 안에서 PNG 전체 decode/SHA와 실제 frame 치수 일치를 확인한다. 실패나 PNG 없는 미완료 run을 유효 sidecar 성공으로 바꾸지 않는다. raw error/body/URL/실제 session ID 대신 고정phase/failureKind·bounded numeric diagnostics만 기록한다. 합성 document.hidden override는 own page에서 복원하고 context/CLI/writer/child/listener 각각 종료를 확인한다.

선택 source·실제 배포 JS/CSS/HTML은 입력64개/개당16MiB/총64MiB·읽기 전 잔여 예산으로 보존한다. 성공은 시작/종료 모두 clean·동일 commit/inputDigest·선택 원본 SHA 및 CLI 실파일 전후 match가 필요하다. 타입이 있는 reader는 JSON별2MiB·metadata합계12MiB·입력합계64MiB·중복/추가 PNG/범위 밖 경로를 거절한다. 전체 의존성 archive·실기기·사용자 인증·실제 업무 완료·binary/processImage·과거 parent·권리 인증을 뜻하지 않는다. fake/실제 built UI/후속 union 검증은 source별로 구분한다.


수용 source `4cd302f3c5620a03d131f7f60150b1a5e274cf25`의 실제 실행 `1906b36b-3655-4b0f-a6f3-a67e1b0fa928`은 원13개 assertion을 PC/mobile 두 표면에서 완료했다. 각60개 주입 신호의 fresh snapshot delta1·첫 protocol 복구1/반복 자동 요청0·SSE1, sourceSeq21→21/35→35와 같은 초안 보존을 확인했다. 성공PNG0·입력59개·출력JSON5개·유효 sidecar66파일이며 같은 strict reader를 저장된 JSON에 다시 적용해 통과했다. source 시작/종료 clean·동일 commit/inputDigest·선택 원본 SHA와 CLI 실파일 전후 match, document.hidden override 복원·두 context·writer·child/listener·named CLI 종료는 모두 true였다. SWblock·직접Bearer·cookie 쓰기/authbridge 호출/model0이며 실제 보고 browser157.0.8103.80이다. 실제 잠금/네이티브 background/통신망 전환·사용자 인증·업무 완료·전체 권리·binary/processImage/과거 parent는 미검증/unknown을 유지한다.

최초 union `cda4469` 관련22개는21통과/1실패였고, 정제된 scope를 reader가 다시 unknown 필드로 거절한 실제 pipeline 실패를 보존했다. `4cd302f`는 고정 scope만 허용하고 정제→재정제 동등·임의 scope 거절을 확인했으며, 실패 pipeline1개와 typed 검사1개만 다시 실행해 통과했다. 이 두 실행의 수를 합산해 새 전체 검사 수로 표시하지 않는다. 같은 fixed source의 타입/build37.06초·remote18·문서898/링크2352 통과 뒤 실제 실행했고, 이 마지막 기록은 문서 변경뿐이다. 추가 실제 캡처·개별 전체 회귀 반복은 없다. 근거는 각 UUID `output/capture-staging`과 `output/mobile-runtime-capture/mobile-resume-final-reader-audit.json`, `mobile-resume-union-related.log`/`mobile-resume-idempotent-fixed.log`에 보존한다.
