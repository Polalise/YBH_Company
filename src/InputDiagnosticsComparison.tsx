import {useRef, useState} from 'react';
import {compareInputDiagnostics, INPUT_REPORT_LIMIT, parseInputDiagnosticsReport, type InputDiagnosticsReport} from '../shared/input-diagnostics.ts';

const sources = {user:'사용자',project:'프로젝트',local:'프로젝트 로컬'};
const comparisonLabel = (changed: boolean | null) => changed === null ? '비교 불가' : changed ? '차이 있음' : '같음';

export function InputDiagnosticsComparison({current}: {current: InputDiagnosticsReport}) {
  const [before,setBefore] = useState<InputDiagnosticsReport>();
  const [status,setStatus] = useState('');
  const request = useRef(0);
  const load = async (file:File) => {
    const receipt = ++request.current;
    setBefore(undefined);
    setStatus('');
    if (file.size > INPUT_REPORT_LIMIT) {
      setStatus('64KiB 이하의 진단 보고서를 선택하세요.');
      return;
    }
    try {
      const report = parseInputDiagnosticsReport(await file.text());
      if (receipt === request.current) setBefore(report);
    } catch {
      if (receipt === request.current) setStatus('이전 진단 보고서의 형식을 확인하지 못했습니다.');
    }
  };
  const comparison = before && compareInputDiagnostics(before,current);
  const announcement = status || (comparison ? '설정 비교 결과가 준비되었습니다.' : before ? '같은 제공자의 더 이른 보고서를 선택하세요.' : '');
  return <details>
    <summary>이전 선택 설정 보고서와 비교</summary>
    <label>이전 설정 출처 진단 보고서<input type="file" accept="application/json,.json"
      onChange={({currentTarget})=>{
        const file = currentTarget.files?.[0];
        if (!file) return;
        // Clear the native selection so a corrected file at the same path can be selected again.
        currentTarget.value = '';
        void load(file);
      }}/></label>
    <p role="status" aria-atomic="true">{announcement}</p>
    {comparison && <>
      <p>같은 로컬 환경에서 검사한 보고서끼리 비교하세요. 양쪽에서 읽은 단일 설정 계층의 선언 상태를 비교합니다.</p>
      {comparison.layers.length
        ? <ul>{comparison.layers.map(row=><li key={row.source}>{sources[row.source]} · 모델 선언 {comparisonLabel(row.model)}
          {' · '}disableAllHooks 선언 {comparisonLabel(row.disableAllHooks)}
          {row.events.map(hook=><span key={hook.event}> · {hook.event} {comparisonLabel(hook.changed)}</span>)}</li>)}</ul>
        : <p>비교 가능한 설정 계층이 없습니다.</p>}
      <p>선택 Skill 정의 · 읽음 {comparison.skills.before.readable} → {comparison.skills.after.readable}
        {' · '}파일 없음 {comparison.skills.before.absent} → {comparison.skills.after.absent}
        {' · '}미확인 {comparison.skills.before.unknown} → {comparison.skills.after.unknown}</p>
      <p>선택 파일의 동일성, 설정 적용과 Skill 퇴역은 미확인입니다.</p>
    </>}
  </details>;
}
