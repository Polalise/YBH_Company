import type {Study} from '../office/room-design.ts';
import type {Validation,LayoutIssue} from './validation.ts';
import {layoutChanges} from './workspace.ts';

export type LayoutSelection={kind:'items'|'obstacles'|'stations';id:string};
export function issueSelection(room:Study,issue:LayoutIssue,report:Validation):LayoutSelection|undefined{
 if(issue.kind&&room[issue.kind].some(row=>row.id===issue.target))return {kind:issue.kind,id:issue.target};
 if(report.collisions.some(c=>c.room===room.id&&(c.first===issue.target||c.second===issue.target))&&room.obstacles.some(o=>o.id===issue.target))return {kind:'obstacles',id:issue.target};
 if(room.stations.some(s=>s.id===issue.target))return {kind:'stations',id:issue.target};
 if(room.items.some(s=>s.id===issue.target))return {kind:'items',id:issue.target};
 if(room.obstacles.some(s=>s.id===issue.target))return {kind:'obstacles',id:issue.target};
}
const number=(n:number)=>Number.isFinite(n)?Number(n.toFixed(4)).toString():'미확인';
export function ContactPanel({room,selection,report}:{room:Study;selection:LayoutSelection;report?:Validation}){
 const contact=report?.contactChecks.find(c=>c.room===room.id&&(c.station===selection.id||c.item===selection.id));
 const sample=contact?.sample;
 if(!report)return <p className="le-caption">초안이 바뀌었습니다. 배치 검증 후 현재 좌표의 접점·동선·충돌 결과를 확인하세요.</p>;
 if(!contact||!sample)return <p className="le-caption">선택 항목의 팔 접점 검사 결과가 없습니다. 기하 오류가 있으면 먼저 해결하세요. 접점이 없는 가구는 팔 검사를 하지 않습니다.</p>;
 const points=[contact.target,sample.shoulder,sample.elbow,sample.hand,sample.farShoulder,sample.farElbow,sample.farHand];
 const minX=Math.min(...points.map(p=>p.x))-.12,minY=Math.min(...points.map(p=>p.y))-.12,width=Math.max(...points.map(p=>p.x))-minX+.12,height=Math.max(...points.map(p=>p.y))-minY+.12;
 return <section className="le-contact" aria-label="선택 접점의 투영 검사" data-contact-state={contact.reachable?'reachable':'failed'}>
  <h3>{contact.station} · {contact.reachable?'표본 도달 검사 통과':'도달 실패 표본'}</h3>
  <p>소품 {contact.item}의 실제 접점과 고정 길이 팔 표본입니다. 방 평면과 다른 <strong>런타임 아이소메트릭 투영 좌표</strong>이며 새 치수를 추정하지 않습니다.</p>
  <svg viewBox={[minX,minY,Math.max(width,.3),Math.max(height,.3)].join(' ')} role="img" aria-label="접점 목표와 두 팔의 어깨·팔꿈치·손 투영">
   <polyline points={[sample.farShoulder,sample.farElbow,sample.farHand].map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#596879" strokeWidth=".018" strokeDasharray=".04 .02"/>
   <polyline points={[sample.shoulder,sample.elbow,sample.hand].map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#336ab1" strokeWidth=".018"/>
   {[sample.shoulder,sample.elbow,sample.hand].map((p,i)=><circle key={i} cx={p.x} cy={p.y} r=".022" fill="#336ab1"/>)}
   <path d={`M${contact.target.x-.035} ${contact.target.y}h.07 M${contact.target.x} ${contact.target.y-.035}v.07`} stroke={contact.reachable?'#315c44':'#a44d42'} strokeWidth=".018"/>
  </svg>
  <p className="le-caption">실선: 가까운 팔 · 점선: 반대 팔 · 십자: 소품 목표. 전체16종·12초/65위치 검사 중 {contact.reachable?'대표':'최초 실패'} 표본 {sample.species}, {number(sample.seconds)}초. 목표 ({number(contact.target.x)}, {number(contact.target.y)}).</p>
 </section>;
}
export function LayoutDiff({baseline,draft}:{baseline:Study[];draft:Study[]}){
 let result:ReturnType<typeof layoutChanges>;try{result=layoutChanges(baseline,draft);}catch{return <p className="le-warning">초안에 유효하지 않은 값이 있어 변경 비교를 보류합니다. 값을 수정한 뒤 확인하세요.</p>;}
 return <details className="le-diff"><summary>공통 원본과 초안의 변경 {result.total}개</summary>
  {!result.total?<p>공통 원본과 초안이 같습니다.</p>:<><p>서버 저장이나 실제 파일 diff가 아닌 현재 공통 원본→이 탭 초안의 필드 비교입니다.</p><ul>{result.changes.map(c=><li key={[c.room,c.kind,c.id,c.field].join(':')}><strong>{c.room} / {c.id} / {c.field}</strong><span>{c.before} → {c.after}</span></li>)}</ul>{result.omitted>0&&<p>나머지 {result.omitted}개 변경은 이 목록에서 생략했습니다.</p>}</>}
 </details>;
}
