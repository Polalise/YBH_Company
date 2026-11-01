import http from 'node:http';
import {randomUUID} from 'node:crypto';
/** Minimal synthetic surface for capture wiring, not Office geometry or visual acceptance. */
export async function createContactCaptureFixture({unsafeStation=false}={}){
 const id='contact-'+randomUUID();let port=0;
 const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>Synthetic contact capture fixture</title><style>body{font:20px sans-serif;background:#f4f0e7;padding:20px}canvas{border:1px solid #888}button,label{margin:8px}</style><h1>SYNTHETIC CAPTURE FIXTURE</h1><label>확대할 방<select><option value="">선택</option><option value="reading">합성 열람실</option></select></label><label><input type="checkbox">움직임 줄이기</label><button>화면 맞춤</button><button>사무실 확대</button><div class="office-renderer" data-asset-status="ready"><canvas class="office-canvas" width="1000" height="800"></canvas></div><script>const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');canvas.dataset.actors=JSON.stringify(Array.from({length:4},(_,i)=>({id:'actor'+i,station:(${unsafeStation}&&i===2)?'../escape':'station'+i,room:'reading',pose:'idle',anchor:{x:500,y:330}})));ctx.fillStyle='#e6d8bb';ctx.fillRect(0,0,1000,800);ctx.fillStyle='#264d45';ctx.font='30px sans-serif';ctx.fillText('Synthetic fixture — no production assets',100,160);for(let i=0;i<4;i++){ctx.fillStyle=['#659a86','#e8ae6d','#7793b1','#bd879c'][i];ctx.fillRect(200+i*140,300,100,100);}</script></html>`;
 const server=http.createServer((req,res)=>{
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return;}
  const url=new URL(req.url,'http://127.0.0.1:'+port);
  if(url.pathname==='/__probe/capture-identity'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({kind:'ybh-contact-capture-fixture/v1',synthetic:true,id,surface:'minimal-html',scenarioProtocol:'contact-room/v1',rooms:['reading']}));return;}
  if(url.pathname==='/__probe/scenario'&&url.searchParams.get('name')==='contact-room'&&url.searchParams.get('room')==='reading'){res.writeHead(200,{'Content-Type':'application/json'}).end('{"synthetic":true}');return;}
  if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html);return;}
  res.writeHead(404).end();
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;
 return {id,base:'http://127.0.0.1:'+port,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
