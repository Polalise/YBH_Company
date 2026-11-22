import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import {mkdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {createServer} from 'vite';
import sharp from 'sharp';
import {roomSourceRoot,roomRequire,validateRoomRender} from './room-capture-data.mjs';
const pngSignature=Buffer.from([137,80,78,71,13,10,26,10]);
export async function roomListenerClosed(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',e=>finish(e.code==='ECONNREFUSED'));});}
export async function closeRoomCaptureResources(vite,server,port){let confirmed=true;try{await vite.close();}catch{confirmed=false;}try{server.closeAllConnections();if(server.listening)await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}catch{confirmed=false;}return await roomListenerClosed(port)&&confirmed;}
export async function validateRoomPng(bytes){roomRequire(Buffer.isBuffer(bytes)&&bytes.length>24&&bytes.length<=8*1024*1024&&bytes.subarray(0,8).equals(pngSignature)&&bytes.readUInt32BE(16)===1600&&bytes.readUInt32BE(20)===1200);const info=await sharp(bytes,{limitInputPixels:1600*1200}).metadata();roomRequire(info.format==='png'&&info.width===1600&&info.height===1200);}
/** Own static/Vite proposal surface only: no collector, app API, database or provider. */
export async function createRoomCaptureFixture({prepared,writeOutput,bindBrowser}){
 const token=randomBytes(32).toString('hex'),images=new Map(),errors=[],outputs=new Set();let port=0,renderResult,browserBinding;
 const fixtureState=path.join(prepared.root,'output/capture-staging/run-'+prepared.runId+'/fixture-state');mkdirSync(fixtureState);
 const vite=await createServer({root:roomSourceRoot,configFile:false,envFile:false,envDir:false,publicDir:false,cacheDir:path.join(fixtureState,'vite-cache'),logLevel:'silent',clearScreen:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,watch:null,hmr:false,fs:{strict:true,allow:[roomSourceRoot],deny:['**/.git/**','**/.office/**','**/.env*','**/*.sqlite*']}}});
 const identity={kind:'ybh-room-capture/v1',id:prepared.runId,case:prepared.selectedCase,synthetic:true,collector:false,database:false,modelCalls:0};
 const fixed=(res,status)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"error":"room-capture-request-refused"}');};
 const send=(res,bytes,type)=>res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Content-Length':bytes.length}).end(bytes);
 const body=async(req,max)=>{const parts=[];let n=0;for await(const part of req){roomRequire((n+=part.length)<=max);parts.push(part);}return Buffer.concat(parts);};
 const server=http.createServer((req,res)=>{void(async()=>{
  const base='http://127.0.0.1:'+port;if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.authorization!=='Bearer '+token||req.headers.origin&&req.headers.origin!==base)return fixed(res,403);
  const url=new URL(req.url||'/',base);if(url.origin!==base||url.username||url.password||url.hash)return fixed(res,400);
  if(req.method==='POST'){
   if(req.headers['content-type']!=='application/octet-stream')return fixed(res,403);
   if(url.pathname==='/__room/browser-binding'&&!url.search){
    if(browserBinding)return fixed(res,400);const bytes=await body(req,8192),value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    roomRequire(Object.keys(value).every(k=>['status','executable','browserVersion'].includes(k))&&['reported','unsupported','unavailable'].includes(value.status)&&typeof value.browserVersion==='string'&&/^[A-Za-z0-9._ +:-]{1,100}$/.test(value.browserVersion));
    // Only argv0 reaches this memory-only sink. Neither path nor raw arguments are stored.
    browserBinding=await bindBrowser(value);send(res,Buffer.from('{"stored":true}'),'application/json');return;
   }
   if(url.pathname!=='/__room/output'||[...url.searchParams.keys()].join('|')!=='name')return fixed(res,400);
   const name=url.searchParams.get('name');if(outputs.has(name))return fixed(res,400);
   if(name==='render-result.json'&&prepared.selectedCase!=='verify-v2'){
    const bytes=await body(req,2*1024*1024),value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));renderResult=validateRoomRender(value,prepared);outputs.add(name);send(res,Buffer.from('{"stored":true}'),'application/json');return;
   }
   if(prepared.selectedCase==='verify-v2'||!prepared.imageNames.includes(name))return fixed(res,400);
   const bytes=await body(req,8*1024*1024);await validateRoomPng(bytes);writeOutput(name,bytes);images.set(name,bytes);outputs.add(name);send(res,Buffer.from('{"stored":true}'),'application/json');return;
  }
  if(req.method!=='GET')return fixed(res,405);
  if(url.pathname==='/__room/identity'&&!url.search)return send(res,Buffer.from(JSON.stringify(identity)),'application/json');
  if(url.pathname==='/__room/snapshot'&&!url.search)return send(res,Buffer.from(JSON.stringify({version:prepared.version,studies:prepared.studies})),'application/json');
  if(url.pathname==='/__room/render'&&!url.search)return send(res,Buffer.from('<!doctype html><html lang="ko"><meta charset="utf-8"><title>Owned room proposal capture</title><body style="margin:0"><script type="module" src="/scripts/room-capture-scene.ts"></script></body></html>'),'text/html; charset=utf-8');
  if(url.pathname==='/__room/review-board.html'&&!url.search)return send(res,prepared.template,'text/html; charset=utf-8');
  if(url.pathname.startsWith('/__room/')&&!url.search){const name=url.pathname.slice('/__room/'.length);if(!prepared.imageNames.includes(name))return fixed(res,404);const bytes=prepared.selectedCase==='verify-v2'?prepared.bundled.files.get(prepared.folder+'/'+name)?.bytes:images.get(name);if(!bytes)return fixed(res,404);return send(res,bytes,'image/png');}
  if(prepared.assets.has(url.pathname)&&!url.search)return send(res,prepared.assets.get(url.pathname),url.pathname.endsWith('.json')?'application/json':'image/png');
  const logical=decodeURIComponent(url.pathname).slice(1);if(!prepared.runtimeModules.has(logical)||![...url.searchParams.keys()].every(k=>['import','v','t'].includes(k)))return fixed(res,404);
  vite.middlewares(req,res,error=>fixed(res,error?500:404));
 })().catch(()=>{if(errors.length<16)errors.push('request-failed');if(!res.headersSent)fixed(res,400);else res.end();});});
 server.requestTimeout=30000;server.headersTimeout=10000;
 let closing;
 const close=()=>closing??=closeRoomCaptureResources(vite,server,port);
 try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;roomRequire(port>=1024&&![4310,4311].includes(port));}catch{await close();throw Error('Owned room fixture unavailable');}
 return {base:'http://127.0.0.1:'+port,port,token,identity,images,errors,close,renderResult:()=>renderResult,browserBinding:()=>browserBinding};
}
