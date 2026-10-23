import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createBroadcast,createRequestHandler,type RequestHandlerOptions } from '../server/http.ts';
import type { Observation,Snapshot } from '../shared/contracts.ts';

type Reply={status?:number;headers:http.IncomingHttpHeaders;body:string;complete:boolean;error?:string};
const fixture:Snapshot={workspaceRoot:'/workspace',projects:[],sessions:[],events:[],lastSeq:7,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
const observation={key:'k',sessionId:'s',projectId:'p',occurredAt:'2026-10-20T00:00:00.000Z',observedAt:'2026-10-20T00:00:00.000Z',kind:'turn.started',activity:'neutral',summary:'요청 처리 시작',evidence:{source:'rollout',file:'f',lineOffset:0,historical:true},seq:1} satisfies Observation&{seq:number};
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

function request(port:number,pathname:string,options:{method?:string;headers?:Record<string,string>}={}):Promise<Reply>{
  return new Promise(resolve=>{
    const req=http.request({host:'127.0.0.1',port,path:pathname,method:options.method||'GET',agent:false,headers:{host:`127.0.0.1:${port}`,...options.headers}},res=>{
      let body='';res.setEncoding('utf8');res.on('data',chunk=>{body+=chunk;});
      // An aborted response surfaces as incomplete rather than as a test crash.
      res.on('error',()=>{});res.on('close',()=>resolve({status:res.statusCode,headers:res.headers,body,complete:res.complete}));
    });
    req.on('error',error=>resolve({headers:{},body:'',complete:false,error:(error as NodeJS.ErrnoException).code||error.message}));
    req.end();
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
  // Encoded separators escape after decoding and are refused; dot segments are normalized back inside dist.
  for(const [target,status] of [['/..%2fsecret.txt',403],['/%2e%2e%2fsecret.txt',403],['/..%2f..%2fsecret.txt',403],['/../secret.txt',404],['/%2e%2e/secret.txt',404],['/..%5csecret.txt',process.platform==='win32'?403:404]] as const){
    const reply=await request(port,target);assert.equal(reply.status,status,target);assert.ok(!reply.body.includes('TOP SECRET'),target);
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
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] request failed').length,3);
});

test('an exception before headers are sent answers 500 and is logged',async t=>{
  const logged=t.mock.method(console,'error',()=>{});let fail=true;
  const {port}=await serve(t,{snapshot:()=>{if(fail)throw new Error('snapshot failed');return fixture;}});
  await watchProcess(async()=>{
    assert.deepEqual(await request(port,'/api/snapshot').then(r=>[r.status,r.body]),[500,'Local observer error']);
    // Malformed percent-encoding throws while resolving a static path.
    assert.deepEqual(await request(port,'/%E0%A4%A').then(r=>[r.status,r.body]),[500,'Local observer error']);
    fail=false;assert.equal((await request(port,'/api/snapshot')).status,200);
  });
  assert.equal(logged.mock.calls.filter(c=>c.arguments[0]==='[office] request failed').length,2);
});

test('broadcast survives a failing snapshot and still writes to clients afterwards',t=>{
  const logged=t.mock.method(console,'error',()=>{});let fail=true;const chunks:string[]=[];
  const client={writableLength:0,write:(chunk:string)=>{chunks.push(chunk);return true;}} as unknown as http.ServerResponse;
  const broadcast=createBroadcast(()=>{if(fail)throw new Error('snapshot failed');return fixture;},new Set([client]));
  assert.doesNotThrow(broadcast);assert.equal(logged.mock.calls[0]?.arguments[0],'[office] broadcast failed');assert.equal(chunks.length,0);
  fail=false;broadcast();assert.equal(chunks.length,1);assert.match(chunks[0],/^id: 7\nevent: snapshot\n/);
});

test('every response, refusals and errors included, forbids framing',async t=>{
  t.mock.method(console,'error',()=>{});let fail=false;
  const {port}=await serve(t,{snapshot:()=>{if(fail)throw new Error('snapshot failed');return fixture;}});
  const framing=(headers:http.IncomingHttpHeaders)=>[headers['x-frame-options'],headers['content-security-policy']];
  const replies=[await request(port,'/'),await request(port,'/app.js'),await request(port,'/api/snapshot'),
    await request(port,'/api/snapshot',{headers:{host:'evil.example'}}),await request(port,'/api/snapshot',{headers:{origin:'http://evil.example'}}),await request(port,'/..%2fsecret.txt'),
    await request(port,'/api/unknown'),await request(port,'/api/snapshot',{method:'POST'})];
  fail=true;replies.push(await request(port,'/api/snapshot'));fail=false;
  assert.deepEqual(replies.map(r=>r.status),[200,200,200,403,403,403,404,405,500]);
  for(const reply of replies)assert.deepEqual(framing(reply.headers),['DENY',"frame-ancestors 'none'"]);
  const stream=await openStream(port,'/api/events');stream.close();assert.deepEqual(framing(stream.headers),['DENY',"frame-ancestors 'none'"]);
});
