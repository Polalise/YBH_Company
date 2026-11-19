import {useEffect,useRef,useState} from 'react';
import {DOC_SEARCH_TAGS,docSearchInput,receiveDocSearchResult,type DocSearchInput,type DocSearchResult,type DocSearchScope,type DocSearchTag} from '../shared/doc-search.ts';
import {readDocSearchJson} from './doc-search-response.ts';
const initial=()=>({projectId:'office',query:'',scope:'metadata' as DocSearchScope,limit:10,tag:'' as DocSearchTag|''});
export function LocalDocSearchPanel({enabled=true}:{enabled?:boolean}){
 const [form,setForm]=useState(initial),[result,setResult]=useState<DocSearchResult|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const formRef=useRef(form),enabledRef=useRef(enabled),alive=useRef(true),generation=useRef(0),pending=useRef<AbortController|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);formRef.current=form;enabledRef.current=enabled;
 const invalidate=()=>{generation.current++;pending.current?.abort();pending.current=null;if(timer.current!==null)clearTimeout(timer.current);timer.current=null;};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;invalidate();};},[]);
 const cancel=()=>{if(!enabledRef.current)return;invalidate();setBusy(false);setError('검색 응답 대기를 취소했습니다. 서버 읽기 중단 여부는 미확인입니다.');};
 const clear=()=>{if(!enabledRef.current)return;invalidate();const next=initial();formRef.current=next;setForm(next);setResult(null);setBusy(false);setError('');};
 const edit=(field:'query'|'scope'|'tag',value:string)=>{if(!enabledRef.current)return;invalidate();const next={...formRef.current,[field]:value};formRef.current=next;setForm(next);setBusy(false);setResult(null);setError('');};
 const search=async()=>{if(!enabledRef.current||pending.current)return;let input:DocSearchInput;try{const f=formRef.current;input=docSearchInput({...f,tag:f.tag||undefined});}catch{setError('검색어1~200자·최대8단어와 검색 범위를 확인해 주세요.');return;}
  invalidate();const receipt=generation.current,controller=new AbortController();pending.current=controller;const signature=JSON.stringify(formRef.current),current=()=>alive.current&&enabledRef.current&&receipt===generation.current&&signature===JSON.stringify(formRef.current);
  setResult(null);setBusy(true);setError('');timer.current=setTimeout(()=>{if(!current())return;generation.current++;controller.abort();pending.current=null;timer.current=null;setBusy(false);setError('검색 응답이10초 안에 오지 않았습니다. 자동 재시도하지 않습니다.');},10000);
  try{const response=await fetch('/api/doc-search',{method:'POST',headers:{'content-type':'application/json','x-office-intent':'manual'},body:JSON.stringify(input),signal:controller.signal});const parsed=receiveDocSearchResult(await readDocSearchJson(response),input);if(current())setResult(parsed);}
  catch{if(current())setError('로컬 문서 검색을 완료하지 못했습니다. 로컬 접속과 허용 목록을 확인하고 직접 다시 요청하세요.');}
  finally{if(current()){if(timer.current!==null)clearTimeout(timer.current);timer.current=null;pending.current=null;setBusy(false);}}
 };
 const shown=enabled?result:null;
 return <section className="history-review" aria-label="로컬 허용 문서 검색"><h3>로컬 허용 문서 검색</h3><p>문서 목록 범위 office · 현재 작업 프로젝트와 별도입니다. 검토된 고정 허용 문서만 읽으며 원격 중계에서는 제공하지 않습니다. 검색어는 검색 버튼 또는 Enter를 눌렀을 때만 이 로컬 서버에 보냅니다.</p>
 <form aria-label="문서 검색 조건" onSubmit={event=>{event.preventDefault();void search();}}>
 <label className="history-review-position">문서 검색어<input aria-label="문서 검색어" value={form.query} maxLength={200} disabled={!enabled} onChange={event=>edit('query',event.currentTarget.value)}/></label>
 <label className="history-review-position">문서 검색 범위<select aria-label="문서 검색 범위" value={form.scope} disabled={!enabled} onChange={event=>edit('scope',event.currentTarget.value)}><option value="metadata">문서 제목·분류</option><option value="headings">절 제목</option><option value="paragraphs">허용 절의 평문 문단</option></select></label>
 <label className="history-review-position">문서 분류<select aria-label="문서 분류" value={form.tag} disabled={!enabled} onChange={event=>edit('tag',event.currentTarget.value)}><option value="">전체 검토 분류</option>{DOC_SEARCH_TAGS.map(tag=><option key={tag} value={tag}>{tag}</option>)}</select></label>
 <div className="history-review-actions"><button type="submit" aria-disabled={!enabled||busy}>{busy?'문서 검색 중…':'문서 검색'}</button><button type="button" aria-disabled={!enabled||!busy} onClick={()=>{if(busy)cancel();}}>문서 검색 대기 취소</button><button type="button" aria-disabled={!enabled||!busy&&!result&&!error&&!form.query} onClick={clear}>문서 검색 비우기</button></div></form>
 {!enabled?<p>관찰 자료 범위 미확인 · 이전 검색 결과 사용을 보류합니다.</p>:error?<p role="alert">{error}</p>:busy?<p role="status">허용 문서를 새로 읽는 중…</p>:null}
 {shown&&<section aria-label="문서 검색 결과"><p role="status">{shown.status==='partial'?'부분 검색 · 제외·제한 범위 있음':'제한 읽기 확인 · 전체 자료 검증 아님'} · 선택 문서 {shown.selectedSources}개 중 확인 {shown.available}개 · 일치 {shown.total}건 중 표시 {shown.hits.length}건</p><p>조회 확인(UTC) {shown.checkedAt} · 원문 최신성·사실 정확도·공개 권한 인증이 아닙니다.</p>{shown.coverage&&<p>제한 탐색 후보 {shown.coverage.recognized} · 허용 {shown.coverage.available} · 제외 {shown.coverage.skipped} · 탐색 제한 문서 {shown.coverage.limitedDocuments.length}개</p>}{shown.issues.length>0&&<details><summary>제외·제한 근거 {shown.issues.length}개</summary><ul>{shown.issues.map((issue,i)=><li key={i}>{issue.id} · {issue.code}{issue.count!==undefined?' · '+issue.count+'건':''}</li>)}</ul></details>}
 <ol>{shown.hits.map(hit=><li key={hit.id+':'+(hit.paragraph?.startLine??hit.heading?.line??0)}><article><strong>{hit.title}</strong><p>문서 {hit.id} · 분류 {hit.tags.join(' / ')}</p><code>{hit.path} · SHA256 {hit.sha256}</code>{hit.heading&&<p>절 {hit.heading.title} · {hit.heading.line}행</p>}{hit.paragraph&&<><p>절 {hit.paragraph.heading.title} · 문단 {hit.paragraph.startLine}~{hit.paragraph.endLine}행</p><p className="doc-search-excerpt">{hit.paragraph.excerpt}</p><p>{hit.paragraph.excerptTruncated?'앞선220자 발췌 · 원문 일부':'제한된 평문 발췌'} · 일치 필드 {hit.paragraph.matchedFields.join(' / ')}</p></>}</article></li>)}</ol>{!shown.hits.length&&<p>이번 제한 범위에 일치 결과 없음 · 범위 밖 근거의 부재를 뜻하지 않습니다.</p>}</section>}
 <p>결과는 이번 파일 hash의 제한 사본입니다. 수정·삭제는 다음 명시 검색에서 확인하며 자동 갱신·저장·다운로드·원문 열기·실행은 없습니다. 조건 변경·자료 범위 변경·검색 비우기·화면 종료 후 이전 응답을 적용하지 않습니다.</p></section>;
}
