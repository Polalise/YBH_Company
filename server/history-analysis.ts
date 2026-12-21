import {createHash} from 'node:crypto';
import {analyzeRecordedToolPairs} from './recorded-tool-pairs.ts';
import {recordedReplay,ReplayError,type ReplayScope,type ReplayRow} from './recorded-replay.ts';
import {verifyObservedFileBinding} from './file-work.ts';
import {validObservedFileWork} from '../shared/file-work.ts';
import {redactPublicText} from './progress.ts';
import type {RecordedAnalysisDiagnostics,OutcomeCounts} from '../shared/history-analysis.ts';

const opaque=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&!/[\p{Cc}\p{Cf}]/u.test(v);
const toolName=(v:unknown)=>{if(typeof v!=='string'||/[\p{Cc}\p{Cf}]/u.test(v)||redactPublicText(v)!==v)return '';const name=v.normalize('NFKC').trim();return name.length<=100?name:'';};
const counts=():OutcomeCounts=>({succeeded:0,failed:0,unknown:0});
type Event={key:string;kind:string;occurredAt:string;observedAt:string;turnId?:string;toolId?:string;tool?:string;activity?:string;outcome?:string;evidence:{historical:boolean};fileWork?:unknown};
type Row={seq:number;event:Event};

function fileProof(e:Event){
 const proof=e.fileWork;
 if(validObservedFileWork(proof)&&e.evidence.historical===false&&proof.checkedAt===e.observedAt&&verifyObservedFileBinding(e))return proof;
}

/** Include damaged and partial v2 claims in the digest even when no binding was admitted. */
export function hasRepositoryFileRequest(row:ReplayRow){
 const e=row.event as Event,p=e.fileWork;
 return e.kind==='tool.started'&&e.activity==='editing'&&!!p&&typeof p==='object'&&'schema' in p&&p.schema==='ybh-file-work/v2';
}

/** Only complete, bound v2 receipts in one validated session can establish either direction. */
export function conflictingFileIdentities(rows:readonly ReplayRow[]){
 const forward=new Map<string,string>(),reverse=new Map<string,string>(),conflicts=new Set<string>();
 for(const row of rows as readonly Row[]){
  if(!hasRepositoryFileRequest(row))continue;
  const proof=fileProof(row.event);
  if(proof?.schema!=='ybh-file-work/v2'||proof.limited)continue;
  for(const [index,physical] of proof.physicalIdentities.entries()){
   const binding=proof.repositoryFileIdentities[index]+':'+proof.checkoutIdentity;
   const previousBinding=forward.get(physical),previousPhysical=reverse.get(binding);
   if(previousBinding&&previousBinding!==binding)conflicts.add(physical);
   if(previousPhysical&&previousPhysical!==physical){conflicts.add(previousPhysical);conflicts.add(physical);}
   forward.set(physical,binding);reverse.set(binding,physical);
  }
 }
 return conflicts;
}

/** Metadata only. Ratios and transitions are conditional recorded markers, not task outcomes. */
export function analyzeRecordedSession(scope:ReplayScope,input:readonly ReplayRow[],context?:ReadonlySet<string>,fileContext?:ReadonlySet<string>):RecordedAnalysisDiagnostics {
 const {report:inspected,withheld}=analyzeRecordedToolPairs(scope,input,context),rows=input as Row[];
 const bins=new Map<string,{hour:string;results:number}&OutcomeCounts>(),groups=new Map<string,{starts:Row[];ends:Row[];turns:Set<string>;damaged:boolean}>();
 for(const row of rows){const e=row.event,tool=e.kind==='tool.started'||e.kind==='tool.completed';
  if(e.kind==='tool.completed'){const hour=e.occurredAt.slice(0,13)+':00:00.000Z',bin=bins.get(hour)||{hour,results:0,...counts()};bin.results++;bin[e.outcome==='succeeded'?'succeeded':e.outcome==='failed'?'failed':'unknown']++;bins.set(hour,bin);}
  if(!tool||!opaque(e.toolId)||withheld.has(e.toolId))continue;const group=groups.get(e.toolId)||{starts:[],ends:[],turns:new Set<string>(),damaged:false};
  if(opaque(e.turnId))group.turns.add(e.turnId);if(e.turnId!==undefined&&!opaque(e.turnId))group.damaged=true;
  (e.kind==='tool.started'?group.starts:group.ends).push(row);groups.set(e.toolId,group);
 }
 const outcomes={...counts(),strictPairs:0,excludedPairs:0,successFraction:{numerator:0,denominator:0},toolKinds:0,truncated:false,tools:[] as RecordedAnalysisDiagnostics['outcomes']['tools']},tools=new Map<string,{tool:string;pairs:number}&OutcomeCounts>(),failureTools=new Map<number,string>();
 for(const g of groups.values()){
  if(g.starts.length!==1||g.ends.length!==1||g.turns.size!==1||g.damaged)continue;
  const start=g.starts[0],end=g.ends[0];if(!opaque(start.event.turnId)||start.event.turnId!==end.event.turnId||start.seq>=end.seq)continue;
  const tool=toolName(start.event.tool)||'도구명 미확인',item=tools.get(tool)||{tool,pairs:0,...counts()},outcome=end.event.outcome==='succeeded'?'succeeded':end.event.outcome==='failed'?'failed':'unknown';
  outcomes.strictPairs++;outcomes[outcome]++;item.pairs++;item[outcome]++;tools.set(tool,item);failureTools.set(end.seq,toolName(start.event.tool));
 }
 outcomes.excludedPairs=inspected.pairs-outcomes.strictPairs;outcomes.successFraction={numerator:outcomes.succeeded,denominator:outcomes.succeeded+outcomes.failed};outcomes.toolKinds=tools.size;outcomes.truncated=tools.size>20;outcomes.tools=[...tools.values()].sort((a,b)=>b.pairs-a.pairs||(a.tool<b.tool?-1:a.tool>b.tool?1:0)).slice(0,20);
 const followups:RecordedAnalysisDiagnostics['followups']={basis:'same-recorded-turn',eligibleFailures:0,unattributedFailures:0,outOfOrderRequests:0,newRequests:0,sameTool:0,changedTool:0,unknownTool:0,reusedCallId:0,unmatchedFailures:0},failures=new Map<string,{toolId:string;tool:string;at:string}>();
 for(const {seq,event:e} of rows){
  if(['turn.started','turn.returned','turn.interrupted','session.ended'].includes(e.kind)){failures.clear();continue;}
  if((e.kind==='tool.started'||e.kind==='tool.completed')&&e.toolId&&withheld.has(e.toolId)){
   // A withheld start is still the next request. Its result cannot consume another call's failure.
   if(e.kind==='tool.started'&&opaque(e.turnId))failures.delete(e.turnId);
   if(e.kind==='tool.completed'&&e.outcome==='failed')followups.unattributedFailures++;
   continue;
  }
  if(e.kind==='tool.completed'&&e.outcome==='failed'){
   if(!opaque(e.turnId)||!opaque(e.toolId)){followups.unattributedFailures++;continue;}
   followups.eligibleFailures++;failures.set(e.turnId,{toolId:e.toolId,tool:failureTools.get(seq)??toolName(e.tool),at:e.occurredAt});continue;
  }
  if(e.kind!=='tool.started'||!opaque(e.turnId)||!opaque(e.toolId))continue;
  const previous=failures.get(e.turnId);if(!previous)continue;if(e.occurredAt<previous.at){followups.outOfOrderRequests++;continue;}failures.delete(e.turnId);
  if(previous.toolId===e.toolId){followups.reusedCallId++;continue;}followups.newRequests++;
  const next=toolName(e.tool);if(!previous.tool||!next)followups.unknownTool++;else if(previous.tool===next)followups.sameTool++;else followups.changedTool++;
 }
 followups.unmatchedFailures=followups.eligibleFailures-followups.newRequests-followups.reusedCallId;
 let pending:RecordedAnalysisDiagnostics['pending']={basis:'stored-seq-logical-projection',status:'unavailable',peak:null,atEnd:null,usedRecords:0,omittedPrefix:rows.length,reason:'missing-start-boundary'};
 const start=rows.findIndex(r=>r.event.kind==='turn.started');if(start>=0){try{const selected=input.slice(start),replay=recordedReplay({...scope,fromSeq:selected[0].seq},selected,selected.length,true);pending={basis:'stored-seq-logical-projection',status:'partial',peak:Math.max(...replay.frames!.map(f=>f.pendingToolCount)),atEnd:replay.frames!.at(-1)!.pendingToolCount,usedRecords:selected.length,omittedPrefix:start,reason:'bounded-projection'};}catch(error){if(!(error instanceof ReplayError))throw error;pending.reason='projection-unavailable';}}
 const files:RecordedAnalysisDiagnostics['files']={basis:'observed-generation-markers',currentState:'not-checked',editingStarts:0,verifiedRows:0,missingProof:0,rejectedProof:0,partialProof:0,fileCount:0,truncated:false,entries:[]},identities=new Map<string,{identity:string;requests:number;checkouts:Set<string>}>();
 const local=conflictingFileIdentities(input),applied=new Set<string>();
 const binding={unknownRows:0,conflictingRows:0,outsideOnlyRows:0};
 for(const {event:e} of rows){if(e.kind!=='tool.started'||e.activity!=='editing')continue;files.editingStarts++;
  if(e.fileWork===undefined){files.missingProof++;continue;}
  const proof=fileProof(e);
  if(!proof){files.rejectedProof++;continue;}
  if(proof.limited){files.partialProof++;continue;}
  // Withhold the request before counting any target. A sibling can still occur in other requests.
  const conflicts=proof.physicalIdentities.filter(id=>local.has(id)||fileContext?.has(id));
  if(conflicts.length){
   for(const id of conflicts)applied.add(id);
   files.rejectedProof++;binding.conflictingRows++;
   if(!conflicts.some(id=>local.has(id)))binding.outsideOnlyRows++;
   continue;
  }
  if(proof.schema==='ybh-file-work/v1')binding.unknownRows++;
  files.verifiedRows++;
  for(const identity of proof.physicalIdentities){const item=identities.get(identity)||{identity,requests:0,checkouts:new Set<string>()};item.requests++;item.checkouts.add(proof.checkoutIdentity);identities.set(identity,item);}
 }
 if(binding.conflictingRows||binding.unknownRows<files.verifiedRows)files.binding=binding;
 files.fileCount=identities.size;files.truncated=identities.size>20;files.entries=[...identities.values()].sort((a,b)=>b.requests-a.requests||(a.identity<b.identity?-1:1)).slice(0,20).map(item=>({identity:item.identity,requests:item.requests,checkoutCount:item.checkouts.size,checkoutIdentities:[...item.checkouts].sort().slice(0,4),checkoutLimited:item.checkouts.size>4}));
 const projection=rows.map(row=>{
  const {seq,event:e}=row,p=e.fileWork;
  return [seq,toolName(e.tool),e.activity??null,validObservedFileWork(p)?{
   schema:p.schema,scope:p.scope,checkoutIdentity:p.checkoutIdentity,physicalIdentities:p.physicalIdentities,
   ...(p.schema==='ybh-file-work/v2'?{repositoryFileIdentities:p.repositoryFileIdentities}:{}),
   eventBinding:p.eventBinding,checkedAt:p.checkedAt,basis:p.basis,limited:p.limited
  }:hasRepositoryFileRequest(row)?'invalid-v2':null];
 });
 const inputDigest=createHash('sha256').update(JSON.stringify([inspected.inputDigest,projection,...(applied.size?[[...applied].sort()]:[])])).digest('hex');
 return {version:1,inputDigest,partial:true,density:{basis:'recorded-utc-hour',missing:'not-filled',bins:[...bins.values()].sort((a,b)=>a.hour<b.hour?-1:1)},outcomes,followups,pending,files};
}
