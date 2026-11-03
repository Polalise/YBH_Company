# 개인 휴대폰 외부 관제 운영

## 구성과 접근 경계

개인 휴대폰 HTTPS → ngrok Google OAuth 및 이메일 한 개 허용 → 로컬 중계기 `127.0.0.1:4311` → 기존 운영 관제 서버 `127.0.0.1:4310`.

공유기 포트 개방과 SSH는 필요 없다. ngrok 정책은 OAuth를 먼저 적용하고 허용 이메일과 다른 계정을 거부한다. 외부에서는 GET/HEAD만 허용한다. 중계기 역시 loopback Host와 GET/HEAD만 허용한다. 앱의 기존 Host/Origin 검사는 유지하며, 인증된 조회 요청만 중계기가 로컬 서버로 전달한다. 외부 보드 편집은 지원하지 않는다. 인증·토큰·이메일 설정은 Git에 넣지 않는다.

## 전송량 절감

중계기는 `/api/events`에 최신 전체 snapshot을 즉시 보낸 후 15초 간격으로 보낸다. 로컬 화면의 SSE와 수집 주기는 바꾸지 않는다. 서버 ID·순번이 낮아져도 최신 전체 상태를 그대로 보내므로 운영 서버 재시작을 처리한다. upstream 오류나 잘못된 snapshot에서는 스트림을 닫아 브라우저에 끊김이 전달되며, 정상으로 복구되면 EventSource 재연결로 새 전체 상태를 받는다.

- 브라우저가 지원하면 큰 사전을 유지하는 연속 Brotli 스트림으로 이전 snapshot 내용을 재사용한다. gzip/무압축 폴백도 있다. 각 갱신마다 flush해 연결을 끝내지 않고 즉시 화면에 전달한다.
- API와 HTML은 `no-store`다. 이름에 콘텐츠 해시가 있는 Vite 자산만 장기 캐시한다. 나머지 이미지·자산은 콘텐츠 기반 ETag로 매번 재검증하며, 변경 시 새 파일을 받는다.
- 최초 이미지 다운로드·재연결·새 에셋·인증 요청·HTTP 헤더는 여전히 전송량을 사용한다. 휴대폰/브라우저가 달라지면 캐시도 별개다. 월 한도 내 무제한 사용을 보장하지 않는다.

2026-10-28 PC의 실제 snapshot 4개(15초 간격)로 측정한 본문:

| 표본 | 원본 바이트 | 연속 Brotli 바이트 |
| --- | ---: | ---: |
| 첫 상태 | 1,180,397 | 187,403 |
| 다음 갱신 | 1,181,203 | 1,050 |
| 다음 갱신 | 1,181,663 | 563 |
| 다음 갱신 | 1,182,320 | 767 |

동일 상태 반복은 별도 시험에서 15바이트였다. 위 수치는 해당 활동 표본의 본문 압축 결과이며 ngrok 청구 대시보드의 총 전송량이나 장기간 보장이 아니다. 운영 외부 브라우저에서도 gateway 로그의 `encoding=br`, 관찰기 연결됨, 60개 관측 세션을 확인했다.

## 설치·시작·종료

Node 24 이상, Microsoft Store의 ngrok, 기존 보호된 `ngrok.json`과 `traffic-policy.json`이 필요하다. 기본 설치 폴더는 `%USERPROFILE%\.devspace-office-remote`다. Codex MSIX의 AppData 경로 가상화와 분리하기 위해 LOCALAPPDATA 아래에 두지 않는다.

최초 ngrok 설치는 공식 권장 경로인 `winget install ngrok -s msstore`를 사용한다. 직접 다운로드한 실행 파일은 이 PC에서 2026-10-28 Defender 격리 기록이 확인됐다. 격리를 복원하거나 보안 예외를 추가하지 않고 Store 버전으로 교체했다. [공식 Windows 안내](https://ngrok.com/download/windows).

기존 설정 파일을 설치 폴더에 준비하고 다음을 실행한다. 이 설치기는 기존 Google 단일 이메일 제한·조회 전용 정책을 검사하고, 중계기 사본과 사용자 로그인 자동 시작 작업 `DevSpaceOfficeRemote`를 등록한다. ngrok 토큰 파일에는 현재 사용자와 SYSTEM/관리자만 접근하도록 설정한다.

```powershell
powershell -NoProfile -File scripts/install-remote-gateway.ps1
powershell -NoProfile -File "$env:USERPROFILE\.devspace-office-remote\start.ps1"
```

Store 실행 별칭은 짧게 실행되는 런처 PID를 반환할 수 있으므로 실제 설치 패키지의 실행 파일을 매번 찾아 실행한다. 예약 작업은 상시 모델 호출이 없는 일반 Windows 프로세스 실행이며, 로그인 후 중계기와 ngrok만 시작한다. 기존 관제 서버는 별도 실행해야 한다. 자동 시작은 설정 확인까지 했으며 실제 PC 재부팅 검증은 하지 않았다.

종료는 설치 폴더의 `stop.ps1` 또는 `stop.cmd`를 사용한다. 기록된 PID·실행 경로·생성 시각이 모두 맞는 프로세스만 종료하며 기존 4310 운영 서버는 종료하지 않는다. `start.cmd`/`stop.cmd`는 이 PC에 제공한 더블클릭 래퍼다.

확인할 상태: `Get-ScheduledTask -TaskName DevSpaceOfficeRemote`, 로컬 `http://127.0.0.1:4311/`, ngrok 로컬 API `http://127.0.0.1:4040/api/tunnels`. 로그는 설치 폴더의 `gateway.log`, `gateway-error.log`, `ngrok.log`, `ngrok-error.log`, `runtime-error.log`다. 과거 오류 로그보다 현재 작업·프로세스·HTTP 응답을 우선한다.

## 운영 소스가 바뀌었을 때

1. 기존 운영 배포 절차대로 새 소스를 빌드하고 4310 서버를 재시작한다. `office-server.ps1 start`는 이미 실행 중이면 빌드를 하지 않으므로 새 버전 반영에는 README의 `restart`를 사용한다.
2. 외부 화면을 새로고침한다. HTML과 API는 저장하지 않으며, 변경된 자산은 새 해시 또는 ETag로 받는다. 서버 재시작 중 연결이 끊기면 브라우저 재연결 또는 모바일 연결 갱신 버튼으로 복구한다.
3. **4310 포트와 `/api/snapshot` 계약이 같으면 ngrok 인증·주소·토큰 재설정은 필요 없다.** 중계기는 저장소 checkout과 별개의 설치 사본으로 실행되므로 Git 소스 변경이나 관제 서버 재시작에 묶이지 않는다.
4. 중계기 코드 자체를 업데이트할 때만 원격 `stop.ps1` → `install-remote-gateway.ps1` → 원격 `start.ps1` 순으로 갱신한다. 포트/API 계약/허용 계정이 바뀌면 해당 외부 설정도 맞춘다. Google 세션이 만료되면 같은 계정으로 다시 로그인한다.
5. PC 절전·종료·인터넷 끊김·ngrok 무료 한도 소진에서는 볼 수 없다. 보안 프로그램이 실행 파일을 차단하면 반복 실행하거나 예외를 추가하지 말고 차단 기록과 공식 배포 상태를 확인한다.

## 검증

`node --test scripts/remote-gateway.test.mjs`는 격리된 가짜 upstream/중계 서버로 Host·쓰기 차단, 캐시 재검증·변경 감지, 연속 압축 flush와 사전 재사용, SSE 주기·upstream 실패 처리를 검증한다. 운영 DB를 변경하지 않는다. 기존 `yarn test` 241개와 `yarn build`도 통과했다. 실제 Android LTE/5G 및 다른 Google 계정 로그인은 별도 미검증이다.


자동 검토 회의와 소유 실행의 로컬 원문·응답은 원격 관찰 범위에서 제외한다. 중계기는 `/api/meetings`와 `/api/execution`을 GET/HEAD에도 403으로 차단하며 upstream에 전달하지 않는다. [회의 계약](design/REVIEW_MEETINGS.md)을 참고한다.


## U009/U010 snapshot UTF-8 바이트 경계

중계기는 /api/snapshot JSON(GET/HEAD)과 /api/events의 upstream snapshot을 JSON.parse/관찰 경계 전에 isUtf8로 검사한다. 손상 바이트를 Buffer.toString으로 치환해 세션 ID나 상태/순번을 새 정상 근거로 채택하지 않는다. 유효 UTF-8의 실제 U+FFFD 문자, 한글·emoji와 HTTP write 경계에서 나뉜 다중 바이트는 그대로 허용한다. 이는 ID/내용/순번의 진위를 인증하는 규칙이 아니라 primitive 바이트 경계다.

실패는 기존 정제 오류 경로를 따른다. JSON·아직 시작하지 않은 SSE는 no-store503, 이미 시작된 SSE는 연결 종료로 끊김을 알리며 손상 snapshot을 새 frame으로 발행하지 않는다. 정상 upstream을 돌려놓고 같은 중계기 주소에 명시적으로 재접속하면 새 전체 snapshot을 받는다. 실제 EventSource 자동 재접속·장치/망 장애 수용과 구분한다. snapshot에만 적용하며 일반 binary 자산, 기존16MiB 크기 한도·Host/메서드/로컬 전용 경로·압축 협상·인증/보안 설정·DTO/DB는 변경하지 않는다. 다른 JSON 경로의 전체 스키마/바이트 검증을 추가한 것은 아니다.

scripts/remote-gateway.test.mjs는 기존10건에 identity/gzip/Brotli × JSON/SSE6건을 더한다. upstream은 identity 요청의 합성 snapshot 바이트를 HTTP write 둘로 나누어 보낸다. downstream 세 인코딩을 확인하며 JSON은 손상7종의 GET/HEAD 거절, 유효 U+FFFD/한글/emoji와 기존 binary7바이트의 통과를 검사한다. SSE는 정상1 frame 뒤 손상 순번2가 발행되지 않고 닫히는지, cold503·정제 canary·같은 중계기 명시 재접속 뒤 정상3 frame을 확인한다. 순번과 상태는 시험용 값이며 실제 사용자 활동을 뜻하지 않는다.

초기 fixture는 손상 ID의 target 접두를 빠뜨려 전제 검사6건이 서버 시작·원본 파일 작성 전에 실패했다. 여섯 빈 Temp 경로와 로그를 보존하고 fixture를 고쳤으며 없는 원본/cleanup을 새로 만들지 않는다. 수정 전 제품의 다음 실행은 기존10통과·새6실패로 JSON200 채택과 warm SSE 손상 발행 지속을 재현했다. source 원본10종·실패/성공·frame/응답·cleanup을 고유 경로에 보존한다. 수정 후 표적16건은 모두 통과했다. 위241건·기존 운영/속도 기록은 과거 시점이며 이 표본이나 최종 로컬 전체 검증 결과와 합쳐 최신 전체 수용으로 세지 않는다.

서버는 각 시험이 만든127.0.0.1 OS할당 임시 포트의 upstream/중계기뿐이며 정상 종료·listening=false·client 종료를 기록한다. 실제 ngrok/인증/Google 로그인·TLS/실제 망 또는 저장장치 손상·설치 공급자/runtime·브라우저/실기기/IME/NVDA·부하/장시간·U009/U010/#167 전체 수용은 미완료다. 설치·운영 반영·외부 모델 호출·권한 변경은 없고 검토는 동일 에이전트의 별도 소스/시험 검토이며 CI/외부 독립 승인과 구분한다.
