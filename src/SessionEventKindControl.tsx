import {useId} from 'react';
import {SESSION_EVENT_KIND_OPTIONS,isSessionEventKindFilter,type SessionEventKindFilter} from './session-event-kind-window.ts';
export function SessionEventKindControl({value,onChange,model,observing}:{value:SessionEventKindFilter;onChange:(value:SessionEventKindFilter)=>void;model:{known:boolean;eligible:number;matched:number;omitted:number;events:readonly unknown[]};observing:boolean}){
 const description=useId();
 return <div className="session-event-kind-control"><label>활동 근거 종류 <select aria-label="활동 근거 종류" aria-describedby={description} value={value} onChange={e=>{if(isSessionEventKindFilter(e.currentTarget.value))onChange(e.currentTarget.value);}}>{SESSION_EVENT_KIND_OPTIONS.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><p id={description} className="board-caption">{!observing&&'연결 미확인 · 마지막 받은 자료 기준 · '}{model.known?<>{'받은 유효 활동 근거 '}{model.eligible}건 · 종류 일치 {model.matched}건 · 표시 {model.events.length}건 · 초과 {model.omitted}건 생략</>:'표시 범위 미확인'} · 사건 시각순 최대 35개. 표시 없음은 전체 이력의 부재나 업무 완료를 뜻하지 않습니다. 종류 선택은 추가 조회·세션 선택·인계 초안을 바꾸지 않습니다.</p></div>;
}
