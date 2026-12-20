import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {Store} from '../server/store.ts';
import {ExecutionManager} from '../server/execution.ts';
import {MeetingManager} from '../server/meetings.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
import type {Snapshot} from '../shared/contracts.ts';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {createRequestHandler} from '../server/http.ts';

async function legacyStartup(t:TestContext,active:boolean){
 const root=await mkdtemp(path.join(tmpdir(),'office-budget-legacy-lock-')),file=path.join(root,'legacy.sqlite'),config:OfficeConfig={workspaceRoot:root,projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:1,maxInitialBytes:1024}},settings={enabled:false,meetingsEnabled:false,reason:'disabled fixture',bin:'',roots:[]};
 const original=new Store(file),oldExecution=new ExecutionManager(original,config,settings),oldMeetings=new MeetingManager(original,config,oldExecution);await oldMeetings.stop();await oldExecution.stop();original.db.exec('DROP TABLE office_budget_runs;DROP TABLE office_budget_reservations;');if(active){const at=new Date().toISOString(),run={id:'legacy-run',requestKey:'legacy-run',taskId:'task',taskRevision:1,projectId:'p',title:'legacy run',criteria:['fixture'],rootId:'root',cwd:root,state:'running',createdAt:at,updatedAt:at,note:'old metadata',commandResults:[],owner:'previous',ownerPid:2147483646,workerPid:2147483646};original.db.prepare('INSERT INTO office_runs VALUES(?,?,?,?)').run(run.id,run.requestKey,run.state,JSON.stringify(run));const meeting={id:'legacy-meeting',requestKey:'legacy-meeting',revision:1,taskId:'task',taskRevision:1,projectId:'p',title:'legacy meeting',criteria:['fixture'],rootId:'root',relativePath:'fixture.md',hash:'a'.repeat(64),bytes:1,lines:1,artifact:{id:'fixture',name:'fixture',version:'v1'},state:'running',createdAt:at,updatedAt:at,note:'old metadata',roles:[{name:'first',runId:run.id,state:'running'},{name:'second',state:'waiting'}],owner:'previous',ownerPid:2147483646};original.db.prepare('INSERT INTO office_meetings VALUES(?,?,?,?)').run(meeting.id,meeting.requestKey,meeting.state,JSON.stringify(meeting));}original.close();
 const writer=new DatabaseSync(file);writer.exec('BEGIN IMMEDIATE');let observer:Store|undefined,execution:ExecutionManager|undefined,meetings:MeetingManager|undefined;
 t.after(async()=>{if(writer.isTransaction)writer.exec('ROLLBACK');writer.close();await meetings?.stop();await execution?.stop();observer?.close();assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 observer=new Store(file);let startupError:unknown;try{execution=new ExecutionManager(observer,config,settings);meetings=new MeetingManager(observer,config,execution);}catch(error){startupError=error;const e=error as {errcode?:number;code?:string};t.diagnostic(JSON.stringify({root,actualSeparateWriterLock:true,errcode:e.errcode,code:e.code}));}
 assert.equal(startupError,undefined,'optional budget schema must not terminate the observation host');assert(execution&&meetings);assert.equal(observer.seq,0);assert.deepEqual(observer.sessions(),[]);
 const runView=execution.view(),meetingView=meetings.view();assert.equal(runView.enabled,false);assert.equal(runView.budget,undefined);assert.match(runView.reason,/예산.*미확인/);assert.equal(meetingView.enabled,false);assert.equal(meetingView.budget,undefined);assert.match(meetingView.reason,/예산.*미확인/);
 if(active){assert.equal(runView.runs[0].state,'unconfirmed');assert.equal(runView.runs[0].controllable,false);assert.equal(meetingView.meetings[0].state,'unconfirmed');assert.equal(meetingView.meetings[0].controllable,false);assert.equal((observer.db.prepare('SELECT state FROM office_runs').get() as {state:string}).state,'running');}
 settings.enabled=true;settings.meetingsEnabled=true;assert.equal(execution.view().enabled,false,'a configured feature is still blocked while its budget is unknown');
 let port=0;const snapshot=():Snapshot=>({workspaceRoot:root,projects:[],sessions:observer!.sessions(),events:[],lastSeq:observer!.seq,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'actual locked legacy DB'}}),server=http.createServer((req,res)=>createRequestHandler({port,distRoot:root,snapshot,after:()=>[],clients:new Set(),execution:execution!,meetings:meetings!})(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));port=(server.address() as AddressInfo).port;
 try{const base=`http://127.0.0.1:${port}`,observation=await fetch(base+'/api/snapshot');assert.equal(observation.status,200);assert.equal((await observation.json()).lastSeq,0);for(const endpoint of ['/api/execution','/api/meetings']){const response=await fetch(base+endpoint);assert.equal(response.status,200);const view=await response.json();assert.equal(view.enabled,false);assert.equal(view.budgetUnavailable,true);assert(!Object.hasOwn(view,'budget'),'unknown is not an available zero report');}}finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}settings.enabled=false;settings.meetingsEnabled=false;
 assert.throws(()=>execution!.budget.previewRun(),/예산.*미확인/);assert.equal(observer.db.prepare("SELECT 1 FROM sqlite_master WHERE name='office_budget_reservations'").get(),undefined);
 writer.exec('ROLLBACK');execution.budget.previewRun();const recovered=execution.view();assert.equal(recovered.budget!.reserved.runs,0);assert.equal(recovered.budget!.available.run,true);assert.equal(recovered.enabled,false,'unlock cannot turn on disabled settings');assert.equal(observer.seq,0);
}
for(const active of [false,true])test('actual legacy writer lock preserves unknown budget and observation startup, abandoned active rows='+active,t=>legacyStartup(t,active));
