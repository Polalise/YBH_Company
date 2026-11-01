import type {Session} from '../shared/contracts.ts';
export type RelationReason='invalid-id'|'duplicate-id'|'unknown-provider'|'scope-mismatch'|'self-reference'|'cycle';
export interface RelationEntry {id?:string;label:string;state:'visible'|'outside-view'|'missing'|'unknown'|'not-provided';reason?:RelationReason}
export interface DirectRelations {state:'available'|'unknown';reason?:RelationReason;parent:RelationEntry;children:RelationEntry[]}
const validId=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=512&&value.trim()===value&&!/[\x00-\x1f\x7f]/.test(value);
const localProvider=(value:unknown)=>value==='codex'||value==='claude';
const label=(session:Session)=>typeof session.manualProfile?.name==='string'&&session.manualProfile.name.trim()?session.manualProfile.name.slice(0,100):typeof session.title==='string'&&session.title.trim()?session.title.slice(0,100):'이름 미제공';
/** Bounded snapshot metadata only. No name matching, team inference or state propagation. */
export function directSessionRelations(subjectId:string,sessions:readonly Session[],visibleIds:ReadonlySet<string>):DirectRelations {
 const index=new Map<string,Session[]>();
 for(const session of sessions){if(!session||!validId(session.id))continue;const rows=index.get(session.id)||[];rows.push(session);index.set(session.id,rows);}
 const unknown=(reason:RelationReason):DirectRelations=>({state:'unknown',reason,parent:{state:'unknown',label:'관계 미확인',reason},children:[]});
 if(!validId(subjectId))return unknown('invalid-id');
 const matches=index.get(subjectId);if(!matches?.length)return unknown('invalid-id');if(matches.length!==1)return unknown('duplicate-id');
 const subject=matches[0];if(!localProvider(subject.provider))return unknown('unknown-provider');if(!validId(subject.projectId))return unknown('scope-mismatch');
 const sameScope=(s:Session)=>s.provider===subject.provider&&s.projectId===subject.projectId;
 const chainIssue=(start:Session):RelationReason|undefined=>{
  const seen=new Set<string>();let current=start;
  for(let steps=0;steps<=index.size;steps++){
   if(seen.has(current.id))return 'cycle';seen.add(current.id);
   const parent=current.parentSessionId;if(parent===undefined)return;if(!validId(parent))return 'invalid-id';if(parent===current.id)return 'self-reference';
   const rows=index.get(parent);if(!rows?.length)return;if(rows.length!==1)return 'duplicate-id';if(!sameScope(rows[0]))return 'scope-mismatch';current=rows[0];
  }
  return 'cycle';
 };
 const relation=(child:Session):RelationEntry=>{
  const id=child.parentSessionId;if(id===undefined)return {state:'not-provided',label:'부모 ID 미제공'};if(!validId(id))return {state:'unknown',label:'관계 미확인',reason:'invalid-id'};
  const issue=chainIssue(child);if(issue)return {id,label:'관계 미확인',state:'unknown',reason:issue};
  const target=index.get(id)?.[0];if(!target)return {id,label:'현재 관측 목록에 없는 부모',state:'missing'};
  return {id,label:label(target),state:visibleIds.has(id)?'visible':'outside-view'};
 };
 const children:RelationEntry[]=[];const added=new Set<string>();
 for(const child of sessions){if(!child||child.id===subject.id||!sameScope(child)||child.parentSessionId!==subject.id)continue;
  if(!validId(child.id)){children.push({label:'자식 ID 미확인',state:'unknown',reason:'invalid-id'});continue;}if(added.has(child.id))continue;added.add(child.id);
  const reason=index.get(child.id)?.length!==1?'duplicate-id':chainIssue(child);children.push({id:child.id,label:label(child),state:reason?'unknown':visibleIds.has(child.id)?'visible':'outside-view',...(reason?{reason}:{})});
 }
 children.sort((a,b)=>(a.id||'')<(b.id||'')?-1:(a.id||'')>(b.id||'')?1:0);
 return {state:'available',parent:relation(subject),children};
}
