import {useState} from 'react';
import type {Session} from '../shared/contracts.ts';
import type {OfficeView} from './rooms.ts';
import {lightOfficeModel,type SessionListEvidence} from './light-office.ts';
import type {SessionActivities} from './office-state.ts';
import {SessionActivityStatus,SessionManualRole,sessionReference} from './SessionActivityStrip.tsx';
const evidenceTime=new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'medium'});

export function SessionListBadges({evidence,id}:{evidence?:SessionListEvidence;id:string}){
 const marks=evidence?.get(id);
 if(!marks)return null;
 return <span className="session-list-badges">
  {marks.permission&&<span data-evidence="permission"><strong>권한 요청 관측</strong><time dateTime={marks.permission}>{evidenceTime.format(Date.parse(marks.permission))}</time><span>이 세션의 Hook 기록 · 승인 여부 미확인</span></span>}
  {marks.failure&&<span data-evidence="failure"><strong>도구 실패 기록</strong><time dateTime={marks.failure}>{evidenceTime.format(Date.parse(marks.failure))}</time><span>이 세션의 도구 기록 · 복구 여부 미확인</span></span>}
 </span>;
}

export function LightOffice({sessions,activities,evidence,selected,observing,view='all',onSelect,onRoom,widget=false}:{sessions:Session[];activities:SessionActivities;evidence?:SessionListEvidence;selected:string|null;observing:boolean;view?:OfficeView;onSelect:(id:string)=>void;onRoom:(room:OfficeView)=>void;widget?:boolean}){
 const [limit,setLimit]=useState(20),model=lightOfficeModel(sessions,view,selected,activities,widget?5:limit),width=Math.max(1,...model.rooms.map(r=>r.x+r.width)),height=Math.max(1,...model.rooms.map(r=>r.y+r.height));
 return <section className={`light-office ${widget?'light-widget':''}`} aria-label={widget?'작은 관제':'가벼운 지도와 목록'}><p>{observing?'관찰기 연결됨':'마지막 수신 기록 · 현재 상태 미확인'} · {model.total}개 참조{model.ambiguous>0?` · 모호한 ID ${model.ambiguous}개 제외`:''}</p><details open={!widget}><summary>사무실 미니맵 · 방 선택</summary><svg className="office-minimap" viewBox={`-1 -1 ${width+2} ${height+2}`} role="img" aria-label="공통 사무실 방 배치 미니맵 · 방 선택은 아래 버튼"><title>방은 작업 목적 표현이며 실제 위치·참석·진행이나 성공의 인증이 아닙니다.</title>{model.rooms.map(r=><g key={r.id}><rect x={r.x} y={r.y} width={r.width} height={r.height} fill={r.color} stroke={r.selected?'#225d45':'#647478'} strokeWidth={r.selected ? .25 : .08}/><text x={r.x+r.width/2} y={r.y+r.height/2} textAnchor="middle" dominantBaseline="middle" fontSize=".7">{r.name} {r.count}</text></g>)}</svg><div className="minimap-rooms" role="group" aria-label="미니맵 방 선택"><button type="button" aria-pressed={view==='all'} onClick={()=>onRoom('all')}>전체 방</button>{model.rooms.map(r=><button type="button" key={r.id} aria-pressed={view===r.id} onClick={()=>onRoom(r.id)}>{r.name} · {r.count}개</button>)}</div></details><p>Work 목록과 작업 위치 미확인은 방에 배치하지 않습니다. 아래 세션 선택은 기존 상세 근거를 엽니다.</p><ul>{model.rows.map(r=><li key={r.id}><button type="button" aria-pressed={r.id===selected} onClick={()=>onSelect(r.id)}><strong>{r.label}</strong><SessionManualRole session={r.session}/>{r.session.manualProfile&&<small>{sessionReference(r.session,model.rows)}</small>}<span><SessionActivityStatus state={r.state}/> · {r.session.provider==='work'?'대화 목록':r.room?model.rooms.find(room=>room.id===r.room)?.name||'다른 방':'작업 위치 미확인'}</span><SessionListBadges evidence={evidence} id={r.id}/></button></li>)}</ul>{model.rows.length<model.total&&(widget?<p>앞선5개 참조만 표시 · 전체 목록과 상세 근거는 기존 세션 목록에서 확인하세요.</p>:<button type="button" onClick={()=>setLimit(n=>Math.min(100,n+20))} disabled={limit>=100}>세션 더 보기 · {model.rows.length}/{model.total}{limit>=100?' · 표시 상한100개':''}</button>)}</section>;
}
