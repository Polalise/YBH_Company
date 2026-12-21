import {HistoryWorkbench} from "./history-workbench.ts";
import {createDirectoryEditor,expireDirectoryMemory} from './directory.ts';
import {createMemoryHttp} from './memory-http.ts';
import {orcaDataRoot,readOrcaSessions} from './orca-sessions.ts';
import {orcaCopyRoot,removeStaleOrcaCopies} from './orca-session-copies.ts';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.ts';
import { DbBackupManager } from './db-backup.ts';
import { createBoardEditor } from './board.ts';
import { Collector } from './collector.ts';
import { backupSettings,loadOfficeConfig } from './config.ts';
import {GitHubObserver,validateGitHubBoardInput} from './github.ts';

import {HistoryReader} from './history.ts';

import {loadExecutionSettings} from './execution-config.ts';
import {MeetingManager} from './meetings.ts';
import {ExecutionManager} from './execution.ts';
import {TaskEvidenceManager} from './task-evidence.ts';
try {
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const orcaCopies=orcaCopyRoot(root);
const config=await loadOfficeConfig(root);
const port=Number(process.env.OFFICE_PORT||4310);if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid OFFICE_PORT');
const stateFile=process.env.OFFICE_STATE_FILE||path.join(root,'.office/office.sqlite');
const store=new Store(stateFile);
let memoryHttp:ReturnType<typeof createMemoryHttp>|undefined;
const broadcast=(force=false)=>memoryHttp?.broadcast(force);
const collector=new Collector(config,store,broadcast);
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
const editDirectory=createDirectoryEditor(store,config,()=>collector.snapshot().sessions,broadcast);
const history=new HistoryReader(store,config);
const historyWorkbench=new HistoryWorkbench(store,config,root,()=>broadcast(true));
const github=new GitHubObserver(config,()=>store.board());
const taskEvidence=new TaskEvidenceManager(store,config,{sessions:()=>collector.snapshot().sessions,execution:()=>execution.view(),github:(id,force)=>github.read(id,force),changed:broadcast});
try{removeStaleOrcaCopies(orcaCopies);}catch{console.error('[office] Orca reader cleanup pending');}
execution.setReadinessGuard((taskId,revision,cwd,meetingId)=>taskEvidence.assertExecution(taskId,revision,cwd,meetingId));

memoryHttp=createMemoryHttp({orcaSessions:(page,signal)=>readOrcaSessions(orcaDataRoot(),page,{copyRoot:orcaCopies,signal}),historyDaily:input=>history.daily(input),historyCacheCheck:input=>history.checkCache(input),usageLedger:input=>store.usageLedger.read(input,config.projects.filter(p=>p.enabled).map(p=>p.id)),historyWorkbench,port,distRoot:path.join(root,'dist'),vite,snapshot:()=>collector.snapshot(),after:seq=>store.after(seq),editBoard,execution,meetings,taskEvidence,editDirectory,directory:()=>store.directory(),history:params=>history.read(params),validateBoard:validateGitHubBoardInput(config),github:(id,force)=>github.read(id,force)});
const server=http.createServer({headersTimeout:10000,requestTimeout:15000},memoryHttp.handle);
await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
console.log(`DevSpace Office: http://127.0.0.1:${port} (${production?'production':'development'}, observing + manual board)`);
// Not awaited: the check and backup run in a child process and must not delay or stop collection.
backups.start();
const memoryTimer=setInterval(expireMemory,30000);
memoryTimer.unref();
await collector.start();
// The store closes only after any in-flight poll has finished with it.
async function shutdown(){clearInterval(memoryTimer);try{await meetings.stop();}finally{await execution.stop();}await collector.stop();await backups.stop();memoryHttp?.closeClients();await vite?.close();server.close();server.closeAllConnections();store.close();}
process.once('SIGINT',()=>void shutdown());process.once('SIGTERM',()=>void shutdown());
}catch{
 // Default diagnostics must not copy exception messages or source paths from local inputs.
 console.error('[office] startup failed');process.exit(1);
}
