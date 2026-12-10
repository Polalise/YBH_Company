import {useEffect, useState} from 'react';
import {ORCA_SESSIONS_PATH, type OrcaSessionPage} from '../shared/orca-sessions.ts';

const time = new Intl.DateTimeFormat('ko-KR', {dateStyle: 'medium', timeStyle: 'medium'});
const providers = {codex: 'Codex', claude: 'Claude Code', other: '기타 에이전트'};
type RequestPage = {page: number};

export function OrcaSessionsPanel() {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<RequestPage>({page: 1});
  const [result, setResult] = useState<{request: RequestPage; value: OrcaSessionPage | 'blocked'}>();

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const read = async () => {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
        const response = await fetch(`${ORCA_SESSIONS_PATH}?page=${request.page}`, {signal});
        if (response.status === 403) return 'blocked' as const;
        if (!response.ok) throw Error();
        return await response.json() as OrcaSessionPage;
      } catch {
        return {status: 'unavailable'} as const;
      }
    };
    void read().then(value => {
      if (!controller.signal.aborted) setResult({request, value});
    });
    return () => controller.abort();
  }, [open, request]);

  const value = result?.request === request ? result.value : undefined;
  if (typeof window === 'undefined' || !['127.0.0.1', 'localhost'].includes(window.location.hostname) || value === 'blocked') return null;

  return <details className="observer-health" onToggle={event => {
    setOpen(event.currentTarget.open);
    if (event.currentTarget.open) setRequest(current => ({page: current.page}));
  }}>
    <summary>이 PC의 Orca Bot·작업자 세션</summary>
    <p>Orca가 기록한 세션 목록입니다. 갱신 시각만으로 실행 중이거나 완료됐는지 판단할 수 없습니다.</p>
    {open && !value && <p role="status">세션 목록을 읽는 중입니다.</p>}
    {value?.status === 'unavailable' && <p role="status">이 PC에서 지원되는 Orca 세션 목록을 읽을 수 없습니다.</p>}
    {value?.status === 'available' && <>
      {value.sessions.length ? <ul className="session-list" tabIndex={0} aria-label="Orca Bot 대화와 작업자">
        {value.sessions.map((session, index) => <li key={index}>
          <strong>{session.kind === 'bot' ? 'Orca Bot 대화' : 'Orca 작업자'}</strong> · {providers[session.provider]}
          <div>시작 기록 <time dateTime={session.createdAt}>{time.format(new Date(session.createdAt))}</time></div>
          <div>갱신 기록 <time dateTime={session.updatedAt}>{time.format(new Date(session.updatedAt))}</time></div>
        </li>)}
      </ul> : <p role="status">이 페이지에 기록된 세션이 없습니다.</p>}
      <p role="status">{request.page}페이지 · {value.sessions.length}개 세션</p>
    </>}
    <button type="button" disabled={value?.status !== 'available' || request.page === 1} onClick={() => setRequest({page: request.page - 1})}>이전</button>{' '}
    <button type="button" disabled={value?.status !== 'available' || !value.hasNext} onClick={() => setRequest({page: request.page + 1})}>다음</button>{' '}
    <button type="button" disabled={!value} onClick={() => setRequest({page: 1})}>처음부터 새로고침</button>
  </details>;
}
