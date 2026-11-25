import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {mkdir,writeFile,readFile,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const HOME_PACKAGE='com.google.android.apps.nexuslauncher';
const CHROME_PACKAGE='com.android.chrome';
const CHROME_READY_ACTIVITIES=new Set(['com.google.android.apps.chrome.Main','org.chromium.chrome.browser.ChromeTabbedActivity']);
const LAUNCHER_TIMEOUT=90000,FOREGROUND_TIMEOUT=15000;
export const ANDROID_PROBE_SCOPE=Object.freeze({kind:'android-emulator-os-preparation',physicalDevice:false,pwaAcceptance:false,physicalWifiLteHandover:false,oemPowerPolicy:false});
export function androidProbePlan({sdk,runRoot,id=randomUUID(),consolePort=5580,adbServerPort=5041}){
 if(process.platform!=='win32'||!UUID.test(id)||!path.isAbsolute(sdk||'')||!path.isAbsolute(runRoot||''))throw Error('Windows absolute SDK and new run root required');
 sdk=path.resolve(sdk);runRoot=path.resolve(runRoot);
 if(!/^F:\\/i.test(sdk)||!/^F:\\/i.test(runRoot)||sdk===runRoot||sdk.startsWith(runRoot+path.sep)||runRoot.startsWith(sdk+path.sep))throw Error('Separate F drive SDK and run root required');
 if(!Number.isInteger(consolePort)||consolePort<5554||consolePort>5680||consolePort%2||!Number.isInteger(adbServerPort)||adbServerPort<1024||adbServerPort>65535||[5037,4310,4311,consolePort,consolePort+1].includes(adbServerPort))throw Error('Dedicated ADB server and even emulator port required');
 const avdName='ybh_503_'+id.replaceAll('-',''),avdHome=path.join(runRoot,'avd'),avdPath=path.join(avdHome,avdName+'.avd');
 return {schema:'ybh-android-owned-plan/v1',id,sdk,runRoot,avdName,avdHome,avdPath,serial:'emulator-'+consolePort,consolePort,adbPort:consolePort+1,adbServerPort,image:'system-images;android-35;google_apis;x86_64',imagePath:path.join(sdk,'system-images/android-35/google_apis/x86_64'),emulator:path.join(sdk,'emulator/emulator.exe'),adb:path.join(sdk,'platform-tools/adb.exe'),scope:ANDROID_PROBE_SCOPE};
}
export function androidProbeEnvironment(plan,environment=process.env){
 const result={};for(const key of ['SystemRoot','SYSTEMROOT','WINDIR','ComSpec','COMSPEC','PATH','PATHEXT','NUMBER_OF_PROCESSORS','PROCESSOR_ARCHITECTURE'])if(environment[key])result[key]=environment[key];
 return {...result,ANDROID_HOME:plan.sdk,ANDROID_SDK_ROOT:plan.sdk,ANDROID_AVD_HOME:plan.avdHome,ANDROID_USER_HOME:path.join(plan.runRoot,'android-user'),ANDROID_EMULATOR_HOME:path.join(plan.runRoot,'android-user'),HOME:plan.runRoot,USERPROFILE:plan.runRoot,APPDATA:path.join(plan.runRoot,'appdata'),LOCALAPPDATA:path.join(plan.runRoot,'localappdata'),TEMP:path.join(plan.runRoot,'tmp'),TMP:path.join(plan.runRoot,'tmp'),ANDROID_ADB_SERVER_PORT:String(plan.adbServerPort),ADB_SERVER_SOCKET:'tcp:127.0.0.1:'+plan.adbServerPort,ADB_VENDOR_KEYS:path.join(plan.runRoot,'android-user'),ADB_LOCAL_TRANSPORT_MAX_PORT:'0',ADB_MDNS_AUTO_CONNECT:'0',ANDROID_EMULATOR_DISABLE_CRASH_REPORTING:'1'};
}
export function androidAvdConfig(plan){return ['AvdId='+plan.avdName,'avd.ini.encoding=UTF-8','abi.type=x86_64','tag.id=google_apis','tag.display=Google APIs','image.sysdir.1='+plan.imagePath.replaceAll('\\','/')+'/','PlayStore.enabled=false','disk.dataPartition.size=2G','fastboot.forceColdBoot=yes','hw.cpu.arch=x86_64','hw.cpu.ncore=2','hw.ramSize=2048','hw.gpu.enabled=yes','hw.gpu.mode=swiftshader','hw.lcd.density=420','hw.lcd.width=1080','hw.lcd.height=1920','hw.keyboard=yes','hw.mainKeys=no','hw.sdCard=no','hw.audioInput=no','showDeviceFrame=no','vm.heapSize=256'].join('\n')+'\n';}
async function noLinks(file){let current=path.resolve(file);while(true){const s=await lstat(current);if(s.isSymbolicLink())throw Error('Linked Android paths refused');const parent=path.dirname(current);if(parent===current)break;current=parent;}}
async function outsideGit(file){let current=path.resolve(file);while(true){try{await lstat(path.join(current,'.git'));throw Error('Android SDK and run data must stay outside Git');}catch(error){if(error.code!=='ENOENT')throw error;}const parent=path.dirname(current);if(parent===current)break;current=parent;}}
async function unusedPort(port){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',()=>reject(Error('Android port already occupied')));s.listen({host:'127.0.0.1',port,exclusive:true},()=>s.close(error=>error?reject(error):resolve()));});}
function start(file,args,env){
 const child=spawn(file,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe'],shell:false});let output='',overflow=false,done=false;
 const exit=new Promise(resolve=>{child.once('error',()=>{done=true;resolve({code:null,error:true});});child.once('exit',(code,signal)=>{done=true;resolve({code,signal});});});
 for(const stream of [child.stdout,child.stderr])stream.on('data',value=>{if(Buffer.byteLength(output)+value.length>65536){overflow=true;return;}output+=value;});
 return {child,exit,get done(){return done;},get output(){if(overflow)throw Error('Android command output bound exceeded');return output;}};
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function command(file,args,env,timeout=15000){const handle=start(file,args,env);let timer;try{const result=await Promise.race([handle.exit,new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),timeout);})]);if(result.timeout){handle.child.kill();await Promise.race([handle.exit,wait(5000)]);throw Error('Android command timed out');}if(result.error||result.code!==0)throw Error('Android command failed');return handle.output;}finally{clearTimeout(timer);}}
function deadlineAfter(timeout){
 const end=performance.now()+timeout;
 return ()=>{const remaining=Math.ceil(end-performance.now());if(remaining<=0)throw Error('Android state timeout');return remaining;};
}
async function poll(read,accept,{remaining=deadlineAfter(180000),stopped=()=>false}={}){
 for(;;){
  remaining();
  if(stopped())throw Error('Owned Android process stopped');
  let value;try{value=await read(remaining);}catch{}
  const timeLeft=remaining();
  if(stopped())throw Error('Owned Android process stopped');
  if(accept(value))return value;
  await wait(Math.min(1000,timeLeft));
 }
}
function focusedActivity(displays){
 const components=new Set([...displays.matchAll(/^\s*mCurrentFocus=[^\r\n]*?\b([A-Za-z0-9_.]+)\/([A-Za-z0-9_.$]{1,160})(?=[\s}])/gm)]
  .map(([,pkg,activity])=>pkg+'/'+(activity.startsWith('.')?pkg+activity:activity)));
 if(components.size===1)return components.values().next().value;
}
function focusesPackage(activity,pkg){return activity?.startsWith(pkg+'/')===true;}
async function portClosed(port,timeout=2000){return new Promise(resolve=>{const s=net.connect({host:'127.0.0.1',port});s.once('connect',()=>{s.destroy();resolve(false);});s.once('error',()=>resolve(true));s.setTimeout(timeout,()=>{s.destroy();resolve(false);});});}
/** Direct ADB protocol never auto-starts a daemon when the owned server disappears. */
export async function androidAdbService(plan,service,timeout=15000){
 if(!/^emulator-\d+$/.test(plan.serial)||!Number.isInteger(plan.adbServerPort)||plan.adbServerPort<1024||[5037,4310,4311].includes(plan.adbServerPort)||!(/^(shell:[a-zA-Z0-9._ :/-]+|reboot:)$/.test(service)))throw Error('Explicit owned Android service required');
 return new Promise((resolve,reject)=>{const socket=net.connect({host:'127.0.0.1',port:plan.adbServerPort});let phase='transport',buffer=Buffer.alloc(0),result='',finished=false;
  const finish=(error)=>{if(finished)return;finished=true;clearTimeout(timer);socket.destroy();error?reject(Error('Owned ADB protocol failed')):resolve(result);};
  const timer=setTimeout(()=>finish(true),timeout);
  const send=value=>socket.write(Buffer.from(Buffer.byteLength(value).toString(16).padStart(4,'0')+value));
  socket.once('connect',()=>send('host:transport:'+plan.serial));socket.once('error',()=>finish(true));
  socket.on('data',data=>{buffer=Buffer.concat([buffer,data]);if(buffer.length+Buffer.byteLength(result)>65536){finish(true);return;}if(phase!=='body'&&buffer.length>=4){if(buffer.subarray(0,4).toString()!=='OKAY'){finish(true);return;}buffer=buffer.subarray(4);if(phase==='transport'){phase='service';send(service);return;}phase='body';}if(phase==='body'){result+=buffer.toString('utf8');buffer=Buffer.alloc(0);}});
  socket.once('end',()=>finish(phase!=='body'));socket.once('close',()=>{if(!finished)finish(true);});
 });
}
export async function runAndroidOwnedProbe(plan,{onPhase}={}){
 if(onPhase!==undefined&&typeof onPhase!=='function')throw Error('Explicit Android lifecycle callback required');
 const canonical=androidProbePlan(plan);if(JSON.stringify(plan)!==JSON.stringify(canonical))throw Error('Canonical owned Android plan required');plan=canonical;
 const environment=androidProbeEnvironment(plan);const report={schema:'ybh-android-owned-probe/v1',id:plan.id,scope:ANDROID_PROBE_SCOPE,status:'incomplete',phase:'prerequisites',checks:{},cleanup:{emulatorExited:false,adbServerExited:false,portsClosed:false}};let emulator,adbServer,identityVerified=false,cancelled=false,access,verifyOwned;
 const cancelledSignal=()=>{cancelled=true;};process.once('SIGINT',cancelledSignal);process.once('SIGTERM',cancelledSignal);
 try{
  await outsideGit(plan.sdk);await outsideGit(plan.runRoot);await noLinks(plan.sdk);for(const file of [plan.emulator,plan.adb,path.join(plan.imagePath,'system.img'),path.join(plan.sdk,'licenses/android-sdk-license')]){await noLinks(file);const s=await lstat(file);if(!s.isFile())throw Error('Installed SDK files and accepted license record required');}
  await noLinks(path.dirname(plan.runRoot));for(const port of [plan.consolePort,plan.adbPort,plan.adbServerPort])await unusedPort(port);
  await mkdir(plan.runRoot);await writeFile(path.join(plan.runRoot,'.ybh-android-owner'),JSON.stringify({id:plan.id,avdName:plan.avdName,serial:plan.serial,adbServerPort:plan.adbServerPort}),{flag:'wx'});
  for(const dir of [plan.avdPath,environment.ANDROID_USER_HOME,environment.APPDATA,environment.LOCALAPPDATA,environment.TEMP])await mkdir(dir,{recursive:true});
  await writeFile(path.join(plan.avdPath,'config.ini'),androidAvdConfig(plan),{flag:'wx'});await writeFile(path.join(plan.avdHome,plan.avdName+'.ini'),'avd.ini.encoding=UTF-8\npath='+plan.avdPath+'\ntarget=android-35\n',{flag:'wx'});
  report.binarySha256={emulator:createHash('sha256').update(await readFile(plan.emulator)).digest('hex'),adb:createHash('sha256').update(await readFile(plan.adb)).digest('hex')};
  report.phase='acceleration';const acceleration=await command(plan.emulator,['-accel-check'],environment);if(!/WHPX|Windows Hypervisor Platform/i.test(acceleration)||!/usable|installed/i.test(acceleration))throw Error('WHPX acceleration unavailable');report.checks.whpxAvailable=true;
  // Windows ADB recognizes the literal localhost as a loopback listener.
  report.phase='boot';adbServer=start(plan.adb,['-L','tcp:localhost:'+plan.adbServerPort,'--one-device','ybh-no-physical-usb-'+plan.id,'server','nodaemon'],environment);
  await poll(async remaining=>!(await portClosed(plan.adbServerPort,Math.min(2000,remaining()))),v=>v===true,{remaining:deadlineAfter(15000),stopped:()=>adbServer.done||cancelled});
  emulator=start(plan.emulator,['-avd',plan.avdName,'-port',String(plan.consolePort),'-no-window','-no-audio','-no-snapshot','-no-boot-anim','-accel','on','-gpu','swiftshader','-memory','2048','-cores','2'],environment);
  const adb=(args,timeout)=>{if(adbServer.done)throw Error('Owned ADB server stopped');if(args[0]==='reboot')return androidAdbService(plan,'reboot:',timeout);if(args[0]!=='shell'||args.slice(1).some(value=>!/^[a-zA-Z0-9._:/-]+$/.test(value)))throw Error('Fixed owned Android command required');return androidAdbService(plan,'shell:'+args.slice(1).join(' '),timeout);};
  const stopped=()=>emulator.done||adbServer.done||cancelled;
  await poll(remaining=>adb(['shell','getprop','sys.boot_completed'],Math.min(15000,remaining())),v=>v?.trim()==='1',{stopped});
  const name=(await adb(['shell','getprop','ro.boot.qemu.avd_name'])).trim();if(name!==plan.avdName||(await adb(['shell','getprop','ro.kernel.qemu'])).trim()!=='1')throw Error('Owned emulator identity mismatch');identityVerified=true;report.checks.ownedVirtualOs=true;
  verifyOwned=async remaining=>{
   if(emulator.done||adbServer.done||!identityVerified||JSON.parse(await readFile(path.join(plan.runRoot,'.ybh-android-owner'),'utf8')).id!==plan.id||
      (await adb(['shell','getprop','ro.boot.qemu.avd_name'],Math.min(15000,remaining()))).trim()!==plan.avdName||
      (await adb(['shell','getprop','ro.kernel.qemu'],Math.min(15000,remaining()))).trim()!=='1'||emulator.done||adbServer.done)throw Error('Owned Android identity lost');
  };
  const assertOwned=async(remaining=deadlineAfter(15000))=>{
   if(stopped())throw Error('Owned Android process stopped');
   await verifyOwned(remaining);
   if(stopped())throw Error('Owned Android process stopped');
  };
  const windowFocus=async remaining=>focusedActivity(await adb(['shell','dumpsys','window','displays'],Math.min(15000,remaining())));
  const waitForHome=async timeout=>{
   const remaining=deadlineAfter(timeout);
   await assertOwned(remaining);
   await poll(windowFocus,activity=>focusesPackage(activity,HOME_PACKAGE),{remaining,stopped});
   await assertOwned(remaining);
  };
  let launcherReady=false;
  access=Object.freeze({assertOwned,foregroundChrome:async()=>{
   const remaining=deadlineAfter(FOREGROUND_TIMEOUT);
   const observation={status:'guest-chrome-foreground-unverified'};
   report.chromeForeground=observation;
   await assertOwned(remaining);
   if(!launcherReady)throw Error(observation.status);
   if(!/^package:\/[^\r\n]+\.apk/m.test(await adb(['shell','pm','path',CHROME_PACKAGE],remaining()))){
    observation.status='guest-chrome-unavailable';
    throw Error(observation.status);
   }
   const launch=await adb(['shell','am','start','-W','-a','android.intent.action.MAIN','-c','android.intent.category.LAUNCHER','-p',CHROME_PACKAGE],remaining());
   if(!/^Status: ok\r?$/m.test(launch)||/^(?:Error|Exception)\b/im.test(launch))throw Error(observation.status);
   const activity=await poll(windowFocus,value=>focusesPackage(value,CHROME_PACKAGE),{remaining,stopped});
   await assertOwned(remaining);
   observation.activity=activity;
   if(/(?:FirstRun|Terms|Consent|SetupWizard)/i.test(activity)){
    observation.status='guest-chrome-consent-required';
    throw Error(observation.status);
   }
   if(!CHROME_READY_ACTIVITIES.has(activity.split('/')[1]))throw Error(observation.status);
   observation.status='ready';
  }});
  report.os={sdk:Number((await adb(['shell','getprop','ro.build.version.sdk'])).trim()),release:(await adb(['shell','getprop','ro.build.version.release'])).trim()};if(report.os.sdk!==35)throw Error('Unexpected Android API');
  report.phase='launcher-ready';await waitForHome(LAUNCHER_TIMEOUT);launcherReady=true;report.checks.guestLauncherReady=true;
  await onPhase?.('booted',access);
  report.phase='lock';await assertOwned();await adb(['shell','input','keyevent','223']);await poll(remaining=>adb(['shell','dumpsys','power'],remaining()),v=>/mWakefulness=Asleep/.test(v||''),{remaining:deadlineAfter(FOREGROUND_TIMEOUT),stopped});report.checks.virtualOsSleep=true;
  await onPhase?.('locked',access);
  await assertOwned();await adb(['shell','input','keyevent','224']);await adb(['shell','wm','dismiss-keyguard']);await poll(remaining=>adb(['shell','dumpsys','power'],remaining()),v=>/mWakefulness=Awake/.test(v||''),{remaining:deadlineAfter(FOREGROUND_TIMEOUT),stopped});report.checks.virtualOsWake=true;
  await onPhase?.('unlocked',access);
  report.phase='app-switch';await assertOwned();await adb(['shell','am','start','-a','android.settings.SETTINGS']);await poll(windowFocus,activity=>focusesPackage(activity,'com.android.settings'),{remaining:deadlineAfter(FOREGROUND_TIMEOUT),stopped});await assertOwned();await adb(['shell','input','keyevent','3']);await waitForHome(FOREGROUND_TIMEOUT);report.checks.virtualOsAppSwitch=true;
  await onPhase?.('app-backgrounded',access);await onPhase?.('before-reboot',access);
  report.phase='reboot';const before=Number((await adb(['shell','settings','get','global','boot_count'])).trim());if(!Number.isSafeInteger(before)||before<1)throw Error('Boot count unavailable');await assertOwned();launcherReady=false;await adb(['reboot']);
  await poll(async remaining=>{
   const boot=(await adb(['shell','getprop','sys.boot_completed'],Math.min(15000,remaining()))).trim();
   if(boot==='1')return Number((await adb(['shell','settings','get','global','boot_count'],Math.min(15000,remaining()))).trim());
  },count=>Number.isSafeInteger(count)&&count>before,{stopped});
  report.phase='reboot-launcher-ready';await waitForHome(LAUNCHER_TIMEOUT);launcherReady=true;report.checks.virtualOsReboot=true;
  await onPhase?.('rebooted',access);
  report.phase='completed';report.status='os-probe-passed';
 }catch{report.status='failed';report.failure='android-owned-probe-failed';}
 finally{
  if(access&&onPhase)try{await onPhase('closing',access);}catch{report.status='failed';report.failure='android-lifecycle-cleanup-unverified';}
  if(verifyOwned&&emulator&&!emulator.done&&adbServer&&!adbServer.done)try{
   const remaining=deadlineAfter(10000);
   await verifyOwned(remaining);
   await androidAdbService(plan,'shell:reboot -p',remaining());
  }catch{}
  if(emulator){await Promise.race([emulator.exit,wait(15000)]);report.cleanup.emulatorExited=emulator.done;}else report.cleanup.emulatorExited=true;
  // A live unidentified emulator is quarantined. Do not kill a process tree or any existing ADB daemon.
  if(adbServer){if(!adbServer.done)adbServer.child.kill();await Promise.race([adbServer.exit,wait(5000)]);report.cleanup.adbServerExited=adbServer.done;}else report.cleanup.adbServerExited=true;
  report.cleanup.portsClosed=emulator||adbServer?(await Promise.all([plan.consolePort,plan.adbPort,plan.adbServerPort].map(port=>portClosed(port)))).every(Boolean):true;
  if(!Object.values(report.cleanup).every(Boolean)){report.status='quarantined';report.failure='owned-android-cleanup-unverified';}
  process.removeListener('SIGINT',cancelledSignal);process.removeListener('SIGTERM',cancelledSignal);
  try{const marker=JSON.parse(await readFile(path.join(plan.runRoot,'.ybh-android-owner'),'utf8'));if(marker.id===plan.id)await writeFile(path.join(plan.runRoot,'os-probe.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});}catch{}
 }
 return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 const args=process.argv.slice(2),run=args[0]==='--run';if(!['--plan','--run'].includes(args[0])||args.length!==5||args[1]!=='--sdk'||args[3]!=='--run-root')throw Error('Explicit Android plan/run arguments required');const plan=androidProbePlan({sdk:args[2],runRoot:args[4]});const result=run?await runAndroidOwnedProbe(plan):plan;console.log(JSON.stringify(result,null,2));if(run&&result.status!=='os-probe-passed')process.exitCode=1;
}catch{console.error('{"error":"android-owned-probe-refused","hint":"Use --plan --sdk <installed-F-SDK> --run-root <new-F-directory>. --run requires accepted installed SDK packages; it never installs or accepts licenses."}');process.exitCode=1;}
