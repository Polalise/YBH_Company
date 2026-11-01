# 파일 대상 식별 한계 (U014 첫 단위)

선택 세션의 기존 snapshot에서 파일 대상 **표시 기록의 유무**만 확인하고 정규 파일 식별·작업 구간·겹침은 미평가로 둔다. 실제 충돌 탐지나 전체 U014 완료가 아니다. [U013의 제한 SHA 문자열 대조](GITHUB_STATUS.md)도 실제 파일 동일성을 증명하지 않는다.

공통 진단은 표시용 이름/사건 당시 checkout 미확인/검증된 작업 구간 없음/겹침 미평가를 고정 문구로 설명한다. 보관 범위에 대상이 없으면 미확인으로 표시하며 충돌 없음으로 바꾸지 않는다. 연결 미확인은 마지막 받은 자료임을 표시한다. 과거·복원·부분 자료가 포함될 수 있으며 시간 임계값·현재 작업·진행/완료를 추정하지 않는다.

선택 session ID가 현재 목록에서 유일하고 프로젝트와 공급자·도구 사건 출처가 맞는 보관 자료만 표시 기록 유무에 사용한다. Work·구형 공급자 미확인·누락/중복 참조는 파일 대상 가용성을 미확인으로 둔다. 다른 세션·프로젝트의 같은 이름이나 checkout을 모으지 않는다.

기존 WorkTarget.name은 정제·최대100자·대상 최대3개인 표시 메타데이터다. checkout 밖 원본의 basename과 다른 긴 이름이 같은 문자열이 될 수 있고 그 손실이 개별 필드에 모두 표시되지 않는다. Session.checkout은 현재 목록 값이며 사건 당시 checkout 계약이 아니다. common Git directory는 저장소 묶음이지 동일 working tree/파일 ID가 아니다. 이 진단은 어떤 경로 문자열도 결합·비교·정규화하거나 실제 파일/Git을 조회하지 않는다.

[순수 진단](../../src/file-identity-diagnostic.ts)과 [공통 표시](../../src/FileIdentityDiagnostic.tsx)를 PC/모바일의 선택 세션 근거에 연결한다. 일반 section/list와 native details/summary만 추가하며 새 초점/선택·알림·자동 중단·상태 변경·DTO/API/DB는 없다. 새 UI에는 원문 경로·이름·명령·본문·세션 제목을 출력하지 않는다. 기존 근거 표시와 수집/보관/공개 경계는 변경하지 않는다.

[단위 회귀](../../tests/file-identity-diagnostic.test.ts)와 [SSR 회귀](../../tests/file-identity-diagnostic-view.test.ts)는 basename/긴 이름 손실·다른 checkout/프로젝트·복원/누락·상태 불변·민감 canary를 검사한다. 합성 PC/모바일 키보드/터치와 실제 기기·NVDA·장시간은 구분한다. 정규 식별 계약·사건 checkout·실측 구간·실제 충돌 탐지는 후속이다.
