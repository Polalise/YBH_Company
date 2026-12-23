import {InstallNotice} from './InstallNotice.tsx';
import {usePageLifecycle} from './use-page-lifecycle.ts';
import {DisplayControls,useDisplayPreference} from './DisplayControls.tsx';
import {LightOffice} from './LightOffice.tsx';
import {sessionListEvidence} from './light-office.ts';
import {sessionEventDisplay,type ActivityKind} from './session-events.ts';
import {ActivityKindFilter} from './ActivityKindFilter.tsx';
import {ProjectWorkbench} from './ProjectWorkbench.tsx';
import {SessionWorkbench} from './SessionWorkbench.tsx';
import './session-workbench.css';
import './usage.css';
import {isSnapshotEnvelope,readBaseline,applySnapshotDelta} from '../shared/snapshot-delta.ts';
import {DIRECTORY_PROFILE_HEADERS,DIRECTORY_PROFILE_VIEW} from '../shared/employee-profile.ts';
import './command-palette.css';
import {CommandPalette} from './CommandPalette.tsx';
import {ProjectQuickFind} from './ProjectQuickFind.tsx';
import type {QuickProjectContext,QuickProjectTarget} from './project-quick-find.ts';
import {queueQuickProjectFocus} from './quick-project-focus.ts';
import {SessionQuickFind} from './SessionQuickFind.tsx';
import {normalizeManualSessionName,searchQuickSessions,type QuickSessionContext,type QuickSessionTarget} from './session-quick-find.ts';
import {queueQuickSessionFocus} from './quick-session-focus.ts';
import './session-provider-filter.css';
import {SessionProviderFilterControl} from './SessionProviderFilterControl.tsx';
import {filterSessionProviders,sessionProvider,sessionProviderListLabel,type SessionProviderFilter} from './session-provider-filter.ts';
import {SessionProviderDetails} from './SessionProviderDetails.tsx';
import {NavigationHelp,useNavigationComposition} from './NavigationHelp.tsx';
import {ProjectPins} from './ProjectPins.tsx';
import {useProjectPins} from './use-project-pins.ts';
import {bookmarkAvailable,type SessionBookmark} from './project-favorites.ts';
import {queueAttentionEvidenceFocus,type AttentionFocusTarget,type AttentionFocusContext} from './attention-focus.ts';
import './project-favorites.css';
import {canOpenSessionResult,type SessionResultTarget,type SessionResultContext} from './session-result-links.ts';
import {queueSessionResultFocus} from './result-card-navigation.ts';
import {canOpenSessionTask,type SessionTaskContext,type SessionTaskTarget} from './session-task-links.ts';
import {queueSessionTaskFocus} from './task-card-navigation.ts';
import './observer-health.css';
import type {AttentionOpenOptions} from './attention-shortcuts.ts';
import {selectedAttention} from './attention-navigation.ts';
import './session-relations.css';
import {ObserverHealthPanel} from './ObserverHealthPanel.tsx';
import {OrcaSessionsPanel} from './OrcaSessionsPanel.tsx';
import {storageNotice} from './observer-health-view.ts';
import {HookStatus} from './HookStatus.tsx';

import {SessionStaffProfile,StaffPanel} from './StaffPanel.tsx';
import {useDirectory} from './use-directory.ts';
import {EMPTY_DIRECTORY} from '../shared/directory.ts';
import {linkedSessionEmployees,profileSessions,mergeDirectorySnapshot,matchesDirectoryScope,directoryResponseSnapshot,confirmsDirectoryRefresh,type DirectoryScope} from './directory-state.ts';
import type {Directory} from '../shared/directory.ts';

import { ErrorBoundary } from './ErrorBoundary.tsx';
import { Activity,lazy,Suspense,useEffect,useMemo,useRef,useState } from 'react';
import { Activity as ActivityIcon,ArrowDownLeft,ArrowUpRight,Building2,ChevronRight,Clock3,Layers3,Link2,Radio,RefreshCw,Search,ShieldCheck,WifiOff,PanelRightClose,PanelRightOpen } from 'lucide-react';
import type { Snapshot,Session,WorkDetail } from '../shared/contracts.ts';
import { activityLabels,stageLabels,studioSeatLabels } from '../shared/contracts.ts';
import {AttentionPanel,AttentionEvidence} from './AttentionPanel.tsx';
import {HistoryHandoff} from './HistoryHandoff.tsx';
import {useHistoryHandoff} from './use-history-handoff.ts';
import {useAttention} from './use-attention.ts';
import type {AttentionIncident} from './attention-state.ts';
import { Office,RoomGuide } from './Office.tsx';
import { TaskBoard } from './TaskBoard.tsx';
import { officeViewLabels,roomDefinitions,type OfficeView } from './rooms.ts';
import {isRoomView} from './office/world.ts';
import { recentActivity,sessionActivities,sessionActivityEvidence } from './office-state.ts';
import {sceneSessions} from './office/runtime.ts';
import {useAppearances} from './office/use-appearances.ts';
import {allSpecies,appearanceNames,type Species} from './office/appearance.ts';
import {useMobileViewport,useObservationClock,useSceneRecovery} from './mobile/use-mobile.ts';
import {sessionLabel,type MobileTab} from './mobile/state.ts';
import {SnapshotOrder} from './snapshot-order.ts';
import {SessionActivityStatus,SessionActivityStrip,sessionReference} from './SessionActivityStrip.tsx';
const MobileOffice=lazy(()=>import('./mobile/MobileOffice.tsx'));
const time=(value:string)=>new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value));
const date=(value:string)=>new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
const fresh=(s:Session)=>recentActivity(s);
function WorkDetails({detail}:{detail:WorkDetail}){
  return <div className="work-details"><p>{detail.targets.length?detail.label.split(' · ')[0]:detail.label}</p>{detail.targets.length>0&&<ul>{detail.targets.map(target=><li key={target.url||target.name}>{target.url?<a href={target.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{target.name}<small>{new URL(target.url).hostname}</small></a>:<span>{target.name}</span>}</li>)}</ul>}{detail.limited&&<small>확인된 대상 중 일부를 표시해요.</small>}</div>;
}
export function App(){
  const lifecycle=usePageLifecycle(),protocolRecoveries=useRef(0);
  const {desktop:displayPreference,mobile:mobileDisplayPreference}=useDisplayPreference();
  const attention=useAttention();
  const navigationComposition=useNavigationComposition();
  const projectPins=useProjectPins();
  const historyHandoff=useHistoryHandoff({requireWorkspaceScope:true});
  const [attentionSelection,setAttentionSelection]=useState<AttentionFocusTarget|null>(null),attentionFocusRequest=useRef<{target:AttentionFocusTarget;origin:Element|null}|null>(null);
  const snapshotOrder=useRef(new SnapshotOrder());
  const mobile=useMobileViewport();
  const [mobileVisited,setMobileVisited]=useState(mobile),[desktopVisited,setDesktopVisited]=useState(!mobile);
  useEffect(()=>{if(mobile)setMobileVisited(true);else setDesktopVisited(true);},[mobile]);
  const sceneRecovery=useSceneRecovery();
  const manualRefresh=useRef(false);
  const [refreshState,setRefreshState]=useState<'idle'|'busy'|'success'|'error'>('idle');
  const refreshConnection=()=>{if(manualRefresh.current||connection==='connecting')return;protocolRecoveries.current=0;manualRefresh.current=true;setRefreshState('busy');setRetry(n=>n+1);};
  useEffect(()=>{if(refreshState!=='success')return;const timer=setTimeout(()=>setRefreshState('idle'),3000);return()=>clearTimeout(timer);},[refreshState]);
  const [mobileTab,setMobileTab]=useState<MobileTab>('office');
  const [listProvider,setListProvider]=useState<SessionProviderFilter>('all');
  const [activityKind,setActivityKind]=useState<ActivityKind>('all');
  const [view,setView]=useState<OfficeView>('all'),[data,setData]=useState<Snapshot|null>(null),[connection,setConnection]=useState<'connecting'|'connected'|'error'>('connecting'),[floor,setFloor]=useState('all'),[selected,setSelected]=useState<string|null>(null),[query,setQuery]=useState(''),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),[inspector,setInspector]=useState(true),[retry,setRetry]=useState(0);
  // Accept network updates immediately so a pending GET sees the same projection as the next render.
  const latestSnapshot=useRef<Snapshot|null>(null);
  const latestDirectoryScope=useRef<DirectoryScope|undefined>(undefined);
  const acceptSnapshot=(next:Snapshot)=>{
    const accepted=mergeDirectorySnapshot(latestSnapshot.current,next);
    if(latestSnapshot.current?.workspaceRoot!==accepted.workspaceRoot){
      setAttentionSelection(null);
      attentionFocusRequest.current=null;
    }
    latestSnapshot.current=accepted;
    if(!matchesDirectoryScope(latestDirectoryScope.current,accepted)){
      latestDirectoryScope.current=accepted.directory&&{workspaceRoot:accepted.workspaceRoot,generation:accepted.directory.generation};
    }
    setData(accepted);
    return accepted;
  };
  useEffect(()=>{protocolRecoveries.current=0;},[lifecycle.revision]);
  useEffect(()=>{
    snapshotOrder.current.invalidate();
    if(!lifecycle.active){projectPins.clear();setConnection('error');attention.disconnected();manualRefresh.current=false;setRefreshState('idle');return;}
    let stopped=false,source:EventSource|undefined,streamReady=false,repairTimer:ReturnType<typeof setTimeout>|undefined;
    const controller=new AbortController();
    const finishRefresh=(success:boolean)=>{if(!manualRefresh.current){if(success)setRefreshState(current=>current==='error'?'idle':current);return;}manualRefresh.current=false;setRefreshState(success?'success':'error');};
    const deadline=window.setTimeout(()=>{if(stopped)return;controller.abort();source?.close();projectPins.clear();setConnection('error');attention.disconnected();finishRefresh(false);},10000);
    async function connect(){try{
      const receipt=snapshotOrder.current.beginRefresh();
      const res=await fetch('/api/snapshot',{headers:DIRECTORY_PROFILE_HEADERS,signal:controller.signal});if(!res.ok)throw Error('snapshot');
      const initial:unknown=await res.json();if(!isSnapshotEnvelope(initial))throw Error('snapshot envelope');if(stopped||controller.signal.aborted)return;if(snapshotOrder.current.acceptRefresh(receipt)){const accepted=acceptSnapshot(initial);historyHandoff.receiveScope(accepted.workspaceRoot,accepted.historyVersion,accepted.directory);projectPins.receive(accepted);attention.receive(accepted,false);}
      source=new EventSource(`/api/events?after=${initial.lastSeq}&delta=1&${DIRECTORY_PROFILE_VIEW.query}=${DIRECTORY_PROFILE_VIEW.version}`);
      let baseline:ReturnType<typeof readBaseline>|undefined;
      const receive=(next:Snapshot)=>{
        clearTimeout(deadline);snapshotOrder.current.received();const accepted=acceptSnapshot(next);historyHandoff.receiveScope(accepted.workspaceRoot,accepted.historyVersion,accepted.directory);
        projectPins.receive(accepted);
        attention.receive(accepted,streamReady,true);streamReady=true;setConnection('connected');finishRefresh(true);
      };
      const recover=()=>{
        if(stopped)return;
        stopped=true;source?.close();clearTimeout(deadline);projectPins.clear();setConnection('error');attention.disconnected();finishRefresh(false);if(protocolRecoveries.current<1){protocolRecoveries.current++;repairTimer=setTimeout(()=>setRetry(value=>value+1),750);}
      };
      const listen=(name:string,decode:(data:string)=>Snapshot)=>{
        source!.addEventListener(name,event=>{
          if(stopped)return;
          try{receive(decode((event as MessageEvent).data));}catch{recover();}
        });
      };
      listen('snapshot',data=>{const next:unknown=JSON.parse(data);if(!isSnapshotEnvelope(next))throw Error('snapshot envelope');baseline=undefined;return next;});
      listen('baseline',data=>{baseline=readBaseline(data);return baseline.snapshot;});
      listen('delta',data=>{baseline=applySnapshotDelta(baseline,data);return baseline.snapshot;});
      source.onerror=()=>{if(stopped)return;baseline=undefined;clearTimeout(deadline);streamReady=false;projectPins.clear();setConnection('error');attention.disconnected();finishRefresh(false);};
    }catch{clearTimeout(deadline);if(!stopped){projectPins.clear();setConnection('error');attention.disconnected();finishRefresh(false);}}}
    projectPins.clear();setConnection('connecting');void connect();
    return()=>{stopped=true;snapshotOrder.current.invalidate();clearTimeout(deadline);clearTimeout(repairTimer);controller.abort();source?.close();};
  },[retry,lifecycle.active,lifecycle.revision]);
  useEffect(()=>{const preference=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReduced(preference.matches);preference.addEventListener('change',change);return()=>preference.removeEventListener('change',change);},[]);
  const directory=data?.directory||EMPTY_DIRECTORY,observedSessions=data?.sessions||[];
  const employees=linkedSessionEmployees(observedSessions,directory);
  const displaySessions=profileSessions(observedSessions,directory,employees);
  const overrides=Object.fromEntries(Array.from(employees,([id,employee])=>[id,employee.species]));
  const appearances=useAppearances((data?.sessions||[]).map(s=>s.id),data!==null,overrides);
  const eventDisplay=useMemo(()=>sessionEventDisplay(data?.sessions??[],data?.events??[]),[data?.sessions,data?.events]);
  const projects=data?.projects||[],project=projects.find(p=>p.id===floor),allSessions=displaySessions,sessions=allSessions.filter(s=>(floor==='all'||s.projectId===floor)&&(!query||`${normalizeManualSessionName(s.manualProfile?.name||'')} ${s.manualProfile?.role||''} ${sessionProviderListLabel(s.provider)} ${appearanceNames[appearances.species(s.id)]} ${s.id} ${s.title||''} ${s.summary} ${s.checkout} ${eventDisplay.labels.get(s.id)?.join(' ')||''}`.toLowerCase().includes(query.toLowerCase())));
  const attentionFocus=selectedAttention(attentionSelection,data?.workspaceRoot,attention.saved?.incidents||[],allSessions);
  const attentionPinned=!!attentionSelection&&attentionSelection.workspace===data?.workspaceRoot&&attentionSelection.sessionId===selected;
  const actor=attentionPinned&&!attentionFocus?undefined:sessions.find(s=>s.id===selected)||(attentionPinned?undefined:sessions[0]);
  const actorEmployee=actor&&employees.get(actor.id);
  const listedSessions=filterSessionProviders(sessions,listProvider);
  const workBySession=eventDisplay.latest;
  const work=actor?workBySession.get(actor.id):undefined;
  const observing=connection==='connected'&&data?.observer.status==='watching';
  const now=useObservationClock();
  const activityEvidence=useMemo(()=>sessionActivityEvidence(data?.sessions??[],data?.events??[]),[data?.sessions,data?.events]);
  const activities=sessionActivities(sessions,observing,now,activityEvidence);
  const listIncidents=attention.saved?.incidents;
  const listEvidence=useMemo(()=>sessionListEvidence(listIncidents??[],data?.sessions??[]),[listIncidents,data?.sessions]);
  const storage=storageNotice(data);
  const visible=sceneSessions(sessions,actor?.id||null,view,now);
  const refreshSnapshot=async(confirm:(snapshot:Snapshot)=>boolean,signal?:AbortSignal)=>{
    const receipt=snapshotOrder.current.beginRefresh();
    const response=await fetch('/api/snapshot',{headers:DIRECTORY_PROFILE_HEADERS,signal});
    if(!response.ok)throw new Error('최신 작업 목록을 읽지 못했습니다. 연결을 확인해 주세요.');
    const next:unknown=await response.json();if(!isSnapshotEnvelope(next))throw Error('snapshot envelope');
    if(!confirm(next)||!snapshotOrder.current.acceptRefresh(receipt))return;
    const accepted=acceptSnapshot(next);historyHandoff.receiveScope(accepted.workspaceRoot,accepted.historyVersion,accepted.directory);projectPins.receive(accepted);attention.receive(accepted,false);
    return accepted;
  };
  const refreshBoard=async()=>{await refreshSnapshot(()=>true);};
  const getDirectoryScope=()=>matchesDirectoryScope(latestDirectoryScope.current,data)?latestDirectoryScope.current:undefined;
  const receiveDirectory=(scope:DirectoryScope,next:Directory)=>{
    if(scope!==latestDirectoryScope.current)return;
    const candidate=directoryResponseSnapshot(latestSnapshot.current,scope,next);
    if(!candidate)return;
    historyHandoff.invalidateSourceContext();
    return acceptSnapshot(candidate).directory;
  };
  const receiveRefreshedDirectory=async(scope:DirectoryScope,next:Directory,signal:AbortSignal)=>{
    if(scope!==latestDirectoryScope.current)return;
    if(next.generation===scope.generation)return receiveDirectory(scope,next);
    const confirmed=await refreshSnapshot(snapshot=>scope===latestDirectoryScope.current&&confirmsDirectoryRefresh(scope,next,snapshot),signal);
    return confirmed?.directory;
  };

  const staff=useDirectory(directory,getDirectoryScope,receiveDirectory,receiveRefreshedDirectory);
  const timeline=eventDisplay.desktopTimeline(floor,actor,activityKind);
  const [detailRequest,setDetailRequest]=useState(0);
  const taskNavigation=useRef<SessionTaskContext>({sessions:[],board:undefined,selectedSessionId:null,projectId:'all',mobile});
  taskNavigation.current={sessions:allSessions,board:data?.board,selectedSessionId:actor?.id||null,projectId:floor,mobile};
  const pendingTaskFocus=useRef<(()=>void)|null>(null);
  useEffect(()=>()=>pendingTaskFocus.current?.(),[]);
  const openSessionTask=(target:SessionTaskTarget,trigger:HTMLButtonElement)=>{if(!canOpenSessionTask(target,taskNavigation.current))return false;pendingTaskFocus.current?.();if(mobile)setMobileTab('tasks');pendingTaskFocus.current=queueSessionTaskFocus(target,trigger,()=>taskNavigation.current);return true;};
  const resultNavigation=useRef<SessionResultContext>({...taskNavigation.current,workspace:data?.workspaceRoot});resultNavigation.current={...taskNavigation.current,workspace:data?.workspaceRoot};
  const openSessionResult=(target:SessionResultTarget,trigger:HTMLButtonElement)=>{if(!canOpenSessionResult(target,resultNavigation.current))return false;pendingTaskFocus.current?.();if(mobile)setMobileTab('tasks');pendingTaskFocus.current=queueSessionResultFocus(target,trigger,()=>resultNavigation.current);return true;};
  const selectSession=(id:string)=>{
    if(attentionSelection&&!attentionFocus){
      setAttentionSelection(null);
      attentionFocusRequest.current=null;
    }
    setSelected(id);
  };
  const inspectSession=(id:string)=>{selectSession(id);setInspector(true);setDetailRequest(n=>n+1);};
  useEffect(()=>{if(!detailRequest)return;const panel=document.querySelector<HTMLElement>('.app .inspector #thought-details');panel?.focus({preventScroll:true});panel?.scrollIntoView({block:'nearest',behavior:'instant'});},[detailRequest]);
  const switchFloor=(id:string)=>{setFloor(id);setSelected(null);setQuery('');};
  const openProjectPin=(id:string)=>{if(projectPins.canOpen(id,data||undefined))switchFloor(id);};
  const attentionFocusContext=useRef<AttentionFocusContext>({workspace:'',surface:'desktop',incident:null,retained:[],sessions:[],composing:false});attentionFocusContext.current={workspace:data?.workspaceRoot||'',surface:mobile?'mobile':'desktop',incident:attentionFocus,retained:attention.saved?.incidents||[],sessions:allSessions,composing:navigationComposition.current};
  const openAttention=(incident:AttentionIncident,options?:AttentionOpenOptions)=>{
    if(!data||latestSnapshot.current?.workspaceRoot!==data.workspaceRoot||!incident.sessionId||!incident.projectId)return false;
    const target:AttentionFocusTarget={id:incident.id,sessionId:incident.sessionId,projectId:incident.projectId,kind:incident.kind,workspace:data.workspaceRoot,surface:mobile?'mobile':'desktop'};
    if(!selectedAttention(target,data.workspaceRoot,attention.saved?.incidents||[],allSessions))return false;
    attentionFocusRequest.current=options?.focus==='navigation'?null:{origin:document.activeElement,target};
    setFloor(target.projectId);setQuery('');setSelected(target.sessionId);setInspector(true);setMobileTab('employees');setAttentionSelection(target);return true;
  };
  attention.setOpen(openAttention);
  useEffect(()=>{const request=attentionFocusRequest.current;attentionFocusRequest.current=null;if(!request)return;const result=queueAttentionEvidenceFocus(request.target,request.origin,()=>({...attentionFocusContext.current,composing:navigationComposition.current}));return result.cancel;},[attentionSelection,mobile]);
  const quickScope={workspace:data?.workspaceRoot||'',projectId:floor,officeQuery:query,listProvider},quickContext=useRef<QuickSessionContext>({source:[],listed:[],scope:quickScope,enabled:false,mobile,composing:false,selectedId:null}),pendingQuickFocus=useRef<(()=>void)|null>(null);
  quickContext.current={source:allSessions,listed:listedSessions,scope:quickScope,enabled:observing,mobile,composing:false,selectedId:actor?.id||null};
  useEffect(()=>()=>pendingQuickFocus.current?.(),[]);
  const openQuickSession=(target:QuickSessionTarget,trigger:HTMLButtonElement)=>{pendingQuickFocus.current?.();const result=queueQuickSessionFocus(target,trigger,()=>({...quickContext.current,composing:navigationComposition.current}),()=>{setAttentionSelection(null);setSelected(target.id);if(mobile)setMobileTab('employees');else setInspector(true);});pendingQuickFocus.current=result.cancel;return result.accepted;};
  const projectQuickScope={workspace:data?.workspaceRoot||'',projectId:floor},projectQuickContext=useRef<QuickProjectContext>({source:[],scope:projectQuickScope,enabled:false,mobile,composing:false}),pendingProjectFocus=useRef<(()=>void)|null>(null);
  projectQuickContext.current={source:projects,scope:projectQuickScope,enabled:observing,mobile,composing:false};
  useEffect(()=>()=>pendingProjectFocus.current?.(),[]);
  const openQuickProject=(target:QuickProjectTarget,trigger:HTMLButtonElement,prepare?:()=>void)=>{pendingProjectFocus.current?.();const result=queueQuickProjectFocus(target,trigger,()=>({...projectQuickContext.current,composing:navigationComposition.current}),()=>{switchFloor(target.id);prepare?.();});pendingProjectFocus.current=result.cancel;return result.accepted;};
  const openSessionBookmark=(entry:SessionBookmark)=>{if(!data||!observing||navigationComposition.current||!projectPins.canOpenBookmark(entry,data))return false;const target=bookmarkAvailable(entry,{...data,sessions:allSessions});if(!target)return false;pendingQuickFocus.current?.();pendingTaskFocus.current?.();setFloor(target.projectId);setQuery('');setListProvider('all');setSelected(target.id);setInspector(true);setMobileTab('employees');setAttentionSelection(null);return true;};
  return <><InstallNotice/><Activity mode={mobile?'visible':'hidden'}>{(mobile||mobileVisited)&&<ErrorBoundary label="모바일 관제 화면"><Suspense fallback={<p role="status">모바일 관제 화면을 불러오는 중입니다.</p>}><MobileOffice eventDisplay={eventDisplay} activityKind={activityKind} onActivityKind={setActivityKind} activities={activities} listEvidence={listEvidence} now={now} displayPreference={mobileDisplayPreference} lightView={view} onLightView={setView} onSessionBookmarkOpen={openSessionBookmark} onQuickProjectOpen={openQuickProject} listProvider={listProvider} onListProvider={setListProvider} navigationComposition={navigationComposition} navigationActive={mobile} projectPins={projectPins} onProjectPinOpen={openProjectPin} onResultOpen={openSessionResult} onTaskOpen={openSessionTask} onQuickSessionOpen={openQuickSession} historyHandoff={historyHandoff} staff={staff} employees={employees} attention={attention} attentionFocus={attentionFocus} onAttentionOpen={openAttention} data={data?{...data,sessions:allSessions}:null} sessions={sessions} connection={connection} observing={observing} floor={floor} query={query} selectedSession={actor} species={appearances.species} setSpecies={appearances.setSpecies} appearanceError={appearances.saveError} reduced={reduced} onReduced={setReduced} onProject={switchFloor} onQuery={setQuery} onSelect={id=>{selectSession(id);if(!sessions.some(s=>s.id===id))setQuery('');}} onRetry={refreshConnection} refreshState={refreshState} onBoardChange={refreshBoard} sceneRecovery={sceneRecovery} tab={mobileTab} onTab={setMobileTab}/></Suspense></ErrorBoundary>}</Activity><Activity mode={mobile?'hidden':'visible'}>{(!mobile||desktopVisited)&&<div className={`app ${inspector?'':'inspector-hidden'}`}>
    <header className="topbar"><a className="brand" href="/" aria-label="DevSpace Office 홈"><span className="brand-mark"><Building2 size={20}/></span><strong>DevSpace <span>Office</span></strong></a><a href="/demo.html">합성 시연</a><div className="breadcrumb"><span>작업 공간</span><ChevronRight size={14}/><b>{project?.name||'전체 관제'}</b></div><div className={`connection ${connection}`}><span className="signal"/>{connection==='connected'?'관찰기 연결됨':connection==='error'?'연결 확인 중':'연결 중'}</div><button className="icon-button" aria-label={inspector?'상세 패널 접기':'상세 패널 열기'} onClick={()=>setInspector(!inspector)}>{inspector?<PanelRightClose size={18}/>:<PanelRightOpen size={18}/>}</button></header>
    <nav className="sidebar" aria-label="프로젝트 층"><div className="workspace"><Layers3 size={19}/><div><strong>DevSpace</strong><span>F:\DevSpace</span></div></div><button data-navigation-target={floor==='all'?'project':undefined} className={`nav-item ${floor==='all'?'selected':''}`} onClick={()=>switchFloor('all')}><Building2 size={17}/><span>전체 관제</span><span className="nav-count">{projects.length}</span></button><div className="nav-heading">프로젝트</div>{projects.map(p=><button data-project-id={p.id} data-navigation-target={floor===p.id?'project':undefined} key={p.id} className={`nav-item floor-item ${floor===p.id?'selected':''}`} onClick={()=>switchFloor(p.id)}><span className="floor-number">{p.floor}F</span><span>{p.name}<small>{p.id==='nest'?'첫 연결 대상':p.id==='loop'?'다음 연결 대상':'관제 앱 개발'}</small></span><span className={`project-dot ${allSessions.some(s=>s.projectId===p.id&&fresh(s))?'recent':''}`}/></button>)}<div className="nav-note"><ShieldCheck size={17}/><p>활동 관찰 · 수동 작업 보드<br/><span>원래 에이전트 작업은<br/>독립적으로 계속됩니다.</span></p></div><div className="sidebar-bottom"><span className="tiny-dot"/> 로컬 작업 공간<span>v0.1</span></div></nav>
    <main className="main"><div className="page-heading"><div><h1>{project?`${project.name} 사무실`:'전체 관제'}</h1><p>{project?'세션의 활동을 공간으로 살펴보세요.':'프로젝트마다 이어지는 작업을 한곳에서.'}</p></div><span className="observer-tag"><Radio size={14}/> 기록 기반 관찰</span></div>
      <SessionActivityStrip sessions={sessions} activities={activities} selected={actor?.id||null} onSelect={inspectSession} species={appearances.species}/>
      <ErrorBoundary label="확인 필요 패널"><AttentionPanel controller={attention} onOpen={openAttention} sessions={allSessions} selectedIncidentId={attentionFocus?.id}/></ErrorBoundary>
      <ErrorBoundary label="인수인계 기록"><HistoryHandoff controller={historyHandoff} projects={projects} sessions={allSessions}/></ErrorBoundary>

      <HookStatus state={data?.observer.hooks}/>

      <ErrorBoundary label="직원 패널"><StaffPanel controller={staff} projects={projects} sessions={observedSessions}/></ErrorBoundary>
      {connection==='error'&&<div className="error-banner" role="alert"><WifiOff size={18}/><span>관찰기 연결을 확인하고 있습니다. 마지막 수신 화면을 유지합니다.</span><button onClick={refreshConnection}>다시 연결</button></div>}
      <ErrorBoundary label="관찰기 상태 패널"><ObserverHealthPanel snapshot={data}/></ErrorBoundary>
      <OrcaSessionsPanel/>
      {!!data?.observer.parseErrors&&<p className="scope-note" role="status">기록 처리 오류 {data.observer.parseErrors}건으로 일부 기록을 건너뛰었습니다. 활동 근거가 누락될 수 있습니다.</p>}
      {data?.observer.work?.status==='error'&&<div className="error-banner" role="alert">{data.observer.work.error}</div>}
      {data?.observer.work?.stale?<p className="scope-note" role="status">Work 목록을 갱신하지 못해 마지막 정상 목록을 표시합니다. 마지막 확인: {date(data.observer.work.lastSuccessAt!)} · 현재 목록과 다를 수 있습니다.</p>:data?.observer.work?.status==='unavailable'&&<p className="scope-note">Work 대화 목록이 아직 이 PC에 저장되지 않았습니다.</p>}
      {data?.observer.status==='error'&&<div className="error-banner" role="alert">{data.observer.error}</div>}
      {storage?.level==='alert'&&<div className="error-banner" role="alert">{storage.text}</div>}{storage?.level==='status'&&<p className="scope-note" role="status">{storage.text}</p>}
      <CommandPalette active={!mobile} enabled={observing} composition={navigationComposition} projects={projects} source={allSessions} listed={listedSessions} scope={quickScope} onProject={openQuickProject} onSession={openQuickSession}/><NavigationHelp active={!mobile} surface="desktop" composition={navigationComposition}/><ProjectQuickFind source={projects} scope={projectQuickScope} enabled={!mobile&&observing} onOpen={openQuickProject}/><SessionQuickFind source={allSessions} listed={listedSessions} scope={quickScope} enabled={!mobile&&observing} onOpen={openQuickSession}/><ProjectPins state={projectPins.state} snapshot={data?{...data,sessions:allSessions}:undefined} onToggle={id=>projectPins.toggle(id,data||undefined)} onOpen={openProjectPin} controller={projectPins} onOpenBookmark={openSessionBookmark}/>{floor==='all'?<section className="overview" aria-label="프로젝트 연결 현황"><div className="section-heading"><h2>프로젝트 현황</h2><span>연결 순서 · Nest → Loop</span></div>{projects.map(p=>{const list=allSessions.filter(s=>s.projectId===p.id),recent=list.filter(fresh).length;return <button className="project-row" onClick={()=>switchFloor(p.id)} key={p.id}><span className="project-initial" style={{background:p.color}}>{p.floor}F</span><div className="project-title"><strong>{p.name}</strong><span>{p.root.replaceAll('\\','/')}</span></div><div className="project-state"><span className={recent?'state-pill recent':'state-pill'}>{recent?'최근 활동 수신':list.some(s=>s.provider!=='work')?'과거 기록 연결':list.length?'대화 목록 연결':'기록 대기'}</span><small>{list.length}개 세션{!p.exists?' · 경로 확인 필요':''}</small></div><ArrowUpRight size={19}/></button>})}<p className="scope-note">등록한 프로젝트와 연결된 worktree만 묶어 봅니다. 백업·증거 폴더는 자동 등록하지 않습니다.</p></section>:null}
      <ProjectWorkbench composition={navigationComposition} source={allSessions} listed={listedSessions} onSelect={(row,trigger)=>{const target=searchQuickSessions(allSessions,[row],quickScope,'').rows[0];if(target)openQuickSession(target,trigger);}}/><section className="office-section"><div className="section-heading"><h2>{floor==='all'?'DevSpace 사무실':'활동 공간'}</h2><label className="motion-toggle"><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> 움직임 줄이기</label></div><div className="office-views" role="group" aria-label="공간 보기">{Object.entries(officeViewLabels).map(([value,label])=><button key={value} aria-pressed={view===value} onClick={()=>setView(value as OfficeView)}>{label}</button>)}</div><label className="room-focus-control">방 확대<select aria-label="확대할 방" value={isRoomView(view)?view:''} onChange={e=>setView((e.target.value||'all') as OfficeView)}><option value="">전체 층</option>{roomDefinitions.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><div className="office-stage"><div className="scene-label"><span className="tiny-dot"/>{floor==='all'?'프로젝트를 선택해 층별로 볼 수 있습니다':`${project?.floor}F · ${project?.name}`}<span>캐릭터 {visible.length}개 · 관측 세션 {sessions.length}개</span></div><div className="office-presentation" role="group" aria-label="사무실·목록 전환"><button type="button" aria-pressed={displayPreference.value.mode==='full'} onClick={()=>displayPreference.changeMode('full')}>사무실</button><button type="button" aria-pressed={displayPreference.value.mode==='light'} onClick={()=>displayPreference.changeMode('light')}>목록</button></div><DisplayControls preference={displayPreference}/><ErrorBoundary label="사무실 화면">{displayPreference.value.mode!=='full'?<LightOffice sessions={sessions} activities={activities} evidence={listEvidence} selected={actor?.id||null} observing={observing} view={view} onSelect={inspectSession} onRoom={setView} widget={displayPreference.value.mode==='widget'}/>:<Office sessions={sessions} activities={activities} now={now} selected={actor?.id||null} onSelect={inspectSession} reduced={reduced||displayPreference.value.powerSave} view={view} observing={observing} appearanceRegistry={appearances.registry}/>}</ErrorBoundary>{!sessions.length&&<div className="empty-office"><Layers3 size={27}/><strong>{data?'관측된 세션이 없습니다':'로컬 기록을 확인하고 있습니다'}</strong><p>{data?'등록된 프로젝트에서 Codex 또는 Claude Code를 사용하면 활동을 관찰합니다.':'첫 연결에는 잠시 시간이 걸릴 수 있습니다.'}</p></div>}<div className="scene-footer" role="group" aria-label="사원 상태 표시등 안내"><strong>사원 옆 동그라미</strong><ul className="status-legend"><li><span className="legend-dot" aria-hidden="true"/>초록 · 최근 활동 중</li><li><span className="legend-dot failed" aria-hidden="true"/>빨강 · 마지막 작업 실패</li><li><span className="legend-dot history" aria-hidden="true"/>회색 · 대기·활동 미확인</li></ul><p>선택 세션과 최근 활동 세션을 표시해요</p></div></div><RoomGuide view={view} meetingCount={(data?.board?.collaborations||[]).filter(c=>(floor==='all'||c.projectId===floor)&&c.state!=='closed').length}/><p className="scope-note">서버실은 캐릭터 최대 6개, 다른 방은 최대 4개, 전체 최대 24개를 표시합니다. 선택한 세션을 우선 포함하고 나머지는 목록에서 확인합니다. 이동은 관측된 활동의 위치 표현이며 실제 작업 실행·출석을 뜻하지 않습니다.</p><p className="scope-note">점 세 개 말풍선은 도구 사이의 요청 처리 구간입니다. 말풍선을 누르면 관측된 활동 상세를 볼 수 있습니다. 제공된 추론 요약과 공개 진행 설명을 표시합니다. 비공개 분석은 읽지 않습니다. 활동이 오래 끊기면 ‘활동 확인 대기’로 표시합니다.</p><p className="scope-note">공간은 작업 목적, 동작은 관측된 도구 활동을 나타냅니다. 수동 지정은 실행·참석 확인이 아닙니다.</p></section>
      <section className="sessions-section">{sessions.some(s=>s.provider==='work')&&<p className="scope-note">ChatGPT Work는 데스크톱 앱에 저장된 대화 목록을 표시합니다. 실행 상태와 도구 활동은 아직 확인할 수 없습니다.</p>}<div className="section-heading"><h2>관측 세션 <span className="count">{sessions.length}</span></h2><label className="search"><Search size={15}/><input data-navigation-target="session-search" aria-label="세션 검색" placeholder="세션·작업 경로 검색" value={query} onChange={e=>setQuery(e.target.value)}/></label></div><SessionProviderFilterControl value={listProvider} onChange={setListProvider} total={sessions.length} matched={listedSessions.length} detailOutside={!!actor&&!listedSessions.some(s=>s.id===actor.id)}/><div className="session-list">{listedSessions.map(s=><button key={s.id} data-species={appearances.species(s.id)} className={`session-row ${s.id===actor?.id?'chosen':''}`} onClick={()=>inspectSession(s.id)} aria-pressed={s.id===actor?.id}><span className={`avatar ${s.lastOutcome==='failed'?'failed':''}`}>{s.parentSessionId?<ArrowDownLeft size={18}/>:<ActivityIcon size={18}/>}</span><span className="session-main"><strong>{s.manualProfile?sessionLabel(s):<>{s.title&&`${s.title} · `}{sessionProviderListLabel(s.provider)}</>} · {projects.find(p=>p.id===s.projectId)?.name} · {s.parentSessionId?'부모 ID 기록 있음':'세션'}{!s.manualProfile&&' '+s.id.slice(-4)}</strong>{s.manualProfile&&<span style={{overflowWrap:'anywhere'}}>{sessionReference(s,listedSessions)}</span>}<span>{s.provider==='work'?'대화 메타데이터':activityLabels[s.activity]}<i>·</i><SessionActivityStatus state={activities.get(s)!}/><i>·</i>외형 {appearanceNames[appearances.species(s.id)]}</span>{s.stage&&<span className="stage-preview">{stageLabels[s.stage.stage]} · {s.stage.source==='manual'?'수동 지정':'명령 근거 · 마지막 관측'}</span>}{workBySession.get(s.id)?.detail&&<span className="work-preview">{workBySession.get(s.id)!.detail!.label}</span>}</span><span className="session-time">{date(s.lastEventAt)}</span><ChevronRight size={15}/></button>)}{data&&!listedSessions.length&&<p className="empty-list">{listProvider!=='all'?'현재 목록 공급자 조건에 맞는 세션이 없습니다.':query?'검색 결과가 없습니다.':'아직 표시할 기록이 없습니다. 시연 캐릭터는 생성하지 않습니다.'}</p>}</div></section>
      {data&&<ErrorBoundary label="작업 보드"><TaskBoard navigationComposition={navigationComposition} workspaceScope={data.workspaceRoot||''} board={data.board} projects={projects} sessions={allSessions} projectId={floor} onChange={refreshBoard} onSelect={id=>{selectSession(id);setQuery('');}}/></ErrorBoundary>}
      <footer className="main-footer"><span>{data?.observer.lastPollAt?`마지막 수집 확인 ${time(data.observer.lastPollAt)}`:'연결 준비 중'}</span><span>화면 표시를 위한 추가 모델 호출 없음</span></footer>
    </main>
    {inspector&&<aside className="inspector" tabIndex={-1} aria-label="선택 세션 상세" data-quick-session-detail data-session-id={actor?.id}><div className="inspector-heading"><h2>세션 상세</h2><Link2 size={16}/></div>{actor?<><div className="identity"><span className="identity-avatar"><ActivityIcon size={26}/></span><h3>{sessionLabel(actor)}</h3><span className="state-pill"><SessionActivityStatus state={activities.get(actor)!}/></span></div>{actorEmployee&&<SessionStaffProfile employee={actorEmployee} session={actor}/>}{attentionFocus?.sessionId===actor.id&&<AttentionEvidence incident={attentionFocus}/>}<SessionWorkbench key={sessionProvider(actor.provider)+': '+actor.projectId+': '+actor.id} session={actor} sessions={allSessions} visibleSessions={sessions} projects={projects} events={data?.events||[]} board={data?.board} workspace={data?.workspaceRoot} support={data?.observer.support} observing={observing} history={historyHandoff} active={!mobile&&connection==='connected'} mobile={false} composition={navigationComposition} onSelect={inspectSession} onTaskOpen={openSessionTask} onResultOpen={openSessionResult}/><dl className="session-facts"><div><dt><label htmlFor="employee-appearance">직원 외형</label></dt><dd><select id="employee-appearance" aria-label="직원 외형" disabled={!!actor.manualProfile} value={appearances.species(actor.id)} onChange={e=>appearances.setSpecies(actor.id,e.target.value as Species)}>{allSpecies.map(s=><option key={s} value={s}>{appearanceNames[s]}</option>)}</select><small>{actor.manualProfile?'공유 직원 외형 · 프로필에서 수정':'표시용 · 이 브라우저에 저장'}</small>{appearances.saveError&&<small role="status">현재 저장할 수 없어 이번 화면에서만 적용합니다.</small>}</dd></div><div><dt>{actor.provider==='work'?'관측 범위':'마지막 활동'}</dt><dd>{actor.provider==='work'?'대화 목록만 확인':activityLabels[actor.activity]}</dd></div><div><dt>{actor.provider==='work'?'대화 갱신 시각':'마지막 기록'}</dt><dd>{date(actor.lastEventAt)}</dd></div><SessionProviderDetails provider={actor.provider} version={actor.version}/></dl>{actor.stage&&<section className="recent-work"><h3>작업 목적 · {stageLabels[actor.stage.stage]}</h3><p className="board-caption">{actor.stage.source==='manual'?'작업 카드에서 수동 지정 · 실행 상태와 별도':'명령에서 확인한 마지막 작업 목적 · 결과는 활동 근거에서 확인'}</p><time>{date(actor.stage.occurredAt)}</time></section>}<section className="recent-work" aria-label="최근 확인 작업"><h3>최근 확인 작업</h3>{work?.detail?<><WorkDetails detail={work.detail}/><time dateTime={work.occurredAt}>{date(work.occurredAt)} · 최근 기록 기준</time></>:<p className="work-unavailable">{actor.provider==='work'?'Work 대화 목록에는 도구 실행·파일 작업 정보가 없습니다. 갱신 시각만으로 실행 중이나 완료를 판단하지 않습니다.':'이 세션의 최근 기록에는 작업 대상 정보가 없어요.'}</p>}</section><details className="technical"><summary>경로와 세션 식별자</summary><p>작업 경로</p><code>{actor.checkout||'작업 경로 미제공 · 프로젝트 ID로 연결'}</code><p>세션 ID</p><code>{actor.id}</code>{actor.parentSessionId&&<><p>부모 세션</p><code>{actor.parentSessionId}</code></>}</details>{actor.historyLimited&&<p className="history-note">큰 기록 파일의 최근 구간을 읽었습니다. 앞선 활동이나 부모 관계 일부가 없을 수 있습니다.</p>}<div className="activity-heading"><Clock3 size={15}/><h3>활동 근거</h3></div>
      <ActivityKindFilter value={activityKind} onChange={setActivityKind} counts={timeline}/>
      <ol key={activityKind} className="timeline">{timeline.rows.map(e=><li key={e.seq}><span className={`timeline-mark ${e.outcome==='failed'?'failure':''}`}/><div><strong>{e.summary}</strong>{e.detail&&<WorkDetails detail={e.detail}/>}<span>{time(e.occurredAt)} · {e.evidence.historical?'기록 복원':'새 기록 수신'}</span><details><summary>근거 위치</summary><code>{e.evidence.file}<br/>byte {e.evidence.lineOffset}</code><span>{e.kind}{e.outcome?` · ${e.outcome}`:''}</span></details></div></li>)}</ol></>:<div className="inspector-empty"><Search size={28}/><h3>세션을 선택하세요</h3><p>실제 활동과 작업 경로,<br/>관측 근거를 이곳에서 확인합니다.</p></div>}<div className="evidence-note"><ShieldCheck size={16}/><p>기록의 침묵은 완료를 뜻하지 않습니다. 응답 반환과 업무 검증 완료를 구분합니다.</p></div></aside>}
  </div>}</Activity></>;
}
