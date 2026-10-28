import type {UsageSample,TokenUsage,LimitWindow} from '../shared/usage.ts';
const object=(v:unknown):Record<string,unknown>|undefined=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:undefined;
const number=(v:unknown,max=Number.MAX_SAFE_INTEGER)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?v:undefined;
const count=(v:unknown)=>{const n=number(v);return n!==undefined&&Number.isSafeInteger(n)?n:undefined;};
function tokens(value:unknown):TokenUsage|undefined{
  const v=object(value);if(!v)return;
  const result:TokenUsage={input:count(v.input_tokens),cachedInput:count(v.cached_input_tokens),output:count(v.output_tokens),reasoningOutput:count(v.reasoning_output_tokens),total:count(v.total_tokens)};
  return Object.values(result).some(v=>v!==undefined)?result:undefined;
}
function window(value:unknown):LimitWindow|undefined{
  const v=object(value);if(!v)return;
  const seconds=count(v.resets_at),minutes=count(v.window_minutes);
  const result:LimitWindow={usedPercent:number(v.used_percent,100),windowMinutes:minutes&&minutes<=525600?minutes:undefined,resetsAt:seconds!==undefined&&seconds<=253402300799?new Date(seconds*1000).toISOString():undefined};
  return Object.values(result).some(v=>v!==undefined)?result:undefined;
}
/** Native event_msg only. In particular, tool outputs, quoted errors and text are never parsed. */
export function usageSample(payload:Record<string,unknown>,context:Pick<UsageSample,'occurredAt'|'observedAt'|'file'|'lineOffset'>):UsageSample{
  const info=object(payload.info),raw=object(payload.rate_limits),primary=window(raw?.primary),secondary=window(raw?.secondary);
  const bucket=typeof raw?.limit_id==='string'&&/^[a-zA-Z0-9_.:-]{1,80}$/.test(raw.limit_id)?raw.limit_id:undefined;
  const total=tokens(info?.total_token_usage),last=tokens(info?.last_token_usage);
  return {...context,source:'codex-rollout',status:total||last||primary||secondary?'reported':'unavailable',tokens:total,lastTokens:last,
    limits:raw?{bucket,primary,secondary}:undefined,accountScope:'unknown',modelScope:'unknown'};
}
