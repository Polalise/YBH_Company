import {useRef,useState} from 'react';
import type {Session} from '../shared/contracts.ts';
import {stageLabels} from '../shared/contracts.ts';
import {projectWorkbenchRows,workbenchViews,type WorkbenchView} from './project-workbench.ts';
import {normalizeManualSessionName} from './session-quick-find.ts';
const workbenchSessionLabel=(row:Session)=>{
 const manualName=row.manualProfile?.name,raw=manualName||row.title;
 if(typeof raw!=='string')return '이름 미제공';
 const text=manualName?normalizeManualSessionName(raw):raw;
 return text.trim()&&!/[\p{Cc}\p{Cf}]/u.test(text)?text.trim().slice(0,100):'이름 미제공';
};
export function ProjectWorkbench({source,listed,onSelect,composition}:{source:Session[];listed:Session[];onSelect:(session:Session,trigger:HTMLButtonElement)=>void;composition:{readonly current:boolean}}){
 const [view,setView]=useState<WorkbenchView>('all'),[limit,setLimit]=useState(20),latest=useRef({source,listed,onSelect});latest.current={source,listed,onSelect};const rows=projectWorkbenchRows(source,listed,view);
 return <details className="project-workbench"><summary>통합 관제 작업대 · 현재 목록 {projectWorkbenchRows(source,listed,'all').length}개 세션 참조</summary><p>현재 프로젝트·검색·공급자 목록 안의 받은 세션에서 상세 근거와 수동 화이트보드로 이동합니다. 사람 수·실제 동시 작업 수·가용성은 미확인입니다.</p><label>근거별 작업대<select aria-label="근거별 작업대" value={view} onChange={e=>{setView(e.target.value as WorkbenchView);setLimit(20);}}>{Object.entries(workbenchViews).map(([key,text])=><option key={key} value={key}>{text}</option>)}</select></label>
 <p>Codex 기록상 선언은 실제 앱/CLI 실행·현재 연결·설치본 귀속을 인증하지 않습니다.</p>
 <p>일치 {rows.length}개 · 표시 {Math.min(rows.length,limit)}개. 업무 단계는 수동/명령 근거이며 마지막 실패 기록은 현재 장애나 미해결 상태를 뜻하지 않습니다.</p><ul>{rows.slice(0,limit).map(row=><li key={row.id}><button type="button" data-workbench-open={row.id} onClick={event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||composition.current)return;const c=latest.current,match=projectWorkbenchRows(c.source,c.listed,view).find(s=>s.id===row.id&&s.projectId===row.projectId&&s.provider===row.provider&&workbenchSessionLabel(s)===workbenchSessionLabel(row));if(match)c.onSelect(match,event.currentTarget);}}><strong>{workbenchSessionLabel(row)}</strong><small>{row.provider} · {row.projectId} · {row.id}</small></button><p>{row.provider==='work'?'대화 목록 · 활동/단계 미관측':row.stage&&Object.hasOwn(stageLabels,row.stage.stage)?stageLabels[row.stage.stage]+' · '+(row.stage.source==='manual'?'수동':'명령 근거'):'업무 단계 근거 미제공'}</p></li>)}</ul>{limit<rows.length&&<button type="button" onClick={()=>setLimit(n=>n+20)}>세션 참조20개 더 표시</button>}{!rows.length&&<p>현재 받은 목록에 일치 참조 없음 · 실제 업무 부재를 뜻하지 않습니다.</p>}</details>;
}
