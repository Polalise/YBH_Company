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
  const input=snapshot([a,b]);input.projects.push({...input.projects[0],id:'two',name:'둘째 프로젝트'});input.sessions.push({...input.sessions[0],id:'other',projectId:'two',provider:'claude'});
  const alerts=ledger.snapshot(input,true,now);assert.equal(alerts.length,2);assert.notEqual(alerts[0].id,alerts[1].id);assert.equal(alerts[1].projectId,'two');assert.equal(alerts[1].evidence?.source,'claude');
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
