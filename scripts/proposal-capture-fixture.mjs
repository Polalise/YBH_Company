import http from 'node:http';
import net from 'node:net';
import {randomBytes} from 'node:crypto';
import sharp from 'sharp';
import {proposalCheck} from './proposal-capture-data.mjs';
export function proposalImageNames(plan){return ['desktop.png','floor-overview.png',...plan.rooms.map(r=>'rooms/'+r.id+'.png'),'development.png','server-route.png','mobile-overview.png','mobile.png'];}
export async function validateProposalPng(bytes,name){
 proposalCheck(Buffer.isBuffer(bytes)&&bytes.length>=24&&bytes.length<=8*1024*1024&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
 const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);proposalCheck(w>=100&&h>=100&&w<=2560&&h<=4096);
 if(name==='floor-overview.png')proposalCheck(w===2560&&h===1800);else if(name.startsWith('mobile'))proposalCheck(w===390);else if(!name.startsWith('rooms/'))proposalCheck(w===1920);
 const info=await sharp(bytes,{limitInputPixels:2560*4096}).metadata();proposalCheck(info.format==='png'&&info.width===w&&info.height===h);return {width:w,height:h,bytes:bytes.length};
}
export async function decodeProposalPng(bytes,name){const metadata=await validateProposalPng(bytes,name),{data,info}=await sharp(bytes,{limitInputPixels:2560*4096}).ensureAlpha().raw().toBuffer({resolveWithObject:true});proposalCheck(info.width===metadata.width&&info.height===metadata.height&&info.channels===4&&data.length===metadata.width*metadata.height*4);return {...metadata,fullDecode:'passed',decodedBytes:data.length};}
async function listenerClosed(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',e=>finish(e.code==='ECONNREFUSED'));});}
export async function createProposalFixture({prepared,built,writeOutput,bindBrowser}){
 const token=randomBytes(32).toString('hex'),names=new Set(proposalImageNames(prepared.plan)),images=new Map(),errors=[];let port=0,binding;
 const identity={kind:'ybh-proposal-capture/v1',id:prepared.runId,synthetic:true,collector:false,database:false,modelCalls:0,rooms:prepared.plan.rooms.length,workpoints:prepared.plan.rooms.reduce((n,r)=>n+r.stations.length,0),assets:prepared.inventory.length};
 const assets=new Map();for(const [url,value]of Object.entries(prepared.runtimeFiles))assets.set(url,{bytes:url.endsWith('.json')?Buffer.from(value):Buffer.from(value.slice('data:image/png;base64,'.length),'base64'),type:url.endsWith('.json')?'application/json':'image/png'});
 const send=(res,bytes,type='application/json')=>res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Content-Length':bytes.length}).end(bytes);
 const refuse=(res,status=403)=>res.writeHead(status,{'Cache-Control':'no-store'}).end('Proposal fixture request refused');
 async function body(req,max){const chunks=[];let size=0;for await(const chunk of req){proposalCheck((size+=chunk.length)<=max);chunks.push(chunk);}return Buffer.concat(chunks);}
 const server=http.createServer((req,res)=>{void(async()=>{
  const base='http://127.0.0.1:'+port;if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.authorization!=='Bearer '+token||req.headers.origin&&req.headers.origin!==base)return refuse(res);
  const url=new URL(req.url||'/',base);if(url.origin!==base||url.hash||url.username||url.password)return refuse(res);
  if(req.method==='POST'){
   if(req.headers['content-type']!=='application/octet-stream')return refuse(res);
   if(url.pathname==='/__proposal/binding'&&!url.search){if(binding)return refuse(res);const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await body(req,8192)));proposalCheck(value&&Object.keys(value).every(k=>['status','executable','browserVersion'].includes(k))&&['reported','unsupported','unavailable'].includes(value.status)&&typeof value.browserVersion==='string'&&/^[A-Za-z0-9._ +:-]{1,100}$/.test(value.browserVersion));binding=await bindBrowser(value);return send(res,Buffer.from('{"stored":true}'));}
   if(url.pathname!=='/__proposal/output'||[...url.searchParams.keys()].join('|')!=='name')return refuse(res);
   const name=url.searchParams.get('name');if(!names.has(name)||images.has(name))return refuse(res);const bytes=await body(req,8*1024*1024),meta=await validateProposalPng(bytes,name);writeOutput(name,bytes);images.set(name,meta);return send(res,Buffer.from('{"stored":true}'));
  }
  if(req.method!=='GET'||url.search)return refuse(res,404);
  if(url.pathname==='/__proposal/identity')return send(res,Buffer.from(JSON.stringify(identity)));
  if(url.pathname==='/__proposal/plan')return send(res,Buffer.from(JSON.stringify(prepared.plan)));
  if(url.pathname==='/office-proposal.html')return send(res,built.http,'text/html; charset=utf-8');
  const asset=assets.get(url.pathname);if(asset)return send(res,asset.bytes,asset.type);return refuse(res,404);
 })().catch(()=>{if(errors.length<8)errors.push('request-failed');if(!res.headersSent)refuse(res,400);else res.end();});});
 server.requestTimeout=15000;server.headersTimeout=10000;
 try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;proposalCheck(port>=1024&&![4310,4311].includes(port));}catch{server.closeAllConnections();if(server.listening)await new Promise(resolve=>server.close(resolve));throw Error('Owned proposal fixture unavailable');}let closing;
 const close=()=>closing??=(async()=>{let clean=true;try{server.closeAllConnections();await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}catch{clean=false;}return await listenerClosed(port)&&clean;})();
 return {base:'http://127.0.0.1:'+port,port,token,identity,images,errors,close,binding:()=>binding};
}
