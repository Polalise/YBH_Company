export type ObservedFileWork={scope:'local-observed-target';checkoutIdentity:string;physicalIdentities:string[];eventBinding:string;checkedAt:string;basis:'absolute-target'|'explicit-cwd';limited:boolean}&(
 {schema:'ybh-file-work/v1'}|
 // Each v2 index pairs one repository path with its observed physical generation.
 {schema:'ybh-file-work/v2';repositoryFileIdentities:string[]}
);
export interface RecordedFileInterval {key:string;sessionId:string;toolId:string;turnId?:string;projectId:string;checkoutIdentity:string;physicalIdentities:string[];startedAt:string;endedAt?:string;endReason:'tool-result'|'turn-boundary'|'unresolved';partial:true}
export interface RecordedFileOverlap {leftKey:string;rightKey:string;leftSessionId:string;rightSessionId:string;fileCount:number;kind:'recorded-duration'|'open-call-records'}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&!/[\p{Cc}\p{Cf}]/u.test(v);
const sha=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const clock=(v:unknown):v is string=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function validObservedFileWork(v:unknown):v is ObservedFileWork{
 if(!object(v)||v.scope!=='local-observed-target'||!sha(v.checkoutIdentity)||!sha(v.eventBinding)||!Array.isArray(v.physicalIdentities)||!v.physicalIdentities.length||v.physicalIdentities.length>20||!v.physicalIdentities.every(sha)||!clock(v.checkedAt)||!['absolute-target','explicit-cwd'].includes(v.basis as string)||typeof v.limited!=='boolean')return false;
 if(v.schema==='ybh-file-work/v1')return new Set(v.physicalIdentities).size===v.physicalIdentities.length;
 // Distinct paths can be hardlinks. Preserve both bindings for contradiction checks.
 const paths=v.repositoryFileIdentities;
 return v.schema==='ybh-file-work/v2'&&Array.isArray(paths)&&paths.length===v.physicalIdentities.length&&paths.every(sha)&&new Set(paths).size===paths.length;
}
/** Bounded source-record intervals. Missing ends never become an infinite period or actual editing. */
export function recordedFileOverlaps(rows:readonly unknown[],projectId:string,sessions:readonly {id:string;projectId:string;provider?:string;turnId?:string;checkoutIdentity?:string;activeTools:Record<string,unknown>}[],ownSessionId:string,selectedFiles:readonly string[],selectedCheckoutIdentity?:string,verifyBinding?:(row:unknown)=>boolean){
 const intervals:RecordedFileInterval[]=[],pending=new Map<string,RecordedFileInterval>(),seen=new Set<string>(),ambiguous=new Set<string>();let previous=0,unconfirmed=0,limited=rows.length>2000,comparisons=0;
 for(const row of rows.slice(-2000)){
  if(!object(row)||!Number.isSafeInteger(row.seq)||Number(row.seq)<=previous){unconfirmed++;continue;}previous=Number(row.seq);
  if(row.projectId!==projectId)continue;
  if(!['tool.started','tool.completed','turn.started','turn.returned','turn.interrupted'].includes(row.kind as string))continue;
  if(!id(row.sessionId)||!id(row.key)||seen.has(row.key)||!clock(row.occurredAt)||!object(row.evidence)||!['rollout','claude'].includes(row.evidence.source as string)){unconfirmed++;continue;}seen.add(row.key);
  const matches=sessions.filter(s=>s.id===row.sessionId);if(matches.length!==1||matches[0].projectId!==projectId||!sha(matches[0].checkoutIdentity)||row.evidence.source!==(matches[0].provider==='codex'?'rollout':matches[0].provider==='claude'?'claude':undefined)){unconfirmed++;continue;}
  const session=row.sessionId;
  if(row.evidence.historical!==false)continue;
  if(['turn.started','turn.returned','turn.interrupted'].includes(row.kind as string)){
   for(const [key,interval]of pending)if(interval.sessionId===session){if(row.kind!=='turn.started'&&interval.turnId&&row.turnId&&interval.turnId!==row.turnId){unconfirmed++;continue;}if(row.occurredAt>=interval.startedAt){interval.endedAt=row.occurredAt;interval.endReason='turn-boundary';}else unconfirmed++;pending.delete(key);}for(const key of ambiguous)if(key.startsWith(session+'\0'))ambiguous.delete(key);continue;
  }
  if(!id(row.toolId))continue;const key=session+'\0'+row.toolId;
  if(row.kind==='tool.completed'){
   const interval=pending.get(key);if(interval){if(interval.turnId&&row.turnId&&interval.turnId!==row.turnId){unconfirmed++;continue;}if(row.occurredAt>=interval.startedAt){interval.endedAt=row.occurredAt;interval.endReason='tool-result';}else unconfirmed++;pending.delete(key);}continue;
  }
  if(row.kind!=='tool.started'||row.activity!=='editing'||row.evidence.historical!==false||!validObservedFileWork(row.fileWork))continue;
  if(row.fileWork.limited||!clock(row.observedAt)||row.fileWork.checkedAt!==row.observedAt||row.fileWork.checkoutIdentity!==matches[0].checkoutIdentity||row.sessionId===ownSessionId&&(!sha(selectedCheckoutIdentity)||row.fileWork.checkoutIdentity!==selectedCheckoutIdentity)||!verifyBinding?.(row)){unconfirmed++;continue;}
  if(ambiguous.has(key)||pending.has(key)){pending.delete(key);ambiguous.add(key);unconfirmed++;continue;}
  const file=row.fileWork,interval:RecordedFileInterval={key:row.key,sessionId:session,projectId,toolId:row.toolId,...(id(row.turnId)?{turnId:row.turnId}:{}),checkoutIdentity:file.checkoutIdentity,physicalIdentities:[...new Set(file.physicalIdentities)],startedAt:row.occurredAt,endReason:'unresolved',partial:true};intervals.push(interval);pending.set(key,interval);
 }
 const candidates=intervals.filter(i=>i.physicalIdentities.some(f=>selectedFiles.includes(f))),own=candidates.filter(i=>i.sessionId===ownSessionId),overlaps:RecordedFileOverlap[]=[];
 const open=(i:RecordedFileInterval)=>{if(i.endedAt||pending.get(i.sessionId+'\0'+i.toolId)!==i)return false;const matches=sessions.filter(s=>s.id===i.sessionId&&s.projectId===projectId&&['codex','claude'].includes(s.provider||''));return matches.length===1&&(!i.turnId||!matches[0].turnId||i.turnId===matches[0].turnId)&&Object.hasOwn(matches[0].activeTools,i.toolId);};
 const other=candidates.filter(i=>i.sessionId!==ownSessionId);
 pairs:for(const left of own)for(const right of other){
  if(comparisons>=10000||overlaps.length>=100){limited=true;break pairs;}comparisons++;
  const files=new Set(left.physicalIdentities.filter(f=>selectedFiles.includes(f)&&right.physicalIdentities.includes(f)));if(!files.size)continue;
  const duration=!!(left.endedAt&&right.endedAt&&left.startedAt<right.endedAt&&right.startedAt<left.endedAt),opened=open(left)&&open(right);if(duration||opened)overlaps.push({leftKey:left.key,rightKey:right.key,leftSessionId:left.sessionId,rightSessionId:right.sessionId,fileCount:files.size,kind:duration?'recorded-duration':'open-call-records'});
 }
 return {scope:'latest-2000-records' as const,intervals:own.slice(-100),overlaps:overlaps.slice(0,100),unconfirmed,limited,comparisons,partial:true as const,actualEditing:'unverified' as const};
}
export function validRecordedFileReport(v:unknown):v is ReturnType<typeof recordedFileOverlaps>{
 if(!object(v)||v.scope!=='latest-2000-records'||v.partial!==true||v.actualEditing!=='unverified'||typeof v.limited!=='boolean'||!Number.isSafeInteger(v.comparisons)||Number(v.comparisons)<0||Number(v.comparisons)>10000||!Number.isSafeInteger(v.unconfirmed)||Number(v.unconfirmed)<0||!Array.isArray(v.intervals)||v.intervals.length>100||!Array.isArray(v.overlaps)||v.overlaps.length>100)return false;
 return v.intervals.every(i=>object(i)&&id(i.key)&&id(i.sessionId)&&id(i.toolId)&&id(i.projectId)&&sha(i.checkoutIdentity)&&Array.isArray(i.physicalIdentities)&&i.physicalIdentities.length>0&&i.physicalIdentities.length<=20&&i.physicalIdentities.every(sha)&&clock(i.startedAt)&&(i.endedAt===undefined||clock(i.endedAt)&&i.endedAt>=i.startedAt)&&['tool-result','turn-boundary','unresolved'].includes(i.endReason as string)&&i.partial===true)&&v.overlaps.every(i=>object(i)&&id(i.leftKey)&&id(i.rightKey)&&id(i.leftSessionId)&&id(i.rightSessionId)&&Number.isSafeInteger(i.fileCount)&&Number(i.fileCount)>0&&Number(i.fileCount)<=20&&['recorded-duration','open-call-records'].includes(i.kind as string));
}
