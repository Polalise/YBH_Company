import {useEffect,useRef,useState} from 'react';
import type {OfficeTask} from '../shared/contracts.ts';
import {activeRunStates,runLabels,type ExecutionReview,type ExecutionView,type OwnedRun} from '../shared/execution.ts';
import './execution.css';
import {OwnedBudgetSummary} from './OwnedBudgetSummary.tsx';
import {UsageLedgerPanel} from './UsageLedgerPanel.tsx';
export function ExecutionPanel({tasks,projectId,idPrefix=''}:{tasks:OfficeTask[];projectId:string;idPrefix?:string}){
 const [open,setOpen]=useState(false),[view,setView]=useState<ExecutionView|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[taskId,setTaskId]=useState(''),[rootId,setRootId]=useState(''),[review,setReview]=useState<ExecutionReview|null>(null),[answers,setAnswers]=useState<Record<string,string>>({});
 const [experiment,setExperiment]=useState(false),[employeeId,setEmployeeId]=useState(''),[optionIds,setOptionIds]=useState<string[]>([]);
 const [usageRunId,setUsageRunId]=useState<string|null>(null);
 const [pollError,setPollError]=useState('');
 const requestKey=useRef<string|null>(null),inFlight=useRef(false),generation=useRef(0);
 const pendingAnswers=useRef(new Map<string,symbol>());
 useEffect(()=>setUsageRunId(null),[projectId]);
 useEffect(()=>{requestKey.current=null;setReview(null);generation.current++;},[taskId,rootId,projectId,tasks.find(t=>t.id===taskId)?.revision,experiment,employeeId,optionIds]);
 useEffect(()=>{if(!open)return;let stopped=false,loading=false,controller:AbortController|undefined;
  const load=async()=>{if(stopped||loading||inFlight.current)return;loading=true;const own=generation.current;controller=new AbortController();
   try{const r=await fetch('/api/execution',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});if(!r.ok)throw Error();
    const data=await r.json() as ExecutionView;if(!Array.isArray(data?.runs)||!Array.isArray(data.roots))throw Error();
    if(!stopped&&own===generation.current){
     const available=new Set(data.runs.filter(run=>run.resultAvailable).map(run=>run.id));
     for(const id of pendingAnswers.current.keys())if(!available.has(id))pendingAnswers.current.delete(id);
     setAnswers(old=>Object.fromEntries(Object.entries(old).filter(([id])=>available.has(id))));
     setView(data);setPollError('');
    }
   }catch{if(!stopped&&own===generation.current)setPollError('실행 상태를 읽지 못했습니다. 로컬 관제에서 새로고침해 주세요. 새 시작 요청은 자동으로 보내지 않습니다.');}finally{loading=false;}
  };
  void load();const timer=setInterval(()=>void load(),2500);return()=>{stopped=true;controller?.abort();clearInterval(timer);};
 },[open]);
 async function executionRequest(body?:{type:'prepare'|'start'|'cancel';[key:string]:unknown},previewId?:string){if(inFlight.current)return;inFlight.current=true;setBusy(true);setError('');const own=++generation.current;
  if(body?.type==='prepare'||previewId)setReview(null);
  try{const response=await fetch(previewId?'/api/execution?preview='+encodeURIComponent(previewId):'/api/execution',{signal:AbortSignal.timeout(15000),...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify(body)}:{})});
   const data=await response.json();
   if(!response.ok){
    if(own===generation.current&&(previewId||body?.reportStyle||body?.confirmation)&&(response.status===403||response.status===409)){setReview(null);requestKey.current=null;}
    throw Error(typeof data.error==='string'?data.error:'요청을 처리하지 못했습니다.');
   }
   if(own===generation.current){
    if(body?.type==='prepare'||previewId)setReview(data);
    if(body?.confirmation)requestKey.current=null;
    if(!previewId){const {reportPreview:_,...run}=data as ExecutionReview;setView(current=>current?{...current,runs:[run,...current.runs.filter(r=>r.id!==run.id)]}:current);}
   }
  }catch(e){if(own===generation.current)setError(e instanceof Error?e.message:'요청 결과가 불명확합니다. 상태를 새로고침해 주세요.');}
  finally{inFlight.current=false;setBusy(false);}
 }
 const choices=tasks.filter(t=>t.state!=='completed'&&(projectId==='all'||t.projectId===projectId));
 const task=choices.find(t=>t.id===taskId),roots=view?.roots.filter(r=>r.projectId===task?.projectId)||[],shown=view?.runs.filter(r=>projectId==='all'||r.projectId===projectId)||[],active=view?.blockedByMeeting||view?.runs.some(r=>activeRunStates.includes(r.state));
 const currentReview=review&&view?.runs.find(r=>r.id===review.id)||review;
 const preview=review?.reportPreview;
 const previewValid=preview&&Date.now()<Date.parse(preview.expiresAt)&&
  tasks.some(card=>card.id===review.taskId&&card.revision===review.taskRevision)&&
  view?.roots.some(root=>root.id===review.rootId&&root.projectId===review.projectId&&root.path===review.cwd)&&
  view.reportStyle?.employees.some(employee=>employee.id===preview.employee.id&&employee.profileVersion===preview.employee.profileVersion);
 const selectedEmployee=view?.reportStyle?.employees.find(employee=>employee.id===employeeId);
 function prepare(){
  if(!task)return;
  requestKey.current??=crypto.randomUUID();
  void executionRequest({type:'prepare',requestKey:requestKey.current,taskId,taskRevision:task.revision,rootId,...(experiment?{reportStyle:{employeeId,optionIds}}:{})});
 }
 async function answer(run:OwnedRun){
  const request=Symbol();
  pendingAnswers.current.set(run.id,request);
  try{
   const response=await fetch('/api/execution?result='+encodeURIComponent(run.id));
   const value=await response.json();if(!response.ok)throw Error(value.error||'응답을 읽을 수 없습니다.');
   if(pendingAnswers.current.get(run.id)===request)setAnswers(old=>({...old,[run.id]:value.text}));
  }catch(e){if(pendingAnswers.current.get(run.id)===request)setError(e instanceof Error?e.message:'응답을 읽을 수 없습니다.');}
  finally{if(pendingAnswers.current.get(run.id)===request)pendingAnswers.current.delete(run.id);}
 }
 return <details className="execution-panel" onToggle={e=>setOpen(e.currentTarget.open)}><summary>사용자 시작형 단일 실행</summary>
  <p>관제 앱이 새로 만든 Codex 실행만 관리합니다. 기존 세션에는 명령을 보내지 않습니다.</p>
  {pollError&&<p className="execution-error" role="alert">{pollError}</p>}
  {error&&<p className="execution-error" role="alert">{error}</p>}
  {!view?<p>열면 로컬 실행 설정과 기록을 확인합니다.</p>:<>
   <p>{view.reason}</p>
   <OwnedBudgetSummary report={view.budget}/>
   {active&&<p role="status">실행 중이거나 종료 확인이 필요한 실행이 있어 새 시작을 막고 있습니다.</p>}
   {view.enabled&&<fieldset disabled={busy}><legend>실행할 작업과 위치</legend><label>작업 카드<select aria-label="작업 카드" value={taskId} onChange={e=>{setTaskId(e.target.value);setRootId('');}}><option value="">작업 선택</option>{choices.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label><label>허용된 별도 worktree<select aria-label="허용된 별도 worktree" value={rootId} onChange={e=>setRootId(e.target.value)}><option value="">위치 선택</option>{roots.map(r=><option key={r.id} value={r.id}>{r.path}</option>)}</select></label>
    {(view.reportStyle||experiment)&&<label>실행 모드<select aria-label="실행 모드" value={experiment?'report':'ordinary'} onChange={e=>setExperiment(e.target.value==='report')}><option value="ordinary">일반 실행</option><option value="report" disabled={!view.reportStyle}>보고 말투 실험</option></select></label>}
    {experiment&&view.reportStyle&&<>
     <label>보고 지침을 연결할 직원<select aria-label="보고 지침을 연결할 직원" value={employeeId} onChange={e=>setEmployeeId(e.target.value)}><option value="">직원 선택</option>{view.reportStyle.employees.map(employee=><option key={employee.id} value={employee.id}>{employee.name} · {employee.id} · v{employee.profileVersion}</option>)}</select></label>
     <fieldset><legend>보고 작성 지침</legend>{view.reportStyle.options.map(option=><label key={option.id}><span><input type="checkbox" checked={optionIds.includes(option.id)} onChange={e=>setOptionIds(e.target.checked?[...optionIds,option.id]:optionIds.filter(id=>id!==option.id))}/> {option.label}</span></label>)}</fieldset>
     {!view.reportStyle.employees.length&&<p>직원 탭에서 프로필을 저장한 직원을 선택할 수 있습니다.</p>}
    </>}
    <button type="button" className="board-button" disabled={!task||!rootId||experiment&&(!selectedEmployee||!optionIds.length)} onClick={prepare}>실행 내용 확인</button></fieldset>}
   {currentReview&&<section className="execution-review" aria-label="실행 전 확인"><h3>{currentReview.title}</h3><p>{currentReview.cwd}</p><p>모델 {currentReview.model||(preview?'Codex 로컬 기본값 · 사전 미확인':view.model)} · 읽기 전용 · {view.maxRuntimeSeconds}초 뒤 중단 요청</p><p>작업 카드 버전 {currentReview.taskRevision}</p><ul>{currentReview.criteria.map((v,i)=><li key={i}>{v}</li>)}</ul>
    {previewValid&&<><p>직원 {preview.employee.name} · <code>{preview.employee.id}</code> · 프로필 v{preview.employee.profileVersion} · 지침 형식 v{preview.formatVersion}</p><p>아래에 표시된 구획을 작업 지시문에 추가해 전송합니다.</p><pre className="execution-answer">{preview.instruction}</pre></>}
    {preview&&!previewValid&&currentReview.state==='prepared'&&<p role="status">준비한 실행의 조건이 바뀌었거나 확인이 만료됐습니다. 실행 내용을 다시 준비해 주세요.</p>}
    <p>현재 Codex 계정의 사용량을 소비합니다. 저장소 파일 쓰기·MCP·웹 검색은 차단합니다. 설치 런타임의 읽기 전용 정책은 현재 계정이 읽을 수 있는 파일을 허용하며 이 폴더만 읽게 격리하지는 않습니다.</p><p>수신한 공개 답변은 현재 서버 메모리에만 최대 8 KiB 보관합니다. 반환은 카드 완료나 테스트 통과를 뜻하지 않습니다.</p>
    {preview&&!previewValid&&currentReview.state==='prepared'&&<button type="button" className="board-button" disabled={busy} onClick={()=>{requestKey.current=null;setReview(null);}}>새 준비 선택</button>}
    <button type="button" className="board-button" disabled={busy||active||currentReview.state!=='prepared'||!view.enabled||!!currentReview.reportStyle&&!previewValid} onClick={()=>void executionRequest({type:'start',runId:currentReview.id,...(preview?{confirmation:preview.confirmation}:{})})}>{currentReview.reportStyle?'확인하고 시작':'읽기 전용 Codex 실행 시작'}</button></section>}
   <div className="execution-runs" aria-label="소유 실행 기록">{shown.slice(0,30).map(run=><article key={run.id} data-run-id={run.id}><h3>{run.title} · {runLabels[run.state]}</h3><p>{run.note}</p><p><time dateTime={run.updatedAt}>{new Date(run.updatedAt).toLocaleString('ko-KR')}</time> · 작업 카드 {run.taskId.slice(-8)}</p>
    {tasks.some(t=>t.id===run.taskId)&&<a href={`#${idPrefix}task-${run.taskId}`}>작업 카드로</a>}
    {run.state==='prepared'&&<button type="button" className="board-button" disabled={busy} onClick={()=>run.reportStyle?void executionRequest(undefined,run.id):setReview(run)}>이 준비 내용 확인</button>}
    {view.enabled&&activeRunStates.includes(run.state)&&run.state!=='unconfirmed'&&run.controllable&&<button type="button" className="board-button" disabled={busy||run.state==='cancelling'} onClick={()=>void executionRequest({type:'cancel',runId:run.id})}>이 소유 실행 중단 요청</button>}
    {run.reportAttribution&&<p>보고 생성 당시 직원 ID <code>{run.reportAttribution.employeeId}</code> · 프로필 v{run.reportAttribution.profileVersion}</p>}
    {run.reportAttribution&&run.resultAvailable===false&&<p>보고 본문은 현재 서버 메모리에 없습니다.</p>}
    {run.resultAvailable&&<button type="button" className="board-button" onClick={()=>void answer(run)}>{run.reportStyle?'생성된 보고 보기':'이 실행의 응답 보기'}</button>}
    {run.resultAvailable!==false&&answers[run.id]&&<>{run.reportStyle&&<h4>생성된 보고</h4>}<pre className="execution-answer">{answers[run.id]}</pre></>}
    <details><summary>실행 근거와 식별자</summary><p>위치 {run.cwd}</p><p>실행 ID <code>{run.id}</code></p><p>thread <code>{run.threadId||'미제공'}</code></p><p>turn <code>{run.turnId||'미제공'}</code></p><p>모델 {run.model||'실행 전 · 로컬 기본값'}</p><p>명령 결과 {run.commandResults.length}개 · 실패 {run.commandResults.filter(v=>v.exitCode!==null&&v.exitCode!==0).length}개 · 결과 미확인 {run.commandResults.filter(v=>v.exitCode===null).length}개</p>{run.commandResultsLimited&&<p>앞선 20개 이후의 명령 결과는 보관 상한으로 제외되었습니다. 전체 검증 결과가 아닙니다.</p>}{run.resultHash&&<p>응답 SHA-256 <code>{run.resultHash}</code></p>}</details>
    {run.threadId?<><p>이 실행의 실제 공급자 thread ID로 보관 원장을 명시 조회합니다. 표본 부재는 비용 0이 아니며 계정 청구·부모/자식 합계와 예산 허가로 사용하지 않습니다.</p><button type="button" className="board-button" onClick={()=>setUsageRunId(run.id)}>이 소유 스레드의 사용량 근거 보기</button>{usageRunId===run.id&&<UsageLedgerPanel key={`${run.id}:${run.threadId}`} session={{id:run.threadId,provider:'codex',projectId:run.projectId}}/>}</>:<p>공급자 thread ID 미제공 · 이 소유 실행의 사용량·비용 미확인</p>}
   </article>)}{!shown.length&&<p>현재 조회 범위에 소유 실행이 없습니다. 완료 기준이 있는 작업 카드를 준비하고 허용된 위치를 선택하세요.</p>}<p>전체 최근 30개 범위와 진행 중 실행을 프로젝트로 거릅니다. 서버는 최대 500개 기록을 보관합니다.</p></div>
  </>}
 </details>;
}
