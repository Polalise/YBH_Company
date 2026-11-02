import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {Store} from '../server/store.ts';
import {createDirectoryEditor} from '../server/directory.ts';
import {createBoardEditor} from '../server/board.ts';
import {ExecutionManager} from '../server/execution.ts';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {HistoryReader} from '../server/history.ts';
import {makeHandoff,emptyHandoffNotes} from '../shared/history.ts';
import type {OfficeConfig,Snapshot,Session,Observation,OfficeTask} from '../shared/contracts.ts';
import type {OwnedRun} from '../shared/execution.ts';
async function fixture(t:{after:(callback:()=>Promise<void>)=>void;diagnostic:(message:string)=>void}){
 const root=await mkdtemp(path.join(tmpdir(),'office-u009-delete-'));assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep+'office-u009-delete-'));const db=path.join(root,'state.sqlite');let store=new Store(db);const managers:ExecutionManager[]=[];
 t.after(async()=>{for(const manager of managers)await manager.stop();store.close();const entries=await readdir(root,{withFileTypes:true}),unexpected=entries.filter(e=>!e.isFile()||!['state.sqlite','state.sqlite-wal','state.sqlite-shm'].includes(e.name)).map(e=>e.name);t.diagnostic(JSON.stringify({fixturePreserved:root,noFileDeletion:true,unexpected}));assert.deepEqual(unexpected,[],'Unexpected fixture files are preserved');});
 const at=new Date(Date.now()-5000).toISOString(),session:Session={id:'claude:s',provider:'claude',projectId:'p',checkout:root,version:'fixture',phase:'active',activity:'executing',summary:'Observed execution remains active',activeTools:{call:'executing'},lastEventAt:at,lastObservedAt:at};
 const event:Observation={key:'fixture-tool',sessionId:session.id,projectId:'p',kind:'tool.started',activity:'executing',summary:'Bash',tool:'Bash',toolId:'call',occurredAt:at,observedAt:at,evidence:{source:'claude',file:'fixture.jsonl',lineOffset:0,historical:true}};store.append(event,session);
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'Fixture',root,floor:1,color:'#123456',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:4,maxInitialBytes:10000}};
 const snap=():Snapshot=>({workspaceRoot:root,projects:config.projects.map(p=>({...p,exists:true,sessionCount:1})),sessions:store.sessions(),events:store.after(0),lastSeq:store.seq,directory:store.directory(),board:store.board(),observer:{mode:'rollout',status:'watching',files:1,parseErrors:0,unsupported:0,codexHome:root,scope:'fixture'}});
 const invariant=(original:(Observation&{seq:number})[])=>{assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check,'ok');assert.deepEqual(store.sessions(),[session]);assert.deepEqual(store.after(0),original);assert.equal(store.seq,1);const page=new HistoryReader(store,config).read(new URLSearchParams({projectId:'p',from:new Date(Date.now()-3600000).toISOString(),to:new Date(Date.now()+1000).toISOString()}));const bundle=makeHandoff(page,page.records,page.records.map(e=>e.seq+':'+e.key),emptyHandoffNotes(),new Date().toISOString());assert.doesNotMatch(JSON.stringify(bundle),/U009_MANUAL_DELETE_CANARY/);};
 return {root,db,config,session,at,managers,get store(){return store;},reopen(){store.close();store=new Store(db);},snap,invariant};
}
test('selected U009 deletion: transactional note failure and induced SQLite contention recover without resurrecting deleted data',async t=>{
 const f=await fixture(t);let notifications=0;const edit=(request:unknown)=>createDirectoryEditor(f.store,f.config,()=>[f.session],()=>notifications++)(request);
 edit({...f.store.directory(),type:'note.save',data:{projectId:'p',title:'Fixture note',text:'U009_MANUAL_DELETE_CANARY',provenance:'Synthetic manual fixture'}});const before=f.store.directory(),events=f.store.after(0),request={generation:before.generation,revision:before.revision,type:'note.delete',data:{id:before.notes[0].id}};
 const save=f.store.saveDirectory.bind(f.store);f.store.saveDirectory=value=>{save(value);throw Error('Injected failure after UPDATE but before directory COMMIT');};try{assert.throws(()=>edit(request),/Injected failure/);}finally{f.store.saveDirectory=save;}
 assert.deepEqual(f.store.directory(),before);assert.equal(notifications,1);f.reopen();assert.deepEqual(f.store.directory(),before);f.invariant(events);
 f.store.db.exec('PRAGMA busy_timeout=25');const locker=new DatabaseSync(f.db);locker.exec('BEGIN IMMEDIATE');try{assert.throws(()=>edit(request),error=>Number((error as {errcode?:number}).errcode)===5);}finally{locker.exec('ROLLBACK');locker.close();}
 assert.deepEqual(f.store.directory(),before);assert.equal(notifications,1);edit(request);assert.equal(f.store.directory().notes.length,0);assert.equal(f.store.directory().revision,before.revision+1);assert.equal(notifications,2);
 assert.throws(()=>edit(request),error=>(error as {status?:number}).status===409);assert.equal(notifications,2);f.reopen();assert.equal(f.store.directory().notes.length,0);assert.equal(f.store.directory().generation,before.generation);f.invariant(events);assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(f.snap())),/U009_MANUAL_DELETE_CANARY/);
 t.diagnostic(JSON.stringify({kind:'note-delete',rollback:'injected failure after SQL UPDATE',contention:'actual induced temporary SQLite write lock',reopen:'deleted note stays absent',securePhysicalErase:'not evaluated'}));
});
for(const failureAt of ['before-write','after-commit-before-reply'] as const)test(`selected U009 cancellation/deletion: ${failureAt} preserves uncertain cancellation and never replays work`,async t=>{
 const f=await fixture(t);let factoryCalls=0,notifications=0;
 const manager=()=>{const value=new ExecutionManager(f.store,f.config,{enabled:true,reason:'fixture only; no dispatch',bin:'never-executed',roots:[]},()=>{},()=>{factoryCalls++;throw Error('No runtime may be created by recovery');});f.managers.push(value);return value;};
 let current=manager();const task:OfficeTask={id:'task',projectId:'p',title:'Manual fixture',dependsOn:[],ownerSessionId:f.session.id,stage:'testing',state:'blocked',acceptanceCriteria:['Fixture only'],completionNote:'',studioSeat:'document',updatedAt:f.at,source:'manual',revision:1};f.store.saveBoard({tasks:[task],collaborations:[],revision:1});
 // Seed a previous-instance cancellation intent. The only liveness probe is our own test PID, never another process.
 const run:OwnedRun={id:'cancel-run',requestKey:'cancel-key',taskId:task.id,taskRevision:task.revision,projectId:'p',title:task.title,criteria:task.acceptanceCriteria,rootId:'fixture-root',cwd:f.root,state:'cancelling',createdAt:f.at,updatedAt:f.at,owner:'previous-fixture-owner',ownerPid:process.pid,workerPid:process.pid,cancelRequestedAt:f.at,threadId:'fixture-thread',turnId:'fixture-turn',note:'Cancellation requested; completion unknown',commandResults:[]};
 f.store.db.prepare('INSERT INTO office_runs(id,request_key,state,data) VALUES(?,?,?,?)').run(run.id,run.requestKey,run.state,JSON.stringify(run));const events=f.store.after(0),before=f.store.board(),request={revision:before.revision,type:'task.delete',data:{id:task.id}};
 const check=async()=>{const record=current.view().runs[0];assert.equal(record.state,'unconfirmed');assert.equal(record.cancelRequestedAt,run.cancelRequestedAt);assert.equal(record.turnStatus,undefined);assert.equal(record.resultAvailable,false);assert.equal(record.resultHash,undefined);assert.deepEqual(record.commandResults,[]);assert.equal(record.controllable,false);assert.throws(()=>current.result(run.id),error=>(error as {status?:number}).status===404);await assert.rejects(current.mutate({type:'cancel',runId:run.id}),error=>(error as {status?:number}).status===409);assert.equal(f.store.db.prepare('SELECT state FROM office_runs WHERE id=?').get(run.id)?.state,'cancelling');assert.equal(factoryCalls,0);f.invariant(events);};
 await check();const edit=(r:unknown)=>createBoardEditor(f.store,f.config,()=>[f.session],()=>notifications++)(r),save=f.store.saveBoard.bind(f.store);f.store.saveBoard=(value,expectedRevision)=>{assert.equal(expectedRevision,request.revision,'failure injection must retain the requested CAS revision');if(failureAt==='after-commit-before-reply')save(value,expectedRevision);throw Error('Injected board storage/response failure');};try{assert.throws(()=>edit(request),/Injected board/);}finally{f.store.saveBoard=save;}
 assert.equal(notifications,0);assert.equal(f.store.board().tasks.length,failureAt==='before-write'?1:0);assert.equal(f.store.board().revision,failureAt==='before-write'?1:2);await check();f.reopen();current=manager();await check();
 if(failureAt==='before-write'){edit(request);assert.equal(notifications,1);}assert.equal(f.store.board().tasks.length,0);assert.throws(()=>edit(request),error=>(error as {status?:number}).status===409);await check();f.reopen();current=manager();assert.equal(f.store.board().tasks.length,0);assert.equal(f.store.board().revision,2);assert.equal(snapshotObservationBoundary(f.snap()).board?.tasks.length,0);await check();
 t.diagnostic(JSON.stringify({kind:'cancelling-run-plus-task-delete',failureAt,injection:'synthetic storage or lost reply',cancellation:'persisted intent only; not actual RPC cancellation',factoryCalls,observedEvents:f.store.seq,replay:false,completion:'unconfirmed'}));
});
