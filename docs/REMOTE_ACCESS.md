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
