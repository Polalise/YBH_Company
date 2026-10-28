import type {HookObserverState} from '../shared/contracts.ts';
export function HookStatus({state}:{state?:HookObserverState}){
 if(!state||state.status==='disabled')return null;
 return <p className="scope-note" role={state.status==='error'?'status':undefined}>선택 Hooks · {state.status==='error'?state.error:'로컬 수신 대기'} · 이번 기동 처리 {state.accepted}건 · 제외 {state.rejected}건 · 연결 대기 {state.pending}건. 권한 요청·세션 종료 근거만 보완하며 실행 상태를 바꾸지 않습니다.</p>;
}
