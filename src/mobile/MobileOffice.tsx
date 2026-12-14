import {DisplayControls,type DisplayPreferenceControl} from '../DisplayControls.tsx';
import {LightOffice,SessionListBadges} from '../LightOffice.tsx';
import {inputFirst,type SessionListEvidence} from '../light-office.ts';
import type {OfficeView} from '../rooms.ts';
import {latestOwnedWork,ownedSessionEvents} from '../session-events.ts';
import {ProjectWorkbench} from '../ProjectWorkbench.tsx';
import {SessionWorkbench} from '../SessionWorkbench.tsx';
import {CommandPalette} from '../CommandPalette.tsx';
import {ProjectQuickFind} from '../ProjectQuickFind.tsx';
import type {QuickProjectTarget} from '../project-quick-find.ts';
import {SessionQuickFind} from '../SessionQuickFind.tsx';
import {searchQuickSessions,type QuickSessionTarget} from '../session-quick-find.ts';
import {SessionProviderFilterControl} from '../SessionProviderFilterControl.tsx';
import {filterSessionProviders,sessionProviderListLabel,type SessionProviderFilter} from '../session-provider-filter.ts';
import {NavigationHelp} from '../NavigationHelp.tsx';
import {ProjectPins} from '../ProjectPins.tsx';
import type {ProjectPinsController} from '../use-project-pins.ts';
import type {SessionBookmark} from '../project-favorites.ts';
import type {SessionResultTarget} from '../session-result-links.ts';
import type {SessionTaskTarget} from '../session-task-links.ts';
import '../observer-health.css';
import '../session-relations.css';
import {ObserverHealthPanel} from '../ObserverHealthPanel.tsx';
import {OrcaSessionsPanel} from '../OrcaSessionsPanel.tsx';
import {MobileStorageNotice} from './MobileStorageNotice.tsx';
import {HistoryHandoff} from '../HistoryHandoff.tsx';
import type {HistoryController} from '../use-history-handoff.ts';

import {HookStatus} from '../HookStatus.tsx';

import {SessionStaffProfile,StaffPanel} from '../StaffPanel.tsx';
import type {Employee} from '../../shared/directory.ts';
import type {DirectoryController} from '../use-directory.ts';

import {useRef,useState} from 'react';
import type {AttentionOpenOptions} from '../attention-shortcuts.ts';
import {canOpenAttention} from '../attention-navigation.ts';
import {AttentionPanel,AttentionEvidence} from '../AttentionPanel.tsx';
import type {AttentionController} from '../use-attention.ts';
import type {AttentionIncident} from '../attention-state.ts';
import {Home,Users,ClipboardList,Clock3,MapPin,FileText,ChevronRight,Wifi,WifiOff,RefreshCw,Search} from 'lucide-react';
import type {Observation,Session,Snapshot,WorkDetail} from '../../shared/contracts.ts';
import {stageLabels} from '../../shared/contracts.ts';
import {appearanceNames,allSpecies,type Species} from '../office/appearance.ts';
import {TaskBoard} from '../TaskBoard.tsx';
import {MobileScene} from './MobileScene.tsx';
import {useSmallLandscape,type SceneRecovery} from './use-mobile.ts';
import {usesWaitingPlace,waitingSessions,backgroundRoom,eventLocation,locationLabel,mobileSessionCounts,portraitUrl,providerLabel,safeTargetUrl,sessionLabel,workLabel,type MobileTab} from './state.ts';
import './style.css';
import {SessionActivityStatus,SessionActivityStrip,SessionListName,SessionListReference} from '../SessionActivityStrip.tsx';
import type {SessionActivities} from '../office-state.ts';
import {Picture} from './picture.tsx';
import {WaitingPortrait} from './WaitingPortrait.tsx';

type Props={activities:SessionActivities;listEvidence:SessionListEvidence;now:number;displayPreference:DisplayPreferenceControl;lightView:OfficeView;onLightView:(view:OfficeView)=>void;onSessionBookmarkOpen?:(entry:SessionBookmark)=>boolean;onResultOpen:(target:SessionResultTarget,trigger:HTMLButtonElement)=>boolean;onQuickProjectOpen:(target:QuickProjectTarget,trigger:HTMLButtonElement,prepare?:()=>void)=>boolean;onQuickSessionOpen:(target:QuickSessionTarget,trigger:HTMLButtonElement)=>boolean;listProvider:SessionProviderFilter;onListProvider:(value:SessionProviderFilter)=>void;navigationComposition:{readonly current:boolean};navigationActive:boolean;projectPins:ProjectPinsController;onProjectPinOpen:(id:string)=>void;onTaskOpen:(target:SessionTaskTarget,trigger:HTMLButtonElement)=>boolean;staff:DirectoryController;employees:ReadonlyMap<string,Employee>;historyHandoff:HistoryController;attention:AttentionController;attentionFocus:AttentionIncident|null;onAttentionOpen:(incident:AttentionIncident,options?:AttentionOpenOptions)=>boolean;data:Snapshot|null;sessions:Session[];connection:'connecting'|'connected'|'error';refreshState:'idle'|'busy'|'success'|'error';observing:boolean;floor:string;query:string;selected:string|null;species:(id:string)=>Species;setSpecies:(id:string,value:Species)=>void;appearanceError:boolean;reduced:boolean;onReduced:(value:boolean)=>void;onProject:(id:string)=>void;onQuery:(value:string)=>void;onSelect:(id:string)=>void;onRetry:()=>void;onBoardChange:()=>Promise<void>;sceneRecovery:SceneRecovery;tab:MobileTab;onTab:(tab:MobileTab)=>void};
const date=(value?:string,full=false)=>{const stamp=Date.parse(value||'');return Number.isFinite(stamp)?new Intl.DateTimeFormat('ko-KR',{...(full?{month:'short',day:'numeric'}:{}),hour:'2-digit',minute:'2-digit',hour12:false}).format(stamp):'시각 미확인';};

function sceneLocationLabel(session:Session){
 // The location line describes the last observed room. The badge carries live status.
 return locationLabel(session,false);
}
function Targets({detail}:{detail:WorkDetail}){return <div className="mo-targets"><p>{detail.label}</p>{detail.targets.length>0&&<ul>{detail.targets.map((target,i)=>{const href=safeTargetUrl(target.url);return <li key={`${target.name}-${i}`}><FileText size={15}/>{href?<a href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{target.name}</a>:<span>{target.name}</span>}</li>;})}</ul>}{detail.limited&&<small>확인된 대상 일부를 표시합니다.</small>}</div>;}

export default function MobileOffice({activities,listEvidence,now,displayPreference,lightView,onLightView,onSessionBookmarkOpen,onQuickProjectOpen,onQuickSessionOpen,listProvider,onListProvider,navigationComposition,navigationActive,projectPins,onProjectPinOpen,onResultOpen,onTaskOpen,staff,employees,historyHandoff,attention,attentionFocus,onAttentionOpen,data,sessions,connection,refreshState,observing,floor,query,selected,species,setSpecies,appearanceError,reduced,onReduced,onProject,onQuery,onSelect,onRetry,onBoardChange,sceneRecovery,tab,onTab}:Props){
 const motionReduced=reduced||displayPreference.value.powerSave||displayPreference.value.mode!=='full';
 const [imageRetry,setImageRetry]=useState(0),[imageError,setImageError]=useState(false),[limit,setLimit]=useState(8),[boardVisited,setBoardVisited]=useState(tab==='tasks');
 const landscape=useSmallLandscape(),[filtersOpen,setFiltersOpen]=useState(false);
 const filtersExpanded=!landscape||filtersOpen;
 const detailRef=useRef<HTMLElement>(null);
 const attentionPinned=!!attentionFocus&&attentionFocus.sessionId===selected;
 const selectedSession=attentionPinned&&!canOpenAttention(attentionFocus,data?.sessions||[])?undefined:sessions.find(s=>s.id===selected)||(attentionPinned?undefined:sessions[0]),work=latestOwnedWork(data?.sessions||[],data?.events||[]),projects=data?.projects||[],project=projects.find(p=>p.id===floor);
 const selectedEmployee=selectedSession&&employees.get(selectedSession.id);
 const {active,failed,waiting:waitingCount}=mobileSessionCounts(activities);
 const waiting=waitingSessions(sessions,selectedSession?.id||null,now);
 const visibleIds=new Set(sessions.map(s=>s.id));
 const history=ownedSessionEvents(data?.sessions||[],data?.events||[]).filter(e=>e.kind!=='agent.progress'&&visibleIds.has(e.sessionId)).toSorted((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt)||b.seq-a.seq).slice(0,35);
 const sessionById=new Map(sessions.map(s=>[s.id,s]));
 const listedSessions=filterSessionProviders(sessions,listProvider);
 const cards=inputFirst(listedSessions,activities).slice(0,limit);if(selectedSession&&listedSessions.some(s=>s.id===selectedSession.id)&&!cards.some(s=>s.id===selectedSession.id)&&cards.length)cards[cards.length-1]=selectedSession;
 const headline=!data?(connection==='error'?'관찰기에 연결하지 못했어요':'관찰 기록을 불러오는 중'):!observing?'활동 확인을 기다리는 중':!sessions.length?(query?'검색 결과가 없어요':'아직 관측된 직원이 없어요'):active?`최근 작업 신호 ${active}개 세션`:sessions.every(s=>s.provider==='work')?'대화 목록을 확인했어요':'최근 관측한 직원';
 const choose=(id:string)=>{onSelect(id);onTab('employees');requestAnimationFrame(()=>{detailRef.current?.focus({preventScroll:true});detailRef.current?.scrollIntoView({block:'start',behavior:'instant'});});};
 const openResult=(target:SessionResultTarget,trigger:HTMLButtonElement)=>{const accepted=onResultOpen(target,trigger);if(accepted)setBoardVisited(true);return accepted;};
 const openTask=(target:SessionTaskTarget,trigger:HTMLButtonElement)=>{const accepted=onTaskOpen(target,trigger);if(accepted)setBoardVisited(true);return accepted;};
 const changeTab=(next:MobileTab)=>{if(next==='tasks')setBoardVisited(true);onTab(next);window.scrollTo({top:0,behavior:'instant'});};
 const retryPictures=()=>{setImageError(false);setImageRetry(n=>n+1);};
 const badge=connection==='connecting'?'연결 중':observing?'관찰기 연결됨':'활동 확인 대기';
 const observerWork=data?.observer.work;

 return <div className="mobile-office" data-mobile-view={tab} data-small-landscape={landscape} data-reduced={motionReduced}>
  <header className="mo-header"><a href="/" aria-label="DevSpace Office 홈">DevSpace Office</a><div className="mo-header-actions"><a href="/demo.html">합성 시연</a><span className={`mo-connection ${observing?'':'mo-offline'}`} aria-label={badge}>{observing?<Wifi size={15}/>:<WifiOff size={15}/>}<span>{connection==='connecting'?'연결 중':observing?'연결됨':'확인 대기'}</span></span><button type="button" className="mo-refresh" aria-label="연결 갱신" title="연결 갱신" disabled={connection==='connecting'||refreshState==='busy'} aria-busy={refreshState==='busy'} onClick={onRetry}><RefreshCw size={18}/></button></div></header><p className="mo-refresh-status" role="status">{refreshState==='busy'?'연결 갱신 중 · 현재 화면을 유지합니다':refreshState==='success'?'방금 갱신됨':refreshState==='error'?'연결하지 못했어요 · 상단에서 다시 시도하세요':'화면을 유지하며 연결만 갱신할 수 있어요'}</p>
  <section className="mo-filter-panel" aria-label="프로젝트·검색 필터" data-open={filtersExpanded}><button type="button" className="mo-filter-toggle" aria-expanded={filtersExpanded} aria-controls="mobile-filters" onClick={()=>setFiltersOpen(!filtersExpanded)} aria-label={`필터·검색${query||floor!=='all'?' · 적용 중':''}`}><span>필터·검색</span>{(query||floor!=='all')&&<i className="mo-filter-indicator" aria-hidden="true"/>}<ChevronRight size={16} aria-hidden="true"/></button><div id="mobile-filters" className="mo-filter-content" hidden={!filtersExpanded}><div className="mo-controls"><label className="mo-project"><span>프로젝트</span><select data-navigation-target="project" aria-label="프로젝트 선택" value={floor} onChange={e=>onProject(e.target.value)}><option value="all">전체 관제</option>{projects.map(p=><option value={p.id} key={p.id}>{p.floor}F · {p.name}</option>)}</select></label><label className="mo-search"><Search size={17}/><input data-navigation-target="session-search" type="search" aria-label="세션 검색" placeholder="직원·세션·작업 검색" value={query} onChange={e=>onQuery(e.target.value)}/></label></div></div></section>
  {tab==='office'&&<SessionActivityStrip sessions={sessions} activities={activities} selected={selectedSession?.id||null} onSelect={choose} species={species}/>}
  <CommandPalette surface="mobile" prepare={()=>setFiltersOpen(true)} active={navigationActive} enabled={observing} composition={navigationComposition} projects={projects} source={data?.sessions||[]} listed={listedSessions} scope={{workspace:data?.workspaceRoot||'',projectId:floor,officeQuery:query,listProvider}} onProject={(target,trigger)=>onQuickProjectOpen(target,trigger,()=>setFiltersOpen(true))} onSession={onQuickSessionOpen}/><NavigationHelp active={navigationActive} composition={navigationComposition} surface="mobile" prepare={()=>{if(!filtersExpanded)setFiltersOpen(true);}}/><ProjectQuickFind source={projects} scope={{workspace:data?.workspaceRoot||'',projectId:floor}} enabled={navigationActive&&observing} onOpen={(target,trigger)=>onQuickProjectOpen(target,trigger,()=>setFiltersOpen(true))}/><SessionQuickFind source={data?.sessions||[]} listed={listedSessions} scope={{workspace:data?.workspaceRoot||'',projectId:floor,officeQuery:query,listProvider}} enabled={navigationActive&&observing} onOpen={onQuickSessionOpen}/><ProjectPins state={projectPins.state} snapshot={data||undefined} onToggle={id=>projectPins.toggle(id,data||undefined)} onOpen={onProjectPinOpen} controller={projectPins} onOpenBookmark={onSessionBookmarkOpen}/><div className="mo-switch" role="group" aria-label="보기 방식" aria-description="사무실과 직원 목록 전환"><button type="button" aria-pressed={tab==='office'} onClick={()=>changeTab('office')}>간략 보기<span className="mo-switch-view" aria-hidden="true">사무실</span></button><button type="button" aria-pressed={tab==='employees'} onClick={()=>changeTab('employees')}>상세 보기<span className="mo-switch-view" aria-hidden="true">직원 목록</span></button></div>
  {(connection==='error'||data?.observer.status==='error')&&<div className="mo-notice mo-error" role="alert"><p>{data?.observer.error||'관찰기 연결을 확인하고 있습니다. 마지막 수신 기록을 유지합니다.'}</p><button type="button" onClick={onRetry}><RefreshCw size={16}/>다시 연결</button></div>}
  {observerWork?.status==='error'&&<p className="mo-notice" role="status">{observerWork.error||'Work 목록을 갱신하지 못했습니다.'}{observerWork.stale?` 마지막 정상 목록 · ${date(observerWork.lastSuccessAt,true)}`:''} · 실행 상태는 미확인입니다.</p>}
  <MobileStorageNotice snapshot={data}/>
  <ObserverHealthPanel snapshot={data}/>
  <OrcaSessionsPanel/>
  {!!data?.observer.parseErrors&&<p className="mo-notice" role="status">기록 처리 오류 {data.observer.parseErrors}건 · 일부 활동 근거가 누락될 수 있습니다.</p>}
  {imageError&&<div className="mo-notice mo-error" role="alert"><p>일부 직원 그림을 불러오지 못했습니다. 작업 정보는 계속 확인할 수 있습니다.</p><button type="button" onClick={retryPictures}>직원 그림 다시 불러오기</button></div>}

  <main>
   <div className="mo-title"><h1>{tab==='tasks'?'수동 작업 보드':tab==='history'?'오피스 기록':tab==='employees'?(observing&&active>0?'함께 일하는 중':'최근 관측한 직원'):headline}</h1><p>{project?.name||'전체 프로젝트'} · {sessions.length}개 세션</p></div>
   <ProjectWorkbench composition={navigationComposition} source={data?.sessions||[]} listed={listedSessions} onSelect={(row,trigger)=>{const target=searchQuickSessions(data?.sessions||[],[row],{workspace:data?.workspaceRoot||'',projectId:floor,officeQuery:query,listProvider},'').rows[0];if(target)onQuickSessionOpen(target,trigger);}}/><AttentionPanel controller={attention} onOpen={onAttentionOpen} sessions={data?.sessions||[]} selectedIncidentId={attentionFocus?.id} mobile/>
   <section className="mo-panel" hidden={tab!=='office'} aria-label="간략 보기">
    {data?<><DisplayControls preference={displayPreference}/>{displayPreference.value.mode!=='full'?<LightOffice sessions={sessions} activities={activities} evidence={listEvidence} selected={selectedSession?.id||null} observing={observing} view={lightView} onSelect={choose} onRoom={onLightView} widget={displayPreference.value.mode==='widget'}/>:<MobileScene sessions={sessions} activities={activities} species={species} selected={selectedSession?.id||null} observing={observing} now={now} reduced={motionReduced} onSelect={choose} recovery={sceneRecovery}/>}<p className="mo-scene-scope">방은 작업 목적의 표현입니다. 가구 동작은 연출이며 작업 성공이나 실제 참석을 뜻하지 않습니다.</p></>:<div className="mo-empty"><Users size={28}/><h2>로컬 기록을 확인하고 있습니다</h2><p>첫 연결에는 잠시 시간이 걸릴 수 있습니다.</p></div>}
    {data&&waiting.length>0&&<section className="mo-waiting" aria-label="생각·대기 자리"><div className="mo-section-title"><h2>생각·대기 자리</h2><span>세션 참조 {waiting.length}개</span></div><p className="mo-note">작업 위치 미확인 · 상태를 표현하는 자리예요.</p><div className="mo-waiting-list">{waiting.slice(0,3).map(s=>{const state=activities.get(s)!;return <button type="button" className="mo-waiting-person" key={s.id} data-session-id={s.id} aria-pressed={selectedSession?.id===s.id} onClick={()=>choose(s.id)}><WaitingPortrait animal={species(s.id)} animate={state.kind==='processing'&&!imageError} reduced={motionReduced} retry={imageRetry} onError={()=>setImageError(true)}/><span className="mo-waiting-copy"><strong><SessionListName session={s}/></strong><SessionListReference session={s}/><SessionActivityStatus state={activities.get(s)!}/><small>{sceneLocationLabel(s)}</small></span><ChevronRight size={16}/></button>;})}</div>{waiting.length>3&&<button type="button" className="mo-more" onClick={()=>changeTab('employees')}>외 {waiting.length-3}개 참조 · 상세 보기</button>}</section>}
    {data&&<dl className="mo-counts"><div><dt><i className="mo-dot mo-active"/>작업 관측 세션</dt><dd>{active}</dd></div><div><dt><i className="mo-dot mo-history"/>대기·기록 세션</dt><dd>{waitingCount}</dd></div><div><dt><i className="mo-dot mo-failed"/>최근 실패 세션</dt><dd>{failed}</dd></div></dl>}
    <div className="mo-section-title"><h2>최근 활동</h2><button type="button" onClick={()=>changeTab('history')}>모두 보기<ChevronRight size={16}/></button></div>
    <EventList events={history.slice(0,5)} sessions={sessionById} species={species} imageRetry={imageRetry} onImageError={()=>setImageError(true)} onSelect={choose}/>
   </section>

   <section className="mo-panel" hidden={tab!=='employees'} aria-label="직원별 상세 보기"><SessionProviderFilterControl value={listProvider} onChange={onListProvider} total={sessions.length} matched={listedSessions.length} detailOutside={!!selectedSession&&!listedSessions.some(s=>s.id===selectedSession.id)}/><StaffPanel controller={staff} projects={projects} sessions={data?.sessions||[]} mobile/>
    {!sessions.length?<div className="mo-empty"><Users size={28}/><h2>{query?'검색 결과가 없습니다':'관측된 직원이 없습니다'}</h2><p>프로젝트와 검색 조건을 확인해 주세요.</p></div>:<>
     {!listedSessions.length&&<p className="mo-note">현재 목록 공급자 조건에 맞는 세션이 없습니다. 표시 중인 상세는 유지합니다.</p>}<div className="mo-employee-grid">{cards.map(s=><button type="button" className={`mo-employee ${selectedSession?.id===s.id?'mo-selected':''}`} key={s.id} onClick={()=>choose(s.id)} aria-pressed={selectedSession?.id===s.id} data-session-id={s.id} data-species={species(s.id)}><div className={`mo-portrait-scene ${usesWaitingPlace(s)?'mo-wait-detail':''}`}>{usesWaitingPlace(s)?<WaitingPortrait animal={species(s.id)} animate={activities.get(s)?.kind==='processing'&&!imageError} reduced={motionReduced} retry={imageRetry} onError={()=>setImageError(true)}/>:<><Picture className="mo-background" src={`/office-assets/mobile-v1/backgrounds/${backgroundRoom(s)}.webp`} alt="" retry={imageRetry} onError={()=>setImageError(true)}/><Picture className="mo-portrait" src={portraitUrl(species(s.id))} alt={appearanceNames[species(s.id)]} retry={imageRetry} onError={()=>setImageError(true)}/></>}</div><div className="mo-employee-info"><h2><SessionListName session={s}/></h2><SessionListReference session={s}/><p className="mo-provider">{sessionProviderListLabel(s.provider)}{s.parentSessionId?' · 부모 ID 기록 있음':''}</p><SessionActivityStatus state={activities.get(s)!}/><SessionListBadges evidence={listEvidence} id={s.id}/><p className="mo-task">{workLabel(s,work.get(s.id))}</p><p className="mo-location"><MapPin size={14}/>{sceneLocationLabel(s)}</p></div></button>)}</div>
     {cards.length<listedSessions.length&&<button type="button" className="mo-more" onClick={()=>setLimit(n=>n+8)}>직원 더 보기 · {cards.length}/{listedSessions.length}</button>}
     {selectedSession&&<section className="mo-selected-work" ref={detailRef} tabIndex={-1} aria-label="선택 직원 상세" data-quick-session-detail data-session-id={selectedSession.id}>
      <h2>{sessionLabel(selectedSession)}의 최근 작업</h2><p className="mo-location"><MapPin size={15}/>{sceneLocationLabel(selectedSession)}</p><SessionActivityStatus state={activities.get(selectedSession)!}/>
      {selectedEmployee&&<SessionStaffProfile employee={selectedEmployee} session={selectedSession}/>}
      {work.get(selectedSession.id)?.detail?<Targets detail={work.get(selectedSession.id)!.detail!}/>:<p className="mo-note">{selectedSession.provider==='work'?'대화 목록에는 도구·파일 작업 정보가 없습니다.':'이 세션의 최근 기록에는 작업 대상 정보가 없습니다.'}</p>}
      <p className="mo-note">마지막 기록 <time dateTime={selectedSession.lastEventAt}>{date(selectedSession.lastEventAt,true)}</time></p>
      {selectedSession.stage&&<p className="mo-note">{stageLabels[selectedSession.stage.stage]} · {selectedSession.stage.source==='manual'?'수동 지정 · 실제 실행과 별도':'명령 근거 · 마지막 관측'}</p>}
      <label className="mo-appearance">직원 외형<select aria-label="직원 외형" disabled={!!selectedSession.manualProfile} value={species(selectedSession.id)} onChange={e=>setSpecies(selectedSession.id,e.target.value as Species)}>{allSpecies.map(s=><option key={s} value={s}>{appearanceNames[s]}</option>)}</select></label><p className="mo-note">표시용 · {selectedSession.manualProfile?'공유 직원 외형 · 프로필에서 수정':'이 브라우저에 저장'}{appearanceError?' · 현재 저장할 수 없어 이번 화면에만 적용합니다.':''}</p>
      {attentionFocus?.sessionId===selectedSession.id&&<AttentionEvidence incident={attentionFocus}/>}
      <SessionWorkbench key={selectedSession.provider+': '+selectedSession.projectId+': '+selectedSession.id} session={selectedSession} sessions={data?.sessions||[]} visibleSessions={sessions} projects={projects} events={data?.events||[]} board={data?.board} workspace={data?.workspaceRoot} support={data?.observer.support} observing={observing} history={historyHandoff} active={navigationActive&&connection==='connected'} mobile={true} composition={navigationComposition} onSelect={choose} onTaskOpen={openTask} onResultOpen={openResult} onRevealHistory={()=>onTab('history')}/><details className="mo-technical"><summary>관측 근거와 세션 정보</summary><dl><div><dt>제공자</dt><dd>{providerLabel(selectedSession)} {selectedSession.version}</dd></div><div><dt>기록 출처</dt><dd>{selectedSession.provider==='work'?'데스크톱 대화 목록':selectedSession.provider==='claude'?'Claude Code JSONL':'Codex rollout'}</dd></div><div><dt>작업 경로</dt><dd>{selectedSession.checkout||'제공되지 않음'}</dd></div><div><dt>세션 ID</dt><dd>{selectedSession.id}</dd></div></dl>{selectedSession.historyLimited&&<p>큰 기록의 최근 구간만 확인해 이전 활동이 없을 수 있습니다.</p>}</details>
     </section>}
    </>}
   </section>

   <section className="mo-panel mo-task-panel" hidden={tab!=='tasks'} aria-label="수동 작업 관리">{data&&boardVisited?<TaskBoard navigationComposition={navigationComposition} workspaceScope={data.workspaceRoot||''} idPrefix="mobile-" board={data.board} projects={projects} sessions={data.sessions} projectId={floor} onChange={onBoardChange} onSelect={choose}/>:<p className="mo-note">관찰기에 연결하면 작업 보드를 표시합니다.</p>}</section>
   <section className="mo-panel" hidden={tab!=='history'} aria-label="활동 기록"><HookStatus state={data?.observer.hooks}/><HistoryHandoff controller={historyHandoff} projects={data?.projects||[]} sessions={data?.sessions||[]} mobile/><EventList events={history} sessions={sessionById} species={species} imageRetry={imageRetry} onImageError={()=>setImageError(true)} onSelect={choose}/></section>
  </main>
  <label className="mo-motion"><input type="checkbox" checked={reduced} onChange={e=>onReduced(e.target.checked)}/>움직임 줄이기</label>
  <footer className="mo-observation-note"><p>마지막 수집 확인 {date(data?.observer.lastPollAt,true)}</p><p>방은 관측된 작업 목적의 표현입니다. 최근 2분 기록을 기준으로 하며 프로세스 생존이나 업무 완료를 보증하지 않습니다.</p><p>화면 표시를 위한 추가 모델 호출 없음</p></footer>
  <nav className="mo-nav" aria-label="모바일 화면"><button type="button" aria-current={tab==='office'?'page':undefined} onClick={()=>changeTab('office')}><Home/>오피스</button><button type="button" aria-current={tab==='employees'?'page':undefined} onClick={()=>changeTab('employees')}><Users/>직원</button><button type="button" aria-current={tab==='tasks'?'page':undefined} onClick={()=>changeTab('tasks')}><ClipboardList/>작업</button><button type="button" aria-current={tab==='history'?'page':undefined} onClick={()=>changeTab('history')}><Clock3/>기록</button></nav>
 </div>;
}

function EventList({events,sessions,species,imageRetry,onImageError,onSelect}:{events:(Observation&{seq:number})[];sessions:Map<string,Session>;species:(id:string)=>Species;imageRetry:number;onImageError:()=>void;onSelect:(id:string)=>void}){
 return events.length?<ol className="mo-events">{events.map(e=>{const s=sessions.get(e.sessionId);if(!s)return null;return <li key={`${e.seq}-${e.key}`}><time dateTime={e.occurredAt}>{date(e.occurredAt)}</time><button type="button" onClick={()=>onSelect(s.id)} className={e.outcome==='failed'?'mo-failed-event':''} data-session-id={s.id}><Picture className="mo-avatar" src={portraitUrl(species(s.id),true)} alt="" retry={imageRetry} onError={onImageError}/><span><small>{sessionLabel(s)} · {providerLabel(s)}</small><strong>{e.detail?.label||e.summary}</strong><span className="mo-location"><MapPin size={13}/>{eventLocation(e,s)}{e.outcome==='failed'?' · 실패 기록':''}</span><small>{e.evidence.historical?'기록 복원':'새 기록 수신'} · {date(e.occurredAt,true)}</small></span><ChevronRight size={17}/></button></li>;})}</ol>:<p className="mo-note mo-no-events">표시할 활동 기록이 없습니다. 실제 기록이 수신되면 여기에 표시합니다.</p>;
}
