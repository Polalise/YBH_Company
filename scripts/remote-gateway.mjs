import {isUtf8} from 'node:buffer';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {staticRequestPath} from '../shared/static-request-boundary.mjs';
import {memoryDirectoryFor} from '../shared/memory-read.ts';
// Loopback-only, read-only bandwidth adapter. Authentication remains at ngrok.
import http from 'node:http';
import {createHash} from 'node:crypto';
import {createBrotliCompress,createGzip,brotliCompressSync,gzipSync,constants} from 'node:zlib';
import {pathToFileURL} from 'node:url';

const limit=16*1024*1024;
// Decode snapshot JSON only after byte validation; replacement characters must not invent IDs.
function parseSnapshot(body){
  if(!isUtf8(body))throw Error('Unsupported snapshot encoding');
  const snapshot=snapshotObservationBoundary(JSON.parse(body.toString('utf8')));
  if(snapshot.directory)snapshot.directory=memoryDirectoryFor(snapshot.directory,{kind:'remote'});
  return snapshot;
}
export function encodingFor(header=''){
  const offered=new Map(header.split(',').map(part=>{const [name,...params]=part.trim().split(';');const q=params.find(p=>p.trim().startsWith('q='));return [name,q?Number(q.trim().slice(2)):1];}));
  return offered.get('br')>0?'br':offered.get('gzip')>0?'gzip':undefined;
}
const brOptions={params:{[constants.BROTLI_PARAM_QUALITY]:4,[constants.BROTLI_PARAM_LGWIN]:24}};
export function compressor(encoding){return encoding==='br'?createBrotliCompress(brOptions):createGzip({level:6});}
export function flushStream(stream,encoding){return new Promise((resolve,reject)=>stream.flush(encoding==='br'?constants.BROTLI_OPERATION_FLUSH:constants.Z_SYNC_FLUSH,error=>error?reject(error):resolve()));}
export function createRemoteGateway({upstreamPort=4310,intervalMs=15000,upstreamTimeoutMs=8000,onStream=()=>{}}={}){
  const active=new Set();
  const server=http.createServer(async(req,res)=>{
    let controller=new AbortController();
    const cancel=()=>controller.abort();res.on('close',cancel);
    try{
      const port=server.address().port;
      if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host)||!req.url?.startsWith('/')||req.url.startsWith('//')){res.writeHead(403).end();return;}
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
      const url=new URL(req.url,'http://127.0.0.1');
      if(staticRequestPath(req.url)===null){res.writeHead(403,{'Cache-Control':'no-store'}).end();return;}
      // Local source previews and model review bodies are not remote observation data.
      if(['/api/orca-sessions','/api/meetings','/api/execution','/api/task-evidence','/api/usage-ledger','/api/source-search','/api/history/replay','/api/history/retention','/api/history/cache-check','/api/history/daily'].includes(url.pathname)){res.writeHead(403,{'Cache-Control':'no-store'}).end('Local review only');return;}
      const encoding=encodingFor(req.headers['accept-encoding']);
      const headers={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'",'Referrer-Policy':'no-referrer','Vary':'Accept-Encoding'};
      async function load(route){
        const reply=await fetch(`http://127.0.0.1:${upstreamPort}${route}`,{headers:{'accept-encoding':'identity'},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(upstreamTimeoutMs)]),redirect:'error'});
        if(Number(reply.headers.get('content-length'))>limit){await reply.body?.cancel();throw Error('Upstream response too large');}
        const chunks=[];let size=0;
        for await(const chunk of reply.body??[]){size+=chunk.length;if(size>limit){await reply.body.cancel().catch(()=>{});throw Error('Upstream response too large');}chunks.push(chunk);}
        return {reply,body:Buffer.concat(chunks)};
      }
      if(url.pathname==='/api/events'){
        if(req.method==='HEAD'){res.writeHead(200,{...headers,'Content-Type':'text/event-stream','Cache-Control':'no-store'}).end();return;}
        if(active.size>=4){res.writeHead(503).end('Too many remote viewers');return;}
        let stream,timer,closed=false;
        const close=()=>{if(closed)return;closed=true;clearTimeout(timer);active.delete(close);controller.abort();stream?.destroy();};
        res.on('close',close);active.add(close);
        async function sample(){
          try{
            const {reply,body}=await load('/api/snapshot');
            if(!reply.ok)throw Error('Upstream unavailable');
            const snapshot=parseSnapshot(body);
            if(!Array.isArray(snapshot.sessions)||!Number.isSafeInteger(snapshot.lastSeq))throw Error('Unsupported snapshot');
            if(closed)return;
            if(!res.headersSent){onStream(encoding??'identity');res.writeHead(200,{...headers,'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no',...(encoding?{'Content-Encoding':encoding}:{})});
              if(encoding){stream=compressor(encoding);stream.on('error',()=>res.destroy());stream.pipe(res);}}
            if(res.writableLength>limit||(stream?.writableLength??0)>limit)throw Error('Slow client');
            const frame=`id: ${snapshot.lastSeq}\nevent: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
            (stream??res).write(frame);
            if(stream)await flushStream(stream,encoding);
            if(!closed)timer=setTimeout(sample,intervalMs);
          }catch{close();if(!res.headersSent)res.writeHead(503,{'Cache-Control':'no-store'}).end('Office server unavailable');else res.destroy();}
        }
        void sample();return;
      }
      let {reply,body}=await load(url.pathname+url.search);
      if(url.pathname==='/api/snapshot'){
        // Never forward an upstream snapshot error body (it can contain raw diagnostic data).
        if(!reply.ok)throw Error('Upstream unavailable');
        body=Buffer.from(JSON.stringify(parseSnapshot(body)));
      }
      if(url.pathname==='/api/directory'){
        if(!reply.ok||!isUtf8(body))throw Error('Directory unavailable');
        body=Buffer.from(JSON.stringify(memoryDirectoryFor(JSON.parse(body.toString('utf8')),{kind:'remote'})));
      }
      const type=reply.headers.get('content-type')??'application/octet-stream';
      const api=url.pathname.startsWith('/api/');
      const html=type.includes('text/html');
      const etag='"'+createHash('sha256').update(body).digest('hex')+'"';
      const cache=api||html?'no-store':/\/assets\/[^/]+-[\w-]{8,}\./.test(url.pathname)?'public, max-age=31536000, immutable':'private, max-age=0, must-revalidate';
      const responseHeaders={...headers,'Content-Type':type,'Cache-Control':cache,...(!api&&!html?{ETag:etag}:{})};
      if(reply.ok&&!api&&!html&&req.headers['if-none-match']===etag){res.writeHead(304,responseHeaders).end();return;}
      const compressible=/json|javascript|text\/|svg|xml/.test(type)&&body.length>1024;
      const payload=compressible&&encoding?(encoding==='br'?brotliCompressSync(body,brOptions):gzipSync(body)):body;
      res.writeHead(reply.status,{...responseHeaders,...(compressible&&encoding?{'Content-Encoding':encoding}:{}),'Content-Length':payload.length});
      res.end(req.method==='HEAD'?undefined:payload);
    }catch{if(res.headersSent)res.destroy();else res.writeHead(503,{'Cache-Control':'no-store'}).end('Office server unavailable');}
  });
  server.on('close',()=>{for(const close of active)close();});
  server.stop=()=>{for(const close of active)close();server.closeAllConnections();return new Promise(resolve=>server.close(resolve));};
  return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.OFFICE_REMOTE_PORT||4311),upstreamPort=Number(process.env.OFFICE_UPSTREAM_PORT||4310);
  if(![port,upstreamPort].every(p=>Number.isInteger(p)&&p>=1024&&p<=65535)||port===upstreamPort)throw Error('Invalid remote/upstream port');
  const gateway=createRemoteGateway({upstreamPort,onStream:encoding=>console.log(`Remote SSE connected; encoding=${encoding}`)});
  gateway.listen(port,'127.0.0.1',()=>console.log(`Remote read-only gateway http://127.0.0.1:${port} -> ${upstreamPort}; 15s updates`));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void gateway.stop());
}
