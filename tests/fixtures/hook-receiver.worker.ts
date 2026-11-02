// Two receivers may hold the same parsed packet; only a parent-owned temporary fixture is accepted.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';
import {Store} from '../../server/store.ts';import {HookInbox} from '../../server/hooks.ts';
const [jobPath,writer,token]=process.argv.slice(2),root=path.dirname(path.resolve(jobPath)),workerPath=fileURLToPath(import.meta.url);
if(!process.send||path.dirname(root)!==path.resolve(os.tmpdir())||!path.basename(root).startsWith('office-hook-receivers-')||fs.lstatSync(root).isSymbolicLink()||!['a','b'].includes(writer))throw Error('Owned fixture required');
const job=JSON.parse(fs.readFileSync(jobPath,'utf8'));
if(job.token!==token||job.parentPid!==process.ppid||job.execPath!==process.execPath||job.worktree!==process.cwd()||job.workerPath!==workerPath||job.db!==path.join(root,'fixture.sqlite')||job.inbox!==path.join(root,'inbox')||job.source!==path.join(root,'synthetic.jsonl')||job.session.checkout!==path.join(root,'p'))throw Error('Owned identity mismatch');
const store=new Store(job.db),reader=new HookInbox(job.inbox),attempts:any[]=[],outcomes:any[]=[];let first=true,closed=false;
const identity=()=>({writer,pid:process.pid,parentPid:process.ppid,token,execPath:process.execPath,worktree:process.cwd(),workerPath});
const send=(value:unknown)=>process.send?.(value);
function close(){if(closed)return;closed=true;const transaction=store.db.isTransaction;if(transaction)store.db.exec('ROLLBACK');store.close();fs.writeFileSync(path.join(root,'worker-'+writer+'-trace.json'),JSON.stringify({identity:identity(),attempts,outcomes,closed:true,transactionAtClose:transaction},null,2),{flag:'wx'});if(process.connected)process.send?.({type:'closed',...identity()},()=>process.disconnect());}
process.once('disconnect',close);setTimeout(close,30000).unref();
function barrier(event:unknown){const marker={...identity(),event,transaction:store.db.isTransaction};const temp=path.join(root,'prepared-'+writer+'.pending.json');fs.writeFileSync(temp,JSON.stringify(marker),{flag:'wx'});fs.renameSync(temp,path.join(root,'prepared-'+writer+'.json'));const wait=new Int32Array(new SharedArrayBuffer(4)),until=Date.now()+10000;while(!fs.existsSync(path.join(root,'release.json'))){if(Date.now()>until)throw Error('Owned barrier timeout');Atomics.wait(wait,0,0,10);}const release=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));if(release.token!==token||!release.preparedPids.includes(process.pid)||release.abort)throw Error('Owned release rejected');}
process.on('message',async(message:any)=>{if(message?.token!==token||closed)return;if(message.type==='stop'){close();return;}if(!['run','retry'].includes(message.type))return;
 await reader.poll(packet=>HookInbox.matches(packet,job.session,job.source)?job.session:undefined,(event,session)=>{if(first){first=false;barrier(event);}try{const appended=store.append(event,session);attempts.push({event,appended});}catch(error){attempts.push({event,errorCode:(error as any)?.code||'unknown'});throw error;}});
 const result={type:'result',...identity(),state:reader.state,seq:store.seq,transaction:store.db.isTransaction,attempts};outcomes.push(structuredClone(result));send(result);
});
send({type:'ready',...identity(),seq:store.seq});
