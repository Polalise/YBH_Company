import type {DatabaseSync} from 'node:sqlite';
/** One small persisted marker, changed in the same transaction as managed event writes. */
export function prepareHistoryRevision(db:DatabaseSync){
 // Reopening an installed database must not acquire a write lock. In particular,
 // INSERT OR IGNORE still writes even when the singleton already exists.
 const objects=db.prepare("SELECT name,type,tbl_name FROM sqlite_master WHERE name IN ('office_history_revision','office_history_revision_update','office_history_revision_delete','office_history_revision_conflict','office_history_revision_insert')").all();
 if(objects.some(r=>r.name==='office_history_revision'&&r.type==='table')&&['update','delete','conflict','insert'].every(kind=>objects.some(r=>r.name==='office_history_revision_'+kind&&r.type==='trigger'&&r.tbl_name==='events'))&&db.prepare('SELECT 1 FROM office_history_revision WHERE id=1').get())return;
 db.exec('SAVEPOINT office_history_revision_install');try{db.exec(`
 CREATE TABLE IF NOT EXISTS office_history_revision(id INTEGER PRIMARY KEY CHECK(id=1),token TEXT NOT NULL,max_seq INTEGER NOT NULL);
 INSERT OR IGNORE INTO office_history_revision(id,token,max_seq) SELECT 1,lower(hex(randomblob(16))),coalesce(max(seq),0) FROM events;
 CREATE TRIGGER IF NOT EXISTS office_history_revision_update AFTER UPDATE ON events BEGIN UPDATE office_history_revision SET token=lower(hex(randomblob(16))),max_seq=max(max_seq,NEW.seq) WHERE id=1; END;
 CREATE TRIGGER IF NOT EXISTS office_history_revision_delete AFTER DELETE ON events BEGIN UPDATE office_history_revision SET token=lower(hex(randomblob(16))) WHERE id=1; END;
 CREATE TRIGGER IF NOT EXISTS office_history_revision_conflict BEFORE INSERT ON events WHEN EXISTS(SELECT 1 FROM events WHERE event_key=NEW.event_key) BEGIN UPDATE office_history_revision SET token=lower(hex(randomblob(16))) WHERE id=1; END;
 CREATE TRIGGER IF NOT EXISTS office_history_revision_insert AFTER INSERT ON events BEGIN UPDATE office_history_revision SET token=CASE WHEN NEW.seq<=max_seq THEN lower(hex(randomblob(16))) ELSE token END,max_seq=max(max_seq,NEW.seq) WHERE id=1; END;
 `);db.exec('RELEASE office_history_revision_install');}catch(error){if(db.isTransaction){try{db.exec('ROLLBACK TO office_history_revision_install; RELEASE office_history_revision_install');}catch{}}throw error;}
}
export function historyRevisionToken(db:DatabaseSync):string{
 const row=db.prepare('SELECT token,max_seq FROM office_history_revision WHERE id=1').get();
 if(typeof row?.token!=='string'||!/^[a-f0-9]{32}$/.test(row.token)||!Number.isSafeInteger(row.max_seq)||Number(row.max_seq)<0)throw Error('History revision unavailable');return row.token;
}
