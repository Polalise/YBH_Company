import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {OfficeTask} from '../shared/contracts.ts';
import {activeMeetingStates,meetingLabels,type MeetingView,type ReviewMeeting,type ReviewSpeech} from '../shared/meetings.ts';
import './meetings.css';
import {OwnedBudgetSummary} from './OwnedBudgetSummary.tsx';
const positionLabels={no_blocker_found:'차단점 발견 없음 · 모델 의견',needs_changes:'수정 필요 의견',cannot_assess:'판단 불가'};
const peerLabels={not_applicable:'첫 발언',agrees:'앞선 발언에 동의',disagrees:'앞선 발언과 의견 차이',unclear:'동의 여부 불명확'};
async function request(url:string,body?:unknown){
 const response=await fetch(url,{signal:AbortSignal.timeout(body?15000:10000),...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify(body)}:{})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'회의 요청을 처리하지 못했습니다.');return data;
}
function Conclusion({meeting,busy,onSave}:{meeting:ReviewMeeting;busy:boolean;onSave:(body:unknown)=>Promise<unknown>}){
 const [decision,setDecision]=useState('hold'),[note,setNote]=useState('');
 async function submit(e:FormEvent){e.preventDefault();await onSave({type:'conclude',meetingId:meeting.id,revision:meeting.revision,decision,note});}
 return <details><summary>사용자 결론 기록</summary><form onSubmit={submit}><fieldset disabled={busy}><label>결정<select aria-label="결정" value={decision} onChange={e=>setDecision(e.target.value)}><option value="hold">보류</option><option value="changes">수정 요청</option><option value="accept" disabled={meeting.state!=='returned'}>이 버전의 검토 수용</option></select></label><label>직접 확인한 근거<textarea required rows={2} maxLength={1500} value={note} onChange={e=>setNote(e.target.value)}/></label><button className="board-button" type="submit">결론 저장</button></fieldset></form></details>;
}
export function MeetingPanel({tasks,projectId}:{tasks:OfficeTask[];projectId:string}){
 const [open,setOpen]=useState(false),[view,setView]=useState<MeetingView|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[fresh,setFresh]=useState(false);
 const [pollError,setPollError]=useState('');
 const [taskId,setTaskId]=useState(''),[rootId,setRootId]=useState(''),[relativePath,setPath]=useState(''),[preview,setPreview]=useState<{meeting:ReviewMeeting;text:string;hash:string}|null>(null),[consent,setConsent]=useState(false),[responses,setResponses]=useState<Record<string,ReviewSpeech[]>>({});
 const inFlight=useRef(false),epoch=useRef(0),requestKey=useRef<string|null>(null);
 const pendingResponses=useRef(new Map<string,symbol>());
 const task=tasks.find(t=>t.id===taskId);
 useEffect(()=>{epoch.current++;requestKey.current=null;setPreview(null);setConsent(false);},[projectId,taskId,rootId,relativePath,task?.revision]);
 useEffect(()=>{if(!open)return;let stopped=false,loading=false;
  async function load(){if(stopped||loading||inFlight.current)return;loading=true;const own=epoch.current;
   try{const data=await request('/api/meetings') as MeetingView;if(!Array.isArray(data?.meetings)||!Array.isArray(data.roots))throw Error();
    if(!stopped&&own===epoch.current){
     const available=new Set(data.meetings.filter(meeting=>meeting.responsesAvailable).map(meeting=>meeting.id));
     for(const id of pendingResponses.current.keys())if(!available.has(id))pendingResponses.current.delete(id);
     setResponses(old=>Object.fromEntries(Object.entries(old).filter(([id])=>available.has(id))));
     setView(data);setFresh(true);setPollError('');
    }
   }catch{if(!stopped&&own===epoch.current){setFresh(false);setPollError('회의 상태를 읽지 못했습니다. 시작 요청을 재전송하지 않습니다.');}}finally{loading=false;}
  }
  void load();const timer=setInterval(()=>void load(),2000);return()=>{stopped=true;clearInterval(timer);};
 },[open]);
 async function action(body:unknown){if(inFlight.current)return;inFlight.current=true;setBusy(true);setError('');const own=++epoch.current;
  try{const m=await request('/api/meetings',body) as ReviewMeeting;
   if(own===epoch.current){setView(v=>v?{...v,busy:activeMeetingStates.includes(m.state)||v.meetings.some(other=>other.id!==m.id&&activeMeetingStates.includes(other.state)),meetings:[m,...v.meetings.filter(old=>old.id!==m.id)]}:v);
    if((body as {type:string}).type==='prepare'){setConsent(false);const data=await request('/api/meetings?preview='+encodeURIComponent(m.id));if(own===epoch.current)setPreview(data);}}
   return m;
  }catch(e){if(own===epoch.current)setError(e instanceof Error?e.message:'요청 결과 미확인 · 최신 상태를 확인해 주세요.');}
  finally{inFlight.current=false;setBusy(false);}
 }
 async function showPreview(m:ReviewMeeting){if(inFlight.current)return;inFlight.current=true;setBusy(true);setConsent(false);setPreview(null);setError('');const own=++epoch.current;
  try{const data=await request('/api/meetings?preview='+encodeURIComponent(m.id));if(own===epoch.current)setPreview(data);}catch(e){setError(e instanceof Error?e.message:'파일 확인 실패');}finally{inFlight.current=false;setBusy(false);}}
 async function showResponses(m:ReviewMeeting){
  const own=Symbol();
  pendingResponses.current.set(m.id,own);
  try{
   const data=await request('/api/meetings?result='+encodeURIComponent(m.id));
   if(pendingResponses.current.get(m.id)===own)setResponses(old=>({...old,[m.id]:data.responses}));
  }catch(e){if(pendingResponses.current.get(m.id)===own)setError(e instanceof Error?e.message:'발언 읽기 실패');}
  finally{if(pendingResponses.current.get(m.id)===own)pendingResponses.current.delete(m.id);}
 }
 const choices=tasks.filter(t=>t.artifact&&t.state!=='completed'&&(projectId==='all'||t.projectId===projectId)),shown=view?.meetings.filter(m=>projectId==='all'||m.projectId===projectId)||[];
 const current=preview&&(view?.meetings.find(m=>m.id===preview.meeting.id)||preview.meeting);
 return <details className="meeting-panel" onToggle={e=>setOpen(e.currentTarget.open)}><summary>자동 검토 회의 · 2역할 실험</summary>
  <p>요구사항 검토 → 반례·대안 검토, 최대 두 발언으로 종료합니다. AI 역할이며 관찰 중인 직원의 참석이나 독립된 사람의 검증을 뜻하지 않습니다.</p>
  {pollError&&<p className="execution-error" role="alert">{pollError}</p>}
  {error&&<p className="execution-error" role="alert">{error}</p>}
  {!view?<p>열면 로컬 회의 설정과 기록을 확인합니다.</p>:<>
   <p>{view.reason}</p><OwnedBudgetSummary report={view.budget}/>{!view.enabled&&<p>기본값은 꺼짐입니다. 로컬 실행 설정의 enabled와 meetingsEnabled를 모두 켜야 시작할 수 있습니다.</p>}
   {view.busy&&<p role="status">소유 실행 또는 회의의 종료 확인 전입니다. 새 회의를 시작할 수 없습니다.</p>}
   {view.enabled&&<form onSubmit={e=>{e.preventDefault();requestKey.current??=crypto.randomUUID();void action({type:'prepare',requestKey:requestKey.current,taskId,taskRevision:task?.revision,rootId,relativePath});}}><fieldset disabled={busy}><legend>검토할 파일 한 개</legend>
    <label>산출물이 있는 작업<select aria-label="산출물이 있는 작업" required value={taskId} onChange={e=>{setTaskId(e.target.value);setRootId('');}}><option value="">작업 선택</option>{choices.map(t=><option key={t.id} value={t.id}>{t.title} · {t.artifact!.version}</option>)}</select></label>
    <label>검토 위치<select aria-label="검토 위치" required value={rootId} onChange={e=>setRootId(e.target.value)}><option value="">별도 worktree 선택</option>{view.roots.filter(r=>r.projectId===task?.projectId).map(r=><option key={r.id} value={r.id}>{r.path}</option>)}</select></label>
    <label>파일 상대 경로<input required maxLength={300} value={relativePath} placeholder="docs/review.md" onChange={e=>setPath(e.target.value)}/></label><p>UTF-8 텍스트 한 개 · 최대 32 KiB / 1500줄 · 숨김·설정·의존성 파일 제외</p><button className="board-button" type="submit">파일 내용 확인 · 모델 호출 없음</button>
   </fieldset></form>}
   {preview&&current&&<section className="meeting-preview" aria-label="회의 시작 전 확인"><h3>{current.title} · {current.artifact.version}</h3><p>{current.relativePath} · {current.bytes}바이트 · {current.lines}줄</p><p>모델 {view.model} · 최대 두 번 호출하며 현재 Codex 계정 사용량을 소비합니다. 총 토큰·금액 상한은 설정하지 않습니다.</p><p>아래 전체 텍스트와 작업 제목·완료 기준, 둘째 역할에는 첫 발언을 전송합니다. 민감한 내용이 없는지 확인해 주세요. 런타임은 읽기 전용이며 현재 계정이 읽을 수 있는 다른 파일까지 격리하지 않습니다.</p>
    <ul>{current.criteria.map((criterion,i)=><li key={i}>{criterion}</li>)}</ul><pre>{preview.text}</pre><p className="meeting-hash">SHA-256 {preview.hash}</p><label className="meeting-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>이 파일 버전의 전체 내용과 작업 기준 전송을 확인했습니다.</label>
    <button type="button" className="board-button" disabled={busy||!fresh||!consent||view.busy||!view.enabled||current.state!=='prepared'} onClick={()=>void action({type:'start',meetingId:current.id,confirmHash:preview.hash})}>두 역할 검토 시작</button>
   </section>}
   <div className="meeting-records" aria-label="자동 검토 회의 기록">{shown.map(m=><article key={m.id} data-meeting-id={m.id}><h3>{m.title} · {meetingLabels[m.state]}</h3><p>{m.artifact.name} @ {m.artifact.version} · {m.relativePath}</p><p>{m.note}</p>
    <ol>{m.roles.map((role,i)=><li key={role.name}><strong>{role.name}</strong> · {role.state==='waiting'?'발언 전':role.state==='running'?'실행 중':role.state==='failed'?'발언 실패':'발언 반환'}{role.position&&<p>{positionLabels[role.position]} · {peerLabels[role.peerResponse!]}</p>}{m.responsesAvailable!==false&&responses[m.id]?.[i]?.findings.map((f,j)=><p key={j}>원문 {f.line}줄 · {f.note}</p>)}</li>)}</ol>
    {m.state==='prepared'&&<button type="button" className="board-button" disabled={busy} onClick={()=>void showPreview(m)}>이 파일 버전 확인</button>}
    {m.controllable&&activeMeetingStates.includes(m.state)&&<button type="button" className="board-button" disabled={busy||m.state==='cancelling'} onClick={()=>void action({type:'cancel',meetingId:m.id})}>남은 발언 중단 요청</button>}
    {m.responsesAvailable&&<button type="button" className="board-button" onClick={()=>void showResponses(m)}>반환된 발언 보기</button>}
    {m.conclusion&&<p>사용자 결론 · {m.conclusion.decision==='accept'?'검토 수용':m.conclusion.decision==='changes'?'수정 요청':'보류'} · {m.conclusion.note}</p>}
    {view.enabled&&!activeMeetingStates.includes(m.state)&&m.state!=='prepared'&&<Conclusion meeting={m} busy={busy} onSave={action}/>}
    <details><summary>버전·실행 근거</summary><p className="meeting-hash">SHA-256 {m.hash}</p><p>카드 revision {m.taskRevision} · 회의 {m.id}</p>{m.roles.map(role=><p key={role.name}>{role.name} · 소유 실행 {role.runId||'미시작'} · 응답 해시 {role.hash||'미반환'}</p>)}</details>
   </article>)}{!shown.length&&<p>현재 프로젝트 범위의 자동 검토 회의가 없습니다.</p>}</div>
   <p>동의·차이 표시는 모델의 자기 보고입니다. 자동 합의·카드 완료·테스트 통과로 처리하지 않습니다. 파일 원문과 발언 본문은 DB에 저장하지 않으며, 발언은 최근 20회의 서버 메모리에만 남습니다. 단일 실행 기록에도 최대 20개 응답이 남을 수 있고 재시작하면 본문은 사라집니다.</p>
  </>}
 </details>;
}
