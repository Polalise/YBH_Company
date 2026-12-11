export const ORCA_SESSIONS_PATH = '/api/orca-sessions';
export const ORCA_SESSIONS_PAGE_SIZE = 50;

export type OrcaSessionPageRequest = {page: number; snapshot?: string};

export interface OrcaObservedSession {
  kind: 'bot' | 'worker';
  provider: 'codex' | 'claude' | 'other';
  createdAt: string;
  updatedAt: string;
}

export type OrcaSessionPage =
  | {status: 'available'; sessions: OrcaObservedSession[]; hasNext: boolean; snapshot: string}
  | {status: 'unavailable'}
  | {status: 'expired'};

export function continueOrcaSessionPage(
  request: OrcaSessionPageRequest, result: OrcaSessionPage | undefined, page = request.page,
): OrcaSessionPageRequest {
  return {page, snapshot: result?.status === 'available' ? result.snapshot : request.snapshot};
}
