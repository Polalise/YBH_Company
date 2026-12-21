import {closeSync,fsyncSync,linkSync,openSync,rmSync,statSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

// Runs in its own process: DatabaseSync work cannot yield, and a child can be killed while SQLite is inside native code.
// Only fixed codes and numbers cross this boundary, never paths, SQL or exception text.
const elapsed=startedAt=>Math.round(performance.now()-startedAt);
const primary=error=>Number.isInteger(error?.errcode)?error.errcode&255:undefined;
const isCorruption=error=>[11,26].includes(primary(error)); // SQLITE_CORRUPT, SQLITE_NOTADB
function issueOf(error){
  const sqlite=primary(error),code=error?.code;
  if(sqlite===13||code==='ENOSPC')return 'backup-disk-full';
  if([3,8,14,23].includes(sqlite)||code==='EACCES'||code==='EPERM'||code==='EROFS')return 'backup-permission';
  if([5,6].includes(sqlite)||code==='EBUSY')return 'backup-busy';
  return 'backup-failed';
}
function quickCheck(db){
  // Limits the rows only; a damaged database can report thousands of them.
  const rows=db.prepare('PRAGMA quick_check(10)').all();
  return rows.length===1&&rows[0].quick_check==='ok';
}
function verify(file){
  const db=new DatabaseSync(file,{readOnly:true});
  try{
    if(!quickCheck(db))throw new Error('Backup failed its integrity check');
    if(!db.prepare('SELECT count(*) AS n FROM sqlite_master').get().n)throw new Error('Backup has no schema');
  }finally{db.close();}
}
function flush(file){const handle=openSync(file,'r+');try{fsyncSync(handle);}finally{closeSync(handle);}}
function publish(tmp,stem,firstSuffix){
  // A hard link publishes the verified file atomically and cannot replace an existing generation.
  for(let suffix=firstSuffix;;suffix++){
    try{
      linkSync(tmp,`${stem}${suffix?`-${suffix}`:''}.sqlite`);
      return suffix;
    }catch(error){
      if(error?.code!=='EEXIST')throw error;
    }
  }
}
function backup(db,{tmp,finalStem,suffix:firstSuffix}){
  try{
    const vacuumAt=performance.now();
    try{db.prepare('VACUUM INTO ?').run(tmp);}catch(error){error.stage='vacuum';throw error;}
    const vacuumMs=elapsed(vacuumAt),verifyAt=performance.now();
    verify(tmp);flush(tmp);
    const bytes=statSync(tmp).size;
    const suffix=publish(tmp,finalStem,firstSuffix);
    return {ok:true,vacuumMs,verifyMs:elapsed(verifyAt),bytes,suffix};
  }finally{
    try{rmSync(tmp,{force:true});}catch{/* The next run removes a leftover temporary file. */}
  }
}
function run({file,busyTimeout,backup:target}){
  const checkAt=performance.now();
  let db;
  try{
    db=new DatabaseSync(file,{readOnly:true,timeout:busyTimeout});
    if(!quickCheck(db))return {integrity:'corrupt',checkMs:elapsed(checkAt)};
  }catch(error){
    return {integrity:isCorruption(error)?'corrupt':'unavailable',checkMs:elapsed(checkAt),issue:issueOf(error)};
  }
  try{
    const checkMs=elapsed(checkAt);
    if(!target)return {integrity:'ok',checkMs};
    try{return {integrity:'ok',checkMs,backup:backup(db,target)};}
    catch(error){
      // quick_check skips some index checks; VACUUM reading damaged pages still means the source is damaged.
      return isCorruption(error)&&error.stage==='vacuum'?{integrity:'corrupt',checkMs}:{integrity:'ok',checkMs,issue:issueOf(error)};
    }
  }finally{db.close();}
}
process.once('message',request=>{
  let result;
  try{result=run(request);}catch{result={integrity:'unavailable',issue:'backup-failed'};}
  process.send(result,()=>process.disconnect());
});
