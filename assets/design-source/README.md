# 제작 원본

이미지는 내장 imagegen으로 개별 생성했다. 원본은 덮어쓰지 않고 수정본을 새 버전으로 보존한다.

- `manifest.json`: 모든 생성 버전의 원본 경로·해시·프롬프트·참조 이미지 해시·알파 정보.
- `selection.json`: 배포 후보 선택본 56개와 제외 버전. 벽 v1 두 장은 빛 번짐/동일 방향 문제로 제외했다.
- `reviews.json`: 직접 확인한 내용과 적용 전 남은 검토. 자동 알파 검사가 시각 검토를 대신하지 않는다.
- `batch-plan.json`, `furniture-plan.json`: 최초 생성 목표. 실제 선택 버전은 selection을 따른다.

전체 위치·내보내기·제약은 [에셋 안내](../../docs/design/ASSETS.md)와 [갤러리](../../docs/design/ASSET_GALLERY.html)를 따른다. 정적 이미지이며 연속 애니메이션·앱 적용 완료를 뜻하지 않는다.
