import type { IncomingMessage,ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import type { Observation,Snapshot } from '../shared/contracts.ts';
import { BoardError } from './board.ts';
export type RequestHandlerOptions={port:number;distRoot:string;vite?:ViteDevServer;snapshot:()=>Snapshot;after:(seq:number)=>(Observation&{seq:number})[];clients:Set<ServerResponse>;editBoard?:(input:unknown)=>unknown};

export function createBroadcast(snapshot:()=>Snapshot,clients:Set<ServerResponse>){let last='';
  return ()=>{try{
    const current=snapshot();const signature=JSON.stringify([current.lastSeq,current.board?.revision,current.sessions.map(s=>[s.id,s.title,s.lastEventAt]),current.observer.work,current.observer.status,current.observer.error,current.observer.parseErrors,Math.floor(Date.now()/15000)]);if(signature===last)return;last=signature;const body=JSON.stringify(current);for(const res of clients){if(res.writableLength>1024*1024){res.destroy();clients.delete(res);continue;}res.write(`id: ${current.lastSeq}\nevent: snapshot\ndata: ${body}\n\n`);}
  }catch(error){console.error('[office] broadcast failed',error);}};
}

export function createRequestHandler({port,distRoot,vite,snapshot,after,clients,editBoard}:RequestHandlerOptions){
  return async(req:IncomingMessage,res:ServerResponse)=>{try{
    // Set before any check so every response, refusals included, forbids framing (clickjacking on the board's edit and delete buttons).
    res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");
    const hosts=[`127.0.0.1:${port}`,`localhost:${port}`];if(!hosts.includes(req.headers.host||'')){res.writeHead(403).end('Forbidden host');return;}
    const origin=req.headers.origin;if(origin&&!hosts.some(h=>origin===`http://${h}`)){res.writeHead(403).end('Forbidden origin');return;}
    const url=new URL(req.url||'/',`http://127.0.0.1:${port}`);res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    if(url.pathname==='/api/board'&&req.method==='POST'&&editBoard){
      if(!origin||req.headers['x-office-intent']!=='manual'||!String(req.headers['content-type']).startsWith('application/json')){res.writeHead(403).end('Local manual edits only');return;}
      let size=0;const chunks:Buffer[]=[];for await(const chunk of req){size+=chunk.length;if(size>65536){res.writeHead(413).end('Request too large');return;}chunks.push(chunk);}
      try{let input:unknown;try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new BoardError('JSON 입력을 확인해 주세요.');}
        const board=editBoard(input);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(board));
      }catch(e){if(e instanceof BoardError){res.writeHead(e.status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify({error:e.message}));}else throw e;}return;
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    if(url.pathname==='/api/snapshot'){const body=JSON.stringify(snapshot());res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(body);return;}
    if(url.pathname==='/api/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
      const current=snapshot();const cursor=Number(req.headers['last-event-id']||url.searchParams.get('after')||0);
      // Reconnect always receives authoritative state, never animation instructions or task starts.
      if(Number.isSafeInteger(cursor)&&cursor>=0){for(const event of after(cursor))res.write(`event: observation\ndata: ${JSON.stringify(event)}\n\n`);}
      res.write(`id: ${current.lastSeq}\nevent: snapshot\ndata: ${JSON.stringify(current)}\n\n`);
      // Register only after the initial writes succeeded, so a failed stream leaves no client or heartbeat behind.
      clients.add(res);const heartbeat=setInterval(()=>res.write(': observer alive\n\n'),15000);req.on('close',()=>{clearInterval(heartbeat);clients.delete(res);});return;
    }
    if(url.pathname.startsWith('/api/')){res.writeHead(404).end();return;}
    if(vite){vite.middlewares(req,res,()=>res.writeHead(404).end());return;}
    const publicRoot=distRoot;const target=path.resolve(publicRoot,'.'+decodeURIComponent(url.pathname));if(!target.startsWith(publicRoot+path.sep)&&target!==publicRoot){res.writeHead(403).end();return;}
    const ext=path.extname(target);const file=ext?target:path.join(publicRoot,'index.html');const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
    try{const content=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(content);}catch{res.writeHead(404).end('Not found');}
  }catch(error){
    console.error('[office] request failed',error);
    // Once headers are out a status can no longer be sent; drop the connection instead of throwing again.
    if(res.headersSent){clients.delete(res);res.destroy();return;}
    res.writeHead(500).end('Local observer error');
  }};
}
