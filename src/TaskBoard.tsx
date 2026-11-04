import {TaskQuickFind} from './TaskQuickFind.tsx';
import type {QuickTaskContext} from './task-quick-find.ts';
import {taskDraftScope,taskDraftWorkspace} from './task-draft-scope.ts';
import {HandoffHistory} from './HandoffHistory.tsx';
import {manualReviewArtifact} from './manual-review-artifact.ts';
import {ManualReviewArtifactStatus} from './ManualReviewArtifactStatus.tsx';
import {TaskDependencyPreview} from './TaskDependencyPreview.tsx';
import {MeetingPanel} from './MeetingPanel.tsx';
import {ExecutionPanel} from './ExecutionPanel.tsx';
import { useRef,useState } from 'react';
import {PullRequestStatus} from './PullRequestStatus.tsx';
import type { FormEvent } from 'react';
import type { Collaboration,OfficeBoard,OfficeTask,Project,Session } from '../shared/contracts.ts';
import { handoffLabels,stageLabels,studioSeatLabels,taskStateLabels } from '../shared/contracts.ts';
import { BOARD_NETWORK_ERROR,receiveBoardMutation,boardErrorMessage,boardMutationBody,linkUpdatePayload } from './board-api.ts';

const empty:OfficeBoard={tasks:[],collaborations:[],revision:0};
// Deletes cannot be undone, so each one asks first; cancelling sends nothing.
const TASK_DELETE_CONFIRM='이 작업 카드를 삭제할까요? 삭제한 작업은 되돌릴 수 없습니다.';
const LINK_DELETE_CONFIRM='이 검토 연결을 삭제할까요? 연결의 수동 인계 이력도 함께 지워지며 되돌릴 수 없습니다.';
const sessionName=(s:Session)=>`${s.provider==='work'?'Work':s.provider==='claude'?'Claude':'Codex'} · ${s.title||s.id.slice(-4)}`;
function LinkEditor({link,latest,busy,onSave,onPin,onDiscard,onDelete}:{link:Collaboration;latest?:Collaboration;busy:boolean;onSave:(data:unknown)=>Promise<OfficeBoard|false>;onPin:(link:Collaboration)=>void;onDiscard:()=>void;onDelete:()=>void}){
  const [opened,setOpened]=useState(link),[state,setState]=useState(link.state),[note,setNote]=useState(link.note);
  const conflict=!latest||latest.revision!==opened.revision;
  const reset=(current:Collaboration)=>{setOpened(current);setState(current.state);setNote(current.note);onDiscard();};
  async function submit(event:FormEvent){event.preventDefault();if(conflict)return;const board=await onSave(linkUpdatePayload(opened,state,note));const saved=board&&board.collaborations.find(c=>c.id===opened.id);if(saved)reset(saved);}
  return <form onSubmit={event=>void submit(event)} aria-label="검토 연결 편집">
    {conflict&&<div className="error-banner" role="alert"><span>{latest?'다른 창에서 검토 연결을 변경했습니다. 작성 중인 입력은 유지됩니다.':'다른 창에서 검토 연결을 삭제했습니다. 작성 중인 입력은 유지됩니다.'}</span>{latest?<button type="button" disabled={busy} onClick={()=>reset(latest)}>내 입력을 버리고 최신 검토 내용 열기</button>:<button type="button" disabled={busy} onClick={onDiscard}>입력 버리고 닫기</button>}</div>}
    <fieldset disabled={busy}><label>인계 상태<select name="state" value={state} onChange={event=>{onPin(opened);setState(event.target.value as Collaboration['state']);}}>{Object.entries(handoffLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>직접 확인한 근거 메모<textarea name="note" rows={2} maxLength={3000} value={note} onChange={event=>{onPin(opened);setNote(event.target.value);}}/></label><div className="form-actions"><button type="submit" className="board-button" disabled={conflict}>상태 기록</button><button type="button" className="board-link" disabled={!latest} onClick={onDelete}>연결 삭제</button></div></fieldset>
  </form>;
}
export function TaskBoard({board=empty,projects,sessions,projectId,onChange,onSelect,idPrefix='',workspaceScope,navigationComposition}:{navigationComposition?:{readonly current:boolean};workspaceScope?:string;board?:OfficeBoard;projects:Project[];sessions:Session[];projectId:string;idPrefix?:string;onChange:()=>Promise<void>;onSelect:(id:string)=>void}){
  // Keep the version opened by this user separate from live SSE updates.
  const [editing,setEditor]=useState<OfficeTask|null>(null),[creating,setCreating]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[project,setProject]=useState(projects[0]?.id||'');
  const workspaceKey=taskDraftWorkspace(workspaceScope),[draftWorkspace,setDraftWorkspace]=useState(workspaceKey),currentWorkspace=useRef(workspaceKey);currentWorkspace.current=workspaceKey;
  const creationRevisions=useRef(new WeakMap<HTMLFormElement,number>());
  const tasks=board.tasks.filter(t=>projectId==='all'||t.projectId===projectId),latestEditing=board.tasks.find(t=>t.id===editing?.id);
  const editConflict=!!editing&&latestEditing?.revision!==editing.revision;
  const formProject=editing?.projectId||project,draftPolicy=taskDraftScope(projects,projectId,formProject,draftWorkspace,workspaceKey),owners=sessions.filter(s=>s.projectId===formProject),peers=board.tasks.filter(t=>t.projectId===formProject&&t.id!==editing?.id);
  const [linkDrafts,setLinkDrafts]=useState<Record<string,Collaboration>>({});
  const links=[...board.collaborations,...Object.values(linkDrafts).filter(c=>!board.collaborations.some(latest=>latest.id===c.id))].filter(c=>projectId==='all'||c.projectId===projectId);
  const discardLink=(id:string)=>setLinkDrafts(current=>{const next={...current};delete next[id];return next;});
  async function mutate(type:string,data:unknown,revision=board.revision):Promise<OfficeBoard|false>{setBusy(true);setError('');try{
    let response:Response;
    try{response=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:boardMutationBody(type,data,revision)});}
    catch{throw new Error(BOARD_NETWORK_ERROR);}
    // Error replies may not be JSON (a proxy, an old server), so read text and let boardErrorMessage decide.
    if(!response.ok){const body=await response.text().catch(()=>'');if(response.status===409)await onChange();throw new Error(boardErrorMessage(response.status,response.headers.get('content-type'),body));}
    const saved=receiveBoardMutation(await response.json(),{type,data,revision});
    // The mutation is already acknowledged. A failed refresh must not leave a
    // successful creation open for a retry that would create another record.
    try{await onChange();}catch{setError('변경사항은 저장됐습니다. 최신 목록을 불러오지 못해 마지막 수신 화면을 표시합니다.');}
    return saved;
  }catch(e){setError(e instanceof Error?e.message:BOARD_NETWORK_ERROR);return false;}finally{setBusy(false);}}
  async function saveTask(event:FormEvent<HTMLFormElement>){event.preventDefault();const element=event.currentTarget,form=new FormData(element),value=(key:string)=>String(form.get(key)||'').trim();
    if(!draftPolicy.canSave){setError('초안의 프로젝트·자료 범위를 확인할 수 없거나 현재 보기와 달라 저장을 보류했습니다. 입력은 유지됩니다.');return;}
    if(editConflict){setError('다른 창에서 이 작업을 변경하거나 삭제했습니다. 입력은 유지됩니다. 최신 내용을 확인해 주세요.');return;}
    // Repeated attempts of this exact new form must not adopt an SSE-advanced base.
    if(!editing&&!creationRevisions.current.has(element))creationRevisions.current.set(element,board.revision);
    const revision=editing?board.revision:creationRevisions.current.get(element)!;
    const artifactId=value('artifactId'),artifactName=value('artifactName'),artifactVersion=value('artifactVersion');
    if(await mutate('task.save',{id:editing?.id,projectId:formProject,title:value('title'),stage:value('stage'),state:value('state'),ownerSessionId:value('ownerSessionId'),parentTaskId:value('parentTaskId'),dependsOn:form.getAll('dependsOn'),acceptanceCriteria:value('acceptanceCriteria').split('\n').filter(Boolean),completionNote:value('completionNote'),studioSeat:value('studioSeat'),pullRequestUrl:value('pullRequestUrl'),artifact:artifactId||artifactName||artifactVersion?{id:artifactId,name:artifactName,version:artifactVersion}:undefined},revision)){if(!element.isConnected)return;if(currentWorkspace.current!==draftWorkspace){setError('이전 자료 범위의 저장 응답을 받았습니다. 현재 범위와 대조할 수 없어 초안을 유지합니다.');return;}setEditor(null);setCreating(false);}}
  async function saveLink(event:FormEvent<HTMLFormElement>){event.preventDefault();const element=event.currentTarget,form=new FormData(element),value=(key:string)=>String(form.get(key)||'');
    if(!creationRevisions.current.has(element))creationRevisions.current.set(element,board.revision);
    const revision=creationRevisions.current.get(element)!;
    if(await mutate('collaboration.save',{taskId:value('taskId'),kind:value('kind'),requesterSessionId:value('requesterSessionId'),reviewerSessionId:value('reviewerSessionId'),state:'prepared',note:value('note')},revision)){if(!element.isConnected)return;creationRevisions.current.delete(element);element.reset();setLinkTask('');}}
  const owner=(id?:string)=>sessions.find(s=>s.id===id);
  const [linkTask,setLinkTask]=useState(''),[linkFormVersion,setLinkFormVersion]=useState(0);const linkTaskObject=board.tasks.find(t=>t.id===linkTask),linkOwners=sessions.filter(s=>s.projectId===linkTaskObject?.projectId);
  const quickScope={workspace:workspaceKey||'',projectId,idPrefix},quickCurrent=useRef<QuickTaskContext>({board,scope:quickScope,busy,composing:false});quickCurrent.current={board,scope:quickScope,busy,composing:false};
  return <section data-task-board-revision={board.revision} data-task-view={projectId} className="task-board" data-navigation-target="task-board" tabIndex={-1} aria-labelledby={`${idPrefix}task-board-title`}>
    <div className="section-heading"><div><h2 id={`${idPrefix}task-board-title`}>기획실 · 작업 보드 <span className="count">{tasks.length}</span></h2><p className="board-caption">수동 기록입니다. 작업 카드나 인계 연결은 에이전트를 실행하지 않습니다.</p></div><button className="board-button" onClick={()=>{if(!creating){setProject(projectId==='all'?project||projects[0]?.id||'':projectId);setDraftWorkspace(workspaceKey);}setCreating(!creating);setEditor(null);setError('');}} aria-expanded={creating}>{creating?'작성 닫기':'작업 추가'}</button></div>
    {error&&<p className="error-banner" role="alert">{error}</p>}
    {(creating||editing)&&<form key={`${editing?.id||'new'}:${editing?.revision||0}:${draftWorkspace||'unknown'}`} className="board-form" onSubmit={saveTask}>
      {editConflict&&<div className="error-banner" role="alert"><span>{latestEditing?'다른 창에서 이 작업을 변경했습니다. 작성 중인 입력은 유지됩니다.':'다른 창에서 이 작업을 삭제했습니다. 작성 중인 입력은 유지됩니다.'}</span>{latestEditing&&<button type="button" disabled={busy} onClick={()=>{setDraftWorkspace(workspaceKey);setEditor(latestEditing);setError('');}}>내 입력을 버리고 최신 내용 열기</button>}</div>}
      <div className="task-draft-scope" aria-label="작업 초안 작성 범위"><p>초안 프로젝트: <strong>{draftPolicy.label}</strong>. 프로젝트 보기를 바꿔도 입력과 최초 저장 시도 기준을 유지합니다. 작성 닫기·취소·다른 카드 열기는 기존처럼 현재 입력을 버립니다.</p>{!draftPolicy.scopeMatches?<p>자료 범위가 바뀌었거나 미확인입니다. 초안은 유지하며 저장을 보류합니다. 원래 범위에서 대조하거나 입력을 버리고 새로 작성하세요.</p>:!draftPolicy.validDraft||!draftPolicy.validView?<p>초안 프로젝트 또는 보기 참조 미확인 · 저장을 보류합니다.</p>:draftPolicy.outsideView?<p>다른 프로젝트 보기를 열었습니다. 작성 대상은 유지되며 저장을 보류합니다. 초안 프로젝트 또는 전체 보기에서 확인해 주세요.</p>:null}</div>
      <h3>{editing?'작업 수정':'새 작업 카드'}</h3>{!editing&&<p className="board-caption">같은 새 카드 초안은 최초 저장 시도의 목록 버전으로 재시도합니다. 저장 여부가 불분명하면 최신 카드와 대조하고, 필요할 때만 초안을 닫고 새로 작성하세요.</p>}<fieldset disabled={busy}>
        <div className="form-grid"><label>프로젝트<select value={typeof formProject==='string'?formProject:''} disabled={!!editing||projectId!=='all'} onChange={e=>setProject(e.target.value)}>{!draftPolicy.validDraft&&<option value={typeof formProject==='string'?formProject:''}>목록에 없는 초안 프로젝트 · {draftPolicy.label}</option>}{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="wide-field">작업 제목<input name="title" required maxLength={300} defaultValue={editing?.title}/></label>
        <label>작업 단계<select name="stage" defaultValue={editing?.stage||'planning'}>{Object.entries(stageLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>작업 상태<select name="state" defaultValue={editing?.state||'pending'}>{Object.entries(taskStateLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>담당 세션<select name="ownerSessionId" defaultValue={editing?.ownerSessionId||''}><option value="">미배정</option>{owners.map(s=><option key={s.id} value={s.id}>{sessionName(s)}</option>)}{editing?.ownerSessionId&&!owner(editing.ownerSessionId)&&<option value={editing.ownerSessionId}>목록에 없는 기존 담당 · {editing.ownerSessionId.slice(-4)}</option>}</select></label>
        <label>상위 작업<select name="parentTaskId" defaultValue={editing?.parentTaskId||''}><option value="">없음</option>{peers.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
        <label>스튜디오 좌석<select name="studioSeat" defaultValue={editing?.studioSeat||'document'}>{Object.entries(studioSeatLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="wide-field">완료 기준 <small>한 줄에 하나씩</small><textarea name="acceptanceCriteria" maxLength={10000} rows={3} defaultValue={editing?.acceptanceCriteria.join('\n')}/></label>
        <label className="wide-field">완료 근거 · 차단 사유<textarea name="completionNote" maxLength={3000} rows={2} defaultValue={editing?.completionNote}/></label>
        <label className="wide-field">GitHub PR URL <small>등록 프로젝트의 origin 저장소만 연결</small><input type="url" name="pullRequestUrl" maxLength={500} placeholder="https://github.com/owner/repo/pull/123" defaultValue={editing?.pullRequestUrl}/></label><label>산출물 ID<input name="artifactId" maxLength={300} defaultValue={editing?.artifact?.id}/></label><label>산출물 이름<input name="artifactName" maxLength={300} defaultValue={editing?.artifact?.name}/></label><label>산출물 버전<input name="artifactVersion" maxLength={300} placeholder="commit 또는 문서 버전" defaultValue={editing?.artifact?.version}/></label></div>
        <fieldset className="dependencies"><legend>선행 작업</legend>{peers.length?peers.map(t=><label key={t.id}><input type="checkbox" name="dependsOn" value={t.id} defaultChecked={editing?.dependsOn.includes(t.id)}/>{t.title} · {taskStateLabels[t.state]}</label>):<p>같은 프로젝트의 다른 작업이 없습니다.</p>}</fieldset>
        <p className="board-caption">현재 위치 지정은 ‘진행 지정’ 또는 ‘차단’ 작업에만 적용됩니다. 예정·완료로 바꾸거나 담당을 해제하면 수동 지정도 해제됩니다.</p>
        <div className="form-actions"><button className="board-button" type="submit" disabled={editConflict||!draftPolicy.canSave}>{busy?'저장 중…':'작업 저장'}</button><button className="board-link" type="button" onClick={()=>{setCreating(false);setEditor(null);}}>취소</button></div>
      </fieldset></form>}
    <TaskQuickFind board={board} scope={quickScope} busy={busy} getCurrent={()=>({...quickCurrent.current,composing:navigationComposition?.current||false})}/><MeetingPanel tasks={board.tasks} projectId={projectId}/><ExecutionPanel tasks={board.tasks} projectId={projectId} idPrefix={idPrefix}/><div className="task-list">{tasks.map(task=>{const assigned=owner(task.ownerSessionId);return <article data-task-id={task.id} data-task-revision={task.revision} key={task.id} id={`${idPrefix}task-${task.id}`} tabIndex={-1} className="task-row">
      <div className="task-title"><h3>{task.title}</h3><span className="state-pill">{taskStateLabels[task.state]} · 수동</span></div>
      <p className="task-meta">{projects.find(p=>p.id===task.projectId)?.name} · {stageLabels[task.stage]}{task.stage==='production'?` · ${studioSeatLabels[task.studioSeat]}`:''}</p>
      {task.parentTaskId&&<p className="task-meta">상위: {board.tasks.find(t=>t.id===task.parentTaskId)?.title}</p>}
      <p className="task-meta">담당: {assigned?<button className="board-link" onClick={()=>onSelect(assigned.id)}>{sessionName(assigned)}</button>:task.ownerSessionId?'현재 목록에 없음 · 참석 미확인':'미배정 · 캐릭터 생성 없음'}</p>
      {task.acceptanceCriteria.length>0&&<ul className="task-criteria">{task.acceptanceCriteria.map((criterion,i)=><li key={i}>{criterion}</li>)}</ul>}
      <TaskDependencyPreview board={board} taskId={task.id}/>
      {task.completionNote&&<p className="task-note">사용자 기록: {task.completionNote}</p>}
      {task.artifact&&<p className="task-meta">산출물: {task.artifact.name} · <code>{task.artifact.id} @ {task.artifact.version}</code></p>}
      {task.pullRequestUrl&&<PullRequestStatus key={`${task.id}:${task.pullRequestUrl}`} taskId={task.id} url={task.pullRequestUrl} artifactVersion={task.artifact?.version}/>}
      <div className="task-actions"><time dateTime={task.updatedAt}>수동 지정 {new Date(task.updatedAt).toLocaleString('ko-KR')}</time><button className="board-link" onClick={()=>{setDraftWorkspace(workspaceKey);setEditor(task);setCreating(false);setError('');}}>수정</button><button className="board-link" disabled={busy} onClick={()=>{if(window.confirm(TASK_DELETE_CONFIRM))void mutate('task.delete',{id:task.id});}}>삭제</button></div>
    </article>;})}{!tasks.length&&<p className="board-empty">작업 카드를 추가하면 담당·단계·완료 기준을 함께 볼 수 있습니다. 도구 호출에서 임의의 하위 작업을 만들지 않습니다.</p>}</div>
    <section className="studio-summary" aria-labelledby={`${idPrefix}studio-title`}><h2 id={`${idPrefix}studio-title`}>제작 스튜디오</h2><p className="board-caption">카드에서 지정한 산출물 제작 좌석입니다. Work 대화 제목이나 목록 갱신으로 작업을 추측하지 않습니다.</p><dl>{Object.entries(studioSeatLabels).map(([seat,label])=>{const assigned=tasks.filter(t=>t.stage==='production'&&t.studioSeat===seat&&['active','blocked'].includes(t.state));return <div key={seat}><dt>{label}</dt><dd>{assigned.length?assigned.map(t=>`${t.title} · 수동 지정${t.ownerSessionId?'':' · 미배정'}`).join(', '):'지정된 작업 없음'}</dd></div>;})}</dl></section>
    <section className="handoff-board" aria-labelledby={`${idPrefix}handoff-title`}><div className="section-heading"><div><h2 id={`${idPrefix}handoff-title`}>공동 미팅룸 · 검토 의뢰함 <span className="count">{links.length}</span></h2><p className="board-caption">참가자 명패와 같은 산출물 버전을 연결합니다. 전달·검토 상태는 사용자 확인 기록이며 실시간 참석 증거가 아닙니다.</p></div></div>
      <details className="handoff-create"><summary>검토 연결 추가</summary><p className="board-caption">같은 연결 초안은 최초 저장 시도의 목록 버전으로 재시도합니다. 저장 여부가 불분명하면 기존 연결과 대조하고, 필요할 때만 입력을 버리고 새로 작성하세요.</p><form key={linkFormVersion} className="board-form" onSubmit={saveLink}><fieldset disabled={busy}><div className="form-grid">
        <label>작업·산출물<select name="taskId" value={linkTask} onChange={e=>setLinkTask(e.target.value)} required><option value="">산출물이 있는 작업 선택</option>{tasks.filter(t=>t.artifact).map(t=><option key={t.id} value={t.id}>{t.title} · {t.artifact?.version}</option>)}</select></label>
        <label>연결 유형<select name="kind"><option value="review-handoff">검토 의뢰</option><option value="meeting">회의 연결 · 수동</option></select></label>
        <label>요청 세션<select name="requesterSessionId" required><option value="">선택</option>{linkOwners.map(s=><option key={s.id} value={s.id}>{sessionName(s)}</option>)}</select></label>
        <label>검토 세션<select name="reviewerSessionId" required><option value="">선택</option>{linkOwners.map(s=><option key={s.id} value={s.id}>{sessionName(s)}</option>)}</select></label>
        <label className="wide-field">인계 메모<textarea name="note" maxLength={3000} rows={2}/></label></div><button className="board-button" type="submit">의뢰 준비 기록</button></fieldset></form><button className="board-link" type="button" disabled={busy} onClick={()=>{setLinkFormVersion(n=>n+1);setLinkTask('');setError('');}}>입력 버리고 새 연결 작성</button></details>
      {links.map(link=>{const relation=manualReviewArtifact(board,link);return <article className="handoff-row" key={link.id}><div className="task-title"><h3>{relation.state==='unknown'?'작업 연결 미확인':relation.taskTitle}</h3><span className="state-pill">{handoffLabels[link.state]} · 수동</span></div>
        <p className="task-meta">{link.kind==='meeting'?'회의 연결':'검토 의뢰'} · <code>{link.artifactId} @ {link.artifactVersion}</code></p>
        <div className="participant-names">{[link.requesterSessionId,link.reviewerSessionId].map((id,i)=><span key={id}><strong>{i?'검토':'요청'} 명패</strong>{owner(id)?sessionName(owner(id)!):`세션 ${id.slice(-4)} · 목록에 없음`}<small>실시간 참석 미확인</small></span>)}</div>
        <ManualReviewArtifactStatus model={relation}/>
        <HandoffHistory value={link}/>
        <LinkEditor link={link} latest={board.collaborations.find(c=>c.id===link.id)} busy={busy} onSave={data=>mutate('collaboration.save',data)} onPin={opened=>setLinkDrafts(current=>current[opened.id]?current:{...current,[opened.id]:opened})} onDiscard={()=>discardLink(link.id)} onDelete={()=>{if(window.confirm(LINK_DELETE_CONFIRM))void mutate('collaboration.delete',{id:link.id}).then(saved=>{if(saved)discardLink(link.id);});}}/>
      </article>;})}
      {!links.length&&<p className="board-empty">아직 연결된 검토가 없습니다. 같은 프로젝트에서 활동한다는 이유로 회의를 만들지 않습니다.</p>}
    </section>
  </section>;
}
