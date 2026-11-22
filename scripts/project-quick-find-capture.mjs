import http from 'node:http';
import net from 'node:net';
import {fork} from 'node:child_process';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdirSync,lstatSync,realpathSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {captureToStaging} from './capture-staging.mjs';
import {stableVisualFile,visualSourceFingerprint} from './visual-build-source.mjs';
const sourceRoot=realpathSync(fileURLToPath(new URL('..',import.meta.url))),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const check=value=>{if(!value)throw Error('Project-find capture contract refused');};
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
export const PROJECT_FIND_IMAGES=Object.freeze([
 {name:'images/project-find-desktop.png',width:1360,height:950,kind:'success'},
 {name:'images/project-find-mobile.png',width:390,height:844,kind:'success'},
 {name:'images/project-find-mobile-landscape.png',width:740,height:390,kind:'success'},
 {name:'images/project-find-desktop-failure.png',width:1360,height:950,kind:'failure'},
 {name:'images/project-find-mobile-failure.png',width:390,height:844,kind:'failure',landscape:true}
].map(Object.freeze));
const sourceFiles=['scripts/verify-project-quick-find.js','scripts/project-quick-find-probe.ts','scripts/project-quick-find-capture.mjs','scripts/project-quick-find-capture.d.mts','scripts/run-project-quick-find-capture.mjs','scripts/run-project-quick-find-capture.d.mts','scripts/run-mobile-runtime-capture.mjs','scripts/mobile-runtime-capture.mjs','scripts/run-contact-capture.mjs','scripts/contact-capture.mjs','scripts/browser-pin.mjs','scripts/run-browser-pin.mjs','scripts/capture-staging.mjs','scripts/artifact-provenance.mjs','scripts/visual-build-source.mjs','server/native-local-file.ts','server/http.ts','server/store.ts','server/history.ts','shared/observation-boundary.mjs','shared/contracts.ts','src/App.tsx','src/mobile/MobileOffice.tsx','src/ProjectQuickFind.tsx','src/project-quick-find.ts','src/quick-project-focus.ts'];
function directory(root,relative){let current=root;for(const part of relative.split('/')){check(/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part));current=path.join(current,part);try{mkdirSync(current);}catch(error){if(error.code!=='EEXIST')throw error;}const stat=lstatSync(current);check(stat.isDirectory()&&!stat.isSymbolicLink()&&realpathSync(current).startsWith(root+path.sep));}return current;}
function prepareInputs(root,runId,buildRoot){
 const relative='output/project-find-inputs/run-'+runId;directory(root,'output/project-find-inputs');mkdirSync(path.join(root,relative));
 const inputs=[],originals=[];let total=0;
 const copy=(base,logical,category)=>{const bytes=stableVisualFile(base,logical,16*1024*1024);check(inputs.length<64&&(total+=bytes.length)<=64*1024*1024);const selected=relative+'/'+category+'/'+logical;directory(root,path.posix.dirname(selected));writeFileSync(path.join(root,selected),bytes,{flag:'wx'});inputs.push(selected);originals.push({base,logical,category,sha256:sha(bytes)});};
 const build=JSON.parse(stableVisualFile(buildRoot,'visual-build.json',1024*1024)),fingerprint=visualSourceFingerprint(sourceRoot);
 check(build.schema==='ybh-visual-build/v1'&&build.bundleVerification==='final-files'&&Object.keys(build).every(key=>['schema','sourceCommit','sourceClean','inputDigest','fixtureDigest','inputCount','inputBytes','node','platform','arch','bundleVerification','files'].includes(key))&&/^v\d+\.\d+\.\d+$/.test(build.node)&&['win32','linux','darwin'].includes(build.platform)&&['x64','arm64','ia32'].includes(build.arch)&&Number.isSafeInteger(build.inputCount)&&build.inputCount>0&&build.inputCount<=20000&&Number.isSafeInteger(build.inputBytes)&&build.inputBytes>=0&&build.inputBytes<=512*1024*1024&&/^[a-f0-9]{64}$/.test(build.fixtureDigest)&&build.sourceClean===true&&fingerprint.sourceClean===true&&fingerprint.inputDigest&&build.sourceCommit===fingerprint.sourceCommit&&build.inputDigest===fingerprint.inputDigest&&Array.isArray(build.files)&&build.files.length>0&&build.files.length<=30);
 copy(buildRoot,'visual-build.json','build');copy(buildRoot,'index.html','build');
 for(const file of build.files){check(file&&Object.keys(file).length===3&&typeof file.path==='string'&&/^(?:assets\/[A-Za-z0-9_.-]+\.(?:js|css)|office-shell-worker\.js)$/.test(file.path)&&/^[a-f0-9]{64}$/.test(file.sha256)&&Number.isSafeInteger(file.bytes)&&file.bytes>0&&file.bytes<=16*1024*1024);copy(buildRoot,file.path,'build');check(originals.at(-1).sha256===file.sha256);}
 for(const file of sourceFiles)copy(sourceRoot,file,'source');for(const file of ['package.json','yarn.lock','vite.config.ts','index.html'])copy(sourceRoot,file,'project');
 return {inputs,originals,fingerprint,source:readFileSync(path.join(sourceRoot,sourceFiles[0]),'utf8')};
}
function origin(value){const u=new URL(value);check(u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port&&!['4310','4311'].includes(u.port)&&Number(u.port)>=1024&&u.pathname==='/'&&!u.username&&!u.password&&!u.search&&!u.hash);return u.origin;}
async function listenerClosed(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',error=>finish(error.code==='ECONNREFUSED'));});}
async function ownedFixture(state,id,buildRoot,signal){
 mkdirSync(state);const nonce=randomBytes(32).toString('hex');
 const child=fork(path.join(sourceRoot,'scripts/project-quick-find-probe.ts'),['--capture-owned'],{cwd:sourceRoot,execArgv:['--import','tsx'],silent:true,env:{...Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^OFFICE_|^NODE_OPTIONS$/i.test(key))),OFFICE_PROJECT_FIND_OWNER:nonce,OFFICE_PROJECT_FIND_ID:id,OFFICE_PROJECT_FIND_STATE:state,OFFICE_PROJECT_FIND_DIST:buildRoot}});
 let output=0,exceeded=false,exited=false,exitCode,proof={beforeDigest:'unknown',afterDigest:'unknown',unchanged:false};
 child.on('message',value=>{if(value?.type==='project-find-fixture-closed'&&value.nonce===nonce&&value.id===id&&value.closed===true&&value.proof&&/^[a-f0-9]{64}$/.test(value.proof.beforeDigest)&&/^[a-f0-9]{64}$/.test(value.proof.afterDigest)&&value.proof.unchanged===true&&value.proof.beforeDigest===value.proof.afterDigest)proof={beforeDigest:value.proof.beforeDigest,afterDigest:value.proof.afterDigest,unchanged:true};});
 const exit=new Promise(resolve=>child.once('exit',code=>{exited=true;exitCode=code;resolve(code);}));
 const close=async()=>{if(exited)return exitCode===0&&proof.unchanged;try{child.send({type:'stop',nonce});}catch{}const code=await Promise.race([exit,new Promise(resolve=>{const timer=setTimeout(()=>resolve('timeout'),8000);timer.unref();})]);if(code==='timeout'){child.kill();await Promise.race([exit,new Promise(resolve=>{const timer=setTimeout(resolve,2000);timer.unref();})]);return false;}return code===0&&proof.unchanged;};
 for(const stream of [child.stdout,child.stderr])stream.on('data',part=>{if((output+=part.length)>256*1024&&!exceeded){exceeded=true;child.kill();}});
 try{const ready=await new Promise((resolve,reject)=>{let done=false;const timer=setTimeout(()=>finish(Error('Fixture startup refused')),15000),abort=()=>finish(Error('Fixture cancelled'));const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};signal?.addEventListener('abort',abort,{once:true});child.once('error',()=>finish(Error('Fixture startup refused')));child.once('exit',()=>finish(Error('Fixture startup refused')));child.on('message',value=>{if(value?.type==='project-find-fixture-ready'&&value.nonce===nonce){try{check(value.id===id&&/^[a-f0-9]{64}$/.test(value.token));finish(undefined,{base:origin(value.base),token:value.token,id});}catch{finish(Error('Fixture identity refused'));}}});if(signal?.aborted)abort();});check(!exceeded);return {...ready,close,outputBounded:()=>!exceeded,proofStatus:()=>({...proof})};}catch{await close();throw Error('Owned project-find fixture unavailable');}
}
async function identity(fixture){const response=await fetch(fixture.base+'/__project-find/identity',{headers:{Authorization:'Bearer '+fixture.token},redirect:'error',signal:AbortSignal.timeout(2000)});check(response.ok);let size=0;const parts=[];for await(const part of response.body){check((size+=part.length)<=4096);parts.push(part);}const value=JSON.parse(Buffer.concat(parts).toString('utf8'));check(value.schema==='ybh-project-find-fixture/v1'&&value.id===fixture.id&&value.synthetic===true&&value.state==='sqlite-synthetic'&&value.projects===15&&value.sessions===31&&value.events===80&&value.modelCalls===0);return value;}
/** Exact five PNG capabilities. Success and failure images have distinct names and requirements. */
export async function projectFindWriter(writeOutput){
 const token=randomBytes(32).toString('hex'),names=new Set(),errors=[];let port=0,total=0;
 const server=http.createServer((req,res)=>{void(async()=>{
  const reject=status=>{res.writeHead(status,{'Content-Type':'application/json'}).end('{"error":"project-find-image-refused"}');};
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.origin||req.method!=='POST'||req.headers.authorization!=='Bearer '+token||req.headers['content-type']!=='application/octet-stream')return reject(403);
  const image=PROJECT_FIND_IMAGES.find(image=>req.url==='/output?name='+encodeURIComponent(image.name));if(!image)return reject(400);
  let n=0;const parts=[];for await(const part of req){if((n+=part.length)>8*1024*1024||total+n>40*1024*1024){errors.push('image-budget');return reject(413);}parts.push(part);}const bytes=Buffer.concat(parts);
  try{check(bytes.length>24&&!names.has(image.name));const decoded=await sharp(bytes,{limitInputPixels:1360*950}).ensureAlpha().raw().toBuffer({resolveWithObject:true}),info=decoded.info;check(info.width===image.width&&info.height===image.height||image.landscape===true&&info.width===740&&info.height===390);check(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));total+=bytes.length;const output=writeOutput(image.name,bytes);names.add(image.name);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({output}));}catch{errors.push('image-refused');reject(400);}
 })().catch(()=>{errors.push('image-request-failed');if(!res.headersSent)res.writeHead(400);res.end();});});
 server.requestTimeout=10000;server.headersTimeout=10000;await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;check(![4310,4311].includes(port));let closing;
 return {endpoint:'http://127.0.0.1:'+port+'/output',token,names,errors,close:()=>closing??=(async()=>{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});return listenerClosed(port);})()};
}
const resultFlags=['bounded10','inputEnterNoSelection','keyboardAndPointerSelection','receivedOffscreenProject','sameNameExactIds','existingQueryReset','providerAndDraftsPreserved','historyPreserved','modifierAndSyntheticIMERefused','lateInputCancelsOnlyFocus','duplicateRegistryExcluded','syntheticDisconnectHolds','sourceUnchanged'];
function safeReport(value,id){
 check(value?.schema==='ybh-project-find-capture-result/v1'&&value.fixtureId===id&&typeof value.passed==='boolean'&&typeof value.browserVersion==='string'&&/^(?:unknown|\d{1,4}(?:\.\d{1,6}){3})$/.test(value.browserVersion)&&value.browserVersion.length<=32);
 if(!value.passed)return {schema:value.schema,fixtureId:id,passed:false,browserVersion:value.browserVersion,failureKind:'verification',synthetic:true};
 const result=value.result;check(result?.passed===true&&Array.isArray(result.results)&&result.results.length===2&&Array.isArray(result.pageErrors)&&result.pageErrors.length===0&&['actualProvider','actualIME','actualNetworkDisconnect','assistiveTechnology','physicalDevice'].every(key=>result[key]===false));
 const results=result.results.map((row,i)=>{check(row&&Object.keys(row).length===17&&row.mobile===!!i&&row.touchSelection===!!i&&resultFlags.every(key=>row[key]===true)&&row.appWrites===0&&row.extraHistoryQueries===0);return {mobile:row.mobile,...Object.fromEntries(resultFlags.map(key=>[key,true])),touchSelection:row.touchSelection,appWrites:0,extraHistoryQueries:0};});
 return {schema:value.schema,fixtureId:id,passed:true,browserVersion:value.browserVersion,synthetic:true,results,actualProvider:false,actualIME:false,actualNetworkDisconnect:false,assistiveTechnology:false,physicalDevice:false};
}
function safeCli(value){if(value===undefined)return {name:'unknown',version:'unknown'};check(value&&Object.keys(value).sort().join(',')==='entrySha256,name,packageSha256,version'&&value.name==='@playwright/cli'&&value.version==='0.1.25'&&[value.entrySha256,value.packageSha256].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)));return {...value,assurance:'selected-files-not-complete-package-authentication'};}
function safeConfig(value){
 if(value===undefined)return {binding:'unknown',processImage:'unknown'};
 const values={browser:{browserName:'chromium',isolated:true,launchOptions:{channel:'chrome',headless:true},contextOptions:{serviceWorkers:'block'}},timeouts:{navigation:15000,action:10000}};
 check(value&&Object.keys(value).sort().join(',')==='actualConfigSha256,binaryBinding,binding,endComparison,environment,globalConfig,processImage,schema,support,values'&&value.schema==='ybh-project-find-cli-config/v1'&&JSON.stringify(value.values)===JSON.stringify(values)&&value.actualConfigSha256===sha(JSON.stringify(values))&&value.globalConfig==='owned-empty'&&value.environment==='child-allowlist'&&value.binding==='declared-channel-only'&&value.processImage==='unknown'&&value.binaryBinding==='unknown'&&['pending','matched','unconfirmed'].includes(value.endComparison));
 const support=value.support,keys=['entrySha256','packageSha256','driverPackageSha256','driverSourceSha256','registrySourceSha256'];check(support&&Object.keys(support).length===7&&support.cliVersion==='0.1.25'&&support.driverVersion==='1.66.0-alpha-2026-11-18'&&keys.every(key=>typeof support[key]==='string'&&/^[a-f0-9]{64}$/.test(support[key])));
 return {...value,values,support:{cliVersion:support.cliVersion,driverVersion:support.driverVersion,...Object.fromEntries(keys.map(key=>[key,support[key]]))}};
}
export async function captureProjectQuickFind({root,invoke,closeCli,ownedSession,cliEvidence,configEvidence,runId=randomUUID(),buildRoot=path.join(sourceRoot,'dist'),signal}){
 check(uuid(runId)&&typeof invoke==='function'&&typeof closeCli==='function'&&/^mobile-capture-[a-f0-9-]{36}$/.test(ownedSession)&&!signal?.aborted);
 safeCli(cliEvidence);safeConfig(configEvidence);
 root=realpathSync(root);buildRoot=realpathSync(buildRoot);const prepared=prepareInputs(root,runId,buildRoot);
 const meta={fixtureId:runId,synthetic:true,sourceCommit:prepared.fingerprint.sourceCommit,invocation:['node','scripts/run-project-quick-find-capture.mjs','--owned-session='+ownedSession],browser:{name:'chromium',version:'unknown'},viewport:{width:1360,height:950,deviceScaleFactor:1},inputs:prepared.inputs};
 return captureToStaging(root,meta,async api=>{
  let fixture,writer,safe;const errors=[];let fixtureClosed=true,writerClosed=true,cliClosed=true,inputsUnchanged=false;
  try{
   fixture=await ownedFixture(path.join(root,'output/capture-staging/run-'+runId+'/fixture-state'),runId,buildRoot,signal);api.writeOutput('fixture-identity.json',Buffer.from(JSON.stringify(await identity(fixture),null,2)+'\n'));writer=await projectFindWriter(api.writeOutput);
   const code=`async page=>{const verifier=(${prepared.source}),version=page.context().browser().version(),browserVersion=typeof version==='string'&&version.length<=32&&/^\\d{1,4}(?:\\.\\d{1,6}){3}$/.test(version)?version:'unknown';try{return {schema:'ybh-project-find-capture-result/v1',fixtureId:${JSON.stringify(runId)},passed:true,browserVersion,result:await verifier(page,{adapter:'ybh-project-find-capture/v1',base:${JSON.stringify(fixture.base)},fixtureId:${JSON.stringify(runId)},fixtureToken:${JSON.stringify(fixture.token)},writeOutput:async(name,bytes)=>{const reply=await fetch(${JSON.stringify(writer.endpoint)}+'?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+${JSON.stringify(writer.token)},'Content-Type':'application/octet-stream'},body:bytes});if(!reply.ok)throw Error('Image write refused');return (await reply.json()).output;}})};}catch{return {schema:'ybh-project-find-capture-result/v1',fixtureId:${JSON.stringify(runId)},passed:false,browserVersion};}}`;
   safe=safeReport(await invoke(code),runId);api.writeOutput('project-find-report.json',Buffer.from(JSON.stringify(safe,null,2)+'\n'));
  }catch{errors.push('capture-failed');}
  finally{if(writer)try{writerClosed=await writer.close()===true;}catch{writerClosed=false;}try{await closeCli();}catch{cliClosed=false;}if(fixture)try{fixtureClosed=await fixture.close()&&await listenerClosed(Number(new URL(fixture.base).port));}catch{fixtureClosed=false;}}
  try{inputsUnchanged=prepared.originals.every(file=>sha(stableVisualFile(file.base,file.logical))===file.sha256)&&visualSourceFingerprint(sourceRoot).inputDigest===prepared.fingerprint.inputDigest;}catch{}
  api.writeOutput('fixture-proof.json',Buffer.from(JSON.stringify({schema:'ybh-project-find-proof/v1',...(fixture?.proofStatus()??{beforeDigest:'unknown',afterDigest:'unknown',unchanged:false})},null,2)+'\n'));
  const trace={schema:'ybh-project-find-source/v1',sourceCommit:prepared.fingerprint.sourceCommit,sourceClean:prepared.fingerprint.sourceClean,inputDigest:prepared.fingerprint.inputDigest,scope:'selected-code-and-built-js-css; not full dependency or original-asset archive',inputs:prepared.originals.map(({logical,category,sha256})=>({logical,category,sha256})),cli:safeCli(cliEvidence),config:safeConfig(configEvidence),endComparison:inputsUnchanged?'matched-checked-inputs-at-end':'unconfirmed',parent:'unknown'};
  api.writeOutput('source-trace.json',Buffer.from(JSON.stringify(trace,null,2)+'\n'));
  api.writeOutput('capture-status.json',Buffer.from(JSON.stringify({schema:'ybh-project-find-capture-status/v1',synthetic:true,modelCalls:0,fixturePort:fixture?Number(new URL(fixture.base).port):null,fixtureClosed,writerClosed,cliClosed,childOutputBounded:fixture?.outputBounded()??true,successImages:PROJECT_FIND_IMAGES.filter(i=>i.kind==='success'&&writer?.names.has(i.name)).length,failureImages:PROJECT_FIND_IMAGES.filter(i=>i.kind==='failure'&&writer?.names.has(i.name)).length,errors:[...errors,...(writer?.errors??[])]},null,2)+'\n'));
  return !!safe?.passed&&PROJECT_FIND_IMAGES.filter(i=>i.kind==='success').every(i=>writer?.names.has(i.name))&&writer.names.size===3&&writer.errors.length===0&&errors.length===0&&fixtureClosed&&writerClosed&&cliClosed&&inputsUnchanged&&fixture.outputBounded();
 },{runId,signal});
}
