import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,readFile,appendFile,rm} from 'node:fs/promises';import path from 'node:path';import {tmpdir} from 'node:os';import {execFileSync} from 'node:child_process';
import {normalize} from '../server/normalize.ts';import {normalizeClaude} from '../server/claude.ts';import {FileOperationIdentityReader} from '../server/file-operation-identity.ts';import {codexFileOperands} from '../server/codex-file-operands.ts';import {inspectArtifactFile} from '../server/artifact-file-evidence.ts';import {fileOverlapModel} from '../src/file-overlap-model.ts';import {Collector} from '../server/collector.ts';import {Store} from '../server/store.ts';import {publicFileOperationEvent} from '../shared/file-operation-identity.mjs';import type {OfficeConfig,Session} from '../shared/contracts.ts';
const git=(r:string,...args:string[])=>execFileSync('git',['-C',r,...args],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();
async function fixture(t:any){
 const root=await mkdtemp(path.join(tmpdir(),'office-codex-file-')),repo=path.join(root,'repo');await mkdir(repo);await mkdir(path.join(repo,'src'));await writeFile(path.join(repo,'src/result.ts'),'PRIVATE_FILE_BODY\n');await writeFile(path.join(repo,'other.ts'),'second\n');git(repo,'init','--quiet');git(repo,'add','.');git(repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','fixture');
 const config={workspaceRoot:root,projects:[{id:'p',root:repo,enabled:true,name:'Fixture',floor:1,color:'#456'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:200000}} as OfficeConfig,session={id:'native-session',provider:'codex',projectId:'p',checkout:repo,version:'fixture',phase:'unknown',activity:'neutral',activeTools:{},summary:'',lastEventAt:new Date().toISOString(),lastObservedAt:new Date().toISOString()} as Session;
 const native=(paths=[path.join(repo,'src/result.ts')],type='item_started',id:unknown='patch-1')=>({type:'event_msg',timestamp:new Date().toISOString(),payload:{type,item:{type:'FileChange',id,status:type==='item_completed'?'completed':'in_progress',changes:Object.fromEntries(paths.map(p=>[p,{type:'update',unified_diff:'PRIVATE_DIFF_CANARY'}]))}}});
 const patch=(paths=[path.join(repo,'src/result.ts')])=>({type:'response_item',timestamp:new Date().toISOString(),payload:{type:'custom_tool_call',name:'apply_patch',call_id:'patch-1',input:'*** Begin Patch\n'+paths.map(p=>'*** Update File: '+p+'\n@@\n-PRIVATE_OLD\n+PRIVATE_NEW').join('\n')+'\n*** End Patch'}});
 const events=(r:any,s=session)=>{const e=normalize(r,{session:s,key:'event-key',file:'fixture.jsonl',offset:1,historical:false});return e?[e]:[];};
 t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});return {root,repo,config,session,native,patch,events};
}
test('native absolute FileChange records bind exact canonical IDs without storing diff or file bodies',async t=>{
 const f=await fixture(t),r=f.native(),events=f.events(r),out=await new FileOperationIdentityReader().read(r,events,f.session,f.config),value=out[0].fileOperationIdentity!,manual=await inspectArtifactFile(f.config,{projectId:'p',checkout:f.repo,relativePath:'src/result.ts'});
 assert(value);assert.equal(value.files[0].fileId,manual.fileId);assert.equal(value.files[0].repositoryFileId,manual.repositoryFileId);assert.equal(value.limited,false);assert.doesNotMatch(JSON.stringify(value),/PRIVATE|result.ts|F:/);assert.equal(events[0].fileOperationIdentity,undefined);
});
test('direct absolute patch headers and CRLF share the same native identity',async t=>{
 const f=await fixture(t),reader=new FileOperationIdentityReader(),a=f.native(),b=f.patch();b.payload.input=b.payload.input.replaceAll('\n','\r\n');const native=(await reader.read(a,f.events(a),f.session,f.config))[0].fileOperationIdentity!,patch=(await reader.read(b,f.events(b),f.session,f.config))[0].fileOperationIdentity!;assert(native&&patch);assert.deepEqual(native.files,patch.files);
});
test('multiple files stay in one operation receipt; failed/missing members mark the receipt partial',async t=>{
 const f=await fixture(t),reader=new FileOperationIdentityReader(),r=f.native([path.join(f.repo,'src/result.ts'),path.join(f.repo,'other.ts')]);let value=(await reader.read(r,f.events(r),f.session,f.config))[0].fileOperationIdentity!;assert(value);assert.equal(value.files.length,2);assert.equal(value.limited,false);
 r.payload.item.changes[path.join(f.repo,'missing.ts')]={type:'update',unified_diff:'PRIVATE_MISSING'};value=(await reader.read(r,f.events(r),f.session,f.config))[0].fileOperationIdentity!;assert(value);assert.equal(value.files.length,2);assert.equal(value.limited,true);
});
test('more than three literal files are partial and never silently complete',async t=>{
 const f=await fixture(t),paths=[] as string[];for(let i=0;i<4;i++){const p=path.join(f.repo,'f'+i+'.ts');await writeFile(p,'fixture\n');paths.push(p);}const r=f.native(paths),value=(await new FileOperationIdentityReader().read(r,f.events(r),f.session,f.config))[0].fileOperationIdentity!;assert(value);assert.equal(value.files.length,3);assert.equal(value.limited,true);
});
test('relative paths, wrapper scripts, move/add/delete and malformed raw IDs never acquire native identity',async t=>{
 const f=await fixture(t);const cases:any[]=[f.native(['src/result.ts']),f.patch(['src/result.ts']),f.native(undefined,'item_completed'),f.native(undefined,'item_started',{private:'PRIVATE_ID'}),{...f.patch(),payload:{...f.patch().payload,name:'exec',input:'await tools.apply_patch("PRIVATE_WRAPPER")'}}];
 const move=f.native();(Object.values(move.payload.item.changes)[0] as any).move_path=path.join(f.repo,'moved.ts');cases.push(move);
 const add=f.patch();add.payload.input=add.payload.input.replace('*** Update File:','*** Add File:');cases.push(add);
 const del=f.native();Object.values(del.payload.item.changes)[0].type='delete';cases.push(del);
 for(const r of cases){const events=f.events(r);assert.equal(codexFileOperands(r,events,f.session,f.config,Date.now()),undefined);}
});
test('partial relative/outside patch sets namespace/clock ambiguity or reused headers are not inferred',async t=>{
 const f=await fixture(t),cases:any[]=[f.patch([path.join(f.repo,'src/result.ts'),'relative.ts']),f.patch([path.join(f.repo,'src/result.ts'),path.join(f.repo,'src/result.ts')]),f.native([path.join(f.root,'outside.ts')])];
 const ns=f.patch();(ns.payload as any).namespace='untrusted';cases.push(ns);
 const old=f.native();old.timestamp=new Date(Date.now()-31000).toISOString();cases.push(old);const missing=f.native();delete (missing as any).timestamp;cases.push(missing);
 for(const r of cases)assert.equal(codexFileOperands(r,f.events(r),f.session,f.config,Date.now()),undefined);
});
test('absolute operands are independent of current cwd; actual nearest Git checkout supplies identity',async t=>{
 const f=await fixture(t),r=f.native(),session={...f.session,checkout:path.join(f.root,'UNRELATED_CURRENT_METADATA')},value=(await new FileOperationIdentityReader().read(r,f.events(r,session),session,f.config))[0].fileOperationIdentity!;assert(value);
 const same=(await inspectArtifactFile(f.config,{projectId:'p',checkout:f.repo,relativePath:'src/result.ts'})).fileId;assert.equal(value.files[0].fileId,same);
});
test('linked checkout absolute operands keep separate physical identity and shared repository path',async t=>{
 const f=await fixture(t),linked=path.join(f.root,'linked');git(f.repo,'worktree','add','--quiet','--detach',linked);const reader=new FileOperationIdentityReader(),a=f.native(),s={...f.session,checkout:linked},b=f.native([path.join(linked,'src/result.ts')]),first=(await reader.read(a,f.events(a),f.session,f.config))[0].fileOperationIdentity!,second=(await reader.read(b,f.events(b,s),s,f.config))[0].fileOperationIdentity!;assert(first&&second);assert.notEqual(first.files[0].fileId,second.files[0].fileId);assert.equal(first.files[0].repositoryFileId,second.files[0].repositoryFileId);
});
test('new live rollout metadata passes the same public whitelist without raw stream or path disclosure',async t=>{
 const f=await fixture(t),r=f.native(),event=(await new FileOperationIdentityReader().read(r,f.events(r),f.session,f.config))[0];event.sourceStreamId='4'.repeat(64);assert(event.fileOperationIdentity);const projected=publicFileOperationEvent({...event,sourceStreamId:'PRIVATE_STREAM_CANARY',fileOperationIdentity:{...event.fileOperationIdentity,raw:'PRIVATE_PATH_CANARY'} as any});assert.equal(projected.sourceStreamId,undefined);assert(projected.fileOperationIdentity);assert.doesNotMatch(JSON.stringify(projected.fileOperationIdentity),/PRIVATE/);
});
test('actual Codex and Claude collected requests on one file produce one observed-span advisory with no tool execution',async t=>{
 const f=await fixture(t),home=path.join(f.root,'codex'),claude=path.join(f.root,'claude'),cf=path.join(home,'sessions','rollout-s.jsonl'),af=path.join(claude,'projects','fixture','a.jsonl');await mkdir(path.dirname(cf),{recursive:true});await mkdir(path.dirname(af),{recursive:true});
 await writeFile(cf,JSON.stringify({type:'session_meta',payload:{id:f.session.id,cwd:f.repo,timestamp:new Date().toISOString()}})+'\n');
 const base=()=>({sessionId:'s',cwd:f.repo,timestamp:new Date().toISOString()});await writeFile(af,JSON.stringify({...base(),type:'user',message:{content:'synthetic'}})+'\n');
 const store=new Store(':memory:'),collector=new Collector(f.config,store,()=>{},home,claude);t.after(async()=>{await collector.stop();store.close();});await collector.poll();await appendFile(cf,JSON.stringify(f.native())+'\n');await collector.poll();
 await appendFile(af,JSON.stringify({...base(),type:'assistant',message:{content:[{type:'tool_use',id:'edit-claude',name:'Edit',input:{file_path:path.join(f.repo,'src/result.ts')}}]}})+'\n');await collector.poll();
 await appendFile(cf,JSON.stringify(f.native(undefined,'item_completed'))+'\n');await collector.poll();await appendFile(af,JSON.stringify({...base(),type:'user',message:{content:[{type:'tool_result',tool_use_id:'edit-claude',is_error:false}]}})+'\n');await collector.poll();
 const snapshot=collector.snapshot(),model=fileOverlapModel({sessionId:f.session.id,workspace:f.root,lastSeq:snapshot.lastSeq,observing:true,sessions:snapshot.sessions,events:snapshot.events,now:Date.now()});assert(model.available);assert.equal(model.matches,1);assert.equal(model.rows[0].otherSessionId,'claude:s');assert.equal(await readFile(path.join(f.repo,'src/result.ts'),'utf8'),'PRIVATE_FILE_BODY\n');assert.equal(collector.observer.parseErrors,0);
});

test('literal dot traversal and Windows drive-relative roots remain unconfirmed instead of being normalized',async t=>{
 const f=await fixture(t),r=f.native([f.repo+path.sep+'src'+path.sep+'..'+path.sep+'other.ts']);assert.equal(codexFileOperands(r,f.events(r),f.session,f.config,Date.now()),undefined);
 if(process.platform==='win32'){const rootRelative=f.native(['\\'+path.relative(path.parse(f.repo).root,path.join(f.repo,'other.ts'))]);assert.equal(codexFileOperands(rootRelative,f.events(rootRelative),f.session,f.config,Date.now()),undefined);}
 const c={...f.session,id:'claude:s',provider:'claude' as const},row={type:'assistant',sessionId:'s',cwd:f.repo,timestamp:new Date().toISOString(),message:{content:[{type:'tool_use',id:'edit',name:'Edit',input:{file_path:'src/../other.ts'}}]}},events=normalizeClaude(row,{session:c,key:'literal-dot',file:'fixture.jsonl',offset:1,historical:false});
 assert.equal((await new FileOperationIdentityReader().read(row,events,c,f.config))[0].fileOperationIdentity,undefined);
});
