import {useEffect, useState} from 'react';
import {continueOrcaSessionPage, jumpOrcaSessionPage, orcaListReceipt, orcaPageCount, orcaPageSummary, ORCA_SESSIONS_PATH, restartOrcaSessionPage, type OrcaSessionKindFilter, type OrcaSessionProviderFilter, type OrcaSessionPage, type OrcaSessionPageRequest} from '../shared/orca-sessions.ts';

const time = new Intl.DateTimeFormat('ko-KR', {dateStyle: 'medium', timeStyle: 'medium'});
const providers = {codex: 'Codex', claude: 'Claude Code', other: '기타 에이전트'};

export function OrcaSessionsPanel() {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<OrcaSessionPageRequest>({page: 1});
  const [result, setResult] = useState<{
    request: OrcaSessionPageRequest; value: OrcaSessionPage | 'blocked'; receipt: ReturnType<typeof orcaListReceipt>;
  }>();

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const read = async () => {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
        const params = new URLSearchParams({page: String(request.page)});
        if (request.kind) params.set('kind', request.kind);
        if (request.provider) params.set('provider', request.provider);
        if (request.snapshot) params.set('snapshot', request.snapshot);
        const response = await fetch(`${ORCA_SESSIONS_PATH}?${params}`, {signal});
        if (response.status === 403) return 'blocked' as const;
        if (response.status === 410) return {status: 'expired'} as const;
        if (!response.ok) throw Error();
        return await response.json() as OrcaSessionPage;
      } catch {
        return {status: 'unavailable'} as const;
      }
    };
    void read().then(value => {
      if (controller.signal.aborted) return;
      const receivedAt = Date.now();
      setResult(previous => ({request, value, receipt: orcaListReceipt(value, previous?.receipt, receivedAt)}));
    });
    return () => controller.abort();
  }, [open, request]);

  const value = result?.request === request ? result.value : undefined;
  if (typeof window === 'undefined' || !['127.0.0.1', 'localhost'].includes(window.location.hostname) || value === 'blocked') return null;

  const fetchedAt = result?.receipt && new Date(result.receipt.fetchedAt);
  const pageCount = value?.status === 'available' ? orcaPageCount(value.total) : 0;
  return <details className="observer-health" onToggle={event => {
    setOpen(event.currentTarget.open);
    if (event.currentTarget.open) setRequest(continueOrcaSessionPage(request, value));
  }}>
    <summary>이 PC의 Orca Bot·작업자 세션</summary>
    <p>Orca가 기록한 세션 목록입니다. 갱신 시각만으로 실행 중이거나 완료됐는지 판단할 수 없습니다.</p>
    <label>세션 유형{' '}
      <select value={request.kind ?? 'all'} onChange={event => {
        setRequest(restartOrcaSessionPage(event.currentTarget.value as OrcaSessionKindFilter, request.provider));
      }}>
        <option value="all">전체</option>
        <option value="bot">Bot 대화</option>
        <option value="worker">작업자</option>
      </select>
    </label>{' '}
    <label>공급자{' '}
      <select value={request.provider ?? 'all'} onChange={event => {
        setRequest(restartOrcaSessionPage(request.kind, event.currentTarget.value as OrcaSessionProviderFilter));
      }}>
        <option value="all">전체</option>
        <option value="codex">Codex</option>
        <option value="claude">Claude Code</option>
        <option value="other">기타</option>
      </select>
    </label>
    {open && !value && <p role="status">세션 목록을 읽는 중입니다.</p>}
    {value?.status === 'unavailable' && <>
      <p role="status">이 PC에서 지원되는 Orca 세션 목록을 읽을 수 없습니다.</p>
      <button type="button" onClick={() => setRequest(continueOrcaSessionPage(request, value))}>다시 시도</button>{' '}
    </>}
    {value?.status === 'expired' && <p role="status">목록 탐색이 만료됐습니다. 처음부터 새로고침해 주세요.</p>}
    {value?.status === 'available' && <>
      {fetchedAt && <p>목록 조회 시각 <time dateTime={fetchedAt.toISOString()}>{time.format(fetchedAt)}</time></p>}
      {value.sessions.length ? <ul className="session-list" tabIndex={0} aria-label="Orca Bot 대화와 작업자">
        {value.sessions.map((session, index) => <li key={index}>
          <strong>{session.kind === 'bot' ? 'Orca Bot 대화' : 'Orca 작업자'}</strong> · {providers[session.provider]}
          <div>시작 기록 <time dateTime={session.createdAt}>{time.format(new Date(session.createdAt))}</time></div>
          <div>갱신 기록 <time dateTime={session.updatedAt}>{time.format(new Date(session.updatedAt))}</time></div>
        </li>)}
      </ul> : <p role="status">이 페이지에 기록된 세션이 없습니다.</p>}
      <p role="status">{request.page}페이지 · {orcaPageSummary(request.page, value)}</p>
      {pageCount > 1 && <form onSubmit={event => {
        event.preventDefault();
        const page = Number(new FormData(event.currentTarget).get('page'));
        const next = jumpOrcaSessionPage(request, value, page);
        if (next && page !== request.page) setRequest(next);
      }}>
        <label>이동할 페이지{' '}
          <input name="page" type="number" inputMode="numeric" min={1} max={pageCount} required defaultValue={request.page}/>
          {' '}/ {pageCount}
        </label>{' '}
        <button type="submit">이동</button>
      </form>}
    </>}
    <button type="button" disabled={value?.status !== 'available' || request.page === 1} onClick={() => {
      setRequest(continueOrcaSessionPage(request, value, request.page - 1));
    }}>이전</button>{' '}
    <button type="button" disabled={value?.status !== 'available' || !value.hasNext} onClick={() => {
      setRequest(continueOrcaSessionPage(request, value, request.page + 1));
    }}>다음</button>{' '}
    <button type="button" disabled={!value} onClick={() => setRequest(restartOrcaSessionPage(request.kind, request.provider))}>처음부터 새로고침</button>
  </details>;
}
