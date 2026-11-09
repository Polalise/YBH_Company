import {canonicalObservationTime} from '../shared/observation-support.ts';
export const SESSION_EVENT_WINDOW_LIMIT=35;
/** Order only the received eligible subset; no wall clock, mutation or full-history claim. */
export function sessionEventWindow<T extends {occurredAt:string;seq:number}>(events:readonly T[]):T[]{
 if(!Array.isArray(events)||events.length>10000)return [];
 const timed=events.flatMap((event,index)=>{const at=event&&canonicalObservationTime(event.occurredAt);return at&&Number.isSafeInteger(event.seq)&&event.seq>0?[{event,at,index}]:[];});
 timed.sort((a,b)=>b.at.localeCompare(a.at)||b.event.seq-a.event.seq||a.index-b.index);
 return timed.slice(0,SESSION_EVENT_WINDOW_LIMIT).map(row=>row.event);
}