import {EventEmitter} from 'node:events';
import {waitSseClientIdle} from '../server/sse-client.ts';
function fakeSseClient(chunks:string[],fail=false,onDestroy=()=>{}):http.ServerResponse{
 const event=new EventEmitter();return Object.assign(event,{writableLength:0,destroyed:false,writableEnded:false,flushHeaders(){},write(chunk:any,callback?:(error?:Error)=>void){if(fail)throw Error('closed socket');chunks.push(Buffer.isBuffer(chunk)?chunk.toString('utf8'):String(chunk));queueMicrotask(()=>callback?.());return true;},destroy(){onDestroy();event.emit('close');return event;}}) as unknown as http.ServerResponse;
}
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { BOARD_BODY_LIMIT,createBroadcast,createRequestHandler,type RequestHandlerOptions } from '../server/http.ts';
import { createBoardEditor,BOARD_BYTE_LIMIT,BoardError } from '../server/board.ts';
import { linkUpdatePayload } from '../src/board-api.ts';
import { Store } from '../server/store.ts';
import {createDirectoryEditor} from '../server/directory.ts';
import type { Observation,OfficeConfig,Session,Snapshot } from '../shared/contracts.ts';

type Reply={status?:number;headers:http.IncomingHttpHeaders;body:string;complete:boolean;error?:string};
const fixture:Snapshot={workspaceRoot:'/workspace',projects:[],sessions:[],events:[],lastSeq:7,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
const observation={key:'k',sessionId:'s',projectId:'p',occurredAt:'2026-10-20T00:00:00.000Z',observedAt:'2026-10-20T00:00:00.000Z',kind:'turn.started',activity:'neutral',summary:'요청 처리 시작',evidence:{source:'rollout',file:'f',lineOffset:0,historical:true},seq:1} satisfies Observation&{seq:number};
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

test('GitHub reads preserve host/origin/method boundaries; HEAD and malformed IDs never query remotely',async t=>{
  let calls=0;const {port}=await serve(t,{github:async(id,force)=>{calls++;assert.equal(id,'task');assert.equal(force,true);return {url:'https://github.com/example/project/pull/1',state:'ready',stale:false,attemptedAt:'2026-10-28T00:00:00Z',refreshAfter:'2026-10-28T00:01:00Z'};}});
  const refusals:Parameters<typeof request>[2][]=[{headers:{host:'evil.example'}},{headers:{origin:'https://evil.example'}},{method:'POST'}];
  for(const options of refusals)assert.ok([403,405].includes((await request(port,'/api/github?taskId=task&refresh=1',options)).status!));
  assert.equal((await request(port,'/api/github?taskId=task',{method:'HEAD'})).status,200);
  assert.equal((await request(port,'/api/github')).status,400);assert.equal(calls,0);
  const response=await request(port,'/api/github?taskId=task&refresh=1');assert.equal(response.status,200);assert.equal(response.headers['cache-control'],'no-store');assert.equal(calls,1);
});
test('async PR validation rejects before board editing, and valid writes use the existing origin contract',async t=>{
  const order:string[]=[];let reject=true;
  const {port}=await serve(t,{validateBoard:async()=>{await delay(5);order.push('validate');if(reject)throw new BoardError('PR 대상 저장소 불일치');},editBoard:()=>{order.push('save');return {revision:1};}});
  const options={method:'POST',headers:{origin:`http://127.0.0.1:${port}`,'content-type':'application/json','x-office-intent':'manual'},body:JSON.stringify({type:'task.save',data:{}})};
  const refused=await request(port,'/api/board',options);assert.equal(refused.status,400);assert.deepEqual(order,['validate']);
  reject=false;assert.equal((await request(port,'/api/board',options)).status,200);assert.deepEqual(order,['validate','validate','save']);
});
test('unlinked GitHub reads return explicit errors; unexpected failures never expose raw output',async t=>{
  let missing=true;const {port}=await serve(t,{github:async()=>{if(missing)throw new BoardError('PR 연결 없음',404);throw Error('TOP_SECRET gh token');}});
  const absent=await request(port,'/api/github?taskId=missing');assert.equal(absent.status,404);assert.equal(JSON.parse(absent.body).error,'PR 연결 없음');
  missing=false;const failed=await request(port,'/api/github?taskId=task');assert.equal(failed.status,500);assert.ok(!failed.body.includes('TOP_SECRET'));
});

function request(port:number,pathname:string,options:{method?:string;headers?:Record<string,string>;body?:string|Buffer;agent?:http.Agent;timeoutMs?:number}={}):Promise<Reply>{
  return new Promise(resolve=>{let replied=false;
    const req=http.request({host:'127.0.0.1',port,path:pathname,method:options.method||'GET',agent:options.agent||false,headers:{host:`127.0.0.1:${port}`,...options.headers}},res=>{replied=true;
      let body='';res.setEncoding('utf8');res.on('data',chunk=>{body+=chunk;});
      // An aborted response surfaces as incomplete rather than as a test crash.
      res.on('error',()=>{});res.on('close',()=>resolve({status:res.statusCode,headers:res.headers,body,complete:res.complete}));
    });
    // Once a reply has arrived it settles the request, even if the server then closes while the body is still uploading.
    req.on('error',error=>{if(!replied)resolve({headers:{},body:'',complete:false,error:(error as NodeJS.ErrnoException).code||error.message});});
    if(options.timeoutMs)req.setTimeout(options.timeoutMs,()=>req.destroy(new Error('Request timed out')));
    req.end(options.body);
  });
}
// Opens an event stream and resolves with its first chunk; the caller closes it.
function openStream(port:number,pathname:string):Promise<{status?:number;headers:http.IncomingHttpHeaders;first:string;close:()=>void}>{
  return new Promise((resolve,reject)=>{
    const req=http.request({host:'127.0.0.1',port,path:pathname,agent:false,headers:{host:`127.0.0.1:${port}`}},res=>{
      res.setEncoding('utf8');res.on('error',()=>{});
      res.once('data',chunk=>resolve({status:res.statusCode,headers:res.headers,first:String(chunk),close:()=>req.destroy()}));
    });
    req.on('error',reject);req.end();
  });
}
async function serve(t:{after:(fn:()=>Promise<void>)=>void},options:Partial<RequestHandlerOptions>={}){
  const dir=await mkdtemp(path.join(tmpdir(),'office-http-')),distRoot=path.join(dir,'dist');
  await mkdir(distRoot);await writeFile(path.join(distRoot,'index.html'),'<p>office</p>');await writeFile(path.join(distRoot,'app.js'),'export {};');
  await writeFile(path.join(dir,'secret.txt'),'TOP SECRET');
  const server=http.createServer();await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=(server.address() as AddressInfo).port,clients=new Set<http.ServerResponse>();
  server.on('request',createRequestHandler({port,distRoot,snapshot:()=>fixture,after:()=>[],clients,...options}));
  t.after(async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));await rm(dir,{recursive:true,force:true});});
  return {port,clients};
}
// Collects unhandled rejections and uncaught exceptions raised while the body runs.
async function watchProcess(body:()=>Promise<void>){
  const failures:unknown[]=[],record=(error:unknown)=>{failures.push(error);};
  process.on('unhandledRejection',record);process.on('uncaughtException',record);
  try{await body();await delay(30);}finally{process.off('unhandledRejection',record);process.off('uncaughtException',record);}
  assert.deepEqual(failures,[]);
}

test('host, origin, method, API and static path checks behave as before the move',async t=>{
  const {port}=await serve(t);
  assert.deepEqual(await request(port,'/api/snapshot',{headers:{host:'evil.example'}}).then(r=>[r.status,r.body]),[403,'Forbidden host']);
  assert.deepEqual(await request(port,'/api/snapshot',{headers:{host:`127.0.0.1:${port+1}`}}).then(r=>r.status),403);
  assert.deepEqual(await request(port,'/api/snapshot',{headers:{origin:'http://evil.example'}}).then(r=>[r.status,r.body]),[403,'Forbidden origin']);
  assert.equal((await request(port,'/api/snapshot',{headers:{origin:`https://127.0.0.1:${port}`}})).status,403);
  assert.equal((await request(port,'/api/snapshot',{headers:{host:`localhost:${port}`,origin:`http://localhost:${port}`}})).status,200);
  const post=await request(port,'/api/snapshot',{method:'POST'});assert.equal(post.status,405);assert.equal(post.headers.allow,'GET, HEAD');
  const ok=await request(port,'/api/snapshot');
  assert.equal(ok.status,200);assert.equal(ok.headers['content-type'],'application/json; charset=utf-8');assert.equal(ok.headers['cache-control'],'no-store');
  assert.equal(ok.headers['x-content-type-options'],'nosniff');assert.equal(ok.headers['referrer-policy'],'no-referrer');assert.deepEqual(JSON.parse(ok.body),fixture);
  assert.equal((await request(port,'/api/unknown')).status,404);
  const index=await request(port,'/');assert.equal(index.status,200);assert.equal(index.body,'<p>office</p>');assert.equal(index.headers['content-type'],'text/html; charset=utf-8');
  assert.equal((await request(port,'/deep/route')).body,'<p>office</p>');
  assert.equal((await request(port,'/app.js')).headers['content-type'],'text/javascript; charset=utf-8');
  assert.equal((await request(port,'/missing.js')).status,404);
  // Raw and encoded traversal are refused before URL normalization or file access.
  for(const [target,status] of [['/..%2fsecret.txt',403],['/%2e%2e%2fsecret.txt',403],['/..%2f..%2fsecret.txt',403],['/../secret.txt',403],['/%2e%2e/secret.txt',403],['/..%5csecret.txt',403]] as const){
    const reply=await request(port,target);assert.equal(reply.status,status,target);assert.ok(!reply.body.includes('TOP SECRET'),target);
  }
});

test('HEAD on the event stream completes without a subscriber, replay or snapshot work',async t=>{
  let snapshots=0,replays=0;
  const {port,clients}=await serve(t,{snapshot:()=>{snapshots++;return fixture;},after:()=>{replays++;return [observation];}});
  const reply=await request(port,'/api/events?after=0',{method:'HEAD',timeoutMs:1000});
  assert.equal(reply.status,200);assert.equal(reply.complete,true);assert.equal(reply.body,'');
  assert.equal(reply.headers['content-type'],'text/event-stream; charset=utf-8');
  assert.equal(clients.size,0);assert.equal(snapshots,0);assert.equal(replays,0);
  const stream=await openStream(port,'/api/events?after=0');
  try{assert.match(stream.first,/event: observation/);assert.equal(clients.size,1);assert.equal(snapshots,1);assert.equal(replays,1);}
  finally{stream.close();}
  for(let i=0;i<100&&clients.size;i++)await delay(10);assert.equal(clients.size,0);
  for(const route of ['/api/snapshot','/app.js']){
    const head=await request(port,route,{method:'HEAD',timeoutMs:1000});assert.equal(head.status,200);assert.equal(head.complete,true);assert.equal(head.body,'');
  }
});

test('a failing event stream drops only that connection without crashing; the server keeps serving',async t=>{
  const logged=t.mock.method(console,'error',()=>{});
  let failSnapshot=false,failAfter=false,partial=false;
  const {port,clients}=await serve(t,{
    snapshot:()=>{if(failSnapshot)throw new Error('snapshot failed');return fixture;},
    after:()=>{
      if(failAfter)throw new Error('store failed');
      // Yields one event so a body chunk has been written before the failure.
      if(partial)return (function*(){yield observation;throw new Error('store failed mid-stream');})() as unknown as (Observation&{seq:number})[];
      return [];
    },
  });
  await watchProcess(async()=>{
    failSnapshot=true;let reply=await request(port,'/api/events');assert.equal(reply.complete,false);assert.equal(clients.size,0);failSnapshot=false;
    failAfter=true;reply=await request(port,'/api/events?after=0');assert.equal(reply.complete,false);assert.equal(clients.size,0);failAfter=false;
    // Whether the written chunk reaches the client before the reset depends on socket buffering; either way the stream never completes.
    partial=true;reply=await request(port,'/api/events?after=0');partial=false;
    assert.equal(reply.complete,false);assert.doesNotMatch(reply.body,/event: snapshot/);assert.equal(clients.size,0);
    assert.equal((await request(port,'/api/snapshot')).status,200);
    const stream=await openStream(port,'/api/events');
    assert.equal(stream.status,200);assert.equal(stream.headers['content-type'],'text/event-stream; charset=utf-8');assert.match(stream.first,/event: snapshot/);assert.equal(clients.size,1);
    stream.close();for(let i=0;i<100&&clients.size;i++)await delay(10);assert.equal(clients.size,0);
  });
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] request failed').length,2);
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] event stream write failed').length,1);
});

test('an exception before headers are sent answers 500 and is logged',async t=>{
  const logged=t.mock.method(console,'error',()=>{});let fail=true;
  const {port}=await serve(t,{snapshot:()=>{if(fail)throw new Error('snapshot failed');return fixture;}});
  await watchProcess(async()=>{
    assert.deepEqual(await request(port,'/api/snapshot').then(r=>[r.status,r.body]),[500,'Local observer error']);
    // Malformed URL bytes are a refusal, not a server exception or diagnostic.
    assert.deepEqual(await request(port,'/%E0%A4%A').then(r=>[r.status,r.body]),[403,'']);
    fail=false;assert.equal((await request(port,'/api/snapshot')).status,200);
  });
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] request failed').length,1);
});

test('projection changes broadcast even when event seq and activity time are unchanged',async t=>{
  t.mock.method(Date,'now',()=>1793010000000);const chunks:string[]=[];
  const actor:Session={id:'s',projectId:'p',checkout:'fixture',version:'fixture',phase:'returned',activity:'neutral',summary:'returned',lastEventAt:'2026-10-26T00:00:00Z',lastObservedAt:'2026-10-26T00:00:00Z',activeTools:{}};
  let current:Snapshot={...fixture,sessions:[actor]};
  const client=fakeSseClient(chunks);
  const broadcast=createBroadcast(()=>current,new Set([client]));broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,1);
  current={...current,sessions:[{...actor,phase:'unknown',summary:'기록 파일 교체 · 상태 재확인'}]};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,2);
  assert.match(chunks[1],/"phase":"unknown"/);assert.match(chunks[1],/^id: 7\n/);
  current={...current,sessions:[{...actor,phase:'active',activity:'reading',activeTools:{a:'reading'}}]};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,3);
  broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,3);
});

test('hook errors and queue changes broadcast without refreshing unchanged poll timestamps',async()=>{
  let current:Snapshot={...fixture,observer:{...fixture.observer,hooks:{status:'watching',accepted:0,rejected:0,pending:0}}};const chunks:string[]=[];
  const client=fakeSseClient(chunks);
  const broadcast=createBroadcast(()=>current,new Set([client]));broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,1);
  current={...current,observer:{...current.observer,hooks:{...current.observer.hooks!,lastPollAt:'2026-10-28T01:00:00Z'}}};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,1);
  current={...current,observer:{...current.observer,hooks:{...current.observer.hooks!,pending:1}}};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,2);
  current={...current,observer:{...current.observer,hooks:{...current.observer.hooks!,status:'error',error:'수신함 오류'}}};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,3);assert.match(chunks[2],/수신함 오류/);assert.equal(current.observer.status,fixture.observer.status);
});

test('directory revision changes broadcast without a new observation sequence',async()=>{
  let current:Snapshot={...fixture,directory:{generation:'fixture',revision:0,employees:[],links:[],notes:[]}};const chunks:string[]=[];
  const client=fakeSseClient(chunks);
  const broadcast=createBroadcast(()=>current,new Set([client]));broadcast();await waitSseClientIdle(client);current={...current,directory:{...current.directory!,revision:1}};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,2);assert.equal(current.lastSeq,fixture.lastSeq);broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,2);
});

test('broadcast avoids snapshot queries when no subscribers are present',()=>{
  let snapshots=0;const clients=new Set<http.ServerResponse>(),chunks:string[]=[];
  const broadcast=createBroadcast(()=>{snapshots++;return fixture;},clients);broadcast();assert.equal(snapshots,0);
  const client=fakeSseClient(chunks);
  clients.add(client);broadcast();assert.equal(snapshots,1);assert.equal(chunks.length,1);
  clients.delete(client);broadcast();assert.equal(snapshots,1);
});

test('a completed long poll can publish its clock after an otherwise identical partial snapshot',async t=>{
  t.mock.method(Date,'now',()=>1793010000000);let current:Snapshot={...fixture,observer:{...fixture.observer,lastPollAt:'2026-10-26T00:00:00Z'}};const chunks:string[]=[];
  const client=fakeSseClient(chunks);
  const broadcast=createBroadcast(()=>current,new Set([client]));broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,1);
  current={...current,observer:{...current.observer,lastPollAt:'2026-10-26T00:00:01Z'}};broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,1,'ordinary unchanged polls remain coalesced');
  broadcast(true);assert.equal(chunks.length,2);assert.match(chunks[1],/2026-10-26T00:00:01Z/);broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,2);
});

test('broadcast survives a failing snapshot and still writes to clients afterwards',t=>{
  const logged=t.mock.method(console,'error',()=>{});let fail=true;const chunks:string[]=[];
  const client=fakeSseClient(chunks);
  const broadcast=createBroadcast(()=>{if(fail)throw new Error('snapshot failed');return fixture;},new Set([client]));
  assert.doesNotThrow(broadcast);assert.equal(logged.mock.calls[0]?.arguments[0],'[office] broadcast failed');assert.equal(chunks.length,0);
  fail=false;broadcast();assert.equal(chunks.length,1);assert.match(chunks[0],/^id: 7\nevent: snapshot\n/);
});

test('one throwing SSE client is removed while all other clients receive the same update',t=>{
  const logged=t.mock.method(console,'error',()=>{}),chunks:string[]=[];let destroyed=0;
  const bad=fakeSseClient([],true,()=>{destroyed++;});
  const good=fakeSseClient(chunks);
  const clients=new Set([bad,good]),broadcast=createBroadcast(()=>fixture,clients);
  broadcast();assert.equal(destroyed,1);assert.deepEqual([...clients],[good]);assert.equal(chunks.length,1);assert.match(chunks[0],/event: snapshot/);
  assert.equal(logged.mock.calls.length,1);broadcast();assert.equal(chunks.length,1,'a failed peer does not cause a duplicate send to healthy peers');
});

test('every response, Host and Origin refusals and errors included, carries the four protective headers',async t=>{
  t.mock.method(console,'error',()=>{});let fail=false;
  const {port}=await serve(t,{snapshot:()=>{if(fail)throw new Error('snapshot failed');return fixture;}});
  const protective=(headers:http.IncomingHttpHeaders)=>[headers['x-frame-options'],headers['content-security-policy'],headers['x-content-type-options'],headers['referrer-policy']];
  const expected=['DENY',"frame-ancestors 'none'",'nosniff','no-referrer'];
  const replies=[await request(port,'/'),await request(port,'/app.js'),await request(port,'/api/snapshot'),
    await request(port,'/api/snapshot',{headers:{host:'evil.example'}}),await request(port,'/api/snapshot',{headers:{origin:'http://evil.example'}}),await request(port,'/..%2fsecret.txt'),
    await request(port,'/api/unknown'),await request(port,'/api/snapshot',{method:'POST'})];
  fail=true;replies.push(await request(port,'/api/snapshot'));fail=false;
  assert.deepEqual(replies.map(r=>r.status),[200,200,200,403,403,403,404,405,500]);
  for(const [i,reply] of replies.entries())assert.deepEqual(protective(reply.headers),expected,`reply ${i} (${reply.status})`);
  const stream=await openStream(port,'/api/events');stream.close();assert.deepEqual(protective(stream.headers),expected);
});

const boardConfig:OfficeConfig={workspaceRoot:'F:/DevSpace',projects:[{id:'office',name:'Office',root:'F:/DevSpace/YBH_Company',floor:1,enabled:true,color:'#336ab1'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
const boardSessions:Session[]=['codex','claude'].map(id=>({id,provider:id as Session['provider'],projectId:'office',checkout:'F:/DevSpace/YBH_Company',version:'fixture',phase:'active',activity:'reading',summary:'',lastEventAt:'2026-10-21T12:00:00Z',lastObservedAt:'2026-10-21T12:00:00Z',activeTools:{}}));
const newTask={title:'검증',projectId:'office',dependsOn:[],acceptanceCriteria:['결과 확인'],completionNote:'',stage:'review',state:'pending',studioSeat:'document'};
const edit=(type:string,data:unknown,revision:number)=>JSON.stringify({type,data,revision});
// The production wiring: a real store behind createBoardEditor. `failing` makes the board write throw a non-board error;
// `notified` counts change notifications (the broadcast in the server).
async function serveBoard(t:{after:(fn:()=>Promise<void>|void)=>void}){
  const store=new Store(':memory:'),state={failing:false,notified:0},saveBoard=store.saveBoard.bind(store);
  store.saveBoard=board=>{if(state.failing)throw new Error('disk I/O error');saveBoard(board);};
  const {port}=await serve(t,{editBoard:createBoardEditor(store,boardConfig,()=>boardSessions,()=>{state.notified++;})});
  t.after(()=>store.close());
  const origin=`http://127.0.0.1:${port}`;
  // Header overrides set to undefined are left out of the request.
  const post=(body:string|Buffer,overrides:Record<string,string|undefined>={},agent?:http.Agent)=>{
    const headers=Object.fromEntries(Object.entries({origin,'x-office-intent':'manual','content-type':'application/json',...overrides}).filter(([,v])=>v!==undefined)) as Record<string,string>;
    return request(port,'/api/board',{method:'POST',headers,body,agent});
  };
  return {port,store,state,post};
}
function assertJsonError(reply:Reply,status:number,message?:RegExp){
  assert.equal(reply.status,status,reply.body);assert.equal(reply.complete,true);
  assert.equal(reply.headers['content-type'],'application/json; charset=utf-8');assert.equal(reply.headers['x-frame-options'],'DENY');
  const body=JSON.parse(reply.body);assert.deepEqual(Object.keys(body),['error']);assert.equal(typeof body.error,'string');assert.ok(body.error.trim());
  if(message)assert.match(body.error,message);
}

test('board write refusals and failures all answer JSON; a failing edit does not stop the server',async t=>{
  const logged=t.mock.method(console,'error',()=>{});
  const {port,store,state,post}=await serveBoard(t),valid=edit('task.save',newTask,0);
  await watchProcess(async()=>{
    assertJsonError(await post(valid,{origin:undefined}),403,/로컬 화면/);
    assertJsonError(await post(valid,{origin:'http://evil.example'}),403,/다른 사이트/);
    assertJsonError(await post(valid,{origin:`https://127.0.0.1:${port}`}),403,/다른 사이트/);
    assertJsonError(await post(valid,{host:'evil.example'}),403,/로컬 주소/);
    assertJsonError(await post(valid,{'x-office-intent':undefined}),403,/로컬 화면/);
    assertJsonError(await post(valid,{'x-office-intent':'automatic'}),403,/로컬 화면/);
    assertJsonError(await post(valid,{'content-type':'text/plain'}),403,/로컬 화면/);
    assertJsonError(await post(valid,{'content-type':undefined}),403,/로컬 화면/);
    assertJsonError(await post('{"type":"task.save",'),400,/JSON 입력/);
    assertJsonError(await post(edit('task.delete',{id:'missing'},0)),404,/작업을 찾을 수 없습니다/);
    assertJsonError(await post(edit('task.save',newTask,5)),409,/다른 변경이 먼저/);
    assertJsonError(await post(edit('task.save',{...newTask,title:''},0)),400,/필수 입력/);
    assertJsonError(await request(port,'/api/board'),404,/보드 변경 요청/);assert.equal((await request(port,'/api/other')).body,'');
    assert.equal(store.board().revision,0);
    state.failing=true;assertJsonError(await post(valid),500,/저장 중 오류/);state.failing=false;
    // Nothing was saved or announced by any refused or failed write.
    assert.equal(store.board().revision,0);assert.equal(state.notified,0);
    // The same handler keeps serving: the next valid edit succeeds.
    const ok=await post(valid);assert.equal(ok.status,200);assert.equal(JSON.parse(ok.body).revision,1);assert.equal(state.notified,1);
  });
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] request failed').length,1);
});

// The larger bodies are still uploading when the 413 is written; the server drains them before closing, so the reply is not lost to a reset.
test('an oversized board write reaches the client as a 413, also on a keep-alive connection',async t=>{
  const {store,post}=await serveBoard(t);
  // A body of exactly the limit is still read and parsed (here it fails validation instead).
  const exact=(size:number)=>{const head='{"type":"task.save","data":{"title":"',tail='"},"revision":0}';return head+'가'.repeat(Math.floor((size-head.length-tail.length)/3))+'a'.repeat((size-head.length-tail.length)%3)+tail;};
  assert.equal(Buffer.byteLength(exact(BOARD_BODY_LIMIT)),BOARD_BODY_LIMIT);assertJsonError(await post(exact(BOARD_BODY_LIMIT)),400);
  await watchProcess(async()=>{
    for(const size of [BOARD_BODY_LIMIT+1,1024*1024,4*1024*1024]){
      const body=exact(size);assert.equal(Buffer.byteLength(body),size);
      const plain=await post(body);assertJsonError(plain,413,/입력이 너무 큽니다/);assert.equal(plain.headers.connection,'close');
      const agent=new http.Agent({keepAlive:true});
      try{
        assertJsonError(await post(body,{},agent),413,/입력이 너무 큽니다/);
        // The agent opens a fresh connection for the next request instead of reusing the closed one.
        const next=await post(edit('task.save',newTask,store.board().revision),{},agent);assert.equal(next.status,200,next.error||next.body);
      }finally{agent.destroy();}
    }
  });
  assert.equal(store.board().revision,3);
});

test('a successful board write answers 200 JSON, bumps the revision and announces the change once',async t=>{
  const {store,state,post}=await serveBoard(t);
  const created=await post(edit('task.save',newTask,0));
  assert.equal(created.status,200);assert.equal(created.headers['content-type'],'application/json; charset=utf-8');assert.equal(created.headers['cache-control'],'no-store');
  assert.equal(created.headers['x-frame-options'],'DENY');
  const board=JSON.parse(created.body);assert.equal(board.revision,1);assert.equal(board.tasks.length,1);assert.deepEqual(store.board(),board);assert.equal(state.notified,1);
  const removed=await post(edit('task.delete',{id:board.tasks[0].id},1));
  assert.equal(removed.status,200);assert.equal(JSON.parse(removed.body).revision,2);assert.equal(JSON.parse(removed.body).tasks.length,0);assert.equal(state.notified,2);
  // A stale revision is refused and not announced.
  assert.equal((await post(edit('task.save',newTask,1))).status,409);assert.equal(state.notified,2);assert.equal(store.board().revision,2);
});

test('a board growth beyond the total byte cap answers JSON 413 without a save or change notification',async t=>{
  const {store,state,post}=await serveBoard(t);const first=await post(edit('task.save',newTask,0));assert.equal(first.status,200);
  const board=store.board(),legacy={...board,legacyPadding:'a'.repeat(BOARD_BYTE_LIMIT)};store.saveBoard(legacy);
  const before=store.board(),notified=state.notified;
  const reply=await post(edit('task.save',{...before.tasks[0],title:before.tasks[0].title+' 더 큰 제목'},before.revision));
  assertJsonError(reply,413,/4 MiB/);assert.deepEqual(store.board(),before);assert.equal(state.notified,notified);
});

test('over HTTP, a link with 3000-character notes is updated more than 20 times and then closed',async t=>{
  const {store,post}=await serveBoard(t);
  const send=async(type:string,data:unknown)=>{const body=edit(type,data,store.board().revision);const reply=await post(body);assert.equal(reply.status,200,reply.body.slice(0,200));return {board:JSON.parse(reply.body),size:Buffer.byteLength(body)};};
  const task=(await send('task.save',{...newTask,artifact:{id:'changes',name:'변경분',version:'v1'}})).board.tasks[0];
  let link=(await send('collaboration.save',{taskId:task.id,kind:'review-handoff',requesterSessionId:'codex',reviewerSessionId:'claude',state:'prepared',note:''})).board.collaborations[0];
  const cycle=['delivered','reviewing','returned','incorporated','recheck'],note=(i:number)=>`${i} `+'확'.repeat(2995),sizes:number[]=[];
  for(let i=1;i<=25;i++){const sent=await send('collaboration.save',linkUpdatePayload(link,cycle[(i-1)%cycle.length],note(i)));link=sent.board.collaborations[0];sizes.push(sent.size);}
  const closed=await send('collaboration.save',linkUpdatePayload(link,'closed',note(26)));sizes.push(closed.size);
  assert.equal(closed.board.collaborations[0].state,'closed');assert.equal(closed.board.collaborations[0].history.length,27);
  assert.ok(Math.max(...sizes)<BOARD_BODY_LIMIT,`largest body ${Math.max(...sizes)}`);
});

test('history is a bounded no-store read behind the existing host, origin and method checks',async t=>{
 let calls=0;const {port}=await serve(t,{history:params=>{calls++;if(params.has('bad'))throw new BoardError('기간을 확인해 주세요.');return {filters:{projectId:'all',sessionId:'',from:'2026-10-28T00:00:00Z',to:'2026-10-28T01:00:00Z',failuresOnly:false},records:[],anchor:0,fetchedAt:'2026-10-28T01:00:00Z',coverage:{days:30,pageSize:50,scanned:0,scanLimit:5000,periodClamped:false,partialSession:false,skipped:0,byteLimited:false}};}});
 const good=await request(port,'/api/history');assert.equal(good.status,200);assert.match(String(good.headers['cache-control']),/no-store/);assert.deepEqual(JSON.parse(good.body).records,[]);
 assert.equal((await request(port,'/api/history',{method:'HEAD'})).body,'');assert.equal(calls,1);
 assert.equal((await request(port,'/api/history',{headers:{host:'evil.example'}})).status,403);assert.equal((await request(port,'/api/history',{headers:{origin:'https://evil.example'}})).status,403);assert.equal((await request(port,'/api/history',{method:'POST'})).status,405);assert.equal(calls,1);
 assert.equal((await request(port,'/api/history?bad=1')).status,400);assert.equal(calls,2);
});

test('directory writes share strict loopback/origin/intent/body protections and HEAD performs no read',async t=>{
 const store=new Store(':memory:');t.after(async()=>store.close());const config:OfficeConfig={workspaceRoot:'/fixture',projects:[],observer:{mode:'rollout',pollMs:1000,discoveryMs:1000,maxSessionsPerProject:1,maxInitialBytes:1000}};let reads=0,changes=0;
 const {port}=await serve(t,{directory:()=>{reads++;return store.directory();},editDirectory:createDirectoryEditor(store,config,()=>[],()=>changes++)});
 const get=await request(port,'/api/directory');assert.equal(get.status,200);assert.equal(get.headers['cache-control'],'no-store');assert.equal((await request(port,'/api/directory',{method:'HEAD'})).body,'');assert.equal(reads,1);
 const body=JSON.stringify({...store.directory(),type:'employee.save',data:{name:'manual',role:'role',species:'cat'}}),headers={origin:'http://127.0.0.1:'+port,'x-office-intent':'manual','content-type':'application/json'};
 assert.equal((await request(port,'/api/directory',{method:'POST',body})).status,403);assert.equal((await request(port,'/api/directory',{method:'POST',headers:{...headers,origin:'https://evil.example'},body})).status,403);assert.equal((await request(port,'/api/directory',{method:'POST',headers:{...headers,host:'evil.example'},body})).status,403);
 assert.equal((await request(port,'/api/directory',{method:'POST',headers,body:'{'})).status,400);assert.equal((await request(port,'/api/directory',{method:'PUT',headers,body})).status,405);
 const saved=await request(port,'/api/directory',{method:'POST',headers,body});assert.equal(saved.status,200);assert.equal(JSON.parse(saved.body).employees[0].source,'manual');assert.equal(changes,1);assert.equal((await request(port,'/api/directory',{method:'POST',headers,body})).status,409);assert.equal(changes,1);
 assert.equal((await request(port,'/api/directory',{method:'POST',headers,body:'x'.repeat(BOARD_BODY_LIMIT+1)})).status,413);assert.equal(changes,1);
});

test('U004 snapshot health is a bounded public diagnostic in JSON and SSE, never source diagnostics',async t=>{
 const {observerHealth}=await import('../shared/observer-health.mjs');
 const health=observerHealth({...fixture,observer:{...fixture.observer,error:'HEALTH_PRIVATE_CANARY'}},{issues:['poll-failed','HEALTH_PRIVATE_CANARY'],lastSuccessfulCheckAt:'HEALTH_PRIVATE_CANARY'});
 const state={...fixture,observer:{...fixture.observer,health}};
 const {port}=await serve(t,{snapshot:()=>state});
 const json=await request(port,'/api/snapshot');assert.equal(json.status,200);assert.doesNotMatch(json.body,/HEALTH_PRIVATE_CANARY/);assert.deepEqual(JSON.parse(json.body).observer.health,health);
 const stream=await openStream(port,'/api/events');try{assert.doesNotMatch(stream.first,/HEALTH_PRIVATE_CANARY/);assert.match(stream.first,/ybh-observer-health\/v1/);}finally{stream.close();}
});

test('U001 canaries never reach snapshot JSON, initial SSE or broadcast; reads do not mutate state',async t=>{
 const canary={prompt:'BOUNDARY_SECRET',reasoning:'BOUNDARY_SECRET',token:'BOUNDARY_SECRET',rawToolOutput:'BOUNDARY_SECRET',config:{value:'BOUNDARY_SECRET'},error:'BOUNDARY_SECRET',runtimeVersion:'BOUNDARY_SECRET'};
 const support={provider:'claude',surface:'local-hook',signal:'session-end',status:'supported',reasonCode:'implementation-supported',scope:'adapter-implementation',...canary};
 const row={surface:'local-hook',signal:'session-end',basis:'explicit',coverage:'partial',restoredOnly:true,lastObservedAt:'2026-10-31T00:00:00Z',...canary};
 const state={...fixture,observer:{...fixture.observer,support:[support]},sessions:[{id:'s',provider:'claude',observation:[row]}]} as unknown as Snapshot;
 const before=structuredClone(state);const {port}=await serve(t,{snapshot:()=>state});
 const response=await request(port,'/api/snapshot');assert.equal(response.status,200);assert.doesNotMatch(response.body,/BOUNDARY_SECRET/);assert.equal(JSON.parse(response.body).observer.support.length,1);
 const stream=await openStream(port,'/api/events');try{assert.doesNotMatch(stream.first,/BOUNDARY_SECRET/);assert.match(stream.first,/session-end/);}finally{stream.close();}
 const chunks:string[]=[];const client=fakeSseClient(chunks);
 createBroadcast(()=>state,new Set([client]))();assert.equal(chunks.length,1);assert.doesNotMatch(chunks[0],/BOUNDARY_SECRET/);
 assert.deepEqual(state,before);
});

test('malformed U001 metadata is stripped locally and invalid envelopes fail without raw bodies',async t=>{
 t.mock.method(console,'error',()=>{});
 let invalid=false;
 const good={...fixture,observer:{...fixture.observer,support:'LOCAL_RAW_CANARY'},sessions:[{id:'legacy',observation:{prompt:'LOCAL_RAW_CANARY'}}]} as unknown as Snapshot;
 const before=structuredClone(good);
 const {port}=await serve(t,{snapshot:()=>invalid?{sessions:'LOCAL_RAW_CANARY',lastSeq:1} as unknown as Snapshot:good});
 const clean=await request(port,'/api/snapshot');assert.equal(clean.status,200);assert.doesNotMatch(clean.body,/LOCAL_RAW_CANARY/);assert.deepEqual(JSON.parse(clean.body).observer.support,[]);
 const replay=await openStream(port,'/api/events?after=999');try{assert.doesNotMatch(replay.first,/LOCAL_RAW_CANARY/);assert.match(replay.first,/legacy/);}finally{replay.close();}
 invalid=true;const failed=await request(port,'/api/snapshot');assert.equal(failed.status,500);assert.doesNotMatch(failed.body,/LOCAL_RAW_CANARY/);
 invalid=false;assert.equal((await request(port,'/api/snapshot')).status,200);assert.deepEqual(good,before);
});

test('U004 health canaries never escape local JSON, initial SSE or broadcast and legacy remains available',async t=>{
 const health={schema:'ybh-observer-health/v1',scope:'bounded-observation-metadata',local:{lastLiveEventObservedAt:'HEALTH_HTTP_SECRET',issues:['HEALTH_HTTP_SECRET'],lastPollCompletedAt:'2026-11-01T00:00:00Z',lastCompletedPollDurationMs:26,lastCompletedPollParseErrors:0,lastCompletedPollUnsupported:'HEALTH_HTTP_SECRET',lastSuccessfulCheckAt:'HEALTH_HTTP_SECRET',raw:'HEALTH_HTTP_SECRET'},hooks:{token:'HEALTH_HTTP_SECRET'},catalog:{error:'HEALTH_HTTP_SECRET'},config:{secret:'HEALTH_HTTP_SECRET'}};
 const state={...fixture,sessions:[{id:'receipt',projectId:'p',provider:'claude'}],events:[{sessionId:'receipt',projectId:'p',seq:1,observedAt:'2026-11-01T00:00:00Z',evidence:{source:'claude',historical:false}}],observer:{...fixture.observer,health}} as unknown as Snapshot,before=structuredClone(state);
 const {port}=await serve(t,{snapshot:()=>state});const json=await request(port,'/api/snapshot');assert.equal(json.status,200);assert.doesNotMatch(json.body,/HEALTH_HTTP_SECRET/);assert.equal(JSON.parse(json.body).observer.health.local.state,'records-present');assert.equal(JSON.parse(json.body).observer.health.local.lastLiveEventObservedAt,'2026-11-01T00:00:00.000Z');assert.equal(JSON.parse(json.body).observer.health.local.lastCompletedPollDurationMs,26);assert.equal(JSON.parse(json.body).observer.health.local.lastCompletedPollParseErrors,0);assert.equal(JSON.parse(json.body).observer.health.local.lastCompletedPollUnsupported,null);
 const stream=await openStream(port,'/api/events');try{assert.doesNotMatch(stream.first,/HEALTH_HTTP_SECRET/);assert.match(stream.first,/ybh-observer-health/);assert.match(stream.first,/"lastLiveEventObservedAt":"2026-11-01T00:00:00.000Z"/);assert.match(stream.first,/"lastCompletedPollDurationMs":26/);assert.match(stream.first,/"lastCompletedPollParseErrors":0/);assert.match(stream.first,/"lastCompletedPollUnsupported":null/);}finally{stream.close();}
 const chunks:string[]=[];const client=fakeSseClient(chunks);createBroadcast(()=>state,new Set([client]))();assert.equal(chunks.length,1);assert.doesNotMatch(chunks[0],/HEALTH_HTTP_SECRET/);assert.match(chunks[0],/"lastLiveEventObservedAt":"2026-11-01T00:00:00.000Z"/);assert.match(chunks[0],/"lastCompletedPollDurationMs":26/);assert.match(chunks[0],/"lastCompletedPollParseErrors":0/);assert.match(chunks[0],/"lastCompletedPollUnsupported":null/);assert.deepEqual(state,before);
});

test('U001 recorded surface declarations use the same strict local JSON/SSE boundary and publish metadata-only changes',async t=>{
 const claim={kind:'app',basis:'recorded-declaration',reason:'explicit-pair',coverage:'partial',runtimeBinding:'unverified',privateSource:'DECLARATION_HTTP_CANARY'};
 const state={...fixture,sessions:[{id:'declared',projectId:'p',provider:'codex',declaredExecutionSurface:claim},{id:'invalid',provider:'codex',declaredExecutionSurface:{...claim,runtimeBinding:'verified'}},{id:'foreign',provider:'claude',declaredExecutionSurface:claim},{id:'legacy',provider:'codex'}]} as unknown as Snapshot,before=structuredClone(state);
 const {port}=await serve(t,{snapshot:()=>state});const json=await request(port,'/api/snapshot');assert.equal(json.status,200);const received=JSON.parse(json.body);assert.equal(received.sessions[0].declaredExecutionSurface.kind,'app');assert.equal(received.sessions[0].declaredExecutionSurface.runtimeBinding,'unverified');for(const session of received.sessions.slice(1))assert(!Object.hasOwn(session,'declaredExecutionSurface'));assert.doesNotMatch(json.body,/DECLARATION_HTTP_CANARY|"runtimeBinding":"verified"/);
 const stream=await openStream(port,'/api/events');try{assert.doesNotMatch(stream.first,/DECLARATION_HTTP_CANARY/);assert.match(stream.first,/"kind":"app"/);assert.match(stream.first,/"basis":"recorded-declaration"/);}finally{stream.close();}
 const chunks:string[]=[];const client=fakeSseClient(chunks),broadcast=createBroadcast(()=>state,new Set([client]));broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,1);claim.kind='cli';broadcast();await waitSseClientIdle(client);assert.equal(chunks.length,2);assert.match(chunks[1],/"kind":"cli"/);assert.doesNotMatch(chunks.join(''),/DECLARATION_HTTP_CANARY/);assert.equal(state.lastSeq,before.lastSeq);claim.kind='app';assert.deepEqual(state,before);
});

test('storage is reduced to allowed values on JSON, both SSE baselines and broadcast',async t=>{
 const storage={integrity:'ok',backup:'failed',issues:['backup-failed','STORAGE_HTTP_CANARY'],generations:0};
 const clean={integrity:'ok',backup:'failed',issues:['backup-failed'],generations:0};
 let state={...fixture,observer:{...fixture.observer,storage}} as unknown as Snapshot;const before=structuredClone(state),{port}=await serve(t,{snapshot:()=>state});
 const json=await request(port,'/api/snapshot');assert.equal(json.status,200);assert.doesNotMatch(json.body,/STORAGE_HTTP_CANARY/);assert.deepEqual(JSON.parse(json.body).observer.storage,clean);
 for(const route of ['/api/events','/api/events?delta=1']){const stream=await openStream(port,route);try{assert.equal(stream.status,200);assert.match(stream.first,/backup-failed/);assert.doesNotMatch(stream.first,/STORAGE_HTTP_CANARY/);}finally{stream.close();}}
 const chunks:string[]=[];createBroadcast(()=>state,new Set([fakeSseClient(chunks)]))();assert.equal(chunks.length,1);assert.match(chunks[0],/backup-failed/);assert.doesNotMatch(chunks[0],/STORAGE_HTTP_CANARY/);assert.deepEqual(state,before);
 for(const patch of [{issues:{raw:'STORAGE_HTTP_CANARY'}},{issues:Array(33).fill('backup-failed')},{issues:['backup-failed'],path:'STORAGE_HTTP_CANARY'}]){
  state={...fixture,observer:{...fixture.observer,storage:{...storage,...patch}}} as unknown as Snapshot;
  const held=await request(port,'/api/snapshot');assert.equal(held.status,200);assert.equal(Object.hasOwn(JSON.parse(held.body).observer,'storage'),false);
  for(const route of ['/api/events','/api/events?delta=1']){const stream=await openStream(port,route);try{assert.doesNotMatch(stream.first,/STORAGE_HTTP_CANARY|backup-failed/);}finally{stream.close();}}
  const sent:string[]=[];createBroadcast(()=>state,new Set([fakeSseClient(sent)]))();assert.equal(sent.length,1);assert.doesNotMatch(sent[0],/STORAGE_HTTP_CANARY|backup-failed/);
 }
});
