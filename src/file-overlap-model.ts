import type {Observation,Session} from '../shared/contracts.ts';
import {publicFileOperationIdentity} from '../shared/file-operation-identity.mjs';
import {historyCallIdentity} from '../shared/history-call-identity.ts';
type Event=Observation&{seq:number};
export interface ObservedFileSpan {sessionId:string;startSeq:number;endSeq:number;from:string;to:string;outcome:'succeeded'|'failed'|'unknown';files:{fileId:string;repositoryFileId:string;checkoutId:string}[]}
export interface FileOverlapRow {fileId:string;otherSessionId:string;from:string;to:string;selected:Omit<ObservedFileSpan,'files'>;other:Omit<ObservedFileSpan,'files'>}
export type FileOverlapModel={available:false;reason:'scope'|'connection'|'shape'|'ambiguous-events'|'operation-limit'}|{available:true;analyzedAt:string;windowSeconds:60;basis:'received-request-result-span';selectedSpans:number;otherSpans:number;unconfirmed:number;partial:true;matches:number;differentCheckoutMatches:number;rows:FileOverlapRow[]};
const object=(v:unknown)=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const clock=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
/** Manual analysis of a bounded received snapshot, never execution-state inference. */
export function fileOverlapModel(input:{sessionId:string;workspace:string;lastSeq:number;observing:boolean;sessions:readonly Session[];events:readonly Event[];now:number}):FileOverlapModel {
 const {sessionId,workspace,lastSeq,observing,sessions,events,now}=input;
 if(!observing)return {available:false,reason:'connection'};
 if(!text(workspace,4096)||!text(sessionId)||!Number.isSafeInteger(lastSeq)||lastSeq<0||!Number.isFinite(now)||!Number.isFinite(new Date(now).getTime()))return {available:false,reason:'scope'};
 if(!Array.isArray(sessions)||sessions.length>5000||!Array.isArray(events)||events.length>10000)return {available:false,reason:'shape'};
 const owners=new Map<string,Session>(),ambiguous=new Set<string>();for(const s of sessions){if(!object(s)||!text(s.id)||!text(s.projectId))continue;if(owners.has(s.id))ambiguous.add(s.id);else owners.set(s.id,s);}
 const selected=owners.get(sessionId);if(!selected||ambiguous.has(sessionId)||!['codex','claude'].includes(selected.provider||''))return {available:false,reason:'scope'};
 const groups=new Map<string,{starts:Event[];ends:Event[]}>(),keys=new Set<string>(),seqs=new Set<number>();let unconfirmed=0;
 for(const e of events){
  if(!object(e))continue;const owner=owners.get(e.sessionId);
  if(!owner||ambiguous.has(owner.id)||owner.projectId!==selected.projectId||e.projectId!==owner.projectId||!['codex','claude'].includes(owner.provider||'')||e.evidence?.source!==(owner.provider==='codex'?'rollout':'claude')||!['tool.started','tool.completed'].includes(e.kind))continue;
  if(!text(e.key)||!Number.isSafeInteger(e.seq)||e.seq<1||e.seq>lastSeq){unconfirmed++;continue;}
  if(keys.has(e.key)||seqs.has(e.seq))return {available:false,reason:'ambiguous-events'};keys.add(e.key);seqs.add(e.seq);
  if(!hash(e.sourceStreamId)||historyCallIdentity(e.toolId)===null||!text(e.toolId,200)){unconfirmed++;continue;}
  const key=JSON.stringify([e.sessionId,e.sourceStreamId,e.toolId]),group=groups.get(key)||{starts:[],ends:[]};(e.kind==='tool.started'?group.starts:group.ends).push(e);groups.set(key,group);
 }
 const spans:ObservedFileSpan[]=[];
 for(const group of groups.values()){
  if(group.starts.length!==1||group.ends.length!==1){unconfirmed++;continue;}
  const start=group.starts[0],end=group.ends[0],receipt=publicFileOperationIdentity(start.fileOperationIdentity,start);
  if(!receipt||receipt.limited||end.evidence.historical!==false||!clock(start.occurredAt)||!clock(start.observedAt)||!clock(end.occurredAt)||!clock(end.observedAt)||!['succeeded','failed','unknown'].includes(end.outcome||'')){unconfirmed++;continue;}
  const startAt=Date.parse(start.observedAt),endAt=Date.parse(end.observedAt),occurred=Date.parse(start.occurredAt),ended=Date.parse(end.occurredAt);
  if(start.seq>=end.seq||startAt>=endAt||occurred>ended||ended>endAt||endAt>now||Date.parse(receipt.resolvedAt)>endAt||now-occurred>60000||now-startAt>60000){unconfirmed++;continue;}
  spans.push({sessionId:start.sessionId,startSeq:start.seq,endSeq:end.seq,from:start.observedAt,to:end.observedAt,outcome:end.outcome!,files:receipt.files});
  if(spans.length>300)return {available:false,reason:'operation-limit'};
 }
 const identities=new Map<string,string>(),incoherent=new Set<string>();for(const span of spans)for(const f of span.files){const signature=JSON.stringify([f.repositoryFileId,f.checkoutId]);if(identities.has(f.fileId)&&identities.get(f.fileId)!==signature)incoherent.add(f.fileId);else identities.set(f.fileId,signature);}
 const selectedSpans=spans.filter(s=>s.sessionId===sessionId),others=spans.filter(s=>s.sessionId!==sessionId),matches:FileOverlapRow[]=[];let differentCheckoutMatches=0,matchCount=0;
 const compare=(a:FileOverlapRow,b:FileOverlapRow)=>b.from.localeCompare(a.from)||a.selected.startSeq-b.selected.startSeq||a.other.startSeq-b.other.startSeq||a.fileId.localeCompare(b.fileId);
 for(const left of selectedSpans)for(const right of others){
  const from=left.from>right.from?left.from:right.from,to=left.to<right.to?left.to:right.to;if(from>=to)continue;
  for(const a of left.files)for(const b of right.files){
   if(incoherent.has(a.fileId)||incoherent.has(b.fileId))continue;
   if(a.fileId!==b.fileId){if(a.repositoryFileId===b.repositoryFileId&&a.checkoutId!==b.checkoutId)differentCheckoutMatches++;continue;}
   const {files:lf,...selectedSpan}=left,{files:rf,...otherSpan}=right;
   matchCount++;const row={fileId:a.fileId,otherSessionId:right.sessionId,from,to,selected:selectedSpan,other:otherSpan};
   if(matches.length<20||compare(row,matches[matches.length-1])<0){matches.push(row);matches.sort(compare);if(matches.length>20)matches.pop();}
  }
 }
 matches.sort((a,b)=>b.from.localeCompare(a.from)||a.selected.startSeq-b.selected.startSeq||a.other.startSeq-b.other.startSeq||a.fileId.localeCompare(b.fileId));
 return {available:true,analyzedAt:new Date(now).toISOString(),windowSeconds:60,basis:'received-request-result-span',selectedSpans:selectedSpans.length,otherSpans:others.length,unconfirmed:unconfirmed+incoherent.size,partial:true,matches:matchCount,differentCheckoutMatches,rows:matches.slice(0,20)};
}
