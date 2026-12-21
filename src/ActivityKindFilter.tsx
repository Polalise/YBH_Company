import {useId} from 'react';
import {ACTIVITY_LIMIT,activityKindLabels,type ActivityKind} from './session-events.ts';

type Props={
 value:ActivityKind;
 onChange:(value:ActivityKind)=>void;
 counts:{matched:number;omitted:number};
};

export function ActivityKindFilter({value,onChange,counts:{matched,omitted}}:Props){
 const description=useId();
 return <div className="activity-kind-filter">
  <label>활동 종류
   <select value={value} aria-describedby={description} onChange={event=>{
    const kind=event.target.value;
    if(Object.hasOwn(activityKindLabels,kind))onChange(kind as ActivityKind);
   }}>
    {Object.entries(activityKindLabels).map(([kind,label])=><option key={kind} value={kind}>{label}</option>)}
   </select>
  </label>
  <p id={description}>받은 기록 · 발생 시각 최신순 · 최대 {ACTIVITY_LIMIT}건<br/>
   일치 {matched}건 · 표시 {matched-omitted}건 · 생략 {omitted}건
   {value==='usage'&&<><br/>세션의 별도 사용량 표본은 포함하지 않습니다.</>}
  </p>
 </div>;
}
