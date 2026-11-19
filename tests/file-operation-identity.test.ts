import {fileOverlapModel} from '../src/file-overlap-model.ts';
import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,appendFile,rm,symlink,link} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import http from 'node:http';
import {FileOperationIdentityReader,recordFileOperands} from '../server/file-operation-identity.ts';import {normalizeClaude} from '../server/claude.ts';import {inspectArtifactFile} from '../server/artifact-file-evidence.ts';import {publicFileOperationIdentity,publicFileOperationEvent} from '../shared/file-operation-identity.mjs';import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';import {Collector} from '../server/collector.ts';import {Store} from '../server/store.ts';import {createRequestHandler} from '../server/http.ts';import type {Session,OfficeConfig} from '../shared/contracts.ts';
const git=(root:string,...args:string[])=>execFileSync('git',['-C',root,...args],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();
async function fixture(t:any){
 const root=await mkdtemp(path.join(tmpdir(),'office-file-operation-')),repo=path.join(root,'repo');await mkdir(repo);await writeFile(path.join(repo,'result.ts'),'PRIVATE_CONTENT_CANARY\n');git(repo,'init','--quiet');git(repo,'add','.');git(repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','fixture');
 const config={workspaceRoot:root,projects:[{id:'p',root:repo,enabled:true,name:'Fixture',floor:1,color:'#456'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:200000}} as OfficeConfig;
 const session={id:'claude:s',provider:'claude',projectId:'p',checkout:repo,version:'fixture',phase:'unknown',activity:'neutral',summary:'',lastEventAt:new Date().toISOString(),lastObservedAt:new Date().toISOString(),activeTools:{}} as Session;
 const record=(extra:object={})=>({type:'assistant',sessionId:'s',cwd:repo,timestamp:new Date().toISOString(),message:{content:[{type:'tool_use',id:'edit-1',name:'Edit',input:{file_path:path.join(repo,'result.ts'),old_string:'PRIVATE_OLD',new_string:'PRIVATE_NEW'}}]},...extra});
 const normalize=(r:any,s=session)=>normalizeClaude(r,{session:s,key:'event-key',file:'fixture.jsonl',offset:1,historical:false});
 t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});return {root,repo,config,session,record,normalize};
}
test('live explicit record operands produce canonical IDs matching manual inspection without file bodies or mutation',async t=>{
 const f=await fixture(t),record=f.record(),events=f.normalize(record),before=structuredClone(events),out=await new FileOperationIdentityReader().read(record,events,f.session,f.config),receipt=out[0].fileOperationIdentity!;assert(receipt);assert.equal(receipt.basis,'explicit-record-path-at-ingest');assert.equal(receipt.limited,false);
 const manual=await inspectArtifactFile(f.config,{projectId:'p',checkout:f.repo,relativePath:'result.ts'});assert.equal(receipt.files[0].fileId,manual.fileId);assert.equal(receipt.files[0].repositoryFileId,manual.repositoryFileId);assert.deepEqual(events,before);assert.doesNotMatch(JSON.stringify(receipt),/PRIVATE|result.ts|office-file-operation|[A-Z]:/);
});
test('linked checkouts keep different physical IDs but same repository-relative identity',async t=>{
 const f=await fixture(t),linked=path.join(f.root,'linked');git(f.repo,'worktree','add','--quiet','--detach',linked);
 const reader=new FileOperationIdentityReader(),r1=f.record(),s2={...f.session,checkout:linked},r2=f.record({cwd:linked,message:{content:[{type:'tool_use',id:'edit-1',name:'Edit',input:{file_path:path.join(linked,'result.ts')}}]}});
 const a=(await reader.read(r1,f.normalize(r1),f.session,f.config))[0].fileOperationIdentity!,b=(await reader.read(r2,f.normalize(r2,s2),s2,f.config))[0].fileOperationIdentity!;
 assert(a&&b);assert.notEqual(a.files[0].fileId,b.files[0].fileId);assert.notEqual(a.files[0].checkoutId,b.files[0].checkoutId);assert.equal(a.files[0].repositoryFileId,b.files[0].repositoryFileId);
});
test('same filename in different folders never shares physical or logical identity',async t=>{
 const f=await fixture(t);await mkdir(path.join(f.repo,'other'));await writeFile(path.join(f.repo,'other/result.ts'),'other\n');
 const reader=new FileOperationIdentityReader(),r=f.record(),a=(await reader.read(r,f.normalize(r),f.session,f.config))[0].fileOperationIdentity!;
 r.message.content[0].input.file_path=path.join(f.repo,'other/result.ts');const b=(await reader.read(r,f.normalize(r),f.session,f.config))[0].fileOperationIdentity!;assert(a&&b);assert.notEqual(a.files[0].fileId,b.files[0].fileId);assert.notEqual(a.files[0].repositoryFileId,b.files[0].repositoryFileId);
});
test('missing or mismatched record cwd/source/session/clock and historical records never resolve from display targets',async t=>{
 const f=await fixture(t);let calls=0;const reader=new FileOperationIdentityReader({resolve:async()=>{calls++;return undefined;}});
 for(const patch of [{cwd:undefined},{cwd:'relative'},{cwd:path.join(f.root,'elsewhere')},{sessionId:3},{sessionId:'other'},{timestamp:undefined},{timestamp:Date.now()},{timestamp:new Date(Date.now()-31000).toISOString()},{timestamp:new Date(Date.now()+5000).toISOString()}]){
  const r=f.record(patch),events=f.normalize(r);await reader.read(r,events,f.session,f.config);
 }
 const r=f.record(),events=f.normalize(r);events[0].evidence.historical=true;await reader.read(r,events,f.session,f.config);events[0].evidence.historical=false;events[0].detail={label:'result.ts',targets:[{kind:'file',name:'result.ts'}]};delete (r.message.content[0].input as any).file_path;await reader.read(r,events,f.session,f.config);assert.equal(calls,0);
});
test('shell/unsupported tools duplicate IDs or inactive/duplicate project scope do not acquire identity',async t=>{
 const f=await fixture(t);let calls=0;const reader=new FileOperationIdentityReader({resolve:async()=>{calls++;return undefined;}});
 const r=f.record();r.message.content[0].name='Bash';await reader.read(r,f.normalize(r),f.session,f.config);
 r.message.content[0].name='Edit';r.message.content.push(structuredClone(r.message.content[0]));await reader.read(r,f.normalize(r),f.session,f.config);r.message.content.pop();
 for(const projects of [[],f.config.projects.map(p=>({...p,enabled:false})),[...f.config.projects,...f.config.projects]])await reader.read(r,f.normalize(r),f.session,{...f.config,projects});assert.equal(calls,0);
});
test('outside hidden config dependency symlink missing hardlink and non-Git paths remain unknown',async t=>{
 const f=await fixture(t);await mkdir(path.join(f.repo,'config'));await writeFile(path.join(f.repo,'config/a.ts'),'private');await symlink(path.join(f.repo,'result.ts'),path.join(f.repo,'alias.ts'));await link(path.join(f.repo,'result.ts'),path.join(f.repo,'hard.ts'));
 const reader=new FileOperationIdentityReader();for(const operand of [path.join(f.root,'outside.ts'),'../outside.ts','.git/config','config/a.ts','node_modules/a.ts','missing.ts','alias.ts','hard.ts','result.ts']){const r=f.record();r.message.content[0].input.file_path=operand;const out=await reader.read(r,f.normalize(r),f.session,f.config);assert.equal(out[0].fileOperationIdentity,undefined,operand);}
});
test('record budget caps three explicit operations and marks receipts limited',async t=>{
 const f=await fixture(t),r=f.record();r.message.content=Array.from({length:4},(_,i)=>({...structuredClone(r.message.content[0]),id:'edit-'+i}));const events=f.normalize(r);let calls=0;const reader=new FileOperationIdentityReader({resolve:async()=>{calls++;return {fileId:'1'.repeat(64),repositoryFileId:'2'.repeat(64),checkoutId:'3'.repeat(64)};}});
 const out=await reader.read(r,events,f.session,f.config);assert.equal(calls,3);assert.equal(out.filter(e=>e.fileOperationIdentity).length,3);assert(out.slice(0,3).every(e=>e.fileOperationIdentity?.limited===true));assert.equal(out[3].fileOperationIdentity,undefined);
});
test('timeout returns ordinary events while retaining one-worker gate until blocked IO settles',async t=>{
 const f=await fixture(t),r=f.record(),events=f.normalize(r);let calls=0,release!:(v:any)=>void;
 const reader=new FileOperationIdentityReader({resolve:async()=>{calls++;return new Promise(resolve=>release=resolve);}});
 assert.equal(await reader.read(r,events,f.session,f.config),events);assert.equal(calls,1);assert.equal(await reader.read(r,events,f.session,f.config),events);assert.equal(calls,1);release(undefined);await new Promise(resolve=>setImmediate(resolve));
});
test('public receipt projection drops unknown fields and refuses wrong event stale resolution and unsupported versions',async t=>{
 const f=await fixture(t),r=f.record(),event=(await new FileOperationIdentityReader().read(r,f.normalize(r),f.session,f.config))[0],value=event.fileOperationIdentity!;assert(value);
 const dirty={...value,path:'PRIVATE_PATH_CANARY',raw:'PRIVATE_RAW_CANARY',files:value.files.map(x=>({...x,path:'PRIVATE_FILE_CANARY'}))};
 const clean=publicFileOperationEvent({...event,fileOperationIdentity:dirty});assert.doesNotMatch(JSON.stringify(clean.fileOperationIdentity),/PRIVATE/);assert.deepEqual(clean.fileOperationIdentity,value);
 for(const patch of [{schema:'unknown'},{eventKey:'other'},{resolvedAt:new Date(Date.parse(event.occurredAt)+31000).toISOString()},{files:[]},{files:[{fileId:'bad'}]}])assert.equal(publicFileOperationIdentity({...value,...patch},event),undefined);
 const historical={...event,evidence:{...event.evidence,historical:true}};assert.equal(publicFileOperationEvent(historical).fileOperationIdentity,undefined);
 const snapshot={sessions:[f.session],events:[{...event,fileOperationIdentity:dirty}],lastSeq:1,observer:{}};assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(snapshot)),/PRIVATE/);
});
test('Store retains initial receipt and original provenance across duplicate metadata rewrites and restart',async t=>{
 const f=await fixture(t),r=f.record(),event=(await new FileOperationIdentityReader().read(r,f.normalize(r),f.session,f.config))[0],store=new Store(':memory:');t.after(()=>store.close());assert(event.fileOperationIdentity);event.sourceStreamId='4'.repeat(64);store.append(event,f.session);
 const changed={...event,sourceStreamId:'5'.repeat(64),detail:{label:'updated display metadata',targets:[]},fileOperationIdentity:undefined,evidence:{...event.evidence,historical:true},observedAt:new Date().toISOString()};store.append(changed,f.session);assert.deepEqual(store.after(0)[0].fileOperationIdentity,event.fileOperationIdentity);assert.equal(store.after(0)[0].evidence.historical,false);assert.equal(store.after(0)[0].sourceStreamId,'4'.repeat(64));
});
test('actual Collector preserves identity for newly appended Claude edits but never backfills initial historical rows',async t=>{
 const f=await fixture(t),claude=path.join(f.root,'claude'),home=path.join(f.root,'codex'),folder=path.join(claude,'projects','fixture');await mkdir(folder,{recursive:true});await mkdir(path.join(home,'sessions'),{recursive:true});
 const file=path.join(folder,'s.jsonl'),initial=f.record();await writeFile(file,JSON.stringify(initial)+'\n');const store=new Store(':memory:');let collector=new Collector(f.config,store,()=>{},home,claude);t.after(async()=>{await collector.stop();store.close();});
 await collector.poll();assert.equal(store.after(0).find(e=>e.kind==='tool.started')?.fileOperationIdentity,undefined);
 const live=f.record();live.message.content[0].id='live-edit';await appendFile(file,JSON.stringify(live)+'\n');await collector.poll();const event=store.after(0).find(e=>e.toolId==='live-edit')!;assert(event.fileOperationIdentity);assert.equal(event.evidence.historical,false);assert.equal(collector.observer.parseErrors,0);
 await collector.stop();collector=new Collector(f.config,store,()=>{},home,claude);await collector.poll();assert.deepEqual(store.after(0).find(e=>e.toolId==='live-edit')?.fileOperationIdentity,event.fileOperationIdentity);
});
test('actual snapshot and reconnect SSE remove new-field raw canaries before public delivery',async t=>{
 const f=await fixture(t),r=f.record(),event=(await new FileOperationIdentityReader().read(r,f.normalize(r),f.session,f.config))[0];assert(event.fileOperationIdentity);
 const dirty={...event,seq:1,fileOperationIdentity:{...event.fileOperationIdentity,raw:'PRIVATE_IDENTITY_CANARY'}},snapshot=()=>({workspaceRoot:f.root,projects:[],sessions:[f.session],events:[dirty],lastSeq:1,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'}} as any);
 let handler:any;const server=http.createServer((req,res)=>handler(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const port=(server.address() as any).port;handler=createRequestHandler({port,snapshot,after:()=>[dirty],clients:new Set()} as any);
 t.after(()=>{server.closeAllConnections();server.close();});
 const json=await fetch('http://127.0.0.1:'+port+'/api/snapshot').then(r=>r.text());assert.doesNotMatch(json,/PRIVATE_IDENTITY/);assert.match(json,/explicit-record-path-at-ingest/);
 const response=await fetch('http://127.0.0.1:'+port+'/api/events?after=0'),reader=response.body!.getReader();try{const first=await reader.read(),body=new TextDecoder().decode(first.value);assert.match(body,/event: observation/);assert.match(body,/event: snapshot/);assert.doesNotMatch(body,/PRIVATE_IDENTITY/);}finally{await reader.cancel();}
});

test('oversized Git indirection metadata is rejected without unbounded reads or raw errors',async t=>{
 const f=await fixture(t),linked=path.join(f.root,'malformed-checkout');await mkdir(linked);await writeFile(path.join(linked,'result.ts'),'fixture\n');await writeFile(path.join(linked,'.git'),'gitdir: '+ 'PRIVATE_CANARY'.repeat(500));
 const session={...f.session,checkout:linked},r=f.record({cwd:linked,message:{content:[{type:'tool_use',id:'edit-1',name:'Edit',input:{file_path:'result.ts'}}]}});
 const result=await new FileOperationIdentityReader().read(r,f.normalize(r,session),session,f.config);assert.equal(result[0].fileOperationIdentity,undefined);assert.doesNotMatch(JSON.stringify(result),/PRIVATE_CANARY/);
});

test('live source stream identity is shared by request/results, immutable for old rows, and changes on rewrite/restart',async t=>{
 const f=await fixture(t),claude=path.join(f.root,'claude'),home=path.join(f.root,'codex'),folder=path.join(claude,'projects','fixture');await mkdir(folder,{recursive:true});await mkdir(path.join(home,'sessions'),{recursive:true});const file=path.join(folder,'s.jsonl'),initial={type:'user',sessionId:'s',cwd:f.repo,timestamp:new Date().toISOString(),message:{content:'synthetic'}};
 await writeFile(file,JSON.stringify(initial)+'\n');const store=new Store(':memory:');let collector=new Collector(f.config,store,()=>{},home,claude);t.after(async()=>{await collector.stop();store.close();});await collector.poll();
 const request=f.record();await appendFile(file,JSON.stringify(request)+'\n');await collector.poll();const started=store.after(0).find(e=>e.toolId==='edit-1')!;assert.match(started.sourceStreamId!,/^[a-f0-9]{64}$/);
 const result={...initial,timestamp:new Date().toISOString(),message:{content:[{type:'tool_result',tool_use_id:'edit-1',is_error:false}]}};await appendFile(file,JSON.stringify(result)+'\n');await collector.poll();assert.equal(store.after(0).find(e=>e.kind==='tool.completed'&&e.toolId==='edit-1')?.sourceStreamId,started.sourceStreamId);
 await writeFile(file,JSON.stringify(initial)+'\n');await collector.poll();const next=f.record();next.message.content[0].id='after-rewrite';await appendFile(file,JSON.stringify(next)+'\n');await collector.poll();const after=store.after(0).find(e=>e.toolId==='after-rewrite')!;assert.match(after.sourceStreamId!,/^[a-f0-9]{64}$/);assert.notEqual(after.sourceStreamId,started.sourceStreamId);
 await collector.stop();collector=new Collector(f.config,store,()=>{},home,claude);await collector.poll();assert.equal(store.after(0).find(e=>e.toolId==='after-rewrite')?.sourceStreamId,after.sourceStreamId);
 const late={...result,timestamp:new Date().toISOString(),message:{content:[{type:'tool_result',tool_use_id:'after-rewrite',is_error:false}]}};await appendFile(file,JSON.stringify(late)+'\n');await collector.poll();assert.notEqual(store.after(0).find(e=>e.kind==='tool.completed'&&e.toolId==='after-rewrite')?.sourceStreamId,after.sourceStreamId);
});

test('two actual collected live Claude request/result streams yield one advisory without any tool execution',async t=>{
 const f=await fixture(t),claude=path.join(f.root,'claude'),home=path.join(f.root,'codex'),folder=path.join(claude,'projects','fixture');await mkdir(folder,{recursive:true});await mkdir(path.join(home,'sessions'),{recursive:true});
 const source=(id:string)=>path.join(folder,id+'.jsonl'),initial=(id:string)=>({type:'user',sessionId:id,cwd:f.repo,timestamp:new Date().toISOString(),message:{content:'synthetic'}});
 for(const id of ['s','t'])await writeFile(source(id),JSON.stringify(initial(id))+'\n');
 const store=new Store(':memory:'),collector=new Collector(f.config,store,()=>{},home,claude);t.after(async()=>{await collector.stop();store.close();});await collector.poll();
 for(const id of ['s','t']){const r=f.record({sessionId:id});await appendFile(source(id),JSON.stringify(r)+'\n');await collector.poll();}
 for(const id of ['s','t']){const r={...initial(id),message:{content:[{type:'tool_result',tool_use_id:'edit-1',is_error:false}]}};await appendFile(source(id),JSON.stringify(r)+'\n');await collector.poll();}
 const snapshot=collector.snapshot(),model=fileOverlapModel({sessionId:'claude:s',workspace:f.root,lastSeq:snapshot.lastSeq,observing:true,sessions:snapshot.sessions,events:snapshot.events,now:Date.now()});assert(model.available);assert.equal(model.matches,1);assert.equal(model.rows[0].otherSessionId,'claude:t');assert.equal(model.basis,'received-request-result-span');
});
