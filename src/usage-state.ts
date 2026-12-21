import type {Session} from '../shared/contracts.ts';
import {USAGE_FRESH_MS} from '../shared/usage.ts';
import {canonicalObservationTime} from './attention-time.ts';
import {isEventIdentifier} from './session-events.ts';

// The native error is a separate observation and does not require a token sample.
export function quotaEvidence(session:Session,observing:boolean,now=Date.now()){
  const error=session.provider==='codex'?session.quotaError:undefined;
  if(error?.code!=='usage_limit_exceeded')return {message:'현재 실행과 연결된 사용 한도 오류 근거 없음'};
  const sameTurn=isEventIdentifier(error.turnId,200)&&error.turnId===session.turnId;
  if(!sameTurn)return {error,sameTurn,message:'한도 오류 기록 · 현재 실행과 연결 미확인'};
  const last=canonicalObservationTime(session.lastEventAt),at=canonicalObservationTime(error.occurredAt);
  if(last&&at&&last>at)return {error,sameTurn,message:'이후 실행 기록 있음 · 이전 한도 오류로 대기 판정하지 않음'};
  const age=at?now-Date.parse(at):NaN;
  if(!last||!observing||session.projectionRecovery||!Number.isFinite(age)||age<0||age>USAGE_FRESH_MS)
    return {error,sameTurn,message:'과거 또는 수집 미확인 오류 · 현재 한도 대기 미확인'};
  // Current native rollout data cannot prove account/model scope. Even a
  // matching turn and 100% bucket do not authorize a charging-room transition.
  return {error,sameTurn,message:'한도 오류 기록 · 계정·모델 적용 범위 미확인으로 충전실 대기 판정 보류'};
}

export function quotaAssessment(session:Session,observing:boolean,now=Date.now()){
  return quotaEvidence(session,observing,now).message;
}
