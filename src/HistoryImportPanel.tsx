import {useEffect,useRef,useState} from 'react';
import {HISTORY_IMPORT_LIMITS,type ImportedReplayCopy} from '../shared/history-import.ts';
import {readReplayCopies} from './history-import-state.ts';

export function HistoryImportPanel({scope}:{scope:string}){
 const [loadedScope,setLoadedScope]=useState('');
 const [copies,setCopies]=useState<ImportedReplayCopy[]>([]),[selected,setSelected]=useState(''),[position,setPosition]=useState(0),[progress,setProgress]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const pending=useRef<AbortController|null>(null),latestScope=useRef(scope);latestScope.current=scope;
 useEffect(()=>{pending.current?.abort();pending.current=null;setCopies([]);setSelected('');setPosition(0);setProgress('');setNotice('');setError('');},[scope]);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 const read=async(files:File[])=>{
  pending.current?.abort();const controller=new AbortController(),startScope=scope;pending.current=controller;setProgress('사본 형식 확인 중');setError('');setCopies([]);setSelected('');setPosition(0);setNotice('');
  try{const result=await readReplayCopies(files,controller.signal,(done,total)=>{if(!controller.signal.aborted)setProgress(`선택 사본 ${done}/${total}`);});if(controller.signal.aborted||startScope!==latestScope.current)return;setLoadedScope(startScope);setCopies(result.copies);setSelected(result.copies[0]?.id??'');setNotice(`불러온 정제 사본 ${result.copies.length}개 · 동일 바이트 중복 ${result.duplicates}개 제외 · 디스크/서버에 추가 저장하지 않음`);}
  catch{if(!controller.signal.aborted&&startScope===latestScope.current)setError('선택 사본의 메타데이터 형식·상한을 확인하지 못했습니다. 원본 JSONL은 로컬 변환 CLI를 먼저 사용하세요.');}
  finally{if(pending.current===controller){pending.current=null;setProgress('');}}
 };
 const visibleCopies=loadedScope===scope?copies:[];
 const copy=visibleCopies.find(c=>c.id===selected),frame=copy?.frames[position],native=copy?.native;
 return <details><summary>정제된 과거 자료 사본 여러 개 열기</summary>
  <p>이 앱의 재생 JSON 또는 로컬 native 변환 CLI가 만든 reports/*.json만 선택합니다. 원본 JSONL·staging manifest는 받지 않습니다. 선택한 파일은 이 화면 메모리에서만 읽고 도구 실행·서버 이력 주입·네트워크 전송을 하지 않습니다.</p>
  <p>최대 {HISTORY_IMPORT_LIMITS.files}개 · 파일당1MiB · 입력합64MiB · 정제합16MiB/64,000사건. 파일의 프로젝트·기간·hash·버전은 작성자의 주장으로 표시하며 출처 진위·현재 자료와 일치·실제 과거 상태를 인증하지 않습니다. 작업 범위/자료 버전 변경 시 표시 사본을 비웁니다. 원본 파일은 별도로 남습니다.</p>
  <label>정제된 과거 자료 JSON 선택<input type="file" aria-label="정제된 과거 자료 JSON 선택" multiple accept=".json,application/json" disabled={!!progress} onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value='';if(files.length)void read(files);}}/></label>
  {progress&&<><p role="status">{progress}</p><button type="button" onClick={()=>{pending.current?.abort();pending.current=null;setProgress('');setNotice('사본 채택 대기를 취소했습니다. 이미 시작한 파일 I/O의 중단 여부는 미확인입니다.');}}>사본 읽기 취소</button></>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!!visibleCopies.length&&<><label>선택 사본<select aria-label="선택 과거 자료 사본" value={selected} onChange={e=>{setSelected(e.target.value);setPosition(0);}}>{visibleCopies.map((c,i)=><option key={c.id} value={c.id}>{i+1}. {c.provider} · {c.projectId} · {c.sessionId}{c.native?` · 조각 ${c.native.chunkIndex}`:''}</option>)}</select></label><button type="button" onClick={()=>{setCopies([]);setSelected('');setPosition(0);setNotice('표시 사본을 비웠습니다. 선택했던 원본 파일은 유지됩니다.');}}>표시 사본 모두 비우기</button></>}
  {copy&&frame&&<section aria-label="수동 과거 자료 사본"><h4>부분 자료 사본 · 형식 확인만 수행</h4><p>{copy.provider} · {copy.projectId} · {copy.sessionId} · 사건 {copy.recordCount}건 · 주장 기간(UTC) {copy.from} ~ {copy.to} · 생성 시각 주장 {copy.generatedAt}</p><p>주장 input hash {copy.inputDigest} · {native?'등록 목록 hash 주장':'자료 버전 주장'} {copy.sourceVersion}</p>
   {native&&<><p>선택 입력 {native.inputIndex} · 조각 {native.chunkIndex} · 앞 조각 기준선 {native.continuation?'있음: 이 파일만으로 계산 검증 못함':'없음'} · 원본 바이트수 주장 {native.bytes} · code hash 주장 {native.codeHash}. 관측 시각은 변환 시각이며 원래 수신 시각은 미확인입니다.</p><p>입력 전체 집계 주장: 행 {native.coverage.lines} · 사건 {native.coverage.events} · 손상 JSON {native.coverage.malformed} · UTF8 제외 {native.coverage.invalidUtf8} · 긴 행 제외 {native.coverage.oversizedLines} · 정규화 제외 {native.coverage.normalizationRejected} · 지원 밖 사건 {native.coverage.unsupportedEvents} · 상태 미확인 {native.coverage.unavailableFrames} · 상태 상한 {native.coverage.stateLimit} · 상한 뒤 행/사건 {native.coverage.unprocessedRecordsAfterLimit}/{native.coverage.unprocessedEventsAfterLimit}. 여러 조각의 같은 입력 집계는 합산하지 않습니다.</p></>}
   <div className="history-actions"><button type="button" disabled={position===0} onClick={()=>setPosition(0)}>사본 처음으로</button><button type="button" disabled={position===0} onClick={()=>setPosition(n=>n-1)}>사본 이전 위치</button><button type="button" disabled={position===copy.recordCount} onClick={()=>setPosition(n=>n+1)}>사본 다음 위치</button></div>
   <label>사본 재생 위치<input type="range" aria-label="사본 재생 위치" min={0} max={copy.recordCount} value={position} onChange={e=>setPosition(Number(e.target.value))}/></label>
   <p>위치 {position}/{copy.recordCount} · 저장/변환 순번 {frame.seq??'기준선'} · 사건 {frame.eventKind??'기준선'} · 사건 시각 {frame.occurredAt??'해당 없음'} · 관측/변환 시각 {frame.observedAt??'해당 없음'} · 원본 수집 주장 {frame.originalHistorical===null?'해당 없음':frame.originalHistorical?'과거/수동 변환':'수신'}</p>
   <p>논리 상태 {frame.projection} · 이유 {frame.reason} · phase {frame.phase??'미확인'} · activity {frame.activity??'미확인'} · 보관 요청 중 {frame.pendingToolCount??'미확인'} · 마지막 결과 {frame.lastOutcome??'미확인'} · 단계 {frame.stage??'미확인'}{frame.activityHint?` · 정규화 활동 표식 ${frame.activityHint}`:''}{frame.outcomeHint?` · 결과 표식 ${frame.outcomeHint}`:''}</p>
  </section>}
 </details>;
}
