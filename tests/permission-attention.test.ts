import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {AttentionLedger,parseAttention,defaultPreferences,alertable} from '../src/attention-state.ts';
import {permissionNotification,PERMISSION_SUMMARY} from '../src/permission-attention.ts';
import {HookInbox} from '../server/hooks.ts';
import {hookEnvelope,enqueueHook} from '../scripts/office-hook.mjs';
import {Store} from '../server/store.ts';
import type {Observation,Snapshot,Session} from '../shared/contracts.ts';
const now=Date.parse('2026-11-01T05:00:00.000Z'),at=new Date(now).toISOString();
const session:Session={id:'claude:s',provider:'claude',projectId:'p',checkout:'F:/synthetic',version:'fixture',phase:'active',activity:'executing',summary:'SOURCE_CANARY',title:'SOURCE_CANARY',lastEventAt:at,lastObservedAt:at,activeTools:{call:'executing'}};
const permission=(seq:number,toolId:string|undefined='toolu_a',extra:Partial<Observation>={}):Observation&{seq:number}=>{const uuid=randomUUID();return {seq,key:'hook:'+uuid,sessionId:session.id,projectId:'p',kind:'permission.requested',activity:'neutral',summary:'SOURCE_CANARY approved denied',tool:'SOURCE_CANARY',toolId,outcome:'succeeded',occurredAt:at,observedAt:at,evidence:{source:'hook',file:'F:/SOURCE_CANARY/'+uuid+'.json',lineOffset:0,historical:false},...extra};};
const snapshot=(events:(Observation&{seq:number})[],lastSeq=events.at(-1)?.seq||0):Snapshot=>({workspaceRoot:'F:/synthetic',projects:[{id:'p',name:'SOURCE_CANARY',root:'F:/synthetic',floor:1,color:'#123456',enabled:true,exists:true,sessionCount:1}],sessions:[structuredClone(session)],events,lastSeq,observer:{mode:'rollout',status:'watching',files:1,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}});
test('permission is separate default-off preference and v1 input preferences do not enable it',()=>{
 const defaults=defaultPreferences();assert.deepEqual(defaults.permission,{browser:false,sound:false});
 const restored=parseAttention(JSON.stringify({version:1,incidents:[],seen:[],preferences:{input:{browser:true,sound:true}}}));assert.equal(restored.preferences.input.browser,true);assert.deepEqual(restored.preferences.permission,defaults.permission);
});
test('initial/reconnect/history/unknown historical flags stay quiet; only a fresh explicit request alerts',()=>{
 const ledger=new AttentionLedger(),first=permission(1);assert.deepEqual(ledger.snapshot(snapshot([first]),false,now),[]);
 const fresh=permission(2,'toolu_new'),alerts=ledger.snapshot(snapshot([first,fresh]),true,now);assert.equal(alerts.length,1);assert.equal(alerts[0].kind,'permission');assert.equal(alerts[0].evidence?.summary,PERMISSION_SUMMARY);
 const historical=permission(3,'toolu_history',{evidence:{...fresh.evidence,historical:true}}),unknown=permission(4,'toolu_unknown',{evidence:{...fresh.evidence,historical:undefined as unknown as boolean}});
 assert.equal(ledger.snapshot(snapshot([historical,unknown]),true,now).length,0);assert(ledger.saved.incidents.slice(-2).every(i=>i.past));
 assert.equal(ledger.snapshot(snapshot([permission(5,'toolu_reconnect')]),false,now).length,0);
 assert.equal(ledger.snapshot(snapshot([permission(1,'toolu_reset')]),true,now).length,0);
});
test('repeated packets/call IDs, acknowledgement changes and browser reopening never re-alert one request',()=>{
 const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const a=permission(1),b=permission(2);const alerts=ledger.snapshot(snapshot([a,b]),true,now);assert.equal(alerts.length,1);assert.equal(ledger.saved.incidents.length,1);
 ledger.acknowledge(alerts[0].id);ledger.acknowledge(alerts[0].id,false);assert.equal(ledger.snapshot(snapshot([a,b,permission(3)]),true,now).length,0);
 const restored=new AttentionLedger(parseAttention(JSON.stringify(ledger.saved)));restored.snapshot(snapshot([a,b]),false,now);assert.equal(restored.snapshot(snapshot([permission(4)]),true,now).length,0);
 assert.equal(restored.snapshot(snapshot([permission(5,'toolu_other')]),true,now).length,1);
});
test('mixed replay and live copies of one call are quiet independent of arrival order',()=>{
 for(const reverse of [false,true]){const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const old=permission(1,'toolu_same',{evidence:{source:'hook',file:'private',lineOffset:0,historical:true}}),live=permission(2,'toolu_same');const values=reverse?[live,old]:[old,live];assert.equal(ledger.snapshot(snapshot(values,2),true,now).length,0);assert.equal(ledger.saved.incidents.length,1);assert.equal(ledger.saved.incidents[0].past,true);}
});
test('unsupported source/provider, unregistered scope and malformed identity never manufacture permission attention',()=>{
 const bad=[permission(1,undefined,{key:'SOURCE_CANARY'}),permission(1,undefined,{evidence:{source:'rollout',file:'x',lineOffset:0,historical:false}}),permission(1,undefined,{occurredAt:'2026-02-30T00:00:00Z'}),permission(0),permission(1,undefined,{projectId:'other'})];
 for(const event of bad){const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);assert.equal(ledger.snapshot(snapshot([event],1),true,now).length,0);assert.equal(ledger.saved.incidents.length,0);}
 for(const provider of ['codex','work',undefined] as const){const ledger=new AttentionLedger(),frame=snapshot([permission(1)]);frame.sessions[0].provider=provider;ledger.snapshot(snapshot([]),false,now);assert.equal(ledger.snapshot(frame,true,now).length,0);}
});
test('raw bodies, paths, source names and alleged outcomes never enter permission records or mutate session authority',()=>{
 const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const frame=snapshot([permission(1)]),before=structuredClone(frame);const alert=ledger.snapshot(frame,true,now)[0];assert(alert);assert.doesNotMatch(JSON.stringify(ledger.saved),/SOURCE_CANARY|approved|denied|F:\//);assert.match(alert.evidence!.summary,/미확인/);assert.deepEqual(frame,before);assert.equal(alertable(alert,false),false);
 const corrupted={...ledger.saved,incidents:ledger.saved.incidents.map(i=>({...i,projectName:'SOURCE_CANARY',sessionName:'SOURCE_CANARY',raw:'SOURCE_CANARY',evidence:{...i.evidence!,file:'F:/SOURCE_CANARY',summary:'SOURCE_CANARY'}}))};assert.doesNotMatch(JSON.stringify(parseAttention(JSON.stringify(corrupted))),/SOURCE_CANARY/);
});
test('OS notification content stays generic and excludes project/session/source details',()=>{
 const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const incident=ledger.snapshot(snapshot([permission(1)]),true,now)[0];const message=permissionNotification({...incident,projectName:'SOURCE_CANARY',sessionName:'SOURCE_CANARY'});assert(message);assert.doesNotMatch(JSON.stringify(message),/SOURCE_CANARY|claude:s|toolu_a/);assert.match(message.body,/승인·거절·실행 여부는 미확인/);
});
test('real inbox metadata reaches attention once without changing durable execution projection',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-u003-')),cwd=path.join(root,'project'),inbox=path.join(root,'inbox'),transcript=path.join(root,'s.jsonl');await mkdir(cwd);const store=new Store(':memory:');t.after(async()=>{store.close();assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 const current={...session,checkout:cwd},before=structuredClone(current),reader=new HookInbox(inbox,()=>now),envelope=hookEnvelope({session_id:'s',hook_event_name:'PermissionRequest',cwd,transcript_path:transcript,tool_name:'Bash',tool_use_id:'toolu_inbox',tool_input:{command:'SOURCE_CANARY'},prompt:'SOURCE_CANARY'},'claude',new Date(now));assert(envelope,'fixture must satisfy the real Hook contract');const packet={...envelope,receivedAt:at};
 await enqueueHook(inbox,packet);await reader.poll(p=>HookInbox.matches(p,current,transcript)?current:undefined,(e,s)=>store.append(e,s));assert.equal(reader.state.accepted,1,'real envelope must be accepted');const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const frame=snapshot(store.after(0));frame.sessions=[current];const alerts=ledger.snapshot(frame,true,now);assert.equal(alerts.length,1);assert.doesNotMatch(JSON.stringify(alerts),/SOURCE_CANARY/);assert.deepEqual(store.sessions()[0],before);
 await enqueueHook(inbox,packet);await reader.poll(()=>current,(e,s)=>store.append(e,s));frame.events=store.after(0);frame.lastSeq=store.seq;assert.equal(ledger.snapshot(frame,true,now).length,0);assert.equal(store.seq,1);assert.deepEqual(current,before);
});
test('missing call IDs use packet identity and disabled projects or non-fresh receipts remain quiet',()=>{
 const ledger=new AttentionLedger();ledger.snapshot(snapshot([]),false,now);const a=permission(1,undefined,{toolId:undefined}),b=permission(2,undefined,{toolId:undefined});assert.equal(ledger.snapshot(snapshot([a,b]),true,now).length,2);assert.equal(ledger.snapshot(snapshot([{...a,seq:3}],3),true,now).length,0);
 const disabled=snapshot([permission(4,'toolu_disabled')]);disabled.projects[0].enabled=false;assert.equal(ledger.snapshot(disabled,true,now).length,0);
 for(const extra of [{observedAt:'not-a-clock'},{occurredAt:new Date(now-180000).toISOString()},{occurredAt:new Date(now+60000).toISOString()}]){const next=new AttentionLedger();next.snapshot(snapshot([]),false,now);assert.equal(next.snapshot(snapshot([permission(1,'toolu_age',extra)]),true,now).length,0);assert.equal(next.saved.incidents[0].past,true);}
});
