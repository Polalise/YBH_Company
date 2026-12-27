import {directoryViewIssue} from '../shared/directory-view.ts';
import {EMPTY_DIRECTORY,STAFF_SESSION_RESELECT,type Employee,type EmployeeLinkInput} from '../shared/directory.ts';
import {MemoryPanel} from './MemoryPanel.tsx';
import {useEffect,useRef,useState} from 'react';
import type {Project,Session} from '../shared/contracts.ts';
import {allSpecies,appearanceNames} from '../shared/appearance.ts';
import type {DirectoryController,NoteInput} from './use-directory.ts';
import {FICTIONAL_PROFILE_LIMITS,type EmployeeProfile} from '../shared/employee-profile.ts';
import {MEMORY_CORRECTION_LIMIT,memoryChecks,memoryKinds,memorySubjects,memorySuccessors} from '../shared/memory-record.ts';
import {memoryDue,memoryVisibility} from '../shared/memory-policy.ts';
import {noteDraftUnavailable} from './directory-state.ts';
import {uniqueSceneSessions} from './scene-identity.ts';
import './staff-panel.css';
const date=(at:unknown)=>typeof at==='string'&&Number.isFinite(Date.parse(at))?new Date(at).toLocaleString('ko-KR'):'시각 미확인';
function ProfileDetails({profile}:{profile?:EmployeeProfile}){
 if(!profile)return <small>업무 원칙·약속·경험 미기록</small>;
 return <details><summary>업무 원칙·약속·경험 · 버전 {profile.version}</summary>
  <p className="staff-caption">{profile.basis==='fictional'?'가상 직원 설정':'사용자가 확인해 기록한 내용'} · 관측 사실·실행 권한·모델 지시와 별도</p>
  <dl className="staff-profile-facts"><dt>업무 원칙</dt><dd>{profile.principles||'미작성'}</dd><dt>약속</dt><dd>{profile.commitments||'미작성'}</dd><dt>{profile.basis==='fictional'?'가상 경험':'사용자 기록 경험'}</dt><dd>{profile.experience||'미작성'}</dd><dt>출처</dt><dd>{profile.provenance||'미작성'}</dd></dl>
 </details>;
}

function FictionalProfile({profile}:{profile?:EmployeeProfile}){
 if(!profile?.personality&&!profile?.speakingStyle)return null;
 return <section className="staff-fictional-profile" aria-label="가상 설정">
  <strong>가상 설정</strong>
  <dl className="staff-profile-facts">
   {profile.personality&&<><dt>성격</dt><dd>{profile.personality}</dd></>}
   {profile.speakingStyle&&<><dt>말투</dt><dd>{profile.speakingStyle}</dd></>}
  </dl>
 </section>;
}

export function SessionStaffProfile({employee,session}:{employee:Employee;session:Session}){
 return <section className="session-staff-profile" aria-label="연결된 직원 프로필">
  <dl className="staff-profile-facts session-staff-facts">
   <dt>직원 ID</dt><dd>{employee.id}</dd>
   <dt>수동 역할</dt><dd>{employee.role||'미작성'}</dd>
   <dt>공유 외형</dt><dd>{appearanceNames[employee.species]}</dd>
   <dt>관측 세션 제목</dt><dd>{session.title||'미제공'}</dd>
  </dl>
  <ProfileDetails profile={employee.profile}/>
  <FictionalProfile profile={employee.profile}/>
 </section>;
}
function MemoryFields({value,change}:{value:NoteInput;change:DirectoryController['change']}){
 return <>
  <label>기억 유형<select value={value.memoryKind} required={value.correcting} onChange={e=>change('memoryKind',e.target.value)}>
   {!value.correcting&&<option value="">유형 미지정 · 수동 노트</option>}
   {Object.entries(memoryKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}
  </select></label>
  {value.memoryKind&&<>
   <div className="staff-grid">
    <label>내용 분류<select value={value.memorySubject} required onChange={e=>change('memorySubject',e.target.value)}>
     <option value="">내용 분류 선택</option>
     {Object.entries(memorySubjects).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>출처 확인 상태<select value={value.memoryCheck} onChange={e=>change('memoryCheck',e.target.value)}>
     {Object.entries(memoryChecks).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>발생일<input type="date" value={value.occurredOn} max={value.learnedOn||undefined} onChange={e=>change('occurredOn',e.target.value)}/></label>
    <label>알게 된 날짜<input type="date" required value={value.learnedOn} min={value.occurredOn||undefined} onChange={e=>change('learnedOn',e.target.value)}/></label>
    <label>유효 시작일 (UTC)<input type="date" value={value.validFrom} max={value.validThrough||undefined} onChange={e=>change('validFrom',e.target.value)}/></label>
    <label>유효 종료일 (UTC)<input type="date" value={value.validThrough} min={value.validFrom||undefined} onChange={e=>change('validThrough',e.target.value)}/></label>
   </div>
   {value.correcting&&<label>정정 사유<textarea maxLength={MEMORY_CORRECTION_LIMIT} required rows={2} value={value.correction} onChange={e=>change('correction',e.target.value)}/></label>}
  </>}
 </>;
}
function PolicyFields({value,change}:{value:NoteInput;change:DirectoryController['change']}){
 return <div className="staff-grid">
  <label>공개 범위<select value={value.visibility} onChange={e=>change('visibility',e.target.value)}>{Object.entries(memoryVisibility).map(([key,label])=><option key={key} value={key} disabled={key==='private'&&!value.employeeId}>{label}</option>)}</select></label>
  <label>삭제 예정일 (UTC)<input type="date" value={value.forgetOn} onChange={e=>change('forgetOn',e.target.value)}/></label>
 </div>;
}
export function StaffPanel({controller:c,projects,sessions,mobile=false}:{controller:DirectoryController;projects:Project[];sessions:Session[];mobile?:boolean}){
 const [open,setOpen]=useState(false),[projectId,setProject]=useState('all'),[employeeId,setEmployee]=useState(''),[selectedSession,setSession]=useState<Omit<EmployeeLinkInput,'employeeId'>|null>(null),[now,setNow]=useState(Date.now);
 const {draft}=c,sourceIssue=directoryViewIssue(c.directory),d=sourceIssue?EMPTY_DIRECTORY:c.directory,locked=c.busy||!c.canEdit||c.uncertain||!!sourceIssue,notes=d.notes.filter(n=>!memoryDue(n,now)&&(projectId==='all'||n.projectId===projectId)),linkable=uniqueSceneSessions(sessions).filter(s=>s.provider!=='work'&&!s.id.startsWith('work:')&&(projectId==='all'||s.projectId===projectId));
 const [filterId,setFilterId]=useState('');
 const linkHeading=useRef<HTMLHeadingElement>(null);
 const links=d.links.filter(l=>(projectId==='all'||l.projectId===projectId)&&(!filterId||l.employeeId===filterId));
 const selectionCurrent=selectedSession&&linkable.some(s=>s.id===selectedSession.sessionId&&s.projectId===selectedSession.projectId&&(s.provider===undefined?'codex':s.provider)===selectedSession.provider);
 const selectSession=(sessionId:string)=>{
  const session=linkable.find(s=>s.id===sessionId);
  const provider=session?.provider===undefined?'codex':session.provider;
  setSession(session&&(provider==='codex'||provider==='claude')?{sessionId,projectId:session.projectId,provider}:null);
 };
 useEffect(()=>{if(!open||!d.notes.some(note=>note.policy?.forgetOn))return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[open,d.notes]);
 const successors=memorySuccessors(d.notes);
 const editor=useRef<HTMLFormElement>(null);useEffect(()=>{if(!draft)return;const frame=requestAnimationFrame(()=>{const node=editor.current;if(!node||node.offsetParent===null)return;node.querySelector<HTMLElement>('input:enabled,select:enabled,textarea:enabled')?.focus({preventScroll:true});node.scrollIntoView({block:'nearest',behavior:'instant'});});return()=>cancelAnimationFrame(frame);},[draft?.kind,draft?.value.id]);
 const remove=async(type:string,data:unknown,message:string)=>{if(confirm(message))await c.mutate(type,data);};
 return <section className={'staff-panel'+(mobile?' staff-mobile':'')} aria-label="직원 프로필과 수동 프로젝트 노트"><details open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary>직원 프로필 · 프로젝트 노트</summary>
  {sourceIssue&&<div className="staff-source-warning"><p className="staff-warning" role="alert">{sourceIssue}</p><button type="button" disabled={c.busy} onClick={()=>void c.refresh()}>최신 저장 목록 확인</button></div>}
  <div hidden={!!sourceIssue}>
  <p className="staff-caption">직원 ID와 세션 연결은 직접 지정합니다. 수동 이름·역할·외형·노트는 서버에 저장하며 관측 사실·실행 상태·모델 기억을 바꾸지 않습니다.</p>
  {!c.canEdit&&<p className="staff-warning">{d.generation?'외부 관제는 조회 전용입니다. 수정은 로컬 화면에서 할 수 있습니다.':'직원 저장소 연결·준비 전입니다. 아직 저장할 수 없습니다.'}</p>}
  {c.error&&c.error!==STAFF_SESSION_RESELECT&&<p className="staff-warning" role="alert">{c.error}</p>}{c.feedback&&<p className="staff-caption" role="status">{c.feedback}</p>}
  <div className="staff-actions"><label>노트·연결 프로젝트<select aria-label="노트·연결 프로젝트" value={projectId} onChange={e=>{setProject(e.target.value);setSession(null);}}><option value="all">전체 프로젝트</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button type="button" disabled={c.busy} onClick={()=>void c.refresh()}>최신 저장 목록 확인</button></div>
  <div className="staff-heading"><h3>직원 프로필 {d.employees.length}/100</h3><button type="button" disabled={locked} onClick={()=>c.openEmployee()}>직원 등록</button></div>
  {!d.employees.length&&<p>등록한 직원이 없습니다. 현재 세션과 별도로 프로필을 만들 수 있습니다.</p>}
  <ul className="staff-list">{d.employees.map(e=><li key={e.id} data-employee-id={e.id}><strong>{e.name}</strong><span>{e.role||'역할 미작성'} · {appearanceNames[e.species]} · 수동 프로필</span><small>수정 {date(e.updatedAt)} · ID {e.id}</small><ProfileDetails profile={e.profile}/><FictionalProfile profile={e.profile}/><div className="staff-actions"><button type="button" aria-pressed={filterId===e.id} onClick={()=>{setFilterId(e.id);linkHeading.current?.focus();}}>연결 세션 보기</button><button type="button" disabled={locked} onClick={()=>c.openEmployee(e)}>프로필 수정</button><button type="button" disabled={locked} onClick={()=>void remove('employee.delete',{id:e.id},'이 직원 프로필을 삭제할까요? 세션·노트 연결이 있으면 먼저 해제해야 합니다.')}>직원 삭제</button></div></li>)}</ul>
  <h3 ref={linkHeading} tabIndex={-1}>세션 연결 · 자동 병합 없음</h3>
  <form onSubmit={e=>{e.preventDefault();if(selectionCurrent&&!locked)void c.mutate('session.link',{employeeId,...selectedSession});}}>
   <fieldset disabled={locked}><div className="staff-grid"><label>연결할 직원<select aria-label="연결할 직원" value={employeeId} onChange={e=>setEmployee(e.target.value)} required><option value="">직원을 선택하세요</option>{d.employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.id.slice(-8)}</option>)}</select></label>
    <label>연결할 관측 세션<select aria-label="연결할 관측 세션" value={selectionCurrent?selectedSession.sessionId:''} onChange={e=>selectSession(e.target.value)} required><option value="">세션을 선택하세요</option>{linkable.map(s=><option key={s.id} value={s.id}>{s.title||'제목 없음'} · {s.provider??'codex'} · {s.projectId} · {s.id}</option>)}</select></label></div>
    {(selectedSession&&!selectionCurrent||c.error===STAFF_SESSION_RESELECT)&&<p className="staff-warning" role="alert">{STAFF_SESSION_RESELECT}</p>}
    <button type="submit" disabled={!selectionCurrent}>선택 세션 연결</button>
   </fieldset>
  </form>
  {filterId&&<div className="staff-actions"><span role="status">{d.employees.find(e=>e.id===filterId)?.name||'직원 미확인'} · 직원 ID {filterId} · 수동 연결 {links.length}건</span><button type="button" onClick={()=>setFilterId('')}>직원 필터 해제</button></div>}
  <ul className="staff-list">{links.map(l=><li key={l.sessionId}><strong>{d.employees.find(e=>e.id===l.employeeId)?.name||'직원 미확인'}</strong><code>직원 ID {l.employeeId}</code><code>{l.provider} · {l.projectId} · {l.sessionId}</code><small>수동 연결 · {date(l.updatedAt)}{!sessions.some(s=>s.id===l.sessionId&&s.projectId===l.projectId&&(s.provider||'codex')===l.provider)?' · 현재 관측 목록 밖 · 연결 기록만 유지':''}</small><button type="button" disabled={locked} onClick={()=>void remove('session.unlink',{sessionId:l.sessionId},'이 세션과 직원의 연결을 해제할까요? 관측 기록과 브라우저의 기존 외형 설정은 유지됩니다.')}>세션 연결 해제</button></li>)}</ul>
  <MemoryPanel controller={c} projects={projects}/><div className="staff-heading"><h3>수동 프로젝트 노트 {notes.length}</h3><button type="button" disabled={locked||!projects.length} onClick={()=>c.openNote(projectId==='all'?projects[0]?.id||'':projectId)}>노트 작성</button></div><p className="staff-caption">직접 확인한 결정·메모를 출처와 함께 작성합니다. 관측 이벤트나 직원의 실제 경험으로 처리하지 않습니다.</p>
  <ul className="staff-list">{notes.map(n=>{
   const record=n.memory,successor=successors.get(n.id),hasHistory=!!(record?.supersedes||successor);
   return <li key={n.id} data-note-id={n.id}><strong>{n.title}</strong><span>{projects.find(p=>p.id===n.projectId)?.name||n.projectId}{n.employeeId?' · '+(d.employees.find(e=>e.id===n.employeeId)?.name||'직원 미확인'):''} · 사용자 작성</span><p className="staff-note-text">{n.text}</p><small>{n.policy?memoryVisibility[n.policy.visibility]:'기존 공개 범위'} · {n.policy?.forgetOn?`${n.policy.forgetOn} 삭제 (UTC)`:'직접 삭제할 때까지 보존'}<br/>수동 출처: {n.provenance}<br/>수정 {date(n.updatedAt)}</small>
    {record&&<details>
     <summary>{memoryKinds[record.kind]} · {memorySubjects[record.subject]} · {memoryChecks[record.check]}{successor?' · 정정됨':''}</summary>
     <dl className="staff-profile-facts">
      <dt>발생일</dt><dd>{record.occurredOn||'미확인'}</dd><dt>알게 된 날짜</dt><dd>{record.learnedOn}</dd>
      <dt>유효 기간 (UTC)</dt><dd>{record.validFrom||'시작일 미지정'} ~ {record.validThrough||'종료일 미지정'}</dd>
      <dt>노트 ID</dt><dd>{n.id}</dd>
      {record.supersedes&&<><dt>이전 노트 ID</dt><dd>{record.supersedes}</dd><dt>정정 사유</dt><dd>{record.correction}</dd></>}
      {successor&&<><dt>정정 노트 ID</dt><dd>{successor.id}</dd></>}
     </dl>
    </details>}
    <div className="staff-actions">
     {!successor&&<button type="button" disabled={locked||!projects.some(p=>p.id===n.projectId)} onClick={()=>c.openNote(n.projectId,n)}>{record?'정정 작성':'노트 수정'}</button>}
     {!successor&&record&&<button type="button" disabled={locked||!projects.some(p=>p.id===n.projectId)} onClick={()=>c.openNote(n.projectId,n,true)}>기억 정책 변경</button>}
     <button type="button" disabled={locked} onClick={()=>void remove(hasHistory?'note.delete-series':'note.delete',{id:n.id},hasHistory?'원래 노트와 모든 정정을 삭제할까요? 되돌릴 수 없습니다.':'이 수동 노트를 삭제할까요? 되돌릴 수 없습니다.')}>{hasHistory?'정정 이력 전체 삭제':'노트 삭제'}</button>
    </div>
   </li>;
  })}</ul>
  {draft&&!(draft.kind==='note'&&noteDraftUnavailable(d,{id:draft.value.id,generation:draft.generation,revision:draft.revision,forgetOn:draft.sourceForgetOn},now))&&<form ref={editor} className="staff-editor" aria-label={draft.kind==='employee'?'직원 프로필 편집':'수동 노트 편집'} onSubmit={e=>{e.preventDefault();void c.save();}}><h3>{draft.kind==='employee'?'직원 프로필 편집':'수동 노트 편집'}</h3>
   {c.conflict&&<p className="staff-warning" role="alert">다른 창에서 저장 목록이 바뀌었습니다. 내 입력은 유지되지만 저장은 중단했습니다. 위 최신 목록과 비교해 주세요.<button type="button" disabled={c.busy} onClick={c.reopen}>내 입력 버리고 최신 항목 열기</button></p>}
   <fieldset disabled={locked}>{draft.kind==='employee'?<><label>직원 이름<input aria-label="직원 이름" maxLength={80} required value={draft.value.name} onChange={e=>c.change('name',e.target.value)}/></label><label>수동 역할<input aria-label="수동 역할" maxLength={200} value={draft.value.role} onChange={e=>c.change('role',e.target.value)}/></label><label>공유 직원 외형<select aria-label="공유 직원 외형" value={draft.value.species} onChange={e=>c.change('species',e.target.value)}>{allSpecies.map(s=><option key={s} value={s}>{appearanceNames[s]}</option>)}</select></label><details className="staff-profile-editor"><summary>업무 원칙·약속·경험 기록</summary>
    <p className="staff-caption">직원이 자동으로 경험한 기록이 아닙니다. 가상 설정과 사용자 확인 내용을 구분해 적습니다. 저장된 내용은 모델 지시나 실행 권한으로 사용하지 않습니다.</p>
    <label>프로필 내용 구분<select aria-label="프로필 내용 구분" value={draft.value.profileBasis||'user-reported'} onChange={e=>c.change('profileBasis',e.target.value)}><option value="user-reported">사용자가 확인해 기록</option><option value="fictional">가상 직원 설정</option></select></label>
    <label>업무 원칙<textarea aria-label="업무 원칙" maxLength={2000} rows={3} value={draft.value.principles||''} onChange={e=>c.change('principles',e.target.value)}/></label>
    <label>약속<textarea aria-label="약속" maxLength={2000} rows={3} value={draft.value.commitments||''} onChange={e=>c.change('commitments',e.target.value)}/></label>
    <label>{draft.value.profileBasis==='fictional'?'가상 경험':'사용자 기록 경험'}<textarea aria-label="프로필 경험" maxLength={4000} rows={3} value={draft.value.experience||''} onChange={e=>c.change('experience',e.target.value)}/></label>
    <label>경험의 출처<input aria-label="경험의 출처" maxLength={300} required={draft.value.profileBasis!=='fictional'&&!!draft.value.experience?.trim()} value={draft.value.provenance||''} onChange={e=>c.change('provenance',e.target.value)}/></label>
   </details>
   <details className="staff-profile-editor">
    <summary>가상 설정</summary>
    <p className="staff-caption">로컬 화면에만 표시합니다. 비워서 저장하면 해당 설정이 지워집니다.</p>
    <label>성격 (선택)<input maxLength={FICTIONAL_PROFILE_LIMITS.personality} value={draft.value.personality} onChange={e=>c.change('personality',e.target.value)}/></label>
    <label>말투 (선택)<input maxLength={FICTIONAL_PROFILE_LIMITS.speakingStyle} value={draft.value.speakingStyle} onChange={e=>c.change('speakingStyle',e.target.value)}/></label>
   </details></>:draft.value.policyOnly?<>
    <p className="staff-caption">공개 범위와 삭제 예정일을 이 기억과 정정 이력 전체에 적용합니다.</p>
    <PolicyFields value={draft.value} change={c.change}/>
   </>:<>
    {draft.value.correcting&&<p className="staff-caption">정정은 새 노트를 만들고 원래 노트를 이력에 남깁니다. 확인 상태와 정정 출처를 직접 입력해 주세요.</p>}
    <label>노트 프로젝트<select aria-label="노트 프로젝트" value={draft.value.projectId} disabled={!!draft.value.id} required onChange={e=>c.change('projectId',e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>관련 직원 · 선택 사항<select aria-label="관련 직원" value={draft.value.employeeId} disabled={draft.value.correcting} onChange={e=>c.change('employeeId',e.target.value)}><option value="">프로젝트 공통</option>{d.employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.id.slice(-8)}</option>)}</select></label>
    <label>노트 제목<input aria-label="노트 제목" maxLength={120} required value={draft.value.title} onChange={e=>c.change('title',e.target.value)}/></label>
    <label>수동 노트 내용<textarea aria-label="수동 노트 내용" maxLength={4000} rows={4} required value={draft.value.text} onChange={e=>c.change('text',e.target.value)}/></label>
    <label>{draft.value.memoryKind?'기록 출처':'직접 확인한 출처'}<input maxLength={300} required placeholder="파일·회의·결정 문서 등" value={draft.value.provenance} onChange={e=>c.change('provenance',e.target.value)}/></label>
    <MemoryFields value={draft.value} change={c.change}/>
    {!draft.value.correcting&&<PolicyFields value={draft.value} change={c.change}/>}
   </>}
   <div className="staff-actions"><button type="submit" disabled={c.conflict}>{c.busy?'저장 중…':'수동 기록 저장'}</button><button type="button" onClick={c.cancel}>편집 닫기</button></div></fieldset></form>}
 </div></details></section>;
}
