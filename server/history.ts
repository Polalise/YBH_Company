import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import type {OfficeConfig,Activity,Observation} from '../shared/contracts.ts';
import {isHistoryKindSource,HISTORY_DAYS,HISTORY_PAGE_SIZE,HISTORY_SCAN_LIMIT,type HistoryFilters,type HistoryEvidence,type HistoryPage} from '../shared/history.ts';
import type {Store} from './store.ts';
import {BoardError} from './board.ts';
import {progressText} from './progress.ts';
import {fileTarget,webTarget} from './work-detail.ts';
import {HistoryPageCache} from './history-page-cache.ts';
import {historyDaily} from './history-daily.ts';

const DAY=86400000,TTL=10*60000,BYTE_LIMIT=512*1024;

const activities=new Set<Activity>(['reading','editing','executing','searching','planning','input','neutral']);
const clean=(v:unknown,max=200)=>typeof v==='string'?(progressText('commentary',[v])?.text||'').replace(/\s+/g,' ').slice(0,max):'';
const id=(v:unknown)=>typeof v==='string'&&v.length>0&&v.length<=1000&&clean(v,1000)===v;
// Match the existing client timestamp shape without normalizing stored values.
const eventTime=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=40&&Number.isFinite(Date.parse(v));
const iso=(value:string|null)=>{if(!value||value.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(value)||!/(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(Date.parse(value)))throw new BoardError('기간을 시각과 시간대가 포함된 형식으로 지정해 주세요.');return new Date(value).toISOString();};
type Cursor={filters:HistoryFilters;anchor:number;at:string;seq:number;expires:number;scope:string;clamped:boolean;sourceVersion:string};
export class HistoryChangedError extends BoardError {readonly code='history-changed';constructor(){super('보관 자료가 수정/삭제되었습니다. 이전 근거를 버리고 새 조회를 적용해 주세요.',409);}}
export class HistoryReader{
  private secret=randomBytes(32);
  private pageCache:HistoryPageCache;
  constructor(private store:Store,private config:OfficeConfig,private now:()=>number=Date.now){this.pageCache=new HistoryPageCache(store,config,now);}
  checkCache(input:unknown){return this.pageCache.check(input);}
  daily(input:unknown){return historyDaily(this.store,this.config,input,this.now());}
  private encode(value:Cursor){const raw=Buffer.from(JSON.stringify(value)).toString('base64url');return `${raw}.${createHmac('sha256',this.secret).update(raw).digest('base64url')}`;}
  private decode(token:string):Cursor{
    if(token.length>5000)throw new BoardError('조회 커서를 확인해 주세요.');const [raw,signature,extra]=token.split('.');
    const expected=createHmac('sha256',this.secret).update(raw||'').digest(),actual=Buffer.from(signature||'','base64url');
    if(extra||actual.length!==expected.length||!timingSafeEqual(expected,actual))throw new BoardError('조회 조건이나 서버가 바뀌었습니다. 처음부터 조회해 주세요.');
    let value:Cursor;try{value=JSON.parse(Buffer.from(raw,'base64url').toString('utf8'));}catch{throw new BoardError('조회 커서를 확인해 주세요.');}
    if(value.sourceVersion!==this.store.historyVersion())throw new HistoryChangedError();
    if(value.expires<this.now()||!Number.isSafeInteger(value.anchor)||value.anchor>this.store.seq)throw new BoardError('조회가 만료되었거나 저장소가 바뀌었습니다. 다시 조회해 주세요.');return value;
  }
  read(params:URLSearchParams):HistoryPage{
    const own=!this.store.db.isTransaction;if(own)this.store.db.exec('BEGIN');
    try{try{this.store.historyVersion();}catch{throw new BoardError('보관 자료 버전을 확인하지 못했습니다.',503);}if(params.has('cache')&&params.get('cache')!=='1')throw new BoardError('캐시 선택을 확인해 주세요.');const query=new URLSearchParams(params);query.delete('cache');const page=this.readPage(query);if(params.get('cache')==='1'){const receipt=this.pageCache.issue(page,page.nextCursor?this.decode(page.nextCursor).expires:undefined,query.has('cursor')?'cursor':'current');if(receipt)page.cacheReceipt=receipt;}if(own)this.store.db.exec('COMMIT');return page;}catch(error){if(own&&this.store.db.isTransaction)this.store.db.exec('ROLLBACK');throw error;}
  }
  private readPage(params:URLSearchParams):HistoryPage{
    const projects=this.config.projects.filter(p=>p.enabled),allowed=new Map(projects.map(p=>[p.id,p.name])),scope=createHash('sha256').update(JSON.stringify([...allowed.keys()].sort())).digest('hex');
    if(!projects.length)throw new BoardError('조회할 등록 프로젝트가 없습니다.');
    const cursor=params.get('cursor');let state:Cursor;
    if(cursor){if([...params.keys()].some(k=>k!=='cursor'))throw new BoardError('페이지 조회의 필터를 바꿀 수 없습니다. 새 조회를 적용해 주세요.');state=this.decode(cursor);if(state.scope!==scope)throw new BoardError('등록 프로젝트가 바뀌었습니다. 다시 조회해 주세요.');}
    else{
      const projectId=params.get('projectId')||'all',sessionId=params.get('sessionId')||'',from=iso(params.get('from')),to=iso(params.get('to')),now=this.now();
      if(projectId!=='all'&&!allowed.has(projectId))throw new BoardError('등록된 프로젝트만 조회할 수 있습니다.');
      if(sessionId.length>200||sessionId.startsWith('work:'))throw new BoardError('세션 ID를 확인해 주세요. Work 도구 이력은 지원하지 않습니다.');
      if(!['', 'true','false'].includes(params.get('failuresOnly')||''))throw new BoardError('실패 필터를 확인해 주세요.');
      if(Date.parse(to)<Date.parse(from)||Date.parse(to)-Date.parse(from)>HISTORY_DAYS*DAY)throw new BoardError('한 번에 최대 30일, 시작보다 늦은 종료 시각으로 조회해 주세요.');
      if(Date.parse(to)<now-HISTORY_DAYS*DAY||Date.parse(from)>now)throw new BoardError('조회 가능 범위는 최근 30일입니다. 이 범위 밖 기록의 존재·삭제 여부는 확인하지 않습니다.');
      const effectiveFrom=new Date(Math.max(Date.parse(from),now-HISTORY_DAYS*DAY)).toISOString(),effectiveTo=new Date(Math.min(Date.parse(to),now)).toISOString();
      state={filters:{projectId,sessionId,from:effectiveFrom,to:effectiveTo,failuresOnly:params.get('failuresOnly')==='true'},anchor:this.store.seq,at:effectiveTo,seq:Number.MAX_SAFE_INTEGER,expires:now+TTL,scope,clamped:effectiveFrom!==from||effectiveTo!==to,sourceVersion:this.store.historyVersion()};
    }
    const f=state.filters;
    // Bound candidates by the explicit project/session before the scan limit. The
    // stored column is only a seek key: JSON identity/authorization checks still apply below.
    const scoped=f.projectId!=='all',sessionScoped=!!f.sessionId;
    const index=sessionScoped?(scoped?'events_history_project_session_time':'events_history_session_time'):(scoped?'events_history_project_time':'events_history_time');
    type CandidateRow={seq:number;session_id:string;data:string};
    const candidates=this.store.db.prepare(`SELECT seq,session_id,data FROM events INDEXED BY ${index} WHERE ${scoped?"json_extract(data,'$.projectId')=? AND ":''}${sessionScoped?'session_id=? AND ':''}json_extract(data,'$.occurredAt')>=? AND json_extract(data,'$.occurredAt')<=? AND (json_extract(data,'$.occurredAt'),seq)<(?,?) AND seq<=? ORDER BY json_extract(data,'$.occurredAt') DESC,seq DESC LIMIT ?`).iterate(...(scoped?[f.projectId]:[]),...(sessionScoped?[f.sessionId]:[]),f.from,f.to,state.at,state.seq,state.anchor,HISTORY_SCAN_LIMIT+1) as Iterable<CandidateRow>;
    const matches:{event:HistoryEvidence;at:string}[]=[];
    let skipped=0,processed=0,moreWindow=false;
    let lastScanned:CandidateRow|undefined;
    const sessionQuery=this.store.db.prepare('SELECT data FROM sessions WHERE id=?');
    for(const row of candidates){
      // The lookahead only decides whether a cursor is needed. The next page reads it again.
      if(processed===HISTORY_SCAN_LIMIT||matches.length===HISTORY_PAGE_SIZE){moreWindow=true;break;}
      processed++;
      lastScanned=row;
      let e:any;try{e=JSON.parse(row.data);}catch{skipped++;continue;}
      if(!allowed.has(e.projectId)||(f.projectId!=='all'&&e.projectId!==f.projectId)||(f.sessionId&&e.sessionId!==f.sessionId)||e.kind==='agent.progress'||row.session_id.startsWith('work:')||(f.failuresOnly&&e.outcome!=='failed'))continue;
      if(e.sessionId!==row.session_id||!id(e.sessionId)||!id(e.key)||!isHistoryKindSource(e.kind,e.evidence?.source)||!activities.has(e.activity)||!eventTime(e.occurredAt)||!eventTime(e.observedAt)||!Number.isSafeInteger(e.evidence?.lineOffset)||e.evidence.lineOffset<0||typeof e.evidence.historical!=='boolean'){skipped++;continue;}
      let session:any;try{const saved=sessionQuery.get(e.sessionId) as {data:string}|undefined;session=saved&&JSON.parse(saved.data);}catch{}
      if(session?.provider==='work')continue;
      const targets=(Array.isArray(e.detail?.targets)?e.detail.targets.slice(0,3):[]).flatMap((t:any)=>{const name=typeof t?.name==='string'&&(/^[a-z]:[\\/]|^\/|^\\\\/i.test(t.name))?t.name.split(/[\\/]/).at(-1):t?.name;const target=t?.kind==='file'?fileTarget(name,'/'):t?.kind==='web'?webTarget(t.url,clean(t.name)):undefined;if(!target)return [];const url=target.url&&progressText('commentary',[target.url])?.text===target.url?target.url:undefined;return [{kind:target.kind,name:clean(target.name),...(url?{url}:{})}];});
      const file=typeof e.evidence.file==='string'?e.evidence.file.split(/[\\/]/).at(-1):undefined;
      matches.push({at:e.occurredAt,event:{seq:row.seq,key:e.key,projectId:e.projectId,projectName:clean(allowed.get(e.projectId)),sessionId:e.sessionId,sessionName:session?.projectId===e.projectId?clean(session.title)||e.sessionId:e.sessionId,occurredAt:e.occurredAt,observedAt:e.observedAt,kind:e.kind as HistoryEvidence['kind'],activity:e.activity,outcome:['succeeded','failed','unknown'].includes(e.outcome)?e.outcome:undefined,tool:clean(e.tool,100)||undefined,toolId:id(e.toolId)?e.toolId:undefined,targets,source:{kind:e.evidence.source,file:clean(file)||'출처 파일 미확인',byteOffset:e.evidence.lineOffset,historical:e.evidence.historical===true},partialSession:session?.projectId!==e.projectId||session.historyLimited===true}});
    }
    const page=matches.slice(0,HISTORY_PAGE_SIZE);let byteLimited=false;
    while(Buffer.byteLength(JSON.stringify(page))>BYTE_LIMIT&&page.length>1){page.pop();byteLimited=true;}
    const moreMatches=matches.length>page.length;
    let nextCursor:string|undefined;
    if(moreMatches){const last=page.at(-1)!;nextCursor=this.encode({...state,at:last.at,seq:last.event.seq});}
    else if(moreWindow&&lastScanned){
      nextCursor=this.encode({...state,at:JSON.parse(lastScanned.data).occurredAt,seq:lastScanned.seq});
    }
    return {sourceVersion:state.sourceVersion,filters:f,records:page.map(p=>p.event),nextCursor,anchor:state.anchor,fetchedAt:new Date(this.now()).toISOString(),coverage:{days:HISTORY_DAYS,pageSize:HISTORY_PAGE_SIZE,scanned:processed,scanLimit:HISTORY_SCAN_LIMIT,periodClamped:state.clamped,partialSession:page.some(p=>p.event.partialSession),skipped,byteLimited}};
  }
}
