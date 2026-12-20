import {directoryViewIssue} from '../shared/directory-view.ts';
import {EMPTY_DIRECTORY} from '../shared/directory.ts';
import {useEffect,useRef,useState} from 'react';
import type {Project} from '../shared/contracts.ts';
import type {DirectoryController} from './use-directory.ts';
import {memoryProposal,searchMemory,selectMemory,validateMemory,type MemoryScope,type MemorySelection} from '../shared/memory.ts';
import {memoryChecks,memoryKinds,memorySubjects} from '../shared/memory-record.ts';
import {directoryMemoryVersion} from './directory-state.ts';
import './memory.css';
const ageLabel={current:'90일 이내 수정',old:'90일 이상 지난 기록 · 현재 기준 재확인', 'unknown-time':'수정 시각 확인 필요'};
const fieldLabel={title:'제목',text:'본문',provenance:'출처'};
export function MemoryPanel({controller:c,projects}:{controller:DirectoryController;projects:Project[]}){
 const sourceIssue=directoryViewIssue(c.directory),d=sourceIssue?EMPTY_DIRECTORY:c.directory,[open,setOpen]=useState(false),[scope,setScope]=useState<MemoryScope>({projectId:'',employeeId:'all',query:'',includeOld:true}),[selection,setSelection]=useState<MemorySelection|null>(null),[verified,setVerified]=useState<{selection:MemorySelection;at:number;version:string}|null>(null),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[now,setNow]=useState(Date.now);
 const version=directoryMemoryVersion(d),pending=useRef(false),epoch=useRef(0);useEffect(()=>{epoch.current++;},[version]);
 useEffect(()=>{if(!open||sourceIssue)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[open,d.generation,d.revision,sourceIssue]);
 useEffect(()=>{if(sourceIssue){epoch.current++;setSelection(null);setVerified(null);setFeedback('');}},[sourceIssue]);
 if(sourceIssue)return null;
 const result=searchMemory(d,scope,now),sameScope=(s:MemorySelection)=>JSON.stringify(s.scope)===JSON.stringify(scope);
 let selectionValid=false,proposal:ReturnType<typeof memoryProposal>|undefined;
 try{if(selection&&sameScope(selection)){validateMemory(d,selection,now);selectionValid=true;}if(verified?.version===version&&sameScope(verified.selection)&&!c.error&&!c.uncertain){validateMemory(d,verified.selection,now);proposal=memoryProposal(d,verified.selection,verified.at);}}catch{/* Source changes revoke derived proposals rather than retaining deleted text. */}
 const projectChoices=[...projects.map(p=>({id:p.id,name:p.name})),...[...new Set(d.notes.map(n=>n.projectId))].filter(id=>!projects.some(p=>p.id===id)).map(id=>({id,name:`미등록·비활성 ${id}`}))];
 const change=(patch:Partial<MemoryScope>)=>{epoch.current++;setScope(old=>({...old,...patch}));setSelection(null);setVerified(null);setFeedback('');};
 const choose=(noteId:string,checked:boolean)=>{try{const ids=selectionValid?selection!.ids:[];setSelection(selectMemory(d,scope,checked?[...ids,noteId]:ids.filter(v=>v!==noteId),Date.now()));setVerified(null);setFeedback('');}catch(e){if(!checked&&selection?.ids.length===1){setSelection(null);setVerified(null);setFeedback('');}else setFeedback(e instanceof Error?e.message:'선택을 확인해 주세요.');}};
 async function verify(copy:boolean){if(pending.current||c.busy||!selectionValid||!selection)return;pending.current=true;setBusy(true);setFeedback('');const startEpoch=epoch.current;try{const fresh=await c.refresh();if(startEpoch!==epoch.current||fresh&&directoryMemoryVersion(fresh)!==version)throw Error('검색 범위나 저장 목록이 바뀌어 제안 확인을 중단했습니다.');if(!fresh)throw Error('최신 저장 목록을 확인하지 못해 제안 확인을 중단했습니다.');const at=Date.now(),value=memoryProposal(fresh,selection,at);setVerified({selection,at,version});
   if(copy){try{await navigator.clipboard.writeText(JSON.stringify(value,null,2));setFeedback('확인한 버전의 제안을 복사했습니다. 실행은 별도 작업 카드에서 직접 검토하세요.');}catch{setFeedback('클립보드에 쓸 수 없습니다. 아래 확인 제안 텍스트를 직접 복사할 수 있습니다.');}}
   else setFeedback('최신 저장 목록의 버전과 선택 근거를 확인했습니다. 자동 실행하지 않습니다.');
  }catch(e){setVerified(null);setFeedback(e instanceof Error?e.message:'확인 제안을 만들 수 없습니다.');}finally{pending.current=false;setBusy(false);}}
 return <details className="memory-panel" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>프로젝트 기억 검색 · 확인 제안</summary>
  <p>이 연결에서 볼 수 있는 수동 노트의 원문을 검색합니다. 직원 분류는 검색 결과를 좁힙니다.</p>
  <fieldset disabled={busy||c.busy}><div className="memory-fields"><label>기억 프로젝트<select aria-label="기억 프로젝트" value={scope.projectId} onChange={e=>change({projectId:e.target.value})}><option value="">프로젝트 선택</option>{projectChoices.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <label>기억 직원 분류<select aria-label="기억 직원 분류" value={scope.employeeId} onChange={e=>change({employeeId:e.target.value})}><option value="all">프로젝트 전체 노트</option><option value="common">프로젝트 공통 노트만</option>{d.employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.id.slice(-8)}</option>)}</select></label>
   <label>기억 검색어<input aria-label="기억 검색어" maxLength={200} value={scope.query} placeholder="예: 배포 검증 · 최대 8단어" onChange={e=>change({query:e.target.value})}/></label>
  </div><label className="memory-check"><input type="checkbox" checked={scope.includeOld} onChange={e=>change({includeOld:e.target.checked})}/>오래된 기록·시각 미확인 기록 포함</label></fieldset>
  <p>제목·출처·본문의 모든 검색어 일치 순서 · 최대 20개 표시. 대체되었거나 유효 기간 밖인 기록은 수동 노트 목록에서 확인하세요.</p>
  {(c.error||c.uncertain)&&<p className="staff-warning">저장 목록 확인 필요 · 받은 원문을 표시하며 제안 복사는 최신 확인을 통과해야 합니다.</p>}
  {result.error?<p role="status">{result.error}</p>:<p role="status">검색 결과 {result.total}개{result.total>20?' · 앞선 20개만 표시, 검색어를 좁혀 주세요.':''}</p>}
  <ul className="memory-results">{result.hits.map(h=><li key={h.note.id} data-memory-note-id={h.note.id}>
   <label className="memory-check"><input type="checkbox" disabled={busy||c.busy} aria-label={`${h.note.title} 근거 선택`} checked={!!(selectionValid&&selection?.ids.includes(h.note.id))} onChange={e=>choose(h.note.id,e.target.checked)}/><strong>{h.note.title}</strong></label>
   <p>사용자 작성 · {ageLabel[h.age]}</p>
   {h.note.memory&&<p>{memoryKinds[h.note.memory.kind]} · {memorySubjects[h.note.memory.subject]} · {memoryChecks[h.note.memory.check]} · 알게 된 날짜 {h.note.memory.learnedOn}</p>}
   <p>원문 출처: {h.note.provenance}</p><p>수정 {h.note.updatedAt} · 노트 ID {h.note.id}</p><p>{h.note.employeeId?`직원 분류 ${d.employees.find(e=>e.id===h.note.employeeId)?.name||h.note.employeeId}`:'프로젝트 공통'}{h.fields.length?` · 일치: ${h.fields.map(f=>fieldLabel[f]).join('·')}`:''}</p>
   <p className="memory-preview">{h.preview}{Array.from(h.note.text).length>220?'…':''}</p><details><summary>현재 원문 전체</summary><p className="memory-source">{h.note.text}</p></details>
   <button type="button" disabled={!c.canEdit||c.busy||c.uncertain||!projects.some(p=>p.id===h.note.projectId)} onClick={()=>c.openNote(h.note.projectId,h.note)}>{h.note.memory?'원문 정정 작성':'원문 노트 수정'}</button>
  </li>)}</ul>
  {selection&&!selectionValid&&<p className="staff-warning" role="status">선택 뒤 저장 목록이나 검색 조건이 바뀌었습니다. 현재 원문을 다시 선택해야 합니다.</p>}
  <p>선택 근거 {selectionValid?selection?.ids.length:0}/5 · 수정·삭제된 원문으로 만든 제안은 다시 확인합니다.</p>
  <div className="staff-actions"><button type="button" disabled={!selectionValid||busy||c.busy} onClick={()=>void verify(false)}>최신 근거로 제안 확인</button><button type="button" disabled={!selectionValid||busy||c.busy} onClick={()=>void verify(true)}>최신 근거 확인 후 제안 복사</button></div>
  {feedback&&<p role="status">{feedback}</p>}
  {proposal&&<section aria-label="확인 제안"><h3>규칙 기반 확인 제안 · 실행 없음</h3><ol>{proposal.suggestions.map(s=><li key={s.kind}>{s.text}</li>)}</ol><p>이 제안은 정확도·성공 확률 판정이 아닙니다. 작업을 진행하려면 별도 작업 카드에서 검토한 뒤 8순위의 명시적 실행 경로를 사용하세요.</p><label>확인 제안 텍스트<textarea aria-label="확인 제안 텍스트" readOnly rows={8} value={JSON.stringify(proposal,null,2)}/></label></section>}
 </details>;
}
