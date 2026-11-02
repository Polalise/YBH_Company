// Only the owned Hook queue recovery test launches this worker.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {Store} from '../../server/store.ts';
import {Collector} from '../../server/collector.ts';
const [root,nonce]=process.argv.slice(2);
if(!process.send||path.dirname(path.resolve(root))!==path.resolve(os.tmpdir())||!path.basename(root).startsWith('office-hook-owned-ack-')||fs.lstatSync(root).isSymbolicLink())throw Error('Owned temporary fixture required');
const owner=JSON.parse(fs.readFileSync(path.join(root,'owner.json'),'utf8'));
if(owner.root!==root||owner.nonce!==nonce||owner.parentPid!==process.ppid||owner.execPath!==process.execPath||owner.worktree!==process.cwd()||owner.workerPath!==fileURLToPath(import.meta.url))throw Error('Owned identity mismatch');
const store=new Store(path.join(root,'fixture.sqlite')),collector=new Collector(owner.config,store,()=>{},path.join(root,'codex'),path.join(root,'claude'),path.join(root,'inbox'));
collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});
const identity=()=>({root,nonce,pid:process.pid,parentPid:process.ppid,execPath:process.execPath,worktree:process.cwd(),workerPath:fileURLToPath(import.meta.url),packetId:owner.packetId});
const append=store.append.bind(store);let stopping=false,started=false;
async function close(){if(stopping)return;stopping=true;try{await collector.stop();}finally{store.close();process.exitCode=75;if(process.connected)process.disconnect();}}
store.append=(...args:Parameters<Store['append']>)=>{const result=append(...args);if(args[0].key==='hook:'+owner.packetId){if(result===undefined)throw Error('Expected first actual Hook commit');const packet=fs.readFileSync(path.join(root,'inbox',owner.packetId+'.json'));const marker={...identity(),transaction:store.db.isTransaction,seq:store.seq,events:store.after(0),sessions:store.sessions(),snapshot:collector.snapshot(),queueBytes:packet.length};fs.writeFileSync(path.join(root,'checkpoint.pending.json'),JSON.stringify(marker,null,2),{flag:'wx'});fs.renameSync(path.join(root,'checkpoint.pending.json'),path.join(root,'checkpoint.json'));const until=Date.now()+15000,wait=new Int32Array(new SharedArrayBuffer(4));while(Date.now()<until)Atomics.wait(wait,0,0,10);throw Error('Owned committed-before-ACK checkpoint deadline elapsed');}return result;};
process.on('message',async(message:any)=>{if(message?.nonce!==nonce||message.type!=='run'||started)return;started=true;try{await collector.poll();process.send?.({type:'unexpected-return',...identity()});}catch(error){process.send?.({type:'unexpected-error',...identity(),error:String(error)});}finally{await close();}});
process.once('disconnect',()=>{void close();});setTimeout(()=>{void close();},30000).unref();
process.send({type:'ready',...identity(),directory:store.directory()});
