// Isolated browser fixture server: real production HTTP/SSE handler and built UI.
// Never starts a collector, opens an Office DB, or adds fixtures to production code.
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes} from 'node:crypto';
import {roomDefinitions} from '../src/rooms.ts';
import path from 'node:path';
import fs from 'node:fs/promises';
import type {Session,Snapshot} from '../shared/contracts.ts';
import {createRequestHandler,createBroadcast} from '../server/http.ts';
import {speciesForSession,runtimeSpecies} from '../src/office/runtime.ts';
import {nativeLocalDirectory,readNativeLocalFile} from '../server/native-local-file.ts';
export const contactFixtureRoomIds=roomDefinitions.map(room=>room.id);
export async function createLibraryRuntimeFixture(options:{port?:number;distRoot?:string;fixtureId?:string;capture?:boolean;captureProfile?:'mobile-cycles'}={}){
if(options.capture!==undefined&&typeof options.capture!=='boolean')throw Error('Explicit capture mode required');
if(options.captureProfile!==undefined&&(options.capture!==true||options.captureProfile!=='mobile-cycles'))throw Error('Explicit capture profile refused');
const mobileCycles=options.captureProfile==='mobile-cycles';
let port=options.port??0;
if(!Number.isInteger(port)||port<0||port>65535||[4310,4311].includes(port)||port>0&&port<1024)throw Error('Use an isolated verification port');
const fixtureId=options.fixtureId??'office-'+randomUUID();if(!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(fixtureId))throw Error('Invalid fixture identity');
const cleanup={clientsClosed:false,listenerClosed:false};
const cameraScenarios=['reset','reverse','development','move','server','floor-24'];
let distRoot=path.resolve(options.distRoot??'dist');const capture=options.capture===true?Object.freeze({token:randomBytes(32).toString('hex'),cleanupStatus:()=>({...cleanup})}):undefined;
if(capture){distRoot=await nativeLocalDirectory(distRoot);await readNativeLocalFile(path.join(distRoot,'index.html'),1024*1024);}
if(!(await fs.stat(path.join(distRoot,'index.html'))).isFile())throw Error('Explicit built UI required');
const now=()=>new Date().toISOString();
const ids=runtimeSpecies.map(species=>{for(let i=0;i<100;i++){const id=`fixture-${species}-${i}`;if(speciesForSession(id)===species)return id;}throw Error('No fixture ID');});
function make(id:string,activity:Session['activity']='reading',projectId='probe'):Session{return{id,provider:'codex',projectId,checkout:'F:/example-only',version:'fixture',phase:'active',activity,summary:'검증 예시',lastEventAt:now(),lastObservedAt:now(),activeTools:activity==='neutral'?{}:{[activity]:activity},title:`검증 예시 ${speciesForSession(id)}`};}
const initial=()=>({workspaceRoot:'F:/example-only',projects:[{id:'probe',name:'검증 예시 · 실제 세션 아님',root:'F:/example-only',floor:1,enabled:true,color:'#336ab1',exists:true,sessionCount:4},{id:'other',name:'다른 예시 프로젝트',root:'F:/other-example',floor:2,enabled:true,color:'#4b896c',exists:true,sessionCount:0}],sessions:ids.map(id=>make(id)),events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',lastPollAt:now(),files:4,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'isolated fixture'},board:{tasks:[],collaborations:[],revision:0}} as Snapshot);
let state=initial();const clients=new Set<http.ServerResponse>(),broadcast=createBroadcast(()=>state,clients);
let handler:ReturnType<typeof createRequestHandler>;
const server=http.createServer(async(req,res)=>{
  const local='http://127.0.0.1:'+port;
  if(capture&&(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.origin&&req.headers.origin!==local||req.headers.authorization!=='Bearer '+capture.token)){res.writeHead(403).end();return;}
  const url=new URL(req.url||'/',`http://127.0.0.1:${port}`);
  if(url.pathname.startsWith('/__probe/')){const origin='http://127.0.0.1:'+port;if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.method!=='GET'||req.headers.origin&&req.headers.origin!==origin){res.writeHead(403).end();return;}}
  if(url.pathname==='/__probe/capture-identity'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({kind:'ybh-contact-capture-fixture/v1',synthetic:true,id:fixtureId,surface:'office-built-ui',scenarioProtocol:'contact-room/v1',rooms:contactFixtureRoomIds,...(capture?{captureMode:mobileCycles?'mobile-cycles/v1':'office-camera/v1',state:'memory',database:false,modelCalls:0,...(mobileCycles?{cycleRooms:['reading','executing','searching','testing','lounge','editing','production','meeting','quota']}:{cameraScenarios})}:{} )}));return;}
  if(url.pathname==='/__probe/scenario'){
    const action=url.searchParams.get('name');
    if(capture&&(!action||(mobileCycles?action!=='contact-room':!cameraScenarios.includes(action)))){res.writeHead(400).end('{"error":"Unknown camera scenario"}');return;}
    if(action==='reset')state=initial();
    else if(action==='contact-room'){
      const room=url.searchParams.get('room');if(!room||!contactFixtureRoomIds.includes(room)||mobileCycles&&!['reading','executing','searching','testing','lounge','editing','production','meeting','quota'].includes(room)){res.writeHead(400,{'Content-Type':'application/json'}).end('{"error":"Unknown synthetic contact room"}');return;}
      state.observer.status='watching';delete state.observer.error;
      const activity=(['reading','editing','input','planning','searching','executing'].includes(room)?room:'executing') as Session['activity'];
      state.sessions=Array.from({length:room==='executing'?6:4},(_,i)=>({...make('contact-'+i,activity),...(['testing','review','production'].includes(room)?{stage:{stage:room as 'testing'|'review'|'production',source:'command' as const,occurredAt:now()}}:{})}));
      // Lounge/quota/meeting are presentation fixtures only; real classification
      // never infers these destinations from record silence.
      if(['lounge','quota','meeting'].includes(room))state.sessions=state.sessions.map(s=>({...s,activity:room as Session['activity']}));
    }
    else if(action==='contact-gap')state.sessions=state.sessions.map(s=>({...s,activeTools:{}}));
    else if(action==='contact-offline'){state.observer.status='error';state.observer.error='격리 검증용 관측 끊김';}
    else if(action==='contact-move')state.sessions=state.sessions.map((s,i)=>i? s:{...s,activity:'reading',stage:undefined,activeTools:{read:'reading'}});
    else if(action==='reverse')state.sessions.reverse();
    else if(action==='empty')state.sessions=[];
    else if(action==='overflow')state.sessions.push(make('fixture-overflow'));
    else if(action==='move')state.sessions[0]={...state.sessions[0],activity:'editing',activeTools:{editing:'editing'}};
    else if(action==='development')state.sessions=ids.map(id=>make(id,'editing'));
    else if(action==='server')state.sessions=ids.map(id=>make(id,'executing'));
    else if(action==='server-six')state.sessions=Array.from({length:6},(_,i)=>make('server-'+i,'executing'));
    else if(action==='server-overflow')state.sessions=Array.from({length:9},(_,i)=>make('server-'+i,'executing'));
    else if(action==='verification')state.sessions=[...Array.from({length:6},(_,i)=>make('server-'+i,'executing')),...(['testing','review'] as const).flatMap(stage=>Array.from({length:2},(_,i)=>({...make(stage+'-'+i,'executing'),stage:{stage,source:'command' as const,occurredAt:now()}})))];
    else if(action==='connected-floor')state.sessions=[...(['reading','editing','planning','searching','input'] as const).flatMap(activity=>Array.from({length:2},(_,i)=>make(activity+'-'+i,activity))),...Array.from({length:6},(_,i)=>make('server-'+i,'executing')),...(['testing','review','production'] as const).map(stage=>({...make(stage+'-0','executing'),stage:{stage,source:'command' as const,occurredAt:now()}}))];
    else if(action==='neutral')state.sessions=ids.map(id=>make(id,'neutral'));
    else if(action==='floor-24')state.sessions=Array.from({length:24},(_,i)=>make('floor-'+i,(['reading','editing','input','planning','searching','executing'] as const)[Math.floor(i/4)]));
    else if(action==='floor-12')state.sessions=Array.from({length:12},(_,i)=>make('floor-'+i,(['reading','editing','input','planning','searching','executing'] as const)[i%6]));
    else if(action==='floor-1')state.sessions=[make(ids[0])];
    else if(action==='floor-6')state.sessions=Array.from({length:6},(_,i)=>make('floor-'+i,(['reading','editing','input','planning','searching','executing'] as const)[i]));
    else if(action==='processing-all')state.sessions=state.sessions.map(s=>({...s,activeTools:{}}));
    else if(action==='processing')state.sessions[0]={...state.sessions[0],activeTools:{}};
    else if(action==='returned')state.sessions[0]={...state.sessions[0],phase:'returned',activeTools:{}};
    else if(action==='other-project')state.sessions[1]={...state.sessions[1],projectId:'other'};
    state.lastSeq++;state.observer.lastPollAt=now();broadcast();
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ids,state:state.sessions.map(s=>({id:s.id,activity:s.activity,phase:s.phase}))}));return;
  }
  if(!handler){res.writeHead(503).end();return;}await handler(req,res);
});
try{await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
port=(server.address() as AddressInfo).port;if(capture&&[4310,4311].includes(port))throw Error('Reserved capture port');handler=createRequestHandler({port,distRoot,snapshot:()=>state,after:()=>[],clients});
}catch{let failed=false;cleanup.clientsClosed=true;for(const client of clients){try{client.end();}catch{failed=true;cleanup.clientsClosed=false;}try{client.destroy();}catch{failed=true;cleanup.clientsClosed=false;}}
cleanup.listenerClosed=!server.listening;if(server.listening){const stopped=new Promise<boolean>(resolve=>{try{server.close(error=>resolve(!error));}catch{resolve(false);}});try{server.closeAllConnections();}catch{failed=true;}cleanup.listenerClosed=await Promise.race([stopped,new Promise<boolean>(resolve=>{const timer=setTimeout(()=>resolve(false),3000);timer.unref();})]);}
throw Object.assign(Error('Owned library fixture startup refused'),{fixtureCleanup:{...cleanup},cleanupConfirmed:!failed&&cleanup.clientsClosed&&cleanup.listenerClosed});}
let closing:Promise<void>|undefined;const close=()=>closing??=(async()=>{
 let failed=false;cleanup.clientsClosed=true;for(const client of clients){try{client.end();}catch{failed=true;cleanup.clientsClosed=false;}try{client.destroy();}catch{failed=true;cleanup.clientsClosed=false;}}clients.clear();
 const stopped=new Promise<boolean>(resolve=>{if(!server.listening){resolve(true);return;}try{server.close(error=>resolve(!error));}catch{resolve(false);}});
 try{server.closeAllConnections();}catch{failed=true;}
 cleanup.listenerClosed=await Promise.race([stopped,new Promise<boolean>(resolve=>{const timer=setTimeout(()=>resolve(false),3000);timer.unref();})]);if(failed||!cleanup.listenerClosed)throw Error('Library fixture cleanup unconfirmed');
})();
return {id:fixtureId,base:'http://127.0.0.1:'+port,port,rooms:[...contactFixtureRoomIds],snapshot:()=>structuredClone(state),close,...(capture?{capture}:{} )};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const fixture=await createLibraryRuntimeFixture({port:Number(process.env.OFFICE_PORT||4316),distRoot:process.env.OFFICE_DIST_ROOT});
 console.log(JSON.stringify({synthetic:true,id:fixture.id,base:fixture.base,rooms:fixture.rooms,metadataFileWritten:false}));
 process.on('SIGINT',()=>void fixture.close());process.on('SIGTERM',()=>void fixture.close());
}
