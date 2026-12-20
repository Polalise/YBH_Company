// Run with node --import tsx scripts/benchmark-snapshot-delta.ts.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import type {Snapshot} from '../shared/contracts.ts';
import {eventFrame,SnapshotPublisher} from '../server/snapshot-publisher.ts';
import {applySnapshotDelta,readBaseline} from '../shared/snapshot-delta.ts';

const events=Array.from({length:1000},(_,i)=>({seq:i+1,key:'event-'+i,sessionId:'s',projectId:'p',summary:('event '+i+' ').padEnd(2600,'x')}));
const initial={workspaceRoot:'synthetic',projects:[],sessions:[],events,lastSeq:1000,
  observer:{mode:'rollout',status:'watching',files:1,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}} as unknown as Snapshot;
function run(){
  const publisher=new SnapshotPublisher();
  let previous:ReturnType<typeof publisher.capture>|undefined;
  let client:ReturnType<typeof readBaseline>|undefined,state=initial;
  let fullBytes=0,deltaBytes=0,fullMs=0,deltaMs=0,prepareMs=0;
  for(let i=0;i<=60;i++){
    // Fresh rows model a DB read. Every tenth update changes event history too.
    const events=state.events.map(event=>({...event}));
    if(i&&i%10===0)events[0]={...events[0],summary:'changed '+i};
    state={...state,events,observer:{...state.observer,files:i+1}};
    let start=performance.now();
    const legacy=eventFrame(state.lastSeq,'snapshot',state);
    fullMs+=performance.now()-start;
    start=performance.now();
    const current=publisher.capture(state);
    prepareMs+=performance.now()-start;
    start=performance.now();
    const next=current.frameAfter(previous);
    deltaMs+=performance.now()-start;
    fullBytes+=Buffer.byteLength(legacy);deltaBytes+=Buffer.byteLength(next);
    const data=next.slice(next.indexOf('data: ')+6).trimEnd();
    client=previous?applySnapshotDelta(client,data):readBaseline(data);
    assert.deepEqual(client.snapshot,state);
    previous=current;
  }
  return {fullBytes,deltaBytes,fullMs,deltaMs,prepareMs,totalDeltaMs:prepareMs+deltaMs};
}
run();
const runs=Array.from({length:5},run);
const med=(key:keyof ReturnType<typeof run>)=>Number(runs.map(r=>r[key]).sort((a,b)=>a-b)[2].toFixed(2));
console.log(JSON.stringify(Object.fromEntries(Object.keys(runs[0]).map(key=>[key,med(key as keyof ReturnType<typeof run>)]))));
