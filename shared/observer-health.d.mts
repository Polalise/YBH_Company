import type {StorageIssue,StorageState} from './contracts.ts';
export type LocalHealthState='starting'|'unknown'|'error'|'no-data'|'metadata-only'|'records-present'|'restored-only'|'degraded';
export type LocalHealthIssue='discovery-failed'|'source-changed'|'source-unreadable'|'storage-retry'|'poll-failed'|'parse-errors'|'unsupported-records';
export type LiveReceiptStatus='available'|'no-eligible-records'|'ambiguous-owner'|'invalid-snapshot-sequence'|'invalid-record-sequence'|'invalid-receipt-time'|'duplicate-record-sequence'|'receipt-order-reversed';
export interface PollFreshness {state:'unknown'|'fresh'|'stale'|'clock-ahead';ageMs:number|null;staleAfterMs:number|null;assessedAt?:string}
export interface ObserverHealth {
 schema: 'ybh-observer-health/v1'; scope: 'bounded-observation-metadata';
 local: {state:LocalHealthState;issues:LocalHealthIssue[];files:number|null;sessions:number;records:number;restoredRecords:number;liveRecords:number;lastEventObservedAt?:string;lastLiveEventObservedAt?:string;lastLiveReceiptStatus?:LiveReceiptStatus;parseErrors:number|null;unsupported:number|null;lastPollAttemptAt?:string;lastPollCompletedAt?:string;lastSuccessfulCheckAt?:string;lastCompletedPollParseErrors?:number|null;lastCompletedPollUnsupported?:number|null;lastCompletedPollDurationMs?:number|null;pollFreshness?:PollFreshness;eventTiming?:{latency:'unmeasured';clockSkew:'unmeasured';reason:'event-clock-origin-unverified'};recentIssues?:{code:LocalHealthIssue;observedAt:string}[];lastCompletedStageDurationsMs?:Partial<Record<'discovery'|'records'|'hooks',number|null>>};
 hooks: {state:'unknown'|'disabled'|'error'|'records-present'|'no-data';issues:('hook-inbox-failed'|'rejected-packets')[];accepted:number|null;rejected:number|null;pending:number|null;lastPollAttemptAt?:string};
 catalog: {state:'unknown'|'not-configured'|'stale'|'metadata-only'|'no-data'|'unavailable'|'error';issues:('catalog-failed'|'catalog-unavailable'|'retained-stale-catalog')[];sessions:number|null;lastSuccessfulCheckAt?:string};
 storage: {state:'starting'|'unknown'|'ok'|'attention'|'corrupt'|'disabled';issues:StorageIssue[];generations:number|null;lastCheckAt?:string;lastCheckDurationMs?:number;lastBackupAttemptAt?:string;lastBackupAt?:string;lastBackupDurationMs?:number};
 limitations: ('not-process-liveness'|'not-task-completion'|'not-full-history'|'not-runtime-registration-verification')[];
}
export type DiagnosticReport=Omit<ObserverHealth,'local'>&{local:ObserverHealth['local']&{unclassifiedSessions:number}};
export function observerHealth(snapshot: unknown, telemetry?: unknown): ObserverHealth;
export function diagnosticReport(snapshot: unknown, telemetry?: unknown): DiagnosticReport;
export function publicStorageState(input: unknown): StorageState | undefined;
