/** Frozen synthetic fixture only; compiled before the supervised short run. */
import {parentPort,workerData} from 'node:worker_threads';
import {mkdir,appendFile,writeFile} from 'node:fs/promises';
import path from 'node:path';import http from 'node:http';import type {AddressInfo} from 'node:net';
import {Collector} from '../server/collector.ts';import {Store} from '../server/store.ts';import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import type {OfficeConfig} from '../shared/contracts.ts';
const {root,nonce,sessions,scenario}=workerData as {root:string;nonce:string;sessions:number;scenario:string};
let stop=false;parentPort!.on('message',value=>{if(value?.nonce===nonce&&value.type==='stop')stop=true;});
const send=(value:Record<string,unknown>)=>parentPort!.postMessage({nonce,...value});
const home=path.join(root,'codex'),project=path.join(root,'project'),claude=path.join(root,'claude');await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(project);await mkdir(path.join(claude,'projects'),{recursive:true});
const config:OfficeConfig={workspaceRoot:root,projects:[{id:'synthetic',name:'Synthetic soak only',root:project,floor:1,color:'#123456',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:30,maxInitialBytes:1048576}};
const store=new Store(path.join(root,'fixture.sqlite'));let collector:Collector|undefined,server:http.Server|undefined;let cycles=0,previousSeq=0,frames=0;const seen=new Set<string>();const files:string[]=[];
try{
 for(let i=0;i<sessions;i++){const file=path.join(home,'sessions',`rollout-synthetic-${i}.jsonl`);files.push(file);await writeFile(file,JSON.stringify({type:'session_meta',payload:{id:`synthetic-${i}`,cwd:project,timestamp:new Date().toISOString(),cli_version:'synthetic-short-fixture'}})+'\n');}
 collector=new Collector(config,store,()=>{},home,claude,path.join(root,'inbox'));await collector.poll();let port=0;server=http.createServer((req,res)=>{const body=JSON.stringify(snapshotObservationBoundary(collector!.snapshot()));res.setHeader('Cache-Control','no-store');if(req.url==='/api/snapshot'){res.setHeader('Content-Type','application/json');res.end(body);}else if(req.url==='/api/events'){res.setHeader('Content-Type','text/event-stream');res.write('event: snapshot\ndata: '+body+'\n\n');}else{res.writeHead(404).end();}});await new Promise<void>(resolve=>server!.listen(0,'127.0.0.1',resolve));port=(server.address() as AddressInfo).port;if([4310,4311].includes(port))throw Error('Reserved port');send({type:'ready',sessions,portReserved:false});
 while(!stop){
  if(scenario==='unresponsive'){for(;;){/* watchdog owns and terminates only this thread */}}
  const at=new Date().toISOString();for(let i=0;i<files.length;i++)await appendFile(files[i],JSON.stringify({type:'event_msg',timestamp:at,payload:{type:'task_started',turn_id:`synthetic-turn-${cycles}`}})+'\n');
  await collector.poll();const snapshot=collector.snapshot();if(snapshot.sessions.length!==sessions||snapshot.lastSeq<=previousSeq)throw Error('Projection continuity');const rows=store.after(previousSeq);if(rows.length!==sessions)throw Error('Exact event multiset size');for(const row of rows){if(row.kind!=='turn.started'||seen.has(row.key)||row.projectId!=='synthetic'||!/^synthetic-\d+$/.test(row.sessionId)||row.turnId!==`synthetic-turn-${cycles}`)throw Error('Exact event identity');seen.add(row.key);}previousSeq=snapshot.lastSeq;
  const reply=await fetch(`http://127.0.0.1:${port}/api/snapshot`,{signal:AbortSignal.timeout(2000)});const json=await reply.json();if(!reply.ok||json.lastSeq!==previousSeq||json.sessions.length!==sessions)throw Error('Loopback snapshot continuity');
  const controller=new AbortController(),response=await fetch(`http://127.0.0.1:${port}/api/events`,{signal:controller.signal}),reader=response.body!.getReader();let frame='';try{while(!frame.includes('event: snapshot')||!frame.endsWith('\n\n')){const next=await reader.read();if(next.done)throw Error('Missing baseline');frame+=Buffer.from(next.value).toString('utf8');if(frame.length>2097152)throw Error('SSE bound');}if(!frame.includes('"lastSeq":'+previousSeq))throw Error('SSE continuity');frames++;}finally{controller.abort();await reader.cancel().catch(()=>{});}
  cycles++;send({type:'sample',cycles,events:seen.size,frames,lastSeq:previousSeq});await new Promise(resolve=>setTimeout(resolve,100));
 }
 send({type:'drained',cycles,events:seen.size,frames,lastSeq:previousSeq});
}catch{send({type:'failure',code:'fixture-failed'});process.exitCode=2;}
finally{await collector?.stop();server?.closeAllConnections();if(server)await new Promise<void>(resolve=>server!.close(()=>resolve()));store.close();send({type:'closed',cycles,events:seen.size,frames});parentPort!.close();}
