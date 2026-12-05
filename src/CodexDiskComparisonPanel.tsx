import {useEffect, useRef, useState} from 'react';
import {CODEX_DISK_REPORT_LIMIT, parseCodexDiskComparison, type CodexDiskComparison} from '../shared/codex-disk-comparison.ts';

const outcomes = {same: '같음', changed: '변경', unavailable: '비교 불가'};
const reasons = {
  'project-not-registered': '활성 프로젝트 등록을 확인할 수 없음',
  'project-unavailable': '등록 프로젝트를 확인할 수 없음',
  'project-changed': '두 조회 사이에 등록 경로 또는 디렉터리가 변경됨',
  'unsupported-platform': '지원하지 않는 실행 환경',
  'local-transport-unavailable': '로컬 App Server 연결 불가',
  'unsupported-version-or-contract': '지원하지 않는 버전 또는 응답 형식',
  'config-read-failed': '디스크 설정 조회 실패',
};
const sourceLabels = {unreported: '미보고', unrecognized: '미지원 출처', sessionFlags: '세션 플래그'};

function SnapshotStatus({snapshot}: {snapshot: CodexDiskComparison['before'] | CodexDiskComparison['after']}) {
  if (!snapshot) return <>시도 기록 없음</>;
  if (snapshot.state === 'unavailable') return <>{reasons[snapshot.reason]}</>;
  return <><time dateTime={snapshot.capturedAt}>{snapshot.capturedAt}</time> · App Server {snapshot.appServerVersion}</>;
}

type Setting = Extract<CodexDiskComparison, {state: 'compared'}>['before']['fields']['web_search'];
function SettingStatus({setting}: {setting: Setting}) {
  const value = setting.state === 'unset' ? '설정값 없음' : setting.state === 'unavailable' ? '조회 불가' : setting.value;
  const source = Object.hasOwn(sourceLabels, setting.source)
    ? sourceLabels[setting.source as keyof typeof sourceLabels] : setting.source;
  return <>{value} · 출처 {source}</>;
}

export function CodexDiskComparisonPanel() {
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [report, setReport] = useState<CodexDiskComparison | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => () => { request.current++; }, []);

  async function load(file: File) {
    const receipt = ++request.current;
    setReport(null);
    if (file.size > CODEX_DISK_REPORT_LIMIT) {
      setNotice('8 KiB 이하의 비교 JSON을 선택하세요.');
      return;
    }
    setNotice('비교 JSON을 읽는 중입니다.');
    try {
      const parsed = parseCodexDiskComparison(await file.text());
      if (receipt !== request.current) return;
      setReport(parsed);
      setNotice(parsed.state === 'compared' ? '두 조회 시점의 디스크 설정 비교를 읽었습니다.' : '디스크 설정 비교를 완료하지 못한 보고서입니다.');
    } catch {
      if (receipt === request.current) setNotice('지원하는 Codex 디스크 설정 비교 JSON을 확인할 수 없습니다.');
    }
  }

  return <details className="input-diagnostics">
    <summary>Codex 디스크 설정 비교</summary>
    <p>로컬 CLI가 터미널에 출력한 정제 JSON만 파일로 저장해 선택하세요. 결과는 이 패널의 메모리에만 표시됩니다.</p>
    <p>두 조회 시점의 디스크 해석 결과입니다. 설정 파일의 선언 비교는 설정 출처 진단에서 확인할 수 있습니다. 현재 세션·턴의 적용값은 미확인입니다.</p>
    <input ref={picker} hidden type="file" accept="application/json,.json" onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void load(file);
    }}/>
    <button type="button" onClick={() => picker.current?.click()}>비교 JSON 선택</button>{' '}
    <button type="button" onClick={() => {
      request.current++;
      setReport(null);
      setNotice('비교 보고서를 비웠습니다.');
    }}>비교 보고서 비우기</button>
    <p role="status">{notice}</p>
    {report && <>
      <dl>
        <dt>첫 번째 조회</dt><dd><SnapshotStatus snapshot={report.before}/></dd>
        <dt>두 번째 조회</dt><dd><SnapshotStatus snapshot={report.after}/></dd>
      </dl>
      {report.state === 'compared' && <ul>{report.fields.map(({field, value, sourceType}) => <li key={field}>
        <strong>{field}</strong>
        <dl>
          <dt>첫 번째</dt><dd><SettingStatus setting={report.before.fields[field]}/></dd>
          <dt>두 번째</dt><dd><SettingStatus setting={report.after.fields[field]}/></dd>
          <dt>값 비교</dt><dd>{outcomes[value]}</dd>
          <dt>출처 종류 비교</dt><dd>{outcomes[sourceType]}</dd>
        </dl>
      </li>)}</ul>}
    </>}
  </details>;
}
