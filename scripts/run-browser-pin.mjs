import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID,createHash} from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {inspectBrowserPin,browserPinChildEnvironment,browserPinConfig} from './browser-pin.mjs';
import {mobileRuntimeCliSession} from './run-mobile-runtime-capture.mjs';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {nativeLocalDirectory} from '../server/native-local-file.ts';
const exec=promisify(execFile),sha=value=>createHash('sha256').update(value).digest('hex');
const fail=()=>{throw Error('Browser pin run refused');};
export function browserPinReportedVersion(value){return typeof value==='string'&&value.length<=32&&/^\d{1,4}(?:\.\d{1,6}){3}$/.test(value)?value:'unknown';}
/** One owned HTTP fixture, no caller-supplied identity/base/token, no app/collector/DB imports. */
export async function browserPinFixture(){
 const id=randomUUID(),target='/'+randomUUID(),body='browser-pin-synthetic-'+id;
 const server=http.createServer((req,res)=>{if(req.method!=='GET'||req.url!==target||req.headers.host!==`127.0.0.1:${server.address().port}`){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'",'cache-control':'no-store'}).end('<!doctype html><title>Owned synthetic fixture</title><body>'+body+'</body>');});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const port=server.address().port;
 if([4310,4311].includes(port)){await new Promise(resolve=>server.close(resolve));return fail();}
 let closing;
 return {id,url:`http://127.0.0.1:${port}${target}`,body,close:()=>closing??=(async()=>{
  await new Promise((resolve,reject)=>{server.close(error=>error?reject(error):resolve());server.closeAllConnections();});
  return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});let done=false;const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value);};socket.setTimeout(1500,()=>finish(false));socket.once('connect',()=>finish(false));socket.once('error',error=>finish(error.code==='ECONNREFUSED'));});
 })()};
}
/** Explicit-config injection applies only to open; every child (including cleanup probe) has the same isolated env. */
export function browserPinExecutor({config,environment,execute=exec}){
 return async(file,args,options)=>{
  const next=[...args];if(next[0]?.endsWith('playwright-cli.js')&&next[2]==='open')next.push('--config',config);
  return execute(file,next,{...options,env:{...environment},maxBuffer:Math.min(options.maxBuffer??65536,512*1024),windowsHide:true});
 };
}
/** Default path is read-only. Dependencies are injectable solely for isolated fake regression tests. */
export async function runBrowserPin(options,dependencies={}){
 const startedAt=new Date().toISOString();
 const inspect=dependencies.inspect??inspectBrowserPin;
 const plan=await inspect(options);
 if(options.execute!==true)return {status:'planned',pinSha256:plan.pinSha256,...plan.evidence};
 if(typeof options.expectedPin!=='string'||!/^[a-f0-9]{64}$/.test(options.expectedPin)||options.expectedPin!==plan.pinSha256)return fail();
 const root=(dependencies.validateRoot??mobileCaptureRoot)(options.root),id=randomUUID(),directory=path.join(root,'output/playwright/browser-pin/run-'+id);
 const globalRoot=path.join(directory,'global'),sessionRoot=path.join(directory,'sessions'),config=path.join(directory,'launch.json');
 const parent=path.dirname(directory);await nativeLocalDirectory(parent,true);await mkdir(parent,{recursive:true});await nativeLocalDirectory(parent);await mkdir(directory);
 await writeFile(path.join(directory,'plan.json'),JSON.stringify({schema:'ybh-browser-pin-plan-receipt/v1',pinSha256:plan.pinSha256,evidence:plan.evidence,node:process.version,platform:process.platform,arch:process.arch,startedAt},null,2)+'\n',{flag:'wx'});
 await mkdir(path.join(globalRoot,'.playwright'),{recursive:true});await mkdir(sessionRoot);
 const configBytes=JSON.stringify(browserPinConfig(plan.browser));
 await writeFile(path.join(globalRoot,'.playwright/cli.config.json'),'{}',{flag:'wx'});
 await writeFile(config,configBytes,{flag:'wx'});
 const environment=browserPinChildEnvironment(process.env,globalRoot,sessionRoot);
 let fixture,session,outcome,failed=false,postMatched=false,cliClosed=false,fixtureClosed=false;
 try{
  // No CLI construction/open until the second exact file+metadata read agrees.
  if((await inspect(options)).pinSha256!==plan.pinSha256)return fail();
  fixture=await(dependencies.fixture??browserPinFixture)();
  session=(dependencies.session??mobileRuntimeCliSession)({root,cli:plan.cli,signal:options.signal,execute:browserPinExecutor({config,environment,execute:dependencies.execute})});
  const code=`async page=>{const browser=page.context().browser(),context=await browser.newContext({serviceWorkers:'block'});try{await context.route('**/*',route=>route.request().url()===${JSON.stringify(fixture.url)}?route.continue():route.abort());const target=await context.newPage();await target.goto(${JSON.stringify(fixture.url)},{waitUntil:'load',timeout:10000});const version=browser.version();return {fixtureMatches:await target.locator('body').textContent()===${JSON.stringify(fixture.body)},reportedVersion:typeof version==='string'&&version.length<=32&&/^\\d{1,4}(?:\\.\\d{1,6}){3}$/.test(version)?version:'unknown'};}finally{await context.close();}}`;
  const result=await session.invoke(code);
  if(result?.fixtureMatches!==true)return fail();
  outcome={fixtureMatches:true,reportedVersion:browserPinReportedVersion(result.reportedVersion)};
 }catch{failed=true;}finally{
  if(session)try{await session.close();cliClosed=!session.cleanupFailed();}catch{cliClosed=false;}
  if(fixture)try{fixtureClosed=await fixture.close()===true;}catch{fixtureClosed=false;}
  try{postMatched=(await inspect(options)).pinSha256===plan.pinSha256;}catch{postMatched=false;}
  // Only our exact launch config is removed. UUID receipts and failures remain intact.
  try{await unlink(config);}catch{failed=true;}
 }
 const sanitizedConfig=JSON.parse(configBytes);sanitizedConfig.browser.launchOptions.executablePath='explicit-selected-file';
 const result={schema:'ybh-browser-pin-run/v1',status:!failed&&postMatched&&cliClosed&&fixtureClosed?'recorded':'failed',id,pinSha256:plan.pinSha256,evidenceFile:'plan.json',node:process.version,platform:process.platform,arch:process.arch,startedAt,endedAt:new Date().toISOString(),
  configSha256:sha(configBytes),config:sanitizedConfig,selectedExecutable:plan.evidence.executable,globalConfig:'owned-empty',environment:'child-allowlist',
  prePostMatched:postMatched,cliClosed,fixtureClosed,...outcome,
  binding:'declared-config-only',processImage:'unknown',cdpCommandLine:'not-retried',
  pastCaptures:'unknown',wholeBrowser:'unselected-version-folders-and-dlls',rightsApproval:'unknown',synthetic:true,modelCalls:0};
 await writeFile(path.join(directory,'result.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const args=process.argv.slice(2),options={};
  for(let i=0;i<args.length;i++){const key=args[i];if(key==='--execute'){if(options.execute)fail();options.execute=true;continue;}const name={'--cli':'cli','--browser':'browser','--root':'root','--expected-pin':'expectedPin'}[key];if(!name||options[name]||!args[i+1]||args[i+1].startsWith('--'))fail();options[name]=args[++i];}
  if(!options.cli||!options.browser)fail();const result=await runBrowserPin(options);console.log(JSON.stringify(result));if(result.status==='failed')process.exitCode=1;
 }catch{console.error('{"error":"browser-pin-refused","hint":"Default is read-only: --cli <existing-playwright-cli.js> --browser <single-declared-chrome.exe>. Execution additionally requires --execute --expected-pin <plan-sha256> --root <linked-worktree>. No automatic retry/download."}');process.exitCode=1;}
}
