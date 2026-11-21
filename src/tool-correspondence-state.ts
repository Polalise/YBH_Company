import type {Observation,Session} from '../shared/contracts.ts';
import {retainedToolCounts,type ToolOccurrence} from '../shared/tool-correspondence.ts';
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Received snapshot window only. No retrieval, execution or missing-record repair. */
export function toolCorrespondence(session:Session,events:readonly (Observation&{seq?:number})[]){
 const unknown=(reason:'provider'|'recovery'|'limit'|'shape'|'duplicate')=>({kind:'unknown' as const,reason});
 if(!session||!id(session.id)||!id(session.projectId)||!['claude','codex'].includes(session.provider||''))return unknown('provider');
 if(session.projectionRecovery!==undefined)return unknown('recovery');
 if(!Array.isArray(events)||events.length>10000)return unknown('limit');
 const selected=events.filter(e=>e?.sessionId===session.id&&e.projectId===session.projectId&&e.evidence?.source===(session.provider==='claude'?'claude':'rollout')&&(e.kind==='tool.started'||e.kind==='tool.completed'));
 const keys=new Set<string>(),seqs=new Set<number>(),rows:ToolOccurrence[]=[];let requests=0,results=0,historical=0,unidentified=0,unknownTurn=0;
 for(const e of selected){
  if(!id(e.key)||!Number.isSafeInteger(e.seq)||e.seq!<1||typeof e.evidence.historical!=='boolean'||e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome))return unknown('shape');
  if(keys.has(e.key)||seqs.has(e.seq!))return unknown('duplicate');keys.add(e.key);seqs.add(e.seq!);
  if(e.kind==='tool.started')requests++;else results++;if(e.evidence.historical)historical++;if(!id(e.turnId))unknownTurn++;
  if(!id(e.toolId)){unidentified++;continue;}
  rows.push({kind:e.kind as ToolOccurrence['kind'],toolId:e.toolId,seq:e.seq!,turn:id(e.turnId)?e.turnId:undefined,damagedTurn:e.turnId!==undefined&&!id(e.turnId),outcome:e.outcome});
 }
 return {kind:'received-window' as const,...retainedToolCounts(rows),requests,results,historical,received:selected.length-historical,unidentified,unknownTurn,fromSeq:seqs.size?Math.min(...seqs):null,throughSeq:seqs.size?Math.max(...seqs):null};
}
