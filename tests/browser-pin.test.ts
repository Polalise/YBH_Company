import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,truncate} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {browserPinChildEnvironment,browserPinConfig,browserPinSourceSupported,declaredChromeCandidate,inspectBrowserPin} from '../scripts/browser-pin.mjs';
import {browserPinExecutor,browserPinFixture,runBrowserPin,browserPinReportedVersion} from '../scripts/run-browser-pin.mjs';
const browser='C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
const planEvidence={browserLaunches:0,pastCaptures:'unknown',executable:{bytes:25,sha256:'a'.repeat(64)}};
const pin=createHash('sha256').update(JSON.stringify(planEvidence)).digest('hex');
const plan={cli:'C:/owned/playwright-cli.js',browser,pinSha256:pin,evidence:planEvidence};
const supportedSource='browser.launchOptions.channel = "chrome"; defaultConfig = { browser: { launchOptions: {}, contextOptions: {} this._createChromiumChannel("chrome", { Google\\\\Chrome\\\\Application\\\\chrome.exe ["PWTEST_CLI_GLOBAL_CONFIG"] await loadConfig(configFile) result2.browser.isolated';
test('explicit single declared candidate; private/device/ADS/alternate candidates fail without FS',()=>{
 const env={'PROGRAMFILES(X86)':'C:\\Program Files (x86)'};
 assert.equal(declaredChromeCandidate(browser,env),browser);
 for(const value of ['C:/else/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe:stream','\\\\server/share/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/NUL.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe.'])assert.throws(()=>declaredChromeCandidate(value,env));
});
test('source contract changes are unknown/fail closed',()=>{
 const source=supportedSource;
 assert.equal(browserPinSourceSupported(source,'process.env.PWTEST_DAEMON_SESSION_DIR'),true);
 assert.equal(browserPinSourceSupported(source.replace('"chrome";','"chromium";'),'process.env.PWTEST_DAEMON_SESSION_DIR'),false);
 assert.equal(browserPinSourceSupported(source,''),false);
});
test('owned fake installation: metadata+exe SHA pin and bounded fixed notices, missing/unknown fails without fallback',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'browser-pin-files-'));
 try{
 const cli=path.join(root,'node_modules/@playwright/cli/playwright-cli.js'),core=path.join(root,'node_modules/playwright-core'),exe=path.join(root,'Google/Chrome/Application/chrome.exe');
 await mkdir(path.dirname(cli),{recursive:true});await mkdir(path.join(core,'lib/tools/cli-client'),{recursive:true});await mkdir(path.dirname(exe),{recursive:true});
 await writeFile(cli,'// must never execute');await writeFile(path.join(path.dirname(cli),'package.json'),JSON.stringify({name:'@playwright/cli',version:'0.1.25',dependencies:{'playwright-core':'1.66.0-alpha-2026-11-18'}}));
 const driverPackage=path.join(core,'package.json');await writeFile(driverPackage,JSON.stringify({name:'playwright-core',version:'1.66.0-alpha-2026-11-18'}));
 await writeFile(path.join(core,'browsers.json'),'{}');await writeFile(path.join(core,'lib/coreBundle.js'),supportedSource);await writeFile(path.join(core,'lib/tools/cli-client/registry.js'),'process.env.PWTEST_DAEMON_SESSION_DIR');await writeFile(exe,'owned-fake-not-executable');
 await writeFile(path.join(path.dirname(exe),'LICENSE'),'fixed notice');await writeFile(path.join(path.dirname(exe),'LICENSES.chromium.html'),'');await truncate(path.join(path.dirname(exe),'LICENSES.chromium.html'),2*1024*1024+1);
 const options={cli,browser:exe,environment:{LOCALAPPDATA:root}};
 const first=await inspectBrowserPin(options);const evidence=first.evidence as any;
 assert.equal(evidence.browserLaunches,0);assert.equal(evidence.executable.bytes,25);assert.equal(evidence.notices.find((x:any)=>x.name==='LICENSE').status,'covered');assert.equal(evidence.notices.find((x:any)=>x.name==='LICENSES.chromium.html').status,'present-uncovered');
 assert.equal(evidence.notices.find((x:any)=>x.name==='NOTICE').status,'absent');assert.ok(!JSON.stringify(evidence).includes(root));
 for(const parent of [path.join(path.dirname(cli),'node_modules'),path.join(root,'node_modules/@playwright/node_modules')]){
  const shadow=path.join(parent,'playwright-core');await mkdir(shadow,{recursive:true});await assert.rejects(inspectBrowserPin(options));await rm(parent,{recursive:true});
 }
 assert.equal((await inspectBrowserPin(options)).pinSha256,first.pinSha256);await writeFile(exe,'changed-fake');assert.notEqual((await inspectBrowserPin(options)).pinSha256,first.pinSha256);
 // One aggregate budget across all fixed names, not a fresh budget for each notice.
 for(const name of ['LICENSE.txt','NOTICE','NOTICE.txt','COPYING','COPYING.txt'])await writeFile(path.join(path.dirname(exe),name),Buffer.alloc(2*1024*1024,65));
 const bounded=(await inspectBrowserPin(options)).evidence as any;
 assert.ok(bounded.notices.filter((x:any)=>x.status==='covered').reduce((n:number,x:any)=>n+x.bytes,0)<=8*1024*1024);
 assert.equal(bounded.notices.find((x:any)=>x.name==='COPYING.txt').status,'present-uncovered');
 await writeFile(driverPackage,JSON.stringify({name:'playwright-core',version:'future-unknown'}));await assert.rejects(inspectBrowserPin(options));
 await writeFile(driverPackage,JSON.stringify({name:'playwright-core',version:'1.66.0-alpha-2026-11-18'}));await rm(exe);await assert.rejects(inspectBrowserPin(options));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('child env excludes external endpoints, secrets and Node injection without parent mutation',()=>{
 const parent={Path:'nodepath',SystemRoot:'windows',HOME:'real-home',NODE_OPTIONS:'inject',HTTPS_PROXY:'proxy',OPENAI_API_KEY:'secret',PWTEST_CLI_GLOBAL_CONFIG:'real',PLAYWRIGHT_MCP_CDP_ENDPOINT:'external',CHROME_PATH:'else'};
 const before=JSON.stringify(parent),env=browserPinChildEnvironment(parent,'own-global','own-sessions');
 assert.equal(JSON.stringify(parent),before);assert.equal(env.Path,'nodepath');assert.equal(env.SystemRoot,'windows');
 for(const key of ['HOME','NODE_OPTIONS','HTTPS_PROXY','OPENAI_API_KEY','PLAYWRIGHT_MCP_CDP_ENDPOINT','CHROME_PATH'])assert.equal(env[key],undefined);
 assert.equal(env.PWTEST_CLI_GLOBAL_CONFIG,'own-global');assert.equal(env.PWTEST_DAEMON_SESSION_DIR,'own-sessions');assert.equal(env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD,'1');
 const config=browserPinConfig(browser);assert.equal(config.browser.isolated,true);assert.equal(config.browser.launchOptions.headless,true);assert.equal(config.browser.launchOptions.executablePath,browser);
});
test('reported browser version is bounded numeric metadata, never a path or arbitrary string',()=>{
 assert.equal(browserPinReportedVersion('157.0.8103.80'),'157.0.8103.80');
 for(const value of [browser,'version: secret','1.2.3.4\n',{},null,'1'.repeat(100),'159.1'])assert.equal(browserPinReportedVersion(value),'unknown');
});
test('default plan creates no fixture, session, config or child',async()=>{
 let calls=0;const forbidden=()=>{calls++;throw Error('Forbidden');};
 const result=await runBrowserPin({cli:plan.cli,browser},{inspect:async()=>plan,fixture:forbidden,session:forbidden,validateRoot:forbidden,execute:forbidden});
 assert.equal(result.status,'planned');assert.equal(calls,0);assert.equal(result.pastCaptures,'unknown');
 await assert.rejects(runBrowserPin({cli:plan.cli,browser,execute:true,expectedPin:'b'.repeat(64)},{inspect:async()=>plan,validateRoot:forbidden}));assert.equal(calls,0);
});
test('executor config only for open and isolated env for cleanup probe; bounded outputs',async()=>{
 const calls:any[]=[];const execute=browserPinExecutor({config:'own.json',environment:{PWTEST_CLI_GLOBAL_CONFIG:'own'},execute:async(file,args,options)=>{calls.push({file,args,options});return {stdout:''};}});
 const options={env:{HTTPS_PROXY:'bad'},maxBuffer:9999999,timeout:100};
 await execute('node',['owned/playwright-cli.js','-s=own','open','about:blank'],options);
 await execute('node',['owned/playwright-cli.js','-s=own','close'],options);
 await execute('node',['--input-type=module','-e','owned-probe'],{...options,maxBuffer:4096});
 assert.deepEqual(calls[0].args.slice(-2),['--config','own.json']);assert.equal(calls[1].args.includes('--config'),false);
 for(const call of calls){assert.equal(call.options.env.HTTPS_PROXY,undefined);assert.equal(call.options.env.PWTEST_CLI_GLOBAL_CONFIG,'own');assert.ok(call.options.maxBuffer<=512*1024);}assert.equal(calls[2].options.maxBuffer,4096);
});
test('own fixture capability is generated, wrong URL refused, close observes own listener',async()=>{
 const fixture=await browserPinFixture();try{
 const url=new URL(fixture.url);assert.equal(url.hostname,'127.0.0.1');assert.ok(!['4310','4311'].includes(url.port));
 const response=await fetch(fixture.url);assert.equal(response.status,200);assert.ok((await response.text()).includes(fixture.body));
 assert.equal((await fetch(url.origin+'/not-owned')).status,404);
 }finally{assert.equal(await fixture.close(),true);assert.equal(await fixture.close(),true);}
 await assert.rejects(fetch(fixture.url));
});
test('fake execution proves double pre/post pin, owned config, cleanup and no real CLI; failures preserved',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'browser-pin-'));let inspectCount=0,opened=0,closed=0,fixtureClosed=0;
 const options={cli:plan.cli,browser,execute:true,expectedPin:pin,root};
 try{
 const dependencies={inspect:async()=>{inspectCount++;return plan;},validateRoot:()=>root,
  fixture:async()=>({id:'fake',url:'http://127.0.0.1:49999/owned',body:'synthetic',close:async()=>{fixtureClosed++;return true;}}),
  session:()=>({invoke:async(code:string)=>{opened++;assert.ok(!code.includes('Browser.getBrowserCommandLine'));assert.ok(!code.includes('newBrowserCDPSession'));assert.ok(code.includes('route.abort()'));return {fixtureMatches:true,reportedVersion:'157.0.8103.80'};},close:async()=>{closed++;},cleanupFailed:()=>false})};
 const result=await runBrowserPin(options,dependencies);assert.equal(result.status,'recorded');assert.equal(result.binding,'declared-config-only');assert.equal(result.processImage,'unknown');assert.equal(result.pastCaptures,'unknown');assert.equal(inspectCount,3);assert.equal(opened,1);assert.equal(closed,1);assert.equal(fixtureClosed,1);
 const directory=path.join(root,'output/playwright/browser-pin/run-'+result.id);assert.deepEqual(JSON.parse(await readFile(path.join(directory,'global/.playwright/cli.config.json'),'utf8')),{});await assert.rejects(readFile(path.join(directory,'launch.json')));
 const output=await readFile(path.join(directory,'result.json'),'utf8');assert.ok(!output.includes(browser));assert.ok(!output.includes('49999'));
 const receipt=JSON.parse(await readFile(path.join(directory,'plan.json'),'utf8'));assert.deepEqual(receipt.evidence,plan.evidence);assert.equal(createHash('sha256').update(JSON.stringify(receipt.evidence)).digest('hex'),receipt.pinSha256);assert.equal(receipt.pinSha256,pin);assert.equal(receipt.node,process.version);assert.ok(Number.isFinite(Date.parse(result.startedAt as string)));assert.ok(Date.parse(result.endedAt as string)>=Date.parse(result.startedAt as string));assert.equal(result.reportedVersion,'157.0.8103.80');assert.equal((result.config as any).browser.launchOptions.executablePath,'explicit-selected-file');assert.deepEqual(result.selectedExecutable,plan.evidence.executable);assert.match(result.configSha256 as string,/^[a-f0-9]{64}$/);
 const failed=await runBrowserPin(options,{...dependencies,session:()=>({invoke:async()=>{throw Error('secret raw error');},close:async()=>{closed++;throw Error('raw close error');},cleanupFailed:()=>true})});
 assert.equal(failed.status,'failed');assert.equal(failed.cliClosed,false);assert.equal(failed.fixtureClosed,true);assert.ok(!(await readFile(path.join(root,'output/playwright/browser-pin/run-'+failed.id,'result.json'),'utf8')).includes('secret'));
 let before=0;const changed=await runBrowserPin(options,{...dependencies,inspect:async()=>({...plan,pinSha256:++before===1?pin:'b'.repeat(64)}),session:()=>{throw Error('Must not open');}});assert.equal(changed.status,'failed');assert.equal(changed.prePostMatched,false);
 }finally{await rm(root,{recursive:true,force:true});}
});
