import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {channel} from 'node:diagnostics_channel';
import {androidProbePlan,runAndroidOwnedProbe} from './android-owned-probe.mjs';
import {startLifecycleFixture,createLifecycleBridge} from './light-lifecycle-capture.mjs';
import {visualSourceFingerprint,stableVisualFile} from './visual-build-source.mjs';
import {createAndroidReverse,createAndroidCdp} from './android-cdp.mjs';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),sha=b=>createHash('sha256').update(b).digest('hex');
const check=v=>{if(!v)throw Error('Owned Android PWA verification refused');};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export const ANDROID_PWA_PHASES=Object.freeze(['booted','locked','unlocked','app-backgrounded','before-reboot','rebooted','closing']);
export const ANDROID_PWA_SCOPE=Object.freeze({kind:'owned-android-chrome-pwa',syntheticData:true,physicalDevice:false,physicalWifiLteHandover:false,oemPowerPolicy:false,appInstalled:false,networkInterruption:'CDP-emulation; not radio handover',interaction:'DOM-dispatch-in-owned-Android-Chrome'});
export async function androidBoundedJson(response,max=2*1048576){
 check(response.ok&&response.body&&Number.isSafeInteger(max)&&max>0&&max<=2*1048576);const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;check(size<=max);chunks.push(Buffer.from(part.value));}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export function androidCreationFailure(cleanup,error,kind){
 if(kind==='reverse')cleanup.forwards=false;else{cleanup.targets&&=error?.cleanup?.targetClosed===true&&error?.cleanup?.webSocketClosed===true;cleanup.forwards&&=error?.cleanup?.forwardRemoved===true;}
}
export async function persistAndroidPwaReport(plan,report,selected){
 try{const marker=JSON.parse(await readFile(path.join(plan.runRoot,'.ybh-android-owner'),'utf8'));check(marker.id===plan.id);const inputBytes=Buffer.from(JSON.stringify({source:report.source,selected},null,2)+'\n'),reportBytes=Buffer.from(JSON.stringify(report,null,2)+'\n');check(inputBytes.length<=1048576&&reportBytes.length<=1048576);await writeFile(path.join(plan.runRoot,'pwa-inputs.json'),inputBytes,{flag:'wx',flush:true});await writeFile(path.join(plan.runRoot,'pwa-probe.json'),reportBytes,{flag:'wx',flush:true});await writeFile(path.join(plan.runRoot,'pwa-receipt.json'),JSON.stringify({schema:'ybh-android-pwa-receipt/v1',id:plan.id,inputSha256:sha(inputBytes),reportSha256:sha(reportBytes),scope:'per-run file integrity; not physical-device or installation acceptance'})+'\n',{flag:'wx',flush:true});return true;}
 catch{report.actualAndroidAcceptance=false;report.status='failed';report.failure='android-pwa-evidence-write-unconfirmed';return false;}
}
function sourceInputs(){
 const start=visualSourceFingerprint(repo),build=JSON.parse(stableVisualFile(path.join(repo,'dist'),'visual-build.json',1048576));
 check(start.sourceClean===true&&build.sourceClean===true&&start.sourceCommit===build.sourceCommit&&start.inputDigest===build.inputDigest&&build.bundleVerification==='final-files'&&Array.isArray(build.files)&&build.files.length>0&&build.files.length<=30);
 let total=0;const selected=[],read=(kind,file)=>{check(selected.length<64&&total<64*1048576);const bytes=stableVisualFile(kind==='build'?path.join(repo,'dist'):repo,file,Math.min(16*1048576,64*1048576-total));total+=bytes.length;selected.push({kind,path:file,sha256:sha(bytes),bytes:bytes.length});return bytes;};
 for(const file of build.files){check(/^(?:assets\/[A-Za-z0-9_.-]+\.(?:js|css)|office-shell-worker\.js)$/.test(file.path));const bytes=read('build',file.path);check(bytes.length===file.bytes&&sha(bytes)===file.sha256);}
 for(const file of ['visual-build.json','index.html','manifest.webmanifest','office-shell-build.json','offline.html','office-icon-192.png','office-icon-512.png'])read('build',file);
 for(const file of ['scripts/android-pwa-runtime.mjs','scripts/android-cdp.mjs','scripts/android-owned-probe.mjs','scripts/mobile-runtime-probe.ts','scripts/light-lifecycle-capture.mjs','scripts/run-light-lifecycle-capture.mjs','package.json','yarn.lock'])read('source',file);
 check(new Set(selected.map(f=>f.kind+':'+f.path)).size===selected.length);
 return {start,selected};
}
function selectedUnchanged(selected){return selected.every(file=>sha(stableVisualFile(file.kind==='build'?path.join(repo,'dist'):repo,file.path,file.bytes))===file.sha256);}
/** Observe only our bridge's completed snapshot replies. No header/body/URL values are saved. */
export function androidSnapshotObserver(port){
 check(Number.isInteger(port)&&port>=1024&&port<=65535&&![4310,4311].includes(port));let count=0,bounded=true,closed=false;const seen=new WeakSet(),source=channel('http.server.response.finish');
 const receive=v=>{if(closed||v?.socket?.localPort!==port||v?.request?.method!=='GET'||v.request.url!=='/api/snapshot'||v.response?.statusCode!==200||seen.has(v.response))return;seen.add(v.response);if(count>=1024)bounded=false;else count++;};
 source.subscribe(receive);return {snapshot:()=>({count,bounded}),close:()=>{if(!closed){closed=true;source.unsubscribe(receive);}return {count,bounded};}};
}
export function androidPwaCompleted({phases,checks,cleanup,os,sourceMatched}){
 return sourceMatched===true&&JSON.stringify(phases)===JSON.stringify(ANDROID_PWA_PHASES)&&['androidChrome','connected','manifest','cacheStaticOnly','sleepHidden','wakeResynchronized','appResynchronized','cacheSurvivedReboot','rebootResynchronized','offlineFixedNotice','accessRefusal','staleIndication','noObservationMutation'].every(k=>checks?.[k]===true)&&['targets','forwards','fixture','bridge'].every(k=>cleanup?.[k]===true)&&os?.status==='os-probe-passed'&&os.failure===undefined&&os.os?.sdk===35&&['ownedVirtualOs','guestLauncherReady','virtualOsSleep','virtualOsWake','virtualOsAppSwitch','virtualOsReboot'].every(k=>os.checks?.[k]===true)&&Object.keys(os.cleanup??{}).length===3&&['emulatorExited','adbServerExited','portsClosed'].every(k=>os.cleanup?.[k]===true);
}
export async function runAndroidPwaProbe(plan){
 check(JSON.stringify(androidProbePlan(plan))===JSON.stringify(plan));const inputs=sourceInputs();
 const report={schema:'ybh-android-pwa-probe/v1',id:plan.id,scope:ANDROID_PWA_SCOPE,status:'incomplete',phase:'prerequisites',phases:[],checks:{},cleanup:{targets:true,forwards:true,fixture:true,bridge:true},source:{commit:inputs.start.sourceCommit,inputDigest:inputs.start.inputDigest},actualAndroidAcceptance:false,longAcceptance:false,modelCalls:0};
 let fixture,bridge,observer,reverse,cdp,initialSeq,initialCache,priorSnapshotCount=0,mutationCount=0,sessionFailure=false,os;
 const snapshot=async()=>{const r=await fetch(fixture.base+'/api/snapshot',{headers:{Authorization:'Bearer '+fixture.token},signal:AbortSignal.timeout(3000),redirect:'error'});const data=await androidBoundedJson(r);check(Number.isSafeInteger(data.lastSeq));return data.lastSeq;};
 const scenario=async name=>{check(['reset','old','auth-denied','auth-restore'].includes(name));const r=await fetch(fixture.base+'/__mobile/scenario?name='+name,{headers:{Authorization:'Bearer '+fixture.token},signal:AbortSignal.timeout(3000),redirect:'error'});check(r.ok);};
 const clients=async expected=>{for(let i=0;i<80;i++){const r=await fetch(fixture.base+'/__mobile/scenario?name=stats',{headers:{Authorization:'Bearer '+fixture.token},signal:AbortSignal.timeout(2000),redirect:'error'});const stats=await androidBoundedJson(r,16384);if(stats.clients===expected)return;await wait(100);}throw Error('Owned SSE count unconfirmed');};
 const evaluate=async(fn,arg)=>{check(!sessionFailure);const result=await cdp.send('Runtime.evaluate',{expression:'('+fn.toString()+')('+JSON.stringify(arg??null)+')',awaitPromise:true,returnByValue:true});check(!result.exceptionDetails&&result.result&&Object.hasOwn(result.result,'value'));return result.result.value;};
 const until=async(fn,arg)=>{for(let i=0;i<100;i++){if(await evaluate(fn,arg)===true)return;await wait(150);}throw Error('Android browser state unconfirmed');};
 const connected=()=>until(()=>Boolean(document.querySelector('.mobile-office .mo-connection:not(.mo-offline)')));
 const closeSession=async()=>{if(cdp){try{const proof=await cdp.close();report.cleanup.targets&&=proof.targetClosed===true&&proof.webSocketClosed===true&&proof.healthy===true&&!sessionFailure;report.cleanup.forwards&&=proof.forwardRemoved===true;}catch{report.cleanup.targets=false;report.cleanup.forwards=false;}cdp=undefined;}if(reverse){try{const proof=await reverse.close();report.cleanup.forwards&&=proof.reverseRemoved===true;}catch{report.cleanup.forwards=false;}reverse=undefined;}};
 const attach=async access=>{
  await access.foregroundChrome();
  try{reverse=await createAndroidReverse(plan,{assertOwned:access.assertOwned,assertFixtureOwned:async()=>{const r=await fetch(bridge.base+'/__probe/capture-identity',{headers:{Authorization:'Bearer '+bridge.token},redirect:'error',signal:AbortSignal.timeout(2000)});check((await androidBoundedJson(r,8192)).id===plan.id);},hostPort:Number(new URL(bridge.base).port),guestPort:Number(new URL(bridge.base).port)});}catch(error){androidCreationFailure(report.cleanup,error,'reverse');throw error;}
  try{cdp=await createAndroidCdp(plan,{assertOwned:access.assertOwned,reverse});}catch(error){androidCreationFailure(report.cleanup,error,'cdp');throw error;}
  await cdp.send('Page.enable');await cdp.send('Network.enable');
  cdp.onEvent('Fetch.requestPaused',async event=>{try{if(!['GET','HEAD'].includes(event.request?.method))mutationCount++;await cdp.send('Fetch.continueRequest',{requestId:event.requestId});}catch{sessionFailure=true;}});
  await cdp.send('Fetch.enable',{});
  await cdp.send('Network.setExtraHTTPHeaders',{headers:{Authorization:'Bearer '+bridge.token}});
  const cookie=await cdp.send('Network.setCookie',{name:bridge.cookieName,value:bridge.token,url:reverse.origin+'/',httpOnly:true,sameSite:'Strict'});check(cookie.success===true);
  await cdp.send('Page.bringToFront');await cdp.send('Page.navigate',{url:reverse.origin+'/'});await connected();await clients(1);
  check(await evaluate(()=>navigator.userAgent.includes('Android')&&isSecureContext&&'serviceWorker' in navigator));report.checks.androidChrome=true;
 };
 const resynchronized=async()=>{await connected();await clients(1);check(observer.snapshot().count>priorSnapshotCount&&observer.snapshot().bounded&&await snapshot()===initialSeq);priorSnapshotCount=observer.snapshot().count;};
 const onPhase=async(phase,access)=>{
  check(phase===ANDROID_PWA_PHASES[report.phases.length]||phase==='closing');report.phase=phase;
  if(phase==='booted'){
   const marker=JSON.parse(await readFile(path.join(plan.runRoot,'.ybh-android-owner'),'utf8'));check(marker.id===plan.id);const temporaryRoot=path.join(plan.runRoot,'tmp');check((await lstat(temporaryRoot)).isDirectory());
   fixture=await startLifecycleFixture({stateRoot:path.join(plan.runRoot,'pwa-state'),id:plan.id,buildRoot:path.join(repo,'dist'),temporaryRoot});bridge=await createLifecycleBridge(fixture);observer=androidSnapshotObserver(Number(new URL(bridge.base).port));await scenario('reset');initialSeq=await snapshot();await attach(access);report.checks.connected=true;
   const manifest=await cdp.send('Page.getAppManifest');check(typeof manifest.data==='string'&&manifest.data.length<=65536&&new URL(manifest.url).origin===reverse.origin&&(manifest.errors??[]).every(e=>e.critical!==true));const definition=JSON.parse(manifest.data);check(definition.name==='DevSpace Office'&&definition.display==='standalone'&&definition.start_url==='/'&&definition.scope==='/'&&Array.isArray(definition.icons)&&definition.icons.some(i=>i.src==='/office-icon-192.png')&&definition.icons.some(i=>i.src==='/office-icon-512.png'));report.checks.manifest=true;
   check(await evaluate(()=>{const select=document.querySelector('select[aria-label="사무실 표시"]')||[...document.querySelectorAll('select')].find(e=>[...e.labels??[]].some(l=>l.textContent==='사무실 표시'));if(!select)return false;select.value='light';select.dispatchEvent(new Event('change',{bubbles:true}));return true;}));
   await until(()=>Boolean(document.querySelector('.mobile-office .light-office')));
   check(await evaluate(()=>{const panel=document.querySelector('.install-notice');if(!panel)return false;panel.open=true;const button=[...panel.querySelectorAll('button')].find(b=>b.textContent==='정적 안내 캐시 켜기');button?.click();return Boolean(button);}));
   await until(()=>Boolean(document.querySelector('.install-notice [role=status]')?.textContent?.includes('켰습니다')));
   initialCache=await evaluate(async()=>{const keys=await caches.keys(),entries=[];for(const key of keys)for(const entry of await(await caches.open(key)).keys())entries.push(new URL(entry.url).pathname);return {keys,entries};});
   check(initialCache.keys.length===1&&/^devspace-office-shell-v1-[a-f0-9]{64}$/.test(initialCache.keys[0])&&initialCache.entries.length>3&&initialCache.entries.every(p=>['/offline.html','/office-icon-192.png','/office-icon-512.png','/__office-shell-active'].includes(p)||/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)$/.test(p)));report.checks.cacheStaticOnly=true;priorSnapshotCount=observer.snapshot().count;
  }else if(phase==='locked'){
   await until(()=>document.hidden===true);await clients(0);report.checks.sleepHidden=true;
  }else if(phase==='unlocked'){
   await access.foregroundChrome();await cdp.send('Page.bringToFront');await until(()=>document.hidden===false);await resynchronized();report.checks.wakeResynchronized=true;
  }else if(phase==='app-backgrounded'){
   await until(()=>document.hidden===true);await clients(0);await access.foregroundChrome();await cdp.send('Page.bringToFront');await until(()=>document.hidden===false);await resynchronized();report.checks.appResynchronized=true;
  }else if(phase==='before-reboot'){
   await closeSession();await clients(0);
  }else if(phase==='rebooted'){
   await attach(access);await resynchronized();report.checks.rebootResynchronized=true;
   check(await evaluate(async key=>caches.has(key),initialCache.keys[0]));report.checks.cacheSurvivedReboot=true;
   // Browser network emulation is deliberately labeled separately from OS/radio transitions.
   await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
   await cdp.send('Page.navigate',{url:reverse.origin+'/'});await until(()=>document.querySelector('h1')?.textContent==='관찰기에 연결할 수 없습니다');
   check(await evaluate(async()=>{try{await fetch('/api/snapshot');return false;}catch{return !document.querySelector('.mobile-office')&&!document.body.textContent.includes('합성 직원');}}));report.checks.offlineFixedNotice=true;
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await cdp.send('Page.navigate',{url:reverse.origin+'/'});await connected();await clients(1);
   await scenario('auth-denied');await cdp.send('Page.reload');await until(()=>Boolean(document.querySelector('.mobile-office .mo-error')));await clients(0);report.checks.accessRefusal=true;
   await scenario('auth-restore');await cdp.send('Page.reload');await connected();await clients(1);check(await evaluate(()=>Number(document.querySelector('.mo-counts dd')?.textContent)>0));await scenario('old');await until(()=>document.querySelector('.mo-counts dd')?.textContent==='0'&&document.querySelector('.mobile-office h1')?.textContent==='최근 관측한 직원');report.checks.staleIndication=true;
   // Scenario changes timestamps but must not invent an observation event seq.
   check(await snapshot()===initialSeq&&mutationCount===0&&!sessionFailure);report.checks.noObservationMutation=true;
  }else if(phase==='closing'){
   await closeSession();if(observer){report.snapshots=observer.close();observer=undefined;}
   if(bridge){try{const p=await bridge.close();report.cleanup.bridge=Object.values(p).every(v=>v===true);}catch{report.cleanup.bridge=false;}bridge=undefined;}
   if(fixture){try{report.cleanup.fixture=await fixture.close()===true;}catch{report.cleanup.fixture=false;}fixture=undefined;}
  }
  report.phases.push(phase);
 };
 try{os=await runAndroidOwnedProbe(plan,{onPhase});report.os=os;const end=visualSourceFingerprint(repo);report.sourceMatched=end.sourceClean===true&&end.sourceCommit===inputs.start.sourceCommit&&end.inputDigest===inputs.start.inputDigest&&selectedUnchanged(inputs.selected);report.actualAndroidAcceptance=androidPwaCompleted({...report,sourceMatched:report.sourceMatched});report.status=report.actualAndroidAcceptance?'emulator-pwa-verified':'failed';}
 catch{report.status='failed';report.failure='android-pwa-prerequisite-or-verification-failed';}
 finally{if(fixture||bridge||cdp||reverse)try{await onPhase('closing',{});}catch{report.cleanup.fixture=false;report.cleanup.bridge=false;report.actualAndroidAcceptance=false;report.status='failed';}}
 await persistAndroidPwaReport(plan,report,inputs.selected);
 return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 const args=process.argv.slice(2);check(args.length===5&&['--plan','--run'].includes(args[0])&&args[1]==='--sdk'&&args[3]==='--run-root');const plan=androidProbePlan({sdk:args[2],runRoot:args[4]});
 if(args[0]==='--plan')console.log(JSON.stringify({plan,pwaScope:ANDROID_PWA_SCOPE,phases:ANDROID_PWA_PHASES,requires:'accepted installed SDK, WHPX, guest Chrome without unresolved consent, clean matching build',acceptance:false}));
 else{const result=await runAndroidPwaProbe(plan);console.log(JSON.stringify(result));if(result.status!=='emulator-pwa-verified')process.exitCode=1;}
}catch{console.error('{"error":"android-pwa-probe-refused","actualAndroidAcceptance":false}');process.exitCode=1;}
