import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.ts';
import { Collector } from './collector.ts';
import type { OfficeConfig } from '../shared/contracts.ts';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const config=JSON.parse(await readFile(path.join(root,'config/projects.json'),'utf8')) as OfficeConfig;
if(!Array.isArray(config.projects)||new Set(config.projects.map(p=>p.id)).size!==config.projects.length||!config.projects.every(p=>/^[a-z0-9_-]+$/.test(p.id)&&path.isAbsolute(p.root))||config.observer.pollMs<250)throw new Error('Invalid project registry');
const port=Number(process.env.OFFICE_PORT||4310);if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid OFFICE_PORT');
const clients=new Set<http.ServerResponse>();const store=new Store(path.join(root,'.office/office.sqlite'));
let collector:Collector;let last='';
function broadcast(){const snapshot=collector.snapshot();const signature=JSON.stringify([snapshot.lastSeq,snapshot.sessions.map(s=>s.id),snapshot.observer.status,snapshot.observer.error,snapshot.observer.parseErrors,Math.floor(Date.now()/15000)]);if(signature===last)return;last=signature;const body=JSON.stringify(snapshot);for(const res of clients){if(res.writableLength>1024*1024){res.destroy();clients.delete(res);continue;}res.write(`id: ${snapshot.lastSeq}\nevent: snapshot\ndata: ${body}\n\n`);}}
collector=new Collector(config,store,broadcast);
const production=process.argv.includes('--production');
const vite=production?undefined:await (await import('vite')).createServer({root,server:{middlewareMode:true},appType:'spa'});
const server=http.createServer(async(req,res)=>{try{
  const hosts=[`127.0.0.1:${port}`,`localhost:${port}`];if(!hosts.includes(req.headers.host||'')){res.writeHead(403).end('Forbidden host');return;}
  const origin=req.headers.origin;if(origin&&!hosts.some(h=>origin===`http://${h}`)){res.writeHead(403).end('Forbidden origin');return;}
  const url=new URL(req.url||'/',`http://127.0.0.1:${port}`);res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  if(url.pathname==='/api/snapshot'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(collector.snapshot()));return;}
  if(url.pathname==='/api/events'){
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
    const snapshot=collector.snapshot();const cursor=Number(req.headers['last-event-id']||url.searchParams.get('after')||0);
    // Reconnect always receives authoritative state, never animation instructions or task starts.
    if(Number.isSafeInteger(cursor)&&cursor>=0){for(const event of store.after(cursor))res.write(`event: observation\ndata: ${JSON.stringify(event)}\n\n`);}
    res.write(`id: ${snapshot.lastSeq}\nevent: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);clients.add(res);const heartbeat=setInterval(()=>res.write(': observer alive\n\n'),15000);req.on('close',()=>{clearInterval(heartbeat);clients.delete(res);});return;
  }
  if(url.pathname.startsWith('/api/')){res.writeHead(404).end();return;}
  if(vite){vite.middlewares(req,res,()=>res.writeHead(404).end());return;}
  const publicRoot=path.join(root,'dist');const target=path.resolve(publicRoot,'.'+decodeURIComponent(url.pathname));if(!target.startsWith(publicRoot+path.sep)&&target!==publicRoot){res.writeHead(403).end();return;}
  const ext=path.extname(target);const file=ext?target:path.join(publicRoot,'index.html');const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
  try{const content=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(content);}catch{res.writeHead(404).end('Not found');}
}catch{res.writeHead(500).end('Local observer error');}});
await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
console.log(`DevSpace Office: http://127.0.0.1:${port} (${production?'production':'development'}, read-only)`);
await collector.start();
async function shutdown(){collector.stop();for(const res of clients)res.end();await vite?.close();server.close();store.close();}
process.once('SIGINT',()=>void shutdown());process.once('SIGTERM',()=>void shutdown());
