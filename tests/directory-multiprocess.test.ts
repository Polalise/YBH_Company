import test from 'node:test';
import assert from 'node:assert/strict';
import {fork,type ChildProcess} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,readFile,access,rename} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {Store} from '../server/store.ts';
import {searchMemory,selectMemory,validateMemory,type MemoryScope} from '../shared/memory.ts';
import type {Directory} from '../shared/directory.ts';
import type {Session,OfficeConfig,Observation} from '../shared/contracts.ts';
const worker=path.resolve('tests/fixtures/directory-writer.worker.ts'),stamp='2026-11-02T00:00:00.000Z';
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function message(child:ChildProcess,type:string){return new Promise<any>((resolve,reject)=>{const timer=setTimeout(()=>done(Error('Owned message timeout: '+type)),15000),got=(v:any)=>{if(v?.type===type)done(undefined,v);},exited=()=>done(Error('Owned worker exited before '+type)),failed=(e:Error)=>done(e);function done(e?:Error,v?:any){clearTimeout(timer);child.off('message',got);child.off('exit',exited);child.off('error',failed);e?reject(e):resolve(v);}child.on('message',got);child.once('exit',exited);child.once('error',failed);});}
async function prepared(root:string,children:ChildProcess[]){const until=Date.now()+10000;while(true){if(children.some(c=>c.exitCode!==null||c.signalCode!==null))throw Error('Owned writer exited before barrier');try{await Promise.all(['a','b'].map(id=>access(path.join(root,'prepared-'+id+'.json'))));return;}catch{}if(Date.now()>until)throw Error('Owned barrier timeout');await delay(10);}}
async function stop(child:ChildProcess,token:string){if(child.exitCode!==null||child.signalCode!==null)return;const ended=new Promise<void>(resolve=>child.once('exit',()=>resolve()));if(child.connected)child.send({type:'stop',token});let timer:ReturnType<typeof setTimeout>;const clean=await Promise.race([ended.then(()=>true),new Promise<boolean>(resolve=>{timer=setTimeout(()=>resolve(false),5000);})]);clearTimeout(timer!);if(clean)return;child.kill();await Promise.race([ended,delay(2000).then(()=>{throw Error('Owned child remains; preserve PID and files');})]);}
const scope=(query:string):MemoryScope=>({projectId:'p',employeeId:'all',query,includeOld:true});
for(const mode of ['create','edit','delete'] as const)test('U009 independent directory writers preserve revisions and explicit retry: '+mode,{timeout:45000},async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'office-directory-writers-')),db=path.join(root,'fixture.sqlite'),store=new Store(db),token=randomUUID(),children:ChildProcess[]=[],outputs:string[]=[],trace:any[]=[];
 t.diagnostic(JSON.stringify({root,mode,twoOwnedProcesses:true,primedSameRevision:true,releaseBarrier:true,actualTemporarySQLite:true,preserved:true}));
 let parentClosed=false;
 try{
  await mkdir(path.join(root,'p'));await mkdir(path.join(root,'q'));
  const config:OfficeConfig={workspaceRoot:root,projects:['p','q'].map((id,i)=>({id,name:id,root:path.join(root,id),floor:i+1,enabled:true,color:'#123456'})),observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
  const session:Session={id:'observed',projectId:'p',provider:'codex',checkout:path.join(root,'p'),version:'fixture',phase:'active',activity:'reading',summary:'synthetic',lastEventAt:stamp,lastObservedAt:stamp,activeTools:{call:'reading'}};
  const event:Observation={key:'unrelated-evidence',sessionId:session.id,projectId:'p',occurredAt:stamp,observedAt:stamp,kind:'tool.started',tool:'read_file',toolId:'call',activity:'reading',summary:'synthetic',evidence:{source:'rollout',file:'synthetic.jsonl',lineOffset:0,historical:true}};
  store.append(event,session);store.saveBoard({revision:4,tasks:[],collaborations:[]});
  const employee={id:'employee',name:'fixture',role:'manual',species:'cat' as const,source:'manual' as const,updatedAt:stamp};
  const note=(id:string,projectId:string,text:string)=>({id,projectId,employeeId:employee.id,title:'fixture-'+id,text,provenance:'synthetic fixture',source:'manual' as const,updatedAt:stamp});
  const initial:Directory={...store.directory(),revision:7,employees:[employee],links:[{sessionId:session.id,employeeId:employee.id,projectId:'p',provider:'codex',source:'manual',updatedAt:stamp}],notes:[...(mode==='create'?[]:[note('a','p','original-a'),note('b','p','original-b')]),note('untouched','q','unchanged-q')]};
  store.saveDirectory(initial);
  const board=store.board(),sessions=store.sessions(),events=store.after(0),seq=store.seq,original=structuredClone(initial),selection=mode==='create'?undefined:selectMemory(initial,scope('original-a'),['a']);
  const requests=Object.fromEntries(['a','b'].map(id=>[id,{generation:initial.generation,revision:initial.revision,type:mode==='delete'?'note.delete':'note.save',data:mode==='delete'?{id}:mode==='create'?{projectId:'p',employeeId:employee.id,title:'intent-'+id,text:'intent-'+id,provenance:'synthetic fixture'}:{...initial.notes.find(n=>n.id===id)!,title:'intent-'+id,text:'intent-'+id}}]));
  const jobPath=path.join(root,'job.json');await writeFile(jobPath,JSON.stringify({token,parentPid:process.pid,execPath:process.execPath,worktree:process.cwd(),workerPath:worker,db,config,sessions,requests}),{flag:'wx'});
  await writeFile(path.join(root,'before.json'),JSON.stringify({initial,board,sessions,events,selection},null,2),{flag:'wx'});
  const ready=[];for(const id of ['a','b']){const child=fork(worker,[jobPath,id,token],{execArgv:['--import','tsx'],stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});children.push(child);const i=children.length-1;outputs[i]='';child.stdout?.on('data',c=>outputs[i]+=c);child.stderr?.on('data',c=>outputs[i]+=c);ready.push(message(child,'ready'));}
  const starts=await Promise.all(ready);
  for(let i=0;i<2;i++){assert.equal(starts[i].pid,children[i].pid);assert.equal(starts[i].parentPid,process.pid);assert.equal(starts[i].token,token);assert.equal(starts[i].execPath,process.execPath);assert.equal(starts[i].worktree,process.cwd());assert.equal(starts[i].workerPath,worker);assert.deepEqual(starts[i].directory,initial);}assert.notEqual(children[0].pid,children[1].pid);trace.push({starts});
  const replies=children.map(c=>message(c,'result'));children.forEach(c=>c.send({type:'run',token}));await prepared(root,children);
  const staged=await Promise.all(['a','b'].map(async id=>JSON.parse(await readFile(path.join(root,'prepared-'+id+'.json'),'utf8'))));
  for(let i=0;i<2;i++){assert.equal(staged[i].pid,children[i].pid);assert.equal(staged[i].parentPid,process.pid);assert.equal(staged[i].token,token);assert.equal(staged[i].transaction,false);assert.deepEqual(staged[i].directory,initial);}trace.push({staged});
  await writeFile(path.join(root,'release.pending.json'),JSON.stringify({token,preparedPids:staged.map(s=>s.pid)}),{flag:'wx'});await rename(path.join(root,'release.pending.json'),path.join(root,'release.json'));
  const outcomes=await Promise.all(replies);trace.push({outcomes});assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,409]);
  for(const reply of outcomes){const i=reply.writer==='a'?0:1;assert.equal(reply.pid,children[i].pid);assert.equal(reply.parentPid,process.pid);assert.equal(reply.token,token);assert.equal(reply.request.generation,initial.generation);assert.equal(reply.request.revision,initial.revision);}
  const winner=outcomes.find(r=>r.status===200)!,loser=outcomes.find(r=>r.status===409)!;assert.equal(winner.notifications,1);assert.equal(loser.notifications,0);assert.equal(winner.transaction,false);assert.equal(loser.transaction,false);
  const first=store.directory();assert.equal(first.generation,initial.generation);assert.equal(first.revision,8);assert.deepEqual(first.employees,initial.employees);assert.deepEqual(first.links,initial.links);assert.deepEqual(first.notes.find(n=>n.id==='untouched'),initial.notes.find(n=>n.id==='untouched'));
  assert.equal(first.notes.length,mode==='create'?2:mode==='edit'?3:2);assert.equal(new Set(first.notes.map(n=>n.id)).size,first.notes.length);
  if(mode==='create'){assert.equal(searchMemory(first,scope('intent-'+winner.writer)).total,1);assert.equal(searchMemory(first,scope('intent-'+loser.writer)).total,0);}else if(mode==='edit'){assert.equal(first.notes.find(n=>n.id===winner.writer)?.text,'intent-'+winner.writer);assert.equal(first.notes.find(n=>n.id===loser.writer)?.text,'original-'+loser.writer);}else{assert(!first.notes.some(n=>n.id===winner.writer));assert(first.notes.some(n=>n.id===loser.writer));}
  if(selection)assert.throws(()=>validateMemory(first,selection),/바뀌었습니다/);
  await writeFile(path.join(root,'after-first.json'),JSON.stringify(first,null,2),{flag:'wx'});
  const losingChild=children[loser.writer==='a'?0:1],retried=message(losingChild,'result');losingChild.send({type:'retry',token,generation:first.generation,revision:first.revision});const retry=await retried;trace.push({explicitRetry:retry});assert.equal(retry.pid,losingChild.pid);assert.equal(retry.token,token);assert.equal(retry.request.generation,first.generation);assert.equal(retry.request.revision,first.revision);assert.equal(retry.status,200);assert.equal(retry.notifications,1);assert.equal(retry.transaction,false);
  const final=store.directory();assert.equal(final.generation,initial.generation);assert.equal(final.revision,9);assert.equal(final.notes.length,mode==='create'?3:mode==='edit'?3:1);assert.equal(new Set(final.notes.map(n=>n.id)).size,final.notes.length);
  if(mode==='delete')assert.deepEqual(final.notes,[initial.notes.find(n=>n.id==='untouched')]);else for(const id of ['a','b']){assert.equal(searchMemory(final,scope('intent-'+id)).total,1);if(mode==='edit')assert.equal(final.notes.find(n=>n.id===id)?.text,'intent-'+id);}
  assert.deepEqual(final.employees,initial.employees);assert.deepEqual(final.links,initial.links);assert.deepEqual(final.notes.find(n=>n.id==='untouched'),initial.notes.find(n=>n.id==='untouched'));assert.deepEqual(initial,original);assert.deepEqual(store.board(),board);assert.deepEqual(store.sessions(),sessions);assert.deepEqual(store.after(0),events);assert.equal(store.seq,seq);assert.equal(store.db.isTransaction,false);
  await Promise.all(children.map(c=>stop(c,token)));assert(children.every(c=>c.exitCode===0&&c.signalCode===null));
  store.close();parentClosed=true;const reopened=new Store(db);try{assert.deepEqual(reopened.directory(),final);assert.deepEqual(reopened.board(),board);assert.deepEqual(reopened.sessions(),sessions);assert.deepEqual(reopened.after(0),events);assert.equal(reopened.seq,seq);assert.equal(reopened.db.prepare('PRAGMA integrity_check').get()?.integrity_check,'ok');}finally{reopened.close();}
  await writeFile(path.join(root,'passed.json'),JSON.stringify({mode,final,trace,oneWinnerOneConflict:true,explicitFreshRetry:true,primedCacheInvalidated:true,sourceUnchanged:true,otherProjectAndStaffAndLinksAndBoardAndEventsUnchanged:true,children:children.map(c=>({pid:c.pid,exitCode:c.exitCode,signalCode:c.signalCode})),realLoadOrOutage:false},null,2),{flag:'wx'});
 }catch(error){trace.push({failure:String(error)});await writeFile(path.join(root,'failure.json'),JSON.stringify(trace,null,2),{flag:'wx'});throw error;}
 finally{await Promise.all(children.map(c=>stop(c,token)));if(!parentClosed)store.close();for(let i=0;i<outputs.length;i++)await writeFile(path.join(root,'worker-'+i+'-output.txt'),outputs[i],{flag:'wx'});await writeFile(path.join(root,'trace.json'),JSON.stringify({trace,children:children.map(c=>({pid:c.pid,exitCode:c.exitCode,signalCode:c.signalCode})),preserved:true,ownedConnectionsClosed:true},null,2),{flag:'wx'});}
});
