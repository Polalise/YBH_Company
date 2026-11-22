import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {Store} from '../server/store.ts';
import {createBoardEditor} from '../server/board.ts';
import {createRequestHandler,createBroadcast} from '../server/http.ts';
import {nativeLocalDirectory} from '../server/native-local-file.ts';
import {fileURLToPath} from 'node:url';

const refuse=()=>{throw Error('Owned board receipt fixture refused');};
/** Import has no effects. The caller supplies one fresh run-owned state directory. */
export async function createBoardReceiptFixture({stateRoot,distRoot,id=randomUUID(),writeImage}:{stateRoot:string;distRoot:string;id?:string;writeImage?:(req:http.IncomingMessage,res:http.ServerResponse)=>Promise<void>}){
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))return refuse();
 await nativeLocalDirectory(stateRoot);await nativeLocalDirectory(distRoot);
 const root=fs.mkdtempSync(path.join(stateRoot,'office-board-create-retry-')),token=randomBytes(32).toString('hex');
 const projects=['p','q'].map((id,i)=>({id,name:'합성 프로젝트 '+id,root:path.join(root,id),floor:i+1,enabled:true,exists:true,color:'#338877',sessionCount:0}));
 for(const p of projects)fs.mkdirSync(p.root);
 const config:any={workspaceRoot:root,projects,observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:200000}};
 const state:any={workspaceRoot:root,projects,sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,scope:'isolated synthetic board retry'}};
 let store:Store|undefined,trace:any[]=[],notifications=0,port=0,closing:Promise<boolean>|undefined,caseCount=0;
 const clients=new Set<http.ServerResponse>(),records:any[]=[];
 const stats=()=>({synthetic:true,fixtureId:id,notifications,board:store!.board(),seq:store!.seq,sessions:store!.sessions(),directory:store!.directory()});
 const archive=()=>{if(!store)return;const record={case:caseCount,...stats(),requests:trace};fs.writeFileSync(path.join(root,'case-'+caseCount+'.json'),JSON.stringify(record,null,2),{flag:'wx'});records.push(record);store.close();store=undefined;};
 const newCase=()=>{if(clients.size||caseCount>=18)return refuse();archive();caseCount++;store=new Store(path.join(root,'case-'+caseCount+'.sqlite'));trace=[];notifications=0;};
 const snapshot=()=>({...state,board:store!.board(),directory:store!.directory()}),broadcast=createBroadcast(snapshot,clients);
 let handler:ReturnType<typeof createRequestHandler>;
 const server=http.createServer((req,res)=>{void(async()=>{
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.authorization!=='Bearer '+token||['host','authorization','origin','content-type'].some(name=>req.rawHeaders.filter((v,i)=>i%2===0&&v.toLowerCase()===name).length>1)){res.writeHead(403).end();return;}
  if(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:'+port){res.writeHead(403).end();return;}
  if(req.url?.startsWith('/output?')){if(writeImage)await writeImage(req,res);else res.writeHead(404).end();return;}
  if(req.url?.startsWith('/__fixture/')){
   const action=req.url.slice(11);if(!['GET','POST'].includes(req.method??'')){res.writeHead(405).end();return;}
   if(action==='identity'){res.setHeader('content-type','application/json');res.end(JSON.stringify({schema:'ybh-board-receipt-fixture/v1',id,synthetic:true,database:'fresh-sqlite',modelCalls:0}));return;}
   if(action==='newcase'&&req.method==='POST')newCase();else if(action!=='stats'){res.writeHead(404).end();return;}
   if(!store){res.writeHead(409).end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify(stats()));return;
  }
  if(!handler||!store){res.writeHead(503).end();return;}await handler(req,res);
 })().catch(()=>{if(!res.headersSent)res.writeHead(409);res.end('{"error":"owned-board-fixture-refused"}');});});
 const close=()=>closing??=(async()=>{let closed=true;for(const c of clients)c.destroy();clients.clear();try{if(server.listening)await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});}catch{closed=false;}try{archive();}catch{closed=false;try{store?.close();}catch{}store=undefined;}if(port)closed=closed&&await new Promise<boolean>(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});socket.setTimeout(1000,()=>{socket.destroy();resolve(false);});socket.once('connect',()=>{socket.destroy();resolve(false);});socket.once('error',e=>resolve((e as NodeJS.ErrnoException).code==='ECONNREFUSED'));});fs.writeFileSync(path.join(root,'cleanup.json'),JSON.stringify({closed,storeClosed:!store,cases:caseCount}),{flag:'wx'});return closed;})();
 try{
  server.requestTimeout=10000;server.headersTimeout=10000;
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=(server.address() as net.AddressInfo).port;if([4310,4311].includes(port))return refuse();
  handler=createRequestHandler({port,distRoot,snapshot,after:()=>[],clients,directory:()=>store!.directory(),editBoard:input=>{const before=store!.board().revision;try{const result=createBoardEditor(store!,config,()=>[],()=>{notifications++;broadcast(true);})(input);trace.push({before,requestRevision:(input as any)?.revision,after:result.revision,status:200});return result;}catch(error){trace.push({before,requestRevision:(input as any)?.revision,after:store!.board().revision,status:(error as any).status??500});throw error;}}});
  return {id,base:'http://127.0.0.1:'+port,token,root,close,records:()=>records,caseCount:()=>caseCount};
 }catch{await close();throw Error('Owned board receipt startup failed');}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){console.error('Use the explicit staged board receipt runner; direct fixture output is disabled');process.exitCode=1;}
