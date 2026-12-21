import type {AttentionFocusTarget} from './attention-focus.ts';
import {validRetainedAttention} from './attention-retained.ts';
import type {Session} from '../shared/contracts.ts';
import {matchesAttentionProject} from './attention-project-filter.ts';
import type {AttentionIncident,AttentionKind} from './attention-state.ts';
const id=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.trim()===value&&!/[\p{Cc}\p{Cf}]/u.test(value);
/** Snapshot identity only. No name/provider inference, acknowledgement or notification. */
export function canOpenAttention(incident:AttentionIncident|null|undefined,sessions:readonly Pick<Session,'id'|'projectId'|'provider'>[]):boolean{
 if(!validRetainedAttention(incident)||!id(incident.id)||!['input','permission','failure'].includes(incident.kind)||!id(incident.sessionId)||!id(incident.projectId))return false;
 const matches=sessions.filter(s=>s?.id===incident.sessionId);if(matches.length!==1||matches[0].projectId!==incident.projectId)return false;
 const source=incident.evidence?.source,provider=matches[0].provider;
 return incident.kind==='permission'?provider==='claude'&&source==='hook':provider==='codex'&&source==='rollout'||provider==='claude'&&source==='claude';
}
type AttentionSelection=Omit<AttentionFocusTarget,'surface'>;
/** Resolve an explicit selection against the active ledger, including for a fallback detail row. */
export function selectedAttention(selection:AttentionSelection|null,workspace:string|undefined,retained:readonly AttentionIncident[],sessions:readonly Pick<Session,'id'|'projectId'|'provider'>[]){
 if(!selection||selection.workspace!==workspace)return null;
 const matches=retained.filter(i=>i.id===selection.id);
 if(matches.length!==1)return null;
 const current=matches[0];
 return current.kind===selection.kind&&current.sessionId===selection.sessionId&&current.projectId===selection.projectId&&canOpenAttention(current,sessions)?current:null;
}
export function attentionNavigation(items:readonly AttentionIncident[],sessions:readonly Pick<Session,'id'|'projectId'|'provider'>[],kind:AttentionKind|'all',showConfirmed:boolean,selectedId?:string,projectScope='all'){
 const counts=new Map<string,number>();for(const item of items)counts.set(item.id,(counts.get(item.id)||0)+1);
 const filtered=items.filter(i=>matchesAttentionProject(i,projectScope)&&(showConfirmed||!i.acknowledged)&&(kind==='all'||i.kind===kind)).toReversed();
 const eligible=filtered.filter(i=>id(i.id)&&counts.get(i.id)===1&&canOpenAttention(i,sessions));
 const position=eligible.findIndex(i=>i.id===selectedId),length=eligible.length;
 return {filtered,eligible,position,next:length?eligible[position<0?0:(position+1)%length]:undefined,previous:length?eligible[position<0?length-1:(position+length-1)%length]:undefined};
}
