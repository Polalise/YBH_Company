// Only the temporary JSONL partial-record recovery test owns this worker.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {Store} from '../../server/store.ts';
import {Collector} from '../../server/collector.ts';
const [root,nonce]=process.argv.slice(2);
if(!process.send||path.dirname(path.resolve(root))!==path.resolve(os.tmpdir())||!path.basename(root).startsWith('office-partial-owned-')||fs.lstatSync(root).isSymbolicLink())throw Error('Owned temporary fixture required');
const owner=JSON.parse(fs.readFileSync(path.join(root,'owner.json'),'utf8'));
if(owner.root!==root||owner.nonce!==nonce||owner.parentPid!==process.ppid||owner.execPath!==process.execPath||owner.worktree!==process.cwd()||owner.workerPath!==fileURLToPath(import.meta.url))throw Error('Owned identity mismatch');
const store=new Store(path.join(root,'fixture.sqlite')),collector=new Collector(owner.config,store,()=>{},path.join(root,'codex'),path.join(root,'claude'),path.join(root,'inbox'));
collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});
let closed=false;async function close(){if(closed)return;closed=true;await collector.stop();store.close();if(process.connected)process.disconnect();}
process.once('disconnect',()=>{void close();});setTimeout(()=>{void close();},25000).unref();
await collector.poll();
const mark={root,nonce,pid:process.pid,parentPid:process.ppid,execPath:process.execPath,worktree:process.cwd(),workerPath:fileURLToPath(import.meta.url),events:store.after(0),sessions:store.sessions(),board:store.board(),directory:store.directory(),snapshot:collector.snapshot(),transaction:store.db.isTransaction};
fs.writeFileSync(path.join(root,'checkpoint.json'),JSON.stringify(mark,null,2),{flag:'wx'});
process.send({type:'ready',...mark});
