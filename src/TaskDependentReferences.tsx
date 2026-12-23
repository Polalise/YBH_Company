import type {OfficeBoard} from '../shared/contracts.ts';
import {taskDependentReferences,dependentReferenceView,type DependentReferenceIndex} from './task-dependent-references.ts';
const states={pending:'예정',active:'진행 지정',blocked:'차단',completed:'완료 지정'};
export function TaskDependentReferences({board,taskId,index}:{board:Pick<OfficeBoard,'tasks'|'revision'>;taskId:string;index?:DependentReferenceIndex}){
 const model=index?dependentReferenceView(index,taskId):taskDependentReferences(board,taskId);
 return <section className="task-dependent-references" aria-label="이 카드를 선행으로 적은 수동 카드"><h4>이 카드를 선행으로 적은 수동 카드</h4>{model.state==='unknown'?<p>보드·기준 카드 연결 미확인 · 직접 참조 건수를 판단하지 않습니다.</p>:<><p>같은 프로젝트의 다른 카드 {model.examined}행 · 확인된 직접 참조 {model.count}건 · 형식·ID 미확인 {model.unconfirmed}행</p>{model.items.length>0&&<ol className="task-dependency-items" aria-label="같은 프로젝트의 명시 직접 참조 카드">{model.items.map(item=><li key={item.position}>{item.title} · {states[item.state]} · 수동 · 카드 revision {item.taskRevision}</li>)}</ol>}{model.omitted!==null&&model.omitted>0&&<p>직접 참조 {model.count}건 중 {model.items.length}건 표시 · 초과 {model.omitted}건 생략.</p>}{model.count===0&&<p>확인 가능한 받은 행에서 일치하는 명시 참조 없음 · 전체 의존 관계 부재를 뜻하지 않습니다.</p>}</>}<p>현재 보드의 직접 기입만 읽습니다. 자기 참조·다른 프로젝트·간접 경로·전체 그래프 정합성·실제 완료·검토·실행 순서는 판정하지 않습니다. 카드·관계·초안을 바꾸지 않습니다.</p></section>;
}
