import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {createLibraryRuntimeFixture} from '../scripts/library-runtime-probe.ts';
import {cameraImageWriter,OFFICE_CAMERA_IMAGES,captureOfficeCamera,cameraInputReadLimit,cameraPanDiagnostic,cameraMobileDiagnostic,cameraSourceEndMatches} from '../scripts/office-camera-capture.mjs';
import {projectFindCliSession} from '../scripts/run-project-quick-find-capture.mjs';
import {visualSourceFingerprint} from '../scripts/visual-build-source.mjs';
import {validate} from '../scripts/artifact-provenance.mjs';
const exec=promisify(execFile),sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
async function workspace(){const root=await mkdtemp(path.join(tmpdir(),'camera-capture-')),dist=path.join(root,'dist');await mkdir(dist);await writeFile(path.join(dist,'index.html'),'<title>Explicit synthetic camera unit build</title>');return {root,dist};}
test('library import has no startup/write/environment changes even without legacy CLI args',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'camera-import-'));
 try{const module=pathToFileURL(path.resolve('scripts/library-runtime-probe.ts')).href,loader=pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href;const result=await exec(process.execPath,['--import',loader,'--input-type=module','-e',`const before=JSON.stringify(process.env);await import(${JSON.stringify(module)});if(before!==JSON.stringify(process.env)||process._getActiveHandles().some(handle=>handle.constructor.name==='Server'))throw Error('Import side effect');console.log('import-ok');`],{cwd:root,windowsHide:true,timeout:10000,maxBuffer:65536});assert.equal(result.stdout.trim(),'import-ok');assert.deepEqual(await readdir(root),[]);}finally{await rm(root,{recursive:true,force:true});}
});
test('documented Node tsx entry reaches its fixed argument refusal without JSON import errors, writes or browser startup',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'camera-entry-'));
 try{const loader=pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href;await assert.rejects(exec(process.execPath,['--import',loader,path.resolve('scripts/run-office-camera-capture.mjs')],{cwd:root,windowsHide:true,timeout:10000,maxBuffer:65536}),error=>{const result=error as Error&{code:number;stdout:string;stderr:string};assert.equal(result.code,1);assert.equal(result.stdout,'');const diagnostic=JSON.parse(result.stderr.trim());assert.equal(diagnostic.error,'office-camera-capture-failed');assert.ok(diagnostic.hint.includes('node --import tsx'));return true;});assert.deepEqual(await readdir(root),[]);}finally{await rm(root,{recursive:true,force:true});}
});
test('camera capture mode owns token/port/memory state and keeps the legacy contact factory independent',async()=>{
 const work=await workspace(),a=await createLibraryRuntimeFixture({distRoot:work.dist,capture:true}),b=await createLibraryRuntimeFixture({distRoot:work.dist});
 try{
 assert.ok(a.capture);assert.equal(b.capture,undefined);assert.notEqual(a.port,b.port);assert.ok(![4310,4311].includes(a.port));assert.equal((await fetch(a.base+'/api/snapshot')).status,403);assert.equal((await fetch(a.base+'/__probe/capture-identity')).status,403);
 const headers={Authorization:'Bearer '+a.capture!.token},response=await fetch(a.base+'/__probe/capture-identity',{headers}),identity=await response.json();assert.equal(response.status,200);assert.equal(identity.id,a.id);assert.equal(identity.captureMode,'office-camera/v1');assert.equal(identity.database,false);assert.equal(identity.modelCalls,0);assert.equal(identity.state,'memory');assert.equal(identity.rooms.length,12);assert.equal(JSON.stringify(identity).includes(a.capture!.token),false);
 assert.equal((await fetch(b.base+'/__probe/capture-identity')).status,200);const before=b.snapshot();assert.equal(a.snapshot().sessions.length,4);
 for(const name of ['reset','reverse','development','move','server','floor-24'])assert.equal((await fetch(a.base+'/__probe/scenario?name='+name,{headers})).status,200);
 assert.equal(a.snapshot().sessions.length,24);assert.deepEqual(b.snapshot(),before);const state=a.snapshot();assert.equal((await fetch(a.base+'/__probe/scenario?name=reset',{headers:{...headers,Origin:'http://foreign.invalid'}})).status,403);assert.equal((await fetch(a.base+'/__probe/scenario?name=reset',{method:'POST',headers})).status,403);assert.equal((await fetch(a.base+'/__probe/scenario?name=unknown',{headers})).status,400);assert.deepEqual(a.snapshot(),state);
 await a.close();await a.close();assert.deepEqual(a.capture!.cleanupStatus(),{clientsClosed:true,listenerClosed:true});await assert.rejects(fetch(a.base));assert.equal((await fetch(b.base+'/api/snapshot')).status,200);
 }finally{await a.close();await b.close();await rm(work.root,{recursive:true,force:true});}
});
test('source end requires clean and identical HEAD/digest; archive remaining budget is enforced before each read',()=>{
 const start={sourceCommit:'a'.repeat(40),sourceClean:true,inputDigest:'b'.repeat(64)};assert.equal(cameraSourceEndMatches(start,{...start}),true);
 for(const end of [{...start,sourceClean:false},{...start,sourceCommit:'c'.repeat(40)},{...start,inputDigest:'d'.repeat(64)},{...start,inputDigest:null}])assert.equal(cameraSourceEndMatches(start,end),false);assert.equal(cameraSourceEndMatches({...start,sourceClean:false},start),false);
 assert.equal(cameraInputReadLimit(16*1024*1024,63*1024*1024,63),1024*1024);assert.equal(cameraInputReadLimit(65536,64*1024*1024-1,20),1);for(const args of [[1,64*1024*1024,0],[1,0,64],[17*1024*1024,0,0],[1,-1,0]])assert.throws(()=>cameraInputReadLimit(args[0],args[1],args[2]));
});
test('a failed SSE end still destroys the owned stream and closes the listener; success flags remain conservative',async()=>{
 const work=await workspace(),fixture=await createLibraryRuntimeFixture({distRoot:work.dist,capture:true}),original=http.ServerResponse.prototype.end;let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
 try{
 const response=await fetch(fixture.base+'/api/events',{headers:{Authorization:'Bearer '+fixture.capture!.token}});assert.equal(response.status,200);reader=response.body!.getReader();void reader.closed.catch(()=>{});await reader.read();
 (http.ServerResponse.prototype as any).end=function(...args:any[]){if(this.req?.headers.host===new URL(fixture.base).host&&this.req?.url?.startsWith('/api/events'))throw Error('OWNED_END_FAILURE');return original.apply(this,args as any);};
 await assert.rejects(fixture.close(),/cleanup unconfirmed/);assert.deepEqual(fixture.capture!.cleanupStatus(),{clientsClosed:false,listenerClosed:true});await assert.rejects(fetch(fixture.base));
 }finally{http.ServerResponse.prototype.end=original;await fixture.close().catch(()=>{});await reader?.cancel().catch(()=>{});await rm(work.root,{recursive:true,force:true});}
});
test('legacy verifier and forbidden base refuse before reading browser or writing captures',async()=>{
 const source=await readFile('scripts/verify-office-camera.js','utf8'),verifier=Function('return ('+source+')')();let touched=0;const page=new Proxy({},{get(){touched++;throw Error('Must not access');}});
 await assert.rejects(verifier(page),/direct fixed-path capture is disabled/);assert.equal(touched,0);for(const base of ['http://127.0.0.1:4310','http://127.0.0.1:4311','https://outside.invalid'])await assert.rejects(verifier(page,{adapter:'ybh-office-camera-capture/v1',fixtureId:randomUUID(),fixtureToken:'a'.repeat(64),base,writeOutput:()=>{touched++;}}));assert.equal(touched,0);
});
test('five PNG capabilities fully decode and reject auth, traversal, wrong dimensions, truncation, duplicates and budget overflow',async()=>{
 const outputs=new Map<string,Buffer>(),writer=await cameraImageWriter((name,bytes)=>{outputs.set(name,bytes);return 'owned/'+name;});const send=(name:string,bytes:Uint8Array,token=writer.token)=>fetch(writer.endpoint+'?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},body:bytes as BodyInit});
 try{
 const pixel=await sharp({create:{width:1,height:1,channels:4,background:'#fafafa'}}).png().toBuffer();assert.equal((await send('../secret.png',pixel)).status,400);assert.equal((await send(OFFICE_CAMERA_IMAGES[0].name,pixel,'wrong')).status,403);assert.equal((await send(OFFICE_CAMERA_IMAGES[0].name,pixel)).status,400);
 const desktop=await sharp({create:{width:1440,height:1000,channels:4,background:'#fafafa'}}).png().toBuffer();assert.equal((await send(OFFICE_CAMERA_IMAGES[0].name,desktop.subarray(0,40))).status,400);
 for(const image of OFFICE_CAMERA_IMAGES){const bytes=image.exact?desktop:await sharp({create:{width:330,height:360,channels:4,background:'#fafafa'}}).png().toBuffer(),response=await send(image.name,bytes);assert.equal(response.status,200);const data=await response.json();assert.equal(data.image.name,image.name);assert.equal(data.image.width,image.exact?1440:330);}
 assert.equal(outputs.size,5);assert.equal((await send(OFFICE_CAMERA_IMAGES[0].name,desktop)).status,400);assert.equal((await send(OFFICE_CAMERA_IMAGES[1].name,new Uint8Array(8*1024*1024+1))).status,413);assert.ok(writer.errors.includes('image-budget'));assert.ok(writer.errors.includes('image-refused'));
 }finally{assert.equal(await writer.close(),true);assert.equal(await writer.close(),true);}await assert.rejects(fetch(writer.endpoint));
});
test('unknown CLI/config return fields refuse before input archive or browser access',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'camera-canary-'));let invoked=0;
 try{await assert.rejects(captureOfficeCamera({root,invoke:async()=>{invoked++;},closeCli:async()=>{},ownedSession:'mobile-capture-'+randomUUID(),cliEvidence:{name:'@playwright/cli',version:'0.1.25',entrySha256:'a'.repeat(64),packageSha256:'b'.repeat(64),secret:'PRIVATE_CAMERA_CANARY'} as any}));assert.equal(invoked,0);assert.deepEqual(await readdir(root),[]);}finally{await rm(root,{recursive:true,force:true});}
});
async function fakeCli(root:string){const cli=path.join(root,'node_modules/@playwright/cli/playwright-cli.js'),core=path.join(root,'node_modules/playwright-core');await mkdir(path.dirname(cli),{recursive:true});await mkdir(path.join(core,'lib/tools/cli-client'),{recursive:true});await writeFile(cli,'// process.env.NO_UPDATE_NOTIFIER; fake unit CLI only');await writeFile(path.join(path.dirname(cli),'package.json'),JSON.stringify({name:'@playwright/cli',version:'0.1.25',dependencies:{'playwright-core':'1.66.0-alpha-2026-11-18'}}));await writeFile(path.join(core,'package.json'),JSON.stringify({name:'playwright-core',version:'1.66.0-alpha-2026-11-18'}));await writeFile(path.join(core,'lib/coreBundle.js'),'browser.launchOptions.channel = "chrome"; defaultConfig = { browser: { launchOptions: {}, contextOptions: {} this._createChromiumChannel("chrome", { Google\\\\Chrome\\\\Application\\\\chrome.exe ["PWTEST_CLI_GLOBAL_CONFIG"] await loadConfig(configFile) result2.browser.isolated');await writeFile(path.join(core,'lib/tools/cli-client/registry.js'),'process.env.PWTEST_DAEMON_SESSION_DIR');return cli;}
test('explicit synthetic unit build/fake browser produces five validated PNGs and sidecar; partial failure preserves earlier run and sanitizes results',async()=>{
 const work=await workspace(),stage=path.join(work.root,'stage');await mkdir(stage);await mkdir(path.join(work.dist,'assets'));const unit=Buffer.from('/* Explicit synthetic unit build, not actual UI acceptance */');await writeFile(path.join(work.dist,'assets/unit.js'),unit);await writeFile(path.join(work.dist,'visual-build.json'),JSON.stringify({schema:'ybh-visual-build/v1',...visualSourceFingerprint(process.cwd()),node:process.version,platform:process.platform,arch:process.arch,bundleVerification:'final-files',files:[{path:'assets/unit.js',bytes:unit.length,sha256:sha(unit)}]}));
 const cli=await fakeCli(path.join(work.root,'fake-cli')),verifier=await readFile('scripts/verify-office-camera.js','utf8');let failure=false,closed=0;const legacy=path.join(stage,'output/playwright');await mkdir(legacy,{recursive:true});await writeFile(path.join(legacy,'camera-desktop.png'),'LEGACY_CAMERA_SENTINEL');
 try{
 const invoke=async(code:string)=>{const modified=code.replace('('+verifier+')(ownedPage,','fakeVerifier(ownedPage,');assert.notEqual(modified,code);const fakeVerifier=async(_page:unknown,options:any)=>{const report:any={schema:'ybh-office-camera-result/v1',fixtureId:options.fixtureId,synthetic:true,step:'completed',failureKind:'none',errors:[],images:[],browserVersion:'unknown',checks:[],raw:'CAMERA_PRIVATE_FAKE_CANARY'};
  for(const image of OFFICE_CAMERA_IMAGES){const width=image.exact?1440:330,height=image.exact?1000:360,bytes=await sharp({create:{width,height,channels:4,background:'#fafafa'}}).png().toBuffer();const saved=await options.writeOutput(image.name,bytes);report.images.push({...saved,boundsWidth:width,boundsHeight:height});if(failure){report.step='selection';report.failureKind='verification';report.errors.push('verification-failed');return {report};}}
  report.checks=['buttons, keyboard, Ctrl+wheel zoom; drag; reset; scaled actor selection; SSE camera persistence',{documentNavigations:1,expectedInitialNavigation:1},{mobile:{page:390,viewport:390,canvas:330}}];return {report};};return Function('fakeVerifier','return ('+modified+')')(fakeVerifier)({});};
 const options=async()=>{const session=await projectFindCliSession({root:stage,cli,execute:async(_file,args)=>({stdout:args[0]==='--input-type=module'?'{"closed":true}':args[2]==='run-code'?'### Result\n'+JSON.stringify(await invoke(args[3]))+'\n':''})});return {root:stage,buildRoot:work.dist,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:async()=>{closed++;await session.close();}};};
 const complete=await captureOfficeCamera(await options());assert.equal(complete.status,'recorded');assert.ok(complete.sidecarPath);const sidecar=await readFile(path.join(stage,complete.sidecarPath!),'utf8');assert.equal(validate(JSON.parse(sidecar),stage).status,'valid');const report=JSON.parse(await readFile(path.join(stage,complete.reportPath),'utf8'));assert.equal(report.outputs.filter((file:any)=>file.path.endsWith('.png')).length,5);const out=path.join(stage,'output/capture-staging/run-'+complete.runId+'/outputs');const status=JSON.parse(await readFile(path.join(out,'capture-status.json'),'utf8'));assert.equal(status.fixtureClosed,true);assert.equal(status.fixtureListenerClosed,true);assert.equal(status.fixtureCleanup.clientsClosed,true);assert.equal(status.writerClosed,true);assert.equal(status.cliClosed,true);assert.equal(status.images,5);const trace=JSON.parse(await readFile(path.join(out,'source-trace.json'),'utf8'));assert.equal(trace.end.sourceClean,true);assert.equal(trace.end.sourceCommit,trace.sourceCommit);assert.equal(trace.end.inputDigest,trace.inputDigest);assert.equal(trace.end.originalsMatched,true);assert.equal(trace.end.sourceMatched,true);assert.equal(trace.config.configFileComparison,'matched');
 failure=true;const partial=await captureOfficeCamera(await options());assert.equal(partial.status,'failed');assert.equal(partial.sidecarPath,undefined);assert.equal(closed,2);const failed=JSON.parse(await readFile(path.join(stage,partial.reportPath),'utf8'));assert.equal(failed.outputs.filter((file:any)=>file.path.endsWith('.png')).length,1);for(const file of [...report.outputs,...failed.outputs])if(file.path.endsWith('.json'))assert.ok(!(await readFile(path.join(stage,file.path),'utf8')).includes('CAMERA_PRIVATE_FAKE_CANARY'));assert.equal(await readFile(path.join(stage,complete.sidecarPath!),'utf8'),sidecar);assert.equal(await readFile(path.join(legacy,'camera-desktop.png'),'utf8'),'LEGACY_CAMERA_SENTINEL');
 }finally{await rm(work.root,{recursive:true,force:true});}
});

test('pan diagnostics preserve original drag and fixed numeric evidence, refuse raw/ID fields and invalid values',()=>{
 const value={rafBarrier:true,pointSelection:'visible',startHit:true,endHit:true,viewportWidth:1440,viewportHeight:1000,canvasX:100,canvasY:200,canvasWidth:800,canvasHeight:540,startX:500,startY:500,deltaX:70,deltaY:35,zoom:150,actorCount:4,actorDeltaX:70,actorDeltaY:35};assert.deepEqual(cameraPanDiagnostic(value),value);assert.equal(cameraPanDiagnostic(undefined),undefined);
 for(const bad of [{...value,raw:'PRIVATE_CAMERA_CANARY'},{...value,actorId:'fixture-id'},{...value,deltaX:69},{...value,actorDeltaX:Infinity},{...value,rafBarrier:false}])assert.throws(()=>cameraPanDiagnostic(bad));
});

test('real verifier drag setup selects only visible owned-canvas start/end points after the RAF barrier',async()=>{
 const source=await readFile('scripts/verify-office-camera.js','utf8'),begin=source.indexOf('const drag=await canvas.evaluate('),end=source.indexOf(');report.pan=drag;',begin),callback=source.slice(begin+'const drag=await canvas.evaluate('.length,end);assert.ok(begin>source.indexOf('requestAnimationFrame(()=>requestAnimationFrame(resolve))'));
 const element={getBoundingClientRect:()=>({x:100,y:-300,left:100,top:-300,right:900,bottom:240,width:800,height:540}),dataset:{actors:'[{},{},{},{}]'}};let blocked=false;const document={elementFromPoint:(x:number,y:number)=>!blocked&&x>=100&&x<=900&&y>=0&&y<=240?element:null};const run=()=>Function('element','document','innerWidth','innerHeight','return ('+callback+')(element)')(element,document,1440,1000);
 const visible=run();assert.equal(visible.pointSelection,'visible');assert.equal(visible.startHit,true);assert.equal(visible.endHit,true);assert.ok(visible.startY>=8&&visible.startY+35<=240);assert.equal(visible.deltaX,70);assert.equal(visible.deltaY,35);assert.equal(visible.actorCount,4);blocked=true;const unavailable=run();assert.equal(unavailable.pointSelection,'unavailable');assert.equal(unavailable.startHit,false);assert.equal(unavailable.endHit,false);
});

test('real ready callback scopes active surfaces when React Activity preserves a hidden desktop renderer',async()=>{
 const source=await readFile('scripts/verify-office-camera.js','utf8'),begin=source.indexOf('const ready='),end=source.indexOf(';',begin),expression=source.slice(begin+'const ready='.length,end),calls:string[]=[];
 const surface=(name:string)=>({locator:(selector:string)=>({waitFor:async()=>{calls.push(name+' '+selector);assert.equal(selector,'.office-renderer[data-asset-status=ready]');}})}),desktop=surface('desktop'),mobile=surface('mobile'),page={locator:(selector:string)=>{assert.equal(selector,'.app:visible');return desktop;}};
 const ready=Function('page','return ('+expression+')')(page);await ready();await ready(mobile);assert.deepEqual(calls,['desktop .office-renderer[data-asset-status=ready]','mobile .office-renderer[data-asset-status=ready]']);assert.ok(source.includes('await ready(mobileScene);await mobileCanvas.scrollIntoViewIfNeeded()'));assert.ok(source.includes("document.querySelector('.mobile-office .mo-scene canvas.office-canvas')"));
});

test('mobile diagnostics expose fixed subphase/counts/bounds without private raw values',()=>{
 const value={phase:'room',selectorStrict:true,pageWidth:390,viewportWidth:390,viewportHeight:844,canvasWidth:354,canvasHeight:350,canvasCount:1,visibleCanvasCount:1,zoomButtonCount:1};assert.deepEqual(cameraMobileDiagnostic(value),value);assert.equal(cameraMobileDiagnostic(undefined),undefined);for(const bad of [{...value,raw:'PRIVATE_CAMERA_CANARY'},{...value,phase:'raw-error'},{...value,canvasWidth:NaN}])assert.throws(()=>cameraMobileDiagnostic(bad));
});
