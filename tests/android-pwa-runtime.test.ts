import {test} from 'node:test';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {access,mkdtemp,mkdir,readdir,rm,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {tempEnvironment,windowsAndroidTestTempRoot} from '../scripts/test-temp.mjs';
import {ANDROID_PWA_SCOPE,ANDROID_PWA_PHASES,androidPwaCompleted,androidSnapshotObserver,androidBoundedJson,androidCreationFailure,persistAndroidPwaReport} from '../scripts/android-pwa-runtime.mjs';
import type {AndroidProbeReport} from '../scripts/android-owned-probe.mjs';
const exec=promisify(execFile);

test('PWA gate rejects absent OS proofs, lost cleanup and missing lifecycle phases; synthetic gates are not a runtime result',()=>{
 const os:AndroidProbeReport={schema:'ybh-android-owned-probe/v1',id:randomUUID(),scope:{kind:'android-emulator-os-preparation',physicalDevice:false,pwaAcceptance:false,physicalWifiLteHandover:false,oemPowerPolicy:false},status:'os-probe-passed',phase:'completed',os:{sdk:35,release:'15'},checks:Object.fromEntries(['ownedVirtualOs','guestLauncherReady','virtualOsSleep','virtualOsWake','virtualOsAppSwitch','virtualOsReboot'].map(k=>[k,true])),cleanup:{emulatorExited:true,adbServerExited:true,portsClosed:true}};
 const proof={phases:[...ANDROID_PWA_PHASES],sourceMatched:true,checks:Object.fromEntries(['androidChrome','connected','manifest','cacheStaticOnly','sleepHidden','wakeResynchronized','appResynchronized','cacheSurvivedReboot','rebootResynchronized','offlineFixedNotice','accessRefusal','staleIndication','noObservationMutation'].map(k=>[k,true])),cleanup:{targets:true,forwards:true,fixture:true,bridge:true},os};
 assert.equal(androidPwaCompleted(proof),true);assert.equal(androidPwaCompleted({...proof,os:undefined}),false);
 assert.equal(androidPwaCompleted({...proof,os:{...os,checks:{...os.checks,guestLauncherReady:false}}}),false);
 assert.equal(androidPwaCompleted({...proof,os:{...os,failure:'android-owned-probe-failed'}}),false);
 for(const change of [{sourceMatched:false},{phases:proof.phases.slice(0,-1)},{phases:[...proof.phases,'closing']},{checks:{...proof.checks,cacheSurvivedReboot:false}},{cleanup:{...proof.cleanup,forwards:false}},{os:{...os,status:'quarantined' as const}},{os:{...os,os:{sdk:34,release:'14'}}},{os:{...os,checks:{...os.checks,virtualOsReboot:false}}},{os:{...os,cleanup:{emulatorExited:false,adbServerExited:true,portsClosed:true}}}])assert.equal(androidPwaCompleted({...proof,...change}),false);
 assert.equal(ANDROID_PWA_SCOPE.physicalDevice,false);assert.equal(ANDROID_PWA_SCOPE.physicalWifiLteHandover,false);assert.equal(ANDROID_PWA_SCOPE.appInstalled,false);
});

test('snapshot observer counts only completed GET200 snapshot replies on its own listener and stops after close',async()=>{
 const server=http.createServer((req,res)=>{res.writeHead(req.url==='/forbidden'?403:200,{'Content-Type':'application/json'});res.end('{}');});await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const port=(server.address() as AddressInfo).port,observe=androidSnapshotObserver(port);
 try{for(const [target,method] of [['/api/snapshot','GET'],['/api/snapshot?PRIVATE_URL_CANARY','GET'],['/api/snapshot','POST'],['/forbidden','GET'],['/api/snapshot','GET']])await fetch(`http://127.0.0.1:${port}${target}`,{method});assert.deepEqual(observe.snapshot(),{count:2,bounded:true});assert(!JSON.stringify(observe.snapshot()).includes('PRIVATE_URL_CANARY'));observe.close();await fetch(`http://127.0.0.1:${port}/api/snapshot`);assert.deepEqual(observe.snapshot(),{count:2,bounded:true});}finally{observe.close();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

test('Android PWA CLI plan creates no SDK, AVD or run directory',{skip:process.platform!=='win32'},async t=>{
 const directory=await mkdtemp(path.join(windowsAndroidTestTempRoot(),'ybh-pwa-plan-'));t.after(()=>rm(directory,{recursive:true,force:true}));await writeFile(path.join(directory,'.owner'),'android-pwa-plan-test');const runRoot=path.join(directory,'new-run'),sdk=path.join(directory,'new-sdk');
 const result=await exec(process.execPath,[path.resolve('scripts/android-pwa-runtime.mjs'),'--plan','--sdk',sdk,'--run-root',runRoot],{env:{...process.env,...tempEnvironment(directory)},windowsHide:true,timeout:10000,maxBuffer:16384});const plan=JSON.parse(result.stdout);assert.equal(plan.acceptance,false);assert.equal(plan.pwaScope.physicalDevice,false);assert.deepEqual(plan.phases,ANDROID_PWA_PHASES);await assert.rejects(access(runRoot));await assert.rejects(access(sdk));assert.deepEqual(await readdir(directory),['.owner']);
});

test('bounded JSON rejects overflowing or refused replies and cannot store raw diagnostics',async()=>{
 assert.deepEqual(await androidBoundedJson(new Response('{"count":1}'),16),{count:1});await assert.rejects(androidBoundedJson(new Response('x'.repeat(17)),16));await assert.rejects(androidBoundedJson(new Response('PRIVATE_RESPONSE_CANARY',{status:403})));await assert.rejects(androidBoundedJson(new Response(new Uint8Array([255])),16));
});

test('forward creation uncertainty and failed retained-target cleanup remain sticky',()=>{
 const cleanup={targets:true,forwards:true};androidCreationFailure(cleanup,{cleanup:{targetClosed:true,webSocketClosed:true,forwardRemoved:false}},'cdp');assert.deepEqual(cleanup,{targets:true,forwards:false});androidCreationFailure(cleanup,{cleanup:{targetClosed:true,webSocketClosed:true,forwardRemoved:true}},'cdp');assert.equal(cleanup.forwards,false);androidCreationFailure(cleanup,{},'cdp');assert.equal(cleanup.targets,false);const reverse={forwards:true};androidCreationFailure(reverse,{},'reverse');assert.equal(reverse.forwards,false);
});

test('missing ownership or failed report write cannot retain success or emit a final receipt',{skip:process.platform!=='win32'},async t=>{
 const runRoot=await mkdtemp(path.join(tmpdir(),'ybh-pwa-evidence-')),id=randomUUID(),report:Record<string,unknown>={status:'emulator-pwa-verified',actualAndroidAcceptance:true,source:{}};
 t.after(()=>rm(runRoot,{recursive:true,force:true}));
 assert.equal(await persistAndroidPwaReport({runRoot,id},report,[]),false);assert.equal(report.actualAndroidAcceptance,false);assert.equal(report.status,'failed');assert.deepEqual(await readdir(runRoot),[]);
 await writeFile(path.join(runRoot,'.ybh-android-owner'),JSON.stringify({id}));await mkdir(path.join(runRoot,'pwa-probe.json'));report.status='emulator-pwa-verified';report.actualAndroidAcceptance=true;assert.equal(await persistAndroidPwaReport({runRoot,id},report,[]),false);assert.equal(report.actualAndroidAcceptance,false);await assert.rejects(access(path.join(runRoot,'pwa-receipt.json')));await access(path.join(runRoot,'pwa-inputs.json'));
});
