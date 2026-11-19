import {canonicalObservationTime} from '../shared/observation-support.ts';
import {sessionEventWindow} from './session-event-window.ts';
export const SESSION_EVENT_KIND_OPTIONS=[['all','전체 활동 근거'],['requests','도구 요청'],['results','도구 결과'],['permissions','권한 요청'],['turns','턴 기록'],['sessions','세션 기록'],['usage','사용량·한도 기록']] as const;
export type SessionEventKindFilter=typeof SESSION_EVENT_KIND_OPTIONS[number][0];
const groups:Record<string,SessionEventKindFilter>={'tool.started':'requests','tool.completed':'results','permission.requested':'permissions','turn.started':'turns','turn.returned':'turns','turn.interrupted':'turns','session.observed':'sessions','session.ended':'sessions','usage.observed':'usage','quota.exceeded':'usage'};
export const isSessionEventKindFilter=(v:unknown):v is SessionEventKindFilter=>typeof v==='string'&&SESSION_EVENT_KIND_OPTIONS.some(([key])=>key===v);
/** Input is already scope-validated. Filter before the 35-row window; never infer missing history. */
export function sessionEventKindWindow<T extends {kind:string;occurredAt:string;seq:number}>(received:readonly T[],filter:unknown){
 if(!Array.isArray(received)||received.length>10000||!isSessionEventKindFilter(filter))return {known:false,eligible:0,matched:0,omitted:0,events:[] as T[]};
 const valid=received.filter(e=>e&&Object.hasOwn(groups,e.kind)&&canonicalObservationTime(e.occurredAt)&&Number.isSafeInteger(e.seq)&&e.seq>0);
 const matching=valid.filter(e=>filter==='all'||groups[e.kind]===filter),events=sessionEventWindow(matching);
 return {known:true,eligible:valid.length,matched:matching.length,omitted:Math.max(0,matching.length-events.length),events};
}
