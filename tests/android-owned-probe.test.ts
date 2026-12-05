import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {access,mkdtemp,mkdir,readdir,rm,writeFile,readFile} from 'node:fs/promises';
import childProcess,{execFile} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {syncBuiltinESMExports} from 'node:module';
import {PassThrough} from 'node:stream';
import {promisify} from 'node:util';
import path from 'node:path';
import {tmpdir} from 'node:os';
import net from 'node:net';
import {tempEnvironment,windowsAndroidTestTempRoot} from '../scripts/test-temp.mjs';
import {androidProbePlan,androidProbeEnvironment,androidAvdConfig,androidAdbService,runAndroidOwnedProbe,ANDROID_PROBE_SCOPE} from '../scripts/android-owned-probe.mjs';
import type {AndroidLifecyclePhase} from '../scripts/android-owned-probe.mjs';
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

test('partial ADB replies cannot keep the command alive past its deadline',{skip:!windows},async()=>{
 const server=net.createServer(socket=>{
  // The client destroys its socket at the deadline while replies are still arriving.
  socket.on('error',(error:NodeJS.ErrnoException)=>{
   if(error.code!=='ECONNRESET')throw error;
  });
  socket.once('data',()=>{
   socket.write('OKAY');
   socket.once('data',()=>{
    socket.write('OKAY');
    const interval=setInterval(()=>socket.write('x'),25);
    const end=setTimeout(()=>socket.end(),1000);
    socket.once('close',()=>{clearInterval(interval);clearTimeout(end);});
   });
  });
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const plan=androidProbePlan({...parameters(),adbServerPort:(server.address() as net.AddressInfo).port});
 try{await assert.rejects(androidAdbService(plan,'shell:getprop sys.boot_completed',350),/protocol/);}
 finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

test('owned probe waits for Home and separates optional Chrome observation from its OS verdict',{skip:!windows,timeout:30000},async t=>{
 const root=await mkdtemp('F:/CodexTemp/ybh-android-lifecycle-');
 t.after(()=>rm(root,{recursive:true,force:true}));
 const home='com.google.android.apps.nexuslauncher/.NexusLauncherActivity';
 const firstRun='com.android.chrome/org.chromium.chrome.browser.firstrun.FirstRunActivity';
 const tabbed='com.android.chrome/org.chromium.chrome.browser.ChromeTabbedActivity';
 const launch='shell:am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p com.android.chrome';

 for(const mode of ['os-only','caught','propagated','ready','launch-refused','identity-lost'] as const)await t.test(mode,async t=>{
  const requests:string[]=[],phases:AndroidLifecyclePhase[]=[];
  let focus=home,homeReads=0,count=1,asleep=false,identityLost=false,foreignIdentityReads=0;
  const server=net.createServer(socket=>{
   let buffer=Buffer.alloc(0),selected=false;
   socket.on('error',()=>{});
   socket.on('data',data=>{
    buffer=Buffer.concat([buffer,data]);
    while(buffer.length>=4){
     const length=Number.parseInt(buffer.subarray(0,4).toString(),16);
     if(buffer.length<4+length)return;
     const service=buffer.subarray(4,4+length).toString();
     buffer=buffer.subarray(4+length);
     requests.push(service);
     if(!selected){
      assert.equal(service,'host:transport:'+plan.serial);
      selected=true;
      socket.write('OKAY');
      continue;
     }
     let reply='';
     switch(service){
      case 'shell:getprop sys.boot_completed': reply='1';break;
      case 'shell:getprop ro.boot.qemu.avd_name':
       reply=identityLost?'foreign-avd':plan.avdName;
       if(identityLost&&++foreignIdentityReads===2)setImmediate(()=>emulator.emit('exit',0,null));
       break;
      case 'shell:getprop ro.kernel.qemu': reply='1';break;
      case 'shell:getprop ro.build.version.sdk': reply='35';break;
      case 'shell:getprop ro.build.version.release': reply='15';break;
      case 'shell:dumpsys window displays':
       // A launcher-looking overlay must not enable the first callback or sleep.
       reply='  mCurrentFocus=Window{abc u0 '+(focus===home&&homeReads++===0?'com.example.launcher/.Overlay':focus)+'}\n';
       if(mode==='identity-lost')identityLost=true;
       break;
      case 'shell:dumpsys power': reply='mWakefulness='+(asleep?'Asleep':'Awake');break;
      case 'shell:input keyevent 223': asleep=true;break;
      case 'shell:input keyevent 224': asleep=false;break;
      case 'shell:wm dismiss-keyguard': break;
      case 'shell:am start -a android.settings.SETTINGS': focus='com.android.settings/.Settings';break;
      case 'shell:input keyevent 3': focus=home;break;
      case 'shell:settings get global boot_count': reply=String(count);break;
      case 'reboot:': count++;focus=home;homeReads=0;break;
      case 'shell:pm path com.android.chrome': reply='package:/fake/base.apk';break;
      case launch:
       focus=mode==='ready'||mode==='launch-refused'?tabbed:firstRun;
       reply=mode==='launch-refused'?'Error: Activity not started':'Status: ok\r\n';
       break;
      case 'shell:reboot -p': emulator.emit('exit',0,null);break;
      default: assert.fail('Unexpected fake ADB command '+service);
     }
     socket.end('OKAY'+reply);
    }
   });
  });
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=(server.address() as net.AddressInfo).port;
  await new Promise<void>(resolve=>server.close(()=>resolve()));
  const plan=androidProbePlan({sdk:path.join(root,mode+'-sdk'),runRoot:path.join(root,mode+'-run'),adbServerPort:port});
  for(const file of [plan.emulator,plan.adb,path.join(plan.imagePath,'system.img'),path.join(plan.sdk,'licenses/android-sdk-license')]){
   await mkdir(path.dirname(file),{recursive:true});
   await writeFile(file,'fake SDK marker');
  }
  const fakeChild=()=>Object.assign(new EventEmitter(),{stdout:new PassThrough(),stderr:new PassThrough()});
  const emulator=fakeChild();
  const adbServer=Object.assign(fakeChild(),{kill:()=>{
   server.close(()=>adbServer.emit('exit',0,null));return true;
  }});
  const spawn=t.mock.method(childProcess,'spawn',(file:string,args:string[])=>{
   if(file===plan.emulator&&args[0]==='-accel-check'){
    const child=fakeChild();
    setImmediate(()=>{child.stdout.write('WHPX installed and usable');child.emit('exit',0,null);});
    return child;
   }
   if(file===plan.adb){
    assert.deepEqual(args,['-L','tcp:localhost:'+port,'--one-device','ybh-no-physical-usb-'+plan.id,'server','nodaemon']);
    server.listen(port,'127.0.0.1');
    return adbServer;
   }
   assert.equal(file,plan.emulator);
   assert.deepEqual(args.slice(0,4),['-avd',plan.avdName,'-port',String(plan.consolePort)]);
   return emulator;
  });
  syncBuiltinESMExports();
  t.after(()=>{spawn.mock.restore();syncBuiltinESMExports();});

  const report=await runAndroidOwnedProbe(plan,mode==='os-only'?undefined:{onPhase:async(phase,access)=>{
   phases.push(phase);
   if(phase==='booted'){
    assert.ok(homeReads>=2);
    if(mode==='propagated'||mode==='ready'||mode==='launch-refused')await access.foregroundChrome();
   }
   if(phase==='rebooted')assert.ok(homeReads>=2);
   if(phase==='closing'&&mode==='caught')await assert.rejects(access.foregroundChrome(),/guest-chrome-consent-required/);
  }});
  assert.deepEqual(report.cleanup,{emulatorExited:true,adbServerExited:true,portsClosed:true});
  assert.deepEqual(JSON.parse(await readFile(path.join(plan.runRoot,'os-probe.json'),'utf8')),report);
  if(mode==='propagated'||mode==='launch-refused'||mode==='identity-lost'){
   assert.equal(report.status,'failed');
   assert.equal(report.failure,'android-owned-probe-failed');
   assert.equal(report.phase,'launcher-ready');
   assert.deepEqual(phases,mode==='identity-lost'?['closing']:['booted','closing']);
   assert.ok(!requests.includes('shell:input keyevent 223'));
  }else{
   assert.equal(report.status,'os-probe-passed');
   assert.equal(report.failure,undefined);
   assert.equal(report.checks.guestLauncherReady,true);
   assert.equal(report.checks.virtualOsReboot,true);
   assert.equal(homeReads,2);
  }
  if(mode==='caught'||mode==='propagated')assert.deepEqual(report.chromeForeground,{status:'guest-chrome-consent-required',activity:firstRun});
  else if(mode==='ready')assert.deepEqual(report.chromeForeground,{status:'ready',activity:tabbed});
  else if(mode==='launch-refused')assert.deepEqual(report.chromeForeground,{status:'guest-chrome-foreground-unverified'});
  else assert.equal(report.chromeForeground,undefined);
  assert.equal(requests.filter(value=>value===launch).length,mode==='os-only'||mode==='identity-lost'?0:1);
  assert.equal(requests.includes('shell:reboot -p'),mode!=='identity-lost');
 });
});
