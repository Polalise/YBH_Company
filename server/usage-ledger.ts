import {createHash} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {Observation,Session} from '../shared/contracts.ts';
import {ledgerTime,parseUsageLedgerQuery,summarizeUsageLedger,usageCount,type UsageLedgerRow} from '../shared/usage-ledger.ts';
import {readUsageEfficiency} from './usage-efficiency.ts';

export const USAGE_LEDGER_LIMIT=100000,USAGE_QUERY_LIMIT=10000;
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const text=(s:unknown,max=1000):s is string=>typeof s==='string'&&s.length>0&&s.length<=max&&s.trim()===s&&!/[\p{Cc}\p{Cf}]/u.test(s);
/** Minimal metadata only; activity seq and session state remain independent. */
export class UsageLedger {
  constructor(private db:DatabaseSync){try{this.prepare();}catch(error){const e=error as {errcode?:number;code?:string};if(![5,6].includes(e.errcode||0)&&!['SQLITE_BUSY','SQLITE_LOCKED'].includes(e.code||''))throw error;}}
  private prepare(){
    // Optional feature setup must not block observation when a legacy DB is locked.
    // Existing tables need no writes, and transaction rollback never leaves a cached ready flag.
    const names=['usage_ledger_state','usage_source_epochs','usage_streams','usage_samples','usage_samples_period','usage_samples_project_period','usage_samples_session_period'];
    if(this.db.prepare(`SELECT name FROM sqlite_master WHERE name IN (${names.map(()=>'?').join(',')})`).all(...names).length===names.length&&this.db.prepare('SELECT 1 FROM usage_ledger_state WHERE id=1').get())return;
    this.db.exec(`
    CREATE TABLE IF NOT EXISTS usage_ledger_state(id INTEGER PRIMARY KEY CHECK(id=1),limited INTEGER NOT NULL DEFAULT 0);
    INSERT OR IGNORE INTO usage_ledger_state(id) VALUES(1);
    CREATE TABLE IF NOT EXISTS usage_source_epochs(source TEXT PRIMARY KEY,epoch INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS usage_streams(stream TEXT PRIMARY KEY,ambiguous INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS usage_samples(id TEXT PRIMARY KEY,stream TEXT NOT NULL,offset INTEGER NOT NULL,occurred_at TEXT NOT NULL,project_id TEXT NOT NULL,session_id TEXT NOT NULL,data TEXT NOT NULL,UNIQUE(stream,offset));
    CREATE INDEX IF NOT EXISTS usage_samples_period ON usage_samples(occurred_at,id);
    CREATE INDEX IF NOT EXISTS usage_samples_project_period ON usage_samples(project_id,occurred_at,id);
    CREATE INDEX IF NOT EXISTS usage_samples_session_period ON usage_samples(session_id,occurred_at,id);
  `);}
  resetSource(source:string){
    this.prepare();
    if(!/^[a-f0-9]{64}$/.test(source))return;
    if(this.db.prepare('SELECT epoch FROM usage_source_epochs WHERE source=?').get(source))this.db.prepare('UPDATE usage_source_epochs SET epoch=epoch+1 WHERE source=?').run(source);
    else if(Number(this.db.prepare('SELECT count(*) AS n FROM usage_source_epochs').get()!.n)<10000)this.db.prepare('INSERT INTO usage_source_epochs VALUES(?,1)').run(source);
    else this.db.prepare('UPDATE usage_ledger_state SET limited=1 WHERE id=1').run();
  }
  record(event:Observation,session:Session,source?:{pathKey:string;generation:string}){
    // No reliable stream identity means no invented historical ledger row.
    if(!source||!/^[a-f0-9]{64}$/.test(source.pathKey)||!text(source.generation,200)||session.provider!=='codex'||event.kind!=='usage.observed'||!event.usage?.tokens||event.evidence.source!=='rollout'||session.id!==event.sessionId||session.projectId!==event.projectId||!text(session.id)||!text(session.projectId,200)||!text(event.key,300)||!ledgerTime(event.occurredAt)||!ledgerTime(event.observedAt)||!Number.isSafeInteger(event.evidence.lineOffset)||event.evidence.lineOffset<0)return;
    this.prepare();if(this.db.prepare('SELECT limited FROM usage_ledger_state WHERE id=1').get()!.limited)return;
    const id=hash(JSON.stringify([event.key,session.id,event.projectId]));if(this.db.prepare('SELECT 1 FROM usage_samples WHERE id=?').get(id))return;
    if(Number(this.db.prepare('SELECT count(*) AS n FROM usage_samples').get()!.n)>=USAGE_LEDGER_LIMIT){this.db.prepare('UPDATE usage_ledger_state SET limited=1 WHERE id=1').run();return;}
    const tokens:UsageLedgerRow['tokens']={};for(const key of ['input','cachedInput','output','reasoningOutput','total'] as const){const v=event.usage.tokens[key];if(usageCount(v))tokens[key]=v;}if(!Object.keys(tokens).length)return;
    const epoch=Number(this.db.prepare('SELECT epoch FROM usage_source_epochs WHERE source=?').get(source.pathKey)?.epoch||0);
    const stream=hash(JSON.stringify([source.pathKey,source.generation,epoch,session.id,session.projectId]));
    const old=this.db.prepare('SELECT id FROM usage_samples WHERE stream=? AND offset=?').get(stream,event.evidence.lineOffset);
    if(old){this.db.prepare('UPDATE usage_streams SET ambiguous=1 WHERE stream=?').run(stream);return;}
    const context=session.context?.model;
    const row:UsageLedgerRow={id,stream,sessionId:session.id,projectId:session.projectId,provider:'codex',occurredAt:event.occurredAt,observedAt:event.observedAt,offset:event.evidence.lineOffset,tokens,
      ...(text(session.parentSessionId)?{parentSessionId:session.parentSessionId}:{}),...(text(event.turnId)?{turnId:event.turnId}:{}),
      ...(context&&text(context.value,200)&&ledgerTime(context.occurredAt)&&context.occurredAt<=event.occurredAt?{contextModel:context.value}:{})};
    this.db.prepare('INSERT OR IGNORE INTO usage_streams(stream) VALUES(?)').run(stream);
    this.db.prepare('INSERT INTO usage_samples VALUES(?,?,?,?,?,?,?)').run(id,stream,row.offset,row.occurredAt,row.projectId,row.sessionId,JSON.stringify(row));
  }
  read(value:unknown,allowedProjects:readonly string[]){
    this.prepare();
    const query=parseUsageLedgerQuery(value);
    if(allowedProjects.length>200||query.projectId&&!allowedProjects.includes(query.projectId))throw Error('현재 등록 프로젝트의 사용량만 조회할 수 있습니다.');
    const params:(string|number)[]=[query.from,query.until],conditions=['u.occurred_at>=?','u.occurred_at<?'];
    if(query.projectId){conditions.push('u.project_id=?');params.push(query.projectId);}else {conditions.push(`u.project_id IN (${allowedProjects.map(()=>'?').join(',')||'NULL'})`);params.push(...allowedProjects);}
    if(query.sessionId){conditions.push('u.session_id=?');params.push(query.sessionId);}params.push(USAGE_QUERY_LIMIT+1);
    const rows=this.db.prepare(`SELECT u.data,s.ambiguous,(SELECT p.data FROM usage_samples p WHERE p.stream=u.stream AND p.offset<u.offset ORDER BY p.offset DESC LIMIT 1) AS previous FROM usage_samples u JOIN usage_streams s ON s.stream=u.stream WHERE ${conditions.join(' AND ')} ORDER BY u.occurred_at,u.id LIMIT ?`).all(...params) as {data:string;previous?:string;ambiguous:number}[];
    const intervals=rows.slice(0,USAGE_QUERY_LIMIT).map(r=>({row:JSON.parse(r.data) as UsageLedgerRow,...(r.previous?{previous:JSON.parse(r.previous) as UsageLedgerRow}:{})}));
    // Independent files can contain overlapping copies of the same session counters.
    // Refuse all cross-stream intersections rather than counting both or guessing a winner.
    const ranges=intervals.filter(i=>i.previous).map(i=>({item:i,start:i.previous!.occurredAt,end:i.row.occurredAt,owner:JSON.stringify([i.row.projectId,i.row.sessionId])})).sort((a,b)=>a.owner.localeCompare(b.owner)||a.start.localeCompare(b.start));
    const ambiguous=new Set<UsageLedgerRow>(intervals.filter((_,index)=>rows[index].ambiguous).map(i=>i.row));let active:typeof ranges=[];let comparisons=0,budgetHit=false;
    for(const range of ranges){active=active.filter(a=>a.owner===range.owner&&a.end>range.start);for(const a of active){if(++comparisons>100000){budgetHit=true;break;}if(a.item.row.stream!==range.item.row.stream&&range.end>a.start){ambiguous.add(a.item.row);ambiguous.add(range.item.row);}}if(budgetHit)break;active.push(range);}
    if(budgetHit)for(const i of intervals)delete i.previous;else for(const i of intervals)if(ambiguous.has(i.row))delete i.previous;
    const report=summarizeUsageLedger(intervals,query,rows.length>USAGE_QUERY_LIMIT||budgetHit,!!this.db.prepare('SELECT limited FROM usage_ledger_state WHERE id=1').get()!.limited);
    if(query.efficiency)report.efficiency=readUsageEfficiency(this.db,query,allowedProjects);
    return report;
  }
}
