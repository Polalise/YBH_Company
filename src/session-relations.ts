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

export const RELATION_OUTLINE_DEPTH=2,RELATION_OUTLINE_ITEMS=50;
export const RELATION_ANCESTOR_DEPTH=3;
export interface AncestorTrail {state:'available'|'unknown';entries:RelationEntry[];stop:'not-provided'|'outside-view'|'missing'|'unknown'|'depth-limit';reason?:RelationReason}
/** Follow only existing validated explicit edges, never infer a root or broaden the view. */
export function recordedSessionAncestors(subjectId:string,sessions:readonly Session[],visibleIds:ReadonlySet<string>):AncestorTrail {
 const first=directSessionRelations(subjectId,sessions,visibleIds);
 if(first.state==='unknown')return {state:'unknown',entries:[],stop:'unknown',reason:first.reason};
 if(!visibleIds.has(subjectId))return {state:'available',entries:[],stop:'outside-view'};
 const entries:RelationEntry[]=[];let current=first;
 for(let depth=0;depth<RELATION_ANCESTOR_DEPTH;depth++){
  const parent=current.parent;if(parent.state==='not-provided')return {state:'available',entries,stop:'not-provided'};
  entries.push({...parent});if(parent.state!=='visible'||!parent.id)return {state:'available',entries,stop:parent.state==='outside-view'?'outside-view':parent.state==='missing'?'missing':'unknown',reason:parent.reason};
  current=directSessionRelations(parent.id,sessions,visibleIds);if(current.state==='unknown')return {state:'available',entries,stop:'unknown',reason:current.reason};
 }
 const next=current.parent;
 return {state:'available',entries,stop:next.state==='not-provided'?'not-provided':next.id&&next.state!=='unknown'?'depth-limit':'unknown',reason:next.reason};
}
export type RelationStop='outside-view'|'unknown'|'depth-limit'|'node-limit';
export interface RelationOutlineNode {entry:RelationEntry;depth:number;children:RelationOutlineNode[];stop?:RelationStop}
export interface RelationOutline {state:'available'|'unknown';reason?:RelationReason;nodes:RelationOutlineNode[];count:number;rootStop?:RelationStop;limited:boolean}
/** Breadth-first admission keeps direct links ahead of deeper rows. The anchor counts toward50. */
export function boundedSessionRelations(subjectId:string,sessions:readonly Session[],visibleIds:ReadonlySet<string>):RelationOutline {
 const cache=new Map<string,DirectRelations>();const lookup=(id:string)=>{let model=cache.get(id);if(!model){model=directSessionRelations(id,sessions,visibleIds);cache.set(id,model);}return model;};
 const first=lookup(subjectId);if(first.state==='unknown')return {state:'unknown',reason:first.reason,nodes:[],count:0,rootStop:'unknown',limited:false};
 const result:RelationOutline={state:'available',nodes:[],count:1,limited:false};if(!visibleIds.has(subjectId)){result.rootStop='outside-view';return result;}
 const visited=new Set([subjectId]);const queue:{id:string;depth:number;list:RelationOutlineNode[];node?:RelationOutlineNode}[]=[{id:subjectId,depth:0,list:result.nodes}];
 for(let position=0;position<queue.length;position++){
  const current=queue[position],model=lookup(current.id);if(model.state==='unknown'){if(current.node)current.node.stop='unknown';else result.rootStop='unknown';continue;}
  if(current.depth===RELATION_OUTLINE_DEPTH){if(model.children.length){current.node!.stop='depth-limit';result.limited=true;}continue;}
  for(const entry of model.children){
   if(result.count===RELATION_OUTLINE_ITEMS){if(current.node)current.node.stop='node-limit';else result.rootStop='node-limit';result.limited=true;break;}
   const node:RelationOutlineNode={entry:{...entry},depth:current.depth+1,children:[]};current.list.push(node);result.count++;
   if(entry.state!=='visible'||!entry.id){node.stop=entry.state==='outside-view'?'outside-view':'unknown';continue;}
   if(visited.has(entry.id)){node.entry={...entry,state:'unknown',reason:'cycle'};node.stop='unknown';continue;}visited.add(entry.id);queue.push({id:entry.id,depth:node.depth,list:node.children,node});
  }
 }
 return result;
}


export interface SameParentRelations {state:'available'|'unknown'|'not-provided'|'missing'|'outside-view';entries:RelationEntry[];total:number;omitted:number}
/** Traverse only a visible, validated recorded parent; sharing a string is not team evidence. */
export function sameParentSessionRelations(subjectId:string,sessions:readonly Session[],visibleIds:ReadonlySet<string>):SameParentRelations{
 const unavailable=(state:SameParentRelations['state']):SameParentRelations=>({state,entries:[],total:0,omitted:0});
 const direct=directSessionRelations(subjectId,sessions,visibleIds);
 if(direct.state==='unknown')return unavailable('unknown');
 if(!visibleIds.has(subjectId))return unavailable('outside-view');
 const parent=direct.parent;if(parent.state!=='visible'||!parent.id)return unavailable(parent.state==='not-provided'?'not-provided':parent.state==='missing'?'missing':parent.state==='outside-view'?'outside-view':'unknown');
 const group=directSessionRelations(parent.id,sessions,visibleIds);
 if(group.state!=='available'||!group.children.some(row=>row.id===subjectId&&row.state==='visible'))return unavailable('unknown');
 const peers=group.children.filter(row=>row.id!==subjectId);
 return {state:'available',entries:peers.slice(0,10),total:peers.length,omitted:Math.max(0,peers.length-10)};
}
