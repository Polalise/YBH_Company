import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {captureToStaging} from './capture-staging.mjs';
import {localFile} from './artifact-provenance.mjs';
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
export function fixtureOrigin(value){const url=new URL(value);requireValue(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&!['4310','4311'].includes(url.port)&&url.pathname==='/'&&!url.search&&!url.hash&&!url.username&&!url.password,'Use an explicit isolated fixture origin');return url.origin;}
async function fixtureIdentity(base,id){const response=await fetch(base+'/__probe/capture-identity',{signal:AbortSignal.timeout(2000),redirect:'error'});requireValue(response.ok,'Fixture identity unavailable');let bytes=0,parts=[];for await(const part of response.body){bytes+=part.length;requireValue(bytes<=4096,'Fixture identity too large');parts.push(part);}const value=JSON.parse(Buffer.concat(parts).toString('utf8'));requireValue(value.kind==='ybh-contact-capture-fixture/v1'&&value.synthetic===true&&value.id===id,'Fixture identity mismatch');const token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(v);const rooms=Array.isArray(value.rooms)&&value.rooms.length<=20&&value.rooms.every(token)&&new Set(value.rooms).size===value.rooms.length?value.rooms:[];return {kind:value.kind,synthetic:true,id, surface:['office-built-ui','minimal-html'].includes(value.surface)?value.surface:'unknown',scenarioProtocol:value.scenarioProtocol==='contact-room/v1'?'contact-room/v1':'unknown',rooms};}
/** Host-side adapter for the CLI VM; uses only scoped output writes over an owned loopback server. */
export async function captureContactSurfaces({root,base,fixtureId,invoke,sourceCommit='unknown',browser={name:'unknown',version:'unknown'},signal,runId,ownedSession,roomIds,includePhases=true,expectedSurface,fixtureInputs=[]}){
 const origin=fixtureOrigin(base);requireValue(typeof invoke==='function','Explicit owned CLI invoker required');requireValue(ownedSession===undefined||/^contact-[a-f0-9-]{36}$/.test(ownedSession),'Invalid owned session');
 requireValue(roomIds===undefined||Array.isArray(roomIds)&&roomIds.length>0&&roomIds.length<=20&&new Set(roomIds).size===roomIds.length&&roomIds.every(v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(v)),'Invalid room selection');requireValue(typeof includePhases==='boolean'&&(expectedSurface===undefined||['office-built-ui','minimal-html'].includes(expectedSurface))&&Array.isArray(fixtureInputs)&&fixtureInputs.every(v=>typeof v==='string'),'Invalid fixture capture scope');
 const sourcePath='scripts/capture-contact-surfaces.js',source=readFileSync(localFile(root,sourcePath),'utf8');
 const meta={fixtureId,synthetic:true,sourceCommit,invocation:['contact-capture','--fixture',fixtureId,...(ownedSession?['--owned-session',ownedSession]:[]),...(roomIds?['--rooms',JSON.stringify(roomIds)]:[]),'--phases',includePhases?'on':'off'],browser,viewport:{width:1800,height:1300,deviceScaleFactor:2},inputs:[sourcePath,'scripts/contact-capture.mjs','scripts/capture-staging.mjs','scripts/artifact-provenance.mjs','scripts/run-contact-capture.mjs',...fixtureInputs]};
 return captureToStaging(root,meta,async api=>{
  const identity=await fixtureIdentity(origin,fixtureId);api.writeOutput('fixture-identity.json',Buffer.from(JSON.stringify(identity,null,2)+'\n'));requireValue(!expectedSurface||identity.surface===expectedSurface&&identity.scenarioProtocol==='contact-room/v1','Fixture surface/protocol mismatch');requireValue(!roomIds||roomIds.every(id=>identity.rooms.includes(id)),'Fixture does not declare requested rooms');const secret=randomBytes(32).toString('hex');let port=0;const errors=[],imageNames=new Set();
  const server=http.createServer((req,res)=>{void(async()=>{
   const reject=status=>{res.writeHead(status,{'Content-Type':'application/json'}).end('{"error":"Capture write rejected"}');};
   if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.origin||req.method!=='POST'||req.headers.authorization!=='Bearer '+secret||req.headers['content-type']!=='application/octet-stream')return reject(403);
   const url=new URL(req.url,'http://127.0.0.1:'+port);if(url.pathname!=='/output'||url.searchParams.getAll('name').length!==1||[...url.searchParams.keys()].some(k=>k!=='name'))return reject(400);
   let size=0;const parts=[];for await(const chunk of req){size+=chunk.length;if(size>32*1024*1024)return reject(413);parts.push(chunk);}
   try{const name=url.searchParams.get('name'),bytes=Buffer.concat(parts);requireValue(new RegExp('^(rooms|closeups|phases)/[A-Za-z0-9_-]+[.]png$').test(name)&&bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)>0&&bytes.readUInt32BE(16)<=32768&&bytes.readUInt32BE(20)>0&&bytes.readUInt32BE(20)<=32768,'Expected bounded PNG output');const output=api.writeOutput(name,bytes);imageNames.add(name);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({output}));}catch{errors.push('output-write-failed');return reject(400);}
  })().catch(()=>{errors.push('output-request-failed');if(!res.headersSent)res.writeHead(400);res.end();});});
  server.requestTimeout=10000;server.headersTimeout=10000;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;
  const endpoint='http://127.0.0.1:'+port+'/output';
  const code=`async ownedPage=>{const capture=(${source});return capture(ownedPage,{base:${JSON.stringify(origin)},roomIds:${JSON.stringify(roomIds)},includePhases:${JSON.stringify(includePhases)},writeOutput:async(name,bytes)=>{const response=await fetch(${JSON.stringify(endpoint)}+'?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+${JSON.stringify(secret)},'Content-Type':'application/octet-stream'},body:bytes});if(!response.ok)throw Error('Staged capture write failed');return (await response.json()).output;}});}`;
  let result;try{result=await invoke(code);}catch{errors.push('cli-capture-failed');}finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}
  const report=result?.report;
  // Archive only the fixed report contract; raw CLI errors, capability token and arbitrary return properties are never recorded.
  let safe;try{
   requireValue(report?.schema==='ybh-contact-capture/v2'&&report.synthetic===true&&report.base===origin&&Array.isArray(report.rooms)&&report.rooms.length<=20&&Array.isArray(report.errors)&&report.errors.length<=16,'Invalid capture result');
   const token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(v),actor=value=>{requireValue(value&&token(value.id)&&token(value.station)&&token(value.room),'Invalid actor');const clean={id:value.id,station:value.station,room:value.room};if(token(value.pose))clean.pose=value.pose;if(value.anchor&&[value.anchor.x,value.anchor.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1000000))clean.anchor={x:value.anchor.x,y:value.anchor.y};if(value.gesture)clean.gesture=Object.fromEntries(Object.entries(value.gesture).filter(([k,v])=>['mode','action','phase'].includes(k)&&token(v)||k==='book'&&Number.isFinite(v)&&v>=0&&v<=1));return clean;};
   const row=value=>{requireValue(value&&typeof value.file==='string'&&new RegExp('^(closeups|phases)/[A-Za-z0-9_-]+[.]png$').test(value.file),'Invalid capture reference');return {file:value.file,actor:actor(value.actor)};};
   safe={schema:report.schema,synthetic:true,base:origin,selection:{requestedRooms:roomIds??'all',includePhases,surface:identity.surface},rooms:report.rooms.map(room=>{requireValue(token(room.id)&&Array.isArray(room.actors)&&room.actors.length<=6&&Array.isArray(room.phases)&&room.phases.length<=72,'Invalid room');return {id:room.id,actors:room.actors.map(row),phases:room.phases.map(row)};}),errors:report.errors.map(code=>['page-error','capture-failed','context-close-failed'].includes(code)?code:'invalid-capture-error')};
   requireValue(!JSON.stringify(safe).includes(secret),'Capability cannot enter a report');
  }catch{safe=undefined;}
  const references=safe?.rooms.flatMap(room=>['rooms/'+room.id+'.png',...room.actors.map(a=>a.file),...room.phases.map(p=>p.file)])??[];
  const complete=!!safe&&(!roomIds||safe.rooms.length===roomIds.length&&safe.rooms.every(room=>roomIds.includes(room.id)))&&(includePhases||safe.rooms.every(room=>room.phases.length===0))&&safe.rooms.every(room=>room.actors.length===(room.id==='executing'?6:4))&&references.length===imageNames.size&&new Set(references).size===references.length&&references.every(name=>imageNames.has(name));
  if(safe)api.writeOutput('contact-report.json',Buffer.from(JSON.stringify(safe,null,2)+'\n'));
  else api.writeOutput('contact-report.json',Buffer.from(JSON.stringify({schema:'ybh-contact-capture/v2',synthetic:true,rooms:[],errors:['invalid-capture-result',...errors]})+'\n'));
  return !!safe&&result.failed===false&&safe.errors.length===0&&safe.rooms.length>0&&errors.length===0&&complete;
 },{runId,signal});
}



