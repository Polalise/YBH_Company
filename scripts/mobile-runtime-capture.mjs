import http from 'node:http';
import net from 'node:net';
import {fork,execFileSync} from 'node:child_process';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {mkdirSync,lstatSync,realpathSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {captureToStaging} from './capture-staging.mjs';
import {STAFF_CAPTURE_CHECKS,STAFF_CAPTURE_IMAGES,STAFF_CAPTURE_SOURCES,staffMockRoutePolicy,normalizeStaffCaptureReport} from './staff-capture.mjs';
import {GITHUB_CAPTURE_CHECKS,GITHUB_CAPTURE_IMAGES,GITHUB_CAPTURE_SOURCES,normalizeGitHubCaptureReport} from './github-capture.mjs';
import {MEMORY_CAPTURE_CHECKS,MEMORY_CAPTURE_IMAGES,MEMORY_CAPTURE_SOURCES,normalizeMemoryCaptureReport} from './memory-capture.mjs';
import {OWNED_BUDGET_CAPTURE_CHECKS,OWNED_BUDGET_CAPTURE_IMAGES,OWNED_BUDGET_CAPTURE_SOURCES,normalizeOwnedBudgetCaptureReport} from './owned-budget-capture.mjs';
import {createBudgetFixtureCheckout,budgetFixtureChildEnvironment} from './owned-budget-fixture.mjs';
import {EMPLOYEE_PROFILE_CHECKS,EMPLOYEE_PROFILE_IMAGES,EMPLOYEE_PROFILE_SOURCES,normalizeEmployeeProfileReport} from './employee-profile-capture.mjs';
import {DECLARED_SURFACE_CHECKS,DECLARED_SURFACE_IMAGES,DECLARED_SURFACE_SOURCES,normalizeDeclaredSurfaceReport,decodeDeclaredSurfacePng} from './declared-surface-capture.mjs';
import {stableVisualFile,visualSourceFingerprint} from './visual-build-source.mjs';
const sourceRoot=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v),sha=b=>createHash('sha256').update(b).digest('hex');
const check=(ok)=>{if(!ok)throw Error('Mobile capture contract refused');};
export const ROTATION_CHECKS=Object.freeze(['Touch390 portrait→844 landscape retains mobile mode, selection and detailed view','30-session long-name case; bounded card pages; keyboard focus and no overflow','Nonempty session and room labels stay inside the scene; painted overlays stay in canvas and labels avoid camera controls at maximum zoom','Offscreen compact scene stops drawing']);
const profileDefinitions={
  "runtime": {
    "source": "scripts/verify-mobile-runtime.js",
    "checks": [
      "Explicit light preference keeps selectable state labels without mounting a shared Office canvas or drawing it",
      "Actual App snapshot/SSE: tool/processing/input/failure/unknown Work",
      "320/390/430/680px, search, SSE place/targets, all-species identity, desktop1280, one stream",
      "Returned actor work gesture is waiting; OS reduced motion; actual SSE disconnect/reconnect; mobile online resync",
      "Stale data, Work-only, empty, projection replay and collector failure do not claim live activity",
      "Mobile manual board: draft survives tabs and desktop/mobile boundary without autosave; actual POST/GET/SSE with in-memory store; primary button contrast"
    ],
    "images": [
      {
        "name": "images/compact-390.png",
        "width": 780
      },
      {
        "name": "images/detail-390.png",
        "width": 780
      },
      {
        "name": "images/desktop-1280.png",
        "width": 2560
      },
      {
        "name": "images/tasks-390.png",
        "width": 780
      }
    ],
    "viewport": {
      "width": 390,
      "height": 844,
      "deviceScaleFactor": 2
    },
    "schema": "ybh-mobile-runtime-profile/v1"
  },
  "runtime-errors": {
    "source": "scripts/verify-mobile-runtime-errors.js",
    "checks": [
      "required image404: explicit error, no infinite loading or SSE retry storm, retry recovery",
      "image decode failure: explicit error, no infinite loading or SSE retry storm, retry recovery",
      "architecture metadata503: explicit error, no infinite loading or SSE retry storm, retry recovery",
      "pending image timeout: explicit error, no infinite loading or SSE retry storm, retry recovery",
      "Card portrait404: readable text fallback and explicit retry",
      "Initial snapshot503: truthful error and reconnect recovery"
    ],
    "images": [
      {
        "name": "images/error-image.png",
        "width": 780
      },
      {
        "name": "images/error-decode.png",
        "width": 780
      },
      {
        "name": "images/error-timeout.png",
        "width": 780
      },
      {
        "name": "images/error-architecture.png",
        "width": 780
      }
    ],
    "viewport": {
      "width": 390,
      "height": 844,
      "deviceScaleFactor": 2
    },
    "schema": "ybh-mobile-runtime-profile/v1"
  },
  "waiting": {
    "source": "scripts/verify-mobile-waiting.js",
    "checks": [
      "Connection-only refresh preserves document, project/search/tab/selection/Korean draft/scroll; rapid taps cause one GET and one SSE",
      "Refresh503 retains existing screen and draft; explicit retry recovers",
      "Manual refresh pending has 10s deadline and recovers without navigation",
      "Three missing-place seats plus overflow link; no neutral rooms; authored blink; reduced motion and offscreen stop",
      "Four new species compose in detail; other species retain own static art; 320/390/430px no overflow",
      "Future records remain static and only selected; Work metadata never enters waiting seats"
    ],
    "images": [
      {
        "name": "images/compact-390.png",
        "width": 780
      },
      {
        "name": "images/waiting-390.png",
        "width": 780
      },
      {
        "name": "images/detail-390.png",
        "width": 780
      },
      {
        "name": "images/detail-320.png",
        "width": 640
      },
      {
        "name": "images/desktop-1280.png",
        "width": 2560
      }
    ],
    "viewport": {
      "width": 390,
      "height": 844,
      "deviceScaleFactor": 2
    },
    "schema": "ybh-mobile-runtime-profile/v1"
  },
  "waiting-errors": {
    "source": "scripts/verify-mobile-waiting-errors.js",
    "checks": [
      "Missing thinking frame shows explicit retry and preserves text; motion stops; cache-busted retry restores all visible asset layers",
      "Desktop/mobile boundary preserves mobile detail with unique IDs and shared stream"
    ],
    "images": [
      {
        "name": "images/asset-error-390.png",
        "width": 780
      }
    ],
    "viewport": {
      "width": 390,
      "height": 844,
      "deviceScaleFactor": 2
    },
    "schema": "ybh-mobile-runtime-profile/v1"
  },
  "layout": {
    "source": "scripts/verify-mobile-layout-fix.js",
    "checks": [
      "Uneven Korean title/task lengths keep image and title top aligned at320/360px",
      "740x360 first employee name fully above fixed nav; filters collapsed;44px refresh/filter/navigation targets",
      "Disclosure opens project/search; applied marker, project/query/selected session/detail tab survive rotation",
      "Portrait keyboard-height340px keeps search visible; rotation preserves text and compact568x320 content",
      "Empty filter state and keyboard Enter disclosure work",
      "Desktop→mobile landscape reactivation resynchronizes disclosure media state"
    ],
    "images": [
      {
        "name": "images/portrait-360.png",
        "width": 1080
      },
      {
        "name": "images/portrait-320.png",
        "width": 960
      },
      {
        "name": "images/landscape-740.png",
        "width": 2220
      },
      {
        "name": "images/landscape-568.png",
        "width": 1704
      },
      {
        "name": "images/empty-landscape.png",
        "width": 2220
      }
    ],
    "viewport": {
      "width": 360,
      "height": 740,
      "deviceScaleFactor": 3
    },
    "schema": "ybh-mobile-runtime-profile/v1"
  }
};
profileDefinitions['owned-budget']={source:'scripts/verify-owned-budgets.js',checks:OWNED_BUDGET_CAPTURE_CHECKS,images:OWNED_BUDGET_CAPTURE_IMAGES,selectedSources:OWNED_BUDGET_CAPTURE_SOURCES,bootstrap:'tsx',viewport:{width:1440,height:1000,deviceScaleFactor:1},schema:'ybh-owned-budget-capture/v1'};
profileDefinitions.github={source:'scripts/verify-github.js',checks:GITHUB_CAPTURE_CHECKS,images:GITHUB_CAPTURE_IMAGES,selectedSources:GITHUB_CAPTURE_SOURCES,bootstrap:'tsx',viewport:{width:1360,height:950,deviceScaleFactor:1},schema:'ybh-github-capture/v1'};
profileDefinitions.memory={source:'scripts/verify-memory.js',checks:MEMORY_CAPTURE_CHECKS,images:MEMORY_CAPTURE_IMAGES,selectedSources:MEMORY_CAPTURE_SOURCES,bootstrap:'tsx',viewport:{width:1440,height:1000,deviceScaleFactor:1},schema:'ybh-memory-capture/v1'};
profileDefinitions.staff={source:'scripts/verify-staff.js',checks:STAFF_CAPTURE_CHECKS,images:STAFF_CAPTURE_IMAGES,selectedSources:STAFF_CAPTURE_SOURCES,bootstrap:'tsx',viewport:{width:1360,height:950,deviceScaleFactor:1},schema:'ybh-staff-capture/v1'};
profileDefinitions['employee-profile']={source:'scripts/verify-employee-profile.js',checks:EMPLOYEE_PROFILE_CHECKS,images:EMPLOYEE_PROFILE_IMAGES,selectedSources:EMPLOYEE_PROFILE_SOURCES,viewport:{width:1440,height:1000,deviceScaleFactor:1},schema:'ybh-employee-profile-capture/v1'};
profileDefinitions['declared-surface']={source:'scripts/verify-declared-execution-surface.js',checks:DECLARED_SURFACE_CHECKS,images:DECLARED_SURFACE_IMAGES,selectedSources:DECLARED_SURFACE_SOURCES,viewport:{width:1360,height:950,deviceScaleFactor:1},schema:'ybh-declared-surface-capture/v1'};
profileDefinitions.rotation={source:'scripts/verify-mobile-runtime-rotation.js',checks:ROTATION_CHECKS,images:[{name:'images/phone-landscape.png',width:1688}],viewport:{width:390,height:844,deviceScaleFactor:2},schema:'ybh-mobile-runtime-rotation/v1'};
for(const p of Object.values(profileDefinitions)){Object.freeze(p.checks);p.images.forEach(Object.freeze);Object.freeze(p.images);Object.freeze(p.viewport);Object.freeze(p);}
export const MOBILE_CAPTURE_PROFILES=Object.freeze(profileDefinitions);
const selectedProfile=name=>{check(typeof name==='string'&&Object.hasOwn(MOBILE_CAPTURE_PROFILES,name));return MOBILE_CAPTURE_PROFILES[name];};
const sourceFiles=['scripts/verify-mobile-runtime-rotation.js','scripts/mobile-runtime-probe.ts','scripts/mobile-runtime-capture.mjs','scripts/mobile-runtime-capture.d.mts','scripts/run-mobile-runtime-capture.mjs','scripts/run-mobile-runtime-capture.d.mts','scripts/run-contact-capture.mjs','scripts/contact-capture.mjs','scripts/capture-staging.mjs','scripts/artifact-provenance.mjs','scripts/visual-build-source.mjs','src/App.tsx','src/mobile/MobileOffice.tsx','src/mobile/MobileScene.tsx','src/Office.tsx','src/DisplayControls.tsx','src/display-preference.ts','src/style.css','shared/contracts.ts','server/http.ts','server/store.ts','server/native-local-file.ts','shared/observation-boundary.mjs'];
function directory(root,relative){let current=root;for(const part of relative.split('/')){check(/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part));current=path.join(current,part);try{mkdirSync(current);}catch(error){if(error.code!=='EEXIST')throw error;}const info=lstatSync(current);check(info.isDirectory()&&!info.isSymbolicLink()&&realpathSync(current).startsWith(root+path.sep));}return current;}
function prepareInputs(root,runId,buildRoot,profile){
 const relative='output/mobile-capture-inputs/run-'+runId;directory(root,'output/mobile-capture-inputs');mkdirSync(path.join(root,relative));
 const inputs=[],originals=[];let totalBytes=0;const copy=(base,logical,category,max=16*1024*1024)=>{const bytes=stableVisualFile(base,logical,max);check(inputs.length<64&&(totalBytes+=bytes.length)<=64*1024*1024);const output=relative+'/'+category+'/'+logical;directory(root,path.posix.dirname(output));writeFileSync(path.join(root,output),bytes,{flag:'wx'});inputs.push(output);originals.push({base,logical,category,sha256:sha(bytes)});};
 const build=JSON.parse(stableVisualFile(buildRoot,'visual-build.json',1024*1024));
 check(build.schema==='ybh-visual-build/v1'&&build.bundleVerification==='final-files'&&Object.keys(build).every(key=>['schema','sourceCommit','sourceClean','inputDigest','fixtureDigest','inputCount','inputBytes','node','platform','arch','bundleVerification','files'].includes(key))&&typeof build.sourceClean==='boolean'&&/^v\d+\.\d+\.\d+$/.test(build.node)&&['win32','linux','darwin'].includes(build.platform)&&['x64','arm64','ia32'].includes(build.arch)&&Number.isSafeInteger(build.inputCount)&&build.inputCount>0&&build.inputCount<=20000&&Number.isSafeInteger(build.inputBytes)&&build.inputBytes>=0&&build.inputBytes<=512*1024*1024&&/^[a-f0-9]{64}$/.test(build.fixtureDigest)&&Array.isArray(build.files)&&build.files.length>0&&build.files.length<=30);
 const fingerprint=visualSourceFingerprint(sourceRoot);check(build.sourceClean===true&&fingerprint.sourceClean===true&&fingerprint.inputDigest&&build.sourceCommit===fingerprint.sourceCommit&&build.inputDigest===fingerprint.inputDigest);
 copy(buildRoot,'visual-build.json','build');copy(buildRoot,'index.html','build');
 for(const file of build.files){check(Object.keys(file).length===3&&typeof file.path==='string'&&/^(?:assets\/[A-Za-z0-9_.-]+\.(?:js|css)|office-shell-worker\.js)$/.test(file.path)&&/^[a-f0-9]{64}$/.test(file.sha256)&&Number.isSafeInteger(file.bytes)&&file.bytes>0&&file.bytes<=16*1024*1024);copy(buildRoot,file.path,'build');check(originals.at(-1).sha256===file.sha256);}
 for(const file of [profile.source,...(profile.selectedSources??sourceFiles.slice(1))])copy(sourceRoot,file,'source');for(const file of ['package.json','yarn.lock','vite.config.ts','index.html'])copy(sourceRoot,file,'project');check(inputs.length<=64);
 return {inputs,originals,fingerprint,source:readFileSync(path.join(sourceRoot,profile.source),'utf8')};
}
function origin(value){const url=new URL(value);check(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&!['4310','4311'].includes(url.port)&&Number(url.port)>=1024&&url.pathname==='/'&&!url.username&&!url.password&&!url.search&&!url.hash);return url.origin;}
async function ownedFixture(stateRoot,id,signal,buildRoot,budgetCheckout){
 const nonce=randomBytes(32).toString('hex'),child=fork(path.join(sourceRoot,'scripts/mobile-runtime-probe.ts'),['--capture-owned'],{cwd:sourceRoot,execArgv:['--import','tsx'],silent:true,env:{...budgetFixtureChildEnvironment(process.env,budgetCheckout),OFFICE_CAPTURE_OWNER:nonce,OFFICE_CAPTURE_ID:id,OFFICE_CAPTURE_STATE_ROOT:stateRoot,OFFICE_CAPTURE_DIST_ROOT:buildRoot}});let outputBytes=0,outputExceeded=false,exited=false,exitCode;
 const exit=new Promise(resolve=>child.once('exit',code=>{exited=true;exitCode=code;resolve(code);}));
 const close=async()=>{if(exited)return exitCode===0;try{child.send({type:'stop',nonce});}catch{}const code=await Promise.race([exit,new Promise(resolve=>{const timer=setTimeout(()=>resolve('timeout'),8000);timer.unref();})]);if(code==='timeout'){child.kill();await exit;return false;}return code===0;};
 for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{outputBytes+=chunk.length;if(outputBytes>256*1024&&!outputExceeded){outputExceeded=true;child.kill();}});
 let ready;try{ready=await new Promise((resolve,reject)=>{
  let settled=false;const timer=setTimeout(()=>done(Error('Fixture startup failed')),15000),stop=()=>done(Error('Fixture cancelled'));
  const done=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);error?reject(error):resolve(value);};
  signal?.addEventListener('abort',stop,{once:true});child.once('error',()=>done(Error('Fixture startup failed')));child.once('exit',()=>done(Error('Fixture startup failed')));
  child.on('message',value=>{if(value?.type==='mobile-fixture-ready'&&value.nonce===nonce){try{check(value.id===id&&typeof value.token==='string'&&/^[a-f0-9]{64}$/.test(value.token));done(undefined,{base:origin(value.base),token:value.token,id});}catch{done(Error('Fixture identity failed'));}}});if(signal?.aborted)stop();
 });check(!outputExceeded);}
 catch{await close();throw Error('Owned synthetic fixture unavailable');}
 return {...ready,close,outputBounded:()=>!outputExceeded};
}
async function listenerClosed(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1000,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',error=>finish(error.code==='ECONNREFUSED'));});}
async function identity(fixture){const response=await fetch(fixture.base+'/__probe/capture-identity',{headers:{Authorization:'Bearer '+fixture.token},redirect:'error',signal:AbortSignal.timeout(2000)});check(response.ok);let n=0;const parts=[];for await(const bytes of response.body){check((n+=bytes.length)<=4096);parts.push(bytes);}const value=JSON.parse(Buffer.concat(parts).toString('utf8'));check(value.kind==='ybh-mobile-runtime-capture/v1'&&value.id===fixture.id&&value.synthetic===true&&value.state==='memory'&&value.modelCalls===0&&value.surface==='mobile-runtime-built-ui'&&value.scenarioProtocol==='mobile-runtime/v1');return {kind:value.kind,id:value.id,synthetic:true,state:'memory',modelCalls:0,surface:value.surface,scenarioProtocol:value.scenarioProtocol};}
/** Output capability is scoped to one named PNG. This trusted producer is not a browser sandbox. */
export async function mobileCaptureWriter(writeOutput,profileName='rotation'){
 const profile=selectedProfile(profileName);
 const token=randomBytes(32).toString('hex'),names=new Set(),errors=[];let port=0;
 const server=http.createServer((req,res)=>{void(async()=>{
  const reject=status=>{res.writeHead(status,{'Content-Type':'application/json'}).end('{"error":"capture-write-refused"}');};
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port||req.headers.origin||req.method!=='POST'||req.headers.authorization!=='Bearer '+token||req.headers['content-type']!=='application/octet-stream')return reject(403);
  const image=profile.images.find(image=>req.url==='/output?name='+encodeURIComponent(image.name));if(!image)return reject(400);
  const parts=[];let n=0;for await(const part of req){if((n+=part.length)>16*1024*1024){errors.push('image-budget');return reject(413);}parts.push(part);}const bytes=Buffer.concat(parts);
  try{if(['declared-surface','employee-profile','staff','memory','owned-budget','github'].includes(profileName))await decodeDeclaredSurfacePng(bytes,image);else check(bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)===image.width&&bytes.readUInt32BE(20)>0&&bytes.readUInt32BE(20)<=16000);const name=image.name;check(!names.has(name));const output=writeOutput(name,bytes);names.add(name);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({output}));}catch{errors.push('image-refused');reject(400);}
 })().catch(()=>{errors.push('write-request-failed');if(!res.headersSent)res.writeHead(400);res.end();});});
 server.requestTimeout=10000;server.headersTimeout=10000;await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});port=server.address().port;
 return {endpoint:'http://127.0.0.1:'+port+'/output',token,names,errors,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
/** Each acquired owner is closed independently; failure never skips another owner. */
export async function closeMobileCaptureOwners({writer,closeCli,fixture}){
 const result={writerClosed:!writer,cliClosed:false,fixtureClosed:!fixture,errors:[]};
 if(writer)try{await writer.close();check(await listenerClosed(Number(new URL(writer.endpoint).port)));result.writerClosed=true;}catch{result.errors.push('writer-close-failed');}
 try{await closeCli();result.cliClosed=true;}catch{result.errors.push('cli-close-failed');}
 if(fixture)try{check(await fixture.close()===true);check(await listenerClosed(Number(new URL(fixture.base).port)));result.fixtureClosed=true;}catch{result.errors.push('fixture-close-failed');}
 return result;
}
function safeReport(value,id,profileName){if(profileName==='github')return normalizeGitHubCaptureReport(value,id);if(profileName==='owned-budget')return normalizeOwnedBudgetCaptureReport(value,id);if(profileName==='memory')return normalizeMemoryCaptureReport(value,id);if(profileName==='staff')return normalizeStaffCaptureReport(value,id);if(profileName==='employee-profile')return normalizeEmployeeProfileReport(value,id);if(profileName==='declared-surface')return normalizeDeclaredSurfaceReport(value,id);const profile=selectedProfile(profileName);const step=value?.step??'unknown',failureKind=value?.failureKind??'none';let diagnostics,profileDiagnostics,injections;if(value?.profileDiagnostics){const d=value.profileDiagnostics,keys=['canvasCount','cards','waiting','images','loadedImages','fallbackImages','sceneErrors','viewportWidth','viewportHeight','navTop','firstNameBottom','refreshWidth','refreshHeight','navHeight'];check(Object.keys(d).length===keys.length+2&&keys.every(k=>Number.isSafeInteger(d[k])&&Math.abs(d[k])<=20000)&&typeof d.mobileVisible==='boolean'&&typeof d.hidden==='boolean');profileDiagnostics=Object.fromEntries([...keys,'mobileVisible','hidden'].map(k=>[k,d[k]]));}if(value?.injections){const paths=['/office-assets/full-v3/floor/oak-room-floor-v1@2x.png','/office-assets/full-v3/catalog.runtime.json','/office-assets/mobile-waiting-v1/cat/think-0.png'];check(Array.isArray(value.injections)&&value.injections.length<=6&&value.injections.every(i=>i&&Object.keys(i).length===2&&paths.includes(i.path)&&Number.isSafeInteger(i.attempts)&&i.attempts>=0&&i.attempts<=2000));injections=value.injections.map(i=>({path:i.path,attempts:i.attempts}));}if(value?.diagnostics){const d=value.diagnostics,numbers=['canvasCount','canvasTop','canvasBottom','canvasWidth','canvasHeight','viewportHeight','actors','overlays'];check(numbers.every(k=>Number.isSafeInteger(d[k])&&Math.abs(d[k])<=20000)&&typeof d.mobileVisible==='boolean'&&typeof d.selected==='boolean'&&['office','employees','tasks','unknown'].includes(d.tab)&&['ready','loading','degraded','unknown'].includes(d.asset));diagnostics=Object.fromEntries([...numbers,'mobileVisible','selected','tab','asset'].map(k=>[k,d[k]]));}check((['unknown','bootstrap','navigation','mobile-mount','full-selector','full-canvas','selection','rotation','image-write','paging','zoom','offscreen','completed'].includes(step)||/^phase-[0-9]{1,3}$/.test(step))&&['none','timeout','selector-strict','verification'].includes(failureKind));check(value?.schema===profile.schema&&value.fixtureId===id&&value.synthetic===true&&value.case===profileName&&Array.isArray(value.checks)&&value.checks.length<=profile.checks.length&&value.checks.every((v,i)=>v===profile.checks[i])&&Array.isArray(value.errors)&&value.errors.length<=8&&value.errors.every(v=>['page-error','verification-failed','context-close-failed'].includes(v))&&typeof value.browserVersion==='string'&&/^[A-Za-z0-9][A-Za-z0-9._ +:-]{0,99}$/.test(value.browserVersion));return {...(diagnostics?{diagnostics}:{}),...(profileDiagnostics?{profileDiagnostics}:{}),...(injections?{injections}:{}),step,failureKind,schema:value.schema,fixtureId:id,synthetic:true,case:profileName,checks:[...value.checks],errors:[...value.errors],browserVersion:value.browserVersion,scope:`Chromium touch/DPR${profile.viewport.deviceScaleFactor} emulation; physical device and full visual acceptance unverified`};}
export async function captureMobileRuntimeProfile({profile:profileName='rotation',root,invoke,closeCli,ownedSession,runId=randomUUID(),signal,cliEvidence,buildRoot=path.join(sourceRoot,'dist')}){
 const profile=selectedProfile(profileName);
 check(uuid(runId)&&typeof invoke==='function'&&typeof closeCli==='function'&&typeof ownedSession==='string'&&/^mobile-capture-[a-f0-9-]{36}$/.test(ownedSession)&&!signal?.aborted);
 if(cliEvidence)check(cliEvidence.name==='@playwright/cli'&&typeof cliEvidence.version==='string'&&/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(cliEvidence.version)&&[cliEvidence.entrySha256,cliEvidence.packageSha256].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)));
 root=realpathSync(root);buildRoot=realpathSync(buildRoot);const prepared=prepareInputs(root,runId,buildRoot,profile);
 const meta={fixtureId:runId,synthetic:true,sourceCommit:prepared.fingerprint.sourceCommit,invocation:['node',...(profile.bootstrap==='tsx'?['--import','tsx']:[]),'scripts/run-mobile-runtime-capture.mjs','--case='+profileName,'--owned-session='+ownedSession],browser:{name:'chromium',version:'unknown'},viewport:profile.viewport,inputs:prepared.inputs};
 return captureToStaging(root,meta,async api=>{
  let fixture,writer,safe,budgetEvidence;const errors=[];let fixtureClosed=true,writerClosed=true,cliClosed=true,inputsUnchanged=false;
  try{
   const stateRoot=path.join(root,'output/capture-staging/run-'+runId+'/'+(profileName==='owned-budget'?'runtime-state':'fixture-state'));const budgetCheckout=profileName==='owned-budget'?await createBudgetFixtureCheckout({stateRoot,id:runId,signal}):undefined;budgetEvidence=budgetCheckout?.evidence;fixture=await ownedFixture(stateRoot,runId,signal,buildRoot,budgetCheckout?.checkout);const identified=await identity(fixture);api.writeOutput('fixture-identity.json',Buffer.from(JSON.stringify(identified,null,2)+'\n'));writer=await mobileCaptureWriter(api.writeOutput,profileName);
   const code=`async ownedPage=>{const verifier=(${prepared.source});return verifier(ownedPage,{adapter:'ybh-mobile-runtime-capture/v1',case:${JSON.stringify(profileName)},base:${JSON.stringify(fixture.base)},fixtureId:${JSON.stringify(runId)},fixtureToken:${JSON.stringify(fixture.token)}${profileName==='staff'?',mockRoutePolicy:('+staffMockRoutePolicy.toString()+')':''},writeOutput:async(name,bytes)=>{const response=await fetch(${JSON.stringify(writer.endpoint)}+'?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+${JSON.stringify(writer.token)},'Content-Type':'application/octet-stream'},body:bytes});if(!response.ok)throw Error('Staged image write failed');return (await response.json()).output;}});}`;
   safe=safeReport((await invoke(code))?.report,runId,profileName);api.writeOutput(profileName+'-report.json',Buffer.from(JSON.stringify(safe,null,2)+'\n'));
  }catch{errors.push('capture-failed');}
  finally{const closed=await closeMobileCaptureOwners({writer,closeCli,fixture});writerClosed=closed.writerClosed;cliClosed=closed.cliClosed;fixtureClosed=closed.fixtureClosed;errors.push(...closed.errors);}
  try{inputsUnchanged=prepared.originals.every(file=>sha(stableVisualFile(file.base,file.logical))===file.sha256)&&visualSourceFingerprint(sourceRoot).inputDigest===prepared.fingerprint.inputDigest;}catch{}if(!inputsUnchanged)errors.push('inputs-changed');
  const endSource=['declared-surface','employee-profile','staff','memory','owned-budget','github'].includes(profileName)?visualSourceFingerprint(sourceRoot):undefined;if(endSource&&(!endSource.sourceClean||endSource.sourceCommit!==prepared.fingerprint.sourceCommit||endSource.inputDigest!==prepared.fingerprint.inputDigest)){inputsUnchanged=false;errors.push('inputs-changed');}
  const trace={...(endSource?{family:profileName==='github'?'github-synthetic-observation':profileName==='owned-budget'?'owned-budget-synthetic':profileName==='memory'?'memory-search-review':profileName==='staff'?'staff-links-notes':profileName==='employee-profile'?'employee-profile':'declared-execution-surface',endSource}:{}),schema:'ybh-mobile-capture-source/v1',sourceCommit:prepared.fingerprint.sourceCommit,sourceClean:prepared.fingerprint.sourceClean,inputDigest:prepared.fingerprint.inputDigest,cli:cliEvidence?{name:cliEvidence.name,version:cliEvidence.version,entrySha256:cliEvidence.entrySha256,packageSha256:cliEvidence.packageSha256,assurance:'selected-files-not-complete-package-authentication',...(endSource?{selectedDriver:cliEvidence.selectedDriver??null,ownership:cliEvidence.ownership??null}:{} )}:{name:'unknown',version:'unknown'},scope:'selected-code-and-built-js-css; not complete dependency or asset-original archive',inputs:prepared.originals.map(({logical,category,sha256})=>({logical,category,sha256})),endComparison:inputsUnchanged?'matched-checked-inputs-at-end':'unconfirmed'};api.writeOutput('source-trace.json',Buffer.from(JSON.stringify(trace,null,2)+'\n'));
  api.writeOutput('capture-status.json',Buffer.from(JSON.stringify({schema:'ybh-mobile-capture-status/v1',synthetic:true,modelCalls:0,fixturePort:fixture?Number(new URL(fixture.base).port):null,fixtureClosed,fixtureListenerClosed:fixtureClosed,writerClosed,cliClosed,childOutputBounded:fixture?.outputBounded()??true,...(profileName==='owned-budget'?{syntheticCheckout:budgetEvidence??null}:{}),errors:[...errors,...(writer?.errors??[])]},null,2)+'\n'));
  return !!safe&&safe.errors.length===0&&safe.checks.length===profile.checks.length&&writer?.names.size===profile.images.length&&profile.images.every(image=>writer.names.has(image.name))&&writer.errors.length===0&&errors.length===0&&writerClosed&&fixtureClosed&&cliClosed&&fixture.outputBounded()&&inputsUnchanged;
 },{runId,signal});
}
export function captureMobileRuntimeRotation(options){return captureMobileRuntimeProfile({...options,profile:'rotation'});}
/** CLI writes only in this registered linked checkout; other programmatic roots are trusted producer test destinations. */
export function mobileCaptureRoot(root){root=realpathSync(root);check(root===sourceRoot&&lstatSync(path.join(root,'.git')).isFile());const env={...Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_'))),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'};const listing=execFileSync('git',['--no-replace-objects','-c','core.fsmonitor=false','-c','protocol.allow=never','-C',root,'worktree','list','--porcelain'],{env,windowsHide:true,timeout:5000,maxBuffer:1024*1024}).toString('utf8'),key=v=>process.platform==='win32'?path.resolve(v).toLowerCase():path.resolve(v);check(listing.split('\n').some(line=>line.startsWith('worktree ')&&key(line.slice(9))===key(root)));return root;}
