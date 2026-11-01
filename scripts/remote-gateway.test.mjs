import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {createBrotliDecompress} from 'node:zlib';
import {once} from 'node:events';
import {createRemoteGateway,compressor,flushStream,encodingFor} from './remote-gateway.mjs';

async function fixture(t){
  let seq=1,directoryRevision=0,fail=false,calls=0;
  const upstream=http.createServer((req,res)=>{calls++;if(fail){res.writeHead(503).end();return;}
    if(req.url==='/api/snapshot'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({sessions:[],lastSeq:seq,directory:{generation:'fixture',revision:directoryRevision,employees:[],links:[],notes:[{text:'수동 노트',source:'manual'}]},padding:'same state '.repeat(15000)}));}
    else{res.setHeader('Content-Type',req.url==='/'?'text/html':'image/png');res.end(req.url==='/'?'<html>current office</html>':'image-'+seq);}});
  upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
  const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60,upstreamTimeoutMs:500});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
  t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(r=>upstream.close(r));});
  return {port:gateway.address().port,change:()=>seq++,changeDirectory:()=>directoryRevision++,fail:()=>{fail=true;},recover:()=>{fail=false;},calls:()=>calls};
}
const request=(port,path,headers={},method='GET')=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port,path,method,headers},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));});req.on('error',reject);req.end();});
test('encoding negotiation excludes q=0',()=>{assert.equal(encodingFor('gzip, br'),'br');assert.equal(encodingFor('br;q=0, gzip'),'gzip');assert.equal(encodingFor('gzip;q=0'),undefined);});
test('the gateway rejects foreign hosts and writes before contacting the office',async t=>{const f=await fixture(t);assert.equal((await request(f.port,'/',{Host:'evil.test'})).status,403);for(const route of ['/api/board','/api/directory'])assert.equal((await request(f.port,route,{},'POST')).status,405);assert.equal(f.calls(),0);});
test('HTML and API never cache; unchanged assets revalidate and changed assets invalidate',async t=>{const f=await fixture(t);for(const route of ['/','/api/snapshot'])assert.equal((await request(f.port,route)).headers['cache-control'],'no-store');const first=await request(f.port,'/chair.png');assert.equal((await request(f.port,'/chair.png',{'If-None-Match':first.headers.etag})).status,304);f.change();assert.equal((await request(f.port,'/chair.png',{'If-None-Match':first.headers.etag})).status,200);const zipped=await request(f.port,'/api/snapshot',{'Accept-Encoding':'br'});assert.equal(zipped.headers['content-encoding'],'br');assert.ok(zipped.body.length<1000);});
test('Brotli flush releases each complete snapshot without ending the stream and reuses large history',async()=>{const stream=compressor('br'),decode=createBrotliDecompress();let decoded='';decode.on('data',chunk=>{decoded+=chunk;});stream.pipe(decode);let bytes=0;stream.on('data',chunk=>bytes+=chunk.length);const payload=randomBytes(600000).toString('base64');stream.write(`data: ${payload}\n\n`);await flushStream(stream,'br');for(let i=0;i<100&&!decoded.endsWith('\n\n');i++)await new Promise(r=>setTimeout(r,5));assert.equal(decoded,`data: ${payload}\n\n`);const initial=bytes;stream.write(`data: ${payload}!\n\n`);await flushStream(stream,'br');stream.end();await once(decode,'end');assert.ok(bytes-initial<1000,`Repeated large snapshot used ${bytes-initial} bytes`);assert.ok(decoded.endsWith('!\n\n'));});
test('SSE delivers current full snapshots on a bounded cadence and closes on upstream failure',async t=>{
  const f=await fixture(t);const req=http.get({hostname:'127.0.0.1',port:f.port,path:'/api/events?after=999',headers:{'Accept-Encoding':'br'} });const [res]=await once(req,'response');const decode=createBrotliDecompress();let text='',frames=0;decode.on('error',()=>{});res.on('error',()=>{});res.pipe(decode);const nextFrame=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('SSE frame timeout')),2500);const listen=chunk=>{text+=chunk;const count=(text.match(/event: snapshot/g)||[]).length;if(count>frames){frames=count;clearTimeout(timer);decode.off('data',listen);resolve();}};decode.on('data',listen);});
  await nextFrame();assert.match(text,/"lastSeq":1/);const before=f.calls();f.change();await nextFrame();assert.match(text,/"lastSeq":2/);assert.ok(f.calls()-before<=2);f.fail();await new Promise((resolve,reject)=>{const deadline=setTimeout(()=>reject(Error('Stale stream remained open')),2500);res.once('close',()=>{clearTimeout(deadline);resolve();});});req.destroy();
  assert.equal((await request(f.port,'/api/snapshot')).status,503);f.recover();const recovered=await request(f.port,'/api/snapshot');assert.equal(recovered.status,200);assert.equal(JSON.parse(recovered.body).lastSeq,2);
});

test('remote snapshots expose manual notes and SSE updates directory revisions without new observations',async t=>{
 const f=await fixture(t),get=await request(f.port,'/api/snapshot');assert.equal(JSON.parse(get.body).directory.notes[0].source,'manual');
 await new Promise((resolve,reject)=>{let text='',changed=false;const req=http.get({hostname:'127.0.0.1',port:f.port,path:'/api/events'},res=>{res.on('error',()=>{});res.on('data',chunk=>{text+=chunk.toString();if(!changed&&text.includes('"revision":0')){changed=true;f.changeDirectory();}if(text.includes('"revision":1')){clearTimeout(timer);req.destroy();assert.equal((text.match(/"lastSeq":1/g)||[]).length,2);resolve();}});});const timer=setTimeout(()=>{req.destroy();reject(Error('Manual directory update missing'));},2500);req.on('error',error=>{clearTimeout(timer);reject(error);});});
});

test('local meeting previews, responses and owned execution bodies never reach the remote upstream',async t=>{const f=await fixture(t);for(const route of ['/api/meetings','/api/meetings?preview=id','/api/meetings?result=id','/api/execution?result=id'])assert.equal((await request(f.port,route)).status,403);assert.equal(f.calls(),0);});

test('U001 metadata is independently filtered for remote JSON and SSE without raw errors',async t=>{
 const privateFields={prompt:'REMOTE_CANARY',reasoning:'REMOTE_CANARY',token:'REMOTE_CANARY',rawToolOutput:'REMOTE_CANARY',config:{secret:'REMOTE_CANARY'},error:'REMOTE_CANARY',runtimeVersion:'REMOTE_CANARY'};
 const state={lastSeq:5,observer:{support:[{provider:'claude',surface:'local-hook',signal:'session-end',status:'supported',reasonCode:'implementation-supported',scope:'adapter-implementation',...privateFields}]},sessions:[{provider:'claude',observation:[{surface:'local-hook',signal:'session-end',basis:'explicit',coverage:'partial',restoredOnly:true,lastObservedAt:'2026-10-31T00:00:00Z',...privateFields}]}]};
 const before=JSON.stringify(state);
 const upstream=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(state));});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
 const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
 t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));});
 const get=await request(gateway.address().port,'/api/snapshot');assert.equal(get.status,200);assert.doesNotMatch(get.body.toString(),/REMOTE_CANARY/);assert.equal(JSON.parse(get.body).observer.support.length,1);
 await new Promise((resolve,reject)=>{const req=http.get({hostname:'127.0.0.1',port:gateway.address().port,path:'/api/events'},res=>{let text='';res.on('error',()=>{});res.on('data',chunk=>{text+=chunk.toString();if(text.includes('\n\n')){clearTimeout(timer);req.destroy();try{assert.doesNotMatch(text,/REMOTE_CANARY/);assert.match(text,/session-end/);resolve();}catch(error){reject(error);}}});});const timer=setTimeout(()=>{req.destroy();reject(Error('snapshot timeout'));},2500);req.on('error',reject);});
 assert.equal(JSON.stringify(state),before);
});

test('snapshot failures never relay raw upstream bodies and the next valid legacy read recovers',async t=>{
 let mode='error';
 const upstream=http.createServer((req,res)=>{
   res.setHeader('Content-Type','application/json');
   if(mode==='error'){res.writeHead(500).end('{"error":"RAW_FAILURE_CANARY"}');return;}
   if(mode==='invalid-json'){res.end('RAW_FAILURE_CANARY {');return;}
   if(mode==='invalid-envelope'){res.end(JSON.stringify({sessions:'RAW_FAILURE_CANARY',lastSeq:1}));return;}
   if(mode==='oversize'){res.setHeader('Content-Length',16*1024*1024+1);res.end('RAW_FAILURE_CANARY');return;}
   res.end(JSON.stringify({sessions:[{id:'legacy'}],lastSeq:0}));
 });
 upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
 const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60,upstreamTimeoutMs:500});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
 t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));});
 for(const invalid of ['error','invalid-json','invalid-envelope','oversize']){
   mode=invalid;
   for(const route of ['/api/snapshot','/api/events']){const response=await request(gateway.address().port,route);assert.equal(response.status,503);assert.doesNotMatch(response.body.toString(),/RAW_FAILURE_CANARY/);assert.equal(response.headers['cache-control'],'no-store');}
 }
 mode='legacy';const recovered=await request(gateway.address().port,'/api/snapshot');assert.equal(recovered.status,200);assert.deepEqual(JSON.parse(recovered.body),{sessions:[{id:'legacy'}],lastSeq:0});
});

test('U004 health is independently rebuilt on remote JSON and SSE; invalid versions do not leak',async t=>{
 let invalid=false;
 const state={projects:[],sessions:[{id:'receipt',projectId:'p',provider:'codex'}],events:[{sessionId:'receipt',projectId:'p',seq:1,observedAt:'2026-11-01T00:00:00Z',evidence:{source:'rollout',historical:false}}],lastSeq:1,observer:{status:'watching',files:0,parseErrors:0,unsupported:0,health:{schema:'ybh-observer-health/v1',scope:'bounded-observation-metadata',local:{lastLiveEventObservedAt:'HEALTH_REMOTE_SECRET',lastPollCompletedAt:'2026-11-01T00:00:00Z',lastCompletedPollDurationMs:26,lastCompletedPollParseErrors:0,lastCompletedPollUnsupported:'HEALTH_REMOTE_SECRET',issues:['HEALTH_REMOTE_SECRET'],error:'HEALTH_REMOTE_SECRET',lastSuccessfulCheckAt:'HEALTH_REMOTE_SECRET'},hooks:{raw:'HEALTH_REMOTE_SECRET'},catalog:{token:'HEALTH_REMOTE_SECRET'},config:{secret:'HEALTH_REMOTE_SECRET'}}}};
 const original=JSON.stringify(state);
 const upstream=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(invalid?{...state,observer:{...state.observer,health:{schema:'v999',raw:'HEALTH_REMOTE_SECRET'}}}:state));});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
 const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));});
 const reply=await request(gateway.address().port,'/api/snapshot');assert.equal(reply.status,200);assert.doesNotMatch(reply.body.toString(),/HEALTH_REMOTE_SECRET/);assert.equal(JSON.parse(reply.body).observer.health.local.records,1);assert.equal(JSON.parse(reply.body).observer.health.local.lastLiveEventObservedAt,'2026-11-01T00:00:00.000Z');assert.equal(JSON.parse(reply.body).observer.health.local.lastCompletedPollDurationMs,26);assert.equal(JSON.parse(reply.body).observer.health.local.lastCompletedPollParseErrors,0);assert.equal(JSON.parse(reply.body).observer.health.local.lastCompletedPollUnsupported,null);
 await new Promise((resolve,reject)=>{const req=http.get({hostname:'127.0.0.1',port:gateway.address().port,path:'/api/events'},res=>{let text='';res.on('error',()=>{});res.on('data',chunk=>{text+=chunk.toString();if(text.includes('\n\n')){clearTimeout(timer);req.destroy();try{assert.doesNotMatch(text,/HEALTH_REMOTE_SECRET/);assert.match(text,/ybh-observer-health/);assert.match(text,/"lastLiveEventObservedAt":"2026-11-01T00:00:00.000Z"/);assert.match(text,/"lastCompletedPollDurationMs":26/);assert.match(text,/"lastCompletedPollParseErrors":0/);assert.match(text,/"lastCompletedPollUnsupported":null/);resolve();}catch(error){reject(error);}}});});const timer=setTimeout(()=>{req.destroy();reject(Error('health snapshot timeout'));},2500);req.on('error',reject);});
 invalid=true;const legacy=await request(gateway.address().port,'/api/snapshot');assert.equal(legacy.status,200);assert.equal(Object.hasOwn(JSON.parse(legacy.body).observer,'health'),false);assert.doesNotMatch(legacy.body.toString(),/HEALTH_REMOTE_SECRET|v999/);assert.equal(JSON.stringify(state),original);
});
