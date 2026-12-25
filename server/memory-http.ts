import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Directory} from '../shared/directory.ts';
import {DIRECTORY_PROFILE_VIEW} from '../shared/employee-profile.ts';
import {memoryDirectoryFor,type MemoryReader} from '../shared/memory-read.ts';
import {ORCA_SESSIONS_PATH, type OrcaSessionPage, type OrcaSessionPageRequest} from '../shared/orca-sessions.ts';
import {createBroadcast,createRequestHandler,type RequestHandlerOptions} from './http.ts';

type MemoryHttpOptions=Omit<RequestHandlerOptions,'clients'|'editDirectory'>&{
 editDirectory?:(input:unknown)=>Directory;
 orcaSessions?:(request:OrcaSessionPageRequest,signal:AbortSignal)=>Promise<OrcaSessionPage>;
};

async function serveOrcaSessions(req:IncomingMessage,res:ServerResponse,port:number,read:MemoryHttpOptions['orcaSessions']){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Referrer-Policy','no-referrer');
 const hosts=[`127.0.0.1:${port}`,`localhost:${port}`];
 const {host,origin}=req.headers;
 if(!read||!hosts.includes(host||'')||(origin&&!hosts.some(value=>origin===`http://${value}`))){
  res.writeHead(403).end();
  return;
 }
 if(req.method!=='GET'&&req.method!=='HEAD'){
  res.writeHead(405,{Allow:'GET, HEAD'}).end();
  return;
 }
 const params=new URLSearchParams(req.url?.slice(ORCA_SESSIONS_PATH.length));
 const page=params.get('page')??'1';
 const kind=params.get('kind')??'all';
 const provider=params.get('provider')??'all';
 const snapshot=params.get('snapshot');
 if((kind!=='all'&&kind!=='bot'&&kind!=='worker')||
  (provider!=='all'&&provider!=='codex'&&provider!=='claude'&&provider!=='other')||!/^[1-9][0-9]{0,11}$/.test(page)||
  (snapshot===null?page!=='1':!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(snapshot))){
  res.writeHead(400).end();
  return;
 }
 res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method==='HEAD'){res.end();return;}
 if(res.destroyed)return;
 const controller=new AbortController();
 const disconnect=()=>controller.abort();
 res.once('close',disconnect);
 try{
  const result=await read({page:Number(page),kind,provider,snapshot:snapshot??undefined},controller.signal);
  if(controller.signal.aborted||res.destroyed)return;
  if(result.status==='expired')res.statusCode=410;
  res.end(JSON.stringify(result));
 }
 catch{if(!res.destroyed)res.writeHead(503).end();}
 finally{res.off('close',disconnect);}
}

export function createMemoryHttp(options:MemoryHttpOptions){
 const {orcaSessions,...sharedOptions}=options;
 function view(reader:MemoryReader){
  const clients=new Set<ServerResponse>();
  const project=(directory:Directory)=>memoryDirectoryFor(directory,reader);
  const snapshot=()=>{
   const current=options.snapshot();
   return current.directory?{...current,directory:project(current.directory)}:current;
  };
  const {directory,editDirectory}=options;
  return {
   clients,
   handle:createRequestHandler({...sharedOptions,clients,snapshot,directory:directory&&(()=>project(directory())),
    editDirectory:editDirectory&&(input=>project(editDirectory(input)))}),
   broadcast:createBroadcast(snapshot,clients),
  };
 }
 const operator=view({kind:'operator'}),extended=view({kind:'operator',includeFictionalProfile:true}),remote=view({kind:'remote'});
 const views=[operator,extended,remote];
 return {
  handle(req:IncomingMessage,res:ServerResponse){
   // The loopback-only origin still checks Host and Origin. Existing gateways construct
   // their own upstream requests without browser context or the explicit local CLI header.
   const local=req.headers['sec-fetch-site']==='same-origin'||req.headers['x-office-memory-view']==='operator';
   if(req.url===ORCA_SESSIONS_PATH||req.url?.startsWith(ORCA_SESSIONS_PATH+'?')){
    return serveOrcaSessions(req,res,options.port,local?orcaSessions:undefined);
   }
   if(!local)return remote.handle(req,res);
   if(req.headers[DIRECTORY_PROFILE_VIEW.header]===DIRECTORY_PROFILE_VIEW.version)return extended.handle(req,res);
   // EventSource cannot set headers, so only its endpoint accepts the query opt-in.
   const eventPrefix='/api/events?';
   if(req.url?.startsWith(eventPrefix)){
    const versions=new URLSearchParams(req.url.slice(eventPrefix.length)).getAll(DIRECTORY_PROFILE_VIEW.query);
    if(versions.length===1&&versions[0]===DIRECTORY_PROFILE_VIEW.version)return extended.handle(req,res);
   }
   return operator.handle(req,res);
  },
  broadcast(force=false){for(const view of views)view.broadcast(force);},
  closeClients(){for(const view of views)for(const client of view.clients)client.end();},
 };
}
