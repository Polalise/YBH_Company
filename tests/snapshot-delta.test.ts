import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {createRequestHandler,createBroadcast} from '../server/http.ts';
import {SnapshotPublisher} from '../server/snapshot-publisher.ts';
import {readBaseline,applySnapshotDelta} from '../shared/snapshot-delta.ts';
import type {Snapshot} from '../shared/contracts.ts';

const fixture:Snapshot={workspaceRoot:'synthetic',projects:[],sessions:[],events:[],lastSeq:12,
  observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
const data=(frame:string)=>frame.slice(frame.indexOf('data: ')+6).trimEnd();

test('coalesced updates use the last selected state, detach mutable inputs and remove optional sections',()=>{
  const p=new SnapshotPublisher(), current=structuredClone(fixture);
  current.board={tasks:[],collaborations:[],revision:0};
  const first=p.capture(current),baseline=readBaseline(data(first.frameAfter()));
  current.observer.files=1;p.capture(current);
  delete current.board;current.observer.files=2;
  const latest=p.capture(current),patch=data(latest.frameAfter(first));
  assert.deepEqual(JSON.parse(patch).removed,['board']);
  assert.deepEqual(Object.keys(JSON.parse(patch).changes),['observer']);
  assert.equal(first.state.observer.files,0);
  assert.deepEqual(applySnapshotDelta(baseline,patch).snapshot,current);
  assert.throws(()=>applySnapshotDelta(undefined,patch));
  assert.throws(()=>applySnapshotDelta({...baseline,revision:latest.revision},patch));
  assert.match(p.capture({...current,workspaceRoot:'another'}).frameAfter(latest),/event: baseline/);
});

test('negotiated HTTP stream restores an authoritative baseline on reconnect, legacy stream still receives full snapshots', {timeout:12000},async t=>{
  let state=structuredClone(fixture);
  const clients=new Set<http.ServerResponse>(),broadcast=createBroadcast(()=>state,clients);
  const server=http.createServer();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const address=server.address();assert(address&&typeof address==='object');
  const port=address.port;
  server.on('request',createRequestHandler({port,distRoot:'.',snapshot:()=>state,after:()=>[],clients}));
  const controllers:AbortController[]=[];
  t.after(()=>{for(const c of controllers)c.abort();server.closeAllConnections();server.close();});
  async function connect(query:string){
    const c=new AbortController();controllers.push(c);
    const response=await fetch('http://127.0.0.1:'+port+'/api/events'+query,{signal:c.signal,headers:{'Last-Event-ID':'12'}});
    const reader=response.body!.pipeThrough(new TextDecoderStream()).getReader();let pending='';
    return {close:()=>c.abort(),async next(){
      while(!pending.includes('\n\n')){const part=await reader.read();assert(!part.done);pending+=part.value;}
      const end=pending.indexOf('\n\n')+2,frame=pending.slice(0,end);pending=pending.slice(end);return frame;
    }};
  }
  const delta=await connect('?delta=1'),legacy=await connect('');
  const baseline=readBaseline(data(await delta.next()));
  assert.match(await legacy.next(),/event: snapshot/);
  state={...state,observer:{...state.observer,files:9}};broadcast(true);
  const update=await delta.next();assert.match(update,/event: delta/);
  assert.deepEqual(applySnapshotDelta(baseline,data(update)).snapshot,state);
  assert.deepEqual(JSON.parse(data(await legacy.next())),state);
  delta.close();
  const reconnect=await connect('?delta=1'),frame=await reconnect.next();
  assert.match(frame,/event: baseline/);assert.deepEqual(readBaseline(data(frame)).snapshot,state);
});
