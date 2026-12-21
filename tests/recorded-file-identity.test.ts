import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {appendFile,link,lstat,mkdir,mkdtemp,realpath,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FileWorkReader,fileWorkBinding,physicalFileIdentity,verifyObservedFileBinding} from '../server/file-work.ts';
import {Collector} from '../server/collector.ts';
import {BoardError} from '../server/board.ts';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import {HistoryWorkbench} from '../server/history-workbench.ts';
import {validObservedFileWork} from '../shared/file-work.ts';
import {publicObservation,snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {exportReport,readAnalysisReport} from '../src/history-workbench-state.ts';
import {HistoryAnalysisDetails} from '../src/HistoryAnalysisDetails.tsx';
import type {Observation,OfficeConfig,Session} from '../shared/contracts.ts';

const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const stamp=(n:number)=>new Date(Date.UTC(2026,10,11,0,0,n)).toISOString();
const session:Session={id:'left',projectId:'p',provider:'codex',checkout:'fixture',version:'fixture',
 phase:'active',activity:'editing',summary:'',lastEventAt:stamp(1),lastObservedAt:stamp(1),activeTools:{}};
const config=(root:string,repositoryFileIdentity?:boolean):OfficeConfig=>({workspaceRoot:root,
 projects:[{id:'p',root,enabled:true,name:'fixture',floor:1,color:'#000',repositoryFileIdentity}],
 observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:4,maxInitialBytes:100000}});
const event=(n:number,id='left',time=n):Observation=>({key:'key-'+id+n,projectId:'p',sessionId:id,kind:'tool.started',activity:'editing',
 tool:'apply_patch',toolId:'call-'+n,turnId:'turn',occurredAt:stamp(time),observedAt:stamp(time),summary:'PRIVATE_BODY',
 evidence:{source:id==='right'?'claude':'rollout',file:'fixture.jsonl',historical:false,lineOffset:n}});

test('receipt requires both switches and binds a repository-relative path across linked checkouts without public IDs',async t=>{
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'repository-proof-')));
 t.after(async()=>{assert.equal(path.dirname(root),await realpath(tmpdir()));await rm(root,{recursive:true,force:true});});
 const main=path.join(root,'main'),linked=path.join(root,'linked'),other=path.join(root,'other');
 const common=path.join(main,'.git'),gitDir=path.join(common,'worktrees','linked');
 await mkdir(gitDir,{recursive:true});await mkdir(linked);await mkdir(path.join(other,'.git'),{recursive:true});
 await writeFile(path.join(linked,'.git'),'gitdir: '+gitDir+'\n');await writeFile(path.join(gitDir,'commondir'),'../..\n');
 for(const dir of [main,linked,other])await writeFile(path.join(dir,'fixture.txt'),'PRIVATE_FILE');
 const e=event(1),events=[e];
 const read=(checkout:string,settings:OfficeConfig,enabled=true)=>new FileWorkReader({enabled}).read({
  timestamp:e.occurredAt,payload:{item:{type:'FileChange',id:e.toolId,changes:{[path.join(checkout,'fixture.txt')]:{}}}}
 },events,{...session,checkout},settings);
 assert.equal(await read(main,config(main,true),false),events);
 assert.equal(await read(other,config(main,true)),events);
 const stat=await lstat(main,{bigint:true}),physical=physicalFileIdentity(await lstat(path.join(main,'fixture.txt'),{bigint:true}));
 const legacy={schema:'ybh-file-work/v1',scope:'local-observed-target',checkoutIdentity:hash(`checkout:${main}:${stat.dev}:${stat.ino}`),
  physicalIdentities:[physical],eventBinding:hash(JSON.stringify([e.key,e.sessionId,e.projectId,e.evidence.source,e.kind,e.toolId,e.turnId,e.occurredAt,e.observedAt])),
  checkedAt:e.observedAt,basis:'absolute-target',limited:false};
 for(const opt of [undefined,false,'true' as unknown as boolean]){
  const settings=config(main,opt);settings.projects.push({...config(other,true).projects[0],id:'another'});
  assert.equal(JSON.stringify(await read(main,settings)),JSON.stringify([{...e,fileWork:legacy}]));
 }
 const [first]=await read(main,config(main,true)),[second]=await read(linked,config(main,true)),[third]=await read(other,config(other,true));
 const a=first.fileWork,b=second.fileWork,c=third.fileWork;
 assert(a?.schema==='ybh-file-work/v2'&&b?.schema===a.schema&&c?.schema===a.schema);
 assert.deepEqual(a.repositoryFileIdentities,[hash(JSON.stringify([common,'fixture.txt']))]);
 assert.deepEqual(b.repositoryFileIdentities,a.repositoryFileIdentities);
 assert.notDeepEqual(c.repositoryFileIdentities,a.repositoryFileIdentities);
 assert.notDeepEqual(a.physicalIdentities,b.physicalIdentities);assert.notEqual(a.checkoutIdentity,b.checkoutIdentity);
 assert(verifyObservedFileBinding(first));assert(!verifyObservedFileBinding({...first,fileWork:{...a,repositoryFileIdentities:c.repositoryFileIdentities}}));
 assert.doesNotMatch(JSON.stringify(first.fileWork),/fixture\.txt|PRIVATE_FILE|repository-proof-/);
 for(const ids of [null,[],['bad'],[...a.repositoryFileIdentities,...b.repositoryFileIdentities]]){
  assert(!validObservedFileWork({...a,repositoryFileIdentities:ids}));
 }
 const store=new Store(':memory:');t.after(()=>store.close());store.append(first,session);
 const saved=store.after(0);assert.deepEqual(saved[0].fileWork,a);
 const page=new HistoryReader(store,config(main,true),()=>Date.parse(stamp(10))).read(new URLSearchParams({projectId:'p',from:stamp(0),to:stamp(4)}));
 assert.equal(page.records.length,1);
 const snapshot=snapshotObservationBoundary({sessions:[session],events:saved,projects:config(main,true).projects,lastSeq:1});
 assert.doesNotMatch(JSON.stringify([snapshot,saved.map(publicObservation),page]),new RegExp('fileWork|repositoryFile|'+a.repositoryFileIdentities[0]+'|'+physical));
});

function proof(e:Observation,files:string[],paths=files,checkout='main'){
 const fields={schema:'ybh-file-work/v2' as const,scope:'local-observed-target' as const,checkedAt:e.observedAt,basis:'absolute-target' as const,
  limited:false,checkoutIdentity:hash(checkout),physicalIdentities:files.map(hash),repositoryFileIdentities:paths.map(p=>hash('repo/'+p))};
 return {...fields,eventBinding:fileWorkBinding(e,fields)};
}
function fixture(t:TestContext){
 const store=new Store(':memory:');t.after(()=>store.close());
 const bench=new HistoryWorkbench(store,config('fixture',true),'fixture',()=>{},()=>Date.parse(stamp(20)));
 const add=(e:Observation)=>store.append(e,{...session,id:e.sessionId,provider:e.sessionId==='right'?'claude':'codex'});
 const right=event(2,'right');add({...right,fileWork:proof(right,['a'],['another'])});
 function compare(){
  const input={action:'compare',projectId:'p',sessionId:'left',provider:'codex',otherSessionId:'right',otherProvider:'claude',
   from:stamp(2),to:stamp(4),expectedVersion:store.historyVersion()};
  const raw=bench.replay(input),parsed=readAnalysisReport(raw,input);
  for(const text of [JSON.stringify(raw),exportReport(parsed,'json').text])assert.doesNotMatch(text,new RegExp('PRIVATE_|fileWork|repositoryFile|'+hash('repo/a')));
  return {parsed,input,left:parsed.sessions[0],right:parsed.sessions[1],files:parsed.sessions[0].diagnostics!.files};
 }
 return {store,add,compare};
}

test('F1: each v2 target must belong to the session checkout, even under a nested worktree of the same repository',async t=>{
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'repository-nested-')));
 t.after(async()=>{assert.equal(path.dirname(root),await realpath(tmpdir()));await rm(root,{recursive:true,force:true});});
 const child=path.join(root,'child'),linked=path.join(root,'linked'),plain=path.join(root,'src');
 const gitDir=path.join(root,'.git','worktrees','linked');
 await mkdir(gitDir,{recursive:true});await mkdir(path.join(child,'.git'),{recursive:true});await mkdir(linked);await mkdir(plain);
 await writeFile(path.join(linked,'.git'),'gitdir: '+gitDir+'\n');await writeFile(path.join(gitDir,'commondir'),'../..\n');
 for(const dir of [child,linked,plain])await writeFile(path.join(dir,'fixture.ts'),'fixture');
 const settings=config(root,true),e=event(2);
 settings.projects.push({...config(child,false).projects[0],id:'child'});
 const read=async(checkout:string,...dirs:string[])=>{
  const changes=Object.fromEntries(dirs.map(dir=>[path.join(dir,'fixture.ts'),{}]));
  const record={timestamp:e.occurredAt,payload:{item:{type:'FileChange',id:e.toolId,changes}}};
  const [result]=await new FileWorkReader({enabled:true}).read(record,[e],{...session,checkout},settings);
  return result.fileWork?.schema;
 };
 assert.deepEqual([await read(root,plain),await read(linked,linked),await read(root,child),await read(root,linked),await read(root,plain,child)],
  ['ybh-file-work/v2','ybh-file-work/v2',undefined,undefined,undefined]);
});

test('F2: a reused source key retains both session bindings and the outside hardlink contradiction',async t=>{
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'repository-key-')));
 const project=path.join(root,'project'),home=path.join(root,'codex'),rollout=path.join(home,'sessions','rollout-test.jsonl');
 const settings=config(project,true),store=new Store(path.join(root,'fixture.sqlite')),previous=process.env.OFFICE_FILE_WORK;
 t.after(async()=>{
  if(previous===undefined)delete process.env.OFFICE_FILE_WORK;else process.env.OFFICE_FILE_WORK=previous;
  store.close();assert.equal(path.dirname(root),await realpath(tmpdir()));await rm(root,{recursive:true,force:true});
 });
 const file=path.join(project,'a.ts'),alias=path.join(project,'alias.ts');
 await mkdir(path.dirname(rollout),{recursive:true});await mkdir(path.join(project,'.git'),{recursive:true});
 await writeFile(file,'fixture');await link(file,alias);
 const now=Date.now(),at=(n:number)=>new Date(now-10000+n*1000).toISOString(),line=(v:unknown)=>JSON.stringify(v)+'\n';
 const change=(n:number,target:string,id:string)=>line({type:'event_msg',timestamp:at(n),payload:{type:'item_started',
  item:{type:'FileChange',id,changes:{[target]:{type:'update'}}}}});
 const outside=change(5,alias,'same-request');
 process.env.OFFICE_FILE_WORK='1';
 // Only the outside row repeats verbatim at the same offset in the same physical log.
 for(const id of ['a','b']){
  const reader=new Collector(settings,store,()=>{},home,path.join(root,'claude'),path.join(root,'inbox'));
  reader.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});
  try{
   await writeFile(rollout,line({type:'session_meta',payload:{id,cwd:project,timestamp:at(0)}}));await reader.poll();
   await appendFile(rollout,change(2,file,'edit-'+id)+outside);await reader.poll();
  }finally{await reader.stop();}
 }
 const saved=store.after(0).filter(e=>e.kind==='tool.started');assert.equal(saved.length,4);
 assert.equal(saved[3].evidence.lineOffset,saved[1].evidence.lineOffset);
 assert.equal(saved[3].key,hash(JSON.stringify([saved[1].key,'b'])));
 const bench=new HistoryWorkbench(store,settings,root,()=>{},()=>now);
 const input={action:'compare',projectId:'p',sessionId:'a',provider:'codex',otherSessionId:'b',otherProvider:'codex',
  from:at(2),to:at(4),expectedVersion:store.historyVersion()};
 const files=readAnalysisReport(bench.replay(input),input).sessions.map(s=>s.diagnostics!.files);
 assert.deepEqual(files.map((f,i)=>[saved.slice(2*i,2*i+2).every(verifyObservedFileBinding),f.fileCount,f.binding?.outsideOnlyRows]),
  [[true,0,1],[true,0,1]]);
 const invalid={...event(5,'c'),key:saved[1].key};
 invalid.fileWork=proof({...invalid,key:hash(JSON.stringify([invalid.key,'c']))},['a']);
 assert(!verifyObservedFileBinding(invalid));
 store.append(invalid,{...session,id:'c'});assert(!verifyObservedFileBinding(store.after(0).at(-1)));
});

for(const mixed of [true,false])test('F3: both digests separate absent, malformed and partial v2 receipts '+(mixed?'beside a valid proof':'alone'),t=>{
 const {store,add,compare}=fixture(t),e=event(2),other=event(4);
 if(mixed)add({...other,fileWork:proof(other,['other'])});
 add(e);
 const read=(fileWork?:Observation['fileWork'])=>{
  store.db.prepare('UPDATE events SET data=? WHERE event_key=?').run(JSON.stringify({...e,fileWork}),e.key);
  const {left,files}=compare();
  return {session:left.inputDigest,detail:left.diagnostics!.inputDigest,coverage:[files.missingProof,files.rejectedProof,files.partialProof]};
 };
 const missing=read(),invalid=read({...proof(e,['a']),repositoryFileIdentities:[]});
 const p=proof(e,['a']);p.limited=true;p.eventBinding=fileWorkBinding(e,p);
 const partial=read(p);
 assert.deepEqual([missing.coverage,invalid.coverage,partial.coverage],[[1,0,0],[0,1,0],[0,0,1]]);
 const unrelated=event(7);add({...unrelated,fileWork:proof(unrelated,['unrelated'])});
 assert.deepEqual(read(p),partial);
 assert.deepEqual(read({...proof(e,['a']),repositoryFileIdentities:['PRIVATE_BAD']}),invalid);
 const states=[missing,invalid,partial];
 assert.deepEqual([new Set(states.map(v=>v.session)).size,new Set(states.map(v=>v.detail)).size],[3,3]);
});

for(const [time,file,repo,checkout] of [[1,'a','other','main'],[5,'a','a','linked'],[5,'new','a','main']] as const){
 test('outside '+time+' with '+[file,repo,checkout].join('/')+' withholds all targets only for the affected request',t=>{
  const {add,compare,store}=fixture(t),start=event(2),other=event(4);
  add({...start,fileWork:proof(start,['a','sibling'])});add({...other,fileWork:proof(other,['clean'])});
  add({...event(3),kind:'tool.completed',toolId:start.toolId,outcome:'succeeded'});
  const before=compare();assert.equal(before.files.fileCount,3);
  const outside=event(6,'left',time);add({...outside,fileWork:proof(outside,[file],[repo],checkout)});
  const saved=store.after(0),after=compare();assert.deepEqual(store.after(0),saved);
  assert.deepEqual(after.right,before.right);assert.deepEqual(after.left.diagnostics!.outcomes,before.left.diagnostics!.outcomes);
  assert.equal(after.left.recordCount,3);assert.equal(after.left.pairs,1);assert.equal(after.files.editingStarts,2);
  assert.deepEqual(after.files.entries.map(f=>f.identity),[hash('clean')]);
  assert.equal(after.files.verifiedRows,1);assert.equal(after.files.rejectedProof,1);
  assert.deepEqual(after.files.binding,{unknownRows:0,conflictingRows:1,outsideOnlyRows:1});
  assert.notEqual(after.left.inputDigest,before.left.inputDigest);
  assert.notEqual(after.left.diagnostics!.inputDigest,before.left.diagnostics!.inputDigest);
  assert.doesNotMatch(JSON.stringify(after.left),new RegExp([hash('a'),hash('sibling'),hash('repo/'+repo)].join('|')));
  const html=renderToStaticMarkup(createElement(HistoryAnalysisDetails,{data:after.left.diagnostics!}));
  assert.match(html,/기간 밖 기록으로 확인한 모순 1건/);
  const broken=structuredClone(after.parsed);broken.sessions[0].diagnostics!.files.binding!.outsideOnlyRows=2;
  assert.throws(()=>readAnalysisReport(broken,after.input));
 });
}

test('only valid full editing proofs contribute, independent of unrelated conflicts and other linked checkouts',t=>{
 const {add,compare}=fixture(t),a=event(2);add({...a,fileWork:proof(a,['a'])});
 const before=compare();assert.equal(before.files.verifiedRows,1);
 const linked=event(5);add({...linked,fileWork:proof(linked,['different'],['a'],'linked')});
 for(const n of [6,7]){const e=event(n);add({...e,fileWork:proof(e,['unrelated'],['path-'+n])});}
 for(const n of [8,9,10,11,12,13]){
  const e=event(n),p=proof(e,['a'],['different']);
  if(n===8){p.limited=true;p.eventBinding=fileWorkBinding(e,p);}
  if(n===9)e.evidence.historical=true;
  if(n===10)p.checkedAt=stamp(9);
  if(n===11)e.kind='tool.completed';
  if(n===12)p.eventBinding=hash('invalid');
  if(n===13)p.repositoryFileIdentities=[];
  add({...e,fileWork:p});
 }
 assert.deepEqual(compare().left,before.left);
});

test('local conflicts count once and do not propagate through an innocent sibling to other requests',t=>{
 const {add,compare}=fixture(t);
 for(const n of [2,3,5]){const e=event(n);add({...e,fileWork:proof(e,['a','sibling'],['alias-'+n,'sibling'])});}
 const sibling=event(4);add({...sibling,fileWork:proof(sibling,['sibling'])});
 const {files}=compare();assert.deepEqual(files.binding,{unknownRows:0,conflictingRows:2,outsideOnlyRows:0});
 assert.equal(files.verifiedRows,1);assert.equal(files.rejectedProof,2);assert.equal(files.entries[0].requests,1);
});

test('first receipt survives reclassification and legacy files stay physically counted without inferred repository IDs',t=>{
 const {add,compare,store}=fixture(t),old=event(2),live=event(3),original=proof(live,['a']);
 const legacy={schema:'ybh-file-work/v1' as const,scope:'local-observed-target' as const,checkedAt:old.observedAt,basis:'absolute-target' as const,
  limited:false,checkoutIdentity:hash('main'),physicalIdentities:[hash('a')],eventBinding:fileWorkBinding(old)};
 add({...old,fileWork:legacy});assert.equal(Object.hasOwn(compare().files,'binding'),false);
 add({...live,fileWork:original});
 add({...old,tool:'changed',fileWork:proof(old,['a'],['other'])});add({...live,tool:'changed'});
 assert.deepEqual(store.after(0).slice(1).map(e=>e.fileWork),[legacy,original]);
 const {files}=compare();assert.deepEqual(files.binding,{unknownRows:1,conflictingRows:0,outsideOnlyRows:0});
 assert.equal(files.entries[0].requests,2);assert.equal(files.verifiedRows,2);
 const changed=event(6);add({...changed,fileWork:proof(changed,['a'],['other'])});
 const withheld=compare().files;
 assert.equal(withheld.binding?.outsideOnlyRows,2);assert.equal(withheld.verifiedRows,0);assert.equal(withheld.fileCount,0);
});

test('live Codex and Claude ingestion keeps the same physical generation but rejects an alias only in its session',async t=>{
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'repository-live-')));
 const codex=path.join(root,'codex'),claude=path.join(root,'claude'),project=path.join(root,'project');
 const rollout=path.join(codex,'sessions','rollout-test.jsonl'),transcript=path.join(claude,'projects','fixture','test.jsonl');
 const settings=config(project,true),store=new Store(':memory:'),reader=new Collector(settings,store,()=>{},codex,claude,path.join(root,'inbox'));
 reader.workCatalog=async()=>({sessions:[],state:{status:'watching',sessions:0}});
 const previous=process.env.OFFICE_FILE_WORK;
 t.after(async()=>{
  if(previous===undefined)delete process.env.OFFICE_FILE_WORK;else process.env.OFFICE_FILE_WORK=previous;
  await reader.stop();store.close();assert.equal(path.dirname(root),await realpath(tmpdir()));await rm(root,{recursive:true,force:true});
 });
 await mkdir(path.dirname(rollout),{recursive:true});await mkdir(path.dirname(transcript),{recursive:true});
 await mkdir(path.join(project,'.git'),{recursive:true});
 const file=path.join(project,'a.txt'),alias=path.join(project,'alias.txt');
 await writeFile(file,'PRIVATE_FILE');await link(file,alias);
 const now=Date.now(),at=(seconds:number)=>new Date(now+seconds*1000).toISOString(),line=(v:unknown)=>JSON.stringify(v)+'\n';
 const change=(time:number,target:string)=>line({type:'event_msg',timestamp:at(time),payload:{type:'item_started',
  item:{type:'FileChange',id:'patch'+time,changes:{[target]:{type:'update'}}}}});
 process.env.OFFICE_FILE_WORK='1';
 await writeFile(rollout,line({type:'session_meta',payload:{id:'s',cwd:project,timestamp:at(-10)}})+change(-9,alias));
 await writeFile(transcript,line({type:'user',sessionId:'s',cwd:project,timestamp:at(-10),message:{content:'fixture'}}));
 await reader.poll();
 await appendFile(rollout,change(-5,file)+change(-1,alias));
 await appendFile(transcript,line({type:'assistant',sessionId:'s',cwd:project,timestamp:at(-5),message:{content:[
  {type:'tool_use',id:'edit',name:'Edit',input:{file_path:file}}
 ]}}));
 await reader.poll();
 const events=store.after(0).filter(e=>e.kind==='tool.started');
 assert.equal(events.length,4);assert.equal(events[0].fileWork,undefined);
 assert(events.slice(1).every(e=>e.fileWork?.schema==='ybh-file-work/v2'&&verifyObservedFileBinding(e)));
 assert.equal(new Set(events.slice(1).map(e=>e.fileWork!.physicalIdentities[0])).size,1);
 const bench=new HistoryWorkbench(store,settings,root,()=>{},()=>now);
 const input={action:'compare',projectId:'p',sessionId:'s',provider:'codex',otherSessionId:'claude:s',otherProvider:'claude',
  from:at(-5),to:at(-5),expectedVersion:store.historyVersion()};
 const [left,right]=readAnalysisReport(bench.replay(input),input).sessions;
 assert.equal(left.diagnostics!.files.binding?.outsideOnlyRows,1);assert.equal(left.diagnostics!.files.fileCount,0);
 assert.equal(right.diagnostics!.files.verifiedRows,1);
 assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(reader.snapshot())),/fileWork|sourceStreamId|repositoryFile/);
});

test('a contradiction at row 1000 is applied and row 1001 still rejects the whole comparison',t=>{
 const {add,compare,store}=fixture(t),inside=event(4);
 add({...inside,fileWork:proof(inside,['a'])});
 const insert=store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)');
 for(let i=0;i<998;i++){
  const e=event(i+10,'left',1);insert.run(e.key,e.sessionId,JSON.stringify({...e,kind:'agent.progress'}));
 }
 const outside=event(5);add({...outside,fileWork:proof(outside,['a'],['different'])});
 assert.equal(compare().files.binding?.outsideOnlyRows,1);
 add(event(6));assert.throws(compare,BoardError);assert.equal(store.db.isTransaction,false);
});
