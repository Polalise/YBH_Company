import {readAnalysisReport,readContentSearch} from '../src/history-workbench-state.ts';
import {createServer} from 'node:http';
import {createRequestHandler} from '../server/http.ts';
import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Store} from '../server/store.ts';
import {HistoryWorkbench} from '../server/history-workbench.ts';
import {HistoryReader} from '../server/history.ts';
import {mutateDirectory} from '../server/directory.ts';
import {Publication} from '../server/snapshot-publisher.ts';
import {readBaseline,applySnapshotDelta} from '../shared/snapshot-delta.ts';
import type {OfficeConfig,Session,Observation,Snapshot} from '../shared/contracts.ts';
import type {ContentSearchReport} from '../shared/history-workbench.ts';
const now=Date.UTC(2026,10,22,3),stamp=(ms=0)=>new Date(now+ms).toISOString(),DAY=86400000;
async function fixture(t:TestContext){
 const root=await mkdtemp(path.join(tmpdir(),'history-workbench-'));await mkdir(path.join(root,'config'));await mkdir(path.join(root,'docs'));
 await writeFile(path.join(root,'docs','CURRENT_CONTRACT.md'),'# 허용 안내\n\n## 짧은 한글\n문서 본문과 수동 관찰 근거\n\n## 출처\napi_key=sk-privatecanaryvalue\n');
 await writeFile(path.join(root,'config','doc-search-sources.json'),JSON.stringify({schemaVersion:1,sources:[{id:'contract',projectId:'office',path:'docs/CURRENT_CONTRACT.md',title:'허용 안내',tags:['현재 기준']}]}));
 await writeFile(path.join(root,'config','doc-search-content.json'),JSON.stringify({schemaVersion:1,localOnly:true,sources:['contract']}));
 const store=new Store(':memory:'),config:OfficeConfig={workspaceRoot:root,projects:['office','other'].map(id=>({id,name:id,root:root+'/'+id,enabled:true,floor:1,color:'#000'})),observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
 t.after(async()=>{store.close();assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});
 const session=(id:string,projectId='office'):Session=>({id,projectId,provider:'codex',checkout:root,version:'fixture',phase:'unknown',activity:'neutral',summary:'PRIVATE_CANARY',lastEventAt:stamp(),lastObservedAt:stamp(),activeTools:{}});
 const append=(id:string,kind:Observation['kind'],offset:number,extra:Partial<Observation>={},projectId='office')=>{const e:Observation={key:`${id}:${offset}:${kind}`,sessionId:id,projectId,occurredAt:stamp(offset),observedAt:stamp(offset),turnId:'turn',toolId:'call',kind,activity:kind.startsWith('tool')?'editing':'neutral',summary:'PRIVATE_CANARY',detail:{label:'PRIVATE_CANARY',targets:[{kind:'file',name:'F:/PRIVATE_CANARY/alpha.ts'}]},evidence:{source:'rollout',file:'F:/PRIVATE_CANARY/log.jsonl',lineOffset:0,historical:false},...extra};store.append(e,session(id,projectId));return e;};
 append('a','turn.started',-6000);append('a','tool.started',-5000);append('a','tool.completed',-4000,{outcome:'failed'});append('a','tool.completed',-3000,{outcome:'succeeded'});append('a','turn.returned',-2000);
 append('b','turn.started',-6000);append('b','tool.started',-5000);append('b','tool.completed',-4000,{outcome:'succeeded'});append('b','turn.returned',-2000);
 let changed=0;const workbench=new HistoryWorkbench(store,config,root,()=>changed++,()=>now),input=()=>({projectId:'office',expectedVersion:store.historyVersion(),from:stamp(-10000),to:stamp(),sessionId:'a',provider:'codex'});
 return {root,store,config,workbench,input,append,session,changed:()=>changed};
}
test('replay returns deterministic bounded frames and scrubbed export metadata without changing durable state',async t=>{
 const f=await fixture(t),before=f.store.after(0),report=f.workbench.replay({...f.input(),action:'replay'});assert('frames'in report);assert.equal(report.frames.length,6);assert.equal(report.frames[0].pendingToolCount,0);assert.equal(report.frames[2].pendingToolCount,1);assert.equal(report.frames[3].pendingToolCount,0);assert.equal(report.frames.at(-1)?.phase,'returned');assert.deepEqual(f.workbench.replay({...f.input(),action:'replay'}),report);assert.doesNotMatch(JSON.stringify(report),/PRIVATE_CANARY|toolId|turnId|detail|targets/);assert.deepEqual(f.store.after(0),before);
});
test('replay refuses missing start, stale version, wrong provider/project, huge or damaged source scope',async t=>{
 const f=await fixture(t);for(const patch of [{expectedVersion:'0'.repeat(64)},{provider:'claude'},{projectId:'other'},{from:stamp(-5500)},{sessionId:'work:secret'},{from:stamp(-31*DAY)}])assert.throws(()=>f.workbench.replay({...f.input(),action:'replay',...patch}));
 f.store.db.prepare("UPDATE events SET data=json_set(data,'$.observedAt','broken') WHERE seq=2").run();assert.throws(()=>f.workbench.replay({...f.input(),action:'replay'}));
});
test('same-period comparison separates ambiguous calls, failure-followed-by-success markers and display-target mentions',async t=>{
 const f=await fixture(t),report=f.workbench.replay({...f.input(),action:'compare',otherSessionId:'b'});assert('sessions'in report);assert.equal(report.sessions.length,2);assert.equal(report.sessions[0].ambiguous,1);assert.equal(report.sessions[0].failureThenSuccessMarkers,1);assert.equal(report.sessions[1].succeeded,1);assert.equal(report.sessions[0].targets[0].name,'alpha.ts');assert.equal(report.partial,true);assert.match(report.meaning,/실제 재시도\/복구/);assert.doesNotMatch(JSON.stringify(report),/PRIVATE_CANARY/);const parsed=readAnalysisReport(report,{...f.input(),otherSessionId:'b',otherProvider:'codex'});assert(parsed.sessions[0].diagnostics);assert.equal(parsed.sessions[1].diagnostics?.outcomes.successFraction.denominator,1);
});
test('body search has independent local permission, snippets/classification/hash and modification/deletion revalidation',async t=>{
 const f=await fixture(t),report=await f.workbench.search({...f.input(),action:'search',query:'짧은 한글'});assert('hits'in report);const hit=report.hits.find(h=>h.kind==='document')!;assert(hit);assert.equal(hit.section,'짧은 한글');assert.deepEqual(hit.classification,['현재 기준']);assert(hit.hash);const opened=await f.workbench.search({...f.input(),action:'open-document',documentId:hit.id,hash:hit.hash});assert('document'in opened);assert.doesNotMatch(opened.document.text,/sk-privatecanaryvalue/);assert.match(opened.document.text,/비공개/);
 const file=path.join(f.root,'docs','CURRENT_CONTRACT.md');await writeFile(file,(await readFile(file,'utf8'))+'\n새 버전\n');await assert.rejects(f.workbench.search({...f.input(),action:'open-document',documentId:hit.id,hash:hit.hash}));
 await writeFile(path.join(f.root,'config','doc-search-content.json'),JSON.stringify({schemaVersion:1,localOnly:true,sources:[]}));const denied=await f.workbench.search({...f.input(),action:'search',query:'한글'});assert('hits'in denied);assert(!denied.hits.some(h=>h.kind==='document'));await assert.rejects(f.workbench.search({...f.input(),action:'open-document',documentId:hit.id,hash:hit.hash}));
});
test('unified search includes only manual notes and sanitized retained metadata, never original tool text',async t=>{
 const f=await fixture(t),directory=f.store.directory();directory.notes.push({id:'note',projectId:'office',title:'메모 한글',text:'수동 기록 한글',provenance:'사용자 출처',source:'manual',updatedAt:stamp()});f.store.saveDirectory(directory);const note=await f.workbench.search({...f.input(),action:'search',query:'한글'});assert('hits'in note);assert(note.hits.some(h=>h.kind==='note'));const history=await f.workbench.search({...f.input(),action:'search',query:'alpha.ts'});assert('hits'in history);assert(history.hits.some(h=>h.kind==='history'));assert.doesNotMatch(JSON.stringify(history),/PRIVATE_CANARY|F:\\/);
});
test('source search JSON and client parsing preserve distinct note confirmation labels for identical evidence',async t=>{
 const f=await fixture(t);
 const content={projectId:'office',title:'동일 근거',text:'동일 본문',provenance:'동일 출처'};
 const save=(data:object)=>{
  const {generation,revision}=f.store.directory();
  return mutateDirectory(f.store,f.config,[],{type:'note.save',generation,revision,data}).notes.at(-1)!;
 };
 const legacy=save(content);
 const typed={...content,memoryKind:'episodic',memorySubject:'event',learnedOn:'2026-11-22'};
 const reported=save({...typed,memoryCheck:'reported'});
 const verified=save({...typed,memoryCheck:'verified'});
 const snapshot=():Snapshot=>({workspaceRoot:f.root,projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'synthetic'}});
 let handler:ReturnType<typeof createRequestHandler>;
 const server=createServer((req,res)=>handler(req,res));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise<void>(resolve=>{server.closeAllConnections();server.close(()=>resolve());}));
 const address=server.address();assert(address&&typeof address==='object');
 const base=`http://127.0.0.1:${address.port}`;
 handler=createRequestHandler({port:address.port,distRoot:f.root,snapshot,after:()=>[],clients:new Set(),historyWorkbench:f.workbench});
 const input={...f.input(),action:'search',query:'동일 출처'};
 const response=await fetch(base+'/api/source-search',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual',Origin:base},body:JSON.stringify(input)});
 assert.equal(response.status,200);
 const raw:ContentSearchReport=await response.json();
 for(const report of [raw,readContentSearch(raw,input)]){
  const hits=report.hits.filter(hit=>hit.kind==='note');
  assert.equal(hits.length,3);
  for(const [note,label] of [[reported,'제보 · 미확인'],[verified,'사용자가 출처를 직접 확인'],[legacy,'출처 확인 상태 미기록']] as const){
   const hit=hits.find(item=>item.id===note.id);
   assert(hit);
   assert.deepEqual(hit.classification,['사용자 수동 기록',label]);
   assert.equal(hit.title,content.title);
   assert.equal(hit.excerpt,content.text);
   assert.equal(hit.source,content.provenance);
  }
 }
 assert.equal(f.store.directory().notes[0].memory,undefined);
});
test('retention defaults to preservation and requires current signed preview, confirmation and old period',async t=>{
 const f=await fixture(t);f.append('old','turn.returned',-40*DAY);f.append('other-old','turn.returned',-40*DAY,{},'other');const board=f.store.board(),directory=f.store.directory(),sessions=f.store.sessions(),before=f.store.after(0);assert.throws(()=>f.workbench.retention({...f.input(),action:'preview',before:stamp(-DAY)}));
 const preview=f.workbench.retention({...f.input(),action:'preview',before:stamp(-31*DAY)});assert('token'in preview);assert.equal(preview.count,1);assert.deepEqual(f.store.after(0),before);assert.throws(()=>f.workbench.retention({...f.input(),action:'apply',before:preview.before,token:preview.token,confirm:false}));assert.throws(()=>f.workbench.retention({...f.input(),action:'apply',before:preview.before,token:preview.token+'x',confirm:true}));
 const result=f.workbench.retention({...f.input(),action:'apply',before:preview.before,token:preview.token,confirm:true});assert('deleted'in result);assert.equal(result.deleted,1);assert.notEqual(result.sourceVersion,preview.sourceVersion);assert.deepEqual(f.store.board(),board);assert.deepEqual(f.store.directory(),directory);assert.deepEqual(f.store.sessions(),sessions);assert.equal(f.changed(),1);assert(f.store.after(0).some(e=>e.projectId==='other'));assert.throws(()=>f.workbench.retention({...f.input(),action:'apply',before:preview.before,token:preview.token,confirm:true}));
});
test('retention refuses preview after new records and preserves linked owned-run evidence',async t=>{
 const f=await fixture(t);f.append('old','turn.returned',-40*DAY);f.append('owned','turn.returned',-40*DAY);f.store.db.exec('CREATE TABLE office_runs(id TEXT PRIMARY KEY,data TEXT)');f.store.db.prepare('INSERT INTO office_runs(id,data) VALUES(?,?)').run('run',JSON.stringify({threadId:'owned',resultHash:'preserve'}));
 const preview=f.workbench.retention({...f.input(),action:'preview',before:stamp(-31*DAY)});assert('token'in preview);assert.equal(preview.count,1);f.append('new','turn.returned',-1000);assert.throws(()=>f.workbench.retention({...f.input(),action:'apply',before:preview.before,token:preview.token,confirm:true}));assert(f.store.after(0).some(e=>e.sessionId==='owned'));
});
test('ordinary appends preserve cursor versions while corrected evidence invalidates cursor without deleting unrelated records',async t=>{
 const f=await fixture(t);for(let i=0;i<60;i++)f.append('many','tool.started',-1000-i);const reader=new HistoryReader(f.store,f.config,()=>now),params=new URLSearchParams({projectId:'office',from:stamp(-20000),to:stamp(),failuresOnly:'false'}),page=reader.read(params);assert(page.nextCursor);const version=f.store.historyVersion();f.append('later','turn.returned',-1);assert.equal(f.store.historyVersion(),version);assert.doesNotThrow(()=>reader.read(new URLSearchParams({cursor:page.nextCursor!})));
 const e=f.store.after(0).find(e=>e.sessionId==='many')!;f.store.append({...e,outcome:'failed'},f.session('many'));assert.notEqual(f.store.historyVersion(),version);assert.throws(()=>reader.read(new URLSearchParams({cursor:page.nextCursor!})));
});
test('history version changes are transmitted by negotiated delta and optional removal retains legacy compatibility',()=>{
 const base:Snapshot={workspaceRoot:'fixture',projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'},historyVersion:'a'.repeat(64)},a=new Publication(1,base),b=new Publication(2,{...base,historyVersion:'b'.repeat(64)}),data=(frame:string)=>frame.split('\n').find(line=>line.startsWith('data: '))!.slice(6),initial=readBaseline(data(a.frameAfter()));
 assert.equal(applySnapshotDelta(initial,data(b.frameAfter(a))).snapshot.historyVersion,'b'.repeat(64));const c=new Publication(3,{...base,historyVersion:undefined});assert.equal(applySnapshotDelta({revision:2,snapshot:b.state},data(c.frameAfter(b))).snapshot.historyVersion,undefined);
});


test('local workbench HTTP rejects methods, missing manual intent, cross origin and wrong content type before invocation',async t=>{
 const f=await fixture(t);let calls=0;const snapshot=():Snapshot=>({workspaceRoot:f.root,projects:f.config.projects.map(p=>({...p,exists:true,sessionCount:0})),sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,codexHome:'synthetic',scope:'synthetic'}});
 let handler:ReturnType<typeof createRequestHandler>;const server=createServer((req,res)=>handler(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise<void>(resolve=>{server.closeAllConnections();server.close(()=>resolve());}));const address=server.address();assert(address&&typeof address==='object');const base=`http://127.0.0.1:${address.port}`;
 handler=createRequestHandler({port:address.port,distRoot:f.root,snapshot,after:()=>[],clients:new Set(),historyWorkbench:{search:async()=>{calls++;return {} as any;},replay:()=>{calls++;return {} as any;},retention:()=>{calls++;return {} as any;}}});
 for(const endpoint of ['/api/source-search','/api/history/replay','/api/history/retention']){
  for(const method of ['GET','HEAD'])assert.equal((await fetch(base+endpoint,{method})).status,405);
  assert.equal((await fetch(base+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
  assert.equal((await fetch(base+endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual',Origin:'https://invalid.example'},body:'{}'})).status,403);
  assert.equal((await fetch(base+endpoint,{method:'POST',headers:{'Content-Type':'text/plain','X-Office-Intent':'manual',Origin:base},body:'{}'})).status,403);
  assert.equal(calls,0);assert.equal((await fetch(base+endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Office-Intent':'manual',Origin:base},body:'{}'})).status,200);calls=0;
 }
});


test('content section search combines root title, reviewed tags and source path with later section body',async t=>{
 const f=await fixture(t);
 for(const query of ['허용 안내 본문','현재 기준 본문','CURRENT_CONTRACT.md 본문']){const report=await f.workbench.search({...f.input(),action:'search',query});assert('hits'in report);assert(report.hits.some(h=>h.kind==='document'&&h.section==='짧은 한글'),query);}
 const missing=await f.workbench.search({...f.input(),action:'search',query:'연구 본문'});assert('hits'in missing);assert(!missing.hits.some(h=>h.kind==='document'));
});

test('retention excludes more than10001 protected records before its candidate limit and reaches later unprotected records',async t=>{
 const f=await fixture(t);f.store.db.exec('CREATE TABLE office_runs(id TEXT PRIMARY KEY,data TEXT)');f.store.db.prepare('INSERT INTO office_runs(id,data) VALUES(?,?)').run('owned-run',JSON.stringify({threadId:'protected'}));
 const insert=f.store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)');f.store.db.exec('BEGIN');try{for(let i=0;i<10002;i++){const e={key:'protected-'+i,sessionId:'protected',projectId:'office',kind:'turn.returned',occurredAt:stamp(-40*DAY-i)};insert.run(e.key,e.sessionId,JSON.stringify(e));}f.store.db.exec('COMMIT');}catch(error){if(f.store.db.isTransaction)f.store.db.exec('ROLLBACK');throw error;}
 f.append('late-unprotected','turn.returned',-40*DAY);const preview=f.workbench.retention({...f.input(),action:'preview',before:stamp(-31*DAY)});assert('token'in preview);assert.equal(preview.count,1);assert.equal(preview.more,false);const result=f.workbench.retention({...f.input(),action:'apply',before:preview.before,token:preview.token,confirm:true});assert('deleted'in result);assert.equal(result.deleted,1);assert.equal(f.store.db.prepare("SELECT count(*) AS n FROM events WHERE session_id='protected'").get()?.n,10002);assert.equal(f.store.db.prepare("SELECT count(*) AS n FROM events WHERE session_id='late-unprotected'").get()?.n,0);
});
