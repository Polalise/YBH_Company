import type {OfficeBoard} from '../shared/contracts.ts';
import {taskDependencyDetails,type DependencyReason} from './task-dependencies.ts';
const reasons:Record<DependencyReason,string>={revision:'보드 revision 미확인',record:'수동 기록 형식 미확인',missing:'선행 연결 누락',duplicate:'작업 ID 중복',project:'다른 프로젝트 연결',cycle:'순환 연결'};
const states={pending:'예정',active:'진행 지정',blocked:'차단',completed:'완료 지정'};
const labels={complete:'선행 수동 완료',incomplete:'선행 수동 미완료',unknown:'연결 미확인',none:'선행 작업 연결 없음'};
export function TaskDependencyPreview({board,taskId}:{board:Pick<OfficeBoard,'tasks'|'revision'>;taskId:string}){
 const model=taskDependencyDetails(board,taskId);
 return <section className="task-dependency-preview" aria-label="수동 선행 작업 상태"><p><strong>{labels[model.state]}</strong> · 보드 revision {model.boardRevision??'미확인'}</p><details><summary>수동 선행 상태 설명</summary>{model.total===null?<p>선행 건수 미확인</p>:<p>직접 선행 {model.total}건 · 수동 완료 {model.completed}건 · 수동 미완료 {model.incomplete}건 · 연결 미확인 {model.unknown}건</p>}{model.reason&&<p>미확인 사유: {reasons[model.reason]}.</p>}{model.items.length>0&&<ol className="task-dependency-items" aria-label="직접 선행 카드별 수동 기록">{model.items.map(item=><li key={item.position}><span>선행 {item.position+1} · {item.state==='unknown'?<>연결 미확인 · {reasons[item.reason!]}</>:<>{item.title} · {states[item.state]} · 수동 · 카드 revision {item.taskRevision}</>}</span></li>)}</ol>}{model.omitted!==null&&model.omitted>0&&<p>직접 선행 {model.total}건 중 {model.items.length}건 표시 · 초과 {model.omitted}건 생략. 집계에는 전체 직접 선행을 포함합니다.</p>}<p>현재 보드의 수동 기록만 읽습니다. 실제 작업 완료·산출물 검증·검토 승인·실행 허가를 판정하지 않으며 작업을 시작하거나 상태를 바꾸지 않습니다.</p></details></section>;
}
