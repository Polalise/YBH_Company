import {attentionProjectOptions} from './attention-project-filter.ts';
import {AttentionSummary} from './AttentionSummary.tsx';
import {attentionNavigation,canOpenAttention} from './attention-navigation.ts';
import type {Session} from '../shared/contracts.ts';
import {PERMISSION_SUMMARY} from './permission-attention.ts';
import {useState,useRef,type KeyboardEvent} from 'react';
import {attentionShortcutDirection,type AttentionOpenOptions} from './attention-shortcuts.ts';
import {Bell,ChevronRight,Check,WifiOff} from 'lucide-react';
import {attentionKinds,attentionLabels,type AttentionIncident,type AttentionKind} from './attention-state.ts';
import type {AttentionController} from './use-attention.ts';
import './attention.css';

const time=(at:string)=>new Date(at).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
export function AttentionPanel({controller,onOpen,sessions,selectedIncidentId,mobile=false}:{controller:AttentionController;onOpen:(incident:AttentionIncident,options?:AttentionOpenOptions)=>boolean;sessions:readonly Session[];selectedIncidentId?:string;mobile?:boolean}){
  const [projectScope,setProjectScope]=useState('all'),[kind,setKind]=useState<AttentionKind|'all'>('all'),[showConfirmed,setShowConfirmed]=useState(false),[expanded,setExpanded]=useState(false),[listOpen,setListOpen]=useState(false);
  const listId=mobile?'mobile-attention-list':'desktop-attention-list';
  const saved=controller.saved,items=saved?.incidents||[],unread=items.filter(i=>!i.acknowledged).length;
  const navigation=attentionNavigation(items,sessions,kind,showConfirmed,selectedIncidentId,projectScope),filtered=navigation.filtered,projectOptions=attentionProjectOptions(items);
  const rows=expanded?filtered:filtered.slice(0,5),composing=useRef(false),shortcutHelp=listId+'-shortcuts';
  const handleShortcut=(event:KeyboardEvent<HTMLButtonElement>)=>{
    const button=event.currentTarget,blocked=!!button.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"],[inert]')||[...document.querySelectorAll('dialog[open],[role="dialog"],[role="alertdialog"],[aria-modal="true"]')].some(el=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden');
    const direction=attentionShortcutDirection({key:event.key,ctrlKey:event.ctrlKey,altKey:event.altKey,metaKey:event.metaKey,shiftKey:event.shiftKey,altGraph:event.getModifierState('AltGraph'),isComposing:event.nativeEvent.isComposing,legacyKeyCode:event.nativeEvent.keyCode,repeat:event.repeat,defaultPrevented:event.defaultPrevented},{focusedButton:event.target===button&&document.activeElement===button&&button.isConnected&&button.getClientRects().length>0&&!document.hidden,blockedSurface:blocked,composing:composing.current,listOpen,hasTargets:navigation.eligible.length>0});
    const incident=direction==='next'?navigation.next:direction==='previous'?navigation.previous:undefined;
    if(incident&&onOpen(incident,{focus:'navigation'}))event.preventDefault();
  };
  const shortcutProps={'aria-keyshortcuts':'n p','aria-describedby':shortcutHelp,onKeyDown:handleShortcut,onCompositionStart:()=>{composing.current=true;},onCompositionEnd:()=>{composing.current=false;},onBlur:()=>{composing.current=false;}};
  return <section className={`attention-panel${mobile?' attention-mobile':''}`} data-navigation-target="attention" tabIndex={-1} aria-label="주의 사건 목록">
    <div className="attention-heading"><div><Bell size={18} aria-hidden="true"/><h2>확인이 필요한 사건 <span>{unread}</span></h2></div><button type="button" aria-expanded={listOpen} aria-controls={listId} onClick={()=>setListOpen(!listOpen)}>{listOpen?'사건 목록 접기':'사건 목록 열기'}</button><details><summary>알림 설정</summary><div className="attention-settings">
      <p>선택한 종류만 화면이 보이는 동안 알립니다. 기본값은 모두 꺼짐입니다. 브라우저 알림 권한은 에이전트 실행 승인과 별개입니다.</p>
      <p role="status">{controller.permission==='granted'?'브라우저 알림 허용됨':controller.permission==='denied'?'알림 권한이 거절되었습니다. 브라우저 사이트 설정에서 바꿀 수 있습니다.':controller.permission==='unsupported'?'브라우저 알림 미지원 · 목록은 사용할 수 있습니다.':'브라우저 알림을 사용하려면 권한을 허용하세요.'}</p>
      {controller.permission==='default'&&<button type="button" onClick={()=>void controller.requestPermission()}>브라우저 알림 허용</button>}
      {saved?<fieldset><legend>사건별 알림 선택</legend><div className="attention-setting-row attention-setting-head"><span>종류</span><span>브라우저</span><span>소리</span></div>{attentionKinds.map(value=><div className="attention-setting-row" key={value}><span>{attentionLabels[value]}</span><label><input type="checkbox" aria-label={`${attentionLabels[value]} 브라우저 알림`} checked={saved.preferences[value].browser} disabled={controller.permission!=='granted'&&!saved.preferences[value].browser} onChange={e=>void controller.setPreference(value,'browser',e.target.checked)}/><span className="attention-sr">브라우저</span></label><label><input type="checkbox" aria-label={`${attentionLabels[value]} 소리`} checked={saved.preferences[value].sound} onChange={e=>void controller.setPreference(value,'sound',e.target.checked)}/><span className="attention-sr">소리</span></label></div>)}</fieldset>:<p>관찰기에 연결하면 종류별 알림을 선택할 수 있습니다.</p>}
      {!!saved&&attentionKinds.some(value=>saved.preferences[value].sound)&&<><button type="button" onClick={()=>void controller.prepareSound()}>소리 다시 준비</button><p>{controller.soundReady?'소리 준비됨':'새로 연 화면에서는 소리를 다시 준비해 주세요.'}</p></>}
      <p>원격 push는 제공하지 않습니다. 알림은 에이전트에 답변하거나 작업을 실행하지 않습니다.</p>
    </div></details></div>
    <p className="attention-caption">전체 프로젝트 · 최근 200건 · 확인 여부와 설정은 이 브라우저에 저장됩니다.</p>
    <AttentionSummary items={saved?.incidents}/>
    {controller.storageError&&<p className="attention-warning" role="status">브라우저에 저장할 수 없어 이번 화면에서만 유지됩니다.</p>}
    {controller.deliveryError&&<p className="attention-warning" role="status">{controller.deliveryError}</p>}
    <div id={listId} hidden={!listOpen}>
    <div className="attention-filters"><label className="attention-project-filter">프로젝트 범위<select aria-label="주의 사건 프로젝트 범위" value={projectScope} onChange={e=>setProjectScope(e.target.value)}><option value="all">전체 프로젝트·연결</option><option value="connection">관찰기 연결 사건만</option>{projectOptions.map(option=><option key={option.value} value={option.value}>프로젝트 · {option.label}</option>)}{projectScope.startsWith('project:')&&!projectOptions.some(option=>option.value===projectScope)&&<option value={projectScope}>선택 프로젝트 · 보관 사건 없음</option>}</select></label><label>사건 종류<select aria-label="사건 종류" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="all">전체</option>{attentionKinds.map(value=><option key={value} value={value}>{attentionLabels[value]}</option>)}</select></label><label><input type="checkbox" checked={showConfirmed} onChange={e=>setShowConfirmed(e.target.checked)}/>확인한 사건 포함</label></div>
    <p className="attention-caption">프로젝트 식별자로 구분합니다. 이 목록과 이전/다음 이동만 좁히며 전체 요약·알림 설정·확인 상태는 바꾸지 않습니다.</p><p className="attention-count" role="status">전체 미확인 {unread}건 · 현재 조건 {filtered.length}건</p>
    <div className="attention-navigation" role="group" aria-label="현재 조건의 주의 사건 이동"><button type="button" {...shortcutProps} aria-disabled={!navigation.previous} onClick={()=>{if(navigation.previous)onOpen(navigation.previous);}}>이전 사건</button><button type="button" {...shortcutProps} aria-disabled={!navigation.next} onClick={()=>{if(navigation.next)onOpen(navigation.next);}}>다음 사건</button><p role="status">이동 가능 {navigation.eligible.length}건 · {navigation.position>=0?`현재 ${navigation.position+1}/${navigation.eligible.length}`:selectedIncidentId?'선택한 사건은 현재 이동 범위 밖입니다.':'미선택'}</p><small id={shortcutHelp}>이전/다음 버튼에 초점이 있을 때만 N 다음 · P 이전. N/P는 버튼 초점을 유지하고 Enter/Space는 근거를 엽니다. 입력·IME·수정 키 중에는 작동하지 않습니다.</small><small>현재 조건의 보관 목록 순서로 순환합니다. 최근5건 밖도 포함하며 연결 상태·모호한 참조는 이동하지 않습니다.</small></div>
    {rows.length?<ol className="attention-list">{rows.map(incident=><li key={incident.id} data-incident-kind={incident.kind} data-acknowledged={incident.acknowledged} aria-current={incident.id===selectedIncidentId?'true':undefined}>
      <div className="attention-item-main"><strong>{attentionLabels[incident.kind]}</strong><time dateTime={incident.at}>{time(incident.at)}</time><p>{incident.projectName}{incident.sessionName?` · ${incident.sessionName}`:''}</p>
      {incident.past&&<small>{incident.kind==='permission'?'초기·재생·과거 또는 수신 상태 미확인 · 알림 제외':'과거 기록 · 알림 제외'}</small>}{incident.kind==='permission'&&<small>{PERMISSION_SUMMARY} · 원래 에이전트에서 확인하세요.</small>}{incident.kind==='input'&&<small>입력 요청 관측 · 승인/질문 종류 구분 불가 · 원래 에이전트에서 응답하세요.</small>}
      {incident.evidence?<details><summary>사건 근거</summary><p>{incident.evidence.summary}</p><code>{incident.evidence.source} · {incident.evidence.file} · byte {incident.evidence.lineOffset}</code></details>:<small><WifiOff size={13} aria-hidden="true"/> 이 화면에서 관측한 관찰기 연결 변경 · 실행 상태와 별도</small>}</div>
      <div className="attention-actions">{incident.sessionId&&(navigation.eligible.some(i=>i.id===incident.id)&&canOpenAttention(incident,sessions)?<button type="button" onClick={()=>onOpen(incident)}>세션·근거 보기<ChevronRight size={14}/></button>:<small>현재 세션 참조 미확인 · 사건 근거에서 확인</small>)}<button type="button" aria-pressed={incident.acknowledged} onClick={()=>controller.acknowledge(incident.id,!incident.acknowledged)}><Check size={14}/>{incident.acknowledged?'미확인으로 되돌리기':'확인 처리'}</button></div>
    </li>)}</ol>:<p className="attention-empty">{saved?'현재 조건에 해당하는 사건이 없습니다.':'관찰기에 연결하면 확인 가능한 사건을 모아 표시합니다.'}</p>}
    {filtered.length>5&&<button className="attention-more" type="button" onClick={()=>setExpanded(!expanded)}>{expanded?'최근 5건만 보기':`목록 펼치기 · ${filtered.length}건`}</button>}
    <p className="attention-caption">초기·재연결 기록은 알림을 울리지 않습니다. 확인 처리는 실제 실패·입력 대기·권한 요청에 답하거나 실행하지 않습니다. 수집 범위 밖 기록은 포함되지 않을 수 있습니다.</p>
    </div>
  </section>;
}
export function AttentionEvidence({incident}:{incident:AttentionIncident}){
  return <section className="attention-evidence" data-attention-incident={incident.id} data-attention-session={incident.sessionId} aria-label="선택한 사건 근거" tabIndex={-1}><h3>{attentionLabels[incident.kind]} · 선택한 사건 근거</h3><p>{time(incident.at)} · {incident.past?'과거 기록':'화면 수신 중 관측'}</p>{incident.evidence&&<><p>{incident.evidence.summary}</p><code>{incident.evidence.source} · {incident.evidence.file} · byte {incident.evidence.lineOffset}</code></>}<p>{incident.kind==='permission'?PERMISSION_SUMMARY+' · 확인 처리는 요청에 응답하지 않습니다.':'확인 처리는 실행 상태와 별도입니다.'}</p></section>;
}
