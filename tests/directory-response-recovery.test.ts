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

// Disconnect only the test-owned HTTP response after the real editor committed.
// This is synthetic transport injection, not an external network or OS failure.
for(const mode of ['create','update'] as const)for(const transport of ['reset','partial'] as const)
 test('selected U009 directory committed response loss '+mode+' '+transport,{timeout:15000},async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-directory-response-')),db=path.join(root,'fixture.sqlite');
  let store=new Store(db),peer:Store|undefined,port=0,notifications=0,armed=true,closed=false;
  const clients=new Set<http.ServerResponse>(),requests:{method?:string;path?:string}[]=[],injections:unknown[]=[],trace:unknown[]=[];
  const projects=['p','q'].map((id,i)=>({id,name:id,root:path.join(root,id),floor:i+1,enabled:true,exists:true,color:'#123456',sessionCount:id==='p'?1:0}));
  const config:OfficeConfig={workspaceRoot:root,projects,observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
  const stamp='2026-11-02T00:00:00Z',session:Session={id:'observed',projectId:'p',provider:'codex',checkout:path.join(root,'p'),version:'fixture',phase:'active',activity:'reading',summary:'fixture',lastEventAt:stamp,lastObservedAt:stamp,activeTools:{call:'reading'}};
  const board={revision:7,tasks:[],collaborations:[]};store.saveBoard(board);store.save(session);
  const edit=()=>createDirectoryEditor(store,config,()=>[session],()=>notifications++);
  const send=(data:unknown)=>{const d=store.directory();return edit()({generation:d.generation,revision:d.revision,type:'note.save',data});};
  send({projectId:'p',title:'원래 노트',text:'옛기준',provenance:'synthetic fixture'});send({projectId:'q',title:'별도 노트',text:'다른기준',provenance:'synthetic fixture'});notifications=0;
  const before=store.directory(),old=before.notes.find(n=>n.projectId==='p')!,other=before.notes.find(n=>n.projectId==='q')!,scope=(query:string,projectId='p'):MemoryScope=>({projectId,employeeId:'all',query,includeOld:true}),selection=selectMemory(before,scope('옛기준'),[old.id]);
  const request={generation:before.generation,revision:before.revision,type:'note.save',data:{...(mode==='update'?{id:old.id}:{}),projectId:'p',title:'응답 유실 노트',text:'수신기준',provenance:'synthetic fixture'}};
  const snapshot=():Snapshot=>({workspaceRoot:root,projects,sessions:store.sessions(),events:[],lastSeq:store.seq,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'isolated directory response fixture'},board:store.board(),directory:store.directory()});
  let handler:ReturnType<typeof createRequestHandler>;
  const server=http.createServer((req,res)=>{
   requests.push({method:req.method,path:req.url});
   if(armed&&req.method==='POST'&&req.url==='/api/directory'){
    armed=false;const originalEnd=res.end.bind(res);
    res.end=((chunk:unknown,...args:unknown[])=>{
     injections.push({transport,revision:store.directory().revision,notifications,transaction:store.db.isTransaction});
     if(transport==='reset')res.destroy();else{const data=Buffer.from(String(chunk));res.write(data.subarray(0,Math.max(1,Math.floor(data.length/2))));setImmediate(()=>res.destroy());}
     res.end=originalEnd;return res;
    }) as typeof res.end;
   }
   void handler(req,res);
  });
  t.diagnostic(JSON.stringify({root,mode,transport,synthetic:true,preserved:true}));
  // Raw client observes incomplete bytes rather than treating a 200 header as success.
  const httpRequest=(body?:unknown)=>new Promise<{status?:number;complete:boolean;body:string;error?:string}>((resolve,reject)=>{
   let done=false,status:number|undefined,raw='',response:http.IncomingMessage|undefined;
   const finish=(error?:string)=>{if(done)return;done=true;clearTimeout(timer);resolve({status,complete:response?.complete===true,body:raw,...(error?{error}:{})});};
   const data=body===undefined?undefined:JSON.stringify(body);
   const req=http.request({hostname:'127.0.0.1',port,path:'/api/directory',method:data?'POST':'GET',agent:false,headers:data?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data),Origin:'http://127.0.0.1:'+port,'X-Office-Intent':'manual'}:{}},res=>{
    response=res;status=res.statusCode;res.setEncoding('utf8');res.on('data',chunk=>{raw+=chunk;if(Buffer.byteLength(raw)>128*1024){req.destroy();reject(Error('Fixture response bound'));}});res.on('end',()=>finish());res.on('aborted',()=>finish('aborted'));res.on('error',e=>finish(e.message));res.on('close',()=>finish(res.complete?undefined:'incomplete close'));
   });
   const timer=setTimeout(()=>{req.destroy();reject(Error('Fixture request timeout'));},5000);req.on('error',e=>finish(e.message));req.end(data);
  });
  try{
   await writeFile(path.join(root,'before.json'),JSON.stringify({before,board,session,request,selection},null,2),{flag:'wx'});
   await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));port=(server.address() as {port:number}).port;assert(![4310,4311].includes(port));
   handler=createRequestHandler({port,distRoot:path.join(root,'unused-dist'),snapshot,after:()=>[],clients,directory:()=>store.directory(),editDirectory:input=>edit()(input)});
   const lost=await httpRequest(request);trace.push({stage:'lost',...lost});assert.equal(lost.complete,false);if(transport==='partial'){assert.equal(lost.status,200);assert(lost.body.length>0);assert.throws(()=>JSON.parse(lost.body));}
   assert.deepEqual(injections,[{transport,revision:before.revision+1,notifications:1,transaction:false}]);assert.equal(notifications,1);assert.equal(store.db.isTransaction,false);
   const committed=store.directory(),raw=store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data;
   const recorded=committed.notes.find(n=>n.title==='응답 유실 노트')!;assert(recorded);assert.equal(recorded.projectId,'p');assert.equal(recorded.text,'수신기준');assert.equal(recorded.provenance,'synthetic fixture');assert.equal(recorded.source,'manual');assert.equal(recorded.employeeId,undefined);assert.equal(new Date(recorded.updatedAt).toISOString(),recorded.updatedAt);if(mode==='update')assert.equal(recorded.id,old.id);else{assert.notEqual(recorded.id,old.id);assert.match(recorded.id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);}assert.equal(committed.notes.length,before.notes.length+(mode==='create'?1:0));assert.equal(committed.generation,before.generation);assert.equal(committed.revision,before.revision+1);assert.equal(committed.notes.filter(n=>n.title==='응답 유실 노트').length,1);assert.deepEqual(committed.notes.find(n=>n.id===other.id),other);
   peer=new Store(db);assert.deepEqual(peer.directory(),committed);assert.equal(searchMemory(committed,scope('수신기준')).total,1);assert.equal(searchMemory(committed,scope('수신기준','q')).total,0);assert.equal(searchMemory(committed,scope('옛기준')).total,mode==='create'?1:0);assert.throws(()=>validateMemory(committed,selection),/바뀌었습니다/);
   // Deliberate stale replay is rejected; the server does not silently deduplicate
   // a newly versioned create. Recovery must refresh and explicitly address the ID.
   for(const reopen of [false,true]){
    if(reopen){store.close();store=new Store(db);}
    const stale=await httpRequest(request);trace.push({stage:'stale',reopen,status:stale.status,complete:stale.complete});assert.equal(stale.status,409);assert(stale.complete);assert.equal(typeof JSON.parse(stale.body).error,'string');assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data,raw);assert.equal(notifications,1);assert.deepEqual(peer.directory(),committed);
   }
   const freshResponse=await httpRequest();assert.equal(freshResponse.status,200);assert(freshResponse.complete);const fresh=JSON.parse(freshResponse.body) as Directory;assert.deepEqual(fresh,committed);
   const target=fresh.notes.find(n=>n.title==='응답 유실 노트');assert(target);const followup={generation:fresh.generation,revision:fresh.revision,type:'note.save',data:{...target,text:'최종기준'}};
   const saved=await httpRequest(followup);assert.equal(saved.status,200);assert(saved.complete);const final=JSON.parse(saved.body);assert.equal(final.revision,before.revision+2);assert.equal(notifications,2);assert.equal(final.notes.filter((n:{id:string})=>n.id===target.id).length,1);assert.equal(final.notes.length,committed.notes.length);assert.equal(searchMemory(final,scope('수신기준')).total,0);assert.equal(searchMemory(final,scope('최종기준')).total,1);assert.deepEqual(final.notes.find((n:{id:string})=>n.id===other.id),other);
   store.close();store=new Store(db);assert.deepEqual(store.directory(),final);assert.deepEqual(peer.directory(),final);assert.deepEqual(store.board(),board);assert.deepEqual(store.sessions(),[session]);assert.equal(store.seq,0);assert.equal(clients.size,0);assert.equal(requests.filter(r=>r.method==='POST').length,4);assert.equal(requests.filter(r=>r.method==='GET').length,1);
   await writeFile(path.join(root,'passed.json'),JSON.stringify({root,mode,transport,trace,injections,requests,notifications,finalRevision:final.revision,singleCommittedMutationAfterLoss:true,staleReplay409:true,explicitRefreshThenIdUpdate:true,searchAndSelection:true,otherProjectBoardSessionPreserved:true,syntheticTransport:true,realExternalFailure:false},null,2),{flag:'wx'});
  }catch(error){await writeFile(path.join(root,'failure.json'),JSON.stringify({root,mode,transport,error:String(error),trace,injections,requests,directory:store.directory()},null,2),{flag:'wx'});throw error;}
  finally{for(const c of clients)c.end();clients.clear();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));closed=!server.listening;store.close();peer?.close();await writeFile(path.join(root,'cleanup.json'),JSON.stringify({closed,connectionsClosed:true,filesPreserved:true}),{flag:'wx'});}
 });
