import {HistoryWorkbench} from "./history-workbench.ts";
import {createDirectoryEditor,expireDirectoryMemory} from './directory.ts';
import {memoryDirectoryFor} from '../shared/memory-read.ts';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.ts';
import { DbBackupManager } from './db-backup.ts';
import { createBoardEditor } from './board.ts';
import { Collector } from './collector.ts';
import { createBroadcast,createRequestHandler } from './http.ts';
import { backupSettings,loadOfficeConfig } from './config.ts';
import {GitHubObserver,validateGitHubBoardInput} from './github.ts';

import {HistoryReader} from './history.ts';

import {loadExecutionSettings} from './execution-config.ts';
import {MeetingManager} from './meetings.ts';
import {ExecutionManager} from './execution.ts';
import {TaskEvidenceManager} from './task-evidence.ts';
try {
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const config=await loadOfficeConfig(root);
const port=Number(process.env.OFFICE_PORT||4310);if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid OFFICE_PORT');
const stateFile=process.env.OFFICE_STATE_FILE||path.join(root,'.office/office.sqlite');
const clients=new Set<http.ServerResponse>();const store=new Store(stateFile);
let collector:Collector;
const directory=()=>memoryDirectoryFor(store.directory(),{kind:'operator'});
const snapshot=()=>{const current=collector.snapshot();return {...current,directory:current.directory&&memoryDirectoryFor(current.directory,{kind:'operator'})};};
const broadcast=createBroadcast(snapshot,clients);
collector=new Collector(config,store,broadcast);
function expireMemory(){
 try{if(expireDirectoryMemory(store))broadcast(true);}
 catch{console.error('[office] memory retention pending');}
}
expireMemory();
const backups=new DbBackupManager({file:stateFile,settings:backupSettings(config),onState:state=>{collector.observer.storage=state;broadcast(true);}});
collector.observer.storage=backups.state;
const execution=new ExecutionManager(store,config,await loadExecutionSettings(root,config),broadcast);
const meetings=new MeetingManager(store,config,execution);
const production=process.argv.includes('--production');
const vite=production?undefined:await (await import('vite')).createServer({root,server:{middlewareMode:true},appType:'spa'});
const editBoard=createBoardEditor(store,config,()=>collector.snapshot().sessions,broadcast);
const saveDirectory=createDirectoryEditor(store,config,()=>collector.snapshot().sessions,broadcast);
const editDirectory=(input:unknown)=>memoryDirectoryFor(saveDirectory(input),{kind:'operator'});
const history=new HistoryReader(store,config);
const historyWorkbench=new HistoryWorkbench(store,config,root,()=>broadcast(true));
const github=new GitHubObserver(config,()=>store.board());
const taskEvidence=new TaskEvidenceManager(store,config,{sessions:()=>collector.snapshot().sessions,execution:()=>execution.view(),github:(id,force)=>github.read(id,force),changed:broadcast});
execution.setReadinessGuard((taskId,revision,cwd,meetingId)=>taskEvidence.assertExecution(taskId,revision,cwd,meetingId));

const server=http.createServer({headersTimeout:10000,requestTimeout:15000},createRequestHandler({historyDaily:input=>history.daily(input),historyCacheCheck:input=>history.checkCache(input),usageLedger:input=>store.usageLedger.read(input,config.projects.filter(p=>p.enabled).map(p=>p.id)),historyWorkbench,port,distRoot:path.join(root,'dist'),vite,snapshot,after:seq=>store.after(seq),clients,editBoard,execution,meetings,taskEvidence,editDirectory,directory,history:params=>history.read(params),validateBoard:validateGitHubBoardInput(config),github:(id,force)=>github.read(id,force)}));
await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
console.log(`DevSpace Office: http://127.0.0.1:${port} (${production?'production':'development'}, observing + manual board)`);
// Not awaited: the check and backup run in a child process and must not delay or stop collection.
backups.start();
const memoryTimer=setInterval(expireMemory,30000);
memoryTimer.unref();
await collector.start();
// The store closes only after any in-flight poll has finished with it.
async function shutdown(){clearInterval(memoryTimer);try{await meetings.stop();}finally{await execution.stop();}await collector.stop();await backups.stop();for(const res of clients)res.end();await vite?.close();server.close();server.closeAllConnections();store.close();}
process.once('SIGINT',()=>void shutdown());process.once('SIGTERM',()=>void shutdown());
}catch{
 // Default diagnostics must not copy exception messages or source paths from local inputs.
 console.error('[office] startup failed');process.exit(1);
}
