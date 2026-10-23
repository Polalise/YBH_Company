import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Observation,Session,OfficeBoard } from '../shared/contracts.ts';
export class Store {
  db:DatabaseSync;
  constructor(file:string){if(file!==':memory:')mkdirSync(dirname(file),{recursive:true});this.db=new DatabaseSync(file);this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT UNIQUE NOT NULL, session_id TEXT NOT NULL, data TEXT NOT NULL); CREATE INDEX IF NOT EXISTS events_session ON events(session_id,seq); CREATE TABLE IF NOT EXISTS office_board(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);');}
  sessions():Session[]{return (this.db.prepare('SELECT data FROM sessions').all() as {data:string}[]).map(r=>JSON.parse(r.data));}
  // Work sessions are rebuilt from the desktop catalog on every discovery and are never stored; this removes rows older builds left behind.
  // Matches the exact case-sensitive "work:" prefix only (no LIKE wildcards or case folding), so no other session row is touched.
  purgeWorkSessions():number{return Number(this.db.prepare("DELETE FROM sessions WHERE substr(id,1,5)='work:'").run().changes);}
  save(session:Session){this.db.prepare('INSERT INTO sessions(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(session.id,JSON.stringify(session));}
  append(event:Observation,session:Session):number|undefined{this.db.exec('BEGIN');try{const r=this.db.prepare('INSERT OR IGNORE INTO events(event_key,session_id,data) VALUES(?,?,?)').run(event.key,event.sessionId,JSON.stringify(event));if(!r.changes){
      const old=this.db.prepare('SELECT seq,data FROM events WHERE event_key=?').get(event.key) as {seq:number;data:string};const previous=JSON.parse(old.data) as Observation;
      const meaning=(e:Observation)=>JSON.stringify([e.kind,e.activity,e.outcome,e.tool,e.toolId,e.detail]);
      if(meaning(previous)!==meaning(event)){this.db.prepare('UPDATE events SET data=? WHERE event_key=?').run(JSON.stringify({...event,observedAt:previous.observedAt,evidence:{...event.evidence,historical:previous.evidence.historical}}),event.key);this.save(session);this.db.exec('COMMIT');return old.seq;}
      this.db.exec('COMMIT');return;
    }this.save(session);this.db.exec('COMMIT');return Number(r.lastInsertRowid);}catch(e){this.db.exec('ROLLBACK');throw e;}}
  recent(limit=160):(Observation&{seq:number})[]{return (this.db.prepare('SELECT seq,data FROM events ORDER BY seq DESC LIMIT ?').all(limit) as {seq:number;data:string}[]).reverse().map(r=>({...JSON.parse(r.data),seq:r.seq}));}
  forSessions(ids:string[],limit=35):(Observation&{seq:number})[]{const query=this.db.prepare('SELECT seq,data FROM events WHERE session_id=? ORDER BY seq DESC LIMIT ?');return ids.flatMap(id=>(query.all(id,limit) as {seq:number;data:string}[]).map(r=>({...JSON.parse(r.data),seq:r.seq}))).sort((a,b)=>a.seq-b.seq);}
  after(seq:number,limit=1000):(Observation&{seq:number})[]{return (this.db.prepare('SELECT seq,data FROM events WHERE seq>? ORDER BY seq LIMIT ?').all(seq,limit) as {seq:number;data:string}[]).map(r=>({...JSON.parse(r.data),seq:r.seq}));}
  get seq(){return Number(this.db.prepare('SELECT coalesce(max(seq),0) AS seq FROM events').get()?.seq||0);}
  board():OfficeBoard{const row=this.db.prepare('SELECT data FROM office_board WHERE id=1').get() as {data:string}|undefined;return row?JSON.parse(row.data):{tasks:[],collaborations:[],revision:0};}
  saveBoard(board:OfficeBoard){this.db.prepare('INSERT INTO office_board(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(JSON.stringify(board));}
  close(){this.db.close();}
}
