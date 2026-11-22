import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {nativeLocalDirectory} from '../server/native-local-file.ts';
const sourceRoot=fileURLToPath(new URL('..',import.meta.url));
const refuse=()=>{throw Error('Owned task-find fixture refused');};
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function listenerClosed(port:number){return new Promise<boolean>(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=(v:boolean)=>{if(done)return;done=true;socket.destroy();resolve(v);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',(e:NodeJS.ErrnoException)=>finish(e.code==='ECONNREFUSED'));});}
/** Import does not inspect argv, mutate env, open SQLite, write files or listen. */
export async function createTaskQuickFindFixture(options:{distRoot:string;stateParent?:string;readyRoot?:string;id?:string;mode?:'capture-owned'|'legacy-ready'},hooks:{beforeProofRead?:()=>void;afterListen?:()=>void}={}){
 const id=options.id??randomUUID(),mode=options.mode??'capture-owned';if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)||!['capture-owned','legacy-ready'].includes(mode))return refuse();
 const dist=await nativeLocalDirectory(options.distRoot),parent=await nativeLocalDirectory(options.stateParent??os.tmpdir());if(!fs.lstatSync(path.join(dist,'index.html')).isFile())return refuse();if(options.readyRoot)await nativeLocalDirectory(options.readyRoot);
 const root=fs.mkdtempSync(path.join(parent,'office-task-find-')),token=mode==='capture-owned'?randomBytes(32).toString('hex'):randomUUID(),clients=new Set<http.ServerResponse>();
 let store:any,server:http.Server|undefined,port=0,readProof:(()=>unknown)|undefined,closing:Promise<boolean>|undefined,beforeDigest='unknown',afterDigest='unknown';
 const cleanup={clientsClosed:false,serverClosed:false,listenerClosed:false,storeClosed:false,proofMatched:false,recordWritten:false};
 const close=()=>closing??=(async()=>{
  let okay=true;
  let clientsClosed=true;for(const c of clients)try{c.destroy();if(!c.destroyed)clientsClosed=false;}catch{clientsClosed=false;okay=false;}clients.clear();cleanup.clientsClosed=clientsClosed;
  try{if(server){server.closeAllConnections();if(server.listening)await new Promise<void>((resolve,reject)=>server!.close(e=>e?reject(e):resolve()));}cleanup.serverClosed=!server?.listening;}catch{okay=false;}
  try{hooks.beforeProofRead?.();if(readProof){const value=readProof();afterDigest=hash(value);fs.writeFileSync(path.join(root,'after.json'),JSON.stringify(value,null,2),{flag:'wx'});}cleanup.proofMatched=/^[a-f0-9]{64}$/.test(beforeDigest)&&beforeDigest===afterDigest;}catch{okay=false;}
  finally{try{if(store)store.close();cleanup.storeClosed=true;}catch{okay=false;}}
  try{cleanup.listenerClosed=port?await listenerClosed(port):true;}catch{okay=false;}
  okay=okay&&cleanup.clientsClosed&&cleanup.serverClosed&&cleanup.storeClosed&&cleanup.listenerClosed&&cleanup.proofMatched;
  try{fs.writeFileSync(path.join(root,'cleanup.json'),JSON.stringify({closed:okay,ownedOnly:true,port,...cleanup,recordWritten:true}),{flag:'wx'});cleanup.recordWritten=true;}catch{okay=false;}
  return okay;
 })();
 try{
 const load=(p:string)=>import(pathToFileURL(path.join(sourceRoot,p)).href),{Store}=await load('server/store.ts'),{createRequestHandler,createBroadcast}=await load('server/http.ts'),{HistoryReader}=await load('server/history.ts');
 store=new Store(path.join(root,'fixture.sqlite'));const at=new Date(Date.now()-10000).toISOString();
const projects=Array.from({length:3},(_,i)=>({id:'p'+i,name:'합성 프로젝트 '+i,root:path.join(root,'project'+i),floor:i+1,enabled:true,exists:true,color:'#456789',sessionCount:10}));for(const p of projects)fs.mkdirSync(p.root,{recursive:true});
for(const provider of ['codex','claude','work'])for(let i=0;i<10;i++){const session={id:provider+'-'+i,provider,projectId:'p'+i%3,title:(i%2===0?'찾기 ':'')+provider+' 합성 '+i,checkout:projects[i%3].root,version:'fixture',phase:provider==='work'?'unknown':'active',activity:'neutral',summary:provider==='work'?'대화 목록 메타데이터':'관측 자료',lastEventAt:at,lastObservedAt:at,activeTools:provider==='codex'&&i===0?{PRIVATE_TOOL_KEY_read:'reading',PRIVATE_TOOL_KEY_read2:'reading',PRIVATE_TOOL_KEY_exec:'executing'}:provider==='claude'&&i===0?{PRIVATE_TOOL_KEY_search:'searching'}:provider==='work'?{PRIVATE_TOOL_KEY_work:'executing'}:provider==='codex'&&i===2?{PRIVATE_TOOL_KEY_bad:'invalid'}:{},historyLimited:provider==='codex'&&i===0,...(provider==='codex'&&i===1?{projectionRecovery:{source:'PRIVATE_RECOVERY_PATH',untilOffset:1,untilAt:at}}:{})};store.save(session);}
for(const session of store.sessions())if(['codex-5','codex-6'].includes(session.id)){session.title='동일 제목';store.save(session);}
store.save({id:'unconfirmed-0',projectId:'p0',title:'공급자 필드 미제공',checkout:projects[0].root,version:'fixture',phase:'unknown',activity:'neutral',summary:'공급자 미확인 합성 자료',lastEventAt:at,lastObservedAt:at,activeTools:{},historyLimited:false});
for(const p of projects)p.sessionCount=store.sessions().filter((s:any)=>s.projectId===p.id).length;
for(const session of store.sessions().filter((s:any)=>s.provider==='codex'||s.provider==='claude'))for(let n=0;n<4;n++)store.append({key:session.id+'-event-'+n,sessionId:session.id,projectId:session.projectId,kind:'tool.completed',activity:'neutral',tool:'Read',toolId:'call-'+n,outcome:n?'failed':'succeeded',summary:'합성 도구 결과',occurredAt:at,observedAt:at,evidence:{source:session.provider==='codex'?'rollout':'claude',file:'fixture.jsonl',lineOffset:n*100,historical:true},private:'PRIVATE_HISTORY_CANARY'},session);
const tasks=Array.from({length:24},(_,i)=>({id:'task-'+i,projectId:'p'+i%3,title:i===5||i===6?'동일 제목 카드':'합성 카드 '+i,stage:['planning','review','production'][i%3],state:['pending','active','blocked','completed'][i%4],dependsOn:[],acceptanceCriteria:['PRIVATE_TASK_ACCEPTANCE'],completionNote:'PRIVATE_TASK_NOTE',ownerSessionId:i===9?'codex-9':undefined,studioSeat:'document',updatedAt:at,source:'manual',revision:1}));store.saveBoard({revision:7,tasks,collaborations:[]});const snapshot=()=>({workspaceRoot:root,projects,sessions:store.sessions(),events:store.after(0),lastSeq:store.seq,board:store.board(),directory:store.directory(),observer:{mode:'rollout',status:'watching',files:20,parseErrors:0,unsupported:0,codexHome:'합성 fixture',scope:'합성 30세션',lastPollAt:at}});

 const proof=()=>({sessions:store.sessions(),board:store.board(),directory:store.directory(),seq:store.seq,events:hash(store.after(0))}),before=proof();readProof=proof;beforeDigest=hash(before);fs.writeFileSync(path.join(root,'before.json'),JSON.stringify(before,null,2),{flag:'wx'});
 const counts={projects:projects.length,sessions:store.sessions().length,events:store.after(0).length,tasks:store.board().tasks.length,boardRevision:store.board().revision};
 const identity=Object.freeze({schema:'ybh-task-find-fixture/v1',id,synthetic:true,state:'sqlite-synthetic',mode,...counts,modelCalls:0,providerCalls:0});
 let handler:any,broadcast:any;
 server=http.createServer((req,res)=>{
  const authorized=req.headers.authorization==='Bearer '+token,base='http://127.0.0.1:'+port;
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.origin&&req.headers.origin!==base||['host','authorization','origin','content-type'].some(name=>req.rawHeaders.filter((v,i)=>i%2===0&&v.toLowerCase()===name).length>1)){res.writeHead(403).end();return;}
  if(mode==='capture-owned'&&!authorized){res.writeHead(403).end();return;}
  if(req.url==='/__task-find/identity'){if(!authorized||req.method!=='GET'){res.writeHead(403).end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify(identity));return;}
  if(req.url==='/__proof'){res.setHeader('content-type','application/json');res.end(JSON.stringify(proof()));return;}
  if(req.url==='/__replay?token='+token){broadcast(true);res.end('same snapshot replayed');return;}
  if(req.method==='POST'&&req.url==='/__stop?token='+token){res.end('owned fixture stopped',()=>{void close();});return;}
  if(req.url?.startsWith('/__')){res.writeHead(403).end();return;}if(!handler){res.writeHead(503).end();return;}void handler(req,res);
 });
 server.requestTimeout=10000;server.headersTimeout=10000;await new Promise<void>((resolve,reject)=>{server!.once('error',reject);server!.listen(0,'127.0.0.1',resolve);});port=(server.address() as net.AddressInfo).port;if(port<1024||[4310,4311].includes(port))return refuse();hooks.afterListen?.();
 const config={workspaceRoot:root,projects,observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:200000}},history=new HistoryReader(store,config as any);handler=createRequestHandler({port,distRoot:dist,snapshot,after:(n:number)=>store.after(n),clients,history:(params:URLSearchParams)=>history.read(params)});broadcast=createBroadcast(snapshot,clients);
 const ready={port,root,db:path.join(root,'fixture.sqlite'),pid:process.pid,token,before,dist,synthetic:true,actualProvider:false,id};fs.writeFileSync(path.join(options.readyRoot??root,'browser-ready.json'),JSON.stringify(ready,null,2),{flag:'wx'});
 return Object.freeze({id,base:'http://127.0.0.1:'+port,token,root,identity,counts,close,proofStatus:()=>({beforeDigest,afterDigest,unchanged:cleanup.proofMatched}),cleanupStatus:()=>({...cleanup})});
 }catch{const cleanupConfirmed=await close();throw Object.assign(Error('Owned task-find startup failed'),{cleanupConfirmed,cleanupStatus:{...cleanup}});}
}

export async function taskFindFixtureChild({channel=process,environment=process.env,loadFactory=async()=>createTaskQuickFindFixture}={}){
 const nonce=environment.OFFICE_TASK_FIND_OWNER,id=environment.OFFICE_TASK_FIND_ID;if(!channel.send||!/^[a-f0-9]{64}$/.test(nonce||'')||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id||''))return refuse();
 let fixture:Awaited<ReturnType<typeof createTaskQuickFindFixture>>|undefined,ownerLost=!channel.connected,finishing:Promise<void>|undefined;
 const finish=()=>{if(!fixture)return Promise.resolve();return finishing??=(async()=>{let closed=false;try{closed=await fixture!.close();}catch{}channel.exitCode=closed?0:1;if(channel.connected)await new Promise<void>(resolve=>{try{channel.send!({type:'task-find-fixture-closed',nonce,id,closed,proof:fixture!.proofStatus(),cleanup:fixture!.cleanupStatus()},()=>{if(channel.connected)channel.disconnect();resolve();});}catch{if(channel.connected)channel.disconnect();resolve();}});})();};
 const lost=()=>{ownerLost=true;void finish();};channel.on('message',(v:unknown)=>{const value=v as {type?:string;nonce?:string};if(value?.type==='stop'&&value.nonce===nonce)lost();});channel.once('disconnect',lost);channel.once('SIGTERM',lost);channel.once('SIGINT',lost);
 if(ownerLost)return;
 try{const create=await loadFactory();if(ownerLost||!channel.connected){if(channel.connected)channel.disconnect();return;}fixture=await create({distRoot:environment.OFFICE_TASK_FIND_DIST!,stateParent:environment.OFFICE_TASK_FIND_STATE!,id,mode:'capture-owned'});}catch{channel.exitCode=1;if(channel.connected)channel.disconnect();throw Error('Owned task-find startup failed');}
 if(ownerLost||!channel.connected){await finish();return;}
 try{await new Promise<void>((resolve,reject)=>{try{channel.send!({type:'task-find-fixture-ready',nonce,id,base:fixture!.base,token:fixture!.token},(error:Error|null)=>error?reject(error):resolve());}catch{reject(Error('Ready delivery failed'));}});}catch{ownerLost=true;await finish();throw Error('Owned task-find ready delivery failed');}
 if(ownerLost||!channel.connected)await finish();
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 void(async()=>{if(process.argv.length===3&&process.argv[2]==='--capture-owned')await taskFindFixtureChild();else{if(process.argv.length!==4)return refuse();const fixture=await createTaskQuickFindFixture({readyRoot:path.resolve(process.argv[2]),distRoot:path.resolve(process.argv[3]),mode:'legacy-ready'});console.log(JSON.stringify({port:Number(new URL(fixture.base).port),root:fixture.root,pid:process.pid}));}})().catch(()=>{console.error('{"error":"task-find-fixture-startup-failed"}');process.exitCode=1;});
}
