import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,openSync,closeSync,readdirSync,renameSync,rmSync,statSync,writeFileSync,writeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {after,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {backupSettings} from '../server/config.ts';
import {backupPatterns,DbBackupManager,DEFAULT_BACKUP_SETTINGS} from '../server/db-backup.ts';
import {observerHealth,publicStorageState} from '../shared/observer-health.mjs';
import {storageNotice} from '../src/observer-health-view.ts';
import {MobileStorageNotice} from '../src/mobile/MobileStorageNotice.tsx';

const roots:string[]=[];
after(()=>{for(const root of roots)rmSync(root,{recursive:true,force:true});});
const HOUR=60*60*1000,DAY=24*HOUR;
function database(){
  const root=mkdtempSync(join(tmpdir(),'office-backup-'));roots.push(root);
  const file=join(root,'office.sqlite'),db=new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL;CREATE TABLE sessions(id TEXT PRIMARY KEY,data TEXT NOT NULL)');
  const insert=db.prepare('INSERT INTO sessions VALUES(?,?)');
  for(let i=0;i<500;i++)insert.run(`s${i}`,'x'.repeat(200));
  db.close();
  return {root,file,backups:join(root,'backups')};
}
const manager=(file:string,at:Date,overrides:Partial<ConstructorParameters<typeof DbBackupManager>[0]>={})=>new DbBackupManager({file,settings:{enabled:true,intervalMs:DAY,keep:3},now:()=>at,log:()=>{},...overrides});
const generations=(dir:string)=>existsSync(dir)?readdirSync(dir).filter(name=>backupPatterns('office.sqlite').generation.test(name)).sort():[];
const count=(file:string)=>{const db=new DatabaseSync(file,{readOnly:true});try{return (db.prepare('SELECT count(*) AS n FROM sessions').get() as {n:number}).n;}finally{db.close();}};
// Damages table pages but leaves the header readable, so the database still opens.
function corrupt(file:string){
  const handle=openSync(file,'r+');
  try{writeSync(handle,Buffer.alloc(statSync(file).size-8192,0xAB),0,undefined,8192);}finally{closeSync(handle);}
  for(const side of ['-wal','-shm'])rmSync(file+side,{force:true});
}

test('creates a verified backup that opens with the same data and leaves no temporary file',async()=>{
  const {file,backups}=database();
  const state=await manager(file,new Date('2026-11-05T01:02:03.004Z')).runOnce();
  assert.deepEqual(readdirSync(backups),['office-20261105T010203004Z.sqlite']);
  assert.equal(count(join(backups,'office-20261105T010203004Z.sqlite')),500);
  assert.equal(state.integrity,'ok');assert.equal(state.backup,'ok');assert.deepEqual(state.issues,[]);assert.equal(state.generations,1);
  assert.equal(state.lastBackupAt,'2026-11-05T01:02:03.004Z');assert.ok(Number.isSafeInteger(state.lastBackupDurationMs));
});

test('backs up while another connection holds the file open and includes committed WAL pages',async()=>{
  const {file,backups}=database(),writer=new DatabaseSync(file);
  try{
    writer.exec("INSERT INTO sessions VALUES('live','wal-only')");
    await manager(file,new Date('2026-11-05T00:00:00.000Z')).runOnce();
    assert.equal(count(join(backups,generations(backups)[0])),501);
    writer.exec("INSERT INTO sessions VALUES('later','ok')"); // The backup held no lock behind it.
  }finally{writer.close();}
});

test('rotates oldest first and never deletes files outside the generation pattern',async()=>{
  const {file,backups}=database();mkdirSync(backups);
  const foreign=['office-manual.sqlite','office-20260101.sqlite','other-20200101T000000000Z.sqlite','office-20200101T000000000Z.sqlite.bak','notes.txt'];
  for(const name of foreign)writeFileSync(join(backups,name),'keep');
  mkdirSync(join(backups,'office-20190101T000000000Z.sqlite')); // A directory that merely looks like a generation.
  for(let day=1;day<=5;day++)await manager(file,new Date(`2026-11-0${day}T00:00:00.000Z`)).runOnce();
  assert.deepEqual(generations(backups).filter(name=>statSync(join(backups,name)).isFile()),['office-20261103T000000000Z.sqlite','office-20261104T000000000Z.sqlite','office-20261105T000000000Z.sqlite']);
  for(const name of foreign)assert.ok(existsSync(join(backups,name)),name);
  assert.ok(existsSync(join(backups,'office-20190101T000000000Z.sqlite')));
});

test('restarts within the interval check integrity but do not consume a generation',async()=>{
  const {file,backups}=database();
  await manager(file,new Date('2026-11-05T00:00:00.000Z')).runOnce();
  const state=await manager(file,new Date('2026-11-05T06:00:00.000Z')).runOnce();
  assert.equal(generations(backups).length,1);
  assert.equal(state.integrity,'ok');assert.equal(state.lastCheckAt,'2026-11-05T06:00:00.000Z');
  assert.equal(state.backup,'ok');assert.equal(state.lastBackupAt,'2026-11-05T00:00:00.000Z');assert.equal(state.lastBackupAttemptAt,undefined);
  await manager(file,new Date('2026-11-06T00:00:00.000Z')).runOnce();
  assert.equal(generations(backups).length,2);
});

test('removes temporary leftovers from an interrupted run without treating them as generations',async()=>{
  const {file,backups}=database();mkdirSync(backups);
  const leftovers=['office-20261101T000000000Z.sqlite.tmp','office-20261101T000000000Z.sqlite.tmp-journal'];
  for(const name of leftovers)writeFileSync(join(backups,name),'partial');
  writeFileSync(join(backups,'other-20261101T000000000Z.sqlite.tmp'),'not ours');
  const state=await manager(file,new Date('2026-11-05T00:00:00.000Z')).runOnce();
  for(const name of leftovers)assert.ok(!existsSync(join(backups,name)),name);
  assert.ok(existsSync(join(backups,'other-20261101T000000000Z.sqlite.tmp')));
  assert.equal(state.generations,1);
});

test('a failed backup stays in state, keeps old generations and removes its partial output',async()=>{
  const {file,backups}=database(),at=new Date('2026-11-05T00:00:00.000Z');
  await manager(file,new Date('2026-11-01T00:00:00.000Z')).runOnce();
  mkdirSync(join(backups,'office-20261105T000000000Z.sqlite.tmp')); // VACUUM INTO refuses this existing output path.
  const lines:string[]=[];
  const state=await manager(file,at,{log:line=>lines.push(line)}).runOnce();
  assert.equal(state.backup,'failed');assert.equal(state.integrity,'ok');assert.ok(state.issues.includes('backup-failed'));
  assert.deepEqual(generations(backups),['office-20261101T000000000Z.sqlite']);
  assert.equal(state.lastBackupAt,'2026-11-01T00:00:00.000Z');
  assert.ok(lines.some(line=>line.includes('observation continues')));
});

test('an unusable backup directory does not reject and integrity is still reported',async()=>{
  const {file,root}=database();writeFileSync(join(root,'backups'),'a file, not a directory');
  const state=await manager(file,new Date('2026-11-05T00:00:00.000Z')).runOnce();
  assert.equal(state.integrity,'ok');assert.equal(state.backup,'failed');assert.equal(state.generations,null);
});

test('a worker that cannot run is reported without rejecting, and blocks rotation',async()=>{
  const {file,backups}=database();
  await manager(file,new Date('2026-11-01T00:00:00.000Z')).runOnce();
  const state=await manager(file,new Date('2026-11-09T00:00:00.000Z'),{workerFile:new URL('./fixtures/does-not-exist.mjs',import.meta.url)}).runOnce();
  assert.equal(state.integrity,'unavailable');assert.equal(state.backup,'blocked');
  assert.deepEqual(generations(backups),['office-20261101T000000000Z.sqlite']);
});

test('detected damage blocks new backups and rotation, keeping every good generation',async()=>{
  const {file,backups}=database();
  for(let day=1;day<=3;day++)await manager(file,new Date(`2026-11-0${day}T00:00:00.000Z`)).runOnce();
  const before=generations(backups);corrupt(file);
  const notified:string[]=[];
  const state=await manager(file,new Date('2026-11-09T00:00:00.000Z'),{onState:next=>notified.push(next.integrity)}).runOnce();
  assert.equal(state.integrity,'corrupt');assert.equal(state.backup,'blocked');assert.deepEqual(state.issues,['integrity-corrupt','backup-blocked']);
  assert.deepEqual(generations(backups),before);assert.deepEqual(notified,['corrupt']);
  assert.equal(count(join(backups,before[2])),500);
});

test('a file that is not a database counts as damage, not as a backup candidate',async()=>{
  const {file,backups}=database();
  for(const side of ['-wal','-shm'])rmSync(file+side,{force:true});
  writeFileSync(file,'this is not a sqlite database at all'.repeat(100));
  const state=await manager(file,new Date('2026-11-05T00:00:00.000Z')).runOnce();
  assert.equal(state.integrity,'corrupt');assert.deepEqual(generations(backups),[]);
});

test('disabled settings and in-memory databases do nothing and touch no files',async()=>{
  const {file,backups}=database();
  const off=await manager(file,new Date(),{settings:{...DEFAULT_BACKUP_SETTINGS,enabled:false}}).runOnce();
  assert.equal(off.integrity,'disabled');assert.equal(off.backup,'disabled');assert.ok(!existsSync(backups));
  const memory=await manager(':memory:',new Date()).runOnce();
  assert.equal(memory.integrity,'disabled');
});

test('stays beside the given state file',async()=>{
  const first=database(),second=database();
  await manager(first.file,new Date('2026-11-05T00:00:00.000Z')).runOnce();
  assert.equal(generations(first.backups).length,1);assert.ok(!existsSync(second.backups));
});

test('stop ends a pending schedule and later runs do nothing',async()=>{
  const {file,backups}=database(),backup=manager(file,new Date('2026-11-05T00:00:00.000Z'));
  backup.start();await backup.stop();
  await backup.runOnce();
  assert.deepEqual(generations(backups),[]); // Stopped before the worker started.
});

// A database recreated from nothing: valid, passes quick_check and backs up to a tiny file.
function recreate(file:string,rows=1){
  for(const side of ['','-wal','-shm'])rmSync(file+side,{force:true});
  const db=new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL;CREATE TABLE sessions(id TEXT PRIMARY KEY,data TEXT NOT NULL)');
  const insert=db.prepare('INSERT INTO sessions VALUES(?,?)');
  for(let i=0;i<rows;i++)insert.run(`s${i}`,'x'.repeat(200));
  db.close();
}
const onDay=(day:number)=>new Date(Date.UTC(2026,10,day));
const stampOf=(day:number)=>`office-202611${String(day).padStart(2,'0')}T000000000Z.sqlite`;

test('a recreated database cannot rotate the good generations away, and generations stay bounded',async()=>{
  const {file,backups}=database();
  for(let day=1;day<=3;day++)await manager(file,onDay(day)).runOnce();
  const good=generations(backups);assert.equal(good.length,3);
  recreate(file);
  let state;
  for(let day=4;day<=11;day++){
    state=await manager(file,onDay(day)).runOnce();
    assert.ok(generations(backups).length<=6,`day ${day}: ${generations(backups).length} generations`);
  }
  for(const name of good)assert.equal(count(join(backups,name)),500,name);
  assert.equal(state!.backup,'ok');assert.deepEqual(state!.issues,['backup-shrunk']);
  // The newest small generation is kept and the oldest small ones made room for it.
  assert.ok(generations(backups).includes(stampOf(11)));assert.ok(!generations(backups).includes(stampOf(4)));
});

test('the shrink warning reaches health and the notice, and survives a restart within the interval',async()=>{
  const {file,backups}=database();
  await manager(file,onDay(1)).runOnce();recreate(file);await manager(file,onDay(2)).runOnce();
  const restarted=await manager(file,new Date(onDay(2).getTime()+HOUR)).runOnce();
  assert.deepEqual(restarted.issues,['backup-shrunk']);assert.equal(generations(backups).length,2);
  const snapshot:any={sessions:[],events:[],lastSeq:0,projects:[],observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,storage:restarted}};
  assert.deepEqual(publicStorageState(restarted),restarted);
  const report=observerHealth(snapshot);assert.equal(report.storage.state,'attention');assert.deepEqual(report.storage.issues,['backup-shrunk']);
  assert.equal(storageNotice(snapshot)?.level,'alert');assert.match(storageNotice(snapshot)!.text,/README/);
});

test('moving the larger generations out clears the warning, as the README describes',async()=>{
  const {file,backups,root}=database();
  await manager(file,onDay(1)).runOnce();recreate(file);await manager(file,onDay(2)).runOnce();
  renameSync(join(backups,stampOf(1)),join(root,stampOf(1)));
  const state=await manager(file,new Date(onDay(2).getTime()+HOUR)).runOnce();
  assert.deepEqual(state.issues,[]);assert.equal(state.generations,1);
});

test('a database that grows back ends the warning and normal rotation resumes',async()=>{
  const {file,backups}=database();
  for(let day=1;day<=3;day++)await manager(file,onDay(day)).runOnce();
  recreate(file);await manager(file,onDay(4)).runOnce();
  recreate(file,500);
  const state=await manager(file,onDay(5)).runOnce();
  assert.deepEqual(state.issues,[]);assert.deepEqual(generations(backups),[stampOf(2),stampOf(3),stampOf(5)]);
});

test('ending a hold through gradual growth removes the small generations before any large one',async()=>{
  const {file,backups}=database();
  for(let day=1;day<=3;day++)await manager(file,onDay(day)).runOnce();
  for(const [day,rows] of [[4,100],[5,150],[6,200]]){recreate(file,rows);await manager(file,onDay(day)).runOnce();}
  recreate(file,350); // About 70% of the largest: no longer a shrink.
  const state=await manager(file,onDay(7)).runOnce();
  assert.deepEqual(state.issues,[]);assert.deepEqual(generations(backups),[stampOf(2),stampOf(3),stampOf(7)]);
  for(const day of [2,3])assert.equal(count(join(backups,stampOf(day))),500);
});

test('ending a hold after a restore removes the small generations before any large one',async()=>{
  const {file,backups}=database();
  for(let day=1;day<=3;day++)await manager(file,onDay(day)).runOnce();
  recreate(file);
  for(let day=4;day<=6;day++)await manager(file,onDay(day)).runOnce();
  recreate(file,500);
  const state=await manager(file,onDay(7)).runOnce();
  assert.deepEqual(state.issues,[]);assert.deepEqual(generations(backups),[stampOf(2),stampOf(3),stampOf(7)]);
});

test('a failed backup keeps the shrink warning at its alert level',async()=>{
  const {file,backups}=database();
  await manager(file,onDay(1)).runOnce();recreate(file);await manager(file,onDay(2)).runOnce();
  mkdirSync(join(backups,`${stampOf(3)}.tmp`)); // VACUUM INTO refuses this existing output path.
  const state=await manager(file,onDay(3)).runOnce();
  assert.equal(state.backup,'failed');assert.ok(state.issues.includes('backup-failed'));assert.ok(state.issues.includes('backup-shrunk'));
  const snapshot:any={observer:{storage:state}};
  assert.equal(storageNotice(snapshot)?.level,'alert');
});

test('a size at half of the largest generation is normal rotation, not a shrink',async()=>{
  const {file,backups}=database();
  await manager(file,onDay(1)).runOnce();
  const size=statSync(join(backups,stampOf(1))).size;
  recreate(file,290); // Roughly 60% of the 500 rows.
  const state=await manager(file,onDay(2)).runOnce();
  assert.ok(statSync(join(backups,stampOf(2))).size*2>=size);assert.deepEqual(state.issues,[]);
});

test('a clock moved backwards never deletes the generation just created',async()=>{
  const {file,backups}=database();
  for(let day=10;day<=12;day++)await manager(file,onDay(day)).runOnce();
  const state=await manager(file,onDay(5)).runOnce();
  assert.deepEqual(generations(backups),[stampOf(5),stampOf(11),stampOf(12)]);
  assert.equal(state.backup,'ok');assert.equal(state.generations,3);
});

test('reusing a backup timestamp preserves the original bytes during a shrink',async()=>{
  const {file,backups}=database();
  await manager(file,onDay(1)).runOnce();
  await manager(file,onDay(2)).runOnce();
  const original=join(backups,stampOf(1));
  const originalBytes=readFileSync(original);
  recreate(file);

  const state=await manager(file,onDay(1)).runOnce();
  assert.ok(readFileSync(original).equals(originalBytes),'the existing generation must keep its original bytes');
  assert.equal(count(original),500);
  assert.deepEqual(state.issues,['backup-shrunk']);
  assert.equal(state.backup,'ok');
  assert.equal(state.generations,3);
  const added=generations(backups).filter(name=>name!==stampOf(1)&&name!==stampOf(2));
  assert.equal(added.length,1);
  assert.equal(count(join(backups,added[0])),1);
  assert.deepEqual(readdirSync(backups).sort(),generations(backups));
});

test('normal backups with a repeated timestamp remain readable and rotate in order',async()=>{
  const {file,backups}=database();
  const settings={enabled:true,intervalMs:DAY,keep:4};
  await manager(file,onDay(1),{settings}).runOnce();
  await manager(file,onDay(2),{settings}).runOnce();
  const original=join(backups,stampOf(1));
  const originalBytes=readFileSync(original);
  const first=stampOf(1).replace('.sqlite','-1.sqlite');
  const second=stampOf(1).replace('.sqlite','-2.sqlite');

  recreate(file,501);
  await manager(file,onDay(1),{settings}).runOnce();
  recreate(file,502);
  const state=await manager(file,onDay(1),{settings}).runOnce();
  assert.equal(state.backup,'ok');
  assert.deepEqual(state.issues,[]);
  assert.equal(state.generations,4);
  assert.ok(readFileSync(original).equals(originalBytes));
  assert.equal(count(join(backups,first)),501);
  assert.equal(count(join(backups,second)),502);

  await manager(file,onDay(3),{settings}).runOnce();
  assert.deepEqual(generations(backups),[first,second,stampOf(2),stampOf(3)]);
});

test('settings default to 24 hours and 7 generations and honour config overrides',()=>{
  const config=(backup?:object)=>({workspaceRoot:'C:/x',projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:1000,maxSessionsPerProject:1,maxInitialBytes:1,backup}}) as never;
  assert.deepEqual(backupSettings(config()),{enabled:true,intervalMs:DAY,keep:7});
  assert.deepEqual(backupSettings(config({enabled:false,keep:2})),{enabled:false,intervalMs:DAY,keep:2});
});

test('health reports storage from fixed codes only and flags damage without changing the observer status',()=>{
  const snapshot:any={sessions:[],events:[],lastSeq:0,projects:[],observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,storage:{integrity:'corrupt',backup:'blocked',issues:['integrity-corrupt','backup-blocked','C:\\secret\\path'],generations:3,lastCheckAt:'2026-11-05T00:00:00.000Z'}}};
  const report=observerHealth(snapshot);
  assert.equal(report.storage.state,'corrupt');assert.deepEqual(report.storage.issues,['integrity-corrupt','backup-blocked']);assert.equal(report.storage.generations,3);
  assert.doesNotMatch(JSON.stringify(report),/secret/);assert.notEqual(report.local.state,'error');
  assert.equal(storageNotice(snapshot)?.level,'alert');
  snapshot.observer.storage={...snapshot.observer.storage,path:'C:\\secret\\path'};
  assert.equal(observerHealth(snapshot).storage.state,'unknown');assert.equal(storageNotice(snapshot),undefined);assert.doesNotMatch(JSON.stringify(observerHealth(snapshot)),/secret/);
  snapshot.observer.storage={integrity:'ok',backup:'failed',issues:['backup-failed','backup-disk-full'],generations:1};
  assert.equal(observerHealth(snapshot).storage.state,'attention');assert.equal(storageNotice(snapshot)?.level,'status');
  snapshot.observer.storage={integrity:'ok',backup:'ok',issues:[],generations:1};
  assert.equal(observerHealth(snapshot).storage.state,'ok');assert.equal(storageNotice(snapshot),undefined);
  delete snapshot.observer.storage;
  assert.equal(observerHealth(snapshot).storage.state,'unknown');
});

test('the mobile notice renders each level with its own role and class',()=>{
  const render=(storage:unknown)=>renderToStaticMarkup(createElement(MobileStorageNotice,{snapshot:{observer:{storage}} as never}));
  const alert=render({integrity:'corrupt',backup:'blocked',issues:['integrity-corrupt','backup-blocked'],generations:1});
  assert.match(alert,/class="mo-notice mo-error"/);assert.match(alert,/role="alert"/);assert.match(alert,/README/);
  const status=render({integrity:'ok',backup:'failed',issues:['backup-failed'],generations:1});
  assert.match(status,/class="mo-notice"/);assert.match(status,/role="status"/);
  assert.equal(render({integrity:'ok',backup:'ok',issues:[],generations:1}),'');
});

test('both screens actually mount the storage notice',()=>{
  // MobileOffice needs a full controller set to render, so this guards the wiring that a computed-but-unused value once broke.
  assert.match(readFileSync(new URL('../src/mobile/MobileOffice.tsx',import.meta.url),'utf8'),/<MobileStorageNotice snapshot=\{data\}\/>/);
  assert.match(readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8'),/\{storage\?\.level==='alert'&&<div className="error-banner" role="alert">/);
});
