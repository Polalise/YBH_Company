import type {Session} from '../shared/contracts.ts';
import {activityLabels} from '../shared/contracts.ts';
import {summarizeToolRequests,toolActivities} from './tool-request-summary.ts';
const reasons={session:'선택 세션 참조 미확인',provider:'공급자 필드 미확인',metadata:'Work 대화 목록은 도구 요청 표식을 제공하지 않습니다.',recovery:'복구 표식 확인 중 · 요청 구성 미확인',shape:'요청 표식의 형식 미확인',limit:'요청 표식의 집계 범위 초과 · 구성 미확인',state:'세션 상태와 요청 표식의 대응 미확인'};
export function ToolRequestSummary({session,observing}:{session:Session;observing:boolean}){
 const model=summarizeToolRequests(session);
 return <section className="tool-request-summary" aria-label="받은 도구 요청 구성"><h3>받은 도구 요청 구성</h3>{!observing&&<p>연결 미확인 · 마지막 받은 자료</p>}{model.kind==='retained'?<><p>요청 표식 {model.total}개</p>{model.total>0?<dl>{toolActivities.filter(activity=>model.counts[activity]>0).map(activity=><div key={activity}><dt>{activityLabels[activity]}</dt><dd>{model.counts[activity]}개</dd></div>)}</dl>:<p>받은 상태에 남은 요청 표식 없음 · 유휴·완료 판정 아님</p>}{model.partial&&<p>초기 수집이 일부인 세션 · 앞선 요청과 결과가 누락됐을 수 있습니다.</p>}</>:<p>{reasons[model.reason]}</p>}<p className="tool-request-caption">마지막 받은 상태의 요청 표식만 집계합니다. 전체 호출 수·직원 수·실제 동시 실행·완료를 뜻하지 않습니다.</p></section>;
}
