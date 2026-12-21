import {uniqueSceneSessions} from '../scene-identity.ts';
import {useEffect,useMemo,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import type {Session} from '../../shared/contracts.ts';
import type {Species} from '../office/appearance.ts';
import {Office} from '../Office.tsx';
import {roomDefinitions} from '../rooms.ts';
import {isRoomView,type FloorRoomId} from '../office/world.ts';
import {sceneSessions} from '../office/runtime.ts';
import {observedRoom} from './state.ts';
import {SceneSessionList} from '../SessionActivityStrip.tsx';
import {sessionActivities,type SessionActivities} from '../office-state.ts';
import type {SceneRecovery} from './use-mobile.ts';

type Props={activities?:SessionActivities;roomOverride?:FloorRoomId;sessions:Session[];species:(id:string)=>Species;selected:string|null;observing:boolean;now:number;reduced:boolean;onSelect:(id:string)=>void;recovery:SceneRecovery};
// Room geometry, seats, prop contacts, depth and fixed-length arms come from
// the same renderer. A mobile room selection never changes observed activity.
export function MobileScene({activities,roomOverride,sessions,species,selected,observing,now,reduced,onSelect,recovery}:Props){
 const known=uniqueSceneSessions(sessions).filter(s=>s.provider!=='work'&&isRoomView(observedRoom(s)));
 const preferred=known.find(s=>s.id===selected)||known[0];
 const preferredRoom=preferred?observedRoom(preferred):'reading';
 const [choice,setChoice]=useState<{id:FloorRoomId;selection:string|null}|null>(null);
 const room:FloorRoomId=roomOverride??(choice?.selection===selected?choice.id:isRoomView(preferredRoom)?preferredRoom:'reading');
 const registry=useMemo(()=>({version:3 as const,records:Object.fromEntries(known.map(s=>[s.id,species(s.id)]))}),[known.map(s=>s.id+':'+species(s.id)).join('|')]);
 const visible=sceneSessions(known,selected,room,now),definition=roomDefinitions.find(r=>r.id===room)!;
 const states=activities??sessionActivities(visible,observing,now,new Map());
 const [hidden,setHidden]=useState(document.hidden);
 useEffect(()=>{const change=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change);},[]);
 return <section className="mo-scene mo-room-scene" aria-label="관측된 직원의 오피스" data-room={room}>
  <div className="mo-room-heading"><label>둘러볼 방<select aria-label="둘러볼 방" disabled={!!roomOverride} value={room} onChange={e=>setChoice({id:e.target.value as FloorRoomId,selection:selected})}>{roomDefinitions.map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label><span>{observing?'최근 관측':'마지막 관측 · 동작 정지'}<small>캐릭터 {visible.length}개 표시</small></span></div>
  <p className="mo-room-description">{definition.description}</p>
  {recovery.failure?<div className="mo-room-error" role="alert"><p>{recovery.failure}</p><button type="button" onClick={recovery.retry}><RefreshCw size={16}/>오피스 그림 다시 불러오기</button></div>:<Office key={recovery.attempt} idPrefix="mobile-room-" seatedCycles showCaptions={false} activities={activities} now={now} sessions={known} selected={selected} onSelect={onSelect} reduced={reduced||hidden} observing={observing} view={room} appearanceRegistry={registry} onAssetError={recovery.fail}/>}
  <p className="mo-room-touch">화면을 끌어 이동 · +로 확대 · 화면 밖은 스크롤</p>
  {visible.length?<SceneSessionList className="mo-room-roster" sessions={visible} activities={states} selected={selected} onSelect={onSelect} label={`${definition.name} 직원`}/>:<p className="mo-room-empty">이 방에 표시할 관측 직원이 없습니다.</p>}
 </section>;
}
