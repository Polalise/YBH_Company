/** Provider metadata, independent of activity and billing. Never sum cumulative samples. */
export interface TokenUsage { input?:number; cachedInput?:number; output?:number; reasoningOutput?:number; total?:number }
export interface LimitWindow { usedPercent?:number; windowMinutes?:number; resetsAt?:string }
export interface UsageSample {
  occurredAt:string; observedAt:string; source:'codex-rollout'; file:string; lineOffset:number;
  status:'reported'|'unavailable'; tokens?:TokenUsage; lastTokens?:TokenUsage;
  limits?:{bucket?:string; primary?:LimitWindow; secondary?:LimitWindow};
  // Rollouts do not establish the identity of the billed account or model applicability.
  accountScope:'unknown'; modelScope:'unknown';
}
export interface QuotaError {
  occurredAt:string; observedAt:string; file:string; lineOffset:number; key:string;
  code:'usage_limit_exceeded'; turnId?:string;
}
export const USAGE_FRESH_MS=5*60*1000;
export function usageFresh(sample:UsageSample,now:number,observing:boolean){
  const age=now-Date.parse(sample.occurredAt);
  return observing&&sample.status==='reported'&&Number.isFinite(age)&&age>=0&&age<=USAGE_FRESH_MS;
}
