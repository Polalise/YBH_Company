export const ORCA_SESSIONS_PATH = '/api/orca-sessions';
export const ORCA_SESSIONS_PAGE_SIZE = 50;

export type OrcaSessionKindFilter = 'all' | OrcaObservedSession['kind'];
export type OrcaSessionProviderFilter = 'all' | OrcaObservedSession['provider'];
export type OrcaSessionPageRequest = {page: number; kind?: OrcaSessionKindFilter; provider?: OrcaSessionProviderFilter; snapshot?: string};

export interface OrcaObservedSession {
  kind: 'bot' | 'worker';
  provider: 'codex' | 'claude' | 'other';
  createdAt: string;
  updatedAt: string;
}

export type OrcaSessionPage =
  | {status: 'available'; sessions: OrcaObservedSession[]; total: number; hasNext: boolean; snapshot: string}
  | {status: 'unavailable'}
  | {status: 'expired'};

export function orcaPageSummary(page: number, {total, sessions}: Extract<OrcaSessionPage, {status: 'available'}>) {
  const offset = (page - 1) * ORCA_SESSIONS_PAGE_SIZE;
  return sessions.length ? `총 ${total}건 중 ${offset + 1}~${offset + sessions.length}번째` : `총 ${total}건`;
}

type OrcaListReceipt = {snapshot: string; fetchedAt: number};

export function orcaListReceipt(
  value: OrcaSessionPage | 'blocked', previous: OrcaListReceipt | undefined, receivedAt: number,
): OrcaListReceipt | undefined {
  if (value === 'blocked' || value.status === 'expired') return undefined;
  if (value.status === 'unavailable' || previous?.snapshot === value.snapshot) return previous;
  return {snapshot: value.snapshot, fetchedAt: receivedAt};
}

export function continueOrcaSessionPage(
  request: OrcaSessionPageRequest, result: OrcaSessionPage | undefined, page = request.page,
): OrcaSessionPageRequest {
  return {...request, page, snapshot: result?.status === 'available' ? result.snapshot : request.snapshot};
}

export function orcaPageCount(total: number) {
  return Math.ceil(total / ORCA_SESSIONS_PAGE_SIZE);
}

export function jumpOrcaSessionPage(request: OrcaSessionPageRequest, result: OrcaSessionPage, page: number) {
  if (result.status !== 'available' || !Number.isInteger(page) || page < 1 || page > orcaPageCount(result.total)) return undefined;
  return continueOrcaSessionPage(request, result, page);
}

export function restartOrcaSessionPage(kind: OrcaSessionKindFilter = 'all', provider: OrcaSessionProviderFilter = 'all'): OrcaSessionPageRequest {
  return {page: 1, kind, provider};
}
