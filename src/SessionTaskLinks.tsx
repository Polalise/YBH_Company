import {useState} from 'react';
import type {OfficeBoard,Session} from '../shared/contracts.ts';
import {sessionTaskLink,type SessionTaskTarget} from './session-task-links.ts';
const reasons={board:'보드 버전/자료 미확인',session:'선택 세션 참조 미확인',record:'수동 카드 형식/버전 미확인',duplicate:'카드 ID 중복',project:'프로젝트 연결 미확인',multiple:'여러 진행/차단 수동 지정'};
export function SessionTaskLinks({sessionId,sessions,board,onOpen}:{sessionId:string;sessions:readonly Session[];board:OfficeBoard|undefined;onOpen:(target:SessionTaskTarget,trigger:HTMLButtonElement)=>boolean}){
 const model=sessionTaskLink(sessionId,sessions,board),[feedback,setFeedback]=useState<{key:string;text:string}|null>(null),key=JSON.stringify(model.kind==='linked'?model.target:[sessionId,model.boardRevision,model.kind]);
 return <section className="session-task-links" aria-label="선택 세션의 수동 지정 카드"><h3>수동 지정 작업 카드</h3>{model.kind==='linked'?<><p>{model.title}</p><p>{model.state==='active'?'진행 지정':'차단'} · 수동 · 보드 revision {model.boardRevision} · 카드 revision {model.target.taskRevision}</p><button type="button" onClick={e=>{setFeedback(null);if(!onOpen(model.target,e.currentTarget))setFeedback({key,text:'연결이나 버전이 바뀌어 이동을 취소했습니다. 현재 카드를 다시 확인하세요.'});}}>수동 카드 보기</button></>:model.kind==='none'?<p>이 보드 버전의 진행/차단 수동 지정 없음 · 보드 revision {model.boardRevision}</p>:<p>연결 미확인 · {reasons[model.reason]} · 보드 revision {model.boardRevision??'미확인'}</p>}{feedback?.key===key&&<p role="status">{feedback.text}</p>}<p className="board-caption">받은 보드 버전의 담당 지정 기록입니다. 최신 저장 상태·실제 작업·유휴·완료·권한을 판정하지 않으며 관측 상태와 동기화하지 않습니다.</p></section>;
}
