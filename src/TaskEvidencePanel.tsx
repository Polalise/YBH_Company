import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {OfficeBoard,OfficeTask,Session} from '../shared/contracts.ts';
import {evidenceBlockLabels,isTaskEvidenceReport,type EvidenceFile,type TaskEvidenceReport} from '../shared/task-evidence.ts';
import {isTaskFileDiffReceipt,type TaskFileDiffReceipt} from '../shared/task-file-diff.ts';
import {parsePullRequest} from '../shared/github.ts';
import {FileCheckAnnotationsView} from './FileCheckAnnotationsView.tsx';
import {TaskFileDiffView} from './TaskFileDiffView.tsx';

function pullRepository(url:string|undefined){try{const ref=parsePullRequest(url||'');return `${ref.owner}/${ref.repository}`;}catch{return;}}

export function TaskEvidencePanel({task,board,sessions}:{task:OfficeTask;board:OfficeBoard;sessions:Session[]}){
 const [report,setReport]=useState<TaskEvidenceReport|null>(null),[lines,setLines]=useState<TaskFileDiffReceipt|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[mounted,setMounted]=useState(false);
 const generation=useRef(0),pending=useRef(false),latest=useRef({id:task.id,revision:task.revision}),requestScope=useRef({id:task.id,revision:task.revision});latest.current={id:task.id,revision:task.revision};
 useEffect(()=>{if(requestScope.current.id===task.id&&requestScope.current.revision===task.revision)return;generation.current++;pending.current=false;setBusy(false);setReport(null);setLines(null);setError('');},[task.id,task.revision]);
 useEffect(()=>()=>{generation.current++;},[]);
 const request=async(type:string,extra:Record<string,unknown>={})=>{
  if(pending.current&&requestScope.current.id===task.id&&requestScope.current.revision===task.revision)return;const receipt=++generation.current,id=task.id,revision=task.revision;requestScope.current={id,revision};pending.current=true;setBusy(true);setError('');setLines(null);
  try{
   const response=await fetch('/api/task-evidence',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type,taskId:id,taskRevision:revision,...(report?.capture?{captureId:report.capture.id}:{}),...extra})});
   if(!response.ok)throw Error(response.status===403?'파일 근거는 로컬 관제 화면에서만 확인할 수 있습니다.':'근거 또는 카드가 바뀌었거나 요청을 처리하지 못했습니다. 다시 확인하세요.');
   const next:unknown=await response.json();if(!isTaskEvidenceReport(next,id,revision))throw Error('파일 근거 응답의 범위와 형식을 확인하지 못했습니다.');
   if(generation.current===receipt&&latest.current.id===id&&latest.current.revision===revision)setReport(next);
  }catch(e){if(generation.current===receipt){setReport(null);setError(e instanceof Error?e.message:'파일 근거를 확인하지 못했습니다.');}}
  finally{if(generation.current===receipt){pending.current=false;setBusy(false);}}
 };
 const compareLines=async(file:EvidenceFile)=>{
  const captured=report?.capture;if(pending.current||!captured)return;const receipt=++generation.current,id=task.id,revision=task.revision;requestScope.current={id,revision};pending.current=true;setBusy(true);setError('');setLines(null);
  try{
   const response=await fetch('/api/task-evidence',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type:'file-lines',taskId:id,taskRevision:revision,captureId:captured.id,path:file.path})});
   if(!response.ok)throw Error(response.status===403?'파일 근거는 로컬 관제 화면에서만 확인할 수 있습니다.':'근거 또는 카드가 바뀌었거나 요청을 처리하지 못했습니다. 다시 확인하세요.');
   const next:unknown=await response.json();if(!isTaskFileDiffReceipt(next,captured,file,revision))throw Error('변경 줄 응답의 범위와 형식을 확인하지 못했습니다.');
   if(generation.current===receipt&&latest.current.id===id&&latest.current.revision===revision)setLines(next);
  }catch(e){if(generation.current===receipt){setReport(null);setError(e instanceof Error?e.message:'변경 줄을 확인하지 못했습니다.');}}
  finally{if(generation.current===receipt){pending.current=false;setBusy(false);}}
 };
 const repository=pullRepository(task.pullRequestUrl);
 const capture=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const form=new FormData(event.currentTarget);void request('capture',{sessionId:String(form.get('sessionId')||''),paths:String(form.get('paths')||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)});};
 const roots=sessions.filter(s=>s.projectId===task.projectId&&['codex','claude'].includes(s.provider||'')&&(!task.ownerSessionId||task.ownerSessionId===s.id)),reviews=board.collaborations.filter(c=>c.taskId===task.id&&c.projectId===task.projectId&&c.artifactId===task.artifact?.id&&c.artifactVersion===task.artifact?.version&&c.state==='incorporated');
 return <details className="task-file-evidence" onToggle={e=>{if(e.currentTarget.open)setMounted(true);}}><summary>파일·검증 근거와 실행 미리보기</summary>{mounted&&<>
  <p>현재 프로젝트 checkout의 선택 파일을 확인합니다. 파일 내용은 표시하지 않으며 파일 경로·해시·버전과 수동 검토 기록을 연결합니다. 로컬 화면에서 명시적으로 확인할 때만 읽습니다.</p>
  <form onSubmit={capture}><fieldset disabled={busy||!task.artifact}><label>파일 checkout 세션<select name="sessionId" required defaultValue={task.ownerSessionId||roots[0]?.id||''}>{!roots.length&&<option value="">확인 가능한 세션 없음</option>}{roots.map(s=><option key={s.id} value={s.id}>{s.id} · {s.checkout}</option>)}</select></label><label>프로젝트 안 상대 파일 경로 · 한 줄에 하나<textarea name="paths" required maxLength={20000} rows={3} placeholder={'src/example.ts\nREADME.md'}/></label><button type="submit" className="board-button">선택 파일 근거 확인</button></fieldset></form>
  {!task.artifact&&<p>작업 카드에 산출물 ID와 버전을 먼저 저장하세요.</p>}
  <button type="button" className="board-button" aria-disabled={busy} aria-busy={busy} onClick={()=>void request('refresh')}>현재 파일·선행·검토·슬롯 다시 확인</button>
  {error&&<p role="alert">{error}</p>}
  {report&&<section aria-label="파일 근거 대조 결과"><p>보드 {report.boardRevision} · 카드 {report.taskRevision} · 확인 {report.checkedAt}{busy||report.boardRevision!==board.revision?' · 이전 확인 결과':''}</p><p><strong>{report.eligible?'확인 시점의 수집 근거는 실행 준비 조건 충족':'확인 시점의 실행 준비 조건 미충족'}</strong> · 자동 시작하지 않습니다.</p><ul>{report.blocks.map(b=><li key={b}>{evidenceBlockLabels[b]}</li>)}</ul>
   {report.capture&&<><p>파일 재확인: {report.fresh?'동일한 파일 근거':'이전 근거·현재 파일 미확인'} · Git HEAD <code>{report.capture.head}</code></p><ul aria-label="선택 파일 해시">{report.capture.files.map(f=><li key={f.path}><code>{f.path}</code> · {f.bytes} bytes · SHA256 <code>{f.sha256}</code> · {f.matchesCommit?'HEAD blob과 같은 바이트':'HEAD blob 대응 미확인 또는 다른 바이트'}{repository&&f.matchesCommit&&<> <button type="button" className="board-button" aria-disabled={busy} style={{minHeight:44}} aria-label={`${f.path} 변경 줄 확인`} onClick={()=>void compareLines(f)}>변경 줄 확인</button></>}</li>)}</ul>{lines&&repository&&<TaskFileDiffView receipt={lines} repository={repository}/>}<p>검사: {report.checks.state==='passed'?'같은 commit의 수집 검사 통과':report.checks.state==='failed'?'수집 검사 실패':'검사 미확인'}. 필수 검사 전체·배포 성공 인증은 아닙니다. {report.checks.url&&<a href={`${report.checks.url}/files`} target="_blank" rel="noreferrer">PR 변경 파일 확인</a>}</p>{task.pullRequestUrl&&<FileCheckAnnotationsView annotations={report.annotations} files={report.capture.files} head={report.capture.head} pullRequestUrl={task.pullRequestUrl}/>}<p>검토: {report.review==='confirmed-manual'?'현재 파일 근거에 연결한 수동 수정 반영 확인':'현재 근거의 수동 검토 확인 없음'}.</p>
    {reviews.map(c=><button className="board-button" type="button" key={c.id} aria-disabled={busy} onClick={()=>void request('review',{collaborationId:c.id})}>이 파일 근거에 검토 반영 기록 연결 · {c.reviewerSessionId}</button>)}
    <label><input type="checkbox" checked={report.gateEnabled} disabled={busy} onChange={e=>{const enabled=e.target.checked;setReport({...report,gateEnabled:enabled});void request('gate',{enabled});}}/>이 작업의 새 소유 실행에 근거 게이트 적용</label><p>선택하면 시작 직전 파일·산출물·수동 검토·같은 commit의 검사·선행·슬롯을 다시 확인합니다. 기존 관찰 세션을 제어하지 않습니다.</p>
    <button type="button" className="board-button" aria-disabled={busy} onClick={()=>{if(!pending.current&&window.confirm('이 작업의 파일 근거·수동 구간 기록과 선택한 실행 게이트를 삭제할까요? 원본 파일과 작업 카드는 유지됩니다.'))void request('forget');}}>이 작업의 파일 근거 삭제</button>
    <details><summary>기록상 파일 도구 구간</summary><p>선택 파일과 물리 식별자가 같은 최근 최대2,000건의 보관 기록만 대조합니다. 명시적인 파일 관측을 켠 뒤 받은 편집 요청에만 근거가 생깁니다. 실제 쓰기·충돌·소유권을 인증하지 않습니다.</p><p>이 세션의 확인 가능한 구간 {report.observedFiles.intervals.length}개 · 미확인 기록 {report.observedFiles.unconfirmed}개.{report.observedFiles.limited&&' 계산 상한에 도달해 일부 기록은 미평가입니다.'}</p>{report.observedFiles.overlaps.length?<ul>{report.observedFiles.overlaps.map((o,i)=><li key={`${o.leftKey}:${o.rightKey}:${i}`}>세션 {o.rightSessionId}와 물리 파일 {o.fileCount}개의 {o.kind==='recorded-duration'?'보관된 시작/종료 구간이 겹칩니다.':'열린 도구 요청 기록이 있습니다.'} 참고 안내이며 자동 중단하지 않습니다.</li>)}</ul>:<p>이 제한 기록에서 겹침 근거 미확인 · 실제 겹침 없음이라는 뜻은 아닙니다.</p>}</details>
    <details><summary>선택 파일의 수동 작업 구간</summary><p>구간은 사용자가 여기에서 시작·종료한 선언입니다. 실제 파일 편집·현재 활동은 관측하지 않았으며 실제 편집 겹침은 미평가입니다.</p><button type="button" className="board-button" aria-disabled={busy} onClick={()=>void request('interval-start')}>선택 파일 작업 구간 선언 시작</button><ul>{report.intervals.map(i=><li key={i.id}>{i.startedAt} → {i.endedAt||'종료 선언 없음'}{!i.endedAt&&<button type="button" className="board-button" aria-disabled={busy} onClick={()=>void request('interval-end',{intervalId:i.id})}>이 구간 선언 종료</button>}</li>)}</ul>{report.overlaps.length?<ul aria-label="수동 선언 구간 겹침">{report.overlaps.map(i=><li key={i.intervalId}>다른 작업 {i.otherTaskId} · 세션 {i.otherSessionId}의 열린 선언과 물리 파일 {i.fileCount}개가 겹칩니다. 잠금·소유권·실제 편집 판정은 아닙니다.</li>)}</ul>:<p>현재 보관된 선언에서 같은 물리 파일의 열린 구간 겹침 없음 · 실제 충돌 없음이라는 뜻은 아닙니다.</p>}</details>
   </>}
  </section>}
 </>}</details>;
}
