import type {ObserverHealth} from '../shared/observer-health.mjs';
export const INPUT_LIMIT: number;
export type DiagnosticReasonCode='diagnostic-unavailable'|'arguments-invalid'|'input-unreadable'|'input-not-regular'|'input-too-large'|'input-invalid-utf8'|'input-invalid-json'|'snapshot-shape-invalid'|'url-not-allowed'|'endpoint-unavailable'|'endpoint-timeout'|'endpoint-redirect-rejected'|'endpoint-http-error'|'endpoint-content-type-invalid'|'endpoint-body-unreadable';
export class DiagnosticInputError extends Error {readonly reasonCode:DiagnosticReasonCode;constructor(reasonCode:DiagnosticReasonCode)}
export function diagnosticFailure(error:unknown):{schema:'ybh-observer-health/v1';error:'diagnostic-input-invalid';reasonCode:DiagnosticReasonCode;hint:string};
export function diagnose(args: string[], input?: AsyncIterable<string | Uint8Array>): Promise<ObserverHealth>;
