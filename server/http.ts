import {HistoryChangedError} from "./history.ts";
import {createDevStaticGuard,unaliasedStaticPath} from './dev-static-boundary.ts';
import {staticRequestPath} from '../shared/static-request-boundary.mjs';
import type {HistoryWorkbench} from "./history-workbench.ts";
import {Publication,SnapshotPublisher,eventFrame} from './snapshot-publisher.ts';
import {getSseClient} from './sse-client.ts';
import {isUtf8} from 'node:buffer';
import {snapshotObservationBoundary,publicObservation} from '../shared/observation-boundary.mjs';
import type {Directory} from '../shared/directory.ts';
import type { IncomingMessage,ServerResponse } from 'node:http';
import { readFile,stat } from 'node:fs/promises';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import type { Observation,Snapshot } from '../shared/contracts.ts';
import type {HistoryPage} from '../shared/history.ts';
import type {GitHubObservation} from '../shared/github.ts';
import { BoardError } from './board.ts';
import type {MeetingManager} from './meetings.ts';
import type {ExecutionManager} from './execution.ts';
import type {TaskEvidenceManager} from './task-evidence.ts';
type ExecutionHttp=Pick<ExecutionManager,'view'|'mutate'|'result'>&Partial<Pick<ExecutionManager,'preview'>>;
export type RequestHandlerOptions={historyCacheCheck?:(input:unknown)=>unknown;historyDaily?:(input:unknown)=>unknown;usageLedger?:(input:unknown)=>unknown;historyWorkbench?:Pick<HistoryWorkbench,"search"|"replay"|"retention">;port:number;distRoot:string;vite?:ViteDevServer;snapshot:()=>Snapshot;after:(seq:number)=>(Observation&{seq:number})[];clients:Set<ServerResponse>;editBoard?:(input:unknown)=>unknown;editDirectory?:(input:unknown)=>unknown;directory?:()=>Directory;execution?:ExecutionHttp;meetings?:Pick<MeetingManager,'view'|'mutate'|'preview'|'result'>;taskEvidence?:Pick<TaskEvidenceManager,'report'|'mutate'>&Partial<Pick<TaskEvidenceManager,'fileLines'>>;validateBoard?:(input:unknown)=>Promise<void>;history?:(params:URLSearchParams)=>HistoryPage;github?:(taskId:string,force:boolean)=>Promise<GitHubObservation>};
// Each subscription starts with a fresh full baseline, independent of Last-Event-ID.
const streamBases=new WeakMap<ServerResponse,Publication>();
const publishers=new WeakMap<Set<ServerResponse>,SnapshotPublisher>();
function publisher(clients:Set<ServerResponse>) {
  let result=publishers.get(clients);
  if (!result) {result=new SnapshotPublisher();publishers.set(clients,result);}
  return result;
}

export function createBroadcast(snapshot:()=>Snapshot,clients:Set<ServerResponse>){let last='';
  return (force=false)=>{if(!clients.size)return;try{
    // Projection recovery can change phase/tools without inserting an event.
    const current=snapshotObservationBoundary(snapshot());const signature=JSON.stringify([current.historyVersion,current.lastSeq,current.board?.revision,current.directory?.generation,current.directory?.revision,current.sessions,current.observer.work,[current.observer.hooks?.status,current.observer.hooks?.accepted,current.observer.hooks?.rejected,current.observer.hooks?.pending,current.observer.hooks?.error,current.observer.hooks?.inputAdapter?.lastInput],current.observer.status,current.observer.error,current.observer.parseErrors,Math.floor(Date.now()/15000)]);if(signature===last&&!force)return;
    let publication:Publication|undefined, legacyFrame:string|undefined;
    for(const res of clients){try{
      const writer=getSseClient(res,()=>clients.delete(res));
      if (streamBases.has(res)) {
        const target=publication??=publisher(clients).capture(current);
        writer.snapshot(()=>{
          const frame=target.frameAfter(streamBases.get(res));
          streamBases.set(res,target);
          return frame;
        });
      } else {
        writer.snapshot(legacyFrame??=eventFrame(current.lastSeq,'snapshot',current));
      }
    }
      catch{clients.delete(res);try{res.destroy();}catch{/* A failed client cannot interrupt the others. */}console.error('[office] event stream write failed');}}
    last=signature;
  }catch(error){console.error('[office] broadcast failed');}};
}

export const BOARD_BODY_LIMIT=64*1024;
const JSON_HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
// No prefix match, alternate charset, duplicate parameter, joined field value,
// control byte or duplicate Content-Type may select the manual JSON contract.
export function manualJsonMediaType(value:unknown):boolean {
  return typeof value==='string'&&value.length<=128&&!/[^\t\x20-\x7e]/.test(value)&&/^[ \t]*application\/json(?:[ \t]*;[ \t]*charset[ \t]*=[ \t]*(?:utf-8|"utf-8"))?[ \t]*$/i.test(value);
}
function manualJsonRequest(req:IncomingMessage):boolean {
  let fields=0;for(let i=0;i<req.rawHeaders.length;i+=2)if(req.rawHeaders[i].toLowerCase()==='content-type')fields++;
  return fields===1&&manualJsonMediaType(req.headers['content-type']);
}
// Preserve strict JSON bytes before a manual ID/text can reach validation or mutation.
function parseManualJson(body:Buffer):unknown{
  try{if(!isUtf8(body))throw Error('Invalid JSON encoding');return JSON.parse(body.toString('utf8'));}
  catch{throw new BoardError('JSON 입력을 확인해 주세요.');}
}
const boardMessages={
  host:'허용된 로컬 주소에서만 수정할 수 있습니다. 127.0.0.1 또는 localhost로 접속해 주세요.',
  origin:'다른 사이트에서 보낸 변경은 받을 수 없습니다. 로컬 화면에서 다시 시도해 주세요.',
  manual:'로컬 화면에서 직접 보낸 수정만 받을 수 있습니다.',
  tooLarge:'입력이 너무 큽니다. 메모나 목록을 줄여 다시 저장해 주세요.',
  failed:'저장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
};
// Cannot throw, so even the host and origin refusals that run before URL parsing know to answer /api/board in JSON.
const isBoardPath=(raw:string|undefined)=>{try{return new URL(raw||'/','http://127.0.0.1').pathname==='/api/board'||new URL(raw||'/','http://127.0.0.1').pathname==='/api/directory';}catch{return false;}};
const sendJson=(res:ServerResponse,status:number,body:unknown,headers:Record<string,string>={})=>{res.writeHead(status,{...JSON_HEADERS,...headers}).end(JSON.stringify(body));};
// Resolves with the body, or with undefined as soon as it exceeds the limit; the request is then paused with the rest unread.
function readBody(req:IncomingMessage,limit:number):Promise<Buffer|undefined>{
  return new Promise((resolve,reject)=>{
    const chunks:Buffer[]=[];let size=0;
    const done=()=>{req.off('data',onData);req.off('end',onEnd);req.off('error',onError);req.off('close',onClose);};
    const onData=(chunk:Buffer)=>{size+=chunk.length;if(size>limit){done();req.pause();resolve(undefined);return;}chunks.push(chunk);};
    const onEnd=()=>{done();resolve(Buffer.concat(chunks));};
    const onError=(error:Error)=>{done();reject(error);};
    const onClose=()=>{done();reject(new Error('Request closed before its body ended'));};
    req.on('data',onData);req.on('end',onEnd);req.on('error',onError);req.on('close',onClose);
  });
}
// How much unread body a 413 still drains, and for how long, before the socket is closed regardless.
const DRAIN_LIMIT=8*1024*1024,DRAIN_MS=5000;
// Destroying the request (what breaking out of the read loop did) resets the socket before the 413 is flushed, so the client never saw it.
// Instead the whole reply goes out first, marked complete by Content-Length with Connection: close, and only then is the rest of the body drained.
// The response ends (and the socket closes) after the drain: closing while the client is still uploading resets the connection and can discard the reply.
function rejectTooLarge(req:IncomingMessage,res:ServerResponse){
  const payload=JSON.stringify({error:boardMessages.tooLarge});
  res.writeHead(413,{...JSON_HEADERS,'Content-Length':String(Buffer.byteLength(payload)),Connection:'close'});res.write(payload);
  let drained=0,finished=false;
  const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);req.off('data',count);req.off('end',finish);req.off('error',finish);req.off('close',finish);res.end();};
  const count=(chunk:Buffer)=>{drained+=chunk.length;if(drained>DRAIN_LIMIT)finish();};
  const timer=setTimeout(finish,DRAIN_MS);timer.unref();
  req.on('data',count);req.on('end',finish);req.on('error',finish);req.on('close',finish);req.resume();
}

// Static files: weak ETag from size+mtime; only content-hashed bundles are immutable (same pattern as scripts/remote-gateway.mjs).
const STATIC_TYPES:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.webmanifest':'application/manifest+json; charset=utf-8','.json':'application/json; charset=utf-8','.ico':'image/x-icon','.woff2':'font/woff2','.map':'application/json; charset=utf-8'};
const HASHED_ASSET=/\/assets\/[^/]+-[\w-]{8,}\./;
export function etagMatches(header:string|string[]|undefined,etag:string){const list=Array.isArray(header)?header.join(','):header;if(!list)return false;const weak=(v:string)=>v.trim().replace(/^W\//,'');return list.trim()==='*'||list.split(',').some(v=>weak(v)===weak(etag));}
export function createRequestHandler({historyCacheCheck,historyDaily,usageLedger,port,distRoot,vite,snapshot,after,clients,editBoard,execution,meetings,editDirectory,directory,validateBoard,github,history,historyWorkbench,taskEvidence}:RequestHandlerOptions){
  const devGuard=vite?createDevStaticGuard(vite.config.root,vite.config.publicDir,vite.config.resolve.alias):undefined;
  return async(req:IncomingMessage,res:ServerResponse)=>{
    // /api/board errors (refusals, body, validation, unexpected failures) are JSON so the board page can show the message; other paths keep their plain replies.
    const boardRequest=isBoardPath(req.url),executionRequest=req.url?.split('?')[0]==='/api/execution',meetingRequest=req.url?.split('?')[0]==='/api/meetings',evidenceRequest=req.url?.split('?')[0]==='/api/task-evidence';
    const refuse=(status:number,text:string,message:string)=>{if(boardRequest||executionRequest||meetingRequest||evidenceRequest)sendJson(res,status,{error:message});else res.writeHead(status).end(text);};
    try{
    // Set before any check so every response, refusals included, forbids framing (clickjacking on the board's edit and delete buttons), MIME sniffing and referrers.
    res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    const hosts=[`127.0.0.1:${port}`,`localhost:${port}`];if(!hosts.includes(req.headers.host||'')){refuse(403,'Forbidden host',boardMessages.host);return;}
    const origin=req.headers.origin;if(origin&&!hosts.some(h=>origin===`http://${h}`)){refuse(403,'Forbidden origin',boardMessages.origin);return;}
    const url=new URL(req.url||'/',`http://127.0.0.1:${port}`);
    if(['/api/history/cache-check','/api/history/daily'].includes(url.pathname)){
      const handle=url.pathname==='/api/history/cache-check'?historyCacheCheck:historyDaily;
      if(!handle){sendJson(res,404,{error:'이 연결에서는 선택 캐시/일별 집계를 지원하지 않습니다.'});return;}
      if(req.method!=='POST'){sendJson(res,405,{error:'로컬 화면의 명시적 POST만 지원합니다.'},{Allow:'POST'});return;}
      if(!origin||req.headers['x-office-intent']!=='manual'||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
      const body=await readBody(req,url.pathname==='/api/history/cache-check'?262144:8192);if(!body){rejectTooLarge(req,res);return;}
      try{sendJson(res,200,handle(parseManualJson(body)));}catch(error){sendJson(res,error instanceof BoardError?error.status:400,{error:error instanceof BoardError?error.message:'보관 범위·버전·형식을 확인하지 못했습니다.'});}return;
    }
    if(url.pathname==='/api/usage-ledger'&&usageLedger){
      if(req.method!=='POST'){sendJson(res,405,{error:'명시적 로컬 POST 조회만 지원합니다.'},{Allow:'POST'});return;}
      if(!origin||req.headers['x-office-intent']!=='manual'||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
      const body=await readBody(req,8192);if(!body){rejectTooLarge(req,res);return;}
      try{sendJson(res,200,usageLedger(parseManualJson(body)));}catch(e){sendJson(res,400,{error:e instanceof BoardError?e.message:'기간·요율·프로젝트 범위를 확인해 주세요.'});}return;
    }
    if(["/api/source-search","/api/history/replay","/api/history/retention"].includes(url.pathname)){
      if(!historyWorkbench){sendJson(res,404,{error:"이 연결에서는 로컬 이력 작업대를 사용할 수 없습니다."});return;}
      if(req.method!=="POST"){sendJson(res,405,{error:"로컬 화면의 명시적 POST만 지원합니다."},{Allow:"POST"});return;}
      if(!origin||req.headers["x-office-intent"]!=="manual"||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
      const body=await readBody(req,url.pathname==="/api/history/retention"?262144:16384);if(!body){rejectTooLarge(req,res);return;}
      try{const input=parseManualJson(body);const value=url.pathname==="/api/source-search"?await historyWorkbench.search(input):url.pathname==="/api/history/replay"?historyWorkbench.replay(input):historyWorkbench.retention(input);sendJson(res,200,value);}
      catch(error){sendJson(res,error instanceof BoardError?error.status:400,{error:error instanceof BoardError?error.message:"허용 자료의 범위·형식·버전을 확인하지 못했습니다."});}return;
    }
    if(evidenceRequest&&taskEvidence){
      try{
        if(req.method==='GET'){const taskId=url.searchParams.get('taskId');if(!taskId)throw new BoardError('작업 ID를 확인해 주세요.');sendJson(res,200,await taskEvidence.report(taskId,false));return;}
        if(req.method==='HEAD'){res.writeHead(200,JSON_HEADERS).end();return;}
        if(req.method!=='POST'){sendJson(res,405,{error:'GET 또는 POST만 지원합니다.'},{Allow:'GET, HEAD, POST'});return;}
        if(!origin||req.headers['x-office-intent']!=='manual'||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
        const body=await readBody(req,32768);if(!body){rejectTooLarge(req,res);return;}
        const input=parseManualJson(body);sendJson(res,200,(input as {type?:unknown}|null)?.type==='file-lines'&&taskEvidence.fileLines?await taskEvidence.fileLines(input):await taskEvidence.mutate(input));return;
      }catch(e){sendJson(res,e instanceof BoardError?e.status:500,{error:e instanceof BoardError?e.message:'파일 근거를 확인하지 못했습니다. 경로나 원문 오류는 표시하지 않습니다.'});return;}
    }
    if(meetingRequest&&meetings){
      try{
        if(req.method==='GET'){const preview=url.searchParams.get('preview'),result=url.searchParams.get('result');sendJson(res,200,preview?await meetings.preview(preview):result?meetings.result(result):meetings.view());return;}
        if(req.method!=='POST'){sendJson(res,405,{error:'GET 또는 POST만 지원합니다.'},{Allow:'GET, POST'});return;}
        if(!origin||req.headers['x-office-intent']!=='manual'||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
        const body=await readBody(req,16384);if(!body){rejectTooLarge(req,res);return;}const input=parseManualJson(body);
        sendJson(res,200,await meetings.mutate(input));return;
      }catch(e){sendJson(res,e instanceof BoardError?e.status:500,{error:e instanceof BoardError?e.message:'회의 상태 확인 실패 · 시작 요청을 자동 재전송하지 않습니다. 목록을 새로고침해 주세요.'});return;}
    }
    if(executionRequest&&execution){
      try{
        if(req.method==='GET'){
          const preview=url.searchParams.get('preview'),result=url.searchParams.get('result');
          if(preview!==null){
            if(!execution.preview)throw new BoardError('이 연결에서는 실행 미리보기를 지원하지 않습니다.',404);
            sendJson(res,200,await execution.preview(preview));return;
          }
          sendJson(res,200,result?execution.result(result):execution.view());return;
        }
        if(req.method!=='POST'){sendJson(res,405,{error:'GET 또는 POST만 지원합니다.'},{Allow:'GET, POST'});return;}
        if(!origin||req.headers['x-office-intent']!=='manual'||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
        const body=await readBody(req,16384);if(!body){rejectTooLarge(req,res);return;}const input=parseManualJson(body);
        sendJson(res,200,await execution.mutate(input));return;
      }catch(e){sendJson(res,e instanceof BoardError?e.status:500,{error:e instanceof BoardError?e.message:'실행 상태를 처리하지 못했습니다. 같은 시작 요청을 다시 만들지 말고 상태를 새로고침해 주세요.'});return;}
    }
    const edit=url.pathname==='/api/board'?editBoard:url.pathname==='/api/directory'?editDirectory:undefined;
    if(boardRequest&&req.method==='POST'&&edit){
      if(!origin||req.headers['x-office-intent']!=='manual'||!manualJsonRequest(req)){sendJson(res,403,{error:boardMessages.manual});return;}
      const body=await readBody(req,BOARD_BODY_LIMIT);
      if(!body){rejectTooLarge(req,res);return;}
      try{const input=parseManualJson(body);
        if(url.pathname==='/api/board')await validateBoard?.(input);sendJson(res,200,edit(input));
      }catch(e){if(e instanceof BoardError){sendJson(res,e.status,{error:e.message});}else throw e;}return;
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    if(url.pathname==='/api/github'&&github){
      if(req.method==='HEAD'){res.writeHead(200,JSON_HEADERS).end();return;}
      const taskId=url.searchParams.get('taskId');if(!taskId||taskId.length>300){sendJson(res,400,{error:'작업 ID를 확인해 주세요.'});return;}
      try{sendJson(res,200,await github(taskId,url.searchParams.get('refresh')==='1'));}catch(e){sendJson(res,e instanceof BoardError?e.status:500,{error:e instanceof BoardError?e.message:'GitHub 관측 결과를 읽지 못했습니다.'});}return;
    }
    if(url.pathname==='/api/history'&&history){
      if(req.method==='HEAD'){res.writeHead(200,JSON_HEADERS).end();return;}
      try{sendJson(res,200,history(url.searchParams));}catch(e){sendJson(res,e instanceof BoardError?e.status:500,{error:e instanceof BoardError?e.message:'과거 활동을 읽지 못했습니다.',...(e instanceof HistoryChangedError?{code:e.code}:{})});}return;
    }
    if(url.pathname==='/api/directory'&&directory){if(req.method==='HEAD'){res.writeHead(200,JSON_HEADERS).end();return;}sendJson(res,200,directory());return;}
    if(url.pathname==='/api/snapshot'){const body=JSON.stringify(snapshotObservationBoundary(snapshot()));res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(body);return;}
    if(url.pathname==='/api/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
      // HEAD describes the stream; it must not create a live subscription or timer.
      if(req.method==='HEAD'){res.end();return;}
      const current=snapshotObservationBoundary(snapshot());const cursor=Number(req.headers['last-event-id']||url.searchParams.get('after')||0);
      // Replay is lazy and ordered before the initial authoritative snapshot.
      const replay=Number.isSafeInteger(cursor)&&cursor>=0?after(cursor):[];
      if(replay.length>1000){res.destroy();return;}
      const baseline=url.searchParams.get('delta')==='1'?publisher(clients).capture(current):undefined;
      if (baseline) streamBases.set(res,baseline);
      function* initial(){let replayed=0;for(const event of replay){if(++replayed>1000)throw Error('SSE replay bound');yield 'event: observation\ndata: '+JSON.stringify(publicObservation(event))+'\n\n';}yield baseline?baseline.frameAfter():'id: '+current.lastSeq+'\nevent: snapshot\ndata: '+JSON.stringify(current)+'\n\n';}
      const client=getSseClient(res,()=>clients.delete(res));client.start(initial());
      if(!client.closed)clients.add(res);return;
    }
    if(url.pathname.startsWith('/api/')){refuse(404,'','이 주소는 보드 변경 요청만 받습니다.');return;}
    if(staticRequestPath(req.url)===null){res.writeHead(403,{'Cache-Control':'no-store'}).end();return;}
    if(vite){if(!await devGuard!(req.url!)){res.writeHead(403,{'Cache-Control':'no-store'}).end();return;}vite.middlewares(req,res,()=>res.writeHead(404).end());return;}
    const publicRoot=path.resolve(distRoot);const target=path.resolve(publicRoot,'.'+decodeURIComponent(url.pathname));if(!target.startsWith(publicRoot+path.sep)&&target!==publicRoot){res.writeHead(403).end();return;}
    const ext=path.extname(target);const file=ext?target:path.join(publicRoot,'index.html');
    try{if(!await unaliasedStaticPath(publicRoot,file)){res.writeHead(403,{'Cache-Control':'no-store'}).end();return;}const info=await stat(file);if(!info.isFile()){res.writeHead(404).end('Not found');return;}
      const etag=`W/"${info.size}-${Math.trunc(info.mtimeMs)}"`,headers={'Content-Type':STATIC_TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':file===target&&HASHED_ASSET.test(url.pathname)?'public, max-age=31536000, immutable':'no-cache',ETag:etag};
      if(etagMatches(req.headers['if-none-match'],etag)){res.writeHead(304,headers).end();return;}
      const content=await readFile(file);res.writeHead(200,headers);res.end(content);}catch{res.writeHead(404).end('Not found');}
  }catch(error){
    console.error('[office] request failed');
    // Once headers are out a status can no longer be sent; drop the connection instead of throwing again.
    if(res.headersSent){clients.delete(res);res.destroy();return;}
    refuse(500,'Local observer error',boardMessages.failed);
  }};
}
