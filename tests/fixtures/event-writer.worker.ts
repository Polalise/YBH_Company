// Owned temporary Store.append preflight race fixture; no providers or servers.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {Store} from '../../server/store.ts';
const [root,nonce,side]=process.argv.slice(2);
if(!process.send||!['a','b'].includes(side)||path.dirname(path.resolve(root))!==path.resolve(os.tmpdir())||!path.basename(root).startsWith('office-event-writers-')||fs.lstatSync(root).isSymbolicLink())throw Error('Owned temporary fixture required');
const owner=JSON.parse(fs.readFileSync(path.join(root,'owner.json'),'utf8'));
if(owner.root!==root||owner.nonce!==nonce||owner.parentPid!==process.ppid||owner.execPath!==process.execPath||owner.worktree!==process.cwd()||owner.workerPath!==fileURLToPath(import.meta.url))throw Error('Owned identity mismatch');
const store=new Store(path.join(root,'fixture.sqlite')),exec=store.db.exec.bind(store.db),identity=()=>({root,nonce,side,pid:process.pid,parentPid:process.ppid,execPath:process.execPath,worktree:process.cwd(),workerPath:fileURLToPath(import.meta.url)});let gated=false,closed=false;
store.db.exec=(sql:string)=>{if(sql==='BEGIN'&&!gated){gated=true;fs.writeFileSync(path.join(root,'checkpoint-'+side+'.json'),JSON.stringify({...identity(),transaction:store.db.isTransaction,events:store.after(0),sessions:store.sessions()},null,2),{flag:'wx'});const until=Date.now()+12000,wait=new Int32Array(new SharedArrayBuffer(4));while(!fs.existsSync(path.join(root,'release-'+side))){if(Date.now()>until)throw Error('Owned preflight gate deadline');Atomics.wait(wait,0,0,10);}}return exec(sql);};
function close(){if(closed)return;closed=true;store.close();if(process.connected)process.disconnect();}
process.once('disconnect',close);setTimeout(close,30000).unref();
process.on('message',(m:any)=>{if(m?.nonce!==nonce)return;if(m.type==='finish'){close();return;}if(!['append','retry'].includes(m.type))return;const input=owner[side];try{const seq=store.append(input.event,input.session);process.send?.({type:'result',...identity(),attempt:m.type,seq:seq??null,transaction:store.db.isTransaction,events:store.after(0),sessions:store.sessions()});}catch(e){process.send?.({type:'result',...identity(),attempt:m.type,error:String(e),transaction:store.db.isTransaction,events:store.after(0),sessions:store.sessions()});}});
process.send({type:'ready',...identity()});
