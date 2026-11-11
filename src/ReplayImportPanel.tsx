import {useEffect,useRef,useState} from 'react';
import {activityLabels,stageLabels} from '../shared/contracts.ts';
import {importReplay,replayPosition,REPLAY_IMPORT_BYTES,type ImportedReplay} from './replay-import.ts';
const phaseLabels={unknown:'미확인',active:'활동 중 표식',returned:'응답 반환 표식',interrupted:'중단 표식'};
export function ReplayImportPanel({enabled=true}:{enabled?:boolean}){
 const [data,setData]=useState<ImportedReplay|null>(null),[position,setPosition]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const input=useRef<HTMLInputElement>(null),generation=useRef(0),mounted=useRef(true),enabledValue=useRef(enabled);enabledValue.current=enabled;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 const read=async(file:File|undefined)=>{if(!enabledValue.current||!file)return;const receipt=++generation.current;setData(null);setPosition(0);setError('');setBusy(true);const current=()=>mounted.current&&enabledValue.current&&receipt===generation.current;
  try{if(!Number.isSafeInteger(file.size)||file.size<1||file.size>REPLAY_IMPORT_BYTES)throw Error();const value=importReplay(await file.text());if(current())setData(value);}
  catch{if(current())setError('재생 JSON을 읽지 못했습니다. 1MiB 이내의 지원 형식인지 확인하세요. 원문과 오류 상세는 표시하지 않습니다.');}
  finally{if(current())setBusy(false);}
 };
 const clear=()=>{if(!enabledValue.current)return;generation.current++;setData(null);setPosition(0);setBusy(false);setError('');if(input.current)input.current.value='';};
 const move=(value:number)=>{if(!enabledValue.current||!data||busy)return;const next=replayPosition(value,data.recordCount);if(next!==null)setPosition(next);};
 const shown=enabled?data:null,point=shown?.states[position],available=!!shown&&!busy;
 return <section className="history-review" aria-label="보관 재생 JSON 수동 보기"><h3>보관 재생 JSON 수동 보기</h3><p>로컬 export-replay CLI의 JSON을 직접 선택해 저장 순번별로 봅니다. 가져온 논리 상태의 사본이며 원본 계산·출처·digest 일치·실제 과거 초기 상태는 미검증입니다. 현재 사무실·세션 상태에 적용하지 않습니다.</p>
 <label className="history-review-position">재생 JSON 파일<input ref={input} type="file" accept=".json,application/json" aria-label="재생 JSON 파일" disabled={!enabled} onChange={event=>{void read(event.currentTarget.files?.[0]);}}/></label>
 <div className="history-review-actions"><button type="button" aria-disabled={!available||position===0} onClick={()=>move(0)}>재생 초기 위치</button><button type="button" aria-disabled={!available||position===0} onClick={()=>move(position-1)}>이전 재생 위치</button><button type="button" aria-disabled={!available||position===shown?.recordCount} onClick={()=>move(position+1)}>다음 재생 위치</button><button type="button" aria-disabled={!available||position===shown?.recordCount} onClick={()=>{if(shown)move(shown.recordCount);}}>마지막 재생 위치</button><button type="button" aria-disabled={!enabled||!data&&!busy&&!error} onClick={clear}>재생 사본 비우기</button></div>
 {!enabled?<p>관찰 자료 범위 미확인 · 가져오기와 이전 사본 사용을 보류합니다.</p>:busy?<p role="status">선택한 JSON 읽는 중…</p>:error?<p role="alert">{error}</p>:shown&&point?<>
 <label className="history-review-position">수동 재생 위치<select aria-label="수동 재생 위치" value={position} onChange={event=>move(Number(event.currentTarget.value))}>{shown.states.map(s=><option key={s.position} value={s.position}>{s.position} / {shown.recordCount}</option>)}</select></label>
 <p>가져온 부분 사본 · 형식 {shown.version}/{shown.exportVersion} · 저장 범위 {shown.sourceWindow.fromSeq} ~ {shown.sourceWindow.throughSeq} · 사건 {shown.recordCount}건</p><p>입력 digest 표식: <code style={{overflowWrap:'anywhere'}}>{shown.inputDigest}</code> · 원본과 대조하지 않았습니다.</p>
 <article aria-label="현재 재생 위치"><strong>{position===0?'초기 상태 미확인 · 위치0의 부분 초기값':'가져온 논리 상태 · 원본 계산 미검증'}</strong><p>위치 {position}/{shown.recordCount} · 저장 순번 {point.seq??'미기록'} · 사건 {point.eventKind??'없음'}</p><p>발생(UTC) {point.occurredAt??'미기록'}<br/>수신(UTC) {point.observedAt??'미기록'}</p><p>상태 {phaseLabels[point.phase]} · 활동 {activityLabels[point.activity]} · 단계 {stageLabels[point.stage]}</p><p>대기 도구 표식 {point.pendingToolCount}건 · 마지막 결과 {point.lastOutcome} · 턴 ID 기록 {point.turnIdentityRecorded?'있음':'없음'}</p><p>원수집 복원 표식 {point.originalHistorical===null?'해당 없음':point.originalHistorical?'복원 기록':'수신 기록'}</p></article></>:<p>열린 재생 사본 없음. JSON은 현재 화면 메모리에서만 읽습니다.</p>}
 <p>자동 재생·타이머·도구 재실행·파일 저장·API·전송은 없습니다. 조회 입력/선택/인계 초안과 별개이며 자료 범위 변경·화면 이력 자료 비우기·화면 종료 시 제거됩니다. 빠진 이력과 실행 시간·인과 순서는 복원하지 않습니다.</p></section>;
}
