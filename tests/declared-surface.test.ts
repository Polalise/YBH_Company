import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,appendFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {declaredSurfaceFromMetadata,publicDeclaredSurface,unknownDeclaredSurface} from '../shared/declared-surface.mjs';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {ObservationEvidence} from '../src/ObservationEvidence.tsx';
import {Collector} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import type {OfficeConfig,Session} from '../shared/contracts.ts';
const PRIVATE='DECLARED_SURFACE_PRIVATE_CANARY',at='2026-11-21T12:00:00.000Z';
const app={source:'vscode',originator:'Codex Desktop'},cli={source:'cli',originator:'codex_cli_rs'};
const declared=(meta:unknown)=>declaredSurfaceFromMetadata(meta,'codex')!;
test('only the two explicit metadata pairs make recorded app/CLI declarations',()=>{
 assert.equal(declared(app).kind,'app');assert.equal(declared(cli).kind,'cli');
 for(const value of [app,cli])assert.deepEqual(Object.keys(declared({...value,version:PRIVATE,cwd:PRIVATE,id:PRIVATE,model:PRIVATE})).sort(),['basis','coverage','kind','reason','runtimeBinding']);
 for(const value of [{},null,[],{source:'vscode'},{originator:'Codex Desktop'},{source:'vscode',originator:'codex_vscode'},{source:'exec',originator:'codex_cli_rs'},{source:PRIVATE,originator:PRIVATE},{source:{subagent:{thread_spawn:{parent_thread_id:PRIVATE}}},originator:'Codex Desktop'},{...app,parent_thread_id:PRIVATE},{...app,thread_source:'subagent'},{...app,isMeta:true}]){
  const output=declared(value);assert.equal(output.kind,'unknown');assert.equal(output.runtimeBinding,'unverified');assert.doesNotMatch(JSON.stringify(output),new RegExp(PRIVATE));
 }
 for(const value of [{source:'cli',originator:'Codex Desktop'},{source:'vscode',originator:'codex_cli_rs'},{...app,provider:'claude'},{...cli,provider:PRIVATE}])assert.equal(declared(value).reason,'contradictory-declaration');
 for(const provider of ['claude','work',undefined,PRIVATE])assert.equal(declaredSurfaceFromMetadata(app,provider),undefined);
 const getter={get source(){throw Error(PRIVATE);},originator:'Codex Desktop'};assert.equal(declared(getter).kind,'unknown');
});
test('public declaration reconstruction removes raw values and rejects invented confidence, kind/reason and provider combinations',()=>{
 const allowed=declared(app);assert.deepEqual(publicDeclaredSurface({...allowed,secret:PRIVATE,originator:PRIVATE,source:{private:PRIVATE}},'codex'),allowed);
 for(const value of [{...allowed,runtimeBinding:'verified'},{...allowed,basis:'installed-version'},{...allowed,coverage:'full'},{...allowed,kind:PRIVATE},{...allowed,reason:'multiple-sources'},{...unknownDeclaredSurface(),kind:'app'},{...allowed,reason:PRIVATE}])assert.equal(publicDeclaredSurface(value,'codex'),undefined);
 for(const provider of ['claude','work',undefined])assert.equal(publicDeclaredSurface(allowed,provider),undefined);
 const input={workspaceRoot:'synthetic-fixture',projects:[],events:[],lastSeq:0,observer:{status:'watching',files:0,parseErrors:0,unsupported:0},sessions:[{provider:'codex',declaredExecutionSurface:{...allowed,secret:PRIVATE}},{provider:'codex',declaredExecutionSurface:{...allowed,kind:PRIVATE}},{provider:'claude',declaredExecutionSurface:allowed},{provider:'codex'}]},copy=structuredClone(input),output=snapshotObservationBoundary(input);
 assert.deepEqual(input,copy);assert.deepEqual(output.sessions[0].declaredExecutionSurface,allowed);assert(!Object.hasOwn(output.sessions[1],'declaredExecutionSurface'));assert(!Object.hasOwn(output.sessions[2],'declaredExecutionSurface'));assert(!Object.hasOwn(output.sessions[3],'declaredExecutionSurface'));assert.doesNotMatch(JSON.stringify(output),new RegExp(PRIVATE));assert.deepEqual(snapshotObservationBoundary(output),output);
});
test('common PC/mobile evidence labels the declaration as stored partial evidence, including restored records and legacy unknown',()=>{
 const session:Session={id:'s',projectId:'p',provider:'codex',checkout:PRIVATE,version:'0.171.0-alpha.13',phase:'unknown',activity:'neutral',summary:PRIVATE,lastEventAt:at,lastObservedAt:at,activeTools:{},observation:[{surface:'local-log',signal:'session-list',basis:'metadata',coverage:'partial',restoredOnly:true,lastObservedAt:at}]};
 for(const [metadata,label]of [[app,'앱'],[cli,'CLI'],[{},'미확인']] as const){const html=renderToStaticMarkup(createElement(ObservationEvidence,{session:{...session,declaredExecutionSurface:declared(metadata)}}));assert(html.includes('실행 표면의 기록상 선언: '+label));assert.match(html,/부분 메타데이터/);assert.match(html,/기록에 저장된 선언이며 과거 복원에도 그대로 남습니다/);assert.match(html,/실제 앱\/CLI 실행·현재 연결·설치본 귀속을 인증하지 않습니다/);assert.doesNotMatch(html,new RegExp(PRIVATE));}
 assert.match(renderToStaticMarkup(createElement(ObservationEvidence,{session})),/실행 표면의 기록상 선언: 미확인/);
});
test('collector binds declaration to first owner metadata, excludes ambiguous files and refreshes stored claims without inventing current execution',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-declared-surface-')),home=path.join(root,'codex'),logs=path.join(home,'sessions'),claude=path.join(root,'claude'),project=path.join(root,'project');for(const dir of [logs,claude,project])await mkdir(dir,{recursive:true});t.diagnostic(JSON.stringify({root,synthetic:true,preserved:true,providerCalls:false}));
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'P',root:project,floor:1,color:'#123456',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:2*1024*1024}},header=(id:string,meta:unknown)=>JSON.stringify({type:'session_meta',payload:{id,cwd:project,timestamp:at,cli_version:'fixture-only',...meta as object}})+'\n';
 const files=[['app',app],['cli',cli],['legacy',{}],['child',{source:{subagent:{thread_spawn:{parent_thread_id:'app'}}},originator:'Codex Desktop'}],['ambiguous',app]] as const;
 for(const [id,meta]of files)await writeFile(path.join(logs,'rollout-'+id+'.jsonl'),header(id,meta));await writeFile(path.join(logs,'rollout-duplicate.jsonl'),header('ambiguous',cli));
 const appFile=path.join(logs,'rollout-app.jsonl');await appendFile(appFile,header('FOREIGN_OWNER',cli));const original=await readFile(appFile);const store=new Store(path.join(root,'fixture.sqlite'));let collector:Collector;
 const boot=()=>{collector=new Collector(config,store,()=>{},home,claude,path.join(root,'inbox'));collector.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});};boot();
 try{await collector!.poll();const snapshot=collector!.snapshot(),find=(id:string)=>snapshot.sessions.find(s=>s.id===id)!;assert.equal(find('app').declaredExecutionSurface?.kind,'app');assert.equal(find('cli').declaredExecutionSurface?.kind,'cli');assert.equal(find('legacy').declaredExecutionSurface?.kind,'unknown');assert.equal(find('child').declaredExecutionSurface?.reason,'non-root-source');assert.equal(find('ambiguous').declaredExecutionSurface?.reason,'multiple-sources');assert(snapshot.sessions.every(s=>s.phase==='unknown'));assert.equal(store.after(0).length,0);assert.deepEqual(await readFile(appFile),original);
  await collector!.stop();boot();await collector!.poll();assert.equal(collector!.snapshot().sessions.find(s=>s.id==='app')?.declaredExecutionSurface?.kind,'app');
  await writeFile(appFile,header('app',cli));await collector!.poll();const refreshed=collector!.snapshot().sessions.find(s=>s.id==='app')!;assert.equal(refreshed.declaredExecutionSurface?.kind,'cli');assert.equal(refreshed.phase,'unknown');assert.equal(store.after(0).length,0);assert.equal(refreshed.lastEventAt,at);
 }finally{await collector!.stop();store.close();}
});
