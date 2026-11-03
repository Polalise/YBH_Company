import {DatabaseSync} from 'node:sqlite';
import {REPLAY_RECORD_LIMIT,ReplayError,validReplayScope,type ReplayScope,type ReplayRow} from './recorded-replay.ts';
export const REPLAY_ROW_BYTES=64*1024,REPLAY_TOTAL_BYTES=4*1024*1024;
/** Explicit caller-selected local file only. Do not use Store: its constructor may migrate/write. */
export function readReplayRows(file:string,scope:ReplayScope):ReplayRow[]{
 if(typeof file!=='string'||!file||file===':memory:'||!validReplayScope(scope))throw new ReplayError();
 let db:DatabaseSync|undefined;try{db=new DatabaseSync(file,{readOnly:true,timeout:1000});db.exec('BEGIN');
  const raw=db.prepare("SELECT seq,session_id,length(CAST(data AS BLOB)) AS bytes,CASE WHEN length(CAST(data AS BLOB))<=? THEN data ELSE NULL END AS data FROM events INDEXED BY events_session WHERE session_id=? AND seq>=? AND seq<=? ORDER BY seq LIMIT ?").all(REPLAY_ROW_BYTES,scope.sessionId,scope.fromSeq,scope.throughSeq,REPLAY_RECORD_LIMIT+1) as {seq:number;session_id:string;bytes:number;data:string|null}[];
  if(!raw.length||raw.length>REPLAY_RECORD_LIMIT||raw.some(r=>!Number.isSafeInteger(r.bytes)||r.bytes<2||r.bytes>REPLAY_ROW_BYTES||typeof r.data!=='string')||raw.reduce((n,r)=>n+r.bytes,0)>REPLAY_TOTAL_BYTES)throw new ReplayError();
  // Validate every row in the scoped session interval; never skip a different project or corrupt row.
  const rows=raw.map(r=>({seq:r.seq,event:JSON.parse(r.data!)}));db.exec('COMMIT');return rows;
 }catch{throw new ReplayError();}finally{db?.close();}
}
