export interface ToolOccurrence {kind:'tool.started'|'tool.completed';toolId:string;seq:number;turn?:string;damagedTurn?:boolean;outcome?:'succeeded'|'failed'|'unknown'}
/** Literal retained-ID grouping. This neither authenticates causality nor fills missing records. */
export function retainedToolCounts(rows:readonly ToolOccurrence[],guard?:{
 withheld:ReadonlySet<string>;paired:(start:ToolOccurrence,end:ToolOccurrence)=>void;ambiguous?:(id:string)=>void;
}){
 const groups=new Map<string,{starts:ToolOccurrence[];ends:ToolOccurrence[];turns:Set<string>;damaged:boolean}>();
 for(const row of rows){const group=groups.get(row.toolId)||{starts:[],ends:[],turns:new Set<string>(),damaged:false};if(row.turn)group.turns.add(row.turn);if(row.damagedTurn)group.damaged=true;(row.kind==='tool.started'?group.starts:group.ends).push(row);groups.set(row.toolId,group);}
 let pairs=0,startOnly=0,resultOnly=0,ambiguousGroups=0,ambiguousRows=0,resultBeforeStartPairs=0,pairsWithMatchingRecordedTurnIds=0;const pairedResults={succeeded:0,failed:0,unknown:0};
 for(const [id,group] of groups){
  if(group.starts.length>1||group.ends.length>1||group.turns.size>1||group.damaged||guard?.withheld.has(id)){
   guard?.ambiguous?.(id);ambiguousGroups++;ambiguousRows+=group.starts.length+group.ends.length;continue;
  }
  if(group.starts.length===1&&group.ends.length===1){
   const start=group.starts[0],end=group.ends[0];guard?.paired(start,end);
   pairs++;pairedResults[end.outcome||'unknown']++;if(end.seq<start.seq)resultBeforeStartPairs++;
   if(start.turn&&start.turn===end.turn)pairsWithMatchingRecordedTurnIds++;
  }else if(group.starts.length)startOnly++;else resultOnly++;
 }
 return {identifiedGroups:groups.size,pairs,startOnly,resultOnly,ambiguousGroups,ambiguousRows,resultBeforeStartPairs,pairsWithMatchingRecordedTurnIds,pairedResults};
}
export interface NamedRequest {scope:string;toolId:string;tool:string;turn?:string;damaged?:boolean}
/** Explicit different turns may reuse an ID. Unplaced reuse and repeated occurrences stay ambiguous. */
export function unambiguousNamedRequests(rows:readonly NamedRequest[]){
 const ids=new Map<string,NamedRequest[]>();for(const row of rows){const key=JSON.stringify([row.scope,row.toolId]);ids.set(key,[...(ids.get(key)||[]),row]);}
 const accepted:NamedRequest[]=[];let excluded=0;
 for(const group of ids.values()){
  if(group.some(row=>row.damaged)||group.length>1&&group.some(row=>!row.turn)){excluded+=group.length;continue;}
  const turns=new Map<string|undefined,NamedRequest[]>();for(const row of group)turns.set(row.turn,[...(turns.get(row.turn)||[]),row]);
  for(const sameTurn of turns.values()){if(sameTurn.length!==1)excluded+=sameTurn.length;else accepted.push(sameTurn[0]);}
 }
 return {accepted,excluded};
}
