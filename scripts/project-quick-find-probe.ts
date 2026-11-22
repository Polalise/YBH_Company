import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {nativeLocalDirectory} from '../server/native-local-file.ts';

const sourceRoot=fileURLToPath(new URL('..',import.meta.url));
const refuse=()=>{throw Error('Owned project-find fixture refused');};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function listenerClosed(port:number){return new Promise<boolean>(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=(value:boolean)=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',(error:NodeJS.ErrnoException)=>finish(error.code==='ECONNREFUSED'));});}

/** Import has no DB, environment mutation, files or listener. Each call owns fresh synthetic state. */
export async function createProjectQuickFindFixture(options:{distRoot:string;stateParent?:string;readyRoot?:string;id?:string}){
 const id=options.id??randomUUID();if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))return refuse();
 const dist=await nativeLocalDirectory(options.distRoot),parent=await nativeLocalDirectory(options.stateParent??os.tmpdir());
 if(!fs.lstatSync(path.join(dist,'index.html')).isFile())return refuse();
 if(options.readyRoot)await nativeLocalDirectory(options.readyRoot);
 const root=fs.mkdtempSync(path.join(parent,'office-project-find-'));
 const load=(p:string)=>import(pathToFileURL(path.join(sourceRoot,p)).href),{Store}=await load('server/store.ts'),{createRequestHandler,createBroadcast}=await load('server/http.ts'),{HistoryReader}=await load('server/history.ts');
 const store=new Store(path.join(root,'fixture.sqlite')),at=new Date(Date.now()-10000).toISOString(),clients=new Set<http.ServerResponse>(),token=randomBytes(32).toString('hex');
 let server:http.Server|undefined,port=0,closing:Promise<boolean>|undefined,storeClosed=false,readProof:(()=>unknown)|undefined,beforeDigest='unknown',afterDigest='unknown';
 const close=()=>closing??=(async()=>{
  let closed=true;
  if(readProof)try{const value=readProof(),text=JSON.stringify(value,null,2),file=path.join(root,'after.json');afterDigest=hash(value);try{fs.writeFileSync(file,text,{flag:'wx'});}catch(error){const stat=fs.lstatSync(file);if((error as NodeJS.ErrnoException).code!=='EEXIST'||!stat.isFile()||stat.isSymbolicLink()||stat.size>1024*1024||fs.readFileSync(file,'utf8')!==text)closed=false;}}catch{closed=false;}
  for(const client of clients)client.destroy();
  if(server?.listening)try{await new Promise<void>((resolve,reject)=>{server!.close(error=>error?reject(error):resolve());server!.closeAllConnections();});}catch{closed=false;}
  try{store.close();storeClosed=true;}catch{closed=false;}
  const listener=port?await listenerClosed(port):true;closed=closed&&listener;
  try{fs.writeFileSync(path.join(root,'cleanup.json'),JSON.stringify({closed,ownedOnly:true,allConnectionsClosed:listener,storeClosed,port}),{flag:'wx'});}catch{closed=false;}
  return closed;
 })();
 try{
  const projects=Array.from({length:15},(_,i)=>({id:'p'+i,name:i===1||i===2?'동일 프로젝트':'합성 프로젝트 '+i,root:path.join(root,'project'+i),floor:i+1,enabled:true,exists:true,color:'#456789',sessionCount:10}));for(const p of projects)fs.mkdirSync(p.root);
  for(const provider of ['codex','claude','work'])for(let i=0;i<10;i++){const session={id:provider+'-'+i,provider,projectId:'p'+i%3,title:(i%2===0?'찾기 ':'')+provider+' 합성 '+i,checkout:projects[i%3].root,version:'fixture',phase:provider==='work'?'unknown':'active',activity:'neutral',summary:provider==='work'?'대화 목록 메타데이터':'관측 자료',lastEventAt:at,lastObservedAt:at,activeTools:provider==='codex'&&i===0?{PRIVATE_TOOL_KEY_read:'reading',PRIVATE_TOOL_KEY_read2:'reading',PRIVATE_TOOL_KEY_exec:'executing'}:provider==='claude'&&i===0?{PRIVATE_TOOL_KEY_search:'searching'}:provider==='work'?{PRIVATE_TOOL_KEY_work:'executing'}:provider==='codex'&&i===2?{PRIVATE_TOOL_KEY_bad:'invalid'}:{},historyLimited:provider==='codex'&&i===0,...(provider==='codex'&&i===1?{projectionRecovery:{source:'PRIVATE_RECOVERY_PATH',untilOffset:1,untilAt:at}}:{})};store.save(session);}
  for(const session of store.sessions())if(['codex-5','codex-6'].includes(session.id)){session.title='동일 제목';store.save(session);}
  store.save({id:'unconfirmed-0',projectId:'p0',title:'공급자 필드 미제공',checkout:projects[0].root,version:'fixture',phase:'unknown',activity:'neutral',summary:'공급자 미확인 합성 자료',lastEventAt:at,lastObservedAt:at,activeTools:{},historyLimited:false});
  for(const p of projects)p.sessionCount=store.sessions().filter((s:any)=>s.projectId===p.id).length;
  for(const session of store.sessions().filter((s:any)=>s.provider==='codex'||s.provider==='claude'))for(let n=0;n<4;n++)store.append({key:session.id+'-event-'+n,sessionId:session.id,projectId:session.projectId,kind:'tool.completed',activity:'neutral',tool:'Read',toolId:'call-'+n,outcome:n?'failed':'succeeded',summary:'합성 도구 결과',occurredAt:at,observedAt:at,evidence:{source:session.provider==='codex'?'rollout':'claude',file:'fixture.jsonl',lineOffset:n*100,historical:true},private:'PRIVATE_HISTORY_CANARY'},session);
  store.saveBoard({revision:7,tasks:[],collaborations:[],});
  const snapshot=()=>({workspaceRoot:root,projects,sessions:store.sessions(),events:store.after(0),lastSeq:store.seq,board:store.board(),directory:store.directory(),observer:{mode:'rollout',status:'watching',files:20,parseErrors:0,unsupported:0,codexHome:'합성 fixture',scope:'합성 30세션',lastPollAt:at}});
  const proof=()=>({sessions:store.sessions(),board:store.board(),directory:store.directory(),seq:store.seq,events:hash(store.after(0))});
  const before=proof();readProof=proof;beforeDigest=hash(before);fs.writeFileSync(path.join(root,'before.json'),JSON.stringify(before,null,2),{flag:'wx'});
  let handler:any,broadcast:any;
  server=http.createServer((req,res)=>{
   if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port){res.writeHead(403).end();return;}
   const authorized=req.headers.authorization==='Bearer '+token;
   if(req.url==='/__project-find/identity'){if(!authorized){res.writeHead(403).end();return;}res.setHeader('Content-Type','application/json');res.end(JSON.stringify({schema:'ybh-project-find-fixture/v1',id,synthetic:true,state:'sqlite-synthetic',projects:15,sessions:31,events:80,modelCalls:0}));return;}
   if(req.url==='/__proof'){if(!authorized){res.writeHead(403).end();return;}res.setHeader('Content-Type','application/json');res.end(JSON.stringify(proof()));return;}
   if(req.url==='/__replay?token='+token&&(req.method==='GET'||req.method==='POST')){broadcast(true);res.end('same snapshot replayed');return;}
   if(req.method==='POST'&&req.url==='/__stop?token='+token){try{fs.writeFileSync(path.join(root,'after.json'),JSON.stringify(proof(),null,2),{flag:'wx'});}catch{res.writeHead(409).end();return;}res.end('owned fixture stopped',()=>{void close();});return;}
   if(req.url?.startsWith('/__')){res.writeHead(403).end();return;}
   if(!handler){res.writeHead(503).end();return;}void handler(req,res);
  });
  server.requestTimeout=10000;server.headersTimeout=10000;
  await new Promise<void>((resolve,reject)=>{server!.once('error',reject);server!.listen(0,'127.0.0.1',resolve);});port=(server.address() as net.AddressInfo).port;if([4310,4311].includes(port))return refuse();
  const config={workspaceRoot:root,projects,observer:{mode:'rollout',pollMs:1000,discoveryMs:0,maxSessionsPerProject:12,maxInitialBytes:200000}},history=new HistoryReader(store,config as any);
  handler=createRequestHandler({port,distRoot:dist,snapshot,after:(n:number)=>store.after(n),clients,history:(params:URLSearchParams)=>history.read(params)});broadcast=createBroadcast(snapshot,clients);
  const ready={port,root,db:path.join(root,'fixture.sqlite'),pid:process.pid,token,before,dist,synthetic:true,actualProvider:false,id};
  fs.writeFileSync(path.join(options.readyRoot??root,'browser-ready.json'),JSON.stringify(ready,null,2),{flag:'wx'});
  return {id,base:'http://127.0.0.1:'+port,token,root,close,proofDigest:()=>storeClosed?afterDigest:hash(proof()),proofStatus:()=>({beforeDigest,afterDigest,unchanged:beforeDigest===afterDigest&&/^[a-f0-9]{64}$/.test(beforeDigest)}),counts:{projects:15,sessions:31,events:80}};
 }catch{const cleanupConfirmed=await close();throw Object.assign(Error('Owned project-find fixture startup failed'),{cleanupConfirmed});}
}

const main=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 void(async()=>{
  if(process.argv[2]==='--capture-owned'){
   const nonce=process.env.OFFICE_PROJECT_FIND_OWNER,id=process.env.OFFICE_PROJECT_FIND_ID;
   if(!process.send||!nonce||!/^[a-f0-9]{64}$/.test(nonce)||!id)refuse();
   let fixture:Awaited<ReturnType<typeof createProjectQuickFindFixture>>|undefined,ownerLost=!process.connected,finishing:Promise<void>|undefined;
   const finish=()=>{if(!fixture)return Promise.resolve();return finishing??=(async()=>{
    const closed=await fixture!.close();process.exitCode=closed?0:1;
    if(process.connected)await new Promise<void>(resolve=>{try{process.send!({type:'project-find-fixture-closed',nonce,id,closed,proof:fixture!.proofStatus()},()=>{if(process.connected)process.disconnect();resolve();});}catch{if(process.connected)process.disconnect();resolve();}});
   })();};
   // Register before any dynamic import/Store/listen await. Startup cancellation is
   // sticky even when no fixture handle has been returned yet.
   const lost=()=>{ownerLost=true;void finish();};
   process.on('message',value=>{if(value&&typeof value==='object'&&'type'in value&&'nonce'in value&&value.type==='stop'&&value.nonce===nonce)lost();});
   process.once('disconnect',lost);
   if(ownerLost)return;
   try{fixture=await createProjectQuickFindFixture({distRoot:process.env.OFFICE_PROJECT_FIND_DIST!,stateParent:process.env.OFFICE_PROJECT_FIND_STATE!,id});}catch{if(process.connected)process.disconnect();throw Error('Owned project-find startup failed');}
   if(ownerLost||!process.connected){await finish();return;}
   try{await new Promise<void>((resolve,reject)=>{try{process.send!({type:'project-find-fixture-ready',nonce,id,base:fixture!.base,token:fixture!.token},error=>error?reject(error):resolve());}catch{reject(Error('Ready send failed'));}});}catch{ownerLost=true;await finish();throw Error('Owned project-find ready delivery failed');}
   if(ownerLost||!process.connected)await finish();
  }else{
   if(process.argv.length!==4)refuse();const fixture=await createProjectQuickFindFixture({readyRoot:path.resolve(process.argv[2]),distRoot:path.resolve(process.argv[3])});
   console.log(JSON.stringify({port:Number(new URL(fixture.base).port),synthetic:true}));
  }
 })().catch(()=>{console.error('{"error":"project-find-fixture-startup-failed"}');process.exitCode=1;});
}
