import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {loadOfficeConfig} from '../server/config.ts';
import {Collector,collectorFailureInfo} from '../server/collector.ts';
import {Store} from '../server/store.ts';
import {createRequestHandler} from '../server/http.ts';
import type {OfficeConfig} from '../shared/contracts.ts';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
const FAKE='sk-SECURITY_DIAGNOSTIC_NOT_REAL_0123456789';
test('collector diagnostics accept known categories and do not invoke exception accessors',()=>{
 assert.deepEqual(collectorFailureInfo(Object.assign(new TypeError('private'),{code:'EACCES',errcode:1811})),{name:'TypeError',code:'EACCES',sqliteCode:19});
 for(const errcode of [Infinity,NaN,-1,0,65536,19.5,255])assert.equal(collectorFailureInfo({errcode}).sqliteCode,undefined);
 assert.equal(collectorFailureInfo({code:'FAKE_CREDENTIAL_CANARY'}).code,undefined);
 let calls=0;const hostile=Object.defineProperties({},Object.fromEntries(['name','code','errcode'].map(key=>[key,{get(){calls++;throw Error(FAKE);}}])));assert.deepEqual(collectorFailureInfo(hostile),{name:'Error',code:undefined,sqliteCode:undefined});assert.equal(calls,0);
 assert.doesNotThrow(()=>collectorFailureInfo(new Proxy({},{getOwnPropertyDescriptor(){throw Error(FAKE);},getPrototypeOf(){throw Error(FAKE);}})));
});
async function fixture(t:TestContext){
 const root=await mkdtemp(path.join(tmpdir(),'office-security-diagnostic-')),codex=path.join(root,'codex'),claude=path.join(root,'claude'),project=path.join(root,'project');await Promise.all([mkdir(path.join(root,'config')),mkdir(path.join(codex,'sessions'),{recursive:true}),mkdir(path.join(claude,'projects'),{recursive:true}),mkdir(project)]);
 const config:OfficeConfig={workspaceRoot:root,projects:[{id:'p',name:'Synthetic project',root:project,floor:1,color:'#123456',enabled:true}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:10,maxInitialBytes:32768}};const store=new Store(':memory:');let collector:Collector|undefined;t.after(async()=>{await collector?.stop();store.close();assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep+'office-security-diagnostic-'));await rm(root,{recursive:true,force:true});});
 return {root,codex,claude,project,config,store,make:()=>collector=new Collector(config,store,()=>{},codex,claude,path.join(root,'inbox'))};
}
test('startup registry parsing rejects private config without placing its contents in a fatal error object',async t=>{
 const f=await fixture(t),privateValue='S385SECRET';await writeFile(path.join(f.root,'config/projects.json'),privateValue);await assert.rejects(loadOfficeConfig(f.root,path.join(f.root,'private.json')),error=>{assert(!String(error).includes(privateValue),'startup Error would be printed verbatim by the CLI');assert(!String((error as Error).stack).includes(privateValue));return true;});
});
test('optional Work cleanup failure diagnostics do not collect raw credential messages',async t=>{
 const f=await fixture(t),logs:string[]=[];t.mock.method(console,'error',(...args:unknown[])=>logs.push(args.map(String).join(' ')));t.mock.method(f.store,'purgeWorkSessions',()=>{throw Error('synthetic cleanup '+FAKE);});f.make();assert(logs.some(v=>v.includes('cleanup failed')));assert(!logs.some(v=>v.includes(FAKE)));
});
test('actual source retry after SQLite trigger refusal does not publish private source filenames to diagnostics',async t=>{
 const f=await fixture(t),logs:string[]=[],at=new Date().toISOString();t.mock.method(console,'error',(...args:unknown[])=>logs.push(args.map(String).join(' ')));const file=path.join(f.codex,'sessions','rollout-'+FAKE+'.jsonl');await writeFile(file,[{type:'session_meta',payload:{id:'synthetic-session',cwd:f.project,timestamp:at,cli_version:'1.2.3'}},{type:'event_msg',timestamp:at,payload:{type:'task_started',turn_id:'synthetic-turn'}}].map(v=>JSON.stringify(v)+'\n').join(''));f.store.db.exec("CREATE TRIGGER synthetic_refusal BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'synthetic storage refusal');END;");const c=f.make();await c.poll();assert(logs.some(v=>v.includes('record retry')),'real collector/store retry path must be exercised');assert(!logs.some(v=>v.includes(FAKE)),'a source name must not become a raw credential diagnostic');assert.equal(f.store.seq,0);
});
test('project config extension fields are not default public snapshot credentials',async t=>{
 const f=await fixture(t);await writeFile(path.join(f.root,'config/projects.json'),JSON.stringify({...f.config,projects:[{...f.config.projects[0],credentials:{authorization:FAKE},token:FAKE}]}));Object.assign(f.config,await loadOfficeConfig(f.root,path.join(f.root,'private.json')));const c=f.make();await c.poll();let port=0;const server=http.createServer((req,res)=>void createRequestHandler({port,distRoot:f.root,snapshot:()=>c.snapshot(),after:()=>[],clients:new Set()})(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));port=(server.address() as AddressInfo).port;
 try{const reply=await fetch(`http://127.0.0.1:${port}/api/snapshot`),body=await reply.text();assert.equal(reply.status,200);assert(!body.includes(FAKE),'unknown local configuration fields must not be forwarded by default');assert.equal(JSON.parse(body).projects[0].id,'p');await new Promise<void>((resolve,reject)=>{const req=http.get({host:'127.0.0.1',port,path:'/api/events',agent:false},res=>{let text='';res.on('error',()=>{});res.on('data',part=>{text+=part;if(text.includes('event: snapshot')&&text.endsWith('\n\n')){req.destroy();try{assert(!text.includes(FAKE));assert(text.includes('Synthetic project'));resolve();}catch(error){reject(error);}}});});req.setTimeout(3000,()=>req.destroy(Error('synthetic SSE timeout')));req.on('error',reject);});}finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

test('public project metadata preserves declared local Work mappings and rejects nested credential aliases without mutation',()=>{
 const normal={id:'p',name:'Synthetic',root:'C:/fixture',floor:2,enabled:true,color:'#123456',exists:true,commonGitDir:'C:/fixture/.git',sessionCount:3,workProjectIds:['work-explicit']};
 const state={projects:[{...normal,credentials:{token:'PROJECT_CANARY'},token:'PROJECT_CANARY'},{id:'bad',name:{secret:'PROJECT_CANARY'},floor:Infinity,enabled:{token:'PROJECT_CANARY'},workProjectIds:['valid',{token:'PROJECT_CANARY'}]}],sessions:[],lastSeq:0};const before=structuredClone(state),clean=snapshotObservationBoundary(state);
 assert.deepEqual(clean.projects[0],normal);assert.deepEqual(clean.projects[1],{id:'bad'});assert.doesNotMatch(JSON.stringify(clean),/PROJECT_CANARY/);assert.deepEqual(state,before);assert.notEqual(clean.projects[0].workProjectIds,state.projects[0].workProjectIds);assert.deepEqual(snapshotObservationBoundary(clean),clean);
});
