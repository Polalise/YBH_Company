import {isUtf8} from 'node:buffer';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createGunzip,gunzipSync,brotliDecompressSync} from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {createBrotliDecompress} from 'node:zlib';
import {once} from 'node:events';
import {createRemoteGateway,compressor,flushStream,encodingFor} from './remote-gateway.mjs';

async function fixture(t){
  let seq=1,directoryRevision=0,fail=false,calls=0,stall;
  const legacy={id:'legacy',projectId:'project',text:'수동 노트',source:'manual'};
  const publicNote={...legacy,id:'published',text:'PUBLIC_MEMORY',policy:{visibility:'public'}};
  const profile={version:1,basis:'fictional',principles:'visible',commitments:'',experience:'',provenance:'',personality:'PERSONA_CANARY',speakingStyle:'STYLE_CANARY'};
  const directory=()=>({generation:'fixture',revision:directoryRevision,employees:[{id:'owner',profile}],links:[],notes:[legacy,
    {...legacy,id:'team',text:'TEAM_MEMORY_CANARY',policy:{visibility:'team'}},
    {...legacy,id:'private',employeeId:'owner',title:'PRIVATE_TITLE_CANARY',text:'PRIVATE_BODY_CANARY',provenance:'PRIVATE_SOURCE_CANARY',policy:{visibility:'private'}},
    {...legacy,id:'expired',text:'EXPIRED_MEMORY_CANARY',policy:{visibility:'public',forgetOn:'2020-01-01'}},
    ...(directoryRevision?[]:[publicNote])]});
  const upstream=http.createServer((req,res)=>{calls++;if(fail){res.writeHead(503).end();return;}
    if(stall){
      res.once('close',stall.closed);
      if(stall.partial)res.write('{"sessions":[{"id":"PARTIAL_CANARY"}],');
      return;
    }
    if(req.url==='/api/snapshot'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({sessions:[],lastSeq:seq,directory:directory(),padding:'same state '.repeat(15000)}));}
    else if(req.url==='/api/directory'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(directory()));}
    else if(req.url.startsWith('/api/execution')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({instruction:'REPORT_PREVIEW_CANARY',text:'REPORT_RESULT_CANARY',reportAttribution:{employeeId:'REPORT_EMPLOYEE_CANARY',profileVersion:7}}));}
    else if(req.url==='/catalog.json'){res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify({assets:Array.from({length:400},(_,i)=>({key:'asset/'+i,frame:[1024,1024]}))}));}
    else if(req.url==='/octet.json'){res.setHeader('Content-Type','application/octet-stream');res.end('x'.repeat(5000));}
    else{res.setHeader('Content-Type',req.url==='/'?'text/html':'image/png');res.end(req.url==='/'?'<html>current office</html>':'image-'+seq);}});
  upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
  const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60,upstreamTimeoutMs:500});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
  t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(r=>upstream.close(r));});
  return {port:gateway.address().port,change:()=>seq++,changeDirectory:()=>directoryRevision++,fail:()=>{fail=true;},recover:()=>{fail=false;stall=undefined;},
    stall:partial=>new Promise(closed=>{stall={partial,closed};}),calls:()=>calls};
}
const request=(port,path,headers={},method='GET')=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port,path,method,headers},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));});req.on('error',reject);req.end();});
test('encoding negotiation excludes q=0',()=>{assert.equal(encodingFor('gzip, br'),'br');assert.equal(encodingFor('br;q=0, gzip'),'gzip');assert.equal(encodingFor('gzip;q=0'),undefined);});
test('the gateway rejects foreign hosts and writes before contacting the office',async t=>{const f=await fixture(t);assert.equal((await request(f.port,'/',{Host:'evil.test'})).status,403);for(const route of ['/api/board','/api/directory'])assert.equal((await request(f.port,route,{},'POST')).status,405);assert.equal(f.calls(),0);});
test('HTML and API never cache; unchanged assets revalidate and changed assets invalidate',async t=>{const f=await fixture(t);for(const route of ['/','/api/snapshot'])assert.equal((await request(f.port,route)).headers['cache-control'],'no-store');const first=await request(f.port,'/chair.png');assert.equal((await request(f.port,'/chair.png',{'If-None-Match':first.headers.etag})).status,304);f.change();assert.equal((await request(f.port,'/chair.png',{'If-None-Match':first.headers.etag})).status,200);const zipped=await request(f.port,'/api/snapshot',{'Accept-Encoding':'br'});assert.equal(zipped.headers['content-encoding'],'br');assert.ok(zipped.body.length<1000);});
test('JSON static files are compressed by their MIME type while octet-stream stays raw, with revalidation on the compressed body',async t=>{const f=await fixture(t);const raw=await request(f.port,'/catalog.json');const zipped=await request(f.port,'/catalog.json',{'Accept-Encoding':'br'});assert.equal(zipped.headers['content-type'],'application/json; charset=utf-8');assert.equal(zipped.headers['content-encoding'],'br');assert.ok(zipped.body.length<raw.body.length/4);assert.equal(raw.headers['content-encoding'],undefined);assert.ok(zipped.headers.etag);assert.equal((await request(f.port,'/catalog.json',{'Accept-Encoding':'br','If-None-Match':zipped.headers.etag})).status,304);assert.equal((await request(f.port,'/octet.json',{'Accept-Encoding':'br'})).headers['content-encoding'],undefined);});
test('Brotli flush releases each complete snapshot without ending the stream and reuses large history',async()=>{const stream=compressor('br'),decode=createBrotliDecompress();let decoded='';decode.on('data',chunk=>{decoded+=chunk;});stream.pipe(decode);let bytes=0;stream.on('data',chunk=>bytes+=chunk.length);const payload=randomBytes(600000).toString('base64');stream.write(`data: ${payload}\n\n`);await flushStream(stream,'br');for(let i=0;i<100&&!decoded.endsWith('\n\n');i++)await new Promise(r=>setTimeout(r,5));assert.equal(decoded,`data: ${payload}\n\n`);const initial=bytes;stream.write(`data: ${payload}!\n\n`);await flushStream(stream,'br');stream.end();await once(decode,'end');assert.ok(bytes-initial<1000,`Repeated large snapshot used ${bytes-initial} bytes`);assert.ok(decoded.endsWith('!\n\n'));});
test('SSE delivers current full snapshots on a bounded cadence and closes on upstream failure',async t=>{
  const f=await fixture(t);const req=http.get({hostname:'127.0.0.1',port:f.port,path:'/api/events?after=999',headers:{'Accept-Encoding':'br'} });const [res]=await once(req,'response');const decode=createBrotliDecompress();let text='',frames=0;decode.on('error',()=>{});res.on('error',()=>{});res.pipe(decode);const nextFrame=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('SSE frame timeout')),2500);const listen=chunk=>{text+=chunk;const count=(text.match(/event: snapshot/g)||[]).length;if(count>frames){frames=count;clearTimeout(timer);decode.off('data',listen);resolve();}};decode.on('data',listen);});
  await nextFrame();assert.match(text,/"lastSeq":1/);const before=f.calls();f.change();await nextFrame();assert.match(text,/"lastSeq":2/);assert.ok(f.calls()-before<=2);f.fail();await new Promise((resolve,reject)=>{const deadline=setTimeout(()=>reject(Error('Stale stream remained open')),2500);res.once('close',()=>{clearTimeout(deadline);resolve();});});req.destroy();
  assert.equal((await request(f.port,'/api/snapshot')).status,503);f.recover();const recovered=await request(f.port,'/api/snapshot');assert.equal(recovered.status,200);assert.equal(JSON.parse(recovered.body).lastSeq,2);
});

test('remote directory, snapshot and SSE expose public memories only and revoke a deleted note without a new observation',async t=>{
 const f=await fixture(t);
 for(const route of ['/api/snapshot','/api/directory']){
  const get=await request(f.port,route),parsed=JSON.parse(get.body);
  assert.equal(get.headers['cache-control'],'no-store');
  assert.deepEqual((parsed.directory??parsed).notes.map(note=>note.id),['legacy','published']);
  assert.equal((parsed.directory??parsed).employees[0].profile.principles,'visible');
  assert(!Object.hasOwn((parsed.directory??parsed).employees[0].profile,'personality'));
  assert(!Object.hasOwn((parsed.directory??parsed).employees[0].profile,'speakingStyle'));
  assert.doesNotMatch(get.body.toString(),/CANARY/);
 }
 await new Promise((resolve,reject)=>{
  let text='',changed=false;const frames=[];
  const req=http.get({hostname:'127.0.0.1',port:f.port,path:'/api/events'},res=>{res.on('error',()=>{});res.on('data',chunk=>{
   text+=chunk.toString();let index;
   while((index=text.indexOf('\n\n'))>=0){frames.push(text.slice(0,index));text=text.slice(index+2);}
   if(!changed&&frames.length){changed=true;f.changeDirectory();}
   if(frames.length<2)return;
   clearTimeout(timer);req.destroy();
   try{
    assert.doesNotMatch(frames.join(''),/CANARY/);
    const snapshots=frames.map(frame=>JSON.parse(frame.split('\n').find(line=>line.startsWith('data: ')).slice(6)));
    assert.deepEqual(snapshots.map(item=>item.lastSeq),[1,1]);
    assert.deepEqual(snapshots.map(item=>item.directory.notes.map(note=>note.id)),[['legacy','published'],['legacy']]);
    resolve();
   }catch(error){reject(error);}
  });});
  const timer=setTimeout(()=>{req.destroy();reject(Error('Manual directory update missing'));},2500);
  req.on('error',error=>{clearTimeout(timer);reject(error);});
 });
});

test('local-only routes never reach the remote upstream',async t=>{const f=await fixture(t);for(const route of ['/api/orca-sessions?page=2','/api/meetings','/api/meetings?preview=id','/api/meetings?result=id','/api/execution?result=id','/api/task-evidence?taskId=id','/api/usage-ledger','/api/source-search','/api/history/replay','/api/history/retention','/api/history/cache-check','/api/history/daily']){assert.equal((await request(f.port,route)).status,403);assert.equal((await request(f.port,route,{},'HEAD')).status,403);}assert.equal(f.calls(),0);});
test('remote requests cannot read report choices, preview, confirmation or result, or start an experiment',async t=>{
 const f=await fixture(t);
 for(const route of ['/api/execution','/api/execution?preview=id','/api/execution?result=id']){
  for(const method of ['GET','HEAD','POST']){
   const response=await request(f.port,route,{},method);
   assert.equal(response.status,method==='POST'?405:403);
   assert.doesNotMatch(response.body.toString(),/REPORT_.*_CANARY|reportAttribution/);
  }
 }
 assert.equal(f.calls(),0);
});
test('U001 metadata is independently filtered for remote JSON and SSE without raw errors',async t=>{
 const privateFields={prompt:'REMOTE_CANARY',reasoning:'REMOTE_CANARY',token:'REMOTE_CANARY',rawToolOutput:'REMOTE_CANARY',config:{secret:'REMOTE_CANARY'},error:'REMOTE_CANARY',runtimeVersion:'REMOTE_CANARY'};
 const state={projects:[{id:'synthetic-project',name:'Synthetic',root:'C:/fixture',enabled:true,workProjectIds:['explicit-work'],...privateFields},{id:'invalid-project',name:{secret:'REMOTE_CANARY'},enabled:{secret:'REMOTE_CANARY'}}],lastSeq:5,observer:{support:[{provider:'claude',surface:'local-hook',signal:'session-end',status:'supported',reasonCode:'implementation-supported',scope:'adapter-implementation',...privateFields}]},sessions:[{provider:'claude',observation:[{surface:'local-hook',signal:'session-end',basis:'explicit',coverage:'partial',restoredOnly:true,lastObservedAt:'2026-10-31T00:00:00Z',...privateFields}]}]};
 const before=JSON.stringify(state);
 const upstream=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(state));});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
 const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
 t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));});
 const get=await request(gateway.address().port,'/api/snapshot');assert.equal(get.status,200);assert.doesNotMatch(get.body.toString(),/REMOTE_CANARY/);assert.equal(JSON.parse(get.body).observer.support.length,1);assert.deepEqual(JSON.parse(get.body).projects[0],{id:'synthetic-project',name:'Synthetic',root:'C:/fixture',enabled:true,workProjectIds:['explicit-work']});assert.deepEqual(JSON.parse(get.body).projects[1],{id:'invalid-project'});
 await new Promise((resolve,reject)=>{const req=http.get({hostname:'127.0.0.1',port:gateway.address().port,path:'/api/events'},res=>{let text='';res.on('error',()=>{});res.on('data',chunk=>{text+=chunk.toString();if(text.includes('\n\n')){clearTimeout(timer);req.destroy();try{assert.doesNotMatch(text,/REMOTE_CANARY/);assert.match(text,/session-end/);resolve();}catch(error){reject(error);}}});});const timer=setTimeout(()=>{req.destroy();reject(Error('snapshot timeout'));},2500);req.on('error',reject);});
 assert.equal(JSON.stringify(state),before);
});

test('U001 remote JSON and SSE retain only partial recorded surface declarations and update without new events',async t=>{
 const claim={kind:'app',basis:'recorded-declaration',reason:'explicit-pair',coverage:'partial',runtimeBinding:'unverified',rawOriginator:'DECLARATION_REMOTE_CANARY'};
 const state={lastSeq:1,sessions:[{id:'declared',provider:'codex',declaredExecutionSurface:claim},{id:'invalid',provider:'codex',declaredExecutionSurface:{...claim,runtimeBinding:'verified'}},{id:'legacy'}]};
 const upstream=http.createServer((_req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(state));});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));});
 const json=await request(gateway.address().port,'/api/snapshot');assert.equal(json.status,200);assert.doesNotMatch(json.body.toString(),/DECLARATION_REMOTE_CANARY/);const received=JSON.parse(json.body);assert.equal(received.sessions[0].declaredExecutionSurface.kind,'app');assert(!Object.hasOwn(received.sessions[1],'declaredExecutionSurface'));assert(!Object.hasOwn(received.sessions[2],'declaredExecutionSurface'));
 await new Promise((resolve,reject)=>{let text='',changed=false;const req=http.get({hostname:'127.0.0.1',port:gateway.address().port,path:'/api/events'},res=>{res.on('error',()=>{});res.on('data',chunk=>{text+=chunk.toString();if(!changed&&text.includes('"kind":"app"')){changed=true;claim.kind='cli';}if(text.includes('"kind":"cli"')){clearTimeout(timer);req.destroy();try{assert.doesNotMatch(text,/DECLARATION_REMOTE_CANARY/);assert.match(text,/"runtimeBinding":"unverified"/);assert.equal(state.lastSeq,1);resolve();}catch(error){reject(error);}}});});const timer=setTimeout(()=>{req.destroy();reject(Error('declared-surface snapshot timeout'));},2500);req.on('error',reject);});
});

for(const route of ['/api/snapshot','/api/events'])for(const partial of [false,true])
test(`U009 upstream deadline for ${route} stalled ${partial?'body':'headers'}`, {timeout:10000},async t=>{
 const f=await fixture(t);
 const timeout=AbortSignal.timeout.bind(AbortSignal);
 let upstreamClosed=false,replied=false,atDeadline;
 const deadline=t.mock.method(AbortSignal,'timeout',ms=>{
  const signal=timeout(ms);
  signal.addEventListener('abort',()=>{atDeadline={requests:f.calls(),upstreamClosed,replied};},{once:true});
  return signal;
 });
 const closed=f.stall(partial).then(()=>{upstreamClosed=true;});
 const response=await request(f.port,route);replied=true;
 assert.deepEqual(deadline.mock.calls.map(call=>call.arguments[0]),[500]);
 assert.deepEqual(atDeadline,{requests:1,upstreamClosed:false,replied:false});
 deadline.mock.restore();
 assert.equal(response.status,503);
 assert.equal(response.headers['cache-control'],'no-store');
 assert.doesNotMatch(response.body.toString(),/PARTIAL_CANARY/);
 await closed;
 assert.equal(f.calls(),1);
 f.recover();f.change();
 const next=await request(f.port,'/api/snapshot');
 assert.equal(next.status,200);assert.equal(JSON.parse(next.body).lastSeq,2);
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


const utf8Wait=async(check,label)=>{const until=Date.now()+3000;while(!check()){if(Date.now()>until)throw Error(label);await new Promise(r=>setTimeout(r,10));}};
function utf8Stream(port,encoding){return new Promise((resolve,reject)=>{
  const client={frames:[],errors:[],closed:false},req=http.get({hostname:'127.0.0.1',port,path:'/api/events',agent:false,headers:{'Accept-Encoding':encoding}},res=>{
    client.status=res.statusCode;client.headers=res.headers;let pending='';
    const decoder=encoding==='br'?createBrotliDecompress():encoding==='gzip'?createGunzip():undefined,input=decoder||res;
    client.done=new Promise(done=>res.once('close',()=>{client.closed=true;decoder?.destroy();done();}));
    res.on('error',error=>client.errors.push('wire:'+error.code));decoder?.on('error',error=>client.errors.push('decoder:'+error.code));
    input.setEncoding('utf8');input.on('data',chunk=>{pending+=chunk;let at;while((at=pending.indexOf('\n\n'))>=0){const frame=pending.slice(0,at);pending=pending.slice(at+2);const data=frame.split('\n').find(l=>l.startsWith('data: '));if(data)try{client.frames.push(JSON.parse(data.slice(6)));}catch(error){client.errors.push('parse:'+error.name);}}});
    if(decoder)res.pipe(decoder);client.stop=async()=>{req.destroy();await utf8Wait(()=>client.closed,'owned SSE client did not close');};resolve(client);
  });req.on('error',error=>{if(client.status)client.errors.push('request:'+error.code);else reject(error);});
});}
const utf8Decoded=reply=>reply.headers['content-encoding']==='br'?brotliDecompressSync(reply.body):reply.headers['content-encoding']==='gzip'?gunzipSync(reply.body):reply.body;
for(const encoding of ['identity','gzip','br'])for(const surface of ['json','sse'])test('U009/U010 remote snapshot invalid UTF8 is never adopted '+encoding+' '+surface,{timeout:15000},async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-remote-snapshot-utf8-')),PRIVATE='SNAPSHOT_UTF8_PRIVATE_CANARY',streams=[],steps=[];let upstream,gateway,mode='good',badIndex=0;
  t.diagnostic(JSON.stringify({root,encoding,surface,synthetic:true,loopbackOnly:true,preserved:true}));
  const body=(seq,id,phase)=>Buffer.from(JSON.stringify({lastSeq:seq,projects:[],events:[],sessions:[{id,projectId:'p',provider:'codex',phase,activity:'reading',summary:'synthetic 한글🐱 '.repeat(160)}],observer:{support:[{provider:'codex',surface:'local-log',signal:'tool',status:'supported',reasonCode:'implementation-supported',scope:'adapter-implementation',error:PRIVATE,prompt:PRIVATE}]}}));
  const good=body(1,'target\uFFFD','active'),recovered=body(3,'target\uFFFD','returned'),template=body(2,'targetINVALID_UTF8_SENTINEL','returned'),marker=Buffer.from('INVALID_UTF8_SENTINEL'),at=template.indexOf(marker),sequences=[[255],[128],[192,175],[224,128,128],[237,160,128],[245,128,128,128],[226,130]],bad=sequences.map(bytes=>Buffer.concat([template.subarray(0,at),Buffer.from(bytes),template.subarray(at+marker.length)])),binary=Buffer.from([255,0,254,128,1,2,3]);
  try{
  assert(at>=0);assert(isUtf8(good));assert(isUtf8(recovered));assert(bad.every(b=>!isUtf8(b)));assert.equal(JSON.parse(bad[0].toString('utf8')).sessions[0].id,JSON.parse(good).sessions[0].id,'fixture must expose replacement-character alias risk');
  await writeFile(path.join(root,'good-1.json'),good,{flag:'wx'});await writeFile(path.join(root,'good-3.json'),recovered,{flag:'wx'});await writeFile(path.join(root,'binary.bin'),binary,{flag:'wx'});for(let i=0;i<bad.length;i++)await writeFile(path.join(root,'bad-'+i+'.bin'),bad[i],{flag:'wx'});
    upstream=http.createServer((req,res)=>{
      if(req.url==='/binary.bin'){res.setHeader('Content-Type','application/octet-stream');res.end(binary);return;}
      if(req.url!=='/api/snapshot'){res.writeHead(404).end();return;}
      res.setHeader('Content-Type','application/json; charset=utf-8');const data=mode==='bad'?bad[badIndex]:mode==='recovered'?recovered:good;
      // Split a valid multibyte character across HTTP writes. Validate the joined body, not each chunk.
      const split=data.indexOf(Buffer.from('🐱'))+1;res.write(data.subarray(0,split));setImmediate(()=>res.end(data.subarray(split)));
    });upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
    gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:40,upstreamTimeoutMs:1000});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');const port=gateway.address().port;
    if(surface==='json'){
      mode='bad';for(let i=0;i<bad.length;i++){badIndex=i;const reply=await request(port,'/api/snapshot',{'Accept-Encoding':encoding}),decoded=utf8Decoded(reply);steps.push({stage:'invalid-json',index:i,status:reply.status,decoded:decoded.toString('utf8')});assert.equal(reply.status,503);assert.equal(reply.headers['cache-control'],'no-store');assert.doesNotMatch(decoded.toString('utf8'),new RegExp(PRIVATE));const head=await request(port,'/api/snapshot',{'Accept-Encoding':encoding},'HEAD');assert.equal(head.status,503);assert.equal(head.body.length,0);}
      mode='good';const reply=await request(port,'/api/snapshot',{'Accept-Encoding':encoding});assert.equal(reply.status,200);assert.equal(reply.headers['content-encoding'],encoding==='identity'?undefined:encoding);const state=JSON.parse(utf8Decoded(reply));assert.equal(state.sessions[0].id,'target\uFFFD');assert.equal(state.lastSeq,1);assert.match(state.sessions[0].summary,/한글🐱/);assert.doesNotMatch(JSON.stringify(state),new RegExp(PRIVATE));steps.push({stage:'valid-unicode-json',state});
      const asset=await request(port,'/binary.bin',{'Accept-Encoding':encoding});assert.equal(asset.status,200);assert.deepEqual(asset.body,binary);assert.equal(asset.headers['content-encoding'],undefined);
    }else{
      mode='good';const live=await utf8Stream(port,encoding);streams.push(live);assert.equal(live.status,200);assert.equal(live.headers['content-encoding'],encoding==='identity'?undefined:encoding);await utf8Wait(()=>live.frames.length>0,'valid Unicode SSE frame missing');assert.equal(live.frames[0].lastSeq,1);assert.equal(live.frames[0].sessions[0].id,'target\uFFFD');
      mode='bad';await utf8Wait(()=>live.closed,'SSE stayed open after invalid UTF8 snapshot');steps.push({stage:'warm-sse-closed',frames:live.frames,errors:live.errors});assert(live.frames.every(f=>f.lastSeq===1));assert.doesNotMatch(JSON.stringify(live.frames),new RegExp(PRIVATE));
      const cold=await request(port,'/api/events',{'Accept-Encoding':encoding});assert.equal(cold.status,503);assert.equal(cold.headers['cache-control'],'no-store');assert.doesNotMatch(cold.body.toString('utf8'),new RegExp(PRIVATE));
      mode='recovered';const next=await utf8Stream(port,encoding);streams.push(next);assert.equal(next.status,200);assert.equal(next.headers['content-encoding'],encoding==='identity'?undefined:encoding);await utf8Wait(()=>next.frames.length>0,'valid SSE reconnect missing');assert.equal(next.frames[0].lastSeq,3);assert.equal(next.frames[0].sessions[0].id,'target\uFFFD');assert(!next.errors.some(e=>e.startsWith('parse:')));steps.push({stage:'same-gateway-explicit-reconnect',frames:next.frames});await next.stop();
    }
    for(let i=0;i<bad.length;i++)assert.deepEqual(await readFile(path.join(root,'bad-'+i+'.bin')),bad[i]);assert.deepEqual(await readFile(path.join(root,'good-1.json')),good);assert.deepEqual(await readFile(path.join(root,'good-3.json')),recovered);
    await writeFile(path.join(root,'passed.json'),JSON.stringify({encoding,surface,invalidVariants:surface==='json'?bad.length:1,literalReplacementCharacterAccepted:true,splitUnicodeAccepted:true,sameGatewayReconnection:surface==='sse',steps},null,2),{flag:'wx'});
  }catch(error){await writeFile(path.join(root,'failure.json'),JSON.stringify({encoding,surface,error:String(error),steps,frames:streams.map(s=>s.frames)},null,2),{flag:'wx'});throw error;}
  finally{
    const errors=[];for(const s of streams)await s.stop().catch(e=>errors.push(String(e)));if(gateway?.listening)await gateway.stop().catch(e=>errors.push(String(e)));if(upstream){upstream.closeAllConnections();if(upstream.listening)await new Promise(resolve=>upstream.close(resolve));}
    const cleanup={errors,ownedLoopbackOnly:true,gatewayListening:gateway?.listening??false,upstreamListening:upstream?.listening??false,streamsClosed:streams.every(s=>s.closed)};await writeFile(path.join(root,'cleanup.json'),JSON.stringify(cleanup,null,2),{flag:'wx'});assert.deepEqual(errors,[]);assert.equal(cleanup.gatewayListening,false);assert.equal(cleanup.upstreamListening,false);assert(cleanup.streamsClosed);
  }
});

test('storage is reduced again on remote JSON and successive SSE snapshots',async t=>{
 const PRIVATE='STORAGE_REMOTE_CANARY';let storage={integrity:'ok',backup:'failed',issues:['backup-failed',PRIVATE],generations:0};
 const upstream=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({sessions:[],events:[],lastSeq:0,observer:{storage}}));});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
 const gateway=createRemoteGateway({upstreamPort:upstream.address().port,intervalMs:60});gateway.listen(0,'127.0.0.1');await once(gateway,'listening');t.after(async()=>{await gateway.stop();upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));});
 const reply=await request(gateway.address().port,'/api/snapshot');assert.equal(reply.status,200);assert.deepEqual(JSON.parse(reply.body).observer.storage,{integrity:'ok',backup:'failed',issues:['backup-failed'],generations:0});
 const stream=await utf8Stream(gateway.address().port,'identity');
 try{
  await utf8Wait(()=>stream.frames.length>0,'first storage frame');assert.deepEqual(stream.frames[0].observer.storage.issues,['backup-failed']);
  storage={integrity:'ok',backup:'failed',issues:['backup-failed'],generations:0,path:PRIVATE};
  await utf8Wait(()=>stream.frames.some(frame=>!Object.hasOwn(frame.observer,'storage')),'storage with an extra key withheld');
  assert.doesNotMatch(JSON.stringify(stream.frames),new RegExp(PRIVATE));assert.deepEqual(stream.errors,[]);
 }finally{await stream.stop();}
 for(const patch of [{issues:['backup-failed'],path:PRIVATE},{issues:{raw:PRIVATE}},{issues:Array(33).fill('backup-failed')}]){
  storage={integrity:'ok',backup:'failed',generations:0,...patch};
  const held=await request(gateway.address().port,'/api/snapshot');assert.equal(held.status,200);assert.equal(Object.hasOwn(JSON.parse(held.body).observer,'storage'),false);assert.doesNotMatch(held.body.toString(),new RegExp(PRIVATE));
 }
});
