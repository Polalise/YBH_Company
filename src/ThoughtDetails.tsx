import type {Observation,Session} from '../shared/contracts.ts';
import {calendarTime} from '../shared/observation-support.ts';
import {progressView,progressTurn,type ProgressEvent} from './progress-state.ts';
const date=(value:string)=>new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value));
const fileName=(value:unknown)=>typeof value==='string'&&value.trim()&&value.length<=4096&&!/[\p{Cc}\p{Cf}]/u.test(value)?value:undefined;
function ProgressEntry({session,event,events}:{session:Session;event:ProgressEvent;events:readonly ProgressEvent[]}){
  const at=calendarTime(event.occurredAt),{file,lineOffset,historical}=event.evidence;
  return <article className="thought-entry">
    <strong>{event.progress!.kind==='reasoning-summary'?'제공된 추론 요약':'공개 진행 설명'}</strong>
    <p className="thought-text">{event.progress!.text}</p>
    <p className="thought-meta">{at?<time dateTime={at}>{date(at)}</time>:'시각 미확인'} · {event.evidence.source==='claude'?'Claude Code':'Codex'} · {progressTurn(session,event,events)}{historical===true?' · 기록 복원':historical===false?'':' · 복원 여부 미확인'}</p>
    {event.progress!.limited&&<p className="thought-meta">긴 내용의 앞부분만 표시합니다.</p>}
    <details className="thought-evidence"><summary>요약 근거 위치</summary><code>{fileName(file)??'근거 위치 미확인'} · byte {Number.isSafeInteger(lineOffset)&&lineOffset>=0?lineOffset:'미확인'}</code></details>
  </article>;
}
export function ThoughtDetails({session,events,observing,idPrefix=''}:{session:Session;events:Observation[];observing:boolean;idPrefix?:string}){
  const {state,entries:[latest,...history],rejected,unknownTimes}=progressView(session,events);
  return <section id={`${idPrefix}thought-details`} className="thought-details" tabIndex={-1} aria-labelledby={`${idPrefix}thought-heading`}>
    <h3 id={`${idPrefix}thought-heading`}>생각·진행 요약</h3>
    <p className="thought-meta">제공된 요약과 공개 진행 설명입니다. 실행 상태·완료 여부는 활동 근거에서 확인하세요.</p>
    {!observing&&<p className="thought-notice" role="status">연결 확인 중 · 마지막 수신 기록을 표시합니다.</p>}
    {rejected>0&&<p className="thought-notice">표시 범위를 확인하지 못한 공개 요약 자료 {rejected}건을 제외했습니다.</p>}
    {unknownTimes>0&&<p className="thought-notice">시각 미확인 요약은 시각이 확인된 요약 뒤에 표시합니다. 실제 순서는 다를 수 있습니다.</p>}
    {state==='unsupported'?<p>Work 대화 목록에서는 생각·진행 요약을 제공하지 않습니다.</p>:state==='unknown'?<p className="thought-empty">공급자·세션 범위 또는 받은 목록 미확인 · 공개 요약을 표시하지 않습니다.</p>:latest?<>
      <ProgressEntry session={session} event={latest} events={events}/>
      {history.length>0&&<details className="thought-history"><summary>이전 요약 {history.length}개 보기</summary><ol>{history.map(e=><li key={e.key}><ProgressEntry session={session} event={e} events={events}/></li>)}</ol></details>}
    </>:rejected>0?<p className="thought-empty">표시할 수 있는 공개 요약이 없습니다.</p>:<p className="thought-empty">제공된 요약 없음 · 기록에 공개 요약이나 진행 설명이 남으면 여기에 표시합니다. 비공개 분석과 암호화된 내용은 읽지 않습니다.</p>}
    <p className="thought-meta">최근 최대 10개 · 추가 모델 호출 없음</p>
  </section>;
}
