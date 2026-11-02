import {handoffLabels} from '../shared/contracts.ts';
import {handoffHistory} from './handoff-history.ts';
export function HandoffHistory({value}:{value:{history?:unknown;historyOmitted?:unknown;revision?:unknown}}){
 const model=handoffHistory(value);
 return <details className="handoff-history"><summary>수동 인계 이력 · {model.received===null?'수신 항목 수 미확인':`받은 항목 ${model.received}개`}</summary>
 <p className="board-caption">{model.omitted===null?'이전 이력 제외 수 미확인':`이전 이력 제외 수 표기 ${model.omitted}개 · ${model.source==='reported'?'수신 메타데이터':'연결 버전·받은 항목 수로 계산'}`}</p>
 <p className="board-caption">받은 수동 보관 정보의 표기입니다. 전체 이력·실제 삭제·작업/검토 완료를 확인하지 않습니다.</p>
 {model.rows&&<ol>{model.rows.map((row,index)=><li key={index}>{row?<><strong>{handoffLabels[row.state]}</strong><time dateTime={row.occurredAt}>{new Date(row.occurredAt).toLocaleString('ko-KR')}</time><p>{row.note||'의뢰 준비'}</p></>:<p>항목 내용 미확인</p>}</li>)}</ol>}
 </details>;
}
