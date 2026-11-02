import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {createDirectoryEditor} from '../server/directory.ts';
import {createRequestHandler} from '../server/http.ts';
import {searchMemory,selectMemory,validateMemory,type MemoryScope} from '../shared/memory.ts';
import type {OfficeConfig,Session,Snapshot} from '../shared/contracts.ts';
import type {Directory} from '../shared/directory.ts';

// Native writer contention on a test-owned DB, not a real load/OS/storage outage.
for(const mode of ['update','delete'] as const)for(const release of ['commit','rollback'] as const)
 test('selected U009 directory native writer recovery '+mode+' '+release,{timeout:20000},async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-directory-contention-')),db=path.join(root,'fixture.sqlite'),store=new Store(db);
  let peer:Store|undefined,port=0,notifications=0,closed=false;
  const clients=new Set<http.ServerResponse>(),requests:{method?:string;path?:string}[]=[],errors:{errcode?:number;message:string;transaction:boolean}[]=[],trace:unknown[]=[];
  const projects=['p','q'].map((id,i)=>({id,name:id,root:path.join(root,id),floor:i+1,enabled:true,exists:true,color:'#123456',sessionCount:id==='p'?1:0}));
  const config:OfficeConfig={workspaceRoot:root,projects,observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
  const stamp='2026-11-02T00:00:00.000Z',session:Session={id:'observed',projectId:'p',provider:'codex',checkout:path.join(root,'p'),version:'fixture',phase:'active',activity:'reading',summary:'fixture',lastEventAt:stamp,lastObservedAt:stamp,activeTools:{call:'reading'}};
  const board={revision:7,tasks:[],collaborations:[]};store.saveBoard(board);store.save(session);
  const edit=createDirectoryEditor(store,config,()=>[session],()=>notifications++);
  const send=(data:unknown)=>{const d=store.directory();return edit({generation:d.generation,revision:d.revision,type:'note.save',data});};
  send({projectId:'p',title:'기존 노트',text:'옛기준',provenance:'synthetic fixture'});send({projectId:'q',title:'다른 노트',text:'다른기준',provenance:'synthetic fixture'});notifications=0;
  const before=store.directory(),old=before.notes.find(n=>n.projectId==='p')!,other=before.notes.find(n=>n.projectId==='q')!,scope=(query:string,projectId='p'):MemoryScope=>({projectId,employeeId:'all',query,includeOld:true}),selection=selectMemory(before,scope('옛기준'),[old.id]);
  const request={generation:before.generation,revision:before.revision,type:mode==='update'?'note.save':'note.delete',data:mode==='update'?{...old,text:'새기준'}:{id:old.id}};
  const raw=()=>store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data;
  const beforeRaw=raw(),peerVersion:Directory={...structuredClone(before),revision:before.revision+1};peerVersion.notes=peerVersion.notes.map(n=>n.id===other.id?{...n,text:'동료기준',updatedAt:stamp}:n);
  const snapshot=():Snapshot=>({workspaceRoot:root,projects,sessions:store.sessions(),events:[],lastSeq:store.seq,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'isolated directory contention'},board:store.board(),directory:store.directory()});
  let handler:ReturnType<typeof createRequestHandler>;
  const server=http.createServer((req,res)=>{requests.push({method:req.method,path:req.url});void handler(req,res);});
  const httpRequest=(input?:unknown,snapshotPath=false)=>new Promise<{status:number;body:any}>((resolve,reject)=>{
   const data=input===undefined?undefined:JSON.stringify(input);const req=http.request({hostname:'127.0.0.1',port,path:snapshotPath?'/api/snapshot':'/api/directory',method:data?'POST':'GET',agent:false,headers:data?{Origin:'http://127.0.0.1:'+port,'X-Office-Intent':'manual','Content-Type':'application/json','Content-Length':Buffer.byteLength(data)}:{}},res=>{
    let body='';res.setEncoding('utf8');res.on('data',chunk=>{body+=chunk;if(Buffer.byteLength(body)>128*1024)req.destroy(Error('Fixture response bound'));});res.on('error',reject);res.on('aborted',()=>reject(Error('Incomplete fixture response')));res.on('end',()=>{try{assert(res.complete);resolve({status:res.statusCode!,body:JSON.parse(body)});}catch(e){reject(e);}});
   });req.setTimeout(5000,()=>req.destroy(Error('Owned HTTP deadline')));req.on('error',reject);req.end(data);
  });
  t.diagnostic(JSON.stringify({root,mode,release,nativeSqliteBusy:true,preserved:true}));
  try{
   await writeFile(path.join(root,'before.json'),JSON.stringify({before,board,session,request,selection},null,2),{flag:'wx'});
   await writeFile(path.join(root,'peer-uncommitted.json'),JSON.stringify(peerVersion,null,2),{flag:'wx'});
   peer=new Store(db);assert.deepEqual(peer.directory(),before);assert.equal(Number(Object.values(store.db.prepare('PRAGMA busy_timeout').get()!)[0]),1000);
   peer.db.exec('BEGIN IMMEDIATE');peer.saveDirectory(peerVersion);assert(peer.db.isTransaction);assert.deepEqual(store.directory(),before);
   await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));port=(server.address() as {port:number}).port;assert(![4310,4311].includes(port));
   handler=createRequestHandler({port,distRoot:path.join(root,'unused-dist'),snapshot,after:()=>[],clients,directory:()=>store.directory(),editDirectory:input=>{try{return edit(input);}catch(error){errors.push({errcode:(error as {errcode?:number}).errcode,message:String(error),transaction:store.db.isTransaction});throw error;}}});
   for(let attempt=0;attempt<2;attempt++){
    const started=performance.now(),failed=await httpRequest(request);trace.push({stage:'busy',attempt,status:failed.status,elapsedMs:performance.now()-started});assert.equal(failed.status,500);assert.equal(typeof failed.body.error,'string');assert.deepEqual(Object.keys(failed.body),['error']);assert(!failed.body.error.includes(root));assert(!failed.body.error.includes(path.basename(root)));assert(!failed.body.error.includes('database is locked'));assert(!failed.body.error.includes('SQLITE'));
    assert.equal(errors.at(-1)?.errcode,5);assert.equal(errors.at(-1)?.transaction,false);assert(peer.db.isTransaction);assert.equal(notifications,0);assert.equal(raw(),beforeRaw);assert.deepEqual(store.directory(),before);assert.equal(searchMemory(store.directory(),scope('옛기준')).total,1);assert.equal(searchMemory(store.directory(),scope('새기준')).total,0);validateMemory(store.directory(),selection);assert.deepEqual(store.board(),board);assert.deepEqual(store.sessions(),[session]);assert.equal(store.seq,0);
   }
   const during=await httpRequest();assert.equal(during.status,200);assert.deepEqual(during.body,before);assert.equal(notifications,0);
   peer.db.exec(release==='commit'?'COMMIT':'ROLLBACK');assert.equal(peer.db.isTransaction,false);
   const fresh=await httpRequest();assert.equal(fresh.status,200);const expected=release==='commit'?peerVersion:before;assert.deepEqual(fresh.body,expected);assert.deepEqual(store.directory(),expected);assert.deepEqual(peer.directory(),expected);
   if(release==='commit'){
    const committedRaw=raw(),stale=await httpRequest(request);assert.equal(stale.status,409);assert.equal(typeof stale.body.error,'string');assert.equal(raw(),committedRaw);assert.equal(notifications,0);assert.equal(errors.at(-1)?.errcode,undefined);assert.throws(()=>validateMemory(store.directory(),selection),/바뀌었습니다/);
   }else validateMemory(store.directory(),selection);
   // Only this explicit request after reading the current version may mutate.
   const saved=await httpRequest({...request,generation:fresh.body.generation,revision:fresh.body.revision});assert.equal(saved.status,200);const final=saved.body as Directory;
   assert.equal(final.generation,before.generation);assert.equal(final.revision,before.revision+(release==='commit'?2:1));assert.equal(notifications,1);assert.equal(final.notes.length,before.notes.length-(mode==='delete'?1:0));
   if(mode==='update'){const changed=final.notes.find(n=>n.id===old.id)!;assert(changed);assert.equal(changed.text,'새기준');assert.equal(changed.title,old.title);assert.equal(changed.provenance,old.provenance);assert.equal(changed.projectId,'p');assert.equal(changed.source,'manual');assert.equal(searchMemory(final,scope('새기준')).total,1);}else assert(!final.notes.some(n=>n.id===old.id));
   assert.equal(searchMemory(final,scope('옛기준')).total,0);assert.equal(searchMemory(final,scope('새기준','q')).total,0);assert.throws(()=>validateMemory(final,selection),/바뀌었습니다/);assert.deepEqual(final.notes.find(n=>n.id===other.id),expected.notes.find(n=>n.id===other.id));assert.deepEqual(peer.directory(),final);
   const observed=await httpRequest(undefined,true);assert.equal(observed.status,200);assert.deepEqual(observed.body.directory,final);assert.deepEqual(observed.body.board,board);assert.deepEqual(observed.body.sessions,[session]);assert.equal(observed.body.lastSeq,0);assert.equal(clients.size,0);assert.equal(requests.filter(r=>r.method==='POST').length,release==='commit'?4:3);assert.equal(requests.filter(r=>r.method==='GET').length,3);
   peer.close();peer=new Store(db);assert.deepEqual(peer.directory(),final);assert.deepEqual(peer.board(),board);assert.deepEqual(peer.sessions(),[session]);assert.equal(peer.seq,0);assert.equal(peer.db.isTransaction,false);
   await writeFile(path.join(root,'passed.json'),JSON.stringify({root,mode,release,trace,errors,requests,busyTimeoutMs:1000,notifications,finalRevision:final.revision,uncommittedPeerInvisible:true,busyPreservesRawAndSelection:true,peerCommitRetainedOrRollbackDiscarded:true,explicitFreshRetry:true,searchUpdateDelete:true,boardSessionUnchanged:true,realLoadOrStorageOutage:false},null,2),{flag:'wx'});
  }catch(error){await writeFile(path.join(root,'failure.json'),JSON.stringify({root,mode,release,error:String(error),trace,errors,requests,directory:store.directory()},null,2),{flag:'wx'});throw error;}
  finally{for(const c of clients)c.end();clients.clear();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));closed=!server.listening;if(peer?.db.isTransaction)peer.db.exec('ROLLBACK');peer?.close();store.close();await writeFile(path.join(root,'cleanup.json'),JSON.stringify({closed,ownedConnectionsClosed:true,filesPreserved:true}),{flag:'wx'});}
 });
