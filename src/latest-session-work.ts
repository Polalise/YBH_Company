import type {Observation,Session,WorkDetail} from '../shared/contracts.ts';
import {canonicalObservationTime} from '../shared/observation-support.ts';
const text=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value===value.trim()&&!/[\p{Cc}\p{Cf}]/u.test(value);
const stages=new Set(['planning','research','implementation','production','review','testing','integration','reporting','unknown']);
export function isDisplayWorkDetail(value:unknown):value is WorkDetail{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const d=value as WorkDetail;
 if(!text(d.label,512)||!Array.isArray(d.targets)||d.targets.length>3||d.limited!==undefined&&typeof d.limited!=='boolean'||d.stage!==undefined&&!stages.has(d.stage))return false;
 return d.targets.every(target=>{
  if(!target||typeof target!=='object'||!text(target.name,100))return false;
  if(target.kind==='file')return target.url===undefined;
  if(target.kind!=='web'||!text(target.url,2048))return false;
  try{const url=new URL(target.url);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password&&!url.search&&!url.hash;}catch{return false;}
 });
}
/** Latest eligible target metadata in the received snapshot; never current execution or file identity. */
export function latestSessionWork(events:readonly Observation[],sessions:readonly Session[]):Map<string,Observation>{
 const result=new Map<string,Observation>();
 if(!Array.isArray(events)||!Array.isArray(sessions)||events.length>10000||sessions.length>5000)return result;
 const owners=new Map<string,Session>(),ambiguous=new Set<string>();
 for(const s of sessions){if(!s||!text(s.id,512))continue;if(owners.has(s.id)){ambiguous.add(s.id);continue;}owners.set(s.id,s);}
 const keys=new Map<string,Set<string>>(),blocked=new Set<string>(),times=new Map<string,string>();
 for(const e of events){
  if(!e||!['tool.started','tool.completed'].includes(e.kind)||e.detail===undefined)continue;
  const owner=owners.get(e.sessionId);
  if(!owner||ambiguous.has(owner.id)||!text(owner.projectId,512)||e.projectId!==owner.projectId||!['codex','claude'].includes(owner.provider||'')||e.evidence?.source!==(owner.provider==='codex'?'rollout':'claude'))continue;
  const at=canonicalObservationTime(e.occurredAt),seen=keys.get(owner.id)||new Set<string>();keys.set(owner.id,seen);
  if(!text(e.key,1024)||seen.has(e.key)||!at||!isDisplayWorkDetail(e.detail)){blocked.add(owner.id);continue;}seen.add(e.key);
  if(!times.has(owner.id)||at>=times.get(owner.id)!){times.set(owner.id,at);result.set(owner.id,e);}
 }
 for(const id of blocked)result.delete(id);
 return result;
}