import {sessionProvider} from './session-provider-filter.ts';
import type {Session} from '../shared/contracts.ts';
import {USAGE_FRESH_MS} from '../shared/usage.ts';
export function quotaAssessment(session:Session,observing:boolean,now=Date.now()){
  if(sessionProvider(session.provider)!=='codex')return '현재 관측 공급자의 사용량·한도 오류 지원 범위 미확인';
  const error=session.quotaError;
  if(!error)return '현재 실행과 연결된 사용 한도 오류 근거 없음';
  if(error.code!=='usage_limit_exceeded')return '현재 실행과 연결된 지원 한도 오류 근거 없음';
  if(!error.turnId||!session.turnId||error.turnId!==session.turnId)return '한도 오류 기록 · 현재 실행과 연결 미확인';
  if(Date.parse(session.lastEventAt)>Date.parse(error.occurredAt))return '이후 실행 기록 있음 · 이전 한도 오류로 대기 판정하지 않음';
  const age=now-Date.parse(error.occurredAt);
  if(!observing||session.projectionRecovery||!Number.isFinite(age)||age<0||age>USAGE_FRESH_MS)return '과거 또는 수집 미확인 오류 · 현재 한도 대기 미확인';
  // Current native rollout data cannot prove account/model scope. Even a
  // matching turn and 100% bucket do not authorize a charging-room transition.
  return '한도 오류 기록 · 계정·모델 적용 범위 미확인으로 충전실 대기 판정 보류';
}
