import {historyVisibleSelection} from './history-visible-selection.ts';
import {markdownHandoffText} from '../shared/history-markdown.ts';
import {HistoryScopeGuard,type HistoryScopeReceipt} from './history-workspace-scope.ts';
import {appliedHistoryForm} from './history-applied-form.ts';
import {prepareSessionHistoryForm,type SessionHistoryTarget} from './session-history-scope.ts';
import {receiveHistoryPage,appendHistoryPage} from './history-page.ts';
import {freezeHistoryReview,reviewStep,type ReviewDirection,type FrozenHistoryReview} from './history-review.ts';
import {useEffect,useMemo,useRef,useState} from 'react';
import {HISTORY_PAGE_LIMIT,HANDOFF_SELECTION_LIMIT,emptyHandoffNotes,makeHandoff,handoffText,type HistoryPage,type HandoffNotes} from '../shared/history.ts';

export const HISTORY_CLEAR_DRAFT_CONFIRM='이 화면의 조회 결과·선택·검토·인계 초안을 비울까요? 서버 저장 기록은 삭제하지 않습니다.';
export type HistoryForm={projectId:string;sessionId:string;from:string;to:string;failuresOnly:boolean};
export const localDate=(date:Date)=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
const initialForm=():HistoryForm=>({projectId:'all',sessionId:'',from:localDate(new Date(Date.now()-86400000)),to:localDate(new Date()),failuresOnly:false});
const key=(record:HistoryPage['records'][number])=>`${record.seq}:${record.key}`;
export function useHistoryHandoff(options?:{requireWorkspaceScope?:boolean}){
  const [form,setFormState]=useState(initialForm),[cache,setCache]=useState<{page:HistoryPage;scope:HistoryScopeReceipt}|null>(null),[applied,setApplied]=useState(''),[pages,setPages]=useState(0),[selected,setSelected]=useState<string[]>([]),[draft,setDraft]=useState<{at:string;manual:HandoffNotes;edited:boolean}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState('');
  const [historyRevoked,setHistoryRevoked]=useState(false),revokedRef=useRef(false),pageVersion=useRef(0);revokedRef.current=historyRevoked;const operationPageVersion=pageVersion.current;
  const [scopeVersion,setScopeVersion]=useState(0),scopeGuard=useRef<HistoryScopeGuard|null>(null),hasScopeData=useRef(false);if(!scopeGuard.current)scopeGuard.current=new HistoryScopeGuard(options?.requireWorkspaceScope!==true);const guard=scopeGuard.current,page=cache?.page||null,operationScope=guard.version,isCurrentOperation=()=>guard.version===operationScope&&pageVersion.current===operationPageVersion;
  const pageValue=useRef(page),selectionValue=useRef(selected),draftValue=useRef(draft);pageValue.current=page;selectionValue.current=selected;draftValue.current=draft;
  const pending=useRef<AbortController|null>(null),generation=useRef(0);
  useEffect(()=>()=>{generation.current++;pending.current?.abort();},[]);
  const formChanged=!!page&&JSON.stringify(form)!==applied,scopeBlocked=!!page&&!guard.matches(cache?.scope),changed=formChanged||scopeBlocked||historyRevoked;
  const [historyReveal,setHistoryReveal]=useState(0);
  const [review,setReview]=useState<FrozenHistoryReview|null>(null),[reviewIndex,setReviewIndex]=useState(0),[reviewError,setReviewError]=useState('');
  const reviewToken=useRef(0),reviewAllowed=useRef(false),formValue=useRef(form);
  useEffect(()=>{reviewAllowed.current=!!page&&!changed&&!busy&&!error;},[page,changed,busy,error,selected,form]);
  const stopReview=()=>{reviewToken.current++;setReview(null);setReviewIndex(0);setReviewError('');};
  const invalidateReview=()=>{stopReview();reviewAllowed.current=false;};
  const setForm:(update:HistoryForm|((value:HistoryForm)=>HistoryForm))=>void=update=>{if(!isCurrentOperation())return;const value=typeof update==='function'?update(formValue.current):update;if(JSON.stringify(value)!==JSON.stringify(formValue.current))invalidateReview();formValue.current=value;setFormState(value);};
  const prepareSessionScope=(target:SessionHistoryTarget)=>{if(!isCurrentOperation())return null;const next=prepareSessionHistoryForm(formValue.current,target,busy,!!review);if(!next)return null;setForm(next);setHistoryReveal(n=>n+1);return next;};
  const restoreApplied=()=>{if(!isCurrentOperation())return false;if(!formChanged)return false;const previous=appliedHistoryForm(applied,!!page,busy);if(!previous)return false;setForm(previous);setError('');setFeedback(scopeBlocked?'이전 조회 입력 조건만 복원했습니다. 자료 범위가 달라 기존 결과는 계속 보류합니다.':'이전 적용 조건으로 돌아갔습니다. 새로 조회하지 않았습니다.');return true;};
  const canUsePage=()=>isCurrentOperation()&&!revokedRef.current&&pageValue.current===page&&selectionValue.current===selected&&draftValue.current===draft&&!!page&&guard.matches(cache?.scope)&&JSON.stringify(formValue.current)===applied&&!pending.current;
  const startReview=()=>{if(!canUsePage()||!reviewAllowed.current||!page||changed||busy||error)return;try{setReview(freezeHistoryReview(page,selected,reviewToken.current));setReviewIndex(0);setReviewError('');}catch{stopReview();setReviewError('현재 조건의 선택 근거를 확인할 수 없어 검토를 시작하지 않았습니다.');}};
  const stepReview=(direction:ReviewDirection)=>{if(isCurrentOperation())setReviewIndex(index=>reviewStep(review,index,direction,reviewToken.current,reviewAllowed.current)??index);};
  const receiveScope=(value:unknown)=>{if(!guard.receive(value))return false;pageVersion.current++;revokedRef.current=false;setHistoryRevoked(false);const controller=pending.current;generation.current++;pending.current=null;controller?.abort();reviewToken.current++;reviewAllowed.current=false;setReview(null);setReviewIndex(0);setReviewError('');setBusy(false);setError('');setScopeVersion(guard.version);setFeedback(hasScopeData.current||controller?'관찰 자료 범위가 바뀌어 이전 결과의 선택·검토·내보내기와 응답 적용을 보류했습니다. 결과·선택·수동 메모는 보존합니다.':'');return true;};
  const discard=()=>!draft?.edited||window.confirm('조회나 근거 선택을 바꾸면 작성한 인계 초안이 초기화됩니다. 계속할까요?');
  const cancelLoad=()=>{if(!isCurrentOperation())return false;
    const controller=pending.current;if(!controller)return false;
    generation.current++;pending.current=null;controller.abort();setBusy(false);setError('');
    setFeedback('조회 대기를 취소했습니다. 기존 결과·선택·초안을 유지합니다. 서버 처리의 중단 여부는 미확인입니다.');return true;
  };
  const clearMemory=()=>{
    if(!isCurrentOperation()||!(page||draft||review||selected.length||pending.current||busy||error))return false;
    if(draft?.edited&&!window.confirm(HISTORY_CLEAR_DRAFT_CONFIRM))return false;
    if(!isCurrentOperation())return false;
    const controller=pending.current;generation.current++;pending.current=null;
    pageVersion.current++;revokedRef.current=false;setHistoryRevoked(false);guard.invalidateReceipts();hasScopeData.current=false;controller?.abort();invalidateReview();
    setCache(null);setApplied('');setPages(0);setSelected([]);setDraft(null);setBusy(false);setError('');setScopeVersion(guard.version);
    setFeedback('이 화면의 조회 결과·선택·검토·인계 초안을 비웠습니다. 서버 저장 기록과 이미 복사/내보낸 자료는 삭제하지 않았습니다.'+(controller?' 응답 대기를 끝냈으며 서버 처리의 중단 여부는 미확인입니다.':''));return true;
  };
  const load=async(next=false)=>{
    if(!isCurrentOperation()||busy||pending.current||next&&(!page?.nextCursor||pages>=HISTORY_PAGE_LIMIT||!canUsePage()))return;const scopeReceipt=guard.capture();if(!scopeReceipt){setError('현재 관찰 자료 범위를 확인하지 못해 조회를 보류했습니다.');return;}if(!next&&!discard())return;
    const input={...form},signature=JSON.stringify(input);let params:URLSearchParams;
    try{params=next?new URLSearchParams({cursor:page!.nextCursor!}):new URLSearchParams({projectId:input.projectId,sessionId:input.sessionId.trim(),from:new Date(input.from).toISOString(),to:new Date(input.to).toISOString(),failuresOnly:String(input.failuresOnly)});}catch{setError('시작과 종료 시각을 확인해 주세요.');return;}
    invalidateReview();const controller=new AbortController();pending.current=controller;const receipt=++generation.current;setBusy(true);setError('');setFeedback('');
    try{const response=await fetch(`/api/history?${params}`,{signal:controller.signal});const value=await response.json();if(controller.signal.aborted||generation.current!==receipt||!guard.matches(scopeReceipt))return;
      if(!response.ok){if(response.status===409&&value?.code==='history-changed'){pageVersion.current++;revokedRef.current=true;setHistoryRevoked(true);invalidateReview();setError('보관 이력의 변경 세대가 달라 이전 결과 사용을 보류했습니다. 새 조회를 적용해 주세요.');setFeedback('이전 조회 결과·선택·수동 메모는 보존했습니다. 새 조회 전까지 검토·선택·인계 내보내기는 보류합니다.');return;}throw Error(typeof value.error==='string'?value.error:'과거 활동을 읽지 못했습니다.');}
      const result=receiveHistoryPage(value);
      if(controller.signal.aborted||generation.current!==receipt||!guard.matches(scopeReceipt))return;
      pageVersion.current++;revokedRef.current=false;setHistoryRevoked(false);hasScopeData.current=true;setFeedback('');
      if(next&&page){setCache({page:appendHistoryPage(page,result,pages),scope:scopeReceipt});setPages(n=>n+1);
      }else{setCache({page:result,scope:scopeReceipt});setApplied(signature);setPages(1);setSelected([]);setDraft(null);}
    }catch(e){if(!controller.signal.aborted&&generation.current===receipt&&guard.matches(scopeReceipt))setError(e instanceof Error?e.message:'조회에 실패했습니다.');}
    finally{if(generation.current===receipt){pending.current=null;setBusy(false);}}
  };
  const toggle=(id:string)=>{if(!canUsePage()||changed||!page||!page.records.some(r=>key(r)===id)||!discard())return;if(!selected.includes(id)&&selected.length>=HANDOFF_SELECTION_LIMIT){setError('근거는 최대 100건 선택할 수 있습니다.');return;}invalidateReview();setSelected(ids=>ids.includes(id)?ids.filter(v=>v!==id):[...ids,id]);setDraft(null);setFeedback('');};
  const {bundle,text,draftError}=useMemo(()=>{
    try{if(page&&draft&&!changed){const bundle=makeHandoff(page,page.records,selected,draft.manual,draft.at);return {bundle,text:handoffText(bundle),draftError:''};}}
    catch(e){return {bundle:undefined,text:'',draftError:e instanceof Error?e.message:'인계 근거를 확인해 주세요.'};}
    return {bundle:undefined,text:'',draftError:''};
  },[page,draft,selected,changed]);
  const clearSelection=()=>{
    const allowed=()=>canUsePage()&&!changed&&!busy&&!error&&!draftError&&selected.length>0;
    if(!allowed()||!discard()||!allowed())return false;
    invalidateReview();setSelected([]);setDraft(null);setError('');
    setFeedback(`선택 근거 ${selected.length}건을 모두 해제했습니다. 조회 결과·입력 조건은 유지합니다. 이 화면의 인계 초안·검토 사본을 지웠으며 이미 복사하거나 내보낸 자료는 삭제하지 않았습니다.`);return true;
  };
  const selectVisible=(expectedPage:HistoryPage,ids:readonly string[])=>{
    const allowed=()=>canUsePage()&&page===expectedPage&&!changed&&!busy&&!error&&!draftError;
    if(!allowed())return false;
    const plan=historyVisibleSelection(page?.records,selected,ids);if(plan.kind!=='ready')return false;
    if(!discard()||!allowed())return false;
    const latest=historyVisibleSelection(page?.records,selected,ids);if(latest.kind!=='ready')return false;
    invalidateReview();setSelected(latest.selected);setDraft(null);setError('');
    setFeedback(`표시된 근거 중 ${latest.added}건을 추가 선택했습니다. 화면 밖 선택은 유지하며 이 화면의 인계 초안·검토 사본을 초기화했습니다.`);return true;
  };
  const content=(format:'text'|'json'|'markdown')=>{if(!canUsePage()||!bundle||changed)throw Error('현재 자료 범위와 조건의 근거로 인계 초안을 먼저 만드세요.');const value=format==='json'?JSON.stringify(bundle,null,2):format==='markdown'?markdownHandoffText(text):text;if(new TextEncoder().encode(value).length>1024*1024)throw Error('내보내기는 1 MiB 이내로 제한합니다. 선택이나 수동 입력을 줄여 주세요.');return value;};
  const copy=async()=>{if(!isCurrentOperation())return;const scope=guard.version,token=reviewToken.current,unchanged=()=>guard.version===scope&&reviewToken.current===token&&pageValue.current===page&&selectionValue.current===selected&&draftValue.current===draft;try{const value=content('text');await navigator.clipboard.writeText(value);if(unchanged())setFeedback('인계 묶음을 복사했습니다.');}catch(e){if(unchanged())setFeedback('자동 복사를 사용할 수 없습니다. 미리보기의 텍스트를 선택해 복사하세요.');}};
  const download=(format:'text'|'json'|'markdown')=>{if(!isCurrentOperation()||pageValue.current!==page||selectionValue.current!==selected||draftValue.current!==draft)return;try{const value=content(format),blob=new Blob([value],{type:format==='json'?'application/json;charset=utf-8':format==='markdown'?'text/markdown;charset=utf-8':'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`devspace-handoff-${bundle!.generatedAt.slice(0,10)}.${format==='json'?'json':format==='markdown'?'md':'txt'}`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),0);setFeedback('브라우저에 인계 파일 다운로드를 요청했습니다. 저장 완료 여부는 다운로드 목록에서 확인하세요.');}catch(e){setError((e as Error).message);}};
  return {historyRevoked,receiveScope,scopeVersion,scopeAvailable:!!guard.capture(),scopeBlocked,formChanged,cancelLoad,clearMemory,clearSelection,selectVisible,restoreApplied,currentForm:()=>formValue.current,historyReveal,prepareSessionScope,review,reviewIndex,reviewError,startReview,stepReview,stopReview:()=>{if(isCurrentOperation())stopReview();},form,setForm,page,pages,selected,draft,busy,error:error||draftError,feedback,changed,bundle,text,load,toggle,copy,download,
    createDraft:()=>{if(!canUsePage()||!page||changed||!selected.length||!discard())return;setDraft({at:new Date().toISOString(),manual:emptyHandoffNotes(),edited:false});setError('');setFeedback('');},
    edit:(field:keyof HandoffNotes,value:string)=>{if(isCurrentOperation())setDraft(current=>current?{...current,edited:true,manual:{...current.manual,[field]:value}}:null);}};
}
export type HistoryController=ReturnType<typeof useHistoryHandoff>;
