import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { runMaintenance } from '../server/maintenance.ts';
import { Store,WORK_PURGE_VERSION } from '../server/store.ts';
const version=(db:DatabaseSync)=>(db.prepare('PRAGMA user_version').get() as {user_version:number}).user_version;

test('maintenance stops at the first unfinished step and resumes only pending steps in order',()=>{
  const db=new DatabaseSync(':memory:');try{
    const calls:number[]=[];let finish=false;
    const steps=[{version:1,run:()=>{calls.push(1);return true;}},{version:2,run:()=>{calls.push(2);return finish;}},{version:3,run:()=>{calls.push(3);return true;}}];
    assert.equal(runMaintenance(db,steps),false);assert.deepEqual(calls,[1,2]);assert.equal(version(db),1);
    finish=true;assert.equal(runMaintenance(db,steps),true);assert.deepEqual(calls,[1,2,2,3]);assert.equal(version(db),3);
    runMaintenance(db,steps);assert.deepEqual(calls,[1,2,2,3]);
    db.exec('PRAGMA user_version=9');runMaintenance(db,steps);assert.equal(version(db),9);
  }finally{db.close();}
});
test('maintenance does not advance on exceptions and rejects unordered versions before running anything',()=>{
  const db=new DatabaseSync(':memory:');try{
    let later=false;
    assert.throws(()=>runMaintenance(db,[{version:1,run:()=>{throw new Error('full');}},{version:2,run:()=>{later=true;return true;}}]),/full/);assert.equal(later,false);assert.equal(version(db),0);
    assert.throws(()=>runMaintenance(db,[{version:2,run:()=>true},{version:1,run:()=>true}]),/increasing/);assert.equal(version(db),0);
    const store=new Store(':memory:');try{assert.equal(version(store.db),WORK_PURGE_VERSION);assert.equal(store.purgeWorkSessions(),undefined);}finally{store.close();}
  }finally{db.close();}
});
