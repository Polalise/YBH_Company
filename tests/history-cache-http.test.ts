import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createRequestHandler} from '../server/http.ts';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import type {OfficeConfig,Snapshot} from '../shared/contracts.ts';
test('cache-check and daily are bounded explicit local JSON POST; methods/origin/intent/invalid bytes never enter callbacks',async t=>{
 const store=new Store(':memory:'),now=Date.now(),config:OfficeConfig={workspaceRoot:'F:/owned',projects:[{id:'p',name:'owned',root:'F:/owned',enabled:true,floor:1,color:'#000'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:1000,maxSessionsPerProject:12,maxInitialBytes:10000}},reader=new HistoryReader(store,config,()=>now);let cache=0,daily=0;const server=http.createServer();await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const port=(server.address() as {port:number}).port;assert(![4310,4311].includes(port));server.on('request',createRequestHandler({port,distRoot:'.',snapshot:()=>({} as Snapshot),after:()=>[],clients:new Set(),historyCacheCheck:input=>{cache++;return reader.checkCache(input);},historyDaily:input=>{daily++;return reader.daily(input);}}));t.after(()=>{server.closeAllConnections();server.close();store.close();});const base=`http://127.0.0.1:${port}`,headers={Origin:base,'X-Office-Intent':'manual','Content-Type':'application/json'};
 for(const route of ['/api/history/cache-check','/api/history/daily']){
  for(const method of ['GET','HEAD','PUT'])assert.equal((await fetch(base+route,{method})).status,405);
  for(const patch of [{Origin:'https://owned.invalid'},{'X-Office-Intent':'automatic'},{'Content-Type':'application/jsonx'}])assert.equal((await fetch(base+route,{method:'POST',headers:{...headers,...patch},body:'{}'})).status,403);
  assert.equal((await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
  for(const body of [Buffer.from([255]),Buffer.from('{bad OWNED_ERROR_CANARY')]){const response=await fetch(base+route,{method:'POST',headers,body});assert.equal(response.status,400);assert.doesNotMatch(await response.text(),/OWNED_ERROR_CANARY/);}
  assert.equal((await fetch(base+route,{method:'POST',headers,body:'x'.repeat(route.endsWith('daily')?8193:262145)})).status,413);
 }
 assert.equal(cache+daily,0);const version=store.historyVersion(),checked=await fetch(base+'/api/history/cache-check',{method:'POST',headers,body:JSON.stringify({expectedVersion:version,receipt:'a.b',digest:'a'.repeat(64)})});assert.equal(checked.status,200);assert.equal(checked.headers.get('cache-control'),'no-store');assert.deepEqual(await checked.json(),{version:1,valid:false});const result=await fetch(base+'/api/history/daily',{method:'POST',headers:{...headers,'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify({projectId:'p',expectedVersion:version,from:new Date(now-86400000).toISOString(),to:new Date(now).toISOString()})});assert.equal(result.status,200);const report=await result.json() as any;assert.equal(report.coverage.accepted,0);assert.equal(report.partial,true);assert.deepEqual(report.days,[]);assert.equal(cache,1);assert.equal(daily,1);
});
