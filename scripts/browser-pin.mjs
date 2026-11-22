import path from 'node:path';
import {createHash} from 'node:crypto';
import {lstat} from 'node:fs/promises';
import {readNativeLocalFile,assertNativeLocalSyntax,nativeLocalDirectory} from '../server/native-local-file.ts';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const refuse=()=>{throw Error('Browser pin contract refused');};
export const BROWSER_PIN_NOTICES=Object.freeze(['LICENSE','LICENSE.txt','NOTICE','NOTICE.txt','COPYING','COPYING.txt','LICENSES.chromium.html']);
const MAX_EXE=16*1024*1024,MAX_NOTICE=2*1024*1024,NOTICE_TOTAL=8*1024*1024;
const json=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
/** This adapter recognizes one installed CLI source contract, never executes registry/install code. */
export function browserPinSourceSupported(source,registrySource){
 return source.includes('browser.launchOptions.channel = "chrome";')&&
  /defaultConfig = \{\s*browser: \{\s*launchOptions: \{\},\s*contextOptions: \{\}/.test(source)&&
  source.includes('this._createChromiumChannel("chrome", {')&&
  source.includes('Google\\\\Chrome\\\\Application\\\\chrome.exe')&&
  source.includes('["PWTEST_CLI_GLOBAL_CONFIG"]')&&source.includes('await loadConfig(configFile)')&&
  source.includes('result2.browser.isolated')&&registrySource.includes('process.env.PWTEST_DAEMON_SESSION_DIR');
}
/** Explicit one candidate only: lexical comparison against declared Windows Chrome roots, no probing alternatives. */
export function declaredChromeCandidate(browser,environment=process.env){
 assertNativeLocalSyntax(browser);
 if(!path.win32.isAbsolute(browser))return refuse();
 const suffix='Google/Chrome/Application/chrome.exe';
 const roots=[environment.LOCALAPPDATA,environment.PROGRAMFILES,environment['PROGRAMFILES(X86)'],
  environment.HOMEDRIVE?environment.HOMEDRIVE+'\\Program Files':undefined,
  environment.HOMEDRIVE?environment.HOMEDRIVE+'\\Program Files (x86)':undefined].filter(Boolean);
 const selected=path.win32.normalize(browser).toLowerCase();
 if(!roots.some(root=>path.win32.join(root,suffix).toLowerCase()===selected))return refuse();
 return browser;
}
/** No HOME/NODE_OPTIONS/proxy/provider keys, no parent mutation; only child launch essentials survive. */
export function browserPinChildEnvironment(parent,globalRoot,sessionRoot){
 const allowed=new Set(['PATH','PATHEXT','SYSTEMROOT','WINDIR','TEMP','TMP','COMSPEC','LOCALAPPDATA','APPDATA','PROGRAMFILES','PROGRAMFILES(X86)','HOMEDRIVE','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS']);
 const result={};for(const [key,value]of Object.entries(parent))if(allowed.has(key.toUpperCase())&&typeof value==='string')result[key]=value;
 return {...result,PWTEST_CLI_GLOBAL_CONFIG:globalRoot,PWTEST_DAEMON_SESSION_DIR:sessionRoot,PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1',NO_UPDATE_NOTIFIER:'1'};
}
export function browserPinConfig(browser){
 assertNativeLocalSyntax(browser);
 return {browser:{browserName:'chromium',isolated:true,launchOptions:{headless:true,executablePath:browser,args:['--disable-background-networking','--disable-component-update','--no-first-run'],ignoreDefaultArgs:[]},contextOptions:{serviceWorkers:'block'}},timeouts:{navigation:10000,action:5000}};
}
/** Bounded FD reads only. No enumeration, network, browser process, config load, or output write. */
export async function inspectBrowserPin({cli,browser,environment=process.env}){
 if(process.platform!=='win32')return refuse();
 assertNativeLocalSyntax(cli);declaredChromeCandidate(browser,environment);
 if(!path.isAbsolute(cli)||path.basename(cli)!=='playwright-cli.js')return refuse();
 // Resolve only an already-local sibling dependency in this CLI's node_modules;
 // do not let Node's resolver consult global paths, exports hooks or ancestor packages.
 const cliBytes=await readNativeLocalFile(cli,2*1024*1024);
 const modules=path.dirname(path.dirname(path.dirname(cli)));
 if(path.basename(path.dirname(cli))!=='cli'||path.basename(path.dirname(path.dirname(cli)))!=='@playwright'||path.basename(modules)!=='node_modules')return refuse();
 // Node resolves these two nearer slots before the sibling dependency. Refuse
 // shadow packages rather than treating a different installed driver as pinned.
 for(const parent of [path.join(path.dirname(cli),'node_modules'),path.join(path.dirname(path.dirname(cli)),'node_modules')]){
  await nativeLocalDirectory(parent,true);
  try{await lstat(path.join(parent,'playwright-core'));return refuse();}catch(error){if(error.code!=='ENOENT')throw error;}
 }
 const core=path.join(modules,'playwright-core');await nativeLocalDirectory(core);
 const selected=[['cli-entry',cli,2*1024*1024],['cli-package',path.join(path.dirname(cli),'package.json'),65536],
  ['driver-package',path.join(core,'package.json'),65536],['driver-registry',path.join(core,'browsers.json'),128*1024],
  ['driver-source',path.join(core,'lib/coreBundle.js'),16*1024*1024],['cli-session-source',path.join(core,'lib/tools/cli-client/registry.js'),128*1024]];
 const metadata=[],contents=new Map();for(const [role,file,max]of selected){const bytes=role==='cli-entry'?cliBytes:await readNativeLocalFile(file,max);contents.set(role,bytes);metadata.push({role,bytes:bytes.length,sha256:sha(bytes)});}
 const cliPackage=json(contents.get('cli-package')),driver=json(contents.get('driver-package'));
 if(cliPackage.name!=='@playwright/cli'||cliPackage.version!=='0.1.25'||cliPackage.dependencies?.['playwright-core']!=='1.66.0-alpha-2026-11-18'||driver.name!=='playwright-core'||driver.version!=='1.66.0-alpha-2026-11-18'||
  !browserPinSourceSupported(new TextDecoder('utf-8',{fatal:true}).decode(contents.get('driver-source')),new TextDecoder('utf-8',{fatal:true}).decode(contents.get('cli-session-source'))))return refuse();
 const exe=await readNativeLocalFile(browser,MAX_EXE);
 if(!exe.length)return refuse();
 const executable={bytes:exe.length,sha256:sha(exe)};const notices=[];let noticeBytes=0;
 for(const name of BROWSER_PIN_NOTICES){
  const file=path.join(path.dirname(browser),name);let stat;
  try{stat=await lstat(file);}catch(error){if(error.code==='ENOENT'){notices.push({name,status:'absent'});continue;}return refuse();}
  if(!stat.isFile()||stat.isSymbolicLink())return refuse();
  if(stat.size>MAX_NOTICE||noticeBytes+stat.size>NOTICE_TOTAL){notices.push({name,status:'present-uncovered',bytes:stat.size});continue;}
  const bytes=await readNativeLocalFile(file,Math.min(MAX_NOTICE,NOTICE_TOTAL-noticeBytes));noticeBytes+=bytes.length;
  // Text notice evidence only; never publish its contents or interpret rights approval.
  new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  notices.push({name,status:'covered',bytes:bytes.length,sha256:sha(bytes)});
 }
 const evidence={schema:'ybh-browser-pin/v1',channel:'chrome',declaration:'installed-source-default',cliVersion:cliPackage.version,driverVersion:driver.version,executable,metadata,notices,
  limits:{executableBytes:MAX_EXE,noticeFileBytes:MAX_NOTICE,noticeTotalBytes:NOTICE_TOTAL},
  binding:'planned-file-only',pastCaptures:'unknown',wholeBrowser:'unselected-version-folders-and-dlls',rightsApproval:'unknown',browserLaunches:0,networkRequests:0};
 return {cli,browser,evidence,pinSha256:sha(JSON.stringify(evidence))};
}
