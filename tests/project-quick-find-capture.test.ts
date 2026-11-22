import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm,rename,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFile,fork} from 'node:child_process';
import {promisify} from 'node:util';
import {createProjectQuickFindFixture} from '../scripts/project-quick-find-probe.ts';
import {projectFindWriter,PROJECT_FIND_IMAGES,captureProjectQuickFind} from '../scripts/project-quick-find-capture.mjs';
import {projectFindCliSession,projectFindCliSupport} from '../scripts/run-project-quick-find-capture.mjs';
import sharp from 'sharp';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {validate} from '../scripts/artifact-provenance.mjs';
import {visualSourceFingerprint} from '../scripts/visual-build-source.mjs';
const exec=promisify(execFile);
async function workspace(){const root=await mkdtemp(path.join(tmpdir(),'project-find-capture-'));const dist=path.join(root,'dist'),state=path.join(root,'states');await mkdir(dist);await mkdir(state);await writeFile(path.join(dist,'index.html'),'<!doctype html><title>Synthetic project find</title>');return {root,dist,state};}
test('probe import creates no state/listener and needs no CLI argv or environment mutation',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'project-find-import-'));
 try{await writeFile(path.join(root,'sentinel'),'preserve');const target=pathToFileURL(path.resolve('scripts/project-quick-find-probe.ts')).href;
 const result=await exec(process.execPath,['--input-type=module','-e',`const before=JSON.stringify(process.env);await import(${JSON.stringify(target)});if(JSON.stringify(process.env)!==before)throw Error('Environment mutation');console.log('import-ok');`],{cwd:root,windowsHide:true,timeout:10000,maxBuffer:65536});
 assert.equal(result.stdout.trim(),'import-ok');assert.deepEqual(await readdir(root),['sentinel']);assert.equal(await readFile(path.join(root,'sentinel'),'utf8'),'preserve');
 }finally{await rm(root,{recursive:true,force:true});}
});
test('two factory calls own distinct fresh 15/31/80 SQLite fixtures, identity/token stop and idempotent observed cleanup',async()=>{
 const work=await workspace();let first:Awaited<ReturnType<typeof createProjectQuickFindFixture>>|undefined,second:typeof first;
 try{
 first=await createProjectQuickFindFixture({distRoot:work.dist,stateParent:work.state});second=await createProjectQuickFindFixture({distRoot:work.dist,stateParent:work.state});
 assert.notEqual(first.root,second.root);assert.notEqual(first.base,second.base);assert.notEqual(first.id,second.id);assert.notEqual(first.token,second.token);
 for(const fixture of [first,second]){
  assert.deepEqual(fixture.counts,{projects:15,sessions:31,events:80});assert.ok(!['4310','4311'].includes(new URL(fixture.base).port));
  assert.equal((await fetch(fixture.base+'/__project-find/identity')).status,403);
  const auth={Authorization:'Bearer '+fixture.token};const identity=await(await fetch(fixture.base+'/__project-find/identity',{headers:auth})).json();assert.equal(identity.id,fixture.id);assert.equal(identity.modelCalls,0);
  const snapshot=await(await fetch(fixture.base+'/api/snapshot')).json();assert.equal(snapshot.projects.length,15);assert.equal(snapshot.sessions.length,31);assert.equal(snapshot.events.length,80);assert.equal(snapshot.projects[1].name,snapshot.projects[2].name);assert.notEqual(snapshot.projects[1].id,snapshot.projects[2].id);
  assert.equal((await fetch(fixture.base+'/__proof')).status,403);const proof=await(await fetch(fixture.base+'/__proof',{headers:auth})).json();assert.equal(proof.board.revision,7);assert.equal(proof.sessions.length,31);
  const digest=fixture.proofDigest();await fetch(fixture.base+'/api/snapshot');assert.equal(fixture.proofDigest(),digest);assert.equal((await fetch(fixture.base+'/__stop?token=wrong',{method:'POST'})).status,403);
 }
 assert.equal(await first.close(),true);assert.equal(await first.close(),true);await assert.rejects(fetch(first.base));assert.equal((await fetch(second.base+'/api/snapshot')).status,200);
 const ready=JSON.parse(await readFile(path.join(second.root,'browser-ready.json'),'utf8'));assert.equal(ready.token,second.token);assert.equal(ready.synthetic,true);
 assert.equal((await fetch(second.base+'/__stop?token='+second.token,{method:'POST'})).status,200);assert.equal(await second.close(),true);await assert.rejects(fetch(second.base));
 for(const fixture of [first,second]){const cleanup=JSON.parse(await readFile(path.join(fixture.root,'cleanup.json'),'utf8'));assert.equal(cleanup.closed,true);assert.equal(cleanup.storeClosed,true);assert.equal(cleanup.allConnectionsClosed,true);assert.equal(fixture.proofStatus().unchanged,true);assert.deepEqual(JSON.parse(await readFile(path.join(fixture.root,'before.json'),'utf8')),JSON.parse(await readFile(path.join(fixture.root,'after.json'),'utf8')));const db=path.join(fixture.root,'fixture.sqlite');await rename(db,db+'.closed');await rename(db+'.closed',db);}
 }finally{await first?.close();await second?.close();await rm(work.root,{recursive:true,force:true});}
});
test('ready wx failure closes the already listening owned server and Store, preserving ready sentinel and partial state',async()=>{
 const work=await workspace(),readyRoot=path.join(work.root,'ready');await mkdir(readyRoot);await writeFile(path.join(readyRoot,'browser-ready.json'),'ready-sentinel');
 try{
 await assert.rejects(createProjectQuickFindFixture({distRoot:work.dist,stateParent:work.state,readyRoot}),error=>error instanceof Error&&(error as Error&{cleanupConfirmed:boolean}).cleanupConfirmed===true);
 assert.equal(await readFile(path.join(readyRoot,'browser-ready.json'),'utf8'),'ready-sentinel');const children=await readdir(work.state);assert.equal(children.length,1);const state=path.join(work.state,children[0]);
 const cleanup=JSON.parse(await readFile(path.join(state,'cleanup.json'),'utf8'));assert.equal(cleanup.closed,true);assert.equal(cleanup.storeClosed,true);assert.equal(cleanup.allConnectionsClosed,true);assert.ok(cleanup.port>0);await assert.rejects(fetch('http://127.0.0.1:'+cleanup.port));
 const before=JSON.parse(await readFile(path.join(state,'before.json'),'utf8'));assert.equal(before.sessions.length,31);const db=path.join(state,'fixture.sqlite');await rename(db,db+'.closed');await rename(db+'.closed',db);
 }finally{await rm(work.root,{recursive:true,force:true});}
});
test('direct legacy invocation refuses before browser/network/output access',async()=>{
 const source=await readFile('scripts/verify-project-quick-find.js','utf8'),verifier=Function('return ('+source+')')();let touched=0;
 const page=new Proxy({},{get(){touched++;throw Error('Browser must not be touched');}});
 await assert.rejects(verifier(page),/direct fixed-path capture is disabled/);assert.equal(touched,0);
 await assert.rejects(verifier(page,{adapter:'ybh-project-find-capture/v1',fixtureId:'fake',fixtureToken:'fake',writeOutput:()=>{touched++;}}));assert.equal(touched,0);
});
test('PNG capability decodes exact success/failure names and bounds; traversal, duplicate, malformed and oversized writes refuse',async()=>{
 const outputs=new Map<string,Buffer>(),writer=await projectFindWriter((name,bytes)=>{outputs.set(name,bytes);return 'owned/'+name;});
 const send=(name:string,bytes:Uint8Array,token=writer.token)=>fetch(writer.endpoint+'?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},body:bytes as BodyInit});
 try{
 const png=await sharp({create:{width:1360,height:950,channels:4,background:'#fafafa'}}).png().toBuffer();
 assert.equal((await send('../private.png',png)).status,400);assert.equal((await send(PROJECT_FIND_IMAGES[0].name,png,'wrong')).status,403);assert.equal(outputs.size,0);
 const wrongDimensions=await sharp({create:{width:1,height:1,channels:4,background:'#fafafa'}}).png().toBuffer();assert.equal((await send(PROJECT_FIND_IMAGES[0].name,wrongDimensions)).status,400);
 assert.equal((await send(PROJECT_FIND_IMAGES[0].name,Buffer.concat([png.subarray(0,33),Buffer.from('truncated-image-data')]))).status,400);assert.equal(outputs.size,0);
 for(const image of PROJECT_FIND_IMAGES){const bytes=await sharp({create:{width:image.width,height:image.height,channels:4,background:'#fafafa'}}).png().toBuffer();assert.equal((await send(image.name,bytes)).status,200);}
 assert.equal(writer.names.size,5);assert.equal(PROJECT_FIND_IMAGES.filter(i=>i.kind==='success'&&writer.names.has(i.name)).length,3);assert.equal(PROJECT_FIND_IMAGES.filter(i=>i.kind==='failure'&&writer.names.has(i.name)).length,2);
 assert.equal((await send(PROJECT_FIND_IMAGES[0].name,png)).status,400);assert.equal((await send(PROJECT_FIND_IMAGES[0].name,Buffer.from('bad png'))).status,400);assert.equal((await send(PROJECT_FIND_IMAGES[0].name,new Uint8Array(8*1024*1024+1))).status,413);assert.equal(outputs.size,5);assert.ok(writer.errors.includes('image-refused'));assert.ok(writer.errors.includes('image-budget'));
 }finally{assert.equal(await writer.close(),true);assert.equal(await writer.close(),true);}
 await assert.rejects(fetch(writer.endpoint));
});
async function fakeCli(root:string){
 const cli=path.join(root,'node_modules/@playwright/cli/playwright-cli.js'),core=path.join(root,'node_modules/playwright-core');await mkdir(path.dirname(cli),{recursive:true});await mkdir(path.join(core,'lib/tools/cli-client'),{recursive:true});
 await writeFile(cli,'// process.env.NO_UPDATE_NOTIFIER; fake executor only');await writeFile(path.join(path.dirname(cli),'package.json'),JSON.stringify({name:'@playwright/cli',version:'0.1.25',dependencies:{'playwright-core':'1.66.0-alpha-2026-11-18'}}));await writeFile(path.join(core,'package.json'),JSON.stringify({name:'playwright-core',version:'1.66.0-alpha-2026-11-18'}));
 await writeFile(path.join(core,'lib/coreBundle.js'),'browser.launchOptions.channel = "chrome"; defaultConfig = { browser: { launchOptions: {}, contextOptions: {} this._createChromiumChannel("chrome", { Google\\\\Chrome\\\\Application\\\\chrome.exe ["PWTEST_CLI_GLOBAL_CONFIG"] await loadConfig(configFile) result2.browser.isolated');await writeFile(path.join(core,'lib/tools/cli-client/registry.js'),'process.env.PWTEST_DAEMON_SESSION_DIR');return cli;
}
test('single CLI wrapper excludes external/global/Node canaries; identical own env/config applies to open and named close',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'project-find-cli-')),cli=await fakeCli(root),calls:any[]=[],keys=['PWTEST_CLI_GLOBAL_CONFIG','PWTEST_DAEMON_SESSION_DIR','PLAYWRIGHT_MCP_CDP_ENDPOINT','NODE_OPTIONS','OPENAI_API_KEY','HTTPS_PROXY'],before=new Map(keys.map(key=>[key,process.env[key]]));
 try{
 for(const key of keys)process.env[key]='CANARY_'+key;
 const session=await projectFindCliSession({root,cli,execute:async(file,args,options)=>{calls.push({file,args,options});return {stdout:args[0]==='--input-type=module'?'{"closed":true}':args[2]==='run-code'?'### Result\n{"fake":true}\n':''};}});
 assert.deepEqual(await session.invoke('async page=>({fake:true})'),{fake:true});await session.close();await session.close();assert.equal(session.configEvidence.endComparison,'matched');assert.equal(session.configEvidence.binaryBinding,'unknown');assert.equal(session.configEvidence.configFileComparison,'matched');assert.equal(session.configEvidence.actualConfigSha256,session.configEvidence.declaredConfigSha256);assert.equal(session.configEvidence.configBeforeDeleteSha256,session.configEvidence.declaredConfigSha256);
 const open=calls.find(call=>call.args[2]==='open');assert.ok(open);const config=open.args[open.args.indexOf('--config')+1];await assert.rejects(readFile(config));
 const global=open.options.env.PWTEST_CLI_GLOBAL_CONFIG;assert.deepEqual(JSON.parse(await readFile(path.join(global,'.playwright/cli.config.json'),'utf8')),{});
 for(const call of calls){assert.equal(call.options.env.PWTEST_CLI_GLOBAL_CONFIG,global);assert.equal(call.options.env.PWTEST_DAEMON_SESSION_DIR,open.options.env.PWTEST_DAEMON_SESSION_DIR);for(const key of ['PLAYWRIGHT_MCP_CDP_ENDPOINT','NODE_OPTIONS','OPENAI_API_KEY','HTTPS_PROXY'])assert.equal(call.options.env[key],undefined);assert.ok(!Object.values(call.options.env).some(value=>typeof value==='string'&&value.startsWith('CANARY_')));assert.ok(call.options.maxBuffer<=512*1024);}
 assert.equal(calls.filter(call=>call.args[2]==='open').length,1);assert.equal(calls.filter(call=>call.args[2]==='close').length,1);assert.equal(calls.filter(call=>call.args[0]==='--input-type=module').length,1);
 await writeFile(path.join(path.dirname(cli),'package.json'),JSON.stringify({name:'@playwright/cli',version:'0.1.24'}));await assert.rejects(projectFindCliSupport(cli));assert.equal(calls.length,4);
 }finally{for(const [key,value]of before)value===undefined?delete process.env[key]:process.env[key]=value;await rm(root,{recursive:true,force:true});}
});
test('launch/global config tampering before open or before delete and allocation aliases never report matched or delete a foreign target',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'project-find-config-')),cli=await fakeCli(root);
 const execute=async(_file:string,args:string[])=>({stdout:args[0]==='--input-type=module'?'{"closed":true}':args[2]==='run-code'?'### Result\n{"fake":true}\n':''});
 try{
 for(const mode of ['before-open','before-delete','global','alias']){
  const runId=randomUUID(),directory=path.join(root,'output/project-find-cli/run-'+runId),config=path.join(directory,'launch.json');let commands=0;
  const session=await projectFindCliSession({root,cli,runId,execute:async(file,args)=>{commands++;return execute(file,args);}});
  if(mode==='before-delete')await session.invoke('async page=>({fake:true})');
  if(mode==='global')await writeFile(path.join(directory,'global/.playwright/cli.config.json'),'PRIVATE_GLOBAL_CANARY');
  else if(mode==='alias'){const foreign=path.join(root,'foreign-'+runId);await mkdir(foreign);await writeFile(path.join(foreign,'launch.json'),'FOREIGN_CONFIG_SENTINEL');await rename(directory,directory+'-owned-backup');await symlink(foreign,directory,'junction');}
  else await writeFile(config,'{"browser":{"cdpEndpoint":"PRIVATE_ENDPOINT_CANARY"}}');
  if(mode!=='before-delete'){await assert.rejects(session.invoke('async page=>({fake:true})'));assert.equal(commands,0);}
  await assert.rejects(session.close());assert.equal(session.cleanupFailed(),true);assert.equal(session.configEvidence.configFileComparison,'unconfirmed');assert.ok(!JSON.stringify(session.configEvidence).includes('PRIVATE_'));
  if(mode==='before-delete'){assert.equal(commands,4);assert.notEqual(session.configEvidence.configBeforeDeleteSha256,session.configEvidence.declaredConfigSha256);}
  if(mode==='alias')assert.equal(await readFile(path.join(root,'foreign-'+runId,'launch.json'),'utf8'),'FOREIGN_CONFIG_SENTINEL');else await assert.rejects(readFile(config));
 }
 }finally{await rm(root,{recursive:true,force:true});}
});
test('owned startup stop, IPC loss after actual listen, and ready-send callback errors close the listener/Store without exposing ready',async()=>{
 for(const mode of ['stop','disconnect','ready-error']){
  const work=await workspace(),preload=path.join(work.root,'startup.cjs'),marker=path.join(work.root,'listener.json'),nonce=randomBytes(32).toString('hex'),id=randomUUID();
  const code=`const fs=require('node:fs'),http=require('node:http'),mode=${JSON.stringify(mode)},send=process.send.bind(process);if(mode==='ready-error'){process.send=function(message,...args){if(message?.type==='project-find-fixture-ready'){const callback=args.find(arg=>typeof arg==='function');queueMicrotask(()=>callback?.(Error('OWNED_SEND_FAILURE')));return false;}return send(message,...args);};}const original=http.Server.prototype.listen;http.Server.prototype.listen=function(...args){const callback=args.at(-1);args[args.length-1]=function(...values){fs.writeFileSync(${JSON.stringify(marker)},JSON.stringify({port:this.address().port}),{flag:'wx'});if(mode==='disconnect'){if(process.connected)process.disconnect();callback.apply(this,values);}else if(mode==='stop'){const owner=this,release=value=>{if(value?.type==='test-release-listen'){process.removeListener('message',release);callback.apply(owner,values);}};process.on('message',release);send({type:'test-listener-bound'});}else callback.apply(this,values);};return original.apply(this,args);};`;
  await writeFile(preload,code);let child:ReturnType<typeof fork>|undefined,exited=false,readySeen=false,output=0,overflow=false;
  try{
   child=fork(path.resolve('scripts/project-quick-find-probe.ts'),['--capture-owned'],{cwd:process.cwd(),execArgv:['--require',preload,'--import',pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href],silent:true,windowsHide:true,env:{...process.env,OFFICE_PROJECT_FIND_OWNER:nonce,OFFICE_PROJECT_FIND_ID:id,OFFICE_PROJECT_FIND_STATE:work.state,OFFICE_PROJECT_FIND_DIST:work.dist}});
   for(const stream of [child.stdout!,child.stderr!])stream.on('data',part=>{output+=part.length;if(output>65536){overflow=true;child!.kill();}});
   child.on('message',(value:any)=>{if(value?.type==='test-listener-bound'){child!.send({type:'stop',nonce});child!.send({type:'test-release-listen'});}if(value?.type==='project-find-fixture-ready'){readySeen=true;child!.send({type:'stop',nonce});}});
   const exit=await new Promise<number|null>((resolve,reject)=>{const timer=setTimeout(()=>{child!.kill();reject(Error('Owned startup cleanup timed out'));},15000);child!.once('error',error=>{clearTimeout(timer);reject(error);});child!.once('exit',code=>{exited=true;clearTimeout(timer);resolve(code);});});
   assert.equal(overflow,false);assert.equal(readySeen,false);assert.equal(exit,mode==='ready-error'?1:0);
   const listener=JSON.parse(await readFile(marker,'utf8'));assert.ok(![4310,4311].includes(listener.port));await assert.rejects(fetch('http://127.0.0.1:'+listener.port));
   const children=await readdir(work.state);assert.equal(children.length,1);const state=path.join(work.state,children[0]),cleanup=JSON.parse(await readFile(path.join(state,'cleanup.json'),'utf8'));assert.equal(cleanup.closed,true);assert.equal(cleanup.storeClosed,true);assert.equal(cleanup.allConnectionsClosed,true);assert.equal(cleanup.port,listener.port);const db=path.join(state,'fixture.sqlite');await rename(db,db+'.closed');await rename(db+'.closed',db);
  }finally{if(child&&!exited){child.kill();await new Promise(resolve=>{child!.once('exit',resolve);const timer=setTimeout(resolve,2000);timer.unref();});}await rm(work.root,{recursive:true,force:true});}
 }
});
test('unknown CLI/config canary metadata is rejected before input archive or browser invocation',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'project-find-canary-'));let invoked=0;
 try{await assert.rejects(captureProjectQuickFind({root,invoke:async()=>{invoked++;},closeCli:async()=>{},ownedSession:'mobile-capture-00000000-0000-0000-0000-000000000000',cliEvidence:{name:'@playwright/cli',version:'0.1.25',entrySha256:'a'.repeat(64),packageSha256:'b'.repeat(64),secret:'PRIVATE_CANARY'} as any}));assert.equal(invoked,0);assert.deepEqual(await readdir(root),[]);}finally{await rm(root,{recursive:true,force:true});}
});
test('owned factory with explicit synthetic unit build/fake browser records three PNGs and sidecar; failure retains separate diagnostic without raw error',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'project-find-full-')),buildRoot=path.join(root,'build'),stage=path.join(root,'stage');await mkdir(stage);
 try{
 await mkdir(path.join(buildRoot,'assets'),{recursive:true});const unitBytes=Buffer.from('/* explicit synthetic unit build; not browser acceptance */');await writeFile(path.join(buildRoot,'assets/unit.js'),unitBytes);await writeFile(path.join(buildRoot,'index.html'),'<title>Synthetic unit build only</title>');await writeFile(path.join(buildRoot,'visual-build.json'),JSON.stringify({schema:'ybh-visual-build/v1',...visualSourceFingerprint(process.cwd()),node:process.version,platform:process.platform,arch:process.arch,bundleVerification:'final-files',files:[{path:'assets/unit.js',sha256:createHash('sha256').update(unitBytes).digest('hex'),bytes:unitBytes.length}]}));
 const verifierSource=await readFile('scripts/verify-project-quick-find.js','utf8');let failure=false,closed=0;
 const flags=['bounded10','inputEnterNoSelection','keyboardAndPointerSelection','receivedOffscreenProject','sameNameExactIds','existingQueryReset','providerAndDraftsPreserved','historyPreserved','modifierAndSyntheticIMERefused','lateInputCancelsOnlyFocus','duplicateRegistryExcluded','syntheticDisconnectHolds','sourceUnchanged'];
 const invoke=async(code:string)=>{
  const replacement='const verifier=fakeVerifier',modified=code.replace('const verifier=('+verifierSource+')',replacement);assert.notEqual(modified,code);
  const fakeVerifier=async(_page:unknown,options:any)=>{
   for(const image of PROJECT_FIND_IMAGES.filter(i=>i.kind==='success')){
    const bytes=await sharp({create:{width:image.width,height:image.height,channels:4,background:'#f4f4f4'}}).png().toBuffer();await options.writeOutput(image.name,bytes);
    if(failure){await options.writeOutput('images/project-find-desktop-failure.png',bytes);throw Error('PROJECT_FIND_PRIVATE_FAKE_ERROR');}
   }
   return {passed:true,results:[false,true].map(mobile=>({mobile,...Object.fromEntries(flags.map(key=>[key,true])),touchSelection:mobile,appWrites:0,extraHistoryQueries:0})),pageErrors:[],actualProvider:false,actualIME:false,actualNetworkDisconnect:false,assistiveTechnology:false,physicalDevice:false};
  };
  return Function('fakeVerifier','return ('+modified+')')(fakeVerifier)({context:()=>({browser:()=>({version:()=> 'unknown'})})});
 };
 const cli=await fakeCli(path.join(root,'fake-cli-install'));
 const options=async()=>{const session=await projectFindCliSession({root:stage,cli,execute:async(_file,args)=>({stdout:args[0]==='--input-type=module'?'{"closed":true}':args[2]==='run-code'?'### Result\n'+JSON.stringify(await invoke(args[3]))+'\n':''})});return {root:stage,buildRoot,invoke:session.invoke,closeCli:async()=>{closed++;await session.close();},ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence};};
 const success=await captureProjectQuickFind(await options());assert.equal(success.status,'recorded');assert.ok(success.sidecarPath);assert.equal(closed,1);
 const sidecarBefore=await readFile(path.join(stage,success.sidecarPath!),'utf8'),record=JSON.parse(sidecarBefore);assert.equal(validate(record,stage).status,'valid');
 const report=JSON.parse(await readFile(path.join(stage,success.reportPath),'utf8'));const imageFiles=report.outputs.filter((f:any)=>f.path.endsWith('.png'));assert.equal(imageFiles.length,3);assert.ok(imageFiles.every((f:any)=>!f.path.includes('failure')));
 for(const image of imageFiles){const bytes=await readFile(path.join(stage,image.path)),metadata=await sharp(bytes).metadata();assert.equal(createHash('sha256').update(bytes).digest('hex'),image.sha256);assert.ok(PROJECT_FIND_IMAGES.some(i=>i.kind==='success'&&metadata.width===i.width&&metadata.height===i.height));}
 const status=JSON.parse(await readFile(path.join(stage,'output/capture-staging/run-'+success.runId+'/outputs/capture-status.json'),'utf8'));assert.equal(status.fixtureClosed,true);assert.equal(status.writerClosed,true);assert.equal(status.cliClosed,true);assert.equal(status.successImages,3);assert.equal(status.failureImages,0);
 const proof=JSON.parse(await readFile(path.join(stage,'output/capture-staging/run-'+success.runId+'/outputs/fixture-proof.json'),'utf8'));assert.equal(proof.unchanged,true);assert.equal(proof.beforeDigest,proof.afterDigest);assert.match(proof.beforeDigest,/^[a-f0-9]{64}$/);
 const trace=JSON.parse(await readFile(path.join(stage,'output/capture-staging/run-'+success.runId+'/outputs/source-trace.json'),'utf8'));assert.equal(trace.config.configFileComparison,'matched');assert.equal(trace.config.actualConfigSha256,trace.config.declaredConfigSha256);assert.equal(trace.config.configBeforeDeleteSha256,trace.config.declaredConfigSha256);
 failure=true;const failed=await captureProjectQuickFind(await options());assert.equal(failed.status,'failed');assert.equal(failed.sidecarPath,undefined);assert.equal(closed,2);
 const failedReport=JSON.parse(await readFile(path.join(stage,failed.reportPath),'utf8'));assert.ok(failedReport.outputs.some((f:any)=>f.path.endsWith('project-find-desktop-failure.png')));
 for(const output of failedReport.outputs)if(output.path.endsWith('.json'))assert.ok(!(await readFile(path.join(stage,output.path),'utf8')).includes('PROJECT_FIND_PRIVATE_FAKE_ERROR'));
 assert.equal(await readFile(path.join(stage,success.sidecarPath!),'utf8'),sidecarBefore);
 }finally{await rm(root,{recursive:true,force:true});}
});
