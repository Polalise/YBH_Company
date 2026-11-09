import type {Observation,Session,Snapshot} from '../shared/contracts.ts';
import type {AttentionIncident} from './attention-state.ts';
import {canonicalObservationTime} from '../shared/observation-support.ts';
const text=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&value===value.trim()&&!/[\p{Cc}\p{Cf}]/u.test(value);
export const legacyToolAttentionId=(incident:AttentionIncident)=>incident.evidence&&(incident.kind==='input'||incident.kind==='failure')?`${incident.kind}:${incident.sessionId}:${incident.evidence.key}`:undefined;
export function toolAttentionIncident(snapshot:Snapshot,event:Observation&{seq:number},session:Session|undefined,context:{live:boolean;previous:number|undefined;reset:boolean;now:number;freshMs:number}):AttentionIncident|undefined{
 const kind=event.kind==='tool.started'&&event.activity==='input'?'input':event.kind==='tool.completed'&&event.outcome==='failed'?'failure':undefined;
 const at=canonicalObservationTime(event.occurredAt),observed=canonicalObservationTime(event.observedAt);
 if(!kind||!session||!text(session.id,200)||!text(session.projectId,200)||session.id!==event.sessionId||session.projectId!==event.projectId||!['codex','claude'].includes(session.provider||'')||event.evidence?.source!==(session.provider==='codex'?'rollout':'claude'))return;
 if(!at||!text(event.key,1000)||!Number.isSafeInteger(event.seq)||event.seq<=0||!Number.isSafeInteger(snapshot.lastSeq)||event.seq>snapshot.lastSeq||!text(event.evidence.file,2000)||!Number.isSafeInteger(event.evidence.lineOffset)||event.evidence.lineOffset<0||typeof event.summary!=='string'||event.summary.length>2000||/[\p{Cc}\p{Cf}]/u.test(event.summary))return;
 const projects=snapshot.projects.filter(p=>p?.id===event.projectId);if(projects.length!==1||projects[0].enabled!==true)return;
 const projectName=typeof projects[0].name==='string'&&projects[0].name.trim()&&!/[\p{Cc}\p{Cf}]/u.test(projects[0].name)?projects[0].name.slice(0,500):event.projectId;
 const sessionName=typeof session.title==='string'&&session.title.trim()&&!/[\p{Cc}\p{Cf}]/u.test(session.title)?session.title.slice(0,500):session.id;
 const fresh=!!observed&&[at,observed].every(value=>{const age=context.now-Date.parse(value);return Number.isFinite(age)&&age>=-5000&&age<=context.freshMs;});
 const id='tool:'+JSON.stringify([kind,event.projectId,event.sessionId,event.key]);if(id.length>1500)return;
 return {id,kind,at,projectId:event.projectId,projectName,sessionId:event.sessionId,sessionName,past:!context.live||context.previous===undefined||context.reset||event.seq<=context.previous||event.evidence.historical!==false||!fresh,acknowledged:false,evidence:{key:event.key,seq:event.seq,source:event.evidence.source,file:event.evidence.file,lineOffset:event.evidence.lineOffset,summary:event.summary}};
}