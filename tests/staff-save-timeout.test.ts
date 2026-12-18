import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {test} from 'node:test';
import {postDirectory} from '../src/use-directory.ts';

test('directory save has one deadline for headers and the complete body', {timeout:16000}, async t=>{
 const committed:string[]=[];
 const server=createServer(async (request,response)=>{
  const chunks=[];
  for await(const chunk of request)chunks.push(chunk);
  const {data:{name}}=JSON.parse(Buffer.concat(chunks).toString());
  if(name==='before-commit')return;
  committed.push(name);
  response.writeHead(200,{'Content-Type':'application/json'});
  response.write('{"revision":');
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const port=(server.address() as AddressInfo).port;
 t.after(()=>{
  server.closeAllConnections();
  return new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
 });
 const fetchFromFixture=globalThis.fetch;
 t.mock.method(globalThis,'fetch',(path:string,init:RequestInit)=>fetchFromFixture(`http://127.0.0.1:${port}${path}`,init));
 const post=(name:string)=>postDirectory({type:'employee.save',data:{name}},new AbortController().signal);
 await Promise.all([
  assert.rejects(post('before-commit'),/저장 여부를 확인하지 못했습니다/),
  assert.rejects(post('after-commit'),/저장 응답을 끝까지 읽지 못했습니다/),
 ]);
 assert.deepEqual(committed,['after-commit']);
});
