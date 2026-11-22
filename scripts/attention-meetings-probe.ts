import path from 'node:path';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import {channel} from 'node:diagnostics_channel';
import {createMobileRuntimeFixture} from './mobile-runtime-probe.ts';

const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export async function createAttentionMeetingsFixture(options:{id:string;caseName:'attention'|'meetings';stateRoot:string;distRoot:string;executionRoot?:string}){
 if(!uuid(options.id)||!['attention','meetings'].includes(options.caseName)||options.caseName==='meetings'!==!!options.executionRoot)throw Error('Owned attention/meetings fixture refused');
 const fixture=await createMobileRuntimeFixture({capture:true,captureId:options.id,stateRoot:options.stateRoot,distRoot:options.distRoot,port:0,...(options.executionRoot?{executionRoot:options.executionRoot,executionMode:'synthetic-linked-v1'}:{})});
 const counts={snapshot:0,events:0,meetingsGet:0,meetingsPost:0,scenario:0,other:0},statuses:{status:number;count:number}[]=[];let observed=0,overflow=false;
 const finished=({request,response}:any)=>{try{if(request?.socket?.localPort!==fixture.port)return;if(++observed>10000){overflow=true;return;}const p=String(request.url??'').split('?')[0],key=p==='/api/snapshot'?'snapshot':p==='/api/events'?'events':p==='/api/meetings'?(request.method==='GET'?'meetingsGet':'meetingsPost'):p==='/__mobile/scenario'?'scenario':'other';counts[key]++;const status=response.statusCode;let row=statuses.find(r=>r.status===status);if(!row){if(statuses.length>=16){overflow=true;return;}row={status,count:0};statuses.push(row);}row.count++;}catch{overflow=true;}};
 const subscription=channel('http.server.response.finish');subscription.subscribe(finished);
 let closing:Promise<any>|undefined;
 const close=()=>closing??=(async()=>{let factoryClosed=false,listenerClosed=false;try{await fixture.close();factoryClosed=true;}catch{}finally{subscription.unsubscribe(finished);}try{listenerClosed=await new Promise<boolean>(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port:fixture.port});let done=false;const end=(v:boolean)=>{if(done)return;done=true;socket.destroy();resolve(v);};socket.setTimeout(1000,()=>end(false));socket.once('connect',()=>end(false));socket.once('error',(e:NodeJS.ErrnoException)=>end(e.code==='ECONNREFUSED'));});}catch{}return {caseName:options.caseName,factoryClosed,listenerClosed,counts:{...counts},statuses,observed,overflow,scope:'Own fixture finish events only; factory close encapsulates Store/SSE/execution; no individual Store introspection'};})();
 return Object.freeze({base:fixture.base,token:fixture.capture!.token,id:options.id,close});
}

/** Import creates no DB, listener, Git checkout or child. */
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 void(async()=>{
  const nonce=process.env.OFFICE_AM_NONCE,id=process.env.OFFICE_AM_ID!,caseName=process.env.OFFICE_AM_CASE as 'attention'|'meetings';
  if(process.argv.length!==3||process.argv[2]!=='--capture-owned'||!process.send||!process.connected||!/^[a-f0-9]{64}$/.test(nonce??'')||!uuid(id))throw Error('Owned IPC required');
  let lost=false,starting=true,fixture:Awaited<ReturnType<typeof createAttentionMeetingsFixture>>|undefined,ending:Promise<void>|undefined;
  const finish=()=>{if(starting)return Promise.resolve();return ending??=(async()=>{const proof=fixture?await fixture.close():null;try{if(process.connected)await new Promise<void>(resolve=>{process.send!({type:'attention-meetings-closed',nonce,id,closed:proof?.factoryClosed===true&&proof?.listenerClosed===true,proof},()=>resolve());});}finally{if(process.connected)process.disconnect();}})();};
  const stop=()=>{lost=true;void finish();};process.on('message',(v:any)=>{if(v?.type==='stop'&&v.nonce===nonce)stop();});process.once('disconnect',stop);process.once('SIGTERM',stop);process.once('SIGINT',stop);
  try{fixture=await createAttentionMeetingsFixture({id,caseName,stateRoot:process.env.OFFICE_AM_STATE!,distRoot:process.env.OFFICE_AM_DIST!,executionRoot:process.env.OFFICE_AM_EXECUTION});}finally{starting=false;}
  if(lost||!process.connected){await finish();return;}
  try{await new Promise<void>((resolve,reject)=>process.send!({type:'attention-meetings-ready',nonce,id,base:fixture!.base,token:fixture!.token},error=>error?reject(error):resolve()));}catch{lost=true;await finish();throw Error('Owned ready unavailable');}
  if(lost||!process.connected)await finish();
 })().catch(()=>{console.error('{"error":"attention-meetings-startup-failed"}');process.exitCode=1;});
}
