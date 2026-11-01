import type {ObservationSupport, SessionObservation} from './observation-support.ts';
export function publicSupport(value: unknown): ObservationSupport[];
export function publicSessionObservation(value: unknown, provider: unknown): SessionObservation[];
/** Reconstructs only U001 fields. Existing fields retain existing contracts. */
export function snapshotObservationBoundary<T>(snapshot: T): T;
