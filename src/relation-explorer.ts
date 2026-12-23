import type {Session} from '../shared/contracts.ts';
import {normalizeManualSessionName} from './session-quick-find.ts';
export interface RecordedRelationRow {id:string;label:string;parentId?:string;parent:'recorded'|'missing'|'not-provided'|'unknown';cluster:string|null;depth:number|null;selectable:boolean;reason?:string}
export type RecordedRelationGraph={kind:'unknown';rows:[];excluded:number}|{kind:'ready';rows:RecordedRelationRow[];excluded:number};
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=512&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const label=(s:Session)=>{
 const name=s.manualProfile?.name,raw=name||s.title;
 if(typeof raw!=='string')return '이름 미제공';
 const text=name?normalizeManualSessionName(raw):raw;
 return text.trim()&&!/[\p{Cc}\p{Cf}]/u.test(text)?text.trim().slice(0,100):'이름 미제공';
};
export function recordedClusterColor(cluster:string){let hash=0;for(const c of cluster)hash=(Math.imul(hash,31)+c.charCodeAt(0))|0;return ['#477bbb','#85613b','#6a5797','#487460','#98616c','#58717d'][(hash>>>0)%6];}
/** Complete received same-provider/project graph, never a team/host or whole-history graph. */
export function recordedRelationGraph(subjectId:string,sessions:readonly Session[],visible:ReadonlySet<string>):RecordedRelationGraph{
 if(!Array.isArray(sessions)||sessions.length>5000||!id(subjectId))return {kind:'unknown',rows:[],excluded:0};
 const index=new Map<string,Session[]>();for(const s of sessions)if(s&&id(s.id))index.set(s.id,[...(index.get(s.id)||[]),s]);
 const matches=index.get(subjectId),subject=matches?.[0];if(matches?.length!==1||!subject||!id(subject.projectId)||!['codex','claude'].includes(subject.provider||''))return {kind:'unknown',rows:[],excluded:0};
 const scoped=sessions.filter(s=>s&&s.projectId===subject.projectId&&s.provider===subject.provider),rows:RecordedRelationRow[]=[],memo=new Map<string,{cluster:string|null;depth:number|null;reason?:string}>();
 const scope=(s:Session)=>s.provider===subject.provider&&s.projectId===subject.projectId;
 const ancestry=(start:Session)=>{
  const path:Session[]=[],seen=new Set<string>();let current=start,result:{cluster:string|null;depth:number|null;reason?:string};
  for(;;){
   const cached=memo.get(current.id);if(cached){result=cached;break;}
   if(seen.has(current.id)){result={cluster:null,depth:null,reason:'순환 연결'};break;}seen.add(current.id);path.push(current);
   if(index.get(current.id)?.length!==1){result={cluster:null,depth:null,reason:'중복 ID'};break;}
   const parent=current.parentSessionId;
   if(parent===undefined){result={cluster:JSON.stringify(['unconfirmed-root',current.id]),depth:-1};break;}
   if(!id(parent)){result={cluster:null,depth:null,reason:'부모 ID 형식 미확인'};break;}
   const targets=index.get(parent);if(!targets?.length){result={cluster:JSON.stringify(['missing-parent',parent]),depth:-1};break;}
   if(targets.length!==1||!scope(targets[0])){result={cluster:null,depth:null,reason:targets.length!==1?'중복 부모 ID':'공급자·프로젝트 불일치'};break;}current=targets[0];
  }
  for(let n=path.length-1;n>=0;n--){result={...result,depth:result.depth===null?null:result.depth+1};memo.set(path[n].id,result);}return memo.get(start.id)!;
 };
 let excluded=0;
 for(const s of scoped){if(!id(s.id)||index.get(s.id)?.length!==1){excluded++;continue;}const chain=ancestry(s),parent=s.parentSessionId,parentRows=parent===undefined?undefined:index.get(parent),state=chain.reason?'unknown':parent===undefined?'not-provided':parentRows?.length===1?'recorded':'missing';rows.push({id:s.id,label:label(s),...(id(parent)?{parentId:parent}:{}),parent:state,cluster:chain.cluster,depth:chain.depth,selectable:!chain.reason&&visible.has(s.id),...(chain.reason?{reason:chain.reason}:{})});}
 rows.sort((a,b)=>(a.cluster||'').localeCompare(b.cluster||'')||(a.depth??0)-(b.depth??0)||a.id.localeCompare(b.id));return {kind:'ready',rows,excluded};
}
export function relationExplorerRows(graph:RecordedRelationGraph,query:string,cluster:string){
 if(graph.kind!=='ready'||typeof query!=='string'||query.length>100||/[\p{Cc}\p{Cf}]/u.test(query))return [];
 const words=query.normalize('NFKC').toLowerCase().trim().split(/\s+/u).filter(Boolean);
 return graph.rows.filter(row=>(!cluster||row.cluster===cluster)&&words.every(w=>(row.id+' '+row.label).normalize('NFKC').toLowerCase().includes(w)));
}
