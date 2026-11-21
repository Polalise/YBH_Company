import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createBroadcast,createRequestHandler,manualJsonMediaType,type RequestHandlerOptions} from '../server/http.ts';
import type {Snapshot} from '../shared/contracts.ts';

const FAKE='sk-SECURITY_FIXTURE_NOT_A_REAL_CREDENTIAL_0123456789',snapshot:Snapshot={workspaceRoot:'/synthetic-security-fixture',projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'fake credentials; zero provider/model calls'}};
const routes=[['/api/history/cache-check',262144],['/api/history/daily',8192],['/api/board',65536],['/api/directory',65536],['/api/execution',16384],['/api/meetings',16384],['/api/task-evidence',32768],['/api/usage-ledger',8192],['/api/source-search',16384],['/api/history/replay',16384],['/api/history/retention',262144]] as const;
async function fixture(t:TestContext,failSnapshot=false){
 const root=await mkdtemp(path.join(tmpdir(),'office-security-surface-')),calls:string[]=[],clients=new Set<http.ServerResponse>();const enter=(name:string)=>{calls.push(name);return {fixture:true};};
 const managers={historyCacheCheck:()=>enter('/api/history/cache-check'),historyDaily:()=>enter('/api/history/daily'),editBoard:()=>enter('/api/board'),editDirectory:()=>enter('/api/directory'),execution:{view:()=>enter('view'),mutate:()=>enter('/api/execution'),result:()=>enter('result')},meetings:{view:()=>enter('view'),mutate:()=>enter('/api/meetings'),preview:()=>enter('preview'),result:()=>enter('result')},taskEvidence:{report:()=>enter('report'),mutate:()=>enter('/api/task-evidence')},usageLedger:()=>enter('/api/usage-ledger'),historyWorkbench:{search:()=>enter('/api/source-search'),replay:()=>enter('/api/history/replay'),retention:()=>enter('/api/history/retention')}} as unknown as Partial<RequestHandlerOptions>;
 const current=()=>{if(failSnapshot)throw Error('synthetic upstream Authorization: Bearer '+FAKE);return snapshot;};let port=0;const server=http.createServer((req,res)=>void createRequestHandler({...managers,port,distRoot:root,clients,after:()=>[],snapshot:current})(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));port=(server.address() as AddressInfo).port;assert(![4310,4311].includes(port));
 t.after(async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep+'office-security-surface-'));await rm(root,{recursive:true,force:true});});
 const request=(route:string,options:{headers?:Record<string,string|string[]|undefined>;body?:Buffer|string;method?:string}={})=>new Promise<{status:number;headers:http.IncomingHttpHeaders;body:string}>((resolve,reject)=>{
  const headers:Record<string,string|string[]>={host:`127.0.0.1:${port}`,origin:`http://127.0.0.1:${port}`,'x-office-intent':'manual','content-type':'application/json',authorization:'Bearer '+FAKE};for(const [key,value]of Object.entries(options.headers||{}))if(value===undefined)delete headers[key];else headers[key]=value;
  const req=http.request({host:'127.0.0.1',port,path:route,method:options.method||'POST',headers,agent:false},res=>{let body='';res.setEncoding('utf8');res.on('data',part=>{body+=part;if(body.length>65536)req.destroy(Error('reply bound'));});res.on('end',()=>resolve({status:res.statusCode!,headers:res.headers,body}));res.on('error',reject);});req.setTimeout(5000,()=>req.destroy(Error('fixture request deadline')));req.on('error',reject);req.end(options.body??'{}');
 });return {request,calls,port,fail:()=>{failSnapshot=true;},broadcast:createBroadcast(current,clients)};
}
test('manual JSON grammar rejects joined values, controls, unsupported charset and ambiguous parameters',()=>{
 for(const value of [undefined,null,[],['application/json'],'application/jsonx','application/problem+json','application/json, text/plain','application/json; charset=latin1','application/json; charset=utf8','application/json; charset=utf-8; charset=utf-8','application/json; profile=x','application/json\r\n','application/json\n','application/json\u2028','application/json\0'])assert.equal(manualJsonMediaType(value),false,String(value));
 for(const value of ['application/json','APPLICATION/JSON','application/json; charset=utf-8','application/json; CHARSET="UTF-8"',' application/json\t; charset = UTF-8 '])assert.equal(manualJsonMediaType(value),true,value);
});
for(const [route]of routes)test('U010 exact manual JSON media type before callback '+route,async t=>{
 const f=await fixture(t);for(const type of ['application/jsonx','application/json-private','application/problem+json','text/plain; application/json','application/json, text/plain','application/json; charset=latin1','application/json; charset=utf-8; charset=utf-8']){const r=await f.request(route,{headers:{'content-type':type}});assert.equal(r.status,403,type);assert.equal(f.calls.length,0);assert(!r.body.includes(FAKE));}
 const duplicate=await f.request(route,{headers:{'content-type':['application/json','application/json']}});assert.equal(duplicate.status,403,'duplicate fields cannot be silently reduced to the first value');assert.equal(f.calls.length,0);
 for(const type of ['application/json','application/json; charset=utf-8','APPLICATION/JSON; charset=UTF-8','application/json; charset="utf-8"']){const before:number=f.calls.length;const r=await f.request(route,{headers:{'content-type':type}});assert.equal(r.status,200,type);assert.equal(f.calls.length,before+1);assert.equal(r.headers['cache-control'],'no-store');assert(!r.body.includes(FAKE));}
});
test('U010 foreign Host/Origin and absent manual intent never enter any local data/worker callback',async t=>{
 const f=await fixture(t),headers:Record<string,string|undefined>[]=[{host:'evil.invalid'},{origin:undefined},{origin:'null'},{origin:'https://evil.invalid'},{origin:`https://127.0.0.1:${f.port}`},{origin:`http://127.0.0.1:${f.port+1}`},{'x-office-intent':undefined},{'x-office-intent':'Manual'}];
 for(const [route]of routes)for(const header of headers){const r=await f.request(route,{headers:header});assert.equal(r.status,403,route);assert.equal(f.calls.length,0);assert.equal(r.headers['x-frame-options'],'DENY');assert.equal(r.headers['x-content-type-options'],'nosniff');assert(!r.body.includes(FAKE));}
});
test('U010 fatal UTF8 and byte caps hold across all explicit POST surfaces before callbacks',async t=>{
 const f=await fixture(t);for(const [route,limit]of routes){const invalid=await f.request(route,{body:Buffer.concat([Buffer.from('{"private":"'),Buffer.from([255]),Buffer.from('"}')])});assert.equal(invalid.status,400,route);assert.equal(f.calls.length,0);const large=await f.request(route,{body:JSON.stringify({text:'x'.repeat(limit)})});assert.equal(large.status,413,route);assert.equal(f.calls.length,0);assert(!large.body.includes(FAKE));}
});
test('U010 unexpected snapshot errors expose neither credential bodies nor raw default diagnostic output',async t=>{
 const logs:string[]=[];t.mock.method(console,'error',(...args:unknown[])=>logs.push(args.map(String).join(' ')));const f=await fixture(t,true),r=await f.request('/api/snapshot',{method:'GET'});assert.equal(r.status,500);assert(!r.body.includes(FAKE));assert(!logs.some(line=>line.includes(FAKE)),'default request diagnostics must not collect raw credentials');assert.equal(f.calls.length,0);
});
test('U010 failed live broadcast does not collect raw source credentials in diagnostics',async t=>{
 const logs:string[]=[];t.mock.method(console,'error',(...args:unknown[])=>logs.push(args.map(String).join(' ')));const f=await fixture(t);await new Promise<void>((resolve,reject)=>{const req=http.get({host:'127.0.0.1',port:f.port,path:'/api/events',agent:false},res=>{let text='';res.on('error',()=>{});res.on('data',chunk=>{text+=chunk;if(text.includes('\n\n')){try{f.fail();f.broadcast(true);assert(!logs.some(line=>line.includes(FAKE)));req.destroy();resolve();}catch(error){req.destroy();reject(error);}}});});req.setTimeout(5000,()=>req.destroy(Error('SSE fixture deadline')));req.on('error',reject);});
});
