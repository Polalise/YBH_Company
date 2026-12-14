import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import http from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test, {type TestContext} from 'node:test';
import {build} from 'esbuild';
import {createDirectoryEditor,expireDirectoryMemory,searchEmployeeMemory} from '../server/directory.ts';
import {createMemoryHttp} from '../server/memory-http.ts';
import {Store} from '../server/store.ts';
import type {OfficeConfig,Session,Snapshot} from '../shared/contracts.ts';
import {memoryDirectoryFor} from '../shared/memory-read.ts';
import {memoryProposal,searchMemory,selectMemory} from '../shared/memory.ts';
import {applySnapshotDelta,readBaseline} from '../shared/snapshot-delta.ts';

const project=(id:string,enabled=true)=>({id,name:id,enabled,root:`F:/synthetic/${id}`,floor:0,color:'#000000'});
const config:OfficeConfig={workspaceRoot:'synthetic',projects:[project('a'),project('b'),project('inactive',false)],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
const scope={projectId:'a',employeeId:'all',query:'',includeOld:true};
const body={projectId:'a',title:'remember',text:'searchable',provenance:'synthetic'};
const typed={...body,memoryKind:'episodic',memorySubject:'event',memoryCheck:'reported',learnedOn:'2020-01-01'};
const makeSession=(id:string,projectId='a'):Session=>({id,projectId,provider:'codex',checkout:'synthetic',version:'synthetic',phase:'active',activity:'reading',summary:'synthetic',activeTools:{},lastEventAt:'2026-01-01',lastObservedAt:'2026-01-01'});
function fixture(t:TestContext,file=':memory:'){
 const store=new Store(file),sessions=[makeSession('alice'),makeSession('bob'),makeSession('other','b'),makeSession('unlinked')];
 t.after(()=>store.close());
 let notified=0;
 const edit=createDirectoryEditor(store,config,()=>sessions,()=>notified++);
 const change=(type:string,data:unknown,basis=store.directory())=>edit({type,data,generation:basis.generation,revision:basis.revision});
 const add=(label:string)=>change('employee.save',{name:label,species:'cat'}).employees.at(-1)!.id;
 return {store,sessions,change,add,notifications:()=>notified};
}

test('U044 applies project and employee identity before ranking or producing context',t=>{
 const {store,sessions,change,add}=fixture(t),alice=add('same'),bob=add('same');
 change('session.link',{sessionId:'alice',employeeId:alice,projectId:'a',provider:'codex'});
 change('session.link',{sessionId:'bob',employeeId:bob,projectId:'a',provider:'codex'});
 change('session.link',{sessionId:'other',employeeId:alice,projectId:'b',provider:'codex'});
 for(const [title,visibility,employeeId,projectId] of [
  ['private-alice','private',alice,'a'],['private-bob','private',bob,'a'],['private-other','private',alice,'b'],
  ['team-a','team',undefined,'a'],['team-b','team',undefined,'b'],['public-a','public',undefined,'a'],
 ] as const)change('note.save',{...body,title,projectId,employeeId,policy:{visibility}});
 change('note.save',{...body,title:'default-team'});
 const titles=(result:ReturnType<typeof searchMemory>)=>result.hits.map(hit=>hit.note.title).sort();
 assert.deepEqual(titles(searchEmployeeMemory(store,config,sessions[0],scope)),['default-team','private-alice','public-a','team-a']);
 assert.deepEqual(titles(searchEmployeeMemory(store,config,sessions[1],scope)),['default-team','private-bob','public-a','team-a']);
 assert.equal(searchEmployeeMemory(store,config,sessions[1],{...scope,employeeId:alice,query:'private-alice'}).total,0);
 assert.equal(searchEmployeeMemory(store,config,sessions[0],{...scope,projectId:'b'}).total,0);
 assert.equal(searchEmployeeMemory(store,config,{...sessions[0],provider:'claude'},scope).total,0);
 assert.equal(searchEmployeeMemory(store,config,sessions[3],scope).total,0);
 const remote=memoryDirectoryFor(store.directory(),{kind:'remote'});
 assert.deepEqual(titles(searchMemory(remote,scope)),['public-a']);
 const privateId=store.directory().notes.find(note=>note.title==='private-alice')!.id;
 assert.throws(()=>selectMemory(remote,scope,[privateId]));
 change('session.unlink',{sessionId:'alice'});
 assert.equal(searchEmployeeMemory(store,config,sessions[0],scope).total,0);
});

test('U044 policy is validated and updated for an entire correction series',t=>{
 const {change,store,add}=fixture(t),employeeId=add('owner');
 for(const policy of [null,{visibility:'private'},{visibility:'owner'},{visibility:'public',forgetOn:'2025-02-30'},{visibility:'public',forgetOn:'2020-01-01'}]){
  assert.throws(()=>change('note.save',{...body,policy}));
 }
 const root=change('note.save',{...typed,employeeId,policy:{visibility:'private'}}).notes[0];
 const correction={...typed,id:root.id,employeeId,title:'corrected',correction:'verified source'};
 assert.throws(()=>change('note.correct',{...correction,policy:{visibility:'public'}}),/정정 이력/);
 const before=change('note.correct',correction);
 assert.deepEqual(before.notes.map(note=>note.policy),[{visibility:'private'},{visibility:'private'}]);
 const after=change('note.policy',{id:root.id,policy:{visibility:'team'}},before);
 assert.deepEqual(after.notes.map(note=>note.policy),[{visibility:'team'},{visibility:'team'}]);
 assert.throws(()=>change('note.policy',{id:root.id,policy:{visibility:'public'}},before),/다른 변경/);
 assert.deepEqual(store.directory(),after);
});

test('U044 forgets only the chosen series and invalidates prior confirmation evidence',t=>{
 const {store,change,notifications}=fixture(t);
 const root=change('note.save',typed).notes[0];
 change('note.correct',{...typed,id:root.id,title:'revised',correction:'synthetic correction'});
 const before=change('note.save',{...body,title:'keep'}),tip=before.notes.find(note=>note.memory?.supersedes===root.id)!;
 const selected=selectMemory(before,scope,[tip.id]);
 assert.equal(memoryProposal(before,selected).evidence[0].title,'revised');
 assert.throws(()=>change('note.delete',{id:tip.id}),/정정 이력/);
 const after=change('note.delete-series',{id:tip.id});
 assert.equal(notifications(),4);
 assert.equal(after.revision,before.revision+1);
 assert.deepEqual(searchMemory(after,scope).hits.map(hit=>hit.note.title),['keep']);
 assert.throws(()=>memoryProposal(after,selected),/저장 목록이 바뀌었습니다/);
 assert.doesNotMatch(String(store.db.prepare('SELECT data FROM office_directory').get()?.data),/revised|synthetic correction/);
});

test('U044 hides expired content at the UTC boundary and removes it durably as one revision',t=>{
 const file=path.join(mkdtempSync(path.join(tmpdir(),'u044-retention-')),'office.sqlite'),{store,change}=fixture(t,file);
 const forgetOn='2099-03-02',cutoff=Date.parse(forgetOn),policy={visibility:'public',forgetOn};
 const root=change('note.save',{...typed,policy}).notes[0];
 const before=change('note.correct',{...typed,id:root.id,title:'expires',correction:'replace'});
 const selection=selectMemory(before,scope,[before.notes.at(-1)!.id],cutoff-1);
 assert.equal(expireDirectoryMemory(store,cutoff-1),false);
 assert.equal(memoryDirectoryFor(before,{kind:'remote'},cutoff-1).notes.length,2);
 assert.equal(memoryDirectoryFor(before,{kind:'remote'},cutoff).notes.length,0);
 assert.throws(()=>memoryProposal(before,selection,cutoff),/검색 조건/);
 t.mock.method(Date,'now',()=>cutoff);
 const storedBefore=store.directory();
 assert.throws(()=>change('note.correct',{...typed,id:before.notes.at(-1)!.id,correction:'late correction'}),/보존 기간/);
 assert.deepEqual(store.directory(),storedBefore);
 assert.equal(expireDirectoryMemory(store,cutoff),true);
 assert.equal(expireDirectoryMemory(store,cutoff),false);
 const reopened=new Store(file);
 try{assert.equal(reopened.directory().revision,before.revision+1);assert.deepEqual(reopened.directory().notes,[]);}finally{reopened.close();}
});

test('U044 fails closed if a stored correction crosses policy boundaries',t=>{
 const {store,change}=fixture(t);
 const root=change('note.save',typed).notes[0];
 const broken=change('note.correct',{...typed,id:root.id,correction:'replace'});
 broken.notes[1].policy={visibility:'public'};
 store.saveDirectory(broken);
 assert.deepEqual(memoryDirectoryFor(store.directory(),{kind:'remote'}).notes,[]);
 assert.equal(searchMemory(store.directory(),scope).total,0);
 assert.throws(()=>change('note.delete-series',{id:root.id}),/정정 이력/);
});

test('employee memory projection removes both fictional fields without mutating the source',t=>{
 const {store,change,sessions}=fixture(t);
 const employee=change('employee.save',{name:'fixture',species:'cat',personality:'fictional personality',speakingStyle:'fictional style'}).employees[0];
 change('session.link',{employeeId:employee.id,sessionId:sessions[0].id,projectId:sessions[0].projectId,provider:sessions[0].provider});
 const saved=change('note.save',{...body,employeeId:employee.id,policy:{visibility:'private'}});
 const original=structuredClone(saved);
 const projected=memoryDirectoryFor(saved,{kind:'employee',projectId:sessions[0].projectId,employeeId:employee.id});
 const {personality,speakingStyle,...legacyProfile}=employee.profile!;
 assert.equal(personality,'fictional personality');
 assert.equal(speakingStyle,'fictional style');
 assert.deepEqual(projected.employees,[{...employee,profile:legacyProfile}]);
 assert.deepEqual(projected.notes,saved.notes);
 assert.deepEqual(projected.links,saved.links);
 assert.deepEqual(saved,original);
 assert.deepEqual(store.directory(),original);
});

async function legacyDirectoryClient(){
 const root=process.cwd();
 const baselineFiles=new Set(['src/directory-state.ts','shared/directory-view.ts','shared/employee-profile.ts']);
 const {outputFiles}=await build({
  stdin:{contents:"export {receiveDirectory,receiveDirectoryMutation} from './src/directory-state.ts'",resolveDir:root},
  bundle:true,format:'esm',write:false,
  plugins:[{name:'legacy-directory-client',setup({onLoad}){
   onLoad({filter:/(?:directory-state|directory-view|employee-profile)\.ts$/},({path:file})=>{
    const relative=path.relative(root,file).split(path.sep).join('/');
    if(!baselineFiles.has(relative))return;
    return {contents:execFileSync('git',['show',`c57f142:${relative}`],{cwd:root,encoding:'utf8',windowsHide:true}),loader:'ts'};
   });
  }}],
 });
 return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64')) as Promise<typeof import('../src/directory-state.ts')>;
}

test('origin negotiates fictional fields while legacy local clients can read and save',{timeout:15000},async t=>{
 const {store,change}=fixture(t),employeeId=change('employee.save',{name:'owner',species:'cat',personality:'PERSONALITY_CANARY',speakingStyle:'STYLE_CANARY'}).employees[0].id;
 const policy={visibility:'private'};
 const privateNote=change('note.save',{...body,title:'PRIVATE_NOTE_CANARY',employeeId,policy}).notes[0];
 change('note.save',{...body,title:'TEAM_NOTE_CANARY'});
 change('note.save',{...body,title:'public',policy:{visibility:'public'}});
 let router:ReturnType<typeof createMemoryHttp>;
 const server=http.createServer((req,res)=>void router.handle(req,res));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=server.address();assert(address&&typeof address==='object');
 const origin=`http://127.0.0.1:${address.port}`,read=store.directory.bind(store);
 const editDirectory=createDirectoryEditor(store,config,()=>[],()=>router.broadcast(true));
 router=createMemoryHttp({port:address.port,distRoot:'unused',directory:read,after:()=>[],
  editDirectory,
  snapshot:()=>({workspaceRoot:'synthetic',projects:[],lastSeq:0,sessions:[],events:[],observer:{status:'watching'},directory:read()}) as unknown as Snapshot});
 const control=new AbortController(),sameOrigin={'Sec-Fetch-Site':'same-origin'};
 const extended={...sameOrigin,'X-Office-Profile-View':'2'};
 t.after(()=>{control.abort();router.closeClients();server.closeAllConnections();return new Promise<void>(resolve=>server.close(()=>resolve()));});
 const legacyClient=await legacyDirectoryClient();
 for(const route of ['/api/directory','/api/snapshot']){
  const behindOldGateway=await fetch(origin+route+'?profileView=2',{headers:{'X-Office-Profile-View':'2'}});
  assert.equal(behindOldGateway.status,200);
  assert.doesNotMatch(await behindOldGateway.text(),/CANARY/);
  const legacy=await fetch(origin+route,{headers:sameOrigin});
  assert.equal(legacy.status,200);
  const legacyBody=await legacy.json();
  const legacyDirectory=legacyClient.receiveDirectory(legacyBody.directory??legacyBody);
  assert.match(JSON.stringify(legacyDirectory),/PRIVATE_NOTE_CANARY/);
  assert.doesNotMatch(JSON.stringify(legacyDirectory),/PERSONALITY_CANARY|STYLE_CANARY/);
  const local=await fetch(origin+route,{headers:extended});
  const text=await local.text();
  assert.match(text,/PRIVATE_NOTE_CANARY/);
  assert.match(text,/PERSONALITY_CANARY/);
  assert.match(text,/STYLE_CANARY/);
 }
 const unsupported=await fetch(origin+'/api/directory',{headers:{...sameOrigin,'X-Office-Profile-View':'3'}});
 assert.equal(unsupported.status,200);
 legacyClient.receiveDirectory(await unsupported.json());
 const post=async (name:string,view=sameOrigin)=>{
  const {generation,revision}=read();
  const request={type:'employee.save',generation,revision,data:{id:employeeId,name,species:'cat'}};
  const response=await fetch(origin+'/api/directory',{method:'POST',headers:{...view,Origin:origin,'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify(request)});
  assert.equal(response.status,200);
  return {request,saved:await response.json()};
 };
 const {request,saved}=await post('renamed by legacy client');
 const legacySaved=legacyClient.receiveDirectoryMutation(saved,request);
 assert.equal(legacySaved.employees[0].name,'renamed by legacy client');
 const newSaved=await post('renamed by extended client',extended);
 assert.equal(newSaved.saved.employees[0].profile.personality,'PERSONALITY_CANARY');
 assert.equal(newSaved.saved.employees[0].profile.speakingStyle,'STYLE_CANARY');
 assert.throws(()=>legacyClient.receiveDirectory(newSaved.saved));
 async function stream(headers:HeadersInit,query=''){
  const response=await fetch(origin+'/api/events'+query,{headers,signal:control.signal});
  assert.equal(response.status,200);
  const reader=response.body!.getReader(),decode=new TextDecoder();
  let pending='';
  return async()=>{
   while(!pending.includes('\n\n')){
    const {done,value}=await reader.read();assert(!done);pending+=decode.decode(value,{stream:true});
   }
   const end=pending.indexOf('\n\n'),frame=pending.slice(0,end);pending=pending.slice(end+2);return frame;
  };
 }
 const [remote,legacy,local]=await Promise.all([
  stream({'X-Office-Profile-View':'2'},'?profileView=2&delta=1'),
  stream(sameOrigin,'?delta=1'),
  stream(sameOrigin,'?profileView=2&delta=1'),
 ]);
 assert.doesNotMatch(await remote(),/CANARY/);
 const legacyFrame=await legacy();
 assert.match(legacyFrame,/event: baseline/);
 const eventData=(frame:string)=>frame.split('\n').find(line=>line.startsWith('data: '))!.slice(6);
 const legacyBaseline=readBaseline(eventData(legacyFrame));
 legacyClient.receiveDirectory(legacyBaseline.snapshot.directory);
 assert.match(legacyFrame,/PRIVATE_NOTE_CANARY/);
 assert.doesNotMatch(legacyFrame,/PERSONALITY_CANARY|STYLE_CANARY/);
 const initial=await local();
 assert.match(initial,/PRIVATE_NOTE_CANARY/);
 assert.match(initial,/PERSONALITY_CANARY/);
 change('note.delete',{id:privateNote.id});
 change('employee.save',{id:employeeId,name:'owner',species:'cat',personality:'UPDATED_CANARY'});
 router.broadcast(true);
 assert.doesNotMatch(await remote(),/CANARY/);
 const legacyDelta=applySnapshotDelta(legacyBaseline,eventData(await legacy()));
 const legacyUpdated=legacyClient.receiveDirectory(legacyDelta.snapshot.directory);
 assert.deepEqual(legacyUpdated.notes.map(note=>note.title),['TEAM_NOTE_CANARY','public']);
 const updated=await local();
 assert.match(updated,/event: delta/);
 assert.doesNotMatch(updated,/PRIVATE_NOTE_CANARY/);
 assert.match(updated,/UPDATED_CANARY/);
});
