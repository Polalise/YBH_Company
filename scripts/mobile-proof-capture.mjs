import http from 'node:http';
import net from 'node:net';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,lstatSync,realpathSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assetRelativePath} from './asset-stage.mjs';
import {captureToStaging} from './capture-staging.mjs';
import {stableVisualFile,visualSourceFingerprint} from './visual-build-source.mjs';
const sourceRoot=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const check=value=>{if(!value)throw Error('Mobile proof capture refused');};
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
export const MOBILE_PROOF_CHECKS=Object.freeze(['Shared scene has nonempty actors and changing pixels within independent RAF opportunities','Room selection opens the same employee card and location','320px no page/card overflow','390px no page/card overflow','430px no page/card overflow','768px no page/card overflow','Synthetic location change, disconnect, reconnect and reduced motion','Empty data, catalog503 and explicit retry recovery']);
export const MOBILE_PROOF_IMAGES=Object.freeze([{name:'images/compact-390.png',width:780},{name:'images/detail-390.png',width:780},{name:'images/detail-768.png',width:1536}].map(Object.freeze));
const labImages=['lab-character-final','lab-space-library-final','lab-usage-library-final','lab-space-development-final','lab-usage-development-final','lab-fallback-final','lab-mobile-character-final','lab-mobile-space-final','lab-mobile-usage-final'].map(name=>Object.freeze({name:'images/'+name+'.png',width:name.startsWith('lab-mobile-')?390:1440}));
export const STATIC_CAPTURE_PROFILES=Object.freeze({'mobile-proof':Object.freeze({entry:'mobile-proof.html',kind:'ybh-mobile-proof/v1',images:MOBILE_PROOF_IMAGES}),'asset-lab':Object.freeze({entry:'asset-lab.html',kind:'ybh-asset-lab/v1',images:Object.freeze(labImages)})});
const staticProfile=name=>{check(typeof name==='string'&&Object.hasOwn(STATIC_CAPTURE_PROFILES,name));return STATIC_CAPTURE_PROFILES[name];};
const sources=['scripts/verify-mobile-assets.js','scripts/mobile-proof-capture.mjs','scripts/run-mobile-proof-capture.mjs','scripts/capture-staging.mjs','scripts/artifact-provenance.mjs','scripts/visual-build-source.mjs','scripts/run-mobile-runtime-capture.mjs','scripts/mobile-runtime-capture.mjs','src/mobile-proof/main.tsx','src/mobile-proof/style.css','src/mobile/MobileScene.tsx','src/Office.tsx','server/native-local-file.ts','scripts/asset-stage.mjs'];
export function staticCaptureBuild(buildRoot,profile='mobile-proof'){
 const selected=staticProfile(profile);
 const metadata=JSON.parse(stableVisualFile(buildRoot,'visual-build.json',1024*1024));
 check(metadata.schema==='ybh-visual-build/v1'&&metadata.bundleVerification==='final-files'&&metadata.sourceClean===true&&Array.isArray(metadata.files)&&metadata.files.length>0&&metadata.files.length<=30);
 let total=0;const files=new Map([['/'+selected.entry,{relative:selected.entry,bytes:stableVisualFile(buildRoot,selected.entry,1024*1024)}]]);
 for(const entry of metadata.files){check(entry&&/^(?:assets\/[A-Za-z0-9_.-]+\.(?:js|css)|office-shell-worker\.js)$/.test(entry.path)&&/^[a-f0-9]{64}$/.test(entry.sha256)&&Number.isSafeInteger(entry.bytes)&&entry.bytes>0&&entry.bytes<=16*1024*1024&&!files.has('/'+entry.path));const bytes=stableVisualFile(buildRoot,entry.path,16*1024*1024);check((total+=bytes.length)<=64*1024*1024);check(bytes.length===entry.bytes&&sha(bytes)===entry.sha256);files.set('/'+entry.path,{relative:entry.path,bytes});}
 return {metadata,files};
}
export function proofPublicAssetRelative(url){
 if(typeof url!=='string'||url.length>512)return null;
 if(url==='/office.svg')return assetRelativePath('public/office.svg');
 if(!/^\/office-assets\/(?:mobile-v1|v1|runtime-v1|full-v3|room-studies-v2)\/[A-Za-z0-9/@_.-]+\.(?:png|webp|json)$/.test(url)||url.split('/').some(p=>p==='.'||p==='..'||p.startsWith('.')))return null;
 if(url.endsWith('.json')&&!['catalog.json','catalog.runtime.json','atlas-index.json'].includes(path.posix.basename(url)))return null;
 try{return assetRelativePath('public'+url);}catch{return null;}
}
/** Only page JSONs explicitly declared by the selected v1 atlas index; never general JSON fallback. */
export function assetLabAtlasPagePaths(index){check(index?.assets&&typeof index.assets==='object'&&!Array.isArray(index.assets));const entries=Object.values(index.assets);check(entries.length>0&&entries.length<=512);const pages=new Set();for(const entry of entries)for(const resolution of ['1x','2x']){const file=entry?.[resolution]?.page;check(typeof file==='string'&&/^public\/office-assets\/v1\/atlases\/[A-Za-z0-9_.@-]+\.json$/.test(file));assetRelativePath(file);pages.add('/'+file.slice('public/'.length));check(pages.size<=128);}return pages;}
function png(bytes,image){return bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)===image.width&&bytes.readUInt32BE(20)>0&&bytes.readUInt32BE(20)<=16000;}
/** Trusted internal factory; no listener or file writes occur on import. No API, DB or dev fallback. */
export async function createMobileProofFixture({root,buildRoot,runId=randomUUID(),writeOutput,profile='mobile-proof'}){
 const selected=staticProfile(profile);check(uuid(runId)&&typeof writeOutput==='function');root=realpathSync(root);buildRoot=realpathSync(buildRoot);const build=staticCaptureBuild(buildRoot,profile),token=randomBytes(32).toString('hex'),served=new Map(),names=new Set(),errors=[];let bytesTotal=0,port=0,closed=false,apiRequestAttempts=0;
 let labPages;const assetEntry=(logical,relative)=>{let entry=served.get(logical);if(!entry){if(served.size>=256)return null;const bytes=stableVisualFile(root,assetRelativePath(relative),16*1024*1024);if(bytesTotal+bytes.length>64*1024*1024)return null;bytesTotal+=bytes.length;entry={relative,bytes,sha256:sha(bytes)};served.set(logical,entry);}return entry;};
 const labPage=(logical)=>{if(!/^\/office-assets\/v1\/atlases\/[A-Za-z0-9_.@-]+\.json$/.test(logical))return null;let relative;try{relative=assetRelativePath('public'+logical);}catch{return null;}if(!labPages){const index=assetEntry('/office-assets/v1/atlas-index.json','public/office-assets/v1/atlas-index.json');if(!index)return null;labPages=assetLabAtlasPagePaths(JSON.parse(index.bytes.toString('utf8')));}return labPages.has(logical)?relative:null;};
 const server=http.createServer((req,res)=>{void(async()=>{
  const reject=status=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"error":"proof-request-refused"}');};
  const originAllowed=!req.headers.origin||(['GET','HEAD'].includes(req.method)&&req.headers.origin==='http://127.0.0.1:'+port),singleHeaders=['host','authorization','origin','content-type'].every(name=>req.rawHeaders.filter((value,index)=>index%2===0&&value.toLowerCase()===name).length<=1);
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||!originAllowed||!singleHeaders||req.headers.authorization!=='Bearer '+token)return reject(403);
  if(req.method==='POST'){
   const image=selected.images.find(i=>req.url==='/output?name='+encodeURIComponent(i.name));if(!image||req.headers['content-type']!=='application/octet-stream'||names.has(image.name))return reject(400);
   let n=0;const parts=[];for await(const part of req){if((n+=part.length)>16*1024*1024){errors.push('image-budget');return reject(413);}parts.push(part);}const bytes=Buffer.concat(parts);if(!png(bytes,image)){errors.push('image-refused');return reject(400);}const output=writeOutput(image.name,bytes);names.add(image.name);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({output}));return;
  }
  if(!['GET','HEAD'].includes(req.method))return reject(405);
  if(req.url==='/__proof/identity'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(req.method==='HEAD'?'':JSON.stringify({kind:selected.kind,id:runId,synthetic:true,api:false,database:false,modelCalls:0}));return;}
  const logical=req.url;if(typeof logical==='string'&&logical.startsWith('/api/'))apiRequestAttempts++;if(typeof logical!=='string'||logical.length>512||logical.includes('%')||logical.includes('?')||logical.includes('#')||logical.includes('\\'))return reject(404);
  let entry=build.files.get(logical);
  if(!entry){if(profile==='asset-lab'&&logical!=='/office.svg'&&!logical.startsWith('/office-assets/v1/'))return reject(404);const relative=proofPublicAssetRelative(logical)||(profile==='asset-lab'?labPage(logical):null);if(!relative)return reject(404);entry=assetEntry(logical,relative);if(!entry)return reject(413);}
  const type=logical.endsWith('.html')?'text/html; charset=utf-8':logical.endsWith('.js')?'text/javascript; charset=utf-8':logical.endsWith('.css')?'text/css; charset=utf-8':logical.endsWith('.json')?'application/json':logical.endsWith('.webp')?'image/webp':logical.endsWith('.svg')?'image/svg+xml':'image/png';
  res.writeHead(200,{'Content-Type':type,'Content-Length':entry.bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:entry.bytes);
 })().catch(()=>{errors.push('request-failed');if(!res.headersSent)res.writeHead(404,{'Content-Type':'application/json'});res.end('{"error":"proof-request-failed"}');});});
 server.requestTimeout=10000;server.headersTimeout=10000;server.maxRequestsPerSocket=1000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;if([4310,4311].includes(port)){await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});check(false);}
 const close=async()=>{if(closed)return;closed=true;await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});};
 const verify=()=>{for(const entry of served.values())check(sha(stableVisualFile(root,entry.relative,16*1024*1024))===entry.sha256);for(const entry of build.files.values())check(sha(stableVisualFile(buildRoot,entry.relative,16*1024*1024))===sha(entry.bytes));};
 return {get apiRequestAttempts(){return apiRequestAttempts;},base:'http://127.0.0.1:'+port,token,port,id:runId,names,errors,close,verify,assetEvidence:()=>[...served.values()].map(e=>({path:e.relative,bytes:e.bytes.length,sha256:e.sha256})).sort((a,b)=>a.path.localeCompare(b.path))};
}
function directory(root,relative){let current=root;for(const part of relative.split('/')){check(/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part));current=path.join(current,part);try{mkdirSync(current);}catch(e){if(e.code!=='EEXIST')throw e;}check(lstatSync(current).isDirectory()&&!lstatSync(current).isSymbolicLink()&&realpathSync(current)===current);}return current;}
function prepare(root,buildRoot,id){
 const {metadata,files}=staticCaptureBuild(buildRoot),fingerprint=visualSourceFingerprint(sourceRoot);check(fingerprint.sourceClean&&metadata.sourceCommit===fingerprint.sourceCommit&&metadata.inputDigest===fingerprint.inputDigest);
 const relative='output/mobile-proof-inputs/run-'+id;directory(root,'output/mobile-proof-inputs');mkdirSync(path.join(root,relative));let total=0;const inputs=[],originals=[];
 const copy=(base,logical,kind)=>{const bytes=stableVisualFile(base,logical,16*1024*1024);check(inputs.length<64&&(total+=bytes.length)<=64*1024*1024);const target=relative+'/'+kind+'/'+logical;directory(root,path.posix.dirname(target));writeFileSync(path.join(root,target),bytes,{flag:'wx'});inputs.push(target);originals.push({base,logical,sha256:sha(bytes)});};
 copy(buildRoot,'visual-build.json','build');for(const entry of files.values())copy(buildRoot,entry.relative,'build');for(const file of [...sources,'package.json','yarn.lock','vite.config.ts','mobile-proof.html'])copy(sourceRoot,file,'source');
 return {metadata,fingerprint,inputs,originals,source:readFileSync(path.join(sourceRoot,sources[0]),'utf8')};
}
/** Verify only the explicitly selected inputs; not a dependency closure certificate. */
export function verifyProofInputHashes(entries){check(Array.isArray(entries)&&entries.length>0&&entries.length<=64);for(const entry of entries){check(entry&&typeof entry.base==='string'&&typeof entry.logical==='string'&&/^[a-f0-9]{64}$/.test(entry.sha256));check(sha(stableVisualFile(entry.base,entry.logical,16*1024*1024))===entry.sha256);}}
async function listenerClosed(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const end=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>end(false));socket.once('connect',()=>end(false));socket.once('error',e=>end(e.code==='ECONNREFUSED'));});}
function report(value,id){
 check(value?.schema==='ybh-mobile-proof-report/v1'&&value.fixtureId===id&&Array.isArray(value.checks)&&value.checks.length<=8&&value.checks.every((v,i)=>v===MOBILE_PROOF_CHECKS[i])&&Array.isArray(value.errors)&&value.errors.length<=4&&value.errors.every(e=>['page-error','verification-failed','context-close-failed'].includes(e))&&/^(?:bootstrap|phase-[1-9][0-9]?|completed)$/.test(value.step)&&['none','timeout','selector-strict','verification'].includes(value.failureKind)&&typeof value.browserVersion==='string'&&/^[A-Za-z0-9][A-Za-z0-9._ +:-]{0,99}$/.test(value.browserVersion)&&Number.isSafeInteger(value.expectedFailureRequests)&&value.expectedFailureRequests>=0&&value.expectedFailureRequests<=8);
 return {schema:value.schema,fixtureId:id,synthetic:true,checks:[...value.checks],errors:[...value.errors],step:value.step,failureKind:value.failureKind,browserVersion:value.browserVersion,expectedFailureRequests:value.expectedFailureRequests,scope:'Synthetic composition; current shared renderer; Chromium touch/DPR2 only; physical device/performance/rights unverified'};
}
/** Single trusted producer, never an arbitrary browser URL/script runner. */
export async function captureMobileProof({root=sourceRoot,buildRoot=path.join(sourceRoot,'dist'),runId=randomUUID(),ownedSession,cliEvidence,invoke,closeCli,signal}){
 check(uuid(runId)&&/^mobile-capture-[a-f0-9-]{36}$/.test(ownedSession)&&typeof invoke==='function'&&typeof closeCli==='function');root=realpathSync(root);let prepared;
 try{prepared=prepare(root,buildRoot,runId);}catch{return {status:'failed',runId,reportPath:'',reasonCode:'source-build-refused'};}
 return captureToStaging(root,{fixtureId:'mobile-proof-'+runId,synthetic:true,sourceCommit:prepared.fingerprint.sourceCommit,invocation:['node','scripts/run-mobile-proof-capture.mjs','--root','registered-checkout','--cli','explicit-existing-cli'],browser:{name:'chromium',version:'reported-in-proof-report'},viewport:{width:390,height:844,deviceScaleFactor:2},inputs:prepared.inputs},async({writeOutput})=>{
  let fixture,safe,cliClosed=false,fixtureClosed=false,listener=false;const errors=[];
  try{
   fixture=await createMobileProofFixture({root:sourceRoot,buildRoot,runId,writeOutput});
   const code=`async ownedPage=>{const verify=(${prepared.source});return verify(ownedPage,{adapter:'ybh-mobile-proof/v1',base:${JSON.stringify(fixture.base)},fixtureId:${JSON.stringify(runId)},fixtureToken:${JSON.stringify(fixture.token)},writeOutput:async(name,bytes)=>{const response=await fetch(${JSON.stringify(fixture.base)}+'/output?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+${JSON.stringify(fixture.token)},'Content-Type':'application/octet-stream'},body:bytes});if(!response.ok)throw Error('Staged image refused');return (await response.json()).output;}});}`;
   safe=report((await invoke(code))?.report,runId);writeOutput('proof-report.json',Buffer.from(JSON.stringify(safe,null,2)+'\n'));fixture.verify();
   const after=visualSourceFingerprint(sourceRoot);check(after.sourceClean&&after.sourceCommit===prepared.fingerprint.sourceCommit&&after.inputDigest===prepared.fingerprint.inputDigest);verifyProofInputHashes(prepared.originals);
   writeOutput('source-trace.json',Buffer.from(JSON.stringify({source:prepared.fingerprint,endSource:after,cli:cliEvidence??null,entryHtmlSha256:sha(stableVisualFile(buildRoot,'mobile-proof.html',1024*1024)),publicAssets:{assurance:'requested-file-hash-only-not-archived',files:fixture.assetEvidence()}},null,2)+'\n'));
  }catch{errors.push('capture-failed');}
  finally{try{await closeCli();cliClosed=true;}catch{errors.push('cli-close-failed');}if(fixture){try{await fixture.close();fixtureClosed=true;listener=await listenerClosed(fixture.port);if(!listener)errors.push('listener-close-unconfirmed');}catch{errors.push('fixture-close-failed');}}writeOutput('capture-status.json',Buffer.from(JSON.stringify({schema:'ybh-mobile-proof-status/v1',synthetic:true,modelCalls:0,providerCalls:0,apiAvailable:false,apiRequestAttempts:fixture?.apiRequestAttempts??0,fixtureClosed,fixtureListenerClosed:listener,cliClosed,errors:[...errors,...(fixture?.errors??[])]},null,2)+'\n'));}
  return !signal?.aborted&&errors.length===0&&fixture?.errors.length===0&&safe?.step==='completed'&&safe.checks.length===8&&safe.errors.length===0&&fixture.apiRequestAttempts===0&&fixture.names.size===3&&fixtureClosed&&listener&&cliClosed;
 },{runId,signal});
}
