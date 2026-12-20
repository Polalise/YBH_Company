import type {ObserverHealth} from './observer-health.mjs';
import type {ObservationSupport, SessionObservation} from './observation-support.ts';
export function publicObserverHealth(snapshot: unknown): ObserverHealth | undefined;
export function publicSupport(value: unknown): ObservationSupport[];
export function publicSessionObservation(value: unknown, provider: unknown): SessionObservation[];
export function publicObservation<T>(event:T):T;
export function publicHookInput<T>(hooks:T):T;
/** Reconstructs declared Project metadata, U001 observation, U004 health and U015 context fields. Other fields retain existing contracts. */
export function snapshotObservationBoundary<T>(snapshot: T): T;
