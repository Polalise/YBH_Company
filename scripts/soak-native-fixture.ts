/** Frozen single Node leaf. Synthetic data only; native controller owns all OS guards. */
import cp from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {mkdir,appendFile,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {monitorEventLoopDelay,performance} from 'node:perf_hooks';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import type {OfficeConfig,Snapshot} from '../shared/contracts.ts';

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
const ciTelemetry=process.env.YBH_SOAK_CI_TELEMETRY==='1';
const expectedSessions=new Set(Array.from({length:sessions},(_,i)=>`synthetic-${i}`));
let stop=false,input='',cycles=0,events=0,frames=0,previousSeq=0;
const send=(type:string,fields:Record<string,unknown>={})=>process.stdout.write(JSON.stringify({type,nonce,...fields})+'\n');
const loopDelay=ciTelemetry?monitorEventLoopDelay({resolution:20}):undefined;
loopDelay?.enable();
const roundMs=(value:number)=>Math.round(value*1000)/1000;
const generated={rss:0,sample:0};
const lastWrite:Partial<Record<keyof typeof generated,{sequence:number;callbackMs:number}>>={};
let phase:{name:string;startedMonoMs:number}|undefined;
let stages:Record<string,number>={};
function enterPhase(name:string){
  if(!ciTelemetry)return;
  const now=performance.now();
  if(phase)stages[phase.name]=now-phase.startedMonoMs;
  phase={name,startedMonoMs:now};
}
function sendTimed(type:keyof typeof generated,fields:Record<string,unknown>){
  if(!ciTelemetry){send(type,fields);return;}
  const sequence=++generated[type],generatedMonoMs=performance.now();
  const previous=lastWrite[type];
  // Keep the 1 Hz frames small enough for the existing all-run output budget.
  const timing=[sequence,roundMs(generatedMonoMs),Date.now(),performance.timeOrigin,
    process.stdout.writableLength,previous?.sequence??null,previous?.callbackMs??null];
  process.stdout.write(JSON.stringify({type,nonce,...fields,timing})+'\n',()=>{
    lastWrite[type]={sequence,callbackMs:roundMs(performance.now()-generatedMonoMs)};
  });
}
function reportRss(final=false,rssTimerDelayMs?:number){
  sendTimed('rss',{rssBytes:process.memoryUsage.rss(),final,
    rssTimerDelayMs:rssTimerDelayMs===undefined?undefined:roundMs(rssTimerDelayMs),
    phase:phase&&[phase.name,roundMs(phase.startedMonoMs)],
    loopDelayMaxMs:loopDelay?.count?loopDelay.max/1e6:null});
  loopDelay?.reset();
}
let nextRss=performance.now()+1000;
const rssTimer=ciTelemetry?setInterval(()=>{
  const now=performance.now();
  reportRss(false,Math.max(0,now-nextRss));
  nextRss=now+1000;
},1000).unref():undefined;
// EOF, malformed frames and overflow are sticky stop, never permission to continue.
process.stdin.setEncoding('ascii');
process.stdin.on('data',(chunk:string)=>{input+=chunk;if(input.length>512){stop=true;return;}let end;while((end=input.indexOf('\n'))>=0){const line=input.slice(0,end).replace(/\r$/,'');input=input.slice(end+1);if(line==='STOP '+nonce)stop=true;else stop=true;}});
process.stdin.on('end',()=>{stop=true;});process.stdin.on('error',()=>{stop=true;});
const home=path.join(root,'codex'),project=path.join(root,'project'),claude=path.join(root,'claude');
await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(project);await mkdir(path.join(claude,'projects'),{recursive:true});
const office:OfficeConfig={workspaceRoot:root,projects:[{id:'synthetic',name:'Synthetic owned soak',root:project,floor:1,color:'#123456',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:30,maxInitialBytes:1048576}};
const store=new Store(path.join(root,'fixture.sqlite'));let collector:Collector|undefined,server:http.Server|undefined;
const files:string[]=[];let failure=false,outputMismatch=false;
function checkOutput(value:unknown,previousCycleSeq:number,lastSeq:number,cycleTurnId:string,rows:ReturnType<Store['after']>){
  if(!value||typeof value!=='object')throw Error('Invalid output');
  const {sessions:projectedSessions,events:projectedEvents,lastSeq:projectedSeq}=value as Partial<Snapshot>;
  if(projectedSeq!==lastSeq||!Array.isArray(projectedSessions)||!Array.isArray(projectedEvents))throw Error('Output continuity');
  const remainingSessions=new Set(expectedSessions);
  for(const session of projectedSessions){if(!remainingSessions.delete(session?.id))throw Error('Unexpected or duplicate output session');}
  if(remainingSessions.size)throw Error('Missing output session');
  const expectedEvents=new Map(rows.map(row=>[row.key,row])),seenEvents=new Set<string>();
  for(const event of projectedEvents){
    if(!event||!Number.isSafeInteger(event.seq))throw Error('Invalid output event');
    if(event.seq<=previousCycleSeq&&event.turnId!==cycleTurnId&&!expectedEvents.has(event.key))continue;
    const expected=expectedEvents.get(event.key);
    if(!expected||seenEvents.has(event.key)||event.seq!==expected.seq||event.sessionId!==expected.sessionId||event.turnId!==cycleTurnId||
        event.kind!==expected.kind||event.projectId!==expected.projectId)throw Error('Unexpected or duplicate output cycle key');
    seenEvents.add(event.key);
  }
  if(seenEvents.size!==expectedEvents.size)throw Error('Missing output cycle key');
}
try{
  for(let i=0;i<sessions;i++){const file=path.join(home,'sessions',`rollout-synthetic-${i}.jsonl`);files.push(file);await writeFile(file,JSON.stringify({type:'session_meta',payload:{id:`synthetic-${i}`,cwd:project,timestamp:new Date().toISOString(),cli_version:'synthetic-native-fixture'}})+'\n',{flag:'wx'});}
  collector=new Collector(office,store,()=>{},home,claude,path.join(root,'inbox'));await collector.poll();
  server=http.createServer((req,res)=>{const body=JSON.stringify(snapshotObservationBoundary(collector!.snapshot()));res.setHeader('Cache-Control','no-store');if(req.url==='/api/snapshot'){res.setHeader('Content-Type','application/json');res.end(body);}else if(req.url==='/api/events'){res.setHeader('Content-Type','text/event-stream');res.write('event: snapshot\ndata: '+body+'\n\n');}else res.writeHead(404).end();});
  await new Promise<void>(resolve=>server!.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string'||[4310,4311].includes(address.port))throw Error('Reserved port');const port=address.port;
  send('ready',{sessions,cadenceMs:5000});
  if(ciTelemetry)reportRss();
  let next=performance.now();
  while(!stop){
    const cycleStartDelayMs=ciTelemetry?Math.max(0,performance.now()-next):undefined;
    enterPhase('jsonl');
    const at=new Date().toISOString(),cycleTurnId=`synthetic-turn-${cycles}`;for(const file of files)await appendFile(file,JSON.stringify({type:'event_msg',timestamp:at,payload:{type:'task_started',turn_id:cycleTurnId}})+'\n');
    enterPhase('collectorSqlite');
    await collector.poll();const snapshot=collector.snapshot();
    // Exact expected cycle identities plus strictly increasing global seq prove no repeats
    // without retaining an unbounded all-run Set in memory.
    const previousCycleSeq=previousSeq,rows=store.after(previousCycleSeq),cycleSessions=new Set<string>(),cycleKeys=new Set<string>();
    let duplicate=0,invalidKeys=0,outOfOrder=0,lastRowSeq=previousSeq;
    for(const row of rows){
      if(row.kind!=='turn.started'||row.projectId!=='synthetic'||!expectedSessions.has(row.sessionId)||row.turnId!==cycleTurnId||(ciTelemetry&&!/^[a-f0-9]{64}$/.test(row.key)))invalidKeys++;
      else if(cycleSessions.has(row.sessionId)||(ciTelemetry&&cycleKeys.has(row.key)))duplicate++;
      else cycleSessions.add(row.sessionId);
      if(ciTelemetry)cycleKeys.add(row.key);
      if(row.seq<=lastRowSeq)outOfOrder++;
      lastRowSeq=row.seq;
    }
    const missing=sessions-cycleSessions.size,sequenceMismatch=Number(snapshot.lastSeq!==lastRowSeq||snapshot.lastSeq<=previousSeq||snapshot.sessions.length!==sessions);
    if(ciTelemetry)send('integrity',{cycle:cycles+1,rows:rows.length,previousSeq,lastRowSeq,snapshotSeq:snapshot.lastSeq,missing,duplicate,invalidKeys,outOfOrder,sequenceMismatch});
    if(snapshot.sessions.length!==sessions||snapshot.lastSeq<=previousSeq)throw Error('Projection continuity');
    if(rows.length!==sessions||missing||duplicate||invalidKeys||outOfOrder||(ciTelemetry&&sequenceMismatch))throw Error('Cycle identity or sequence');
    previousSeq=snapshot.lastSeq;events+=rows.length;
    outputMismatch=true;
    enterPhase('snapshot');
    const response=await fetch(`http://127.0.0.1:${port}/api/snapshot`,{signal:AbortSignal.timeout(2000)});
    if(!response.ok)throw Error('Snapshot continuity');
    checkOutput(await response.json(),previousCycleSeq,previousSeq,cycleTurnId,rows);
    enterPhase('sse');
    const abort=new AbortController(),sse=await fetch(`http://127.0.0.1:${port}/api/events`,{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(2000)])}),reader=sse.body!.getReader();let frame='';
    try{while(!frame.endsWith('\n\n')){const next=await reader.read();if(next.done)throw Error('SSE baseline absent');frame+=Buffer.from(next.value).toString('utf8');if(frame.length>2097152)throw Error('SSE bound');}const prefix='event: snapshot\ndata: ';if(!sse.ok||!frame.startsWith(prefix))throw Error('SSE continuity');checkOutput(JSON.parse(frame.slice(prefix.length,-2)),previousCycleSeq,previousSeq,cycleTurnId,rows);frames++;}finally{abort.abort();await reader.cancel().catch(()=>{});}
    enterPhase('cadenceWait');
    outputMismatch=false;cycles++;sendTimed('sample',{cycles,events,frames,lastSeq:previousSeq,
      ...(ciTelemetry?{stages,cycleStartDelayMs}:{})});
    stages={};
    next=performance.now()+5000;while(!stop&&performance.now()<next)await new Promise(resolve=>setTimeout(resolve,100));
  }
  send('drained',{cycles,events,frames,lastSeq:previousSeq});
}catch{failure=true;send('failure',{reason:'fixture-failed',...(ciTelemetry?{outputMismatch}:{})});}
finally{
  try{await collector?.stop();server?.closeAllConnections();if(server)await new Promise<void>(resolve=>server!.close(()=>resolve()));store.close();}catch{failure=true;}
  await writeFile(path.join(root,'leaf-result.json'),JSON.stringify({schema:1,scope:'synthetic-node-leaf',sessions,cadenceMs:5000,cycles,events,frames,lastSeq:previousSeq,closed:!failure,longAcceptance:false,modelCalls:0})+'\n',{flag:'wx'});
  if(rssTimer){clearInterval(rssTimer);reportRss(true);loopDelay?.disable();}
  send('closed',{cycles,events,frames,success:!failure});process.stdin.destroy();if(failure)process.exitCode=2;
}
