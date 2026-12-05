import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {access,mkdtemp,readdir,rm,writeFile,readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {tmpdir} from 'node:os';
import net from 'node:net';
import {tempEnvironment,windowsAndroidTestTempRoot} from '../scripts/test-temp.mjs';
import {androidProbePlan,androidProbeEnvironment,androidAvdConfig,androidAdbService,runAndroidOwnedProbe,ANDROID_PROBE_SCOPE} from '../scripts/android-owned-probe.mjs';
const exec=promisify(execFile),windows=process.platform==='win32';
const parameters=()=>({sdk:'F:/CodexTools/ybh-android-unit-'+randomUUID(),runRoot:'F:/CodexTemp/ybh-android-unit-'+randomUUID()});
test('Android preparation rejects system disk, shared directories and reserved or ambiguous ports',{skip:!windows},()=>{
 const valid=parameters();assert.equal(androidProbePlan(valid).serial,'emulator-5580');
 for(const override of [{sdk:'C:/Android'},{runRoot:'relative'},{runRoot:valid.sdk},{runRoot:valid.sdk+'/child'},{sdk:valid.runRoot+'/child'},{adbServerPort:5037},{adbServerPort:4310},{adbServerPort:5580},{consolePort:5581},{id:'../existing'}])assert.throws(()=>androidProbePlan({...valid,...override}));
});
test('Android child environment removes inherited credentials, device targets and user storage',{skip:!windows},()=>{
 const plan=androidProbePlan(parameters()),env=androidProbeEnvironment(plan,{PATH:'chosen-path',OPENAI_API_KEY:'PRIVATE',ANDROID_SERIAL:'real-device',ANDROID_AVD_HOME:'user-avds',ADB_SERVER_SOCKET:'tcp:localhost:5037',HOME:'user-home'});
 assert.equal(env.OPENAI_API_KEY,undefined);assert.equal(env.ANDROID_SERIAL,undefined);assert.equal(env.PATH,'chosen-path');assert.equal(env.ANDROID_AVD_HOME,plan.avdHome);assert.equal(env.ADB_LOCAL_TRANSPORT_MAX_PORT,'0');assert.equal(env.ADB_MDNS_AUTO_CONNECT,'0');assert.equal(env.ADB_SERVER_SOCKET,'tcp:127.0.0.1:5041');assert.equal(env.HOME,plan.runRoot);assert.equal(env.USERPROFILE,plan.runRoot);assert.equal(env.TEMP,path.join(plan.runRoot,'tmp'));
 const ini=androidAvdConfig(plan);assert.ok(ini.includes('AvdId='+plan.avdName));assert.ok(ini.includes(plan.imagePath.replaceAll('\\','/')));assert.ok(ini.includes('hw.ramSize=2048'));assert.deepEqual(plan.scope,ANDROID_PROBE_SCOPE);assert.equal(plan.scope.pwaAcceptance,false);assert.equal(plan.scope.physicalWifiLteHandover,false);
});
test('mutated executable plan and absent SDK fail before creating any run files or processes',{skip:!windows},async()=>{
 const plan=androidProbePlan(parameters());await assert.rejects(runAndroidOwnedProbe({...plan,adb:process.execPath}),/Canonical/);const result=await runAndroidOwnedProbe(plan);assert.equal(result.status,'failed');assert.equal(result.phase,'prerequisites');assert.deepEqual(result.checks,{});assert.deepEqual(result.cleanup,{emulatorExited:true,adbServerExited:true,portsClosed:true});await assert.rejects(access(plan.runRoot));
});
test('CLI plan is read only and missing arguments fail without side effects',{skip:!windows},async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'android-plan-'));try{const plan=parameters();const result=await exec(process.execPath,[path.resolve('scripts/android-owned-probe.mjs'),'--plan','--sdk',plan.sdk,'--run-root',plan.runRoot],{cwd:directory,windowsHide:true,maxBuffer:16384});assert.equal(JSON.parse(result.stdout).scope.physicalDevice,false);await assert.rejects(access(plan.runRoot));assert.deepEqual(await readdir(directory),[]);await assert.rejects(exec(process.execPath,[path.resolve('scripts/android-owned-probe.mjs')],{cwd:directory,windowsHide:true,maxBuffer:16384}),error=>{assert.match((error as Error&{stderr:string}).stderr,/android-owned-probe-refused/);return true;});assert.deepEqual(await readdir(directory),[]);}finally{await rm(directory,{recursive:true,force:true});}
});
test('SDK installer requires an immutable plan digest and exact license approval before creating the SDK',{skip:!windows},async()=>{
 const directory=await mkdtemp(path.join(windowsAndroidTestTempRoot(),'android-license-'));const sdk=path.join(directory,'sdk'),file=path.join(directory,'install-plan.json'),helper=path.resolve('scripts/android-sdk-install.ps1');
 try{const document={schema:'ybh-android-sdk-install-plan/v1',sdkRoot:sdk,evidenceRoot:directory,license:{id:'android-sdk-license',sha256:'a'.repeat(64)}};await writeFile(file,JSON.stringify(document));const {createHash}=await import('node:crypto');const sha=createHash('sha256').update(await readFile(file)).digest('hex');
 for(const args of [[],['-PlanSha256','0'.repeat(64),'-ApprovedLicenseSha256','a'.repeat(64)],['-PlanSha256',sha,'-ApprovedLicenseSha256','b'.repeat(64)]]){await assert.rejects(exec('pwsh',['-NoProfile','-File',helper,'-Mode','Install','-PlanFile',file,...args],{env:{...process.env,...tempEnvironment(directory)},windowsHide:true,maxBuffer:16384,timeout:10000}),error=>{assert.match((error as Error&{stderr:string}).stderr,/android-sdk-preparation-refused/);return true;});await assert.rejects(access(sdk));assert.deepEqual(await readdir(directory),['install-plan.json']);}
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('direct ADB selects only the explicit serial, bounds replies and fails when its server disappears without launching a daemon',{skip:!windows},async()=>{
 const requests:string[]=[];let overflow=false;const server=net.createServer(socket=>{let buffer=Buffer.alloc(0);socket.on('error',()=>{});socket.on('data',data=>{buffer=Buffer.concat([buffer,data]);while(buffer.length>=4){const length=Number.parseInt(buffer.subarray(0,4).toString(),16);if(buffer.length<4+length)return;const service=buffer.subarray(4,4+length).toString();buffer=buffer.subarray(4+length);requests.push(service);socket.write('OKAY');if(service.startsWith('shell:'))socket.end(overflow?'x'.repeat(65537):'1\n');}});});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const port=(server.address() as net.AddressInfo).port,plan=androidProbePlan({...parameters(),adbServerPort:port});
 try{assert.equal(await androidAdbService(plan,'shell:getprop sys.boot_completed'),'1\n');assert.deepEqual(requests,['host:transport:emulator-5580','shell:getprop sys.boot_completed']);await assert.rejects(androidAdbService(plan,'shell:getprop; arbitrary'),/Explicit/);overflow=true;await assert.rejects(androidAdbService(plan,'shell:getprop sys.boot_completed'),/protocol/);}finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}await assert.rejects(androidAdbService(plan,'shell:getprop sys.boot_completed',1000),/protocol/);
});
