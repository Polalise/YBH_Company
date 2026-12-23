import {useId,useState} from 'react';
import {HANDOFF_SELECTION_LIMIT,type HistoryEvidence} from '../shared/history.ts';
import {CallIdInput} from './CallIdInput.tsx';
import {historyRecordWindow} from './history-record-window.ts';
import {HISTORY_CALL_LOOKUP_LIMIT,HISTORY_CALL_LOOKUP_MAX,historyCallLookup,historyCallTime} from './history-call-lookup.ts';
interface Props {records:readonly HistoryEvidence[];projectIds:readonly string[];locked:boolean;selected:readonly string[];selectionDisabled:boolean;onSelect?:(id:string)=>unknown}
const kinds={'tool.started':'요청 기록','tool.completed':'결과 기록','permission.requested':'권한 요청 기록'};
export function HistoryCallLookup({records,projectIds,locked,selected,selectionDisabled,onSelect}:Props){
 const [view,setView]=useState({records,query:'',limit:HISTORY_CALL_LOOKUP_LIMIT}),description=useId(),selectionDescription=useId(),query=view.query;
 // A replaced or extended list keeps the typed ID but never revives the old expansion.
 if(view.records!==records)setView({records,query,limit:HISTORY_CALL_LOOKUP_LIMIT});
 const limit=view.limit,model=locked?undefined:historyCallLookup(records,query,projectIds,limit);
 const more=model?.kind==='matched'&&model.omitted>0,fold=model?.kind==='matched'&&model.indexes.length>HISTORY_CALL_LOOKUP_LIMIT;
 const range=historyRecordWindow(records,selected,HISTORY_CALL_LOOKUP_MAX),selectionKnown=range.available&&range.hiddenSelected!==null,picked=new Set(selected),full=selected.length>=HANDOFF_SELECTION_LIMIT,canAdd=!!onSelect&&!locked&&!selectionDisabled&&selectionKnown&&!full;
 return <section className="history-call-lookup" aria-label="불러온 호출 ID 찾기"><h4>불러온 호출 ID 찾기</h4>
 <label className="history-kind-filter history-text-filter">정확한 호출 ID<CallIdInput label="불러온 정확한 호출 ID" describedBy={description} value={query} invalid={model?.kind==='invalid-query'} disabled={locked} onChange={value=>setView({records,query:value,limit:HISTORY_CALL_LOOKUP_LIMIT})}/></label>
 <p className="history-caption" id={description}>이미 불러온 최대 500건 전체에서 대소문자와 공백까지 같은 ID만 찾습니다. 아래 목록의 표시 조건·선택·검토·인계 초안을 바꾸거나 추가 조회하지 않습니다.</p>
 {locked?<p>지금은 조회 결과를 사용할 수 없어 찾기 결과를 숨겼습니다.</p>:model?.kind==='invalid-query'?<p>호출 ID 형식 미확인 · 공백·줄바꿈·제어 문자·1,000자 초과·민감 값 형태는 찾지 않습니다.</p>:model?.kind==='unknown'?<p>찾기 범위 미확인 · 불러온 기록의 식별자·출처·시각을 확인하지 못했습니다.</p>:model?.kind==='matched'&&<>
 <p>불러온 {model.loaded}건 · 정확 일치 {model.matched}건 · 요청 {model.requests}건 · 결과 {model.results}건 · 권한 요청 {model.permissions}건</p>
 <p className="history-caption">호출 기록 중 ID 미제공 {model.missingIds}건 · ID 형식 미확인 {model.invalidIds}건.{model.excluded>0&&` 같은 ID지만 세션 ID가 비었거나 등록되지 않은 프로젝트의 기록 ${model.excluded}건 제외.`} 일치가 없어도 전체 이력에 없다는 뜻은 아닙니다. 같은 ID여도 다른 세션의 기록이나 요청과 결과를 짝짓지 않으며 승인·성공을 판정하지 않습니다.</p>
 <div className="history-actions"><button type="button" aria-disabled={!more} onClick={()=>{if(more)setView({records,query,limit:Math.min(HISTORY_CALL_LOOKUP_MAX,limit+HISTORY_CALL_LOOKUP_LIMIT)});}}>같은 호출 ID 근거 더 표시</button><button type="button" aria-disabled={!fold} onClick={()=>{if(fold)setView({records,query,limit:HISTORY_CALL_LOOKUP_LIMIT});}}>같은 호출 ID 처음 10건만 표시</button></div>
 {onSelect&&<p id={selectionDescription} className="history-caption">추가 선택은 해당 1건만 기존 선택에 더합니다. 편집한 인계 초안은 확인 후 초기화합니다.{!selectionKnown?' 선택 상태 미확인으로 보류합니다.':full?' 이미 100건을 선택해 보류합니다.':''}</p>}
 {model.indexes.length>0&&<ol className="history-call-lookup-results" aria-label="같은 호출 ID의 불러온 기록">{model.indexes.map(index=>{const e=records[index],id=e.seq+':'+e.key,already=picked.has(id);return <li key={id} value={index+1}>원래 조회 위치 {index+1} · {kinds[e.kind as keyof typeof kinds]}<br/>프로젝트 <code>{e.projectId}</code> · 세션 <code>{e.sessionId}</code><br/>발생(UTC) {historyCallTime(e.occurredAt)} · {e.source.historical?'복원 기록':'수신 기록'}{onSelect&&<div className="history-actions"><button type="button" aria-label={`원래 조회 위치 ${index+1} 근거 ${already?'이미 선택됨':'추가 선택'}`} aria-disabled={!canAdd||already} aria-describedby={selectionDescription} onClick={()=>{if(canAdd&&!already)onSelect(id);}}>{already?'이미 선택된 근거':'이 근거 추가 선택'}</button></div>}</li>;})}</ol>}
 {model.omitted>0&&<p>앞 {model.indexes.length}건 표시 · 나머지 {model.omitted}건 접힘</p>}</>}
 </section>;
}
