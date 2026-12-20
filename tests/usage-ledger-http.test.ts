import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createRequestHandler} from '../server/http.ts';
import type {Snapshot} from '../shared/contracts.ts';
test('usage ledger stays explicit local POST with strict JSON bytes and bounded body',async t=>{
 let calls=0;const server=http.createServer();await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const port=(server.address() as {port:number}).port;
 server.on('request',createRequestHandler({port,distRoot:'.',snapshot:()=>({} as Snapshot),after:()=>[],clients:new Set(),usageLedger:input=>{calls++;return {input};}}));
 t.after(()=>{server.closeAllConnections();server.close();});const base=`http://127.0.0.1:${port}`;
 const send=(body:BodyInit,headers:Record<string,string>={})=>fetch(base+'/api/usage-ledger',{method:'POST',headers:{Origin:base,'X-Office-Intent':'manual','Content-Type':'application/json',...headers},body});
 assert.equal((await fetch(base+'/api/usage-ledger')).status,405);
 assert.equal((await send('{}',{Origin:'https://foreign.invalid'})).status,403);
 assert.equal((await send('{}',{'X-Office-Intent':'automatic'})).status,403);
 assert.equal((await send(Buffer.from([0xff]))).status,400);
 assert.equal((await send('x'.repeat(8193))).status,413);assert.equal(calls,0);
 const result=await send('{"label":"합성 표본"}');assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'no-store');assert.deepEqual(await result.json(),{input:{label:'합성 표본'}});assert.equal(calls,1);
});
