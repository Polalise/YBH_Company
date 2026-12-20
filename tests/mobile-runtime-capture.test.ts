import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {visualSourceFingerprint} from '../scripts/visual-build-source.mjs';
import {createMobileRuntimeFixture} from '../scripts/mobile-runtime-probe.ts';
import {mobileCaptureWriter,ROTATION_CHECKS,captureMobileRuntimeRotation,captureMobileRuntimeProfile,MOBILE_CAPTURE_PROFILES,type MobileCaptureProfile} from '../scripts/mobile-runtime-capture.mjs';
import {mobileRuntimeCliSession} from '../scripts/run-mobile-runtime-capture.mjs';
import {validate} from '../scripts/artifact-provenance.mjs';
const root=path.resolve('.'),PRIVATE='MOBILE_CAPTURE_PRIVATE_FAILURE_CANARY';
const request=(f:Awaited<ReturnType<typeof createMobileRuntimeFixture>>,pathname:string,token=f.capture?.token)=>fetch(f.base+pathname,{headers:token?{Authorization:'Bearer '+token}:{},redirect:'manual'});
function png(width=1688,height=2){
 const crc=(bytes:Buffer)=>{let n=0xffffffff;for(const byte of bytes){n^=byte;for(let bit=0;bit<8;bit++)n=(n>>>1)^((n&1)?0xedb88320:0);}return(n^0xffffffff)>>>0;};
 const chunk=(name:string,bytes:Buffer)=>{const type=Buffer.from(name),length=Buffer.alloc(4),checksum=Buffer.alloc(4);length.writeUInt32BE(bytes.length);checksum.writeUInt32BE(crc(Buffer.concat([type,bytes])));return Buffer.concat([length,type,bytes,checksum]);};
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.alloc((width*4+1)*height))),chunk('IEND',Buffer.alloc(0))]);
}
async function syntheticBuild(){
 const buildRoot=await mkdtemp(path.join(tmpdir(),'mobile-test-build-'));await mkdir(path.join(buildRoot,'assets'));
 const bytes=Buffer.from('/* synthetic unit build; not browser acceptance */');await writeFile(path.join(buildRoot,'assets/unit.js'),bytes);await writeFile(path.join(buildRoot,'index.html'),'<title>Synthetic unit only</title>');
 await writeFile(path.join(buildRoot,'visual-build.json'),JSON.stringify({schema:'ybh-visual-build/v1',...visualSourceFingerprint(root),node:process.version,platform:process.platform,arch:process.arch,bundleVerification:'final-files',files:[{path:'assets/unit.js',sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length}]}));return buildRoot;
}

test('factory import performs no startup or writes and does not consume legacy environment',async()=>{
 const cwd=await mkdtemp(path.join(tmpdir(),'mobile-import-')),module=pathToFileURL(path.join(root,'scripts/mobile-runtime-probe.ts')).href;
 const script=`const known=process.env.OFFICE_PORT;await import(${JSON.stringify(module)});console.log(JSON.stringify({servers:process._getActiveHandles().filter(h=>h.constructor.name==='Server').length,knownEnvironmentUnchanged:process.env.OFFICE_PORT===known}));`;
 const run=spawnSync(process.execPath,['--import',pathToFileURL(path.join(root,'node_modules/tsx/dist/loader.mjs')).href,'--input-type=module','-e',script],{cwd,env:{...process.env,OFFICE_PORT:'4310',OFFICE_STATE_FILE:path.join(cwd,'must-not-exist.sqlite')},encoding:'utf8',timeout:10000,windowsHide:true});assert.equal(run.status,0);assert.deepEqual(JSON.parse(run.stdout),{servers:0,knownEnvironmentUnchanged:true});assert.deepEqual(await readdir(cwd),[]);
});
test('factory calls own independent memory state, token-bound loopback endpoints and idempotent cleanup',async()=>{
 const a=await createMobileRuntimeFixture({capture:true}),b=await createMobileRuntimeFixture({capture:true});
 try{
  assert.notEqual(a.base,b.base);assert.notEqual(a.capture!.id,b.capture!.id);assert.notEqual(a.stateRoot,b.stateRoot);assert(![4310,4311].includes(a.port));
  assert.equal((await request(a,'/api/snapshot','wrong')).status,403);assert.equal((await fetch(a.base+'/api/snapshot')).status,403);assert.equal((await request(a,'/__probe/capture-identity',b.capture!.token)).status,403);
  const identity=await request(a,'/__probe/capture-identity').then(r=>r.json());assert.equal(identity.synthetic,true);assert.equal(identity.state,'memory');assert.equal(identity.modelCalls,0);assert.equal(identity.id,a.capture!.id);assert(!JSON.stringify(identity).includes(a.capture!.token));
  await request(a,'/__mobile/scenario?name=many');assert.equal((await request(a,'/api/snapshot').then(r=>r.json())).sessions.length,30);assert.equal((await request(b,'/api/snapshot').then(r=>r.json())).sessions.length,8);
 }finally{await a.close();await a.close();await b.close();}
 await assert.rejects(fetch(a.base+'/api/snapshot',{signal:AbortSignal.timeout(1000)}));
});
test('reserved fixture ports and direct legacy verifier calls refuse before side effects',async()=>{
 for(const port of [-1,1,4310,4311,65536,NaN])await assert.rejects(createMobileRuntimeFixture({port}));
 const source=await readFile('scripts/verify-mobile-runtime-rotation.js','utf8'),verifier=runInNewContext('('+source+')');let touched=false;const page=new Proxy({},{get(){touched=true;throw Error(PRIVATE);}});await assert.rejects(verifier(page),/run-mobile-runtime-capture/);assert.equal(touched,false);assert(!/screenshot\(\{path:/.test(source));
});
test('one-PNG output capability rejects auth, origin, path, invalid image and duplicate writes',async()=>{
 const received:{name:string;bytes:Buffer}[]=[],writer=await mobileCaptureWriter((name,bytes)=>{received.push({name,bytes});return 'synthetic-output/'+name;});
 const url=writer.endpoint+'?name=images%2Fphone-landscape.png',headers={Authorization:'Bearer '+writer.token,'Content-Type':'application/octet-stream'},bytes=png();
 try{
  assert.equal((await fetch(url,{method:'POST',headers:{...headers,Authorization:'wrong'},body:bytes})).status,403);assert.equal((await fetch(url,{method:'POST',headers:{...headers,Origin:'http://foreign.invalid'},body:bytes})).status,403);assert.equal((await fetch(writer.endpoint+'?name=..%2Fpublic%2Fbad.png',{method:'POST',headers,body:bytes})).status,400);assert.equal(received.length,0);
  assert.equal((await fetch(url,{method:'POST',headers,body:Buffer.from(PRIVATE)})).status,400);assert.equal((await fetch(url,{method:'POST',headers,body:png(1)})).status,400);assert.equal((await fetch(url,{method:'POST',headers,body:bytes})).status,200);assert.equal(received.length,1);assert.deepEqual(received[0].bytes,bytes);assert.equal((await fetch(url,{method:'POST',headers,body:bytes})).status,400);assert.equal(received.length,1);assert(!JSON.stringify(writer.errors).includes(PRIVATE));
 }finally{await writer.close();}
});
test('owned fixture and staged PNG/JSON complete with a valid sidecar; failure retains partial files without raw errors',async t=>{
 const destination=await mkdtemp(path.join(tmpdir(),'mobile-staging-')),legacy=path.join(destination,'docs/design/mobile-runtime');await mkdir(legacy,{recursive:true});const sentinel=path.join(legacy,'phone-landscape.png');await writeFile(sentinel,'LEGACY_IMAGE_SENTINEL');t.diagnostic(JSON.stringify({destination,synthetic:true,invoker:'stub-only-no-browser',preserved:true}));
 const runId=crypto.randomUUID(),buildRoot=await syntheticBuild();let closed=0;
 const recorded=await captureMobileRuntimeRotation({root:destination,buildRoot,runId,ownedSession:'mobile-capture-'+crypto.randomUUID(),closeCli:async()=>{closed++;},invoke:async code=>{
  const endpoint=code.match(/fetch\(("[^"\r\n]+")\+/),capability=code.match(/Authorization:'Bearer '\+("[a-f0-9]{64}")/);assert(endpoint&&capability,'scoped in-memory capability');
  const reply=await fetch(JSON.parse(endpoint[1])+'?name=images%2Fphone-landscape.png',{method:'POST',headers:{Authorization:'Bearer '+JSON.parse(capability[1]),'Content-Type':'application/octet-stream'},body:png()});assert.equal(reply.status,200);
  return {report:{schema:'ybh-mobile-runtime-rotation/v1',fixtureId:runId,synthetic:true,case:'rotation',checks:[...ROTATION_CHECKS],errors:[],browserVersion:'synthetic-unit',scope:PRIVATE,raw:PRIVATE}};
 }});assert.equal(recorded.status,'recorded');assert.equal(closed,1);assert(recorded.sidecarPath);const sidecar=JSON.parse(await readFile(path.join(destination,recorded.sidecarPath),'utf8'));assert.equal(validate(sidecar,destination).status,'valid');assert.equal(await readFile(sentinel,'utf8'),'LEGACY_IMAGE_SENTINEL');const outputRoot=path.join(destination,'output/capture-staging/run-'+runId+'/outputs');for(const file of ['rotation-report.json','source-trace.json','fixture-identity.json','capture-status.json'])assert(!await readFile(path.join(outputRoot,file),'utf8').then(text=>text.includes(PRIVATE)));
 const status=JSON.parse(await readFile(path.join(outputRoot,'capture-status.json'),'utf8'));assert.equal(status.fixtureClosed,true);assert.equal(status.cliClosed,true);assert.equal(status.childOutputBounded,true);
 const failed=await captureMobileRuntimeRotation({root:destination,buildRoot,ownedSession:'mobile-capture-'+crypto.randomUUID(),closeCli:async()=>{},invoke:async()=>{throw Error(PRIVATE);}});assert.equal(failed.status,'failed');assert.notEqual(failed.runId,runId);assert(!failed.sidecarPath);const failure=await readFile(path.join(destination,failed.reportPath),'utf8');assert(!failure.includes(PRIVATE));assert.equal(JSON.parse(failure).reasonCode,'producer-incomplete');assert.equal(validate(sidecar,destination).status,'valid');assert.equal(await readFile(sentinel,'utf8'),'LEGACY_IMAGE_SENTINEL');
});
test('CLI child output overflow is bounded and private error output is not recorded',async t=>{
 const selectedCli=await mkdtemp(path.join(tmpdir(),'mobile-cli-budget-')),cli=path.join(selectedCli,'playwright-cli.js');await writeFile(path.join(selectedCli,'package.json'),JSON.stringify({name:'@playwright/cli',version:'0.0.0-unit',type:'module'}));await writeFile(cli,`process.stdout.write(${JSON.stringify(PRIVATE)}.repeat(100000));`);
 const session=mobileRuntimeCliSession({root,cli});await assert.rejects(session.invoke('async page=>({})'),error=>error instanceof Error&&error.message==='Owned CLI command failed'&&!error.message.includes(PRIVATE));await assert.rejects(session.close(),/Owned CLI close failed/);assert.equal(session.cleanupFailed(),true);await session.close();assert(session.ownedSession.startsWith('mobile-capture-'));t.diagnostic(JSON.stringify({synthetic:true,fakeCliOnly:true,privateOutputDiscarded:true}));
});

test('an uncommitted build is refused before invoking a browser or trusting a supplied build directory',async()=>{
 const buildRoot=await syntheticBuild(),metadata=path.join(buildRoot,'visual-build.json'),value=JSON.parse(await readFile(metadata,'utf8'));value.sourceClean=false;await writeFile(metadata,JSON.stringify(value));const destination=await mkdtemp(path.join(tmpdir(),'mobile-uncommitted-'));let invoked=false;
 await assert.rejects(captureMobileRuntimeRotation({root:destination,buildRoot,ownedSession:'mobile-capture-'+crypto.randomUUID(),invoke:async()=>{invoked=true;throw Error(PRIVATE);},closeCli:async()=>{}}),/Mobile capture contract refused/);assert.equal(invoked,false);assert(!(await readdir(destination)).includes('docs'));
});

test('five named profiles refuse direct fixed-path calls and preserve nonempty complete check/image contracts',async()=>{
 for(const name of ['runtime','runtime-errors','waiting','waiting-errors','layout'] as const){
  const p=MOBILE_CAPTURE_PROFILES[name];assert(p.checks.length>=2&&p.images.length>=1);assert(Object.isFrozen(p)&&Object.isFrozen(p.checks)&&Object.isFrozen(p.images));
  const source=await readFile(p.source,'utf8'),verifier=runInNewContext('('+source+')');let touched=false;const page=new Proxy({},{get(){touched=true;throw Error(PRIVATE);}});await assert.rejects(verifier(page),/run-mobile-runtime-capture/);assert.equal(touched,false);assert(!/screenshot\(\{path:/.test(source));assert(!source.includes('docs/design/'));assert(source.includes("report.step='completed'"));
 }
 for(const name of ['unknown','__proto__','constructor'])await assert.rejects(captureMobileRuntimeProfile({profile:name as MobileCaptureProfile,root,ownedSession:'mobile-capture-'+crypto.randomUUID(),invoke:async()=>{throw Error(PRIVATE)},closeCli:async()=>{}}),/contract refused/);
});

test('profile image capabilities accept exactly their fixed names and dimensions, never another profile',async()=>{
 for(const name of ['runtime','runtime-errors','waiting','waiting-errors','layout'] as const){const p=MOBILE_CAPTURE_PROFILES[name],received:string[]=[],writer=await mobileCaptureWriter((name)=>{received.push(name);return 'unit/'+name},name);try{
  const headers={Authorization:'Bearer '+writer.token,'Content-Type':'application/octet-stream'},send=(name:string,b:Buffer)=>fetch(writer.endpoint+'?name='+encodeURIComponent(name),{method:'POST',headers,body:new Uint8Array(b)});
  assert.equal((await send('images/phone-landscape.png',png())).status,400);assert.equal(received.length,0);
  for(const image of p.images){assert.equal((await send(image.name,png(image.width))).status,200);assert.equal((await send(image.name,png(image.width))).status,400);}
  assert.deepEqual(received,p.images.map(i=>i.name));
 }finally{await writer.close();}}
});

test('every profile stages its whole check/image set and closure; empty or partial checks cannot pass',async t=>{
 const destination=await mkdtemp(path.join(tmpdir(),'mobile-profiles-')),buildRoot=await syntheticBuild();t.diagnostic(JSON.stringify({destination,synthetic:true,stubInvokersOnly:true,preserved:true}));
 for(const name of ['runtime','runtime-errors','waiting','waiting-errors','layout'] as const){const p=MOBILE_CAPTURE_PROFILES[name],runId=crypto.randomUUID();let closed=false;const result=await captureMobileRuntimeProfile({profile:name,root:destination,buildRoot,runId,ownedSession:'mobile-capture-'+crypto.randomUUID(),closeCli:async()=>{closed=true},invoke:async code=>{
  const endpoint=code.match(/fetch\(("[^"\r\n]+")\+/),capability=code.match(/Authorization:'Bearer '\+("[a-f0-9]{64}")/);assert(endpoint&&capability);
  for(const image of p.images)assert.equal((await fetch(JSON.parse(endpoint[1])+'?name='+encodeURIComponent(image.name),{method:'POST',headers:{Authorization:'Bearer '+JSON.parse(capability[1]),'Content-Type':'application/octet-stream'},body:png(image.width)})).status,200);
  return {report:{schema:p.schema,fixtureId:runId,synthetic:true,case:name,checks:[...p.checks],errors:[],step:'completed',browserVersion:'synthetic-unit',raw:PRIVATE}};
 }});assert.equal(result.status,'recorded',name);assert(closed);assert(result.sidecarPath);assert.equal(validate(JSON.parse(await readFile(path.join(destination,result.sidecarPath),'utf8')),destination).status,'valid');
 }
 const runId=crypto.randomUUID(),partial=await captureMobileRuntimeProfile({profile:'waiting-errors',root:destination,buildRoot,runId,ownedSession:'mobile-capture-'+crypto.randomUUID(),closeCli:async()=>{},invoke:async()=>({report:{schema:MOBILE_CAPTURE_PROFILES['waiting-errors'].schema,fixtureId:runId,synthetic:true,case:'waiting-errors',checks:[],errors:[],step:'completed',browserVersion:'synthetic-unit'}})});assert.equal(partial.status,'failed');assert(!partial.sidecarPath);
});
