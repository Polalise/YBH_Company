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
  | {status: 'available'; sessions: OrcaObservedSession[]; hasNext: boolean; snapshot?: string}
  | {status: 'unavailable'}
  | {status: 'expired'};
