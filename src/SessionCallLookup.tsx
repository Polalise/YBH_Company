import {useId,useMemo,useState} from 'react';
import type {Observation,Session} from '../shared/contracts.ts';
import {sessionCallLookup,type Restoration} from './session-call-lookup.ts';
interface Props {session:Session;sessions:readonly Session[];events:readonly Observation[];observing:boolean;workspace:unknown}
const kinds={'tool.started':'도구 요청 기록','tool.completed':'도구 결과 기록'};
const origin=(historical:Restoration)=>historical===true?'기록 복원':historical===false?'수신 기록':'복원 여부 미확인';
/** The typed ID survives new events of the same scope and is dropped when the scope changes. */
export function SessionCallLookup(props:Props){
 const {session,workspace}=props;
 return <SessionCallLookupView key={JSON.stringify([workspace??null,session.provider??null,session.projectId,session.id])} {...props}/>;
}
function SessionCallLookupView({session,sessions,events,observing}:Props){
 const [query,setQuery]=useState(''),description=useId(),model=useMemo(()=>sessionCallLookup(session,sessions,events,query),[session,sessions,events,query]);
 return <section className="tool-request-summary session-call-lookup" aria-label="받은 호출 ID 찾기"><h3>받은 호출 ID 찾기</h3>
 {!observing&&<p>관제 화면 연결 미확인 · 마지막 받은 자료</p>}
 {model.kind==='metadata'?<p>Work 대화 목록은 호출 기록을 제공하지 않습니다.</p>:<>
 <label>정확한 호출 ID<input type="search" aria-label="받은 정확한 호출 ID" aria-describedby={description} value={query} maxLength={1000} onChange={event=>setQuery(event.currentTarget.value)} autoComplete="off" spellCheck={false}/></label>
 <p id={description}>이 세션에서 받은 도구 기록 전체에서 대소문자와 공백까지 같은 ID만 찾습니다. 추가 조회는 하지 않습니다. 세션·프로젝트·공급자·자료 범위가 바뀌면 입력을 비웁니다.</p>
 {model.kind==='unknown'?<p>찾기 범위 미확인 · 세션이나 받은 기록의 식별자·출처를 확인하지 못했습니다.</p>:model.kind==='invalid-query'?<p>호출 ID 형식 미확인 · 공백·제어 문자·민감 값 형태는 찾지 않습니다.</p>:model.kind==='searched'&&<>
 <p>받은 도구 기록 {model.toolRecords}개 중 정확히 일치 {model.matched}개</p>
 {model.matched===0?<p>받은 범위에 같은 ID의 도구 기록 없음 · 전체 이력에 없다는 뜻은 아닙니다.</p>:<>
 <h4>복원 분류별 묶음</h4><ul className="session-call-groups">{model.groups.map(group=><li key={String(group.historical)}>{origin(group.historical)} · 요청 {group.requests}개 · 결과 {group.results}개</li>)}</ul>
 <h4>개별 도구 기록</h4><ol className="session-call-rows">{model.rows.map(row=><li key={row.key}>{kinds[row.kind]} · {row.occurredAt?<time dateTime={row.occurredAt}>{row.occurredAt}</time>:'기록 시각 미확인'} · {origin(row.historical)}</li>)}</ol>
 {model.omitted>0&&<p>받은 순서의 앞 {model.rows.length}개만 표시 · 나머지 {model.omitted}개 생략</p>}</>}
 <p>ID 미제공 도구 기록 {model.missingIds}개 · ID 형식 미확인 {model.invalidIds}개 · 같은 ID의 권한 요청 {model.permissions}개는 묶음과 목록에서 제외했습니다.</p>
 {model.partial&&<p>세션 이력 일부 수집 · 이 목록 밖의 기록은 미확인입니다.</p>}
 <p>같은 ID여도 요청과 결과를 짝짓지 않으며 승인·현재 실행·성공·업무 완료를 판정하지 않습니다.</p></>}</>}
 </section>;
}
