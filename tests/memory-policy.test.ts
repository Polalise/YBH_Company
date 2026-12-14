import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import http from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test, {type TestContext} from 'node:test';
import {createDirectoryEditor,expireDirectoryMemory,searchEmployeeMemory} from '../server/directory.ts';
import {createMemoryHttp} from '../server/memory-http.ts';
import {Store} from '../server/store.ts';
import type {OfficeConfig,Session,Snapshot} from '../shared/contracts.ts';
import {memoryDirectoryFor} from '../shared/memory-read.ts';
import {memoryProposal,searchMemory,selectMemory} from '../shared/memory.ts';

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
 change('session.link',{sessionId:'alice',employeeId:alice});
 change('session.link',{sessionId:'bob',employeeId:bob});
 change('session.link',{sessionId:'other',employeeId:alice});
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

test('origin limits private notes and fictional profile fields to local JSON and SSE',{timeout:15000},async t=>{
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
 router=createMemoryHttp({port:address.port,distRoot:'unused',directory:read,after:()=>[],
  snapshot:()=>({lastSeq:0,sessions:[],events:[],observer:{status:'watching'},directory:read()}) as unknown as Snapshot});
 const control=new AbortController(),sameOrigin={'Sec-Fetch-Site':'same-origin'};
 t.after(()=>{control.abort();router.closeClients();server.closeAllConnections();return new Promise<void>(resolve=>server.close(()=>resolve()));});
 for(const route of ['/api/directory','/api/snapshot']){
  const behindOldGateway=await fetch(origin+route+'?view=operator',{headers:{'Accept-Encoding':'identity'}});
  assert.equal(behindOldGateway.status,200);
  assert.doesNotMatch(await behindOldGateway.text(),/CANARY/);
  const local=await fetch(origin+route,{headers:sameOrigin});
  const text=await local.text();
  assert.match(text,/PRIVATE_NOTE_CANARY/);
  assert.match(text,/PERSONALITY_CANARY/);
  assert.match(text,/STYLE_CANARY/);
 }
 async function stream(headers:HeadersInit){
  const response=await fetch(origin+'/api/events',{headers,signal:control.signal});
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
 const [remote,local]=await Promise.all([stream({}),stream(sameOrigin)]);
 assert.doesNotMatch(await remote(),/CANARY/);
 const initial=await local();
 assert.match(initial,/PRIVATE_NOTE_CANARY/);
 assert.match(initial,/PERSONALITY_CANARY/);
 change('note.delete',{id:privateNote.id});
 change('employee.save',{id:employeeId,name:'owner',species:'cat',personality:'UPDATED_CANARY'});
 router.broadcast(true);
 assert.doesNotMatch(await remote(),/CANARY/);
 const updated=await local();
 assert.doesNotMatch(updated,/PRIVATE_NOTE_CANARY/);
 assert.match(updated,/UPDATED_CANARY/);
});
