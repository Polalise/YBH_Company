import test from 'node:test';
import assert from 'node:assert/strict';
import type {Observation,Snapshot} from '../shared/contracts.ts';
import {AttentionLedger,ATTENTION_LIMIT,SEEN_LIMIT,alertable,parseAttention,attentionKinds,attentionStorageKey} from '../src/attention-state.ts';

const now=Date.parse('2026-10-28T10:00:00Z'),stamp=new Date(now).toISOString();
const event=(seq:number,extra:Partial<Observation>={}):Observation&{seq:number}=>({seq,key:`key-${seq}`,sessionId:'session',projectId:'one',kind:'tool.started',activity:'input',summary:'입력 도구 요청',occurredAt:stamp,observedAt:stamp,evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:seq,historical:false},...extra});
const snapshot=(events:(Observation&{seq:number})[],lastSeq=events.at(-1)?.seq||0):Snapshot=>({workspaceRoot:'F:/synthetic',projects:[{id:'one',name:'첫 프로젝트',color:'#336ab1',root:'F:/synthetic',floor:1,enabled:true,exists:true,sessionCount:1}],sessions:[{id:'session',projectId:'one',checkout:'F:/synthetic',version:'fixture',provider:'codex',activity:'input',phase:'active',summary:'fixture',lastEventAt:stamp,lastObservedAt:stamp,activeTools:{ask:'input'}}],events,lastSeq,observer:{mode:'rollout',status:'watching',files:1,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}});

test('initial records are listed as past, then only new requests and explicit failures alert',()=>{
  const ledger=new AttentionLedger();assert.deepEqual(ledger.snapshot(snapshot([event(1)]),false,now),[]);
  assert.equal(ledger.saved.incidents[0].past,true);
  const alerts=ledger.snapshot(snapshot([event(1),event(2),event(3,{kind:'tool.completed',activity:'executing',outcome:'failed'})]),true,now);
  assert.deepEqual(alerts.map(i=>i.kind),['input','failure']);assert.equal(ledger.saved.incidents.length,3);
});
test('replays, changed observation times, acknowledgement and re-opening never repeat alerts or mutate source state',()=>{
  const ledger=new AttentionLedger(),source=snapshot([event(1)]);ledger.snapshot(snapshot([]),false,now);
  const before=structuredClone(source),incident=ledger.snapshot(source,true,now)[0];ledger.acknowledge(incident.id);
  for(let i=0;i<3;i++)assert.equal(ledger.snapshot(source,true,now).length,0);
  ledger.acknowledge(incident.id,false);assert.equal(ledger.snapshot(source,true,now).length,0);
  assert.deepEqual(source,before);assert.equal(ledger.saved.incidents.length,1);
});
test('reconnect baseline and lower-sequence database reset are quiet; subsequent new events can alert',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([],100),false,now);
  assert.equal(ledger.snapshot(snapshot([event(101)]),false,now).length,0);
  assert.equal(ledger.snapshot(snapshot([event(1)]),true,now).length,0);
  assert.equal(ledger.snapshot(snapshot([event(2)]),true,now).length,1);
});
test('old, historical, future and invalid times remain quiet',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
  const events=[event(1,{occurredAt:new Date(now-180000).toISOString()}),event(2,{evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:true}}),event(3,{observedAt:'bad'}),event(4,{occurredAt:new Date(now+60000).toISOString()})];
  assert.equal(ledger.snapshot(snapshot(events),true,now).length,0);assert.equal(ledger.saved.incidents.length,4);
});
test('manual reporting stage, returned turns, silence and Work metadata cannot invent input or failure',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
  const next=snapshot([event(1,{kind:'turn.returned'}),event(2,{kind:'session.observed'}),event(3,{kind:'tool.completed',outcome:'unknown'}),event(4,{activity:'reading'})]);
  next.sessions[0].stage={stage:'reporting',source:'manual',occurredAt:stamp};next.sessions[0].lastOutcome='failed';
  assert.equal(ledger.snapshot(next,true,now).length,0);
  next.sessions[0].provider='work';next.events=[event(5)];next.lastSeq=5;
  assert.equal(ledger.snapshot(next,true,now).length,0);assert.equal(ledger.saved.incidents.length,0);
});
test('an old stored request enriched with a failed result is listed quietly at the existing sequence',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([event(1,{activity:'executing'})]),false,now);
  assert.equal(ledger.snapshot(snapshot([event(1,{kind:'tool.completed',outcome:'failed'})]),true,now).length,0);
  assert.equal(ledger.saved.incidents[0].kind,'failure');assert.equal(ledger.saved.incidents[0].past,true);
});
test('two projects and providers keep independent evidence even when event keys match',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
  const a=event(1),b=event(2,{sessionId:'other',projectId:'two',key:a.key,evidence:{source:'claude',file:'claude.jsonl',lineOffset:4,historical:false}});
  const frame=snapshot([a,b]);
  frame.projects.push({...frame.projects[0],id:'two',name:'둘째 프로젝트'});
  frame.sessions.push({...frame.sessions[0],id:'other',projectId:'two',provider:'claude'});
  const alerts=ledger.snapshot(frame,true,now);assert.equal(alerts.length,2);assert.notEqual(alerts[0].id,alerts[1].id);assert.equal(alerts[1].projectId,'two');assert.equal(alerts[1].evidence?.source,'claude');
});
const ordinary=[event(1),event(2,{kind:'tool.completed',activity:'executing',outcome:'failed'})];
test('ordinary input and failure require one enabled project and one exact local session owner',()=>{
  const {sessions:[owner],projects:[project]}=snapshot([]);
  const other={...project,id:'other'};
  const cases:Partial<Snapshot>[]=[
    {projects:[]},{projects:[{...project,enabled:false}]},{projects:[project,project]},
    {projects:[{...project,enabled:false},project]},{sessions:[]},
    {projects:[project,other],sessions:[{...owner,projectId:other.id}]},
    {sessions:[{...owner,provider:'claude'}]},{sessions:[{...owner,provider:undefined}]},
    {sessions:[{...owner,provider:'work'}]},
    {sessions:[{...owner,id:''}],events:ordinary.map(e=>({...e,sessionId:''}))},
    {projects:[{...project,id:' one'}],sessions:[{...owner,projectId:' one'}],events:ordinary.map(e=>({...e,projectId:' one'}))},
    {events:ordinary.map(e=>({...e,key:'bad\u200bkey'}))},
    ...(['claude','hook'] as const).map(source=>({events:ordinary.map(e=>({...e,evidence:{...e.evidence,source}}))})),
  ];
  for(const duplicate of [owner,{...owner,projectId:other.id},{...owner,provider:'work' as const}]){
    for(const sessions of [[owner,duplicate],[duplicate,owner]])cases.push({projects:[project,other],sessions});
  }
  for(const change of cases){
    const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
    const frame={...snapshot(ordinary),...change},before=structuredClone(frame);
    assert.deepEqual(ledger.snapshot(frame,true,now),[]);
    assert.deepEqual(ledger.saved.incidents,[]);assert.deepEqual(ledger.saved.seen,[]);
    assert.deepEqual(frame,before);
  }
});
test('foreign evidence cannot claim a valid incident ID or silence the matching owner',()=>{
  for(const reverse of [false,true]){
    const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
    const foreign=ordinary.map(e=>({...e,projectId:'other',summary:'foreign',evidence:{...e.evidence,historical:true}}));
    const frame=snapshot(reverse?[...ordinary,...foreign]:[...foreign,...ordinary]);
    frame.projects.push({...frame.projects[0],id:'other'});
    const alerts=ledger.snapshot(frame,true,now);
    assert.deepEqual(alerts.map(i=>i.kind),['input','failure']);
    assert.deepEqual(ledger.saved.incidents,alerts);
    assert.ok(alerts.every(i=>i.projectId==='one'&&i.evidence?.summary!=='foreign'));
  }
});
test('a replay copy keeps each ordinary incident past in either order, including after reload',()=>{
  const replay=ordinary.map(e=>({...e,evidence:{...e.evidence,historical:true}}));
  for(const events of [[...ordinary,...replay],[...replay,...ordinary]]){
    const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
    assert.deepEqual(ledger.snapshot(snapshot(events),true,now),[]);
    assert.deepEqual(ledger.saved.incidents.map(i=>[i.kind,i.past]),[['input',true],['failure',true]]);
    const restored=new AttentionLedger(parseAttention(JSON.stringify(ledger.saved)));
    restored.snapshot(snapshot([]),false,now);
    assert.deepEqual(restored.snapshot(snapshot(ordinary),true,now),[]);
  }
});
for(const base of ordinary){
  const kind=base.kind==='tool.started'?'input':'failure';
  for(const reverse of [false,true])test(`X2-01 ${kind} keeps colon-delimited owners separate with replay ${reverse?'first':'last'}`,()=>{
    for(const projectId of ['q','p']){
      const live={...base,seq:1,projectId:'p',sessionId:'s',key:'k:key'};
      const replay={...live,seq:2,projectId,sessionId:'s:k',key:'key',evidence:{...live.evidence,historical:true}};
      const frame=snapshot(reverse?[replay,live]:[live,replay],2);
      frame.projects[0].id='p';
      if(projectId!=='p')frame.projects.push({...frame.projects[0],id:projectId});
      frame.sessions=[live,replay].map(e=>({...frame.sessions[0],id:e.sessionId,projectId:e.projectId}));
      const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
      const alerts=ledger.snapshot(frame,true,now);
      assert.deepEqual(alerts.map(i=>i.sessionId),['s']);
      const saved=parseAttention(JSON.stringify(ledger.saved));
      assert.equal(saved.incidents.length,2);
      assert.equal(new Set(saved.incidents.map(i=>i.id)).size,2);
      assert.equal(saved.incidents.find(i=>i.sessionId==='s:k')?.past,true);
    }
  });
  test(`X2-01 ${kind} distinguishes a new project or source after reload and suppresses the original`,()=>{
    const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
    const [first]=ledger.snapshot(snapshot([base]),true,now);
    for(const change of ['project','source']){
      const restored=new AttentionLedger(parseAttention(JSON.stringify(ledger.saved)));
      restored.snapshot(snapshot([base]),false,now);
      const frame=snapshot([{...base,seq:base.seq+1}]);
      if(change==='project')frame.projects[0].id=frame.sessions[0].projectId=frame.events[0].projectId='two';
      else{
        frame.sessions[0].provider='claude';
        frame.events[0].evidence={...base.evidence,source:'claude'};
      }
      const alerts=restored.snapshot(frame,true,now);
      assert.equal(alerts.length,1);assert.notEqual(alerts[0].id,first.id);
      assert.deepEqual(restored.snapshot(snapshot([{...base,seq:base.seq+2}]),true,now),[]);
      assert.equal(restored.saved.incidents.length,2);
    }
  });
  test(`X2-01 ${kind} honors v1 seen-only keys and uses the owner of an acknowledged v1 record`,()=>{
    const legacyId=`${kind}:${base.sessionId}:${base.key}`;
    const seed=new AttentionLedger();seed.snapshot(snapshot([base]),false,now);
    const retained={...seed.saved.incidents[0],id:legacyId,acknowledged:true};
    for(const incidents of [[],[retained]]){
      const saved=parseAttention(JSON.stringify({...seed.saved,incidents,seen:[legacyId]}));
      const ledger=new AttentionLedger(saved);ledger.snapshot(snapshot([]),false,now);
      assert.deepEqual(ledger.snapshot(snapshot([base]),true,now),[]);
      assert.deepEqual(ledger.saved.incidents,incidents);
      if(incidents.length){
        const rebound=snapshot([{...base,seq:base.seq+1,projectId:'two'}]);
        rebound.projects[0].id=rebound.sessions[0].projectId='two';
        assert.equal(ledger.snapshot(rebound,true,now).length,1);
        assert.deepEqual(ledger.saved.incidents[0],retained);
      }
    }
  });
}
test('ordinary alerts need an explicit live flag, valid clocks and a sequence within the snapshot',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
  const events=[event(1,{evidence:{...event(1).evidence,historical:undefined as unknown as boolean}}),
    event(2,{observedAt:'2026-10-28 10:00:00Z'}),event(3.5),event(5)];
  assert.deepEqual(ledger.snapshot(snapshot(events,4),true,now),[]);
  assert.deepEqual(ledger.saved.incidents.map(i=>[i.evidence?.seq,i.past]),[[1,true],[2,true]]);
});
test('oversized attention batches are rejected before selecting a prefix and never alert on catch-up',()=>{
  const frame=snapshot(ordinary);
  const projects=Array.from({length:999},(_,i)=>({...frame.projects[0],id:'p'+i}));
  const sessions=Array.from({length:4999},(_,i)=>({...frame.sessions[0],id:'s'+i}));
  const events=Array.from({length:9998},(_,i)=>event(i+3,{kind:'turn.started'}));
  const limit={...frame,projects:[...frame.projects,...projects],sessions:[...frame.sessions,...sessions],events:[...ordinary,...events],lastSeq:10000};
  const control=new AttentionLedger();control.snapshot(snapshot([]),false,now);
  assert.deepEqual(control.snapshot(limit,true,now).map(i=>i.kind),['input','failure']);
  for(const extra of [{projects:[...limit.projects,projects[0]]},{sessions:[...limit.sessions,sessions[0]]},{events:[...limit.events,event(10001)]}]){
    const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
    assert.deepEqual(ledger.snapshot({...limit,...extra,lastSeq:10001},true,now),[]);
    assert.deepEqual(ledger.saved.incidents,[]);
    assert.deepEqual(ledger.snapshot(snapshot(ordinary,10001),true,now),[]);
    assert.equal(ledger.snapshot(snapshot([event(10002)]),true,now).length,1);
  }
});
test('initial connection errors do not become recovery events; established disconnection/recovery occurs once',()=>{
  const ledger=new AttentionLedger();assert.equal(ledger.connection(false,now).length,0);assert.equal(ledger.connection(true,now).length,0);
  assert.equal(ledger.connection(false,now+1)[0].kind,'disconnected');assert.equal(ledger.connection(false,now+2).length,0);
  assert.equal(ledger.connection(true,now+3)[0].kind,'recovered');assert.equal(ledger.connection(true,now+4).length,0);
});
test('saved confirmations and preferences survive reopening without treating old evidence as new',()=>{
  const first=new AttentionLedger();first.snapshot(snapshot([]),false,now);const i=first.snapshot(snapshot([event(1)]),true,now)[0];
  first.acknowledge(i.id);first.saved.preferences.failure.sound=true;
  const restored=new AttentionLedger(parseAttention(JSON.stringify(first.saved)));
  assert.equal(restored.snapshot(snapshot([event(1),event(2)]),false,now).length,0);assert.equal(restored.saved.incidents.find(v=>v.id===i.id)?.acknowledged,true);assert.equal(restored.saved.preferences.failure.sound,true);
});
test('hidden disconnection does not send a delayed recovery alert after becoming visible',()=>{
  const ledger=new AttentionLedger();ledger.connection(true,now);
  assert.equal(ledger.connection(false,now+1,false)[0].past,true);
  assert.equal(ledger.connection(false,now+2,true).length,0);
  assert.equal(ledger.connection(true,now+3,true)[0].past,true);
  assert.equal(ledger.connection(false,now+4,true)[0].past,false,'a new foreground failure still alerts');
  assert.equal(ledger.connection(true,now+5,true)[0].past,false);
});
test('default preferences are silent, malformed browser storage is bounded and isolated',()=>{
  for(const raw of [null,'bad','null','{}','{"version":2}']){
    const saved=parseAttention(raw);assert.equal(saved.incidents.length,0);for(const kind of attentionKinds)assert.deepEqual(saved.preferences[kind],{browser:false,sound:false});
  }
  const saved=parseAttention(JSON.stringify({version:1,incidents:[{id:'invalid'}],seen:['one',null],preferences:{input:{browser:'true',sound:true}}}));
  assert.equal(saved.incidents.length,0);assert.deepEqual(saved.seen,['one']);assert.deepEqual(saved.preferences.input,{browser:false,sound:true});
  assert.notEqual(attentionStorageKey('F:/one'),attentionStorageKey('F:/two'));assert.equal(attentionStorageKey('F:\\One'),attentionStorageKey('f:/one'));
});
test('bounded history and seen keys retain recent confirmations while frontier keeps evicted replay quiet',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);
  for(let n=1;n<=SEEN_LIMIT+10;n++)ledger.snapshot(snapshot([event(n)]),true,now);
  assert.equal(ledger.saved.incidents.length,ATTENTION_LIMIT);assert.equal(ledger.saved.seen.length,SEEN_LIMIT);
  assert.equal(ledger.snapshot(snapshot([event(1)],SEEN_LIMIT+10),true,now).length,0);
});
test('foreground delivery excludes restored/confirmed events and never queues background alerts',()=>{
  const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const incident=ledger.snapshot(snapshot([event(1)]),true,now)[0];
  assert.equal(alertable(incident,true),true);assert.equal(alertable(incident,false),false);
  assert.equal(alertable({...incident,past:true},true),false);assert.equal(alertable({...incident,acknowledged:true},true),false);
});
