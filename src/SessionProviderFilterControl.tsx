import {useId} from 'react';
import {isSessionProviderFilter,sessionProviderOptions,type SessionProviderFilter} from './session-provider-filter.ts';
export function SessionProviderFilterControl({value,onChange,total,matched,detailOutside=false}:{value:SessionProviderFilter;onChange:(value:SessionProviderFilter)=>void;total:number;matched:number;detailOutside?:boolean}){
 const id=useId();
 return <div className="session-provider-filter"><label>목록 공급자<select aria-label="세션 목록 공급자" aria-describedby={id} value={value} onChange={event=>{if(isSessionProviderFilter(event.target.value))onChange(event.target.value);}}>{sessionProviderOptions.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><p id={id}>현재 프로젝트·검색 조건 {total}개 중 목록 {matched}개. 목록만 좁히며 장면과 상세는 유지합니다.{detailOutside?' 표시 중인 세션 상세는 목록 조건 밖입니다.':''}<br/>공급자 미제공·손상은 미확인으로 분류합니다. 새로고침하면 전체로 돌아옵니다.</p></div>;
}
