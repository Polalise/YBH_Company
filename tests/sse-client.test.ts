import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import http from 'node:http';
import {SseClient,getSseClient,waitSseClientIdle,SSE_QUEUE_LIMIT,SSE_STALL_MS,SSE_HEARTBEAT_MS} from '../server/sse-client.ts';
import {createBroadcast,createRequestHandler} from '../server/http.ts';
import {applySnapshotDelta,readBaseline} from '../shared/snapshot-delta.ts';
import type {Snapshot,Observation} from '../shared/contracts.ts';
class Peer extends EventEmitter{
 writableLength=0;destroyed=false;writableEnded=false;auto=true;accept=true;peak=0;chunks:Buffer[]=[];callbacks:Array<(error?:Error)=>void>=[];
 flushHeaders(){}
 setHeader(){}
 writeHead(status:number){assert.equal(status,200);}
 write(chunk:Buffer,callback:(error?:Error)=>void){this.chunks.push(Buffer.from(chunk));this.writableLength+=chunk.length;this.peak=Math.max(this.peak,this.writableLength);this.callbacks.push(callback);if(this.auto)queueMicrotask(()=>this.release());return this.accept;}
 release(drainFirst=false){const callback=this.callbacks.shift();if(!callback)return;this.writableLength=0;if(drainFirst)this.emit('drain');callback();if(!drainFirst)this.emit('drain');}
 destroy(){if(!this.destroyed){this.destroyed=true;this.emit('close');}return this;}
 response(){return this as unknown as http.ServerResponse;}
}
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const fixture:Snapshot={workspaceRoot:'F:/synthetic',projects:[],sessions:[],events:[],lastSeq:7,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
test('B preserves UTF-8 byte-for-byte in frames larger than the queue cap',async()=>{
 const peer=new Peer(),client=new SseClient(peer.response()),frame='data: '+JSON.stringify({text:('x'.repeat(4090)+'😀한글').repeat(300)})+'\n\n';
 assert(Buffer.byteLength(frame)>SSE_QUEUE_LIMIT);client.snapshot(frame);await client.idle();
 assert.deepEqual(Buffer.concat(peer.chunks),Buffer.from(frame));assert(peer.peak<=16*1024);assert(peer.peak<SSE_QUEUE_LIMIT);peer.destroy();assert.equal(client.view().stallTimer,false);
});
for(const drainFirst of [false,true])test('B orders replay, initial snapshot, latest replacement and heartbeat ('+drainFirst+')',async()=>{
 const peer=new Peer();peer.auto=false;peer.accept=false;let removed=0;const client=new SseClient(peer.response(),()=>removed++);
 client.start(['event: observation\ndata: {"seq":1}\n\n','event: observation\ndata: {"seq":2}\n\n','id: 2\nevent: snapshot\ndata: {"lastSeq":2}\n\n'][Symbol.iterator]());
 client.snapshot('id: 3\nevent: snapshot\ndata: {"lastSeq":3}\n\n');client.snapshot('id: 4\nevent: snapshot\ndata: {"lastSeq":4}\n\n');client.heartbeat();client.heartbeat();
 assert.equal(peer.chunks.length,1);assert.equal(client.view().pendingSnapshots,1);assert.equal(client.view().pendingHeartbeat,true);
 for(let i=0;i<20&&(peer.callbacks.length||client.view().initial||client.view().current||client.view().pendingSnapshots||client.view().pendingHeartbeat);i++){peer.release(drainFirst);await delay(0);}
 await client.idle();const body=Buffer.concat(peer.chunks).toString();assert(body.indexOf('"seq":1')<body.indexOf('"seq":2'));assert(body.indexOf('"seq":2')<body.indexOf('"lastSeq":2'));assert(body.indexOf('"lastSeq":2')<body.indexOf('"lastSeq":4'));assert(!body.includes('"lastSeq":3'));assert.equal((body.match(/observer alive/g)||[]).length,1);
 peer.destroy();assert.equal(removed,1);assert.equal(peer.listenerCount('drain'),0);assert.equal(client.view().heartbeatTimer,false);assert.equal(client.view().retryTimer,false);
});
test('B capacity guard bounds queued bytes and keeps only the latest pending snapshot',async()=>{
 const peer=new Peer();peer.writableLength=SSE_QUEUE_LIMIT-10;const client=new SseClient(peer.response());
 for(let i=0;i<10000;i++)client.snapshot('id: '+i+'\nevent: snapshot\ndata: {"lastSeq":'+i+'}\n\n');
 // The active first frame is immutable; only one additional unsent latest snapshot is kept.
 assert.equal(peer.chunks.length,0);assert.equal(client.view().pendingSnapshots,1);peer.writableLength=0;peer.emit('drain');await client.idle();const text=Buffer.concat(peer.chunks).toString();assert(text.includes('"lastSeq":0'));assert(text.includes('"lastSeq":9999'));assert.equal((text.match(/event: snapshot/g)||[]).length,2);assert(peer.peak<SSE_QUEUE_LIMIT);peer.destroy();
});
test('B stalls one peer at five seconds without delaying a healthy peer',async t=>{
 const logged=t.mock.method(console,'error',()=>{}),slow=new Peer(),fast=new Peer();slow.auto=false;slow.accept=false;const clients=new Set([slow.response(),fast.response()]);const send=createBroadcast(()=>fixture,clients);
 send(true);await waitSseClientIdle(fast.response());assert.equal(fast.chunks.length,1);assert.equal(clients.size,2);
 const end=Date.now()+SSE_STALL_MS+1500;while(!slow.destroyed){assert(Date.now()<end,'stalled peer was not disconnected');await delay(20);}
 assert.equal(clients.size,1);assert(clients.has(fast.response()));assert.equal(getSseClient(slow.response()).view().retryTimer,false);assert.equal(slow.listenerCount('drain'),0);assert.equal(logged.mock.calls.length,1);
 send(true);await waitSseClientIdle(fast.response());assert.equal(fast.chunks.length,2);fast.destroy();
});
test('U009 delayed delta progresses before stall, drops a stuck peer and resumes from a fresh baseline',async t=>{
 t.mock.timers.enable({apis:['setTimeout','setInterval']});
 const logged=t.mock.method(console,'error',()=>{});
 const clients=new Set<http.ServerResponse>(),cursors:number[]=[];
 let state=structuredClone(fixture);
 const snapshot=()=>state,publish=createBroadcast(snapshot,clients);
 const handler=createRequestHandler({port:45207,distRoot:'fixture',clients,snapshot,after:seq=>{cursors.push(seq);return [];}});
 async function connect(cursor:number){
  const peer=new Peer();peer.auto=false;
  t.after(()=>{peer.destroy();});
  const req:Pick<http.IncomingMessage,'method'|'url'|'headers'>={
   method:'GET',url:'/api/events?after=0&delta=1',headers:{host:'127.0.0.1:45207','last-event-id':String(cursor)}
  };
  await handler(req as http.IncomingMessage,peer.response());
  assert.ok(clients.has(peer.response()));
  return peer;
 }
 function data(peer:Peer,index:number,event:string){
  const frame=peer.chunks[index].toString();
  assert.ok(frame.includes('\nevent: '+event+'\ndata: '));
  return frame.split('\ndata: ')[1].trimEnd();
 }
 const send=(seq:number)=>{state={...state,lastSeq:seq};publish();};
 const first=await connect(7),base=readBaseline(data(first,0,'baseline'));
 first.release();send(8);send(9);send(10);
 assert.equal(first.chunks.length,2);
 t.mock.timers.tick(4999);
 assert.equal(first.destroyed,false);
 first.release();
 const eight=applySnapshotDelta(base,data(first,1,'delta'));
 assert.equal(eight.snapshot.lastSeq,8);
 const ten=applySnapshotDelta(eight,data(first,2,'delta'));
 assert.deepEqual(ten.snapshot,snapshotObservationBoundary(state));
 t.mock.timers.tick(4999);
 assert.equal(first.destroyed,false);
 first.release();send(11);send(12);
 t.mock.timers.tick(5000);
 assert.equal(first.destroyed,true);assert.equal(clients.size,0);
 assert.equal(getSseClient(first.response()).view().failure,'SSE client stalled');
 assert.equal(logged.mock.calls.length,1);
 const next=await connect(ten.snapshot.lastSeq);
 first.release(); // Late callback on the dead writer cannot send 12 or remove its replacement.
 assert.equal(first.chunks.length,4);assert.ok(clients.has(next.response()));
 const recovered=readBaseline(data(next,0,'baseline'));
 assert.deepEqual(recovered.snapshot,snapshotObservationBoundary(state));
 next.release();send(13);
 const patch=data(next,1,'delta');
 assert.throws(()=>applySnapshotDelta(ten,patch),/new baseline/);
 assert.deepEqual(applySnapshotDelta(recovered,patch).snapshot,snapshotObservationBoundary(state));
 next.release();next.destroy();
 assert.deepEqual(cursors,[7,10]);assert.equal(clients.size,0);
});
test('B peer close cancels replay and removes every owned timer/listener',()=>{
 const peer=new Peer();peer.auto=false;peer.accept=false;let returned=false,removed=0;function* replay(){try{yield 'event: observation\ndata: 1\n\n';yield 'event: observation\ndata: 2\n\n';}finally{returned=true;}}
 const client=new SseClient(peer.response(),()=>removed++);client.start(replay());client.snapshot('data: latest\n\n');peer.destroy();
 assert(returned);assert.equal(removed,1);const v=client.view();assert.equal(v.closed,true);assert.equal(v.pendingSnapshots,0);assert.equal(v.heartbeatTimer,false);assert.equal(v.stallTimer,false);assert.equal(v.retryTimer,false);for(const event of ['drain','close','finish','error'])assert.equal(peer.listenerCount(event),0);peer.release();assert.equal(peer.chunks.length,1);
});
async function server(t:any,after:(seq:number)=>Array<Observation&{seq:number}>){
 const clients=new Set<http.ServerResponse>();let handle:ReturnType<typeof createRequestHandler>;
 const srv=http.createServer((req,res)=>void handle(req,res));await new Promise<void>(r=>srv.listen(0,'127.0.0.1',r));const port=(srv.address() as {port:number}).port;
 handle=createRequestHandler({port,distRoot:'F:/unused-synthetic',snapshot:()=>({...fixture,lastSeq:9}),after,clients});
 t.after(async()=>{srv.closeAllConnections();await new Promise<void>(r=>srv.close(()=>r()));});return {port,clients};
}
test('B real reconnect preserves header cursor, replay order and initial authoritative snapshot; HEAD subscribes to nothing',async t=>{
 const cursors:number[]=[];const rows=[8,9].map(seq=>({seq,key:'k'+seq,sessionId:'s',projectId:'p',kind:'turn.started',activity:'neutral',summary:'synthetic',occurredAt:'2026-11-06T00:00:00Z',observedAt:'2026-11-06T00:00:00Z',evidence:{source:'rollout',file:'F:/synthetic',lineOffset:0,historical:false}})) as Array<Observation&{seq:number}>;
 const {port,clients}=await server(t,seq=>{cursors.push(seq);return rows;});
 await new Promise<void>((resolve,reject)=>{http.request({host:'127.0.0.1',port,path:'/api/events',method:'HEAD'},res=>{res.resume();res.on('end',resolve);}).on('error',reject).end();});assert.equal(clients.size,0);assert.deepEqual(cursors,[]);
 const body=await new Promise<string>((resolve,reject)=>{let text='';const req=http.get({host:'127.0.0.1',port,path:'/api/events?after=1',headers:{'Last-Event-ID':'7'}},res=>{res.on('data',b=>{text+=b.toString();if(text.includes('event: snapshot')&&text.endsWith('\n\n')){resolve(text);req.destroy();}});res.on('error',()=>{});});req.on('error',reject);});
 assert.deepEqual(cursors,[7]);assert(body.indexOf('"seq":8')<body.indexOf('"seq":9'));assert(body.indexOf('"seq":9')<body.indexOf('event: snapshot'));assert.match(body,/id: 9\nevent: snapshot/);
 const end=Date.now()+1000;while(clients.size&&Date.now()<end)await delay(10);assert.equal(clients.size,0);assert.equal(SSE_HEARTBEAT_MS,15000);
});
test('B asynchronous write callback errors remove only that peer and clean the writer',async t=>{
 t.mock.method(console,'error',()=>{});const peer=new Peer();peer.auto=false;let removed=0;const client=new SseClient(peer.response(),()=>removed++);
 client.snapshot('event: snapshot\ndata: {"lastSeq":1}\n\n');const callback=peer.callbacks.shift()!;callback(Error('synthetic socket error'));
 assert(peer.destroyed);assert.equal(removed,1);assert.equal(client.view().stallTimer,false);assert.equal(peer.listenerCount('drain'),0);await assert.rejects(client.idle(),/synthetic socket error/);
});
test('B heartbeat keeps the fifteen-second schedule and stops on close',async t=>{
 t.mock.timers.enable({apis:['setInterval']});const peer=new Peer(),client=new SseClient(peer.response());client.start([][Symbol.iterator]());
 t.mock.timers.tick(14999);assert.equal(peer.chunks.length,0);t.mock.timers.tick(1);await client.idle();assert.equal(Buffer.concat(peer.chunks).toString(),': observer alive\n\n');
 peer.destroy();t.mock.timers.tick(30000);assert.equal(peer.chunks.length,1);assert.equal(client.view().heartbeatTimer,false);
});
test('B invalid cursors do not read replay and a lazy replay beyond one thousand fails only its stream',async t=>{
 t.mock.method(console,'error',()=>{});let calls=0,returned=false,oversize=false;
 const row={seq:1,key:'owned',sessionId:'s',projectId:'p',kind:'turn.started',activity:'neutral',summary:'synthetic',occurredAt:'2026-11-06T00:00:00Z',observedAt:'2026-11-06T00:00:00Z',evidence:{source:'rollout',file:'F:/synthetic',lineOffset:0,historical:false}} as Observation&{seq:number};
 const {port,clients}=await server(t,()=>{calls++;if(!oversize)return [];return (function*(){try{for(let i=0;i<1001;i++)yield {...row,seq:i+1};}finally{returned=true;}})() as unknown as Array<Observation&{seq:number}>;});
 const read=(route:string,expectSnapshot:boolean)=>new Promise<string>((resolve,reject)=>{let body='';const req=http.get({host:'127.0.0.1',port,path:route},res=>{const finish=()=>resolve(body);res.on('data',chunk=>{body+=chunk.toString();if(expectSnapshot&&body.includes('event: snapshot')&&body.endsWith('\n\n')){resolve(body);req.destroy();}});res.on('aborted',finish);res.on('error',finish);res.on('end',finish);});req.on('error',expectSnapshot?reject:()=>resolve(body));});
 await read('/api/events?after=-1',true);await read('/api/events?after=invalid',true);assert.equal(calls,0);oversize=true;const body=await read('/api/events?after=0',false);assert(!body.includes('event: snapshot'));assert((body.match(/event: observation/g)||[]).length<=1000);assert.equal(calls,1);assert(returned);
 const end=Date.now()+1000;while(clients.size&&Date.now()<end)await delay(10);assert.equal(clients.size,0);
});
test('B real replay and initial snapshot can each exceed one MiB while the writable queue stays bounded',async t=>{
 const rows=Array.from({length:1000},(_,i)=>({seq:i+1,key:'owned-'+i,sessionId:'s',projectId:'p',kind:'turn.started',activity:'neutral',summary:'owned-'+('x'.repeat(1000))+'😀한글',occurredAt:'2026-11-06T00:00:00Z',observedAt:'2026-11-06T00:00:00Z',evidence:{source:'rollout',file:'F:/synthetic',lineOffset:i*128,historical:false}})) as Array<Observation&{seq:number}>;
 const state={...fixture,lastSeq:1000,events:rows},clients=new Set<http.ServerResponse>();let handle:ReturnType<typeof createRequestHandler>,peak=0,largestChunk=0;
 const srv=http.createServer((req,res)=>{const original=res.write.bind(res);res.write=((chunk:any,...args:any[])=>{largestChunk=Math.max(largestChunk,Buffer.byteLength(chunk));const accepted=(original as any)(chunk,...args);peak=Math.max(peak,res.writableLength);return accepted;}) as typeof res.write;void handle(req,res);});
 await new Promise<void>(r=>srv.listen(0,'127.0.0.1',r));const port=(srv.address() as {port:number}).port;handle=createRequestHandler({port,distRoot:'F:/synthetic',snapshot:()=>state,after:()=>rows,clients});
 t.after(async()=>{srv.closeAllConnections();await new Promise<void>(r=>srv.close(()=>r()));});
 const body=await new Promise<string>((resolve,reject)=>{let text='';const req=http.get({host:'127.0.0.1',port,path:'/api/events?after=0'},res=>{res.setEncoding('utf8');res.on('data',chunk=>{text+=chunk;if(text.includes('event: snapshot')&&text.endsWith('\n\n')){resolve(text);req.destroy();}});res.on('error',()=>{});});req.on('error',reject);req.setTimeout(5000,()=>req.destroy(Error('owned replay deadline')));});
 const blocks=body.trimEnd().split('\n\n'),replay=blocks.filter(x=>x.startsWith('event: observation')),snapshot=blocks.find(x=>x.includes('event: snapshot'))!;
 assert.equal(replay.length,1000);assert(Buffer.byteLength(replay.join('\n\n'))>SSE_QUEUE_LIMIT);assert(Buffer.byteLength(snapshot)>SSE_QUEUE_LIMIT);
 assert.deepEqual(replay.map(x=>JSON.parse(x.split('data: ')[1]).seq),rows.map(x=>x.seq));assert.equal(JSON.parse(snapshot.split('data: ')[1]).events[999].summary,rows[999].summary);
 assert(peak<=SSE_QUEUE_LIMIT);assert(largestChunk<=16*1024);const end=Date.now()+1000;while(clients.size&&Date.now()<end)await delay(10);assert.equal(clients.size,0);
 t.diagnostic(JSON.stringify({case:'B-real-large-replay',replayRecords:1000,receivedBytes:Buffer.byteLength(body),peakWritableBytes:peak,largestChunkBytes:largestChunk}));
});
function fullSnapshot():Snapshot{
 const events=Array.from({length:1050},(_,i)=>({seq:i+1,key:'owned-'+i,sessionId:'s'+i%30,projectId:'p'+i%3,kind:'tool.completed',activity:'reading',outcome:'succeeded',summary:'owned',occurredAt:'2026-11-06T00:00:00.000Z',observedAt:'2026-11-06T00:00:01.000Z',evidence:{source:'rollout',file:'F:/owned-synthetic/project/sessions/rollout.jsonl',lineOffset:i*512,historical:false}}));
 const s={workspaceRoot:'F:/owned-synthetic',projects:[],sessions:Array.from({length:30},(_,i)=>({id:'s'+i,provider:i%2?'claude':'codex',projectId:'p'+i%3,phase:'working',activeTools:{}})),events,lastSeq:1050,observer:{mode:'rollout',status:'watching',files:30,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'synthetic'}} as unknown as Snapshot;
 const padding=Math.max(0,Math.ceil((566000-Buffer.byteLength(JSON.stringify(snapshotObservationBoundary(s))))/1050));
 for(const event of events)event.summary+='x'.repeat(padding);
 const bytes=Buffer.byteLength(JSON.stringify(snapshotObservationBoundary(s)));
 assert(bytes>SSE_QUEUE_LIMIT/2&&bytes<SSE_QUEUE_LIMIT);return s;
}

test('B standalone product broadcasts drain two full snapshots without the A scheduler',async t=>{
 const snapshot=fullSnapshot();let peak=0,largest=0;const clients=new Set<http.ServerResponse>();
 const srv=http.createServer((_req,res)=>{const original=res.write.bind(res);res.write=((chunk:any,...args:any[])=>{largest=Math.max(largest,Buffer.byteLength(chunk));const accepted=(original as any)(chunk,...args);peak=Math.max(peak,res.writableLength);return accepted;}) as typeof res.write;
  res.writeHead(200,{'Content-Type':'text/event-stream'});clients.add(res);const send=createBroadcast(()=>snapshot,clients);send(true);snapshot.lastSeq++;send(true);
  waitSseClientIdle(res).then(()=>res.end(),()=>res.destroy());
 });
 await new Promise<void>(r=>srv.listen(0,'127.0.0.1',r));const port=(srv.address() as {port:number}).port;
 t.after(async()=>{srv.closeAllConnections();await new Promise<void>(r=>srv.close(()=>r()));});
 const body=await new Promise<string>((resolve,reject)=>{let text='';const req=http.get({host:'127.0.0.1',port,path:'/api/events'},res=>{res.setEncoding('utf8');res.on('data',chunk=>text+=chunk);res.on('end',()=>resolve(text));res.on('error',reject);});req.on('error',reject);req.setTimeout(5000,()=>req.destroy(Error('owned standalone deadline')));});
 const frames=body.trimEnd().split('\n\n').filter(x=>x.includes('event: snapshot'));assert.equal(frames.length,2);assert.deepEqual(frames.map(x=>JSON.parse(x.split('data: ')[1]).lastSeq),[1050,1051]);assert(peak<SSE_QUEUE_LIMIT);assert(largest<=16*1024);assert.equal(clients.size,0);
 t.diagnostic(JSON.stringify({case:'B-standalone-two-full-frames',receivedBytes:Buffer.byteLength(body),peakWritableBytes:peak,largestChunkBytes:largest,AUsed:false}));
});
