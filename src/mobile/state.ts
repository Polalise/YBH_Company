import type {Observation,Session} from '../../shared/contracts.ts';
import {uniqueSceneSessions} from '../scene-identity.ts';
import {sessionProviderListLabel} from '../session-provider-filter.ts';
import {activityLabels} from '../../shared/contracts.ts';
import {processingState,recentActivity,type SessionActivities} from '../office-state.ts';
import {roomDefinitions,roomId} from '../rooms.ts';
import type {Species} from '../office/appearance.ts';

export type MobileState={kind:'active'|'processing'|'input'|'failed'|'returned'|'interrupted'|'history'|'unknown'|'disconnected'|'metadata';label:string;animate:boolean;active:boolean};
export type MobileTab='office'|'employees'|'tasks'|'history';

export function mobileSessionCounts(activities:SessionActivities){
 const states=[...activities.values()];
 const active=states.filter(state=>state.kind==='requesting'||state.kind==='processing').length;
 const failed=states.filter(state=>state.kind==='failed'||state.recentToolFailure).length;
 return {active,failed,waiting:states.length-active-failed};
}
export const providerLabel=(s:Session)=>sessionProviderListLabel(s.provider);
export const sessionLabel=(s:Session)=>(s.manualProfile?s.manualProfile.name+' · 수동 프로필':s.title)||`${providerLabel(s)} · ${s.id.slice(-6)}`;
export const roomName=(id:string)=>roomDefinitions.find(r=>r.id===id)?.name||'위치 미확인';
export const observedRoom=(s:Session)=>s.provider==='work'||s.projectionRecovery?'neutral':roomId(s);
export const usesWaitingPlace=(s:Session)=>s.provider!=='work'&&observedRoom(s)==='neutral';
export function waitingSessions(sessions:Session[],selected:string|null,now=Date.now()){
 return uniqueSceneSessions(sessions).filter(s=>usesWaitingPlace(s)&&(s.id===selected||s.phase==='active'&&recentActivity(s,now)))
  .toSorted((a,b)=>Number(b.id===selected)-Number(a.id===selected)||a.id.localeCompare(b.id));
}
export function mobileState(s:Session,observing:boolean,now=Date.now()):MobileState{
 const state=(kind:MobileState['kind'],label:string,animate=false,active=false)=>({kind,label,animate,active});
 if(s.provider==='work')return state('metadata','대화 목록 · 실행 미확인');
 if(!observing)return state('disconnected','활동 확인 대기');
 if(s.projectionRecovery)return state('unknown','기록 재확인 중');
 if(!recentActivity(s,now))return state('history','과거 기록');
 if(s.phase==='interrupted')return state('interrupted','중단 기록');
 if(s.phase==='active'&&s.activity==='input')return state('input','입력 대기');
 if(s.lastOutcome==='failed'&&!Object.keys(s.activeTools).length)return state('failed','마지막 작업 실패');
 if(s.phase==='returned')return state('returned','응답 반환');
 if(s.phase==='active'&&Object.keys(s.activeTools).length)return state('active','최근 작업 중',true,true);
 const processing=processingState(s,now,observing);
 if(processing==='processing')return state('processing','요청 처리 중',false,true);
 return state('unknown','활동 확인 대기');
}
export function locationLabel(s:Session,observing:boolean,now=Date.now()){
 if(s.provider==='work')return '작업 위치 미확인';
 if(s.projectionRecovery)return '작업 위치 재확인 중';
 const id=roomId(s),name=roomName(id),state=mobileState(s,observing,now);
 if(id==='neutral'||name==='위치 미확인')return '작업 위치 미확인';
 if(s.stage?.source==='manual')return `수동 지정 · ${name}`;
 if(state.kind==='active')return `${name}에서 작업 중`;
 if(state.kind==='processing')return `${name} · 요청 처리 중`;
 if(state.kind==='input')return `${name} · 입력 대기`;
 return `마지막 관측 · ${name}`;
}
export function eventLocation(event:Observation,_session:Session){
 const room=roomId({activity:event.activity,stage:event.detail?.stage?{stage:event.detail.stage,source:'command',occurredAt:event.occurredAt}:undefined});
 return room==='neutral'?'위치 미확인':roomName(room);
}
export function latestWork(events:Observation[]){
 const result=new Map<string,Observation>();
 for(const event of events){const old=result.get(event.sessionId);if(event.detail&&(!old||Date.parse(event.occurredAt)>=Date.parse(old.occurredAt)))result.set(event.sessionId,event);}
 return result;
}
export function workLabel(s:Session,event?:Observation){return s.provider==='work'?'대화 목록 메타데이터':event?.detail?.label||s.summary||activityLabels[s.activity];}
export function sceneCast(sessions:Session[],selected:string|null,observing:boolean,now=Date.now()){
 const eligible=uniqueSceneSessions(sessions).filter(s=>s.provider!=='work'&&!usesWaitingPlace(s)&&(s.id===selected||!s.projectionRecovery&&(mobileState(s,observing,now).active||s.phase==='active'&&recentActivity(s,now))));
 const ordered=eligible.toSorted((a,b)=>Number(b.id===selected)-Number(a.id===selected)||a.id.localeCompare(b.id));
 const rooms=new Set<string>();return ordered.filter(s=>{const room=observedRoom(s);if(rooms.has(room)||rooms.size>=3)return false;rooms.add(room);return true;});
}
export const newSpecies=new Set<Species>(['cat','rabbit','dog','bear']);
export function portraitUrl(species:Species,thumbnail=false){return newSpecies.has(species)?`/office-assets/mobile-v1/portraits/${species}-${thumbnail?'thumbnail':'portrait'}.webp`:`/office-assets/full-v3/characters/${species}/idle-front@2x.png`;}
export function spriteUrl(species:Species,pose:string){return newSpecies.has(species)?`/office-assets/mobile-v1/characters/${species}/${pose}@2x.png`:`/office-assets/full-v3/characters/${species}/${pose==='wait'?'idle-front':pose==='sit'&&species==='fox'?'type-0':pose}@2x.png`;}
export function backgroundRoom(s:Session){const id=observedRoom(s);return ['reading','executing','editing'].includes(id)?id:'unknown';}
export function stationRoom(s:Session){const room=observedRoom(s);return ['reading','review'].includes(room)?'reading':room==='executing'?'executing':['editing','testing'].includes(room)?'editing':'neutral';}
export function safeTargetUrl(value?:string){try{if(!value)return;const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:undefined;}catch{return;}}
