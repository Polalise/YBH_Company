import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {observerHealth} from '../shared/observer-health.mjs';
import {snapshotObservationBoundary,publicSupport} from '../shared/observation-boundary.mjs';
import {observationSupport} from '../shared/observation-support.ts';
import {ObserverHealthPanel} from '../src/ObserverHealthPanel.tsx';
import {ObservationEvidence} from '../src/ObservationEvidence.tsx';
import {diagnose,INPUT_LIMIT} from '../scripts/observer-doctor.mjs';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import type {Session,Snapshot,OfficeConfig} from '../shared/contracts.ts';
const at='2026-11-22T00:00:00.000Z';
const base=()=>({projects:[],sessions:[],events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:0,unsupported:0}});
test('freshness measures explicit poll completion age and never manufactures event latency or a healthy zero',()=>{
 const snapshot=base(),before=structuredClone(snapshot);
 for(const [assessedAt,state,age]of [['2026-11-22T00:00:00.999Z','fresh',999],['2026-11-22T00:00:01.000Z','stale',1000],['2026-11-21T23:59:59.999Z','clock-ahead',null]]as const){
  const health=observerHealth(snapshot,{assessedAt,staleAfterMs:1000,lastPollCompletedAt:at});
  assert.equal(health.local.pollFreshness?.state,state);assert.equal(health.local.pollFreshness?.ageMs,age);assert.equal(health.local.state,'no-data');
  assert.deepEqual(health.local.eventTiming,{latency:'unmeasured',clockSkew:'unmeasured',reason:'event-clock-origin-unverified'});
 }
 for(const input of [{assessedAt:at,staleAfterMs:1000},{assessedAt:'BROKEN_CANARY',staleAfterMs:1000,lastPollCompletedAt:at},{assessedAt:at,staleAfterMs:0,lastPollCompletedAt:at},{assessedAt:at,staleAfterMs:3600001,lastPollCompletedAt:at}]){
  const health=observerHealth(snapshot,input);assert.equal(health.local.pollFreshness?.state,'unknown');assert.equal(health.local.pollFreshness?.ageMs,null);assert.doesNotMatch(JSON.stringify(health),/BROKEN_CANARY/);
 }
 assert.equal(observerHealth(snapshot).local.pollFreshness,undefined);assert.deepEqual(snapshot,before);
});
test('diagnostic extensions whitelist bounded fixed issue history and completed stage durations at every reconstruction',()=>{
 const snapshot:any=base();snapshot.observer.health=observerHealth(snapshot,{assessedAt:at,staleAfterMs:1000,lastPollCompletedAt:at,recentIssues:Array.from({length:25},(_,i)=>({code:i===0?'RAW_CANARY':'source-unreadable',observedAt:at,raw:'RAW_CANARY'})),lastCompletedStageDurationsMs:{discovery:0,records:12,hooks:'RAW_CANARY',secret:'RAW_CANARY'}});
 assert.equal(snapshot.observer.health.local.recentIssues.length,19);
 assert.deepEqual(snapshot.observer.health.local.lastCompletedStageDurationsMs,{discovery:0,records:12,hooks:null});
 const before=structuredClone(snapshot),clean=snapshotObservationBoundary(snapshot);
 assert.deepEqual(clean.observer.health,snapshot.observer.health);assert.deepEqual(snapshotObservationBoundary(clean),clean);assert.deepEqual(snapshot,before);assert.doesNotMatch(JSON.stringify(clean),/RAW_CANARY/);
 assert.equal(observerHealth({...snapshot,observer:{...snapshot.observer,health:{...snapshot.observer.health,local:{...snapshot.observer.health.local,lastPollCompletedAt:undefined}}}}).local.lastCompletedStageDurationsMs?.records,null);
 const html=renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:clean as Snapshot}));assert.match(html,/완료 확인 신선도|최근 고정 오류 이력|사건 시계의 출처/);assert.doesNotMatch(html,/RAW_CANARY/);
});
const session=(version:string,lastObservedAt=at):Session=>({id:'s',provider:'codex',projectId:'p',checkout:'PRIVATE_CANARY',version,phase:'unknown',activity:'neutral',summary:'PRIVATE_CANARY',lastEventAt:at,lastObservedAt,activeTools:{}});
test('support versions are bounded recorded producer metadata rather than invented runtime verification',()=>{
 const sessions=[...Array.from({length:7},(_,i)=>session(`0.1.${i}`)),session('PRIVATE_CANARY'),session('1.2.3','broken')],before=structuredClone(sessions);
 const support=observationSupport(sessions),rows=publicSupport(support);
 const recorded=rows.find(r=>r.provider==='codex'&&r.surface==='local-log');assert(recorded);assert.equal(recorded.versionEvidence?.status,'recorded');assert.equal(recorded.versionEvidence?.versions.length,5);assert.equal(recorded.versionEvidence?.limited,true);assert.equal(recorded.versionEvidence?.compatibility,'unverified');
 assert(rows.filter(r=>r.surface!=='local-log'||r.provider!=='codex').every(r=>r.versionEvidence?.status==='unknown'));
 assert(rows.every(r=>r.runtimeVersion===undefined&&r.verifiedAt===undefined));assert.deepEqual(publicSupport(rows),rows);assert.deepEqual(sessions,before);assert.doesNotMatch(JSON.stringify(rows),/PRIVATE_CANARY/);
 const html=renderToStaticMarkup(createElement(ObservationEvidence,{session:sessions[0],support:rows}));assert.match(html,/기록의 생성기 버전|버전별 호환 검증을 인증하지/);assert.doesNotMatch(html,/PRIVATE_CANARY/);
});
test('explicit loopback doctor reads a live owned HTTP snapshot without discovery and rejects redirects or oversized bodies',async t=>{
 const snapshot:any=base(),completedAt=new Date(Date.now()-5000).toISOString();snapshot.observer.health=observerHealth(snapshot,{lastPollCompletedAt:completedAt,assessedAt:completedAt,staleAfterMs:1000});let mode='snapshot',hits=0;
 const server=createServer((req,res)=>{hits++;if(mode==='slow')return;if(mode==='redirect'){res.writeHead(302,{Location:'http://127.0.0.1:1/api/snapshot'});res.end();return;}res.writeHead(200,{'Content-Type':'application/json'});res.end(mode==='large'?Buffer.alloc(INPUT_LIMIT+1):JSON.stringify(snapshot));});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();}));const address=server.address();assert(address&&typeof address==='object');const url=`http://127.0.0.1:${address.port}/api/snapshot`;
 const report=await diagnose(['--url',url]);assert.equal(report.local.state,'no-data');assert.equal(report.local.pollFreshness?.state,'stale');assert(report.local.pollFreshness?.assessedAt);assert.equal(hits,1);
 for(const target of ['http://example.com/api/snapshot','http://localhost:1234/api/snapshot',url+'?token=PRIVATE_CANARY',url+'#PRIVATE_CANARY',url.replace('/api/snapshot','/api/execution'),url.replace('http://','http://PRIVATE_CANARY@')])await assert.rejects(diagnose(['--url',target]));assert.equal(hits,1);
 mode='redirect';await assert.rejects(diagnose(['--url',url]));assert.equal(hits,2);
 mode='large';await assert.rejects(diagnose(['--url',url]));assert.equal(hits,3);
 mode='slow';const started=performance.now();await assert.rejects(diagnose(['--url',url]));assert.equal(hits,4);assert(performance.now()-started<10000,'loopback timeout remains bounded');
});
test('real collector publishes only completed stage measurements and preserves fixed error history across recovery',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'observer-diag-')),home=path.join(root,'codex'),checkout=path.join(root,'project');await mkdir(path.join(home,'sessions'),{recursive:true});await mkdir(checkout);
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'office',name:'Office',root:checkout,floor:1,color:'#000',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}},store=new Store(':memory:');
 const collector=new Collector(config,store,()=>{},home,path.join(root,'claude'),path.join(root,'hooks'));collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});
 t.after(async()=>{await collector.stop();store.close();assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 await writeFile(path.join(home,'sessions','rollout-fixture.jsonl'),JSON.stringify({type:'session_meta',payload:{id:'s',cwd:checkout,cli_version:'1.2.3',timestamp:at}})+'\n'+JSON.stringify({type:'event_msg',timestamp:at,payload:{type:'task_started'}})+'\n');
 await collector.poll();const first=collector.snapshot(),stages=first.observer.health!.local.lastCompletedStageDurationsMs!;assert.deepEqual(Object.keys(stages).sort(),['discovery','hooks','records']);assert(Object.values(stages).every(n=>Number.isSafeInteger(n)&&n!>=0));assert.equal(first.observer.health!.local.pollFreshness?.state,'fresh');assert.equal(first.observer.support?.find(r=>r.provider==='codex'&&r.surface==='local-log')?.versionEvidence?.versions[0]?.version,'1.2.3');
 const events=store.after(0),discover=collector.discover.bind(collector);(collector as any).discovery=0;const mock=t.mock.method(collector,'discover',async()=>{throw Error('PRIVATE_ERROR_CANARY');});
 await collector.poll();const failed=collector.snapshot();assert.equal(failed.observer.status,'error');assert.deepEqual(failed.observer.health!.local.lastCompletedStageDurationsMs,stages);assert.equal(failed.observer.health!.local.recentIssues?.at(-1)?.code,'poll-failed');assert.doesNotMatch(JSON.stringify(failed.observer.health),/PRIVATE_ERROR_CANARY/);assert.deepEqual(store.after(0),events);
 mock.mock.restore();(collector as any).discovery=0;await discover();await collector.poll();const recovered=collector.snapshot();assert.equal(recovered.observer.status,'watching');assert.equal(recovered.observer.health!.local.recentIssues?.at(-1)?.code,'poll-failed');assert.deepEqual(store.after(0),events);
});
