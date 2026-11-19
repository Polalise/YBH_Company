import {sessionProviderListLabel} from './session-provider-filter.ts';
import {useRef,useState,type FormEvent} from 'react';
import type {Collaboration,OfficeBoard,Project,Session} from '../shared/contracts.ts';
import {handoffLabels} from '../shared/contracts.ts';
import {linkUpdatePayload} from './board-api.ts';
import {captureReview,reviewLinkPolicy,sameReviewLink,type ReviewReceipt,type ReviewScope} from './review-link-policy.ts';
import {manualReviewArtifact} from './manual-review-artifact.ts';
import {ManualReviewArtifactStatus} from './ManualReviewArtifactStatus.tsx';
import {HandoffHistory} from './HandoffHistory.tsx';
const DELETE_CONFIRM='이 검토 연결을 삭제할까요? 연결의 수동 인계 이력도 함께 지워지며 되돌릴 수 없습니다.';
export function ReviewLinkRow({link,receipt,scope,board,projects,sessions,projectId,busy,onMutate,onPin,onDiscard,onError}:{link:Collaboration;receipt?:ReviewReceipt;scope:ReviewScope;board:OfficeBoard;projects:Project[];sessions:Session[];projectId:string;busy:boolean;onMutate:(type:string,data:unknown,revision:number)=>Promise<OfficeBoard|false>;onPin:(value:ReviewReceipt)=>void;onDiscard:()=>void;onError:(message:string)=>void}){
 const [opened,setOpened]=useState(()=>receipt||captureReview(link,scope,board,sessions)),[state,setState]=useState(opened.link.state),[note,setNote]=useState(opened.link.note);const pending=useRef(false),basis=useRef<number|undefined>(undefined),live=useRef({scope,board,projects,sessions,projectId});live.current={scope,board,projects,sessions,projectId};
 const policy=reviewLinkPolicy(opened,scope,board,projects,sessions,projectId),current=policy.latest,now=()=>{const c=live.current;return reviewLinkPolicy(opened,c.scope,c.board,c.projects,c.sessions,c.projectId);};
 const replacement=current?captureReview(current,scope,board,sessions):undefined,rebaseAllowed=!!replacement&&reviewLinkPolicy(replacement,scope,board,projects,sessions,projectId).canMutate;
 const adopt=(value:ReviewReceipt)=>{setOpened(value);setState(value.link.state);setNote(value.link.note);basis.current=undefined;onDiscard();onError('');};
 const edit=(field:'state'|'note',value:string)=>{if(busy||pending.current)return;onPin(opened);if(field==='state')setState(value as Collaboration['state']);else setNote(value);};
 async function mutate(deleting=false){if(busy||pending.current)return;const before=now();if(!before.canMutate){onError('검토 연결의 자료 범위·프로젝트·산출물·참여자 또는 기록이 바뀌어 저장·삭제를 보류했습니다. 입력은 유지됩니다.');return;}if(deleting&&!window.confirm(DELETE_CONFIRM))return;if(!now().canMutate)return;
  const scopeReceipt={...live.current.scope};basis.current??=live.current.board.revision;pending.current=true;onPin(opened);
  try{const saved=await onMutate(deleting?'collaboration.delete':'collaboration.save',deleting?{id:opened.link.id}:linkUpdatePayload(opened.link,state,note),basis.current);if(!saved)return;
   const c=live.current,p=now(),rows=saved.collaborations.filter(l=>l.id===opened.link.id),ack=rows.length===1?rows[0]:undefined,sameScope=scopeReceipt.workspace===c.scope.workspace&&scopeReceipt.epoch===c.scope.epoch;
   const acknowledged=deleting?rows.length===0:!!ack&&ack.state===state&&ack.note===note&&(['id','projectId','taskId','artifactId','artifactVersion','kind','requesterSessionId','reviewerSessionId'] as const).every(k=>ack[k]===opened.link[k]);
   const currentCompatible=deleting?(!p.latest||sameReviewLink(p.latest,opened.link)):sameReviewLink(p.latest,opened.link)||sameReviewLink(p.latest,ack);
   if(!sameScope||!p.contextMatches||!acknowledged||!currentCompatible){onError('이전 범위 또는 대상의 검토 응답을 받았습니다. 현재 자료와 대조할 수 없어 입력을 유지합니다. 이미 처리된 저장·삭제의 취소 여부는 확인하지 못합니다.');return;}
   if(deleting)onDiscard();else adopt(captureReview(ack!,c.scope,{...c.board,collaborations:saved.collaborations},c.sessions));
  }finally{pending.current=false;}
 }
 const submit=(event:FormEvent)=>{event.preventDefault();void mutate();},shown=opened.link,relation=manualReviewArtifact(policy.contextMatches?board:{revision:-1,tasks:[],collaborations:[]},shown),participant=(id:string)=>{const p=opened.participants.find(p=>p.id===id);return p?`${sessionProviderListLabel(p.provider)} · ${p.title||p.id.slice(-4)}`:`${id} · 참조 미확인`;};
 return <article className="handoff-row" data-review-link-id={shown.id}><div className="task-title"><h3>{opened.target?.title||'작업 연결 미확인'}</h3><span className="state-pill">{handoffLabels[shown.state]} · 수동</span></div><p className="task-meta">{shown.kind==='meeting'?'회의 연결':'검토 의뢰'} · <code>{shown.artifactId} @ {shown.artifactVersion}</code></p><div className="participant-names">{[shown.requesterSessionId,shown.reviewerSessionId].map((id,i)=><span key={i}><strong>{i?'검토':'요청'} 명패</strong>{participant(id)}<small>편집을 연 시점의 참조 · 실시간 참석 미확인</small></span>)}</div><ManualReviewArtifactStatus model={relation}/><HandoffHistory value={shown}/>
 <form aria-label="검토 연결 편집" onSubmit={submit}>{!policy.canMutate&&<div className="error-banner review-link-hold" role="status"><p>검토 연결의 자료 범위·프로젝트 보기·산출물·참여자 또는 기록이 달라졌거나 미확인입니다. 보존한 입력으로 저장·삭제하지 않습니다. 범위가 돌아와도 자동 재연결하지 않습니다.</p>{replacement&&<button type="button" disabled={busy||!rebaseAllowed} onClick={()=>{if(!pending.current&&replacement&&rebaseAllowed)adopt(replacement);}}>내 입력을 버리고 현재 범위의 검토 연결 열기</button>}{!current&&<button type="button" disabled={busy} onClick={()=>{if(!pending.current)onDiscard();}}>입력 버리고 닫기</button>}</div>}
 <fieldset disabled={busy}><label>인계 상태<select name="state" value={state} onChange={e=>edit('state',e.target.value)}>{Object.entries(handoffLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>직접 확인한 근거 메모<textarea name="note" rows={2} maxLength={3000} value={note} onChange={e=>edit('note',e.target.value)}/></label><div className="form-actions"><button type="submit" className="board-button" disabled={!policy.canMutate}>상태 기록</button><button type="button" className="board-link" disabled={!policy.canMutate} onClick={()=>void mutate(true)}>연결 삭제</button></div></fieldset></form></article>;
}
