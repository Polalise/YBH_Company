import {sessionContextFromRecord,publicSessionContext} from '../shared/session-context.mjs';
import type {SessionContext} from '../shared/session-context.mjs';
import {declaredSurfaceFromMetadata,unknownDeclaredSurface} from '../shared/declared-surface.mjs';
import {observerHealth} from '../shared/observer-health.mjs';
import {observationSupport,sessionObservation} from '../shared/observation-support.ts';
import { readdir,open,stat } from 'node:fs/promises';
import { basename,join } from 'node:path';
import { homedir } from 'node:os';
import { createHash,randomBytes } from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {setImmediate as yieldToIO} from 'node:timers/promises';
import type { Observation,OfficeConfig,Session,Snapshot } from '../shared/contracts.ts';
import { Registry } from './registry.ts';
import { Store } from './store.ts';
import { JsonlTailer,RecordHandlerError,readJsonlWindow } from './tailer.ts';
import { normalize,reduce } from './normalize.ts';
import { ClaudeSource,normalizeClaude } from './claude.ts';
import { projectStages } from './board.ts';
import { readWorkCatalog } from './work.ts';
import {HookInbox} from './hooks.ts';
import {FileWorkReader} from './file-work.ts';
import {recordedModelSignal,recordUsageModel} from './usage-efficiency.ts';
type Candidate={file:string;meta:Record<string,any>;mtime:number;cwdAt:number;sessionContext?:SessionContext};
const candidateProvider=(candidate:Candidate):'codex'|'claude'=>candidate.meta.provider==='claude'?'claude':'codex';
// 서브에이전트 판별의 단일 출처: Codex는 source/thread_source의 subagent, Claude는 subagents 경로에서 얻은 parent_thread_id.
const candidateSubagent=(candidate:Candidate):{parent?:string}|undefined=>{const sub=candidate.meta.source?.subagent?.thread_spawn||candidate.meta.source?.subagent||candidate.meta.thread_source?.subagent?.thread_spawn;const parent=sub?.parent_thread_id||candidate.meta.parent_thread_id;return sub||typeof parent==='string'?{parent:typeof parent==='string'?parent:undefined}:undefined;};
export const DEFAULT_MAX_SUBAGENT_SESSIONS=8;
type ProjectionReplay={state:Session;published:Session;offset:number;keys:Set<string>;hasActivity:boolean};
class SourceRoutingChanged extends Error {}
// Stage marker only; the original error stays private and is never copied into a snapshot.
class DiscoveryStorageError extends Error {constructor(cause:unknown){super('Session metadata save failed',{cause});}}
const METADATA_RECOVERY='metadata';
const pollDuration=(start:number,end:number):number|null=>{if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<start||start>Number.MAX_SAFE_INTEGER||end>Number.MAX_SAFE_INTEGER)return null;const ms=Math.ceil(end-start);return Number.isSafeInteger(ms)?ms:null;};
const pollDelta=(before:number,after:number):number|null=>Number.isSafeInteger(before)&&before>=0&&Number.isSafeInteger(after)&&after>=before?after-before:null;
const canonicalTime=(value:unknown)=>{if(typeof value!=='string')return;const at=Date.parse(value);return Number.isFinite(at)?new Date(at).toISOString():undefined;};
// Unknown metadata has a display hint, not an observed activity clock. A real
// event may predate file mtime or an incorrect creation-time hint.
const metadataOnly=(s:Session)=>s.phase==='unknown'&&!s.turnId&&!s.turnStartedAt&&s.lastOutcome===undefined&&!s.stage&&!Object.keys(s.activeTools).length&&(!s.projectionRecovery||s.projectionRecovery.source===METADATA_RECOVERY);
const changesActivity=(e:Observation)=>!['agent.progress','usage.observed','quota.exceeded'].includes(e.kind);
const isWorkSession=(id:string)=>id.startsWith('work:');
export const RECORD_FAILURE_LIMIT=5;
// Log failure categories and positions, never record bodies or exception messages that may contain them.
const DIAGNOSTIC_CODES=new Set(['EACCES','EPERM','ENOENT','ENOTDIR','EISDIR','EIO','ENOSPC','EMFILE','ENFILE','EBUSY','EINVAL','ELOOP','EROFS','ERR_SQLITE_ERROR']);
const SQLITE_FAILURES=new Set([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28]);
// Exception properties are untrusted too. Do not invoke accessors or log arbitrary codes.
export const collectorFailureInfo=(error:unknown)=>{
  const own=(key:string):unknown=>{try{if(error===null||(typeof error!=='object'&&typeof error!=='function'))return;const descriptor=Object.getOwnPropertyDescriptor(error,key);return descriptor&&Object.hasOwn(descriptor,'value')?descriptor.value:undefined;}catch{return;}};
  const code=own('code'),sqlite=own('errcode');let name='Error';try{if(error instanceof TypeError)name='TypeError';}catch{/* hostile exception prototype */}
  return {name,code:typeof code==='string'&&DIAGNOSTIC_CODES.has(code)?code:undefined,sqliteCode:typeof sqlite==='number'&&Number.isSafeInteger(sqlite)&&sqlite>0&&sqlite<=65535&&SQLITE_FAILURES.has(sqlite&255)?sqlite&255:undefined};
};
const failureInfo=collectorFailureInfo;
// Only row-specific, deterministic SQLite failures may be skipped. Locks, full disks, I/O and unknown errors always retry.
const rejectedRow=(error:unknown)=>{const code=failureInfo(error).sqliteCode;return code!==undefined&&[18,19,20].includes(code&255);};
export class Collector {
  private fileWork=new FileWorkReader();
  registry:Registry; sessions=new Map<string,Session>();tailers=new Map<string,JsonlTailer>();
  // Replaceable in tests to simulate a failing Work step.
  workCatalog=readWorkCatalog;
  observer:Snapshot['observer'];private discovery=0;private inFlight?:Promise<void>;private stopped=false;private timer?:NodeJS.Timeout;private selected=new Set<string>();
  private metadataCache=new Map<string,{identity:string;signature:string;header:string;size:number;candidate:Candidate}>();
  private claude:ClaudeSource;
  private hooks:HookInbox;
  // Discovery and unreadable-file errors last until the next discovery; a failed record write clears on the first poll where every tailer succeeds.
  private discoveryError?:string;private retryError?:string;
  // Byte offset whose retry cause was already logged, per file, so a stuck line is logged once rather than on every poll.
  private retryLogged=new Map<string,number>();
  private rejectedWrites=new Map<string,{offset:number;attempts:number}>();
  // Only replaced sources replay existing projections. Keys are bounded to one
  // JSONL record, so a retried multi-event record cannot reduce its saved prefix twice.
  private projectionReplays=new Map<string,ProjectionReplay>();
  private sourceCounts=new Map<string,number>();
  private sourceOwners=new Map<string,string>();
  private lastNotificationAt=0;
  private partialNotification=false;
  private metadataRecoveryLogged=false;
  private healthDiscoveryIssue?:string;private lastHealthAttemptAt?:string;private lastHealthCompletedAt?:string;private lastHealthyCheckAt?:string;private lastCompletedPollParseErrors?:number|null;private lastCompletedPollUnsupported?:number|null;private lastCompletedPollDurationMs?:number|null;
  private lastCompletedStageDurationsMs?:Partial<Record<'discovery'|'records'|'hooks',number|null>>;
  private recentHealthIssues:{code:string;observedAt:string}[]=[];
  private recordHealthIssue(code:string){const row={code,observedAt:new Date().toISOString()};if(this.recentHealthIssues.at(-1)?.code===code)this.recentHealthIssues[this.recentHealthIssues.length-1]=row;else this.recentHealthIssues=[...this.recentHealthIssues.slice(-19),row];}
  private workScopes=new Map<string,string>();private lastWorkSuccessAt?:string;private workFailure?:string;
  private forgetSource(file:string){this.tailers.delete(file);this.sourceOwners.delete(file);this.retryLogged.delete(file);this.rejectedWrites.delete(file);this.projectionReplays.delete(file);}
  constructor(public config:OfficeConfig,public store:Store,private changed:(force?:boolean)=>void,public codexHome=process.env.CODEX_HOME||join(homedir(),'.codex'),public claudeHome=process.env.CLAUDE_CONFIG_DIR||join(homedir(),'.claude'),hookInbox=process.env.OFFICE_HOOK_INBOX){
    this.hooks=new HookInbox(hookInbox);
    this.claude=new ClaudeSource(claudeHome,config.observer.maxInitialBytes);
    this.registry=new Registry(config);
    // Optional legacy maintenance must not prevent observation. An unfinished step stays unmarked for next start.
    try{store.purgeWorkSessions();}catch(error){console.error('[office] Work session cleanup failed; retrying at next start');}
    // Work rows are skipped even after the one-time cleanup: Work sessions are kept in memory only.
    for(const s of store.sessions())if(!isWorkSession(s.id)&&config.projects.some(p=>p.enabled&&p.id===s.projectId))this.sessions.set(s.id,s);
    this.observer={mode:'rollout',status:'starting',files:0,parseErrors:0,unsupported:0,codexHome:'Codex 로컬 세션',scope:'프로젝트별 최근 세션 · 기록 기반 관찰'};
  }
  async files(dir:string,onReadError?:()=>void):Promise<string[]>{
    const entries=await readdir(dir,{withFileTypes:true}),out:string[]=[];
    for(const e of entries){
      if(e.isSymbolicLink())continue;const file=join(dir,e.name);
      if(e.isDirectory()){
        try{out.push(...await this.files(file,onReadError));}
        catch(error){
          if(!onReadError)throw error;
          if((error as NodeJS.ErrnoException)?.code==='ENOENT')continue;
          onReadError(); // A failed child must not discard readable sibling candidates.
        }
      }else if(e.name.startsWith('rollout-')&&e.name.endsWith('.jsonl'))out.push(file);
    }
    return out;
  }
  async metadata(file:string):Promise<Candidate|undefined>{const f=await open(file,'r');try{
    const s=await f.stat(),identity=`${s.dev}:${s.ino}:${s.birthtimeMs}`,signature=`${identity}:${s.mtimeMs}:${s.size}`;
    const cached=this.metadataCache.get(file);if(cached?.signature===signature)return cached.candidate;
    const window=await readJsonlWindow(f,0,Math.min(s.size,2*1024*1024)),head=window.text,nl=head.indexOf('\n');if(nl<0)return;
    const record=JSON.parse(head.slice(0,nl));if(record.isMeta||record.isCompactSummary||record.isVisibleInTranscriptOnly||record.payload?.isMeta||record.payload?.isCompactSummary||record.payload?.isVisibleInTranscriptOnly||record.type!=='session_meta'||typeof record.payload?.cwd!=='string'||typeof record.payload?.id!=='string')return;
    const header=createHash('sha256').update(head.slice(0,nl)).digest('hex');
    const createdAt=canonicalTime(record.payload.timestamp)||canonicalTime(record.timestamp);
    const candidate:Candidate=cached?.identity===identity&&cached.header===header&&s.size>cached.size
      ?{...cached.candidate,meta:{...cached.candidate.meta},mtime:s.mtimeMs}
      :{file,meta:{...record.payload,timestamp:createdAt},mtime:s.mtimeMs,cwdAt:Date.parse(createdAt||'')||0,sessionContext:sessionContextFromRecord(undefined,record)};
    // Only explicit folder metadata changes the mapping; file mtime is not activity.
    const consider=(line:string)=>{try{const r=JSON.parse(line),p=r.payload;if(r.isMeta||r.isCompactSummary||r.isVisibleInTranscriptOnly||p?.isMeta||p?.isCompactSummary||p?.isVisibleInTranscriptOnly)return;if(r.type==='turn_context')candidate.sessionContext=sessionContextFromRecord(candidate.sessionContext,r);const cwd=r.type==='turn_context'?p?.cwd:r.type==='event_msg'&&p?.type==='thread_settings_applied'?p.thread_settings?.cwd:undefined;
      const at=typeof r.timestamp==='string'?Date.parse(r.timestamp):NaN;if(typeof cwd==='string'&&cwd&&Number.isFinite(at)&&at>=candidate.cwdAt){candidate.meta.cwd=cwd;candidate.cwdAt=at;}
    }catch{/* Incomplete lines are handled by the tailer, not metadata discovery. */}};
    head.slice(nl+1,head.lastIndexOf('\n')+1).split('\n').forEach(consider);
    if(s.size>window.bytesRead){
      const offset=Math.max(0,s.size-this.config.observer.maxInitialBytes),tail=await readJsonlWindow(f,offset,s.size-offset);
      tail.text.split('\n').forEach(consider);
    }
    this.metadataCache.set(file,{identity,signature,header,size:s.size,candidate});return candidate;
  }catch(error){if(error&&typeof error==='object'&&typeof (error as NodeJS.ErrnoException).code==='string')throw error;this.observer.parseErrors++;}finally{await f.close();}}
  private saveDiscovered(session:Session){try{this.store.save(session);}catch(error){throw new DiscoveryStorageError(error);}}
  async discover(){await this.registry.refresh();const candidates:Candidate[]=[];const errors:string[]=[];const readFailure=(label:string)=>{if(!errors.includes(label))errors.push(label);};
    const files=await this.files(join(this.codexHome,'sessions'),()=>readFailure('Codex 기록 접근 실패')).catch(e=>{if(e.code!=='ENOENT')readFailure('Codex 기록 접근 실패');return [] as string[];});
    for(const file of files){const c=await this.metadata(file).catch(()=>{readFailure('Codex 기록 접근 실패');return undefined;});if(c)candidates.push(c);}
    candidates.push(...await this.claude.discover(()=>readFailure('Claude Code 기록 접근 실패')).catch(()=>{readFailure('Claude Code 기록 접근 실패');return [];}));

    for(const file of this.metadataCache.keys())if(!files.includes(file))this.metadataCache.delete(file);
    const groups=new Map<string,Candidate[]>();for(const c of candidates){const group=groups.get(c.meta.id)||[];group.push(c);groups.set(c.meta.id,group);}
    // A shared public ID cannot establish ownership across different provider sources.
    const ambiguousProviders=new Set([...groups].filter(([,group])=>new Set(group.map(candidateProvider)).size>1).map(([id])=>id));
    if(ambiguousProviders.size)readFailure('일부 세션의 공급자 연결이 모호합니다.');
    this.discoveryError=errors.length?errors.join(' · '):undefined;this.healthDiscoveryIssue=errors.length?'discovery-failed':undefined;this.syncError();
    const count=new Map<string,number>(),selected=new Set<string>(),selectedFiles=new Set<string>(),sourceCounts=new Map<string,number>();
    for(const group of [...groups.values()].sort((a,b)=>Math.max(...b.map(c=>c.mtime))-Math.max(...a.map(c=>c.mtime)))){
      if(ambiguousProviders.has(group[0].meta.id))continue;
      const c=[...group].sort((a,b)=>b.cwdAt-a.cwdAt||b.mtime-a.mtime)[0];const project=await this.registry.resolve(c.meta.cwd);const provider=candidateProvider(c);const subagent=candidateSubagent(c);const quota=`${project?.id}:${provider}:${subagent?'subagent':'top'}`;if(!project||(count.get(quota)||0)>=(subagent?this.config.observer.maxSubagentSessionsPerProject??DEFAULT_MAX_SUBAGENT_SESSIONS:this.config.observer.maxSessionsPerProject))continue;count.set(quota,(count.get(quota)||0)+1);const id=c.meta.id;selected.add(id);const sessionContext=group.length===1?publicSessionContext(c.sessionContext,provider):undefined;
      const timeHint=canonicalTime(c.meta.timestamp)||new Date(c.mtime).toISOString(),saved=this.sessions.get(id);
      if(saved){const knownTime=canonicalTime(saved.lastEventAt);if(!knownTime||knownTime!==saved.lastEventAt){
        const repaired:Session=knownTime?{...saved,lastEventAt:knownTime}:{...saved,lastEventAt:timeHint,phase:'unknown',activity:'neutral',activeTools:{},stage:undefined,lastOutcome:undefined,turnId:undefined,turnStartedAt:undefined,summary:'기록 시각 재확인 · 현재 실행 여부 미확인'};
        this.saveDiscovered(repaired);this.sessions.set(id,repaired);
      }}
      if(!this.sessions.has(id)){const parent=subagent?.parent;
        const initial:Session={id,context:sessionContext,projectId:project.id,parentSessionId:typeof parent==='string'?parent:undefined,checkout:c.meta.cwd,version:typeof c.meta.cli_version==='string'&&c.meta.cli_version?c.meta.cli_version:'미제공',phase:'unknown',activity:'neutral',summary:'기록 발견 · 현재 실행 여부 미확인',lastEventAt:timeHint,lastObservedAt:new Date().toISOString(),activeTools:{},historyLimited:(await stat(c.file)).size>this.config.observer.maxInitialBytes};this.saveDiscovered(initial);this.sessions.set(id,initial);}
      const declaredExecutionSurface=provider==='codex'?(group.length===1?declaredSurfaceFromMetadata(c.meta,provider):unknownDeclaredSurface('multiple-sources')):undefined;
      const previous=this.sessions.get(id)!;if(previous.projectId!==project.id||previous.checkout!==c.meta.cwd||previous.provider!==provider||JSON.stringify(previous.context)!==JSON.stringify(sessionContext)||JSON.stringify(previous.declaredExecutionSurface)!==JSON.stringify(declaredExecutionSurface)){const updated={...previous,context:sessionContext,declaredExecutionSurface,provider,projectId:project.id,checkout:c.meta.cwd};this.saveDiscovered(updated);this.sessions.set(id,updated);}
      sourceCounts.set(id,group.length);
      for(const source of group.sort((a,b)=>a.mtime-b.mtime)){selectedFiles.add(source.file);const sourceKey=createHash('sha256').update(source.file).digest('hex');
      const owner=JSON.stringify([id,provider]);if(this.sourceOwners.has(source.file)&&this.sourceOwners.get(source.file)!==owner)this.forgetSource(source.file);this.sourceOwners.set(source.file,owner);
      if(this.tailers.has(source.file))continue;
      // Opaque local receipt for this tailer lifetime. A successful rewrite reset starts another generation.
      let sourceStreamId=randomBytes(32).toString('hex');
      this.tailers.set(source.file,new JsonlTailer(source.file,this.config.observer.maxInitialBytes,async(record,offset,generation,historical,endOffset)=>{
        const live=this.sessions.get(id)!;let replay=this.projectionReplays.get(source.file);
        const header=record as {type?:unknown;payload?:{id?:unknown;provider?:unknown}}|null;
        if(offset===0&&provider!=='claude'&&(header?.type!=='session_meta'||typeof header.payload?.id!=='string'||header.payload.id!==id||(header.payload.provider==='claude'?'claude':'codex')!==provider)){this.metadataCache.delete(source.file);throw new SourceRoutingChanged();}
        if(!replay&&live.projectionRecovery?.source===sourceKey){replay={state:{...live,lastEventAt:'1970-01-01T00:00:00.000Z',phase:'unknown',activity:'neutral',activeTools:{},stage:undefined,lastOutcome:undefined,turnId:undefined,turnStartedAt:undefined},published:live,offset:-1,keys:new Set(),hasActivity:false};this.projectionReplays.set(source.file,replay);}
        if(replay){
          if(replay.offset!==offset){replay.offset=offset;replay.keys.clear();}
          // Another source for this session may have progressed while this one
          // waited for a storage retry. Rebase on that state instead of regressing it.
          if(live!==replay.published){
            const changed=live.activeTools!==replay.published.activeTools||live.phase!==replay.published.phase||live.lastEventAt!==replay.published.lastEventAt;
            replay.state=changed?live:{...replay.state,projectId:live.projectId,checkout:live.checkout,provider:live.provider,usage:live.usage,quotaError:live.quotaError};if(changed)replay.hasActivity=true;replay.published=live;
          }
        }
        // Normalizing and reducing are deterministic: a record they reject would fail on every retry, so it is a parse error and is skipped.
        let events:Observation[],modelSignal:ReturnType<typeof recordedModelSignal>;
        try{
          const current=replay?.state||live;const key=createHash('sha256').update(`${source.file}:${generation}:${offset}:`).update(JSON.stringify(record)).digest('hex');const context={session:current,key,file:basename(source.file),offset,historical};
          events=current.provider==='claude'?normalizeClaude(record,context):[normalize(record,context)].filter(e=>e!==undefined);
          modelSignal=recordedModelSignal(record,current);
        }catch(error){this.observer.parseErrors++;console.error('[office] record rejected',sourceKey.slice(0,12),offset,'normalize',failureInfo(error));return;}
        if(modelSignal)recordUsageModel(this.store.db,modelSignal,live);
        if(process.env.OFFICE_FILE_WORK==='1')events=await this.fileWork.read(record,events,replay?.state||live,this.config).catch(()=>events);
        if(metadataOnly(live)&&!live.projectionRecovery&&events.some(e=>changesActivity(e))){
          // Keep a durable group marker until every source's initial window is
          // consumed. Resumed files must all rebuild cached duplicate evidence.
          const marked={...live,projectionRecovery:{source:METADATA_RECOVERY,untilOffset:0,untilAt:live.lastEventAt}};
          this.store.save(marked);this.sessions.set(id,marked);
        }
        let eventSliceAt=performance.now();
        for(const event of events){
        // Claude can expand one physical record into many events. Yield only
        // between fully committed writes, never during Store.append's transaction.
        if(performance.now()-eventSliceAt>=12){await yieldToIO();this.notify();eventSliceAt=performance.now();}
        if(replay?.keys.has(event.key))continue;
        if(!historical&&event.evidence.historical===false&&(event.kind==='tool.started'||event.kind==='tool.completed')&&
          event.evidence.source===(provider==='claude'?'claude':'rollout'))event.sourceStreamId=sourceStreamId;
        // Progress text never advances a transient replay clock or work state.
        const current=replay&&changesActivity(event)?replay.state:this.sessions.get(id)!;
        // A wrapper's output cannot resolve an unrelated inner tool or overwrite its known result.
        if(current.provider!=='claude'&&event.kind==='tool.completed'&&!event.tool&&(!event.toolId||!Object.hasOwn(current.activeTools,event.toolId)||!current.activeTools[event.toolId]))continue;
        const activityClock=changesActivity(event)&&metadataOnly(current)?{...current,lastEventAt:event.occurredAt}:current;
        let next:Session;try{next=reduce(activityClock,event);}catch(error){this.observer.parseErrors++;console.error('[office] record rejected',sourceKey.slice(0,12),offset,'reduce',failureInfo(error));continue;}
        // Only the database write may throw out of here, so the tailer rewinds and retries it.
        try{if(this.store.append(event,next,!!replay||current.projectionRecovery?.source===METADATA_RECOVERY,{pathKey:sourceKey,generation})!==undefined){this.sessions.set(id,next);if(replay){replay.state={...replay.state,usage:next.usage,quotaError:next.quotaError};if(changesActivity(event)){replay.state=next;if(next!==current)replay.hasActivity=true;}replay.published=next;}}if(replay)replay.keys.add(event.key);}
        catch(error){
          if(!rejectedRow(error)){this.rejectedWrites.delete(source.file);throw error;}
          const previous=this.rejectedWrites.get(source.file),attempts=previous?.offset===offset?previous.attempts+1:1;
          this.rejectedWrites.set(source.file,{offset,attempts});
          if(attempts<RECORD_FAILURE_LIMIT)throw error;
          this.observer.parseErrors++;
          console.error('[office] record rejected',sourceKey.slice(0,12),offset,'store',failureInfo(error));
          // Skip the remainder of this record, which may contain several events; later records continue.
          this.rejectedWrites.delete(source.file);return;
        }}
        this.rejectedWrites.delete(source.file);
        const pending=replay?.state.projectionRecovery;
        if(replay&&pending?.source===sourceKey&&(endOffset>=pending.untilOffset||Date.parse(replay.state.lastEventAt)>Date.parse(pending.untilAt))){
          const restored={...(replay.hasActivity?replay.state:this.sessions.get(id)!),projectionRecovery:undefined};this.store.save(restored);this.sessions.set(id,restored);this.projectionReplays.delete(source.file);
        }
      },()=>this.observer.parseErrors++,async()=>{
        this.store.usageLedger.resetSource(sourceKey);
        let unconfirmed=false;
        if(provider!=='claude'){this.metadataCache.delete(source.file);const updated=await this.metadata(source.file);unconfirmed=!updated;if(updated&&(updated.meta.id!==id||(updated.meta.provider==='claude'?'claude':'codex')!==provider))throw new SourceRoutingChanged();}
        const s=this.sessions.get(id)!,shared=(this.sourceCounts.get(id)||1)>1;
        // One old resumed segment must not erase the combined state from the
        // session's other sources. Its replays still obey the current clock.
        const previous=s.projectionRecovery?.source===sourceKey?s.projectionRecovery:undefined;
        const recovery={source:sourceKey,untilOffset:Math.max(previous?.untilOffset||0,this.tailers.get(source.file)!.offset),untilAt:previous?.untilAt||s.lastEventAt};
        const next=shared?s:{...s,phase:'unknown' as const,activeTools:{},activity:'neutral' as const,summary:'기록 파일 교체 · 상태 재확인',stage:undefined,lastOutcome:undefined,turnId:undefined,turnStartedAt:undefined,projectionRecovery:recovery,usage:undefined,quotaError:undefined};this.store.save(next);this.sessions.set(id,next);
        // An empty, incomplete or malformed header cannot authorize more work
        // for the previous owner. Keep recovery durable, then rediscover it.
        if(unconfirmed)throw new SourceRoutingChanged();
        sourceStreamId=randomBytes(32).toString('hex');
        // This clock is transient; no synthetic event or timestamp is stored.
        this.projectionReplays.set(source.file,{state:shared?next:{...next,lastEventAt:'1970-01-01T00:00:00.000Z'},published:next,offset:-1,keys:new Set(),hasActivity:shared});this.rejectedWrites.delete(source.file);this.retryLogged.delete(source.file);},()=>this.notify()));
      }
    }
    await this.mergeWork(selected);
    this.selected=selected;this.sourceCounts=sourceCounts;for(const [file]of this.tailers)if(!selectedFiles.has(file))this.forgetSource(file);this.observer.files=this.tailers.size;
  }
  // Last successful Work rows stay in memory through a read failure; a successful empty result really removes them.
  // Scope changes invalidate retained rows immediately, so a disabled/remapped project never shows old titles.
  private async mergeWork(selected:Set<string>){
    let work:Awaited<ReturnType<typeof readWorkCatalog>>;
    try{work=await this.workCatalog(this.config,this.codexHome);}
    catch{work={sessions:[],state:{status:'error',sessions:0,error:'Work 대화 목록을 반영하지 못했습니다. 다음 탐색에서 다시 확인합니다.'}};}
    const scopes=new Map(this.config.projects.filter(p=>p.enabled&&p.workProjectIds?.length).map(p=>[p.id,JSON.stringify([...new Set(p.workProjectIds)].sort())]));
    let sessions:Session[];
    if(work.state.status==='watching'){
      sessions=work.sessions;this.workScopes=scopes;this.lastWorkSuccessAt=new Date().toISOString();this.workFailure=undefined;
    }else{
      sessions=[...this.sessions.values()].filter(s=>isWorkSession(s.id)&&scopes.has(s.projectId)&&scopes.get(s.projectId)===this.workScopes.get(s.projectId));
      const failure=work.state.status+':'+(work.state.error||'');
      if((work.state.status==='error'||this.lastWorkSuccessAt)&&failure!==this.workFailure)console.error('[office] work merge failed',work.state.status);
      this.workFailure=failure;
    }
    this.observer.work={...work.state,sessions:sessions.length,stale:work.state.status!=='watching'&&sessions.length>0,lastSuccessAt:this.lastWorkSuccessAt};
    const current=new Set(sessions.map(s=>s.id));
    for(const id of this.sessions.keys())if(isWorkSession(id)&&!current.has(id))this.sessions.delete(id);
    for(const session of sessions){selected.add(session.id);this.sessions.set(session.id,session);}
  }
  private syncError(){const errors=[this.discoveryError,this.retryError].filter(e=>e);this.observer.error=errors.length?errors.join(' · '):undefined;}
  // Publish only committed state. Intermediate frames do not claim the poll has
  // completed; snapshot generation is throttled independently of record work.
  private notify(force=false){const now=performance.now();if(!force&&now-this.lastNotificationAt<1000)return;this.lastNotificationAt=now;
    const completeProgress=force&&this.partialNotification;if(!force)this.partialNotification=true;
    try{this.changed(completeProgress);}catch(error){console.error('[office] change listener failed');}finally{if(force)this.partialNotification=false;}}
  // Never rejects: cycle failures become observer state and listener failures are logged, so the timer cannot raise an unhandled rejection.
  async poll(){if(this.inFlight||this.stopped)return;const run=this.cycle();this.inFlight=run;try{await run;}finally{this.inFlight=undefined;}}
  private async cycle(){const durationStartedAt=performance.now(),stages:Partial<Record<'discovery'|'records'|'hooks',number|null>>={};this.lastHealthAttemptAt=new Date().toISOString();const parseErrorsBefore=this.observer.parseErrors,unsupportedBefore=this.observer.unsupported;this.lastNotificationAt=performance.now();this.retryError=undefined;this.syncError();try{if(Date.now()-this.discovery>this.config.observer.discoveryMs){const start=performance.now();await this.discover();stages.discovery=pollDuration(start,performance.now());this.discovery=Date.now();}
      const recordsStartedAt=performance.now();
      let retry:string|undefined;
      for(const [file,tailer]of this.tailers){try{await tailer.poll();this.retryLogged.delete(file);}catch(error){
        if(error instanceof RecordHandlerError&&error.cause instanceof SourceRoutingChanged){this.forgetSource(file);this.discovery=0;this.healthDiscoveryIssue='source-changed';this.discoveryError='기록 파일의 세션 연결이 바뀌었습니다. 다음 탐색에서 다시 연결합니다.';this.syncError();this.observer.status='error';continue;}
        // The tailer stays parked on the failed line; already stored events are skipped by event_key on retry.
        if(error instanceof RecordHandlerError){retry='일부 기록을 저장하지 못했습니다. 다음 확인에서 다시 시도합니다.';
          this.retryError=retry;this.syncError();this.observer.status='error';
          if(this.retryLogged.get(file)!==error.offset){this.retryLogged.set(file,error.offset);console.error('[office] record retry',createHash('sha256').update(file).digest('hex').slice(0,12),error.offset,failureInfo(error.cause));}
          continue;}
        this.forgetSource(file);this.healthDiscoveryIssue='source-unreadable';this.discoveryError='일부 세션 파일을 읽을 수 없습니다. 다음 탐색에서 다시 확인합니다.';this.syncError();this.observer.status='error';
      }finally{this.notify();}}
      if(!retry&&!this.discoveryError&&[...this.tailers.values()].every(t=>t.initialReadComplete)){
        let failed=false,sliceAt=performance.now();
        for(const [id,s]of this.sessions){if(!this.selected.has(id)||s.projectionRecovery?.source!==METADATA_RECOVERY)continue;
          if(performance.now()-sliceAt>=12){await yieldToIO();this.notify();sliceAt=performance.now();}
          try{const restored={...s,projectionRecovery:undefined};this.store.save(restored);this.sessions.set(id,restored);
            for(const [file,replay]of this.projectionReplays)if(replay.state.id===id&&replay.state.projectionRecovery?.source===METADATA_RECOVERY)this.projectionReplays.delete(file);
          }catch(error){failed=true;retry='일부 기록을 저장하지 못했습니다. 다음 확인에서 다시 시도합니다.';this.retryError=retry;this.syncError();this.observer.status='error';if(!this.metadataRecoveryLogged)console.error('[office] metadata recovery retry',failureInfo(error));this.metadataRecoveryLogged=true;}
        }
        if(!failed)this.metadataRecoveryLogged=false;
      }
      stages.records=pollDuration(recordsStartedAt,performance.now());const hooksStartedAt=performance.now();
      await this.hooks.poll(packet=>{
        for(const [file,owner]of this.sourceOwners){const [id]=JSON.parse(owner) as [string,string],session=this.sessions.get(id);
          if(session&&this.selected.has(id)&&this.config.projects.some(p=>p.enabled&&p.id===session.projectId)&&HookInbox.matches(packet,session,file))return session;
        }
      },(event,session)=>{this.store.append(event,session);});
      stages.hooks=pollDuration(hooksStartedAt,performance.now());
      this.retryError=retry;this.syncError();
      this.observer.status=this.observer.error?'error':'watching';this.observer.lastPollAt=new Date().toISOString();this.lastHealthCompletedAt=this.observer.lastPollAt;this.lastCompletedPollDurationMs=pollDuration(durationStartedAt,performance.now());
      this.lastCompletedPollParseErrors=pollDelta(parseErrorsBefore,this.observer.parseErrors);this.lastCompletedPollUnsupported=pollDelta(unsupportedBefore,this.observer.unsupported);
      this.lastCompletedStageDurationsMs=stages;
      if(!this.observer.error&&this.observer.parseErrors===parseErrorsBefore&&[...this.tailers.values()].every(t=>t.initialReadComplete))this.lastHealthyCheckAt=this.lastHealthCompletedAt;
    }catch(error){if(error instanceof DiscoveryStorageError){this.retryError='일부 세션 정보를 저장하지 못했습니다. 다음 탐색에서 다시 시도합니다.';this.observer.status='error';this.syncError();}else{this.healthDiscoveryIssue='poll-failed';this.observer.status='error';this.discoveryError='Codex 세션 폴더를 읽을 수 없습니다. CODEX_HOME과 로컬 실행 환경을 확인해 주세요.';this.syncError();}}finally{for(const code of [this.healthDiscoveryIssue,...(this.retryError?['storage-retry']:[]),...(this.observer.parseErrors>parseErrorsBefore?['parse-errors']:[]),...(this.observer.unsupported>unsupportedBefore?['unsupported-records']:[])])if(code)this.recordHealthIssue(code);this.notify(true);}}
  async start(){await this.poll();if(!this.stopped)this.timer=setInterval(()=>{this.poll().catch(error=>console.error('[office] poll failed'));},this.config.observer.pollMs);}
  // Resolves once any in-flight poll is done, so the caller can close the store safely.
  async stop(){this.stopped=true;if(this.timer)clearInterval(this.timer);this.timer=undefined;await this.inFlight;}
  snapshot():Snapshot{const board=this.store.board();const sessions=projectStages([...this.sessions.values()].filter(s=>this.selected.has(s.id)),board).sort((a,b)=>b.lastEventAt.localeCompare(a.lastEventAt));const projects=this.registry.projects.map(p=>({...p,sessionCount:sessions.filter(s=>s.projectId===p.id).length}));const events=this.store.forSessions(sessions.map(s=>s.id));const eventGroups=new Map<string,Observation[]>();for(const event of events){const group=eventGroups.get(event.sessionId)||[];group.push(event);eventGroups.set(event.sessionId,group);}const snapshot:Snapshot={historyVersion:this.store.observedHistoryVersion(),board,directory:this.store.directory(),workspaceRoot:this.config.workspaceRoot,projects,sessions:sessions.map(s=>({...s,observation:sessionObservation(s,eventGroups.get(s.id)||[])})),events,lastSeq:this.store.seq,observer:{...this.observer,support:observationSupport(sessions),hooks:{...this.hooks.state}}};snapshot.observer.health=observerHealth(snapshot,{lastPollAttemptAt:this.lastHealthAttemptAt,lastPollCompletedAt:this.lastHealthCompletedAt,lastSuccessfulCheckAt:this.lastHealthyCheckAt,lastCompletedPollParseErrors:this.lastCompletedPollParseErrors,lastCompletedPollUnsupported:this.lastCompletedPollUnsupported,lastCompletedPollDurationMs:this.lastCompletedPollDurationMs,lastCompletedStageDurationsMs:this.lastCompletedStageDurationsMs,recentIssues:this.recentHealthIssues,assessedAt:new Date().toISOString(),staleAfterMs:Math.min(3600000,Math.max(1000,this.config.observer.pollMs*3)),issues:[this.healthDiscoveryIssue,...(this.retryError?['storage-retry']:[])].filter(Boolean)});return snapshot;}

}
