import {handoffExport,type HandoffFormat} from './handoff-export.ts';
import {HistoryCacheStore,type CacheBinding} from './history-cache-store.ts';
import {HistoryScopeGuard,type HistoryScopeReceipt} from './history-workspace-scope.ts';
import {appliedHistoryForm} from './history-applied-form.ts';
import {prepareSessionHistoryForm,type SessionHistoryTarget} from './session-history-scope.ts';
import {historyVisibleSelection} from './history-visible-selection.ts';
import {receiveHistoryPage,appendHistoryPage} from './history-page.ts';
import {freezeHistoryReview,reviewStep,type ReviewDirection,type FrozenHistoryReview} from './history-review.ts';
import {useEffect,useMemo,useRef,useState} from 'react';
import {HISTORY_PAGE_LIMIT,HANDOFF_SELECTION_LIMIT,emptyHandoffNotes,makeHandoff,handoffText,type HistoryPage,type HandoffNotes} from '../shared/history.ts';

export const HISTORY_CLEAR_SELECTION_CONFIRM='선택 근거를 모두 해제하면 작성한 인계 초안과 열린 고정 검토를 지웁니다. 계속할까요?';
export const HISTORY_CLEAR_VIEW_CONFIRM='이 화면의 조회 결과·선택과 작성한 인계 초안·열린 고정 검토를 비울까요? 서버 저장 기록은 삭제하지 않습니다.';
export type HistoryForm={projectId:string;sessionId:string;from:string;to:string;failuresOnly:boolean};
export const localDate=(date:Date)=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
const initialForm=():HistoryForm=>({projectId:'all',sessionId:'',from:localDate(new Date(Date.now()-86400000)),to:localDate(new Date()),failuresOnly:false});
const key=(record:HistoryPage['records'][number])=>`${record.seq}:${record.key}`;
export function useHistoryHandoff(options?:{requireWorkspaceScope?:boolean}){
  const [form,setFormState]=useState(initialForm),[cache,setCache]=useState<{page:HistoryPage;scope:HistoryScopeReceipt}|null>(null),[applied,setApplied]=useState(''),[pages,setPages]=useState(0),[selected,setSelected]=useState<string[]>([]),[draft,setDraft]=useState<{at:string;manual:HandoffNotes;edited:boolean}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState('');
  const [scopeVersion,setScopeVersion]=useState(0),scopeGuard=useRef<HistoryScopeGuard|null>(null),hasScopeData=useRef(false);if(!scopeGuard.current)scopeGuard.current=new HistoryScopeGuard(options?.requireWorkspaceScope!==true);const guard=scopeGuard.current,page=cache?.page||null,renderedScope=guard.version;
  const pageValue=useRef(page),selectionValue=useRef(selected),draftValue=useRef(draft);pageValue.current=page;selectionValue.current=selected;draftValue.current=draft;
  const pending=useRef<AbortController|null>(null),generation=useRef(0),manualRevision=useRef(0),[shownManualRevision,setShownManualRevision]=useState(0);
  const cacheStore=useRef<HistoryCacheStore|null>(null),mounted=useRef(true),[cacheEnabled,setCacheEnabledState]=useState(false),[cacheStatus,setCacheStatus]=useState('기본 꺼짐 · 수동 메모와 자료 사본은 캐시하지 않습니다.');
  const makeCacheStore=()=>{const store=new HistoryCacheStore(message=>{if(mounted.current&&cacheStore.current===store)setCacheStatus(message);});return store;};
  const setCacheEnabled=(enabled:boolean)=>{if(pending.current)return;setCacheEnabledState(enabled);if(enabled){cacheStore.current??=makeCacheStore();setCacheStatus('선택됨 · 조회 때만 현재 서버의 페이지를 검증합니다.');}else{const store=cacheStore.current;cacheStore.current=null;setCacheStatus('꺼짐 · 이 브라우저의 페이지 캐시를 비웁니다.');void store?.purge().catch(()=>{if(mounted.current&&!cacheStore.current)setCacheStatus('꺼짐 · 이전 저장 사본을 비웠는지는 확인하지 못했습니다. 재사용하지 않습니다.');}).finally(()=>store.dispose());}};
  const clearCache=()=>{if(pending.current)return;const temporary=!cacheStore.current,store=cacheStore.current??makeCacheStore();if(temporary)cacheStore.current=store;void store.purge('이 브라우저의 페이지 캐시를 비웠습니다.').catch(()=>{if(mounted.current&&cacheStore.current===store)setCacheStatus('캐시 비우기를 확인하지 못했습니다.');}).finally(()=>{if(temporary){if(cacheStore.current===store)cacheStore.current=null;store.dispose();}});};
  const sourceVersionRef=useRef<string|undefined>(undefined),[historyVersion,setHistoryVersion]=useState<string|undefined>(undefined);
  const hasVersionRef=useRef(false);
  const notesVersionRef=useRef<string|undefined>(undefined),[sourceContextVersion,setSourceContextVersion]=useState(0);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;pending.current?.abort();cacheStore.current?.dispose();cacheStore.current=null;};},[]);
  const formChanged=!!page&&JSON.stringify(form)!==applied,scopeBlocked=!!page&&!guard.matches(cache?.scope),changed=formChanged||scopeBlocked;
  const [historyReveal,setHistoryReveal]=useState(0);
  const [review,setReviewState]=useState<FrozenHistoryReview|null>(null),[reviewIndex,setReviewIndex]=useState(0),[reviewError,setReviewError]=useState('');
  const reviewValue=useRef(review);reviewValue.current=review;const setReview=(value:FrozenHistoryReview|null)=>{reviewValue.current=value;setReviewState(value);};
  const reviewToken=useRef(0),reviewAllowed=useRef(false),formValue=useRef(form);
  useEffect(()=>{reviewAllowed.current=!!page&&!changed&&!busy&&!error;},[page,changed,busy,error,selected,form]);
  const stopReview=()=>{reviewToken.current++;setReview(null);setReviewIndex(0);setReviewError('');};
  const invalidateReview=()=>{stopReview();reviewAllowed.current=false;};
  const setForm:(update:HistoryForm|((value:HistoryForm)=>HistoryForm))=>void=update=>{if(!isCurrentScope())return;const value=typeof update==='function'?update(formValue.current):update;if(JSON.stringify(value)!==JSON.stringify(formValue.current))invalidateReview();formValue.current=value;setFormState(value);};
  const prepareSessionScope=(target:SessionHistoryTarget)=>{if(!isCurrentScope())return null;const next=prepareSessionHistoryForm(formValue.current,target,busy,!!review);if(!next)return null;setForm(next);setHistoryReveal(n=>n+1);return next;};
  const restoreApplied=()=>{if(!isCurrentScope()||!formChanged)return false;const previous=appliedHistoryForm(applied,!!page,busy);if(!previous)return false;setForm(previous);setError('');setFeedback(scopeBlocked?'이전 조회 입력 조건만 복원했습니다. 자료 범위가 달라 기존 결과는 계속 보류합니다.':'이전 적용 조건으로 돌아갔습니다. 새로 조회하지 않았습니다.');return true;};
  const canUsePage=()=>!!page&&guard.matches(cache?.scope)&&JSON.stringify(formValue.current)===applied&&!pending.current&&!error&&(!hasVersionRef.current||!!sourceVersionRef.current&&page.sourceVersion===sourceVersionRef.current);
  const startReview=()=>{if(!canUsePage()||!reviewAllowed.current||!page||changed||busy||error)return;try{setReview(freezeHistoryReview(page,selected,++reviewToken.current));setReviewIndex(0);setReviewError('');}catch{stopReview();setReviewError('현재 조건의 선택 근거를 확인할 수 없어 검토를 시작하지 않았습니다.');}};
  const stepReview=(direction:ReviewDirection)=>setReviewIndex(index=>reviewStep(review,index,direction,reviewToken.current,reviewAllowed.current)??index);
  const invalidateHistory=(clearPersistent=true)=>{if(clearPersistent)cacheStore.current?.invalidate();generation.current++;pending.current?.abort();pending.current=null;invalidateReview();setCache(null);setSelected([]);setPages(0);setBusy(false);setError('');setFeedback('보관 자료가 수정/삭제되어 이전 조회·검색·재생 근거를 비웠습니다. 수동 메모는 보존하며 새 조회가 필요합니다.');};
  const receiveScope=(value:unknown,version?:unknown,notes?:{generation?:unknown;revision?:unknown})=>{const hadEvidence=!!(hasScopeData.current||pending.current);const next=typeof version==='string'&&/^[a-f0-9]{64}$/.test(version)?version:undefined,versionChanged=sourceVersionRef.current!==next,notesVersion=typeof notes?.generation==='string'&&notes.generation.length<=80&&Number.isSafeInteger(notes.revision)&&Number(notes.revision)>=0?`${notes.generation}:${notes.revision}`:undefined;sourceVersionRef.current=next;if(next)hasVersionRef.current=true;if(notesVersionRef.current!==notesVersion){notesVersionRef.current=notesVersion;setSourceContextVersion(n=>n+1);}if(versionChanged){cacheStore.current?.invalidate();setHistoryVersion(next);if(hasScopeData.current||pending.current)invalidateHistory(false);}if(!guard.receive(value))return versionChanged;if(!versionChanged)cacheStore.current?.invalidate();const controller=pending.current;generation.current++;pending.current=null;controller?.abort();reviewToken.current++;reviewAllowed.current=false;setReview(null);setReviewIndex(0);setReviewError('');setBusy(false);setError('');setScopeVersion(guard.version);setFeedback(versionChanged&&hadEvidence?'자료 버전이 바뀌어 이전 결과·선택을 무효화했습니다. 수동 메모는 보존하며 새 조회가 필요합니다.':hasScopeData.current||controller?'관찰 자료 범위가 바뀌어 이전 결과의 선택·검토·내보내기와 응답 적용을 보류했습니다. 결과·선택·수동 메모는 보존합니다.':'');return true;};
  // Clearing the view or changing the workspace retires every callback of the earlier render.
  const isCurrentScope=()=>guard.version===renderedScope;
  const isCurrentRender=()=>isCurrentScope()&&pageValue.current===page&&selectionValue.current===selected&&draftValue.current===draft;
  // Shared by every selection edit and rechecked after a confirmation, so a stale render, changed scope, newer review or newer note cannot be overwritten.
  const canSelect=()=>canUsePage()&&isCurrentRender()&&reviewValue.current===review&&manualRevision.current===shownManualRevision&&!changed&&!busy;
  const discard=()=>!draft?.edited||window.confirm('조회나 근거 선택을 바꾸면 작성한 인계 초안이 초기화됩니다. 계속할까요?');
  const cancelLoad=()=>{
    const controller=pending.current;if(!controller||!isCurrentScope())return false;
    generation.current++;pending.current=null;controller.abort();setBusy(false);setError('');
    setFeedback('조회 대기를 취소했습니다. 기존 결과·선택·초안을 유지합니다. 서버 처리의 중단 여부는 미확인입니다.');return true;
  };
  const clearView=()=>{
    const started=generation.current,canClear=()=>generation.current===started&&isCurrentRender()&&reviewValue.current===review&&manualRevision.current===shownManualRevision;
    if(!canClear()||!(page||busy||draft||review||selected.length||error||reviewError))return false;
    if((draft?.edited||review)&&!window.confirm(HISTORY_CLEAR_VIEW_CONFIRM)||!canClear())return false;
    const controller=pending.current;generation.current++;pending.current=null;guard.invalidateReceipts();hasScopeData.current=false;controller?.abort();
    invalidateReview();setCache(null);setApplied('');setPages(0);setSelected([]);setDraft(null);setBusy(false);setError('');
    setFeedback(`이 화면의 조회 결과·선택·검토·인계 초안을 비웠습니다. 조회 입력 조건은 유지하며 서버 저장 기록과 이미 복사하거나 내보낸 자료는 지우지 않았습니다.${controller?' 응답 대기도 끝냈으며 서버 처리의 중단 여부는 미확인입니다.':''}`);return true;
  };
  const load=async(next=false)=>{
    if(!isCurrentScope()||busy||pending.current||next&&(!page?.nextCursor||pages>=HISTORY_PAGE_LIMIT||!canUsePage()))return;const scopeReceipt=guard.capture();if(!scopeReceipt){setError('현재 관찰 자료 범위를 확인하지 못해 조회를 보류했습니다.');return;}if(!next&&!discard())return;
    const input={...form},signature=JSON.stringify(input);let params:URLSearchParams;
    try{params=next?new URLSearchParams({cursor:page!.nextCursor!}):new URLSearchParams({projectId:input.projectId,sessionId:input.sessionId.trim(),from:new Date(input.from).toISOString(),to:new Date(input.to).toISOString(),failuresOnly:String(input.failuresOnly)});}catch{setError('시작과 종료 시각을 확인해 주세요.');return;}
    invalidateReview();const controller=new AbortController();pending.current=controller;const receipt=++generation.current,requestedVersion=sourceVersionRef.current,requestedManualRevision=manualRevision.current;setBusy(true);setError('');setFeedback('');
    try{const store=cacheEnabled?cacheStore.current:null;let binding:CacheBinding|undefined,cached:HistoryPage|undefined;if(store&&requestedVersion){const found=await store.lookup(scopeReceipt.workspace,requestedVersion,params,controller.signal);binding=found.binding;cached=found.page;}
      let value:unknown=cached;if(!cached){const query=new URLSearchParams(params);if(store?.active&&requestedVersion)query.set('cache','1');const response=await fetch(`/api/history?${query}`,{signal:controller.signal}),body=await response.json();if(controller.signal.aborted||generation.current!==receipt||!guard.matches(scopeReceipt))return;if(response.status===409&&body?.code==='history-changed'){invalidateHistory();setError('보관 자료가 수정/삭제되어 이전 근거를 비웠습니다. 새 조회를 적용해 주세요.');return;}if(!response.ok)throw Error(typeof body.error==='string'?body.error:'과거 활동을 읽지 못했습니다.');value=body;}
      const result=receiveHistoryPage(value);
      if(controller.signal.aborted||generation.current!==receipt||!guard.matches(scopeReceipt)||requestedVersion!==sourceVersionRef.current)return;
      if(requestedVersion!==undefined&&result.sourceVersion!==requestedVersion){invalidateHistory();throw Error('보관 자료 버전이 바뀌었습니다. 새 조회를 적용해 주세요.');}
      if(!next&&manualRevision.current!==requestedManualRevision){setFeedback('조회 대기 중 수동 메모가 바뀌어 응답 채택을 보류했습니다. 메모와 이전 근거를 보존합니다.');return;}
      if(!cached&&binding&&store)void store.put(binding,result).catch(()=>{if(mounted.current&&cacheStore.current===store&&store.matches(binding!)&&generation.current===receipt&&guard.matches(scopeReceipt)&&requestedVersion===sourceVersionRef.current)setCacheStatus('현재 조회는 유지하며 이 페이지는 캐시하지 못했습니다.');});
      hasScopeData.current=true;setFeedback('');
      if(next&&page){setCache({page:appendHistoryPage(page,result,pages),scope:scopeReceipt});setPages(n=>n+1);
      }else{setCache({page:result,scope:scopeReceipt});setApplied(signature);setPages(1);setSelected([]);setDraft(null);}
    }catch(e){if(!controller.signal.aborted&&generation.current===receipt&&guard.matches(scopeReceipt))setError(e instanceof Error?e.message:'조회에 실패했습니다.');}
    finally{if(generation.current===receipt){pending.current=null;setBusy(false);}}
  };
  const toggle=(id:string)=>{if(!canSelect()||!page||!page.records.some(r=>key(r)===id)||!discard()||!canSelect())return false;if(!selected.includes(id)&&selected.length>=HANDOFF_SELECTION_LIMIT){setError('근거는 최대 100건 선택할 수 있습니다.');return false;}invalidateReview();setSelected(ids=>ids.includes(id)?ids.filter(v=>v!==id):[...ids,id]);setDraft(null);setFeedback('');return true;};
  const {bundle,text,draftError}=useMemo(()=>{
    try{if(page&&draft&&!changed){const bundle=makeHandoff(page,page.records,selected,draft.manual,draft.at);return {bundle,text:handoffText(bundle),draftError:''};}}
    catch(e){return {bundle:undefined,text:'',draftError:e instanceof Error?e.message:'인계 근거를 확인해 주세요.'};}
    return {bundle:undefined,text:'',draftError:''};
  },[page,draft,selected,changed]);
  const canSelectAll=()=>canSelect()&&!draftError;
  const selectVisible=(expected:HistoryPage,ids:readonly string[])=>{
    const plan=canSelectAll()&&page===expected?historyVisibleSelection(page.records,selected,ids):undefined;
    if(plan?.kind!=='ready'||!discard()||!canSelectAll())return false;
    invalidateReview();setSelected(plan.selected);setDraft(null);
    setFeedback(`표시된 근거 중 ${plan.added}건을 추가 선택했습니다. 화면 밖 선택은 유지하며 이 화면의 인계 초안·검토 사본을 초기화했습니다.`);return true;
  };
  const clearSelection=()=>{
    if(!selected.length||!canSelectAll()||(draft?.edited||review)&&!window.confirm(HISTORY_CLEAR_SELECTION_CONFIRM)||!canSelectAll())return false;
    invalidateReview();setSelected([]);setDraft(null);
    setFeedback(`선택 근거 ${selected.length}건을 모두 해제했습니다. 조회 결과와 입력·표시 조건은 유지합니다. 이미 복사하거나 내보낸 자료는 지우지 않았습니다.`);return true;
  };
  const content=(format:HandoffFormat)=>{if(!canUsePage()||!bundle||changed)throw Error('현재 자료 범위와 조건의 근거로 인계 초안을 먼저 만드세요.');return handoffExport(bundle,text,format);};
  const copy=async()=>{const scope=guard.version,unchanged=()=>guard.version===scope&&isCurrentRender();try{await navigator.clipboard.writeText(content('text').text);if(unchanged())setFeedback('인계 묶음을 복사했습니다.');}catch(e){if(unchanged())setFeedback('자동 복사를 사용할 수 없습니다. 미리보기의 텍스트를 선택해 복사하세요.');}};
  const download=(format:HandoffFormat)=>{if(!isCurrentScope())return;try{const file=content(format),blob=new Blob([file.text],{type:file.type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`devspace-handoff-${bundle!.generatedAt.slice(0,10)}.${file.extension}`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),0);setFeedback('선택한 근거의 인계 파일을 내보냈습니다.');}catch(e){setError((e as Error).message);}};
  return {cacheEnabled,cacheStatus,setCacheEnabled,clearCache,receiveScope,historyVersion,sourceContextVersion,invalidateSourceContext:()=>setSourceContextVersion(n=>n+1),invalidateHistory,scopeVersion,scopeAvailable:!!guard.capture(),scopeBlocked,formChanged,cancelLoad,restoreApplied,currentForm:()=>formValue.current,historyReveal,prepareSessionScope,review,reviewIndex,reviewError,startReview,stepReview,stopReview:()=>{if(isCurrentScope())stopReview();},form,setForm,page,pages,selected,draft,busy,error:error||draftError,feedback,changed,bundle,text,load,toggle,selectVisible,clearSelection,clearView,copy,download,
    createDraft:()=>{if(!canUsePage()||!page||changed||!selected.length||!discard())return;setDraft({at:new Date().toISOString(),manual:emptyHandoffNotes(),edited:false});setError('');setFeedback('');},
    edit:(field:keyof HandoffNotes,value:string)=>{if(!isCurrentScope())return;setShownManualRevision(++manualRevision.current);setDraft(current=>current?{...current,edited:true,manual:{...current.manual,[field]:value}}:null);}};
}
export type HistoryController=ReturnType<typeof useHistoryHandoff>;
