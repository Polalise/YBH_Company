/** Frozen single Node leaf. Synthetic data only; native controller owns all OS guards. */
import cp from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {mkdir,appendFile,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {performance} from 'node:perf_hooks';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import type {OfficeConfig} from '../shared/contracts.ts';

for(const key of ['spawn','spawnSync','exec','execSync','execFile','execFileSync','fork'] as const)
  (cp as unknown as Record<string,unknown>)[key]=()=>{throw Error('Native soak leaf cannot create processes');};
syncBuiltinESMExports();
const [mode,root,nonce,...extra]=process.argv.slice(2);
if(mode!=='--owned-native'||!root||!path.isAbsolute(root)||!/^([a-f0-9]{64})$/.test(nonce??'')||extra.length)throw Error('Owned leaf arguments refused');
const configBytes=await readFile(path.join(root,'leaf.config'));
if(configBytes.length>256)throw Error('Leaf config size');
const config=JSON.parse(configBytes.toString()) as {nonce:string;sessions:number};
if(config.nonce!==nonce||![10,30].includes(config.sessions)||Object.keys(config).sort().join(',')!=='nonce,sessions')throw Error('Leaf config refused');
const sessions=config.sessions;
let stop=false,input='',cycles=0,events=0,frames=0,previousSeq=0;
const send=(type:string,fields:Record<string,unknown>={})=>process.stdout.write(JSON.stringify({type,nonce,...fields})+'\n');
// EOF, malformed frames and overflow are sticky stop, never permission to continue.
process.stdin.setEncoding('ascii');
process.stdin.on('data',(chunk:string)=>{input+=chunk;if(input.length>512){stop=true;return;}let end;while((end=input.indexOf('\n'))>=0){const line=input.slice(0,end).replace(/\r$/,'');input=input.slice(end+1);if(line==='STOP '+nonce)stop=true;else stop=true;}});
process.stdin.on('end',()=>{stop=true;});process.stdin.on('error',()=>{stop=true;});
const home=path.join(root,'codex'),project=path.join(root,'project'),claude=path.join(root,'claude');
await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(project);await mkdir(path.join(claude,'projects'),{recursive:true});
const office:OfficeConfig={workspaceRoot:root,projects:[{id:'synthetic',name:'Synthetic owned soak',root:project,floor:1,color:'#123456',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:30,maxInitialBytes:1048576}};
const store=new Store(path.join(root,'fixture.sqlite'));let collector:Collector|undefined,server:http.Server|undefined;
const files:string[]=[];let failure=false;
try{
  for(let i=0;i<sessions;i++){const file=path.join(home,'sessions',`rollout-synthetic-${i}.jsonl`);files.push(file);await writeFile(file,JSON.stringify({type:'session_meta',payload:{id:`synthetic-${i}`,cwd:project,timestamp:new Date().toISOString(),cli_version:'synthetic-native-fixture'}})+'\n',{flag:'wx'});}
  collector=new Collector(office,store,()=>{},home,claude,path.join(root,'inbox'));await collector.poll();
  server=http.createServer((req,res)=>{const body=JSON.stringify(snapshotObservationBoundary(collector!.snapshot()));res.setHeader('Cache-Control','no-store');if(req.url==='/api/snapshot'){res.setHeader('Content-Type','application/json');res.end(body);}else if(req.url==='/api/events'){res.setHeader('Content-Type','text/event-stream');res.write('event: snapshot\ndata: '+body+'\n\n');}else res.writeHead(404).end();});
  await new Promise<void>(resolve=>server!.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string'||[4310,4311].includes(address.port))throw Error('Reserved port');const port=address.port;
  send('ready',{sessions,cadenceMs:5000});
  while(!stop){
    const at=new Date().toISOString();for(const file of files)await appendFile(file,JSON.stringify({type:'event_msg',timestamp:at,payload:{type:'task_started',turn_id:`synthetic-turn-${cycles}`}})+'\n');
    await collector.poll();const snapshot=collector.snapshot();if(snapshot.sessions.length!==sessions||snapshot.lastSeq<=previousSeq)throw Error('Projection continuity');
    // Exact expected cycle identities plus strictly increasing global seq prove no repeats
    // without retaining an unbounded all-run Set in memory.
    const rows=store.after(previousSeq),cycleSessions=new Set<string>();
    if(rows.length!==sessions)throw Error('Cycle event multiset');
    for(const row of rows){if(row.kind!=='turn.started'||row.projectId!=='synthetic'||!/^synthetic-\d+$/.test(row.sessionId)||Number(row.sessionId.slice(10))>=sessions||row.turnId!==`synthetic-turn-${cycles}`||cycleSessions.has(row.sessionId)||row.seq<=previousSeq)throw Error('Cycle identity');cycleSessions.add(row.sessionId);}
    previousSeq=snapshot.lastSeq;events+=rows.length;
    const response=await fetch(`http://127.0.0.1:${port}/api/snapshot`,{signal:AbortSignal.timeout(2000)}),json=await response.json() as {lastSeq:number;sessions:unknown[]};if(!response.ok||json.lastSeq!==previousSeq||json.sessions.length!==sessions)throw Error('Snapshot continuity');
    const abort=new AbortController(),sse=await fetch(`http://127.0.0.1:${port}/api/events`,{signal:abort.signal}),reader=sse.body!.getReader();let frame='';
    try{while(!frame.endsWith('\n\n')){const next=await reader.read();if(next.done)throw Error('SSE baseline absent');frame+=Buffer.from(next.value).toString('utf8');if(frame.length>2097152)throw Error('SSE bound');}const data=JSON.parse(frame.split('data: ')[1]) as {lastSeq:number};if(!sse.ok||!frame.startsWith('event: snapshot\n')||data.lastSeq!==previousSeq)throw Error('SSE continuity');frames++;}finally{abort.abort();await reader.cancel().catch(()=>{});}
    cycles++;send('sample',{cycles,events,frames,lastSeq:previousSeq});
    const next=performance.now()+5000;while(!stop&&performance.now()<next)await new Promise(resolve=>setTimeout(resolve,100));
  }
  send('drained',{cycles,events,frames,lastSeq:previousSeq});
}catch{failure=true;send('failure',{reason:'fixture-failed'});}
finally{
  try{await collector?.stop();server?.closeAllConnections();if(server)await new Promise<void>(resolve=>server!.close(()=>resolve()));store.close();}catch{failure=true;}
  await writeFile(path.join(root,'leaf-result.json'),JSON.stringify({schema:1,scope:'synthetic-node-leaf',sessions,cadenceMs:5000,cycles,events,frames,lastSeq:previousSeq,closed:!failure,longAcceptance:false,modelCalls:0})+'\n',{flag:'wx'});
  send('closed',{cycles,events,frames,success:!failure});process.stdin.destroy();if(failure)process.exitCode=2;
}
