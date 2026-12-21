import {analyzeRecordedSession,conflictingFileIdentities,hasRepositoryFileRequest} from './history-analysis.ts';
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import type {Store} from './store.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
import {BoardError} from './board.ts';
import {HistoryReader} from './history.ts';
import {recordedReplay,type ReplayScope,type ReplayRow} from './recorded-replay.ts';
import {analyzeRecordedToolPairs} from './recorded-tool-pairs.ts';
import {searchMemory} from '../shared/memory.ts';
import {memoryChecks} from '../shared/memory-record.ts';
import {memoryDue} from '../shared/memory-policy.ts';
import {redactPublicText} from './progress.ts';
import {searchDocumentContent,openDocumentContent,queryTerms} from '../scripts/doc-search.mjs';
import {WORKBENCH_LIMITS,type ReplayReport,type AnalysisReport,type AnalysisSession,type ContentSearchReport,type ContentSearchHit,type RetentionPreview} from '../shared/history-workbench.ts';
const DAY=86400000,utc=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const identity=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=200&&!/[\p{Cc}\p{Cf}]/u.test(v);
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const fail=()=>{throw new BoardError('자료 범위·버전·형식을 확인하지 못했습니다. 현재 자료를 다시 조회해 주세요.');};
const fold=(v:string)=>v.normalize('NFKC').toLowerCase();
const snippet=(v:string,max=1000)=>redactPublicText(v).replace(/\s+/g,' ').slice(0,max);
type Input=Record<string,unknown>;
export class HistoryWorkbench {
 private secret=randomBytes(32);private history:HistoryReader;private searchBusy=false;
 constructor(private store:Store,private config:OfficeConfig,private root:string,private changed:()=>void=()=>{},private now:()=>number=Date.now){this.history=new HistoryReader(store,config,now);}
 private input(value:unknown){if(!object(value)||typeof value.projectId!=='string'||!this.config.projects.some(p=>p.enabled&&p.id===value.projectId)||typeof value.expectedVersion!=='string'||!/^[a-f0-9]{64}$/.test(value.expectedVersion)||value.expectedVersion!==this.store.historyVersion())return fail();return value;}
 private period(input:Input){if(!utc(input.from)||!utc(input.to)||input.from>input.to||Date.parse(input.from)<this.now()-30*DAY||Date.parse(input.to)>this.now()||Date.parse(input.to)-Date.parse(input.from)>30*DAY)return fail();return {from:input.from,to:input.to};}
 private rows(input:Input,sessionId:unknown,period:{from:string;to:string}){
  if(!identity(sessionId)||sessionId.startsWith('work:')||!['codex','claude'].includes(String(input.provider)))return fail();
  // Compare validates both sides of the period boundary in the same bounded session read.
  const compare=input.action==='compare',range=compare?'':"AND json_extract(data,'$.occurredAt')>=? AND json_extract(data,'$.occurredAt')<=?";
  const raw=this.store.db.prepare(`SELECT seq,CASE WHEN length(CAST(data AS BLOB))<=65536 THEN data ELSE NULL END data
   FROM events INDEXED BY events_history_project_session_time WHERE json_extract(data,'$.projectId')=? AND session_id=? ${range} LIMIT ?`)
   .iterate(input.projectId as string,sessionId,...(compare?[]:[period.from,period.to]),WORKBENCH_LIMITS.records+1);
  const all:ReplayRow[]=[],rows:ReplayRow[]=[],outside=new Set<string>();let bytes=0;
  for(const {seq,data} of raw){
   if(all.length>=WORKBENCH_LIMITS.records||typeof seq!=='number'||typeof data!=='string')return fail();
   bytes+=Buffer.byteLength(data);if(bytes>WORKBENCH_LIMITS.bytes)return fail();
   const event:unknown=JSON.parse(data);
   if(!object(event)||event.sessionId!==sessionId||event.projectId!==input.projectId||!utc(event.occurredAt))return fail();
   const row={seq,event};all.push(row);
   if(event.occurredAt>=period.from&&event.occurredAt<=period.to)rows.push(row);
   else{
    if(!compare)return fail();
    if((event.kind==='tool.started'||event.kind==='tool.completed')&&typeof event.toolId==='string')outside.add(event.toolId);
   }
  }
  if(!rows.length)return fail();
  rows.sort((a,b)=>a.seq-b.seq);
  const scope:ReplayScope={projectId:input.projectId as string,sessionId,provider:input.provider as ReplayScope['provider'],fromSeq:rows[0].seq,throughSeq:rows.at(-1)!.seq};
  const context=new Set<string>();
  let fileContext:Set<string>|undefined;
  if(all.length!==rows.length){
   all.sort((a,b)=>a.seq-b.seq);
   const full={...scope,fromSeq:all[0].seq,throughSeq:all.at(-1)!.seq};
   const {ambiguousIds}=analyzeRecordedToolPairs(full,all);
   fileContext=conflictingFileIdentities(all);
   for(const id of outside)if(ambiguousIds.has(id))context.add(id);
  }
  return {scope,rows,context,fileContext};
 }
 replay(value:unknown):ReplayReport|AnalysisReport{
  const input=this.input(value),period=this.period(input),version=this.store.historyVersion();
  try{this.store.db.exec('BEGIN');if(this.store.historyVersion()!==version)return fail();
   const first=this.rows(input,input.sessionId,period);
   if(input.action==='replay'){
    const result=recordedReplay(first.scope,first.rows,first.rows.length,true);this.store.db.exec('COMMIT');
    return {version:1,sourceVersion:version,generatedAt:new Date(this.now()).toISOString(),projectId:first.scope.projectId,sessionId:first.scope.sessionId,provider:first.scope.provider,...period,inputDigest:result.inputDigest,recordCount:result.recordCount,frames:result.frames!,partial:true,meaning:'저장 순번의 제한 메타데이터 논리 재계산 · 실제 과거/현재 상태·업무 완료 인증 아님'};
   }
   if(input.action!=='compare'||!identity(input.otherSessionId)||input.otherSessionId===input.sessionId)return fail();
   const second=this.rows({...input,provider:input.otherProvider??input.provider},input.otherSessionId,period),sessions=[first,second].map(({scope,rows,context,fileContext}):AnalysisSession=>{
    const {report:pairs,withheld}=analyzeRecordedToolPairs(scope,rows,context),targets=new Map<string,{name:string;mentions:number;editingMentions:number}>(),calls=new Map<string,{failed:boolean;after:boolean}>();let markers=0;
    for(const row of rows){const e=row.event as any;if(e.kind==='tool.completed'&&identity(e.toolId)&&identity(e.turnId)&&!withheld.has(e.toolId)){const key=JSON.stringify([e.turnId,e.toolId]),call=calls.get(key)||{failed:false,after:false};if(e.outcome==='failed')call.failed=true;else if(e.outcome==='succeeded'&&call.failed&&!call.after){markers++;call.after=true;}calls.set(key,call);}
     for(const target of Array.isArray(e.detail?.targets)?e.detail.targets.slice(0,3):[]){if(target?.kind!=='file'||typeof target.name!=='string')continue;const name=redactPublicText(target.name.split(/[\\/]/).at(-1)||'').slice(0,200);if(!name)continue;const item=targets.get(name)||{name,mentions:0,editingMentions:0};item.mentions++;if(e.activity==='editing')item.editingMentions++;targets.set(name,item);}
    }
    const diagnostics=analyzeRecordedSession(scope,rows,context,fileContext);
    const inputDigest=diagnostics.files.binding||rows.some(hasRepositoryFileRequest)
     ?createHash('sha256').update(JSON.stringify([pairs.inputDigest,diagnostics.inputDigest])).digest('hex'):pairs.inputDigest;
    return {diagnostics,provider:scope.provider,sessionId:scope.sessionId,recordCount:rows.length,requests:pairs.requests,results:pairs.results,pairs:pairs.pairs,failed:pairs.pairedResults.failed,succeeded:pairs.pairedResults.succeeded,unknown:pairs.pairedResults.unknown,ambiguous:pairs.ambiguousGroups,unpaired:pairs.startOnly+pairs.resultOnly,failureThenSuccessMarkers:markers,restored:pairs.historicalRows,targets:[...targets.values()].sort((a,b)=>b.editingMentions-a.editingMentions||b.mentions-a.mentions||a.name.localeCompare(b.name)).slice(0,20),inputDigest};
   });this.store.db.exec('COMMIT');return {version:1,sourceVersion:version,generatedAt:new Date(this.now()).toISOString(),projectId:input.projectId as string,...period,sessions,partial:true,meaning:'같은 요청 기간·저장 버전의 제한 표본 비교 · 실제 재시도/복구·성공률·동일 파일 변경량 인증 아님'};
  }catch(error){if(this.store.db.isTransaction)this.store.db.exec('ROLLBACK');if(error instanceof BoardError)throw error;return fail();}
 }
 async search(value:unknown){if(this.searchBusy)throw new BoardError('허용 출처를 읽는 중입니다. 완료 후 직접 다시 요청하세요.',429);this.searchBusy=true;try{return await this.searchOne(value);}finally{this.searchBusy=false;}}
 private async searchOne(value:unknown):Promise<ContentSearchReport|{version:1;sourceVersion:string;document:{id:string;title:string;path:string;sha256:string;text:string}}>{
  const input=this.input(value),sourceVersion=this.store.historyVersion();
  if(input.action==='open-document'){
   const document=await openDocumentContent({root:this.root,projectId:input.projectId as string,documentId:input.documentId as string,expectedHash:input.hash as string});if(this.store.historyVersion()!==sourceVersion)return fail();
   return {version:1,sourceVersion,document:{id:document.id,title:redactPublicText(document.title),path:document.path,sha256:document.sha256,text:redactPublicText(document.text)}};
  }
  if(input.action!=='search'||typeof input.query!=='string')return fail();const terms=queryTerms(input.query),period=this.period(input),hits:ContentSearchHit[]=[];
  const docs=await searchDocumentContent({root:this.root,projectId:input.projectId as string,query:input.query,limit:20}),directory=this.store.directory(),notes=searchMemory(directory,{projectId:input.projectId as string,query:input.query,employeeId:'all',includeOld:true},this.now());
  for(const doc of docs.hits)hits.push({kind:'document',id:doc.id,title:redactPublicText(doc.title),classification:doc.tags,source:doc.path,excerpt:snippet(doc.excerpt,500),hash:doc.sha256,line:doc.line,section:redactPublicText(doc.section)});
  for(const {note,preview} of notes.hits){
   const confirmation=note.memory?memoryChecks[note.memory.check]:'출처 확인 상태 미기록';
   hits.push({kind:'note',id:note.id,title:snippet(note.title),classification:['사용자 수동 기록',confirmation],source:snippet(note.provenance,2000),excerpt:snippet(preview,500),...(note.policy?.forgetOn?{forgetOn:note.policy.forgetOn}:{})});
  }
  let page=this.history.read(new URLSearchParams({projectId:input.projectId as string,sessionId:typeof input.sessionId==='string'?input.sessionId:'',...period,failuresOnly:'false'})),loaded=0,pages=0,matched=0;
  do{loaded+=page.records.length;for(const e of page.records){const text=[e.projectName,e.sessionName,e.kind,e.tool,...e.targets.map(t=>t.name)].filter(Boolean).join(' ');if(!terms.every(term=>fold(text).includes(term)))continue;matched++;if(matched<=20)hits.push({kind:'history',id:`${e.seq}:${e.key}`,title:redactPublicText(e.sessionName),classification:['보관 관측 메타데이터',e.source.historical?'과거 복원':'수신 기록'],source:`${e.source.kind} · ${e.source.file} · ${e.seq}`,excerpt:redactPublicText(text).slice(0,500)});}pages++;if(!page.nextCursor||pages>=10||matched>=20)break;page=this.history.read(new URLSearchParams({cursor:page.nextCursor}));}while(true);
  const latest=this.store.directory();if(sourceVersion!==this.store.historyVersion()||latest.generation!==directory.generation||latest.revision!==directory.revision)return fail();
  const generation=createHash('sha256').update(JSON.stringify([sourceVersion,docs.generation,directory.generation,directory.revision,input.projectId,period])).digest('hex');
  const now=this.now();
  if(notes.hits.some(({note})=>memoryDue(note,now)))return fail();
  return {version:1,sourceVersion,generatedAt:new Date(now).toISOString(),projectId:input.projectId as string,generation,hits:hits.slice(0,60),coverage:{documents:docs.available,documentExcluded:docs.excluded.length,notes:notes.error?0:directory.notes.filter(n=>n.projectId===input.projectId&&!memoryDue(n,now)).length,historyLoaded:loaded,historyMore:!!page.nextCursor,truncated:docs.truncated||notes.total>notes.hits.length||matched>20},partial:docs.truncated||notes.total>notes.hits.length||matched>20||docs.status==='partial'||!!notes.error||!!page.nextCursor||page.coverage.skipped>0||page.coverage.byteLimited,meaning:'별도 로컬 본문 허용 문서·수동 노트·정제 이력만 검색 · 미허용 원본/전체 사용자 홈/비공개 추론 검색 아님'};
 }
 retention(value:unknown):RetentionPreview|{version:1;sourceVersion:string;deleted:number;preserved:true}{
  const input=this.input(value);if(!utc(input.before)||Date.parse(input.before)>this.now()-30*DAY)return fail();
  const current=()=>{
   const protectedIds=new Set<string>();if(this.store.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='office_runs'").get()){
    const runs=this.store.db.prepare("SELECT json_extract(data,'$.threadId') AS threadId FROM office_runs LIMIT 10001").all();if(runs.length>10000)return fail();for(const run of runs)if(identity(run.threadId))protectedIds.add(run.threadId);
   }
   const exclusion=protectedIds.size?` AND session_id NOT IN (${[...protectedIds].map(()=>'?').join(',')})`:'';
   const rows=this.store.db.prepare("SELECT seq,session_id,json_extract(data,'$.occurredAt') AS at FROM events WHERE json_extract(data,'$.projectId')=? AND json_extract(data,'$.occurredAt')<? AND json_extract(data,'$.kind') IN ('session.observed','turn.started','turn.returned','turn.interrupted','tool.started','tool.completed','permission.requested','session.ended','agent.progress')"+exclusion+" ORDER BY seq LIMIT ?").all(input.projectId as string,input.before as string,...protectedIds,WORKBENCH_LIMITS.retention+1) as {seq:number;session_id:string;at:unknown}[];
   if(rows.some(row=>!utc(row.at)))return fail();return rows;
  };
  if(input.action==='preview'){
   this.store.db.exec('BEGIN');try{
   const rows=current(),payload={projectId:input.projectId,before:input.before,sourceVersion:this.store.historyVersion(),anchor:this.store.seq,ids:rows.slice(0,WORKBENCH_LIMITS.retention).map(r=>r.seq),expires:this.now()+60000},raw=Buffer.from(JSON.stringify(payload)).toString('base64url'),signature=createHmac('sha256',this.secret).update(raw).digest('base64url');
   this.store.db.exec('COMMIT');return {version:1,sourceVersion:payload.sourceVersion,generatedAt:new Date(this.now()).toISOString(),projectId:input.projectId as string,before:input.before,count:payload.ids.length,more:rows.length>WORKBENCH_LIMITS.retention,token:`${raw}.${signature}`,expiresAt:new Date(payload.expires).toISOString(),preserves:['sessions','board','directory','execution','backups']};
   }catch(error){if(this.store.db.isTransaction)this.store.db.exec('ROLLBACK');throw error;}
  }
  if(input.action!=='apply'||input.confirm!==true||typeof input.token!=='string'||input.token.length>200000)return fail();
  try{const [raw,signature,extra]=input.token.split('.'),expected=createHmac('sha256',this.secret).update(raw).digest(),actual=Buffer.from(signature||'','base64url');if(extra||actual.length!==expected.length||!timingSafeEqual(actual,expected))return fail();const payload=JSON.parse(Buffer.from(raw,'base64url').toString('utf8'));
   this.store.db.exec('BEGIN IMMEDIATE');if(payload.projectId!==input.projectId||payload.before!==input.before||payload.expires<this.now()||payload.sourceVersion!==this.store.historyVersion()||payload.anchor!==this.store.seq||JSON.stringify(current().slice(0,WORKBENCH_LIMITS.retention).map(r=>r.seq))!==JSON.stringify(payload.ids))return fail();
   const remove=this.store.db.prepare('DELETE FROM events WHERE seq=?');let deleted=0;for(const id of payload.ids)deleted+=Number(remove.run(id).changes);this.store.db.exec('COMMIT');this.changed();return {version:1,sourceVersion:this.store.historyVersion(),deleted,preserved:true};
  }catch(error){if(this.store.db.isTransaction)this.store.db.exec('ROLLBACK');if(error instanceof BoardError)throw error;return fail();}
 }
}
