// Revision trigger helper reused from PR335 a65dbc051911e01cc956c01133ad56dd1787d3b9.
import {prepareHistoryRevision,historyRevisionToken} from "./history-revision.ts";
import {randomUUID} from 'node:crypto';
import type {Directory} from '../shared/directory.ts';
import {EMPTY_DIRECTORY} from '../shared/directory.ts';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Observation,Session,OfficeBoard } from '../shared/contracts.ts';
import { runMaintenance } from './maintenance.ts';
import {UsageLedger} from './usage-ledger.ts';
import {fileWorkBinding,verifyObservedFileBinding} from './file-work.ts';
// PRAGMA user_version counts the one-time maintenance steps a database file has been through. It only ever moves up:
// a later step must use a higher number and run only below it.
export const WORK_PURGE_VERSION=1;
export const SQLITE_BUSY_TIMEOUT_MS=1000;
// Storage-level optimistic conflict; the board boundary maps this to its existing 409.
export class BoardRevisionConflict extends Error {}
const eventMeaning=(e:Observation)=>JSON.stringify([e.kind,e.activity,e.outcome,e.tool,e.toolId,e.detail,e.progress,e.evidence.occurredAtSource]);
const userVersion=(db:DatabaseSync)=>Number((db.prepare('PRAGMA user_version').get() as {user_version:number}).user_version);
const optionalSetupBusy=(error:unknown)=>{const e=error as {errcode?:number;code?:string};return [5,6].includes(e?.errcode||0)||['SQLITE_BUSY','SQLITE_LOCKED'].includes(e?.code||'');};
export class Store {
  db:DatabaseSync;
  usageLedger:UsageLedger;
  private directoryCache?:Directory;private directoryVersion?:number;private directoryReady=false;private directoryRetryAt=0;
  private boardCache?:OfficeBoard;private boardDataVersion?:number;
  constructor(file:string){if(file!==':memory:')mkdirSync(dirname(file),{recursive:true});this.db=new DatabaseSync(file,{timeout:SQLITE_BUSY_TIMEOUT_MS});
    try{
    // A database without tables is new: no older build wrote to it, so every one-time step is already satisfied.
    const fresh=!(this.db.prepare('SELECT count(*) AS n FROM sqlite_master').get() as {n:number}).n;
    this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT UNIQUE NOT NULL, session_id TEXT NOT NULL, data TEXT NOT NULL); CREATE INDEX IF NOT EXISTS events_session ON events(session_id,seq); CREATE INDEX IF NOT EXISTS events_progress ON events(session_id,seq) WHERE json_extract(data,\'$.kind\')=\'agent.progress\'; CREATE TABLE IF NOT EXISTS office_board(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);');
    this.usageLedger=new UsageLedger(this.db);
    this.prepareDirectory();
    try{prepareHistoryRevision(this.db);}catch(error){if(!optionalSetupBusy(error))throw error;}
    const latest=this.maintenanceSteps(()=>{},()=>{}).at(-1)?.version||0;
    this.db.exec("CREATE INDEX IF NOT EXISTS events_history_time ON events(json_extract(data,'$.occurredAt') DESC,seq DESC)");
    // A project filter must bound its own candidate window, not spend it on other projects.
    this.db.exec("CREATE INDEX IF NOT EXISTS events_history_project_time ON events(json_extract(data,'$.projectId'),json_extract(data,'$.occurredAt') DESC,seq DESC)");
    // Exact-session queries need their own candidate window, including when project is 'all'.
    this.db.exec("CREATE INDEX IF NOT EXISTS events_history_session_time ON events(session_id,json_extract(data,'$.occurredAt') DESC,seq DESC)");
    this.db.exec("CREATE INDEX IF NOT EXISTS events_history_project_session_time ON events(json_extract(data,'$.projectId'),session_id,json_extract(data,'$.occurredAt') DESC,seq DESC)");
    if(fresh&&userVersion(this.db)<latest)this.db.exec(`PRAGMA user_version=${latest}`);
    }catch(error){try{this.db.close();}catch{}throw error;}}
  sessions():Session[]{return (this.db.prepare('SELECT data FROM sessions').all() as {data:string}[]).map(r=>JSON.parse(r.data));}
  // Remove rows on every start, including those a rolled-back build wrote after maintenance was marked complete.
  // DELETE alone leaves the old bytes in free pages and in the WAL, so the file is rebuilt (VACUUM, outside any transaction) and the WAL truncated.
  // Keyed on user_version rather than on finding rows, so it still runs once on a file whose rows are already gone.
  // The DELETE matches the exact case-sensitive "work:" prefix only (no LIKE wildcards or case folding); no other row is touched.
  // Rebuild only for pending maintenance or newly found rows; clean starts perform no writes.
  purgeWorkSessions(log:(line:string)=>void=console.log):number|undefined{
    let deleted:number|undefined;
    const report=(count:number)=>{deleted=count;};
    // Rollback cleanup remains a prerequisite even when a newer build already advanced user_version.
    if(userVersion(this.db)>=WORK_PURGE_VERSION&&!this.cleanupWorkSessions(log,report))return deleted;
    runMaintenance(this.db,this.maintenanceSteps(log,report));
    return deleted;
  }
  private maintenanceSteps(log:(line:string)=>void,report:(count:number)=>void){
    return [{version:WORK_PURGE_VERSION,run:()=>this.cleanupWorkSessions(log,report)}];
  }
  private cleanupWorkSessions(log:(line:string)=>void,report:(count:number)=>void):boolean{
    const version=userVersion(this.db);
    const pendingTable=this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='office_maintenance_pending'").get();
    const pending=pendingTable&&this.db.prepare('SELECT 1 FROM office_maintenance_pending WHERE step=?').get(WORK_PURGE_VERSION);
    if(version>=WORK_PURGE_VERSION&&!pending&&!this.db.prepare("SELECT 1 FROM sessions WHERE substr(id,1,5)='work:' LIMIT 1").get())return true;
    const started=Date.now();log(`[office] Work session cleanup started (database maintenance ${WORK_PURGE_VERSION})`);
    // Persist pending work before deleting any rows. A rollback can introduce Work rows even at a newer user_version;
    // if VACUUM/checkpoint then fails, row presence and user_version alone cannot tell us to retry byte cleanup.
    this.db.exec('CREATE TABLE IF NOT EXISTS office_maintenance_pending(step INTEGER PRIMARY KEY)');
    this.db.prepare('INSERT OR IGNORE INTO office_maintenance_pending(step) VALUES(?)').run(WORK_PURGE_VERSION);
    const deleted=Number(this.db.prepare("DELETE FROM sessions WHERE substr(id,1,5)='work:'").run().changes);report(deleted);
    this.db.exec('VACUUM');
    const checkpoint=this.db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get() as {busy:number};
    // Another open connection can keep old WAL frames alive; leave the step unmarked so the next start retries it.
    if(checkpoint.busy){log(`[office] Work session cleanup incomplete: removed ${deleted} row(s) in ${Date.now()-started} ms, WAL still in use; retrying at next start`);return false;}
    this.db.prepare('DELETE FROM office_maintenance_pending WHERE step=?').run(WORK_PURGE_VERSION);
    log(`[office] Work session cleanup done: removed ${deleted} row(s) in ${Date.now()-started} ms`);
    return true;
  }
  save(session:Session){this.db.prepare('INSERT INTO sessions(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(session.id,JSON.stringify(session));}
  append(event:Observation,session:Session,restoreProjection=false,usageSource?:{pathKey:string;generation:string}):number|undefined{
    // Usage metadata never grows the activity event stream. Save the latest
    // projection and bounded counter ledger atomically; a failed save rewinds.
    if(event.kind==='usage.observed'||event.kind==='quota.exceeded'){
      this.db.exec('BEGIN');try{if(event.kind==='usage.observed')this.usageLedger.record(event,session,usageSource);this.save(session);this.db.exec('COMMIT');return this.seq;}catch(e){if(this.db.isTransaction)this.db.exec('ROLLBACK');throw e;}
    }
    // An old locked database can start observation, but activity writes must
    // install revision triggers before changing any queryable event evidence.
    prepareHistoryRevision(this.db);
    // INSERT OR IGNORE still writes sqlite_sequence for a duplicate. Ordinary
    // unchanged evidence needs no write; explicit projection replay still does.
    const find=()=>{const row=this.db.prepare('SELECT data FROM events WHERE event_key=?').get(event.key) as {data:string}|undefined;return row?JSON.parse(row.data) as Observation:undefined;};let previous=find();
    // A path/inode/offset can be reused by a different session with identical
    // physical records. Keep existing keys stable; namespace only a collision.
    if(previous&&previous.sessionId!==event.sessionId){
      const renamed={...event,key:createHash('sha256').update(JSON.stringify([event.key,event.sessionId])).digest('hex')};
      const proof=event.fileWork;
      if(proof?.schema==='ybh-file-work/v2'){
        // Only rebind a verified receipt. Invalid input must stay rejected even if it claims the final key.
        renamed.fileWork={...proof,eventBinding:verifyObservedFileBinding(event)?fileWorkBinding(renamed,proof):''};
      }
      event=renamed;previous=find();
    }
    if(previous&&previous.sessionId!==event.sessionId)throw new Error('Event key ownership conflict');
    if(!restoreProjection&&previous&&eventMeaning(previous)===eventMeaning(event))return;
    this.db.exec('BEGIN');try{const r=this.db.prepare('INSERT OR IGNORE INTO events(event_key,session_id,data) VALUES(?,?,?)').run(event.key,event.sessionId,JSON.stringify(event));if(!r.changes){
      const old=this.db.prepare('SELECT seq,data FROM events WHERE event_key=?').get(event.key) as {seq:number;data:string};const previous=JSON.parse(old.data) as Observation;
      // Another writer may have inserted after the preflight. Roll back rather
      // than assigning its evidence to this session; retry resolves the key.
      if(previous.sessionId!==event.sessionId)throw new Error('Event key ownership changed; retry required');
      if(eventMeaning(previous)!==eventMeaning(event)){
        // A later read cannot supply or replace the first receipt's collection generation.
        const updated={...event,sourceStreamId:previous.sourceStreamId,projectId:previous.projectId,observedAt:previous.observedAt,evidence:{...event.evidence,historical:previous.evidence.historical}};
        // Reclassification cannot supply or replace a receipt-time repository binding.
        if(previous.fileWork?.schema==='ybh-file-work/v2'||event.fileWork?.schema==='ybh-file-work/v2')updated.fileWork=previous.fileWork;
        if(event.evidence.occurredAtSource==='observed')updated.occurredAt=previous.occurredAt;
        this.db.prepare('UPDATE events SET data=? WHERE event_key=?').run(JSON.stringify(updated),event.key);
        this.save(session);this.db.exec('COMMIT');return old.seq;
      }
      // A replaced/truncated source must rebuild state even when its evidence is
      // already stored. Keep the original row, seq and observation provenance.
      if(restoreProjection){this.save(session);this.db.exec('COMMIT');return old.seq;}
      this.db.exec('COMMIT');return;
    }this.save(session);this.db.exec('COMMIT');return Number(r.lastInsertRowid);}catch(e){
      // SQLITE_FULL can automatically roll back the transaction. A second ROLLBACK
      // would mask the original storage error and its retry classification.
      if(this.db.isTransaction)this.db.exec('ROLLBACK');throw e;}}
  recent(limit=160):(Observation&{seq:number})[]{return (this.db.prepare('SELECT seq,data FROM events ORDER BY seq DESC LIMIT ?').all(limit) as {seq:number;data:string}[]).reverse().map(r=>({...JSON.parse(r.data),seq:r.seq}));}
  forSessions(ids:string[],limit=35):(Observation&{seq:number})[]{const query=this.db.prepare("SELECT seq,data FROM events WHERE session_id=? AND json_extract(data,'$.kind') NOT IN ('agent.progress','usage.observed','quota.exceeded') ORDER BY seq DESC LIMIT ?");const progress=this.db.prepare("SELECT seq,data FROM events WHERE session_id=? AND json_extract(data,'$.kind')='agent.progress' ORDER BY seq DESC LIMIT 10");return ids.flatMap(id=>([...query.all(id,limit),...progress.all(id)] as {seq:number;data:string}[]).map(r=>({...JSON.parse(r.data),seq:r.seq}))).sort((a,b)=>a.seq-b.seq);}
  after(seq:number,limit=1000):(Observation&{seq:number})[]{return (this.db.prepare('SELECT seq,data FROM events WHERE seq>? ORDER BY seq LIMIT ?').all(seq,limit) as {seq:number;data:string}[]).map(r=>({...JSON.parse(r.data),seq:r.seq}));}
  get seq(){return Number(this.db.prepare('SELECT coalesce(max(seq),0) AS seq FROM events').get()?.seq||0);}
  historyVersion(){prepareHistoryRevision(this.db);return createHash('sha256').update(historyRevisionToken(this.db)).digest('hex');}
  observedHistoryVersion(){try{return this.historyVersion();}catch(error){if(optionalSetupBusy(error))return undefined;throw error;}}
  board():OfficeBoard{
    const version=Number(this.db.prepare('PRAGMA data_version').get()?.data_version);
    if(!this.boardCache||this.boardDataVersion!==version){const row=this.db.prepare('SELECT data FROM office_board WHERE id=1').get() as {data:string}|undefined;this.boardCache=row?JSON.parse(row.data):{tasks:[],collaborations:[],revision:0};this.boardDataVersion=version;}
    // Editors mutate their copy; refused writes cannot corrupt the shared snapshot cache.
    return structuredClone(this.boardCache!);
  }
  saveBoard(board:OfficeBoard,expectedRevision?:number){
    const data=JSON.stringify(board);
    if(expectedRevision===undefined){this.db.prepare('INSERT INTO office_board(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(data);}
    else{
      if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!Number.isSafeInteger(board.revision)||board.revision!==expectedRevision+1)throw new BoardRevisionConflict();
      // Check the stored revision in the same SQLite write. A missing row can
      // initialize only revision zero; an obsolete editor cannot resurrect it.
      const result=this.db.prepare("INSERT INTO office_board(id,data) SELECT 1,? WHERE ?=0 OR EXISTS(SELECT 1 FROM office_board WHERE id=1) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE json_extract(office_board.data,'$.revision')=?").run(data,expectedRevision,expectedRevision);
      if(!result.changes){this.boardCache=undefined;this.boardDataVersion=undefined;throw new BoardRevisionConflict();}
    }
    this.boardCache=undefined;this.boardDataVersion=undefined;
  }
  private prepareDirectory(){if(this.directoryReady)return true;if(Date.now()<this.directoryRetryAt)return false;try{
    this.db.exec('CREATE TABLE IF NOT EXISTS office_directory(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL)');
    if(!this.db.prepare('SELECT 1 FROM office_directory WHERE id=1').get())this.db.prepare('INSERT OR IGNORE INTO office_directory(id,data) VALUES(1,?)').run(JSON.stringify({generation:randomUUID(),revision:0,employees:[],links:[],notes:[]}));
    this.directoryReady=true;return true;
  }catch(error){if(![5,6].includes(Number((error as {errcode?:number}).errcode)&255))throw error;this.directoryRetryAt=Date.now()+5000;return false;}}
  directory():Directory{if(!this.prepareDirectory())return structuredClone(EMPTY_DIRECTORY);const version=Number(this.db.prepare('PRAGMA data_version').get()?.data_version);if(!this.directoryCache||version!==this.directoryVersion){this.directoryCache=JSON.parse((this.db.prepare('SELECT data FROM office_directory WHERE id=1').get() as {data:string}).data);this.directoryVersion=version;}return structuredClone(this.directoryCache!);}
  reportStyleEmployees(employeeId?:string):import('../shared/execution.ts').ReportStyleEmployee[]{
    if(!this.prepareDirectory())return [];
    // Project identifiers and versions without loading notes or profile text.
    const rows=this.db.prepare(`SELECT json_extract(employee.value, '$.id') AS id,
      json_extract(employee.value, '$.name') AS name,
      json_extract(employee.value, '$.profile.version') AS profileVersion
      FROM office_directory, json_each(office_directory.data, '$.employees') AS employee
      WHERE (? IS NULL OR json_extract(employee.value, '$.id') = ?)
        AND json_type(employee.value, '$.profile.version') = 'integer'
        AND profileVersion BETWEEN 1 AND 2147483647`).all(employeeId??null,employeeId??null);
    return rows.flatMap(({id,name,profileVersion})=>typeof id==='string'&&typeof name==='string'&&typeof profileVersion==='number'? [{id,name,profileVersion}]:[]);
  }
  saveDirectory(value:Directory){this.db.prepare('UPDATE office_directory SET data=? WHERE id=1').run(JSON.stringify(value));this.directoryCache=undefined;this.directoryVersion=undefined;}
  close(){this.db.close();}
}
