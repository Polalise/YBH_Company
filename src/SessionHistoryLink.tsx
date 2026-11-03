import {useEffect,useRef,useState} from 'react';
import type {Project,Session} from '../shared/contracts.ts';
import type {HistoryController} from './use-history-handoff.ts';
import {sessionHistoryScope} from './session-history-scope.ts';
import {queueNavigationFocus,type NavigationSurface} from './navigation-focus.ts';
const unavailable={session:'세션 연결이 유일하지 않아 조건을 준비할 수 없습니다.',project:'등록 프로젝트 연결 미확인',unsupported:'Codex·Claude 기록만 과거 근거 조회를 지원합니다. Work는 대화 목록 범위입니다.',id:'현재 조회에서 사용할 식별자 범위 미확인'};
export function SessionHistoryLink({sessionId,sessions,projects,controller,active,surface,composition,onReveal}:{sessionId:string;sessions:readonly Session[];projects:readonly Project[];controller:HistoryController;active:boolean;surface:NavigationSurface;composition:{readonly current:boolean};onReveal?:()=>void}){
 const latest=useRef({sessionId,sessions,projects,controller,active,surface,onReveal}),pending=useRef<(()=>void)|null>(null),[notice,setNotice]=useState<{key:string;text:string}|null>(null);latest.current={sessionId,sessions,projects,controller,active,surface,onReveal};
 useEffect(()=>()=>pending.current?.(),[active,sessionId,surface]);const model=sessionHistoryScope(sessionId,sessions,projects),key=JSON.stringify(model);
 const request=(event:React.MouseEvent<HTMLButtonElement>)=>{pending.current?.();setNotice(null);if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;const first=latest.current,scope=sessionHistoryScope(first.sessionId,first.sessions,first.projects);if(scope.kind!=='ready')return;const target=scope.target,review=first.controller.review;let prepared:string|null=null;
  const context=()=>{const c=latest.current,m=sessionHistoryScope(c.sessionId,c.sessions,c.projects),same=m.kind==='ready'&&JSON.stringify(m.target)===JSON.stringify(target);return {active:c.active&&same&&!c.controller.busy&&c.controller.review===review&&(!prepared||JSON.stringify(c.controller.currentForm())===prepared),surface:c.surface,composing:composition.current};};
  const result=queueNavigationFocus('history-session',event.currentTarget,context,()=>{const c=latest.current,next=c.controller.prepareSessionScope(target);if(!next)return false;prepared=JSON.stringify(next);c.onReveal?.();return true;});pending.current=result.cancel;if(!result.accepted)setNotice({key,text:'현재 화면·입력 상태를 확인할 수 없거나 고정 검토가 충돌해 준비하지 않았습니다. 화면과 검토 상태를 다시 확인하세요.'});
 };
 return <section className="session-history-link" aria-label="선택 세션의 과거 근거 조회"><h3>이 세션의 과거 근거</h3>{model.kind==='ready'?<button type="button" disabled={!active||controller.busy} title={!active?'연결된 관제 화면에서 준비할 수 있습니다.':controller.busy?'과거 조회가 끝난 뒤 준비하세요.':undefined} onClick={request}>이 세션의 과거 조회 준비</button>:<p>{unavailable[model.reason]}</p>}<p className="history-caption">세션·프로젝트 조건을 준비합니다. 자동 조회는 없으며 기간·실패 조건과 기존 선택·초안은 유지합니다. 조회 적용은 별도입니다.</p>{notice?.key===key&&<p>{notice.text}</p>}</section>;
}
