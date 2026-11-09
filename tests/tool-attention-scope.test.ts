import {test} from 'node:test';import assert from 'node:assert/strict';
import type {Snapshot,Observation} from '../shared/contracts.ts';
import {AttentionLedger} from '../src/attention-state.ts';
const now=Date.parse('2026-11-09T12:00:00Z'),at=new Date(now).toISOString();
const event=(patch:Partial<Observation&{seq:number}>={}):Observation&{seq:number}=>({seq:1,key:'key-1',sessionId:'s',projectId:'p',kind:'tool.started',activity:'input',summary:'fixture input',occurredAt:at,observedAt:at,evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:false},...patch});
const frame=(events:(Observation&{seq:number})[]=[],lastSeq=events.at(-1)?.seq||0):Snapshot=>({workspaceRoot:'F:/synthetic',projects:[{id:'p',name:'Fixture',root:'F:/synthetic',floor:1,color:'#123456',enabled:true,exists:true,sessionCount:1}],sessions:[{id:'s',provider:'codex',projectId:'p',checkout:'F:/synthetic',version:'fixture',phase:'active',activity:'input',summary:'fixture',lastEventAt:at,lastObservedAt:at,activeTools:{}}],events,lastSeq,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}});
const run=(input:Snapshot)=>{const ledger=new AttentionLedger();ledger.snapshot(frame(),false,now);const alerts=ledger.snapshot(input,true,now);return{ledger,alerts};};
test('input/failure attention requires exact known owner/project/source',()=>{
 for(const kind of ['tool.started','tool.completed'] as const)for(const patch of [{projectId:'foreign'},{sessionId:'missing'},{evidence:{source:'claude' as const,file:'fixture',lineOffset:0,historical:false}},{evidence:{source:'hook' as const,file:'fixture',lineOffset:0,historical:false}}]){
 const {ledger,alerts}=run(frame([event({kind,outcome:'failed',...patch})]));assert.equal(alerts.length,0);assert.equal(ledger.saved.incidents.length,0);
 }
});
test('unclassified, duplicate or disabled/unregistered ownership never becomes attention',()=>{
 for(const modify of [(f:Snapshot)=>{f.sessions=[];},(f:Snapshot)=>{f.sessions[0].provider=undefined;},(f:Snapshot)=>{f.sessions.push({...f.sessions[0],provider:'work'});},(f:Snapshot)=>{f.projects[0].enabled=false;},(f:Snapshot)=>{f.projects=[];},(f:Snapshot)=>{f.projects.push({...f.projects[0]});}]){const input=frame([event()]);modify(input);const {alerts,ledger}=run(input);assert.equal(alerts.length,0);assert.equal(ledger.saved.incidents.length,0);}
});
test('unknown historical flags and invalid sequence bounds never alert',()=>{
 for(const historical of [undefined,null,'false',0]){const {alerts}=run(frame([event({evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:historical as any}})]));assert.equal(alerts.length,0);}
 for(const seq of [0,-1,2.5,Infinity,NaN]){const {alerts,ledger}=run(frame([event({seq})],10));assert.equal(alerts.length,0);assert.equal(ledger.saved.incidents.length,0);}
 const {alerts}=run(frame([event({seq:2})],1));assert.equal(alerts.length,0);
});
import {parseAttention} from '../src/attention-state.ts';
test('fresh explicit supported events alert once, and mixed replay copies stay quiet in either order',()=>{
 const input=frame([event()]),before=structuredClone(input),{ledger,alerts}=run(input);assert.equal(alerts.length,1);assert.equal(alerts[0].past,false);assert.deepEqual(input,before);assert.equal(ledger.snapshot(input,true,now).length,0);
 for(const reverse of [false,true]){const live=event(),past=event({seq:2,evidence:{source:'rollout',file:'fixture',lineOffset:0,historical:true}}),result=run(frame(reverse?[past,live]:[live,past],2));assert.equal(result.alerts.length,0);assert.equal(result.ledger.saved.incidents.length,1);assert.equal(result.ledger.saved.incidents[0].past,true);}
});
test('new scoped identities separate project rebinding while legacy seen identities remain quiet',()=>{
 const ledger=new AttentionLedger();ledger.snapshot(frame(),false,now);const original=ledger.snapshot(frame([event()]),true,now)[0];assert(original);
 const rebound=frame([event({seq:2,projectId:'q'})]);rebound.sessions[0].projectId='q';rebound.projects[0].id='q';const next=ledger.snapshot(rebound,true,now);assert.equal(next.length,1);assert.notEqual(next[0].id,original.id);
 const legacy={...parseAttention(null),seen:['input:s:key-1']},restored=new AttentionLedger(legacy);restored.snapshot(frame(),false,now);assert.equal(restored.snapshot(frame([event()]),true,now).length,0);assert.equal(restored.saved.incidents.length,0);
});
test('malformed event metadata is rejected; unknown receipt clocks are retained quietly',()=>{
 for(const patch of [{occurredAt:'2026-02-30T00:00:00Z'},{summary:{}},{key:{}},{evidence:{source:'rollout',file:'fixture',lineOffset:-1,historical:false}}]){const result=run(frame([event(patch as any)]));assert.equal(result.alerts.length,0);assert.equal(result.ledger.saved.incidents.length,0);}
 const result=run(frame([event({observedAt:'invalid'})]));assert.equal(result.alerts.length,0);assert.equal(result.ledger.saved.incidents[0].past,true);
});
test('invalid snapshot bounds do not advance the frontier and malformed rows do not crash',()=>{
 const ledger=new AttentionLedger();ledger.snapshot(frame(),false,now);const bad=frame([event()],NaN);assert.deepEqual(ledger.snapshot(bad,true,now),[]);assert.equal(ledger.snapshot(frame([event()]),true,now).length,1);
 const input=frame([null as any,event()]);assert.equal(run(input).alerts.length,1);assert.equal(run({...input,events:Array(10001).fill(event())}).alerts.length,0);
});
test('serialized scoped identities fit the saved schema even for escaped opaque keys',()=>{const result=run(frame([event({key:'"'.repeat(1000)})]));assert.equal(result.alerts.length,0);assert.equal(result.ledger.saved.incidents.length,0);});
