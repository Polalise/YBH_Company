import {SessionSameParentLinks} from './SessionSameParentLinks.tsx';
import {SessionAncestorTrail} from './SessionAncestorTrail.tsx';
import {useId} from 'react';
import {SessionRelationOutline} from './SessionRelationOutline.tsx';
import type {Session} from '../shared/contracts.ts';
import {directSessionRelations,type RelationEntry,type RelationReason} from './session-relations.ts';
const reasons:Record<RelationReason,string>={'invalid-id':'식별 정보 불완전','duplicate-id':'중복 ID','unknown-provider':'공급자 관계 근거 미확인','scope-mismatch':'공급자·프로젝트 범위 불일치','self-reference':'자기 참조','cycle':'순환 참조'};
export function SessionRelations({sessionId,sessions,visibleSessions,onSelect}:{sessionId:string;sessions:readonly Session[];visibleSessions:readonly Session[];onSelect:(id:string)=>void}){
 const heading=useId(),visibleIds=new Set(visibleSessions.map(s=>s.id)),model=directSessionRelations(sessionId,sessions,visibleIds);
 const entry=(value:RelationEntry,role:string)=>value.state==='visible'&&value.id?<button type="button" className="relation-select" aria-label={role+' 세션 선택: '+value.label+' · '+value.id} onClick={()=>onSelect(value.id!)}><strong>{value.label}</strong><code>{value.id}</code><span>선택</span></button>:<div className="relation-unavailable"><strong>{value.label}</strong>{value.id?<code>{value.id}</code>:null}<small>{value.state==='outside-view'?'현재 보기 밖 · 프로젝트/검색 조건을 확인하세요':value.state==='missing'?'미관측 · 현재 snapshot에 없음':value.state==='not-provided'?'루트 여부 미확인':value.reason?reasons[value.reason]:'관계 미확인'}</small></div>;
 return <section className="session-relations" aria-labelledby={heading}><h3 id={heading}>기록상 직접 관계</h3><p>같은 공급자·프로젝트의 관측 목록 기준입니다. 실제 위임·팀원·자식 수명은 미확인입니다.</p>
 {model.state==='unknown'?<p role="status">관계 미확인 · {reasons[model.reason!]}</p>:<><SessionAncestorTrail directParent={model.parent} key={sessionId+'-ancestors'} sessionId={sessionId} sessions={sessions} visibleIds={visibleIds} onSelect={onSelect} renderUnavailable={entry}/><SessionRelationOutline key={sessionId} sessionId={sessionId} sessions={sessions} visibleIds={visibleIds} renderEntry={entry}/><SessionSameParentLinks key={sessionId+'-same-parent'} sessionId={sessionId} sessions={sessions} visibleIds={visibleIds} onSelect={onSelect} renderUnavailable={entry}/></>}
 <p>보기 밖·미관측·모호한 관계는 선택하지 않습니다. 자식의 성공을 부모 완료로 바꾸지 않습니다.</p></section>;
}
