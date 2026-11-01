import type {ObserverHealth} from '../shared/observer-health.mjs';
export const INPUT_LIMIT: number;
export function diagnose(args: string[], input?: AsyncIterable<string | Uint8Array>): Promise<ObserverHealth>;
