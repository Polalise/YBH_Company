import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import type {Socket,AddressInfo} from 'node:net';
import {createBroadcast,createRequestHandler} from '../server/http.ts';
import {readBaseline,applySnapshotDelta} from '../shared/snapshot-delta.ts';
import type {Observation,Snapshot} from '../shared/contracts.ts';

test('TCP reset mid-delta replays from last complete SSE id, then resumes live delivery', {timeout:15000},async t=>{
  const events:Snapshot['events']=[];
  let state:Snapshot={workspaceRoot:'fixture',projects:[],sessions:[],events:[],lastSeq:0,
    observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}};
  const clients=new Set<http.ServerResponse>(),publish=createBroadcast(()=>state,clients);
  function advance(){
    const seq=state.lastSeq+1,at='2026-11-01T00:00:00.000Z';
    const event:Observation={sessionId:'s',projectId:'p',key:'event-'+seq,occurredAt:at,observedAt:at,
      kind:'tool.started',activity:'editing',summary:'synthetic',evidence:{source:'rollout',lineOffset:seq,file:'fixture',historical:true}};
    events.push({...event,seq});state={...state,lastSeq:seq,events:[...events]};publish();
  }
  const cursors:number[]=[];
  const origin=http.createServer();
  origin.listen(0,'127.0.0.1');await once(origin,'listening');
  const port=(origin.address() as AddressInfo).port;
  origin.on('request',createRequestHandler({port,distRoot:'fixture',clients,snapshot:()=>state,
    after:n=>{cursors.push(n);return events.filter(e=>e.seq>n);}}));
  // Fault injection only in this relay. All state, replay and live frames come from the product handler.
  let cut=false,broken:Socket|undefined;
  const relay=http.createServer((req,res)=>{
    const upstream=http.get({hostname:'127.0.0.1',port,path:req.url,headers:req.headers['last-event-id']?
      {'Last-Event-ID':req.headers['last-event-id']}:{}},response=>{
      res.writeHead(response.statusCode!,{'Content-Type':'text/event-stream'});
      response.on('error',()=>res.destroy());
      response.on('data',(chunk:Buffer)=>{
        if(cut){cut=false;response.pause();broken=res.socket!;res.write(chunk.subarray(0,4));}
        else res.write(chunk);
      });
    });
    upstream.on('error',()=>res.destroy());res.on('close',()=>upstream.destroy());
  });
  relay.listen(0,'127.0.0.1');await once(relay,'listening');
  const controllers:AbortController[]=[];
  t.after(()=>{for(const c of controllers)c.abort();for(const s of [relay,origin]){s.closeAllConnections();s.close();}});
  async function connect(lastId?:string){
    const c=new AbortController();controllers.push(c);
    const response=await fetch('http://127.0.0.1:'+(relay.address() as AddressInfo).port+'/api/events?delta=1&after=0',
      {headers:lastId?{'Last-Event-ID':lastId}:{},signal:c.signal});
    assert.equal(response.status,200);
    const reader=response.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buffer='';
    return {reader,async frame(){
      while(!buffer.includes('\n\n')){const chunk=await reader.read();assert(!chunk.done);buffer+=chunk.value;}
      const end=buffer.indexOf('\n\n')+2,frame=buffer.slice(0,end);buffer=buffer.slice(end);
      const field=(name:string)=>frame.split('\n').find(l=>l.startsWith(name+': '))?.slice(name.length+2);
      return {name:field('event'),data:field('data')!,id:field('id')};
    }};
  }
  const first=await connect(),initial=await first.frame();assert.equal(initial.name,'baseline');
  const baseline=readBaseline(initial.data);
  advance();const accepted=await first.frame();assert.equal(accepted.name,'delta');assert.equal(accepted.id,'1');
  assert.deepEqual(applySnapshotDelta(baseline,accepted.data).snapshot,state);
  cut=true;advance();
  assert.equal((await first.reader.read()).value,'id: '); // no complete event or new id was accepted
  assert(broken);broken.resetAndDestroy();await assert.rejects(first.reader.read());
  advance();
  const resumed=await connect(accepted.id);
  for(const seq of [2,3]){const f=await resumed.frame();assert.equal(f.name,'observation');assert.deepEqual(JSON.parse(f.data),events[seq-1]);}
  const full=await resumed.frame();assert.equal(full.name,'baseline');assert.equal(full.id,'3');
  const recovered=readBaseline(full.data);assert.deepEqual(recovered.snapshot,state);
  advance();const next=await resumed.frame();assert.equal(next.name,'delta');assert.equal(next.id,'4');
  assert.deepEqual(applySnapshotDelta(recovered,next.data).snapshot,state);
  assert.deepEqual(cursors,[0,1]);
});
