import {useId,useRef} from 'react';
import {sessionProvider,sessionProviderListLabel} from './session-provider-filter.ts';
import type {OfficeBoard,Observation,Project,Session} from '../shared/contracts.ts';
import type {ObservationSupport} from '../shared/observation-support.ts';
import type {HistoryController} from './use-history-handoff.ts';
import type {SessionTaskTarget} from './session-task-links.ts';
import type {SessionResultTarget} from './session-result-links.ts';
import {SessionRelations} from './SessionRelations.tsx';
import {SessionSpatialEvidence} from './SessionSpatialEvidence.tsx';
import {SessionContextDetails} from './SessionContextDetails.tsx';
import {SessionTimes} from './SessionTimes.tsx';
import {ToolRequestSummary} from './ToolRequestSummary.tsx';
import {ToolCorrespondence} from './ToolCorrespondence.tsx';
import {SessionCallLookup} from './SessionCallLookup.tsx';
import {UsageDetails} from './UsageDetails.tsx';
import {ThoughtDetails} from './ThoughtDetails.tsx';
import {SessionTaskLinks} from './SessionTaskLinks.tsx';
import {SessionResultLinks} from './SessionResultLinks.tsx';
import {SessionHistoryLink} from './SessionHistoryLink.tsx';
import {FileIdentityDiagnostic} from './FileIdentityDiagnostic.tsx';
import {ObservationEvidence} from './ObservationEvidence.tsx';
import {browserNavigationHost} from './navigation-focus.ts';
interface Props {session:Session;sessions:Session[];visibleSessions:Session[];projects:Project[];events:Observation[];board:OfficeBoard|undefined;workspace:unknown;support:ObservationSupport[]|undefined;observing:boolean;history:HistoryController;active:boolean;mobile:boolean;composition:{readonly current:boolean};onSelect:(id:string)=>void;onTaskOpen:(target:SessionTaskTarget,trigger:HTMLButtonElement)=>boolean;onResultOpen:(target:SessionResultTarget,trigger:HTMLButtonElement)=>boolean;onRevealHistory?:()=>void}
const groups=[['overview','문맥·업무 상태'],['relations','부모·자식·연결 묶음'],['activity','도구·공개 진행'],['work','수동 작업·결과·인계'],['sources','파일·관측·이력']] as const;
export function SessionWorkbench(p:Props){
 const uid=useId(),nodes=useRef<Record<string,HTMLElement|null>>({}),root=useRef<HTMLDivElement>(null),latest=useRef(p);latest.current=p;
 const jump=(key:string,event:React.MouseEvent<HTMLButtonElement>)=>{const c=latest.current,node=nodes.current[key],host=browserNavigationHost();if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||c.composition.current||!root.current||root.current.dataset.workbenchSession!==c.session.id||!node||!host.focused()||!host.visible(node)||host.blocked(node))return;node.focus({preventScroll:true});node.scrollIntoView({block:'nearest',behavior:'instant'});};
 const section=(key:string,title:string,children:React.ReactNode)=><section ref={node=>{nodes.current[key]=node;}} className="workbench-group" tabIndex={-1} aria-labelledby={uid+'-'+key} data-workbench-group={key}><h3 id={uid+'-'+key}>{title}</h3>{children}</section>;
 return <div ref={root} className="session-workbench" data-workbench-session={p.session.id} data-workbench-provider={sessionProvider(p.session.provider)}><h3>선택 세션 통합 작업대</h3><p><code>{p.session.id}</code> · {sessionProviderListLabel(p.session.provider)} · {p.session.projectId}</p><p>같은 세션의 받은 근거와 수동 화이트보드를 연결합니다. 미관측 값·현재 실행·실제 팀·가용성을 추정하지 않습니다.</p><nav aria-label="선택 세션 작업대 영역">{groups.map(([key,title])=><button type="button" key={key} onClick={e=>jump(key,e)}>{title} 보기</button>)}</nav>
 {section('overview','문맥·업무 상태',<><SessionSpatialEvidence sessionId={p.session.id} sessions={p.sessions} board={p.board} events={p.events} observing={p.observing}/><SessionContextDetails session={p.session} observing={p.observing}/><SessionTimes session={p.session} observing={p.observing}/></>)}
 {section('relations','부모·자식·연결 묶음',<SessionRelations sessionId={p.session.id} sessions={p.sessions} visibleSessions={p.visibleSessions} onSelect={id=>{if(!latest.current.composition.current)latest.current.onSelect(id);}}/>)}
 {section('activity','도구·공개 진행',<><ToolRequestSummary session={p.session} observing={p.observing}/><ToolCorrespondence session={p.session} events={p.events} observing={p.observing}/><SessionCallLookup session={p.session} sessions={p.sessions} events={p.events} observing={p.observing} workspace={p.workspace}/><UsageDetails session={p.session} observing={p.observing}/><ThoughtDetails idPrefix={p.mobile?'mobile-':''} session={p.session} events={p.events} observing={p.observing}/></>)}
 {section('work','수동 작업·결과·인계',<><p>수동 화이트보드의 담당·완료 카드로 이동한 뒤 같은 버전의 산출물·검토/인계 연결을 확인합니다. 실제 실행·검증 완료와 구분합니다.</p><SessionTaskLinks sessionId={p.session.id} sessions={p.sessions} board={p.board} onOpen={p.onTaskOpen}/><SessionResultLinks workspace={p.workspace} mobile={p.mobile} sessionId={p.session.id} sessions={p.sessions} board={p.board} onOpen={p.onResultOpen}/></>)}
 {section('sources','파일·관측·이력',<><FileIdentityDiagnostic sessionId={p.session.id} sessions={p.sessions} events={p.events} observing={p.observing}/><ObservationEvidence session={p.session} support={p.support}/><SessionHistoryLink sessionId={p.session.id} sessions={p.sessions} projects={p.projects} controller={p.history} active={p.active} surface={p.mobile?'mobile':'desktop'} composition={p.composition} onReveal={p.onRevealHistory}/></>)}
 </div>;
}
