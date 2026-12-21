import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {DatabaseSync} from 'node:sqlite';
import {mutateDirectory,createDirectoryEditor} from '../server/directory.ts';
import {DIRECTORY_LIMITS,employeeForSession,type Directory} from '../shared/directory.ts';
import {directoryViewIssue} from '../shared/directory-view.ts';
import {linkedSessionEmployees,profileSessions,mergeDirectorySnapshot,directoryEditable,directoryMemoryVersion,directoryResponseSnapshot,confirmsDirectoryRefresh,receiveDirectory,receiveDirectoryMutation} from '../src/directory-state.ts';
import type {OfficeConfig,Session,Snapshot} from '../shared/contracts.ts';
const config:OfficeConfig={workspaceRoot:'F:/fixture',projects:['p','q','disabled'].map((id,i)=>({id,name:id,root:'F:/'+id,floor:i+1,enabled:id!=='disabled',color:'#123456'})),observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
const s:Session={id:'session-one',projectId:'p',provider:'codex',checkout:'F:/p',version:'fixture',phase:'active',activity:'executing',summary:'observed',title:'observed title',activeTools:{call:'executing'},lastEventAt:'2026-10-28T00:00:00Z',lastObservedAt:'2026-10-28T00:00:00Z'};
const person={name:'수동 직원',role:'직접 지정한 역할',species:'fox'};
const selection=(session:Session)=>({sessionId:session.id,projectId:session.projectId,provider:session.provider??'codex'});
const note={projectId:'p',title:'수동 결정',text:'<script>plain text</script>\n직접 확인한 내용',provenance:'사용자가 확인한 문서'};
function fixture(t:{after:(fn:()=>void)=>void}){const store=new Store(':memory:');t.after(()=>store.close());return {store,send:(type:string,data:unknown,sessions:Session[]=[s])=>mutateDirectory(store,config,sessions,{type,data,generation:store.directory().generation,revision:store.directory().revision})};}
test('profiles persist separately from session identities and same names never merge',t=>{
 const {store,send}=fixture(t);let d=send('employee.save',person),first=d.employees[0];d=send('employee.save',person);assert.equal(d.employees.length,2);assert.notEqual(d.employees[1].id,first.id);assert.equal(d.links.length,0);
 d=send('session.link',{employeeId:first.id,...selection(s)});assert.equal(employeeForSession(d,s)?.id,first.id);assert.equal(employeeForSession(d,{...s,projectId:'q'}),undefined);assert.equal(employeeForSession(d,{...s,provider:'claude'}),undefined);
 const projected=profileSessions([s],d)[0];assert.equal(projected.manualProfile?.name,person.name);assert.equal(projected.title,s.title);assert.equal(projected.activity,s.activity);assert.equal(projected.summary,s.summary);assert.strictEqual(projected.activeTools,s.activeTools);assert.equal(s.manualProfile,undefined);assert.equal(store.seq,0);assert.equal(store.sessions().length,0);
});
test('link replacement requires unlinking; missing old sessions can be detached and new sessions explicitly linked',t=>{
 const {store,send}=fixture(t);let d=send('employee.save',person),first=d.employees[0];d=send('employee.save',{...person,name:'다른 직원'});const second=d.employees[1];
 d=send('session.link',{employeeId:first.id,...selection(s)});const revision=d.revision;assert.equal(send('session.link',{employeeId:first.id,...selection(s)}).revision,revision);
 assert.throws(()=>send('session.link',{employeeId:second.id,...selection(s)}),/해제/);assert.throws(()=>send('employee.delete',{id:first.id}),/연결/);
 d=send('session.unlink',{sessionId:s.id},[]);assert.equal(d.links.length,0);assert.equal(employeeForSession(d,s),undefined);
 const newSession={...s,id:'session-new',projectId:'q'};d=send('session.link',{employeeId:first.id,...selection(newSession)},[newSession]);assert.equal(employeeForSession(d,newSession)?.id,first.id);assert.equal(employeeForSession(d,s),undefined);
 const work:Session={...s,id:'work:one',provider:'work'},disabled={...s,id:'disabled',projectId:'disabled'};
 assert.throws(()=>send('session.link',{employeeId:first.id,...selection({...s,id:'missing'})}));assert.throws(()=>send('session.link',{employeeId:first.id,...selection(work)},[work]));assert.throws(()=>send('session.link',{employeeId:first.id,...selection(disabled)},[disabled]));assert.equal(store.seq,0);
});
test('a staff selection must match the current unique observed session before any write',t=>{
 const {store,send}=fixture(t);
 const before=send('employee.save',person),employeeId=before.employees[0].id;
 const selected={employeeId,...selection(s)};
 const moved={...s,projectId:'q'},switched:Session={...s,provider:'claude'};
 store.save(s);
 const raw=store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data;
 let notifications=0,observed:Session[]=store.sessions();
 const edit=createDirectoryEditor(store,config,()=>observed,()=>notifications++);
 const link=(data:unknown)=>edit({type:'session.link',generation:before.generation,revision:before.revision,data});
 const rejected=/다시 선택해 주세요/;
 for(const data of [{employeeId,sessionId:s.id},{...selected,projectId:undefined},{...selected,provider:undefined}]){
  assert.throws(()=>link(data),rejected);
 }
 store.save(moved);
 observed=store.sessions();
 assert.throws(()=>link(selected),rejected);
 for(const sessions of [[switched],[s,moved],[s,s],[]]){
  observed=sessions;
  assert.throws(()=>link(selected),rejected);
 }
 assert.equal(notifications,0);
 assert.deepEqual(store.directory(),before);
 assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data,raw);
 observed=store.sessions();
 const saved=link({employeeId,...selection(moved)});
 assert.equal(saved.revision,before.revision+1);
 assert.equal(notifications,1);
 assert.equal(employeeForSession(saved,moved)?.id,employeeId);
 assert.equal(employeeForSession(saved,s),undefined);
});
test('shared staff projection preserves each session and ignores ambiguous and Work identities',t=>{
 const {send}=fixture(t);
 const employee=send('employee.save',person).employees[0];
 const other:Session={...s,id:'claude:session-two',provider:'claude',projectId:'q',title:'second title',summary:'second activity',phase:'returned',lastOutcome:'failed',activeTools:{}};
 const sessions=[s,other];
 send('session.link',{employeeId:employee.id,...selection(s)},sessions);
 const directory=send('session.link',{employeeId:employee.id,...selection(other)},sessions);
 const profiles=linkedSessionEmployees(sessions,directory);
 const projected=profileSessions(sessions,directory,profiles);
 assert.deepEqual(projected.map(({manualProfile,...observed})=>observed),sessions);
 assert.deepEqual(projected.map(session=>session.manualProfile?.id),[employee.id,employee.id]);
 assert.deepEqual([...profiles.values()].map(profile=>profile.species),['fox','fox']);

 const work:Session={...projected[0],provider:'work'};
 const ambiguous=[projected[0],{...s,projectId:'q'},other];
 assert.deepEqual(profileSessions(ambiguous,directory).map(session=>session.manualProfile?.id),[undefined,undefined,employee.id]);
 assert.equal(linkedSessionEmployees([work],directory).size,0);
 assert.equal(profileSessions([work],directory)[0].manualProfile,undefined);

 const unlinked=send('session.unlink',{sessionId:s.id},sessions);
 assert.deepEqual(profileSessions(projected,unlinked).map(session=>session.manualProfile?.id),[undefined,employee.id]);
});
test('manual notes retain provenance and server time; edits and deletion never create observations',t=>{
 const {store,send}=fixture(t);const employee=send('employee.save',person).employees[0];let d=send('note.save',{...note,employeeId:employee.id,source:'observed',updatedAt:'fake'}),saved=d.notes[0];
 assert.equal(saved.source,'manual');assert.equal(saved.provenance,note.provenance);assert.equal(saved.text,note.text);assert.ok(Number.isFinite(Date.parse(saved.updatedAt)));assert.notEqual(saved.updatedAt,'fake');assert.throws(()=>send('employee.delete',{id:employee.id}));
 assert.throws(()=>send('note.save',{...saved,projectId:'q'}));assert.throws(()=>send('note.save',{...note,employeeId:'unknown'}));assert.throws(()=>send('note.save',{...note,provenance:''}));assert.throws(()=>send('note.save',{...note,text:'x'.repeat(4001)}));assert.throws(()=>send('note.save',{...note,projectId:'disabled'}));
 d=send('note.save',{...saved,text:'修正した手動メモ',employeeId:''});assert.equal(d.notes[0].employeeId,undefined);send('employee.delete',{id:employee.id});d=send('note.delete',{id:saved.id});assert.equal(d.notes.length,0);assert.equal(store.seq,0);
});
test('typed notes retain a single correction history and reject changes that would reassign or restore an old claim',t=>{
 const {store,send}=fixture(t);
 const legacy=send('note.save',note).notes[0];
 const typed={...note,memoryKind:'episodic',memorySubject:'event',memoryCheck:'reported',occurredOn:'2026-10-27',learnedOn:'2026-10-28'};
 const first=send('note.save',typed).notes.at(-1)!;
 assert.equal(first.memory?.check,'reported');
 assert.equal(first.source,'manual');
 assert.equal(store.directory().notes[0].memory,undefined);
 assert.throws(()=>send('note.save',{...typed,id:first.id,memoryCheck:'verified'}),/정정/);
 assert.throws(()=>send('note.save',{...typed,occurredOn:'2026-02-29'}),/날짜/);
 assert.throws(()=>send('note.save',{...typed,learnedOn:'2026-10-26'}),/발생일/);
 assert.throws(()=>send('note.save',{...typed,validFrom:'2026-10-29',validThrough:'2026-10-28'}),/유효 시작일/);
 assert.throws(()=>send('note.save',{...typed,memoryCheck:'fact'}),/확인 상태/);
 const correction={...typed,id:first.id,text:'정정된 기록',memoryCheck:'verified',learnedOn:'2026-10-29',provenance:'회의록 원본',correction:'회의록과 대조해 날짜를 수정'};
 assert.throws(()=>send('note.correct',{...correction,projectId:'q'}),/프로젝트/);
 assert.throws(()=>send('note.correct',{...correction,correction:''}),/입력/);
 const employee=send('employee.save',person).employees[0];
 assert.throws(()=>send('note.correct',{...correction,employeeId:employee.id}),/직원 분류/);
 const before=store.directory();
 const corrected=send('note.correct',correction);
 const second=corrected.notes.at(-1)!;
 assert.equal(second.memory?.supersedes,first.id);
 assert.equal(second.memory?.check,'verified');
 assert.equal(second.provenance,'회의록 원본');
 assert.deepEqual(corrected.notes.find(n=>n.id===first.id),before.notes.find(n=>n.id===first.id));
 assert.equal(directoryViewIssue(corrected),undefined);
 assert.throws(()=>mutateDirectory(store,config,[],{generation:before.generation,revision:before.revision,type:'note.correct',data:correction}),/다른 변경/);
 assert.throws(()=>send('note.correct',correction),/대체되지 않은/);
 assert.throws(()=>send('note.delete',{id:second.id}),/이력 전체 삭제/);
 const third=send('note.correct',{...correction,id:second.id,memoryCheck:'reported'}).notes.at(-1)!;
 assert.equal(third.memory?.check,'reported');
 assert.ok(directoryViewIssue({...corrected,notes:[...corrected.notes,{...second,id:'fork'}]}));
 assert.ok(directoryViewIssue({...corrected,notes:corrected.notes.filter(n=>n.id!==first.id)}));
 assert.deepEqual(send('note.delete-series',{id:second.id}).notes.map(n=>n.id),[legacy.id]);
 assert.equal(store.seq,0);
});
for(const [field,max] of [['name',80],['role',200],['title',120],['text',4000],['provenance',300]] as const){
 test('directory rejects NFC overflow and accepts the exact limit for '+field,t=>{
  const {store,send}=fixture(t);
  const employee=field==='name'||field==='role',type=employee?'employee.save':'note.save';
  send(type,employee?person:note);
  const before=store.directory(),original=employee?before.employees[0]:before.notes[0];
  // U+0344 expands to U+0308 U+0301 even under NFC.
  const boundary='\u0344'+'a'.repeat(max-2);
  assert.throws(()=>send(type,{...original,[field]:boundary+'a'}),/길이/);
  assert.deepEqual(store.directory(),before);
  send(type,{...original,[field]:boundary});
  const saved=store.directory();
  assert.equal(saved.revision,before.revision+1);
  assert.equal(employee?saved.employees[0][field]:saved.notes[0][field],boundary.normalize('NFC'));
  assert.equal(directoryViewIssue(saved),undefined);
 });
}
test('stale revision and generation, invalid inputs and storage failure leave committed state untouched',t=>{
 const {store,send}=fixture(t),initial=store.directory();send('employee.save',person);const before=store.directory();
 for(const request of [{type:'employee.save',data:person,...initial},{type:'employee.save',data:person,generation:'wrong',revision:before.revision}])assert.throws(()=>mutateDirectory(store,config,[s],request),/다른 변경/);
 for(const data of [{...person,name:''},{...person,species:'dragon'},{...person,name:'hidden\u202ename'},{...person,role:'x'.repeat(201)}])assert.throws(()=>send('employee.save',data));
 assert.deepEqual(store.directory(),before);const save=store.saveDirectory.bind(store);store.saveDirectory=()=>{throw Error('synthetic write failure');};assert.throws(()=>send('employee.save',person));store.saveDirectory=save;assert.deepEqual(store.directory(),before);
});
test('directory survives reopen and separate SQLite connections reject stale versions',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-directory-')),file=path.join(root,'state.sqlite');let a:Store|undefined,b:Store|undefined;
 try{a=new Store(file);const original=a.directory();b=new Store(file);mutateDirectory(b,config,[s],{...original,type:'employee.save',data:person});assert.equal(a.directory().revision,1);assert.throws(()=>mutateDirectory(a!,config,[s],{...original,type:'employee.save',data:person}),/다른変更|다른 변경/);b.close();b=undefined;a.close();a=new Store(file);assert.equal(a.directory().employees[0].name,person.name);assert.equal(a.directory().generation,original.generation);}
 finally{b?.close();a?.close();assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});
test('caps prevent oversized shared snapshots and excessive profiles, links and notes',t=>{
 const {store,send}=fixture(t);const base=store.directory(),entry=send('employee.save',person).employees[0];store.saveDirectory({...base,employees:Array.from({length:100},(_,i)=>({...entry,id:'employee-'+i}))});assert.throws(()=>send('employee.save',person));
 const notes=Array.from({length:200},(_,i)=>({...note,id:'note-'+i,source:'manual' as const,updatedAt:s.lastEventAt}));store.saveDirectory({...base,notes});assert.throws(()=>send('note.save',note));
 store.saveDirectory({...base,employees:[entry],links:Array.from({length:1000},(_,i)=>({sessionId:'old-'+i,employeeId:entry.id,projectId:'p',provider:'codex' as const,source:'manual' as const,updatedAt:s.lastEventAt}))});assert.throws(()=>send('session.link',{employeeId:entry.id,...selection(s)}));
 const bulky:Directory={...base,notes:[]};while(Buffer.byteLength(JSON.stringify(bulky))<DIRECTORY_LIMITS.bytes-1000)bulky.notes.push({...notes[0],id:'bulk-'+bulky.notes.length,text:'한'.repeat(1000)});store.saveDirectory(bulky);assert.throws(()=>send('note.save',{...note,text:'한'.repeat(4000)}),/512 KiB/);assert.equal(store.directory().revision,base.revision);
});
test('a locked pre-feature database keeps observation available and retries optional directory setup',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-directory-lock-')),file=path.join(root,'state.sqlite');let store:Store|undefined,locker:DatabaseSync|undefined;
 try{store=new Store(file);store.save(s);store.db.exec('DROP TABLE office_directory');store.close();store=undefined;locker=new DatabaseSync(file);locker.exec('BEGIN IMMEDIATE');store=new Store(file);assert.equal(store.directory().generation,'');assert.equal(store.sessions()[0].id,s.id);assert.throws(()=>mutateDirectory(store!,config,[s],{generation:'',revision:0,type:'employee.save',data:person}),/준비/);locker.exec('ROLLBACK');locker.close();locker=undefined;const later=Date.now()+6000;t.mock.method(Date,'now',()=>later);assert.ok(store.directory().generation);assert.equal(store.sessions()[0].summary,s.summary);}
 finally{locker?.close();store?.close();assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});}
});
test('editor announces committed changes only and no-op links leave the version alone',t=>{
 const {store}=fixture(t);let notifications=0;const edit=createDirectoryEditor(store,config,()=>[s],()=>notifications++),post=(type:string,data:unknown)=>edit({...store.directory(),type,data});
 const employee=post('employee.save',person).employees[0];assert.equal(notifications,1);post('session.link',{employeeId:employee.id,...selection(s)});assert.equal(notifications,2);post('session.link',{employeeId:employee.id,...selection(s)});assert.equal(notifications,2);assert.throws(()=>post('employee.delete',{id:employee.id}));assert.equal(notifications,2);
});
test('client revision guard preserves newer manual data but accepts a new database generation',t=>{
 const {store}=fixture(t),d=store.directory(),snapshot={workspaceRoot:'fixture',directory:{...d,revision:2}} as Snapshot,older={...snapshot,directory:{...d,revision:1}};
 assert.equal(mergeDirectorySnapshot(snapshot,older).directory?.revision,2);assert.equal(mergeDirectorySnapshot(snapshot,{...older,directory:{...d,generation:'new-db'}}).directory?.generation,'new-db');assert.equal(mergeDirectorySnapshot(snapshot,{...older,workspaceRoot:'other'}).directory?.revision,1);
 assert.equal(directoryEditable('127.0.0.1'),true);assert.equal(directoryEditable('localhost'),true);assert.equal(directoryEditable('example.ngrok.app'),false);assert.equal(directoryEditable('localhost.evil.example'),false);
});
test('directory GET and valid POST responses belong to the workspace and generation that started them',t=>{
 const original=fixture(t),replacement=fixture(t);
 const saved=original.send('employee.save',person);
 const request={workspaceRoot:'fixture',generation:saved.generation,revision:saved.revision,type:'session.link'};
 const linked=original.send('session.link',{employeeId:saved.employees[0].id,...selection(s)});
 const current={workspaceRoot:request.workspaceRoot,directory:saved,sessions:[s]} as Snapshot;
 const responses=[receiveDirectory(linked),receiveDirectoryMutation(linked,request)];
 for(const response of responses){
  assert.equal(directoryResponseSnapshot({...current,workspaceRoot:'other'},request,response),undefined);
  assert.equal(directoryResponseSnapshot({...current,directory:replacement.store.directory()},request,response),undefined);
  const update=directoryResponseSnapshot(current,request,response)!;
  assert.equal(profileSessions(update.sessions,update.directory!)[0].manualProfile?.name,person.name);
 }
 assert.equal(directoryResponseSnapshot(current,request,replacement.store.directory()),undefined);
 assert.equal(directoryResponseSnapshot(null,request,linked),undefined);
 const newer=original.send('session.unlink',{sessionId:s.id});
 const latest={...current,directory:newer};
 assert.strictEqual(mergeDirectorySnapshot(latest,directoryResponseSnapshot(latest,request,linked)!).directory,newer);
});
test('manual directory refresh can adopt a replacement confirmed by a fresh snapshot in the same workspace',t=>{
 const original=fixture(t).store.directory(),replacement=fixture(t).send('employee.save',person);
 const scope={workspaceRoot:'fixture',generation:original.generation};
 const current={workspaceRoot:scope.workspaceRoot,directory:original} as Snapshot;
 const fresh={...current,directory:replacement};
 assert.equal(confirmsDirectoryRefresh(scope,replacement,fresh),true);
 assert.equal(confirmsDirectoryRefresh(scope,replacement,{...fresh,workspaceRoot:'other'}),false);
 assert.equal(confirmsDirectoryRefresh(scope,replacement,current),false);
 assert.equal(confirmsDirectoryRefresh({workspaceRoot:scope.workspaceRoot,generation:replacement.generation},original,fresh),false);
});
test('U044 same-revision omission survives late snapshots even when the client clock is behind',t=>{
 const {store}=fixture(t),base={...store.directory(),revision:4};
 const note={id:'expires',projectId:'p',title:'Synthetic note',text:'Synthetic body',provenance:'fixture',source:'manual' as const,updatedAt:'2026-01-01',policy:{visibility:'team' as const,forgetOn:'2026-12-01'}};
 const live={workspaceRoot:'fixture',directory:{...base,notes:[note]}} as Snapshot;
 const projected={...live,directory:base},cutoff=Date.parse(note.policy.forgetOn);
 const omitted=mergeDirectorySnapshot(live,projected,cutoff-1);
 const late=mergeDirectorySnapshot(omitted,live,cutoff-1);
 assert.deepEqual(late.directory?.notes,[]);
 assert.notEqual(directoryMemoryVersion(live.directory!),directoryMemoryVersion(omitted.directory!));
 assert.equal(directoryMemoryVersion(late.directory!),directoryMemoryVersion(omitted.directory!));
 assert.deepEqual(mergeDirectorySnapshot(null,live,cutoff).directory?.notes,[]);
 const changed={...live,directory:{...live.directory!,revision:5}};
 assert.deepEqual(mergeDirectorySnapshot(omitted,changed,cutoff-1).directory?.notes,[note]);
 assert.deepEqual(live.directory?.notes,[note]);
});
