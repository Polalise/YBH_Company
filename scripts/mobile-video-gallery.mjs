import http from 'node:http';
import net from 'node:net';
import {randomBytes} from 'node:crypto';
import {MOBILE_VIDEO_KEYS} from './mobile-video-data.mjs';
const check=v=>{if(!v)throw Error('Owned mobile video gallery refused');};
export function mobileVideoGalleryHtml(){return Buffer.from('<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="icon" href="data:,"><title>보관 모바일 영상 현재 디코딩</title><style>body{margin:16px;font:16px sans-serif}video{display:block;max-width:none}section{margin:24px 0}</style><h1>보관 모바일 영상의 현재 디코딩</h1><p>새 Canvas 촬영·원래 동작 재검증·원생성/권리 인증이 아닙니다.</p>'+MOBILE_VIDEO_KEYS.map(key=>'<section><h2>'+key+'</h2><video data-key="'+key+'" src="/clips/'+key+'.webm" preload="metadata" muted playsinline></video></section>').join('')+'</html>');}
/** Selected in-memory bytes only. No directory lookup, app/API/DB, redirects or product gallery fallback. */
export async function createMobileVideoGallery({runId,clips,writeFrame}){
 check(/^[a-f0-9-]{36}$/.test(runId)&&clips instanceof Map&&clips.size===13&&MOBILE_VIDEO_KEYS.every(key=>Buffer.isBuffer(clips.get(key)))&&typeof writeFrame==='function');
 let selectedBytes=0;for(const key of MOBILE_VIDEO_KEYS){const bytes=clips.get(key);check(bytes.length>4&&bytes.length<=16*1024*1024&&(selectedBytes+=bytes.length)<=64*1024*1024);}
 const token=randomBytes(32).toString('hex'),html=mobileVideoGalleryHtml(),requested=new Set();let port=0,closing,apiRequests=0;
 const server=http.createServer((req,res)=>{void(async()=>{
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.authorization!=='Bearer '+token||['host','authorization','origin','content-type','range'].some(name=>req.rawHeaders.filter((v,i)=>i%2===0&&v.toLowerCase()===name).length>1)||req.headers.origin&&req.headers.origin!=='http://127.0.0.1:'+port){res.writeHead(403).end();return;}
  if(req.url?.startsWith('/api/'))apiRequests++;
  if(req.url?.startsWith('/output?')){await writeFrame(req,res);return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  if(req.url==='/identity'){res.setHeader('content-type','application/json');res.end(req.method==='HEAD'?undefined:JSON.stringify({schema:'ybh-mobile-video-gallery/v1',runId,keys:MOBILE_VIDEO_KEYS,staticOnly:true}));return;}
  if(req.url==='/favicon.ico'){res.writeHead(204).end();return;}
  let bytes,type;if(req.url==='/review.html'){bytes=html;type='text/html; charset=utf-8';}else{const key=MOBILE_VIDEO_KEYS.find(key=>req.url==='/clips/'+key+'.webm');if(!key){res.writeHead(404).end();return;}bytes=clips.get(key);type='video/webm';if(req.method==='GET')requested.add(key);}
  let start=0,end=bytes.length-1,status=200;const range=req.headers.range;
  if(range){const match=/^bytes=(\d+)-(\d*)$/.exec(range);if(!match||type!=='video/webm'||!Number.isSafeInteger(start=Number(match[1]))||start<0||start>=bytes.length||match[2]&&(!Number.isSafeInteger(end=Number(match[2]))||end<start)){res.writeHead(416,{'Content-Range':'bytes */'+bytes.length}).end();return;}end=Math.min(end,bytes.length-1);status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${bytes.length}`);}
  res.writeHead(status,{'Content-Type':type,'Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes.subarray(start,end+1));
 })().catch(()=>{if(!res.headersSent)res.writeHead(400);res.end('{"error":"mobile-video-gallery-request-refused"}');});});
 server.requestTimeout=10000;server.headersTimeout=10000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;if([4310,4311].includes(port)){await new Promise(resolve=>server.close(resolve));check(false);}
 return {base:'http://127.0.0.1:'+port,token,port,requested,apiRequests:()=>apiRequests,close:()=>closing??=(async()=>{
  let failed=false,confirm;const stopped=new Promise(resolve=>{confirm=resolve;});const callback=error=>{if(error)failed=true;confirm(!error);};
  try{server.close(callback);}catch{failed=true;}
  // A synchronous close failure must not skip destroying this server's own connections.
  try{server.closeAllConnections();}catch{failed=true;}
  if(server.listening)try{server.close(callback);}catch{failed=true;}
  let timer;const completed=await Promise.race([stopped,new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1500);})]);clearTimeout(timer);
  const listener=await new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',e=>finish(e.code==='ECONNREFUSED'));});
  return !failed&&completed&&listener;
 })()};
}
