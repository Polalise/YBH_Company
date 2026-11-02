// This worker accepts only a parent-owned temporary SQLite fixture.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {Store} from '../../server/store.ts';
import {createDirectoryEditor} from '../../server/directory.ts';
const [jobPath,writer,token]=process.argv.slice(2),root=path.dirname(path.resolve(jobPath));
if(!process.send||path.dirname(root)!==path.resolve(os.tmpdir())||!path.basename(root).startsWith('office-directory-writers-')||fs.lstatSync(root).isSymbolicLink()||!['a','b'].includes(writer))throw Error('Owned temporary fixture required');
const job=JSON.parse(fs.readFileSync(jobPath,'utf8'));
if(job.token!==token||job.parentPid!==process.ppid||job.execPath!==process.execPath||job.worktree!==process.cwd()||job.workerPath!==fileURLToPath(import.meta.url)||job.db!==path.join(root,'fixture.sqlite'))throw Error('Owned worker identity mismatch');
const store=new Store(job.db);let notifications=0,closed=false,first=true;
const identity=()=>({writer,pid:process.pid,parentPid:process.ppid,token,execPath:process.execPath,worktree:process.cwd(),workerPath:fileURLToPath(import.meta.url)});
const send=(v:unknown)=>process.send?.(v);
const edit=createDirectoryEditor(store,job.config,()=>job.sessions,()=>notifications++);
function close(){if(closed)return;closed=true;if(store.db.isTransaction)store.db.exec('ROLLBACK');store.close();if(process.connected)process.disconnect();}
process.once('disconnect',close);setTimeout(close,30000).unref();
function barrier(){const marker={...identity(),directory:store.directory(),transaction:store.db.isTransaction};const pending=path.join(root,'prepared-'+writer+'.pending.json');fs.writeFileSync(pending,JSON.stringify(marker),{flag:'wx'});fs.renameSync(pending,path.join(root,'prepared-'+writer+'.json'));
 const wait=new Int32Array(new SharedArrayBuffer(4)),until=Date.now()+10000;
 while(!fs.existsSync(path.join(root,'release.json'))){if(Date.now()>until)throw Error('Owned barrier timeout');Atomics.wait(wait,0,0,10);}
 const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
 if(release.token!==token||!release.preparedPids.includes(process.pid))throw Error('Owned release mismatch');
}
process.on('message',(message:any)=>{
 if(message?.token!==token||closed)return;if(message.type==='stop'){close();return;}if(!['run','retry'].includes(message.type))return;
 const request=structuredClone(job.requests[writer]);if(message.type==='retry'){request.generation=message.generation;request.revision=message.revision;}
 try{if(first){first=false;barrier();}const directory=edit(request);send({type:'result',...identity(),status:200,request,directory,notifications,transaction:store.db.isTransaction});}
 catch(error){send({type:'result',...identity(),status:(error as any).status||500,error:(error as Error).message,errcode:(error as any).errcode,request,notifications,transaction:store.db.isTransaction});}
});
send({type:'ready',...identity(),directory:store.directory()});
