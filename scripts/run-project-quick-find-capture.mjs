import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {mkdir,writeFile,unlink,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {readNativeLocalFile,assertNativeLocalSyntax,nativeLocalDirectory} from '../server/native-local-file.ts';
import {browserPinChildEnvironment,browserPinSourceSupported} from './browser-pin.mjs';
import {browserPinExecutor} from './run-browser-pin.mjs';
import {mobileRuntimeCliSession} from './run-mobile-runtime-capture.mjs';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {captureProjectQuickFind} from './project-quick-find-capture.mjs';
const exec=promisify(execFile),sha=bytes=>createHash('sha256').update(bytes).digest('hex'),fail=()=>{throw Error('Project-find CLI contract refused');};
/** One explicitly selected installed CLI, fixed sibling driver/config support; no executable/cache selection. */
export async function projectFindCliSupport(cli){
 assertNativeLocalSyntax(cli);if(!path.isAbsolute(cli)||path.basename(cli)!=='playwright-cli.js')return fail();
 const entry=await readNativeLocalFile(cli,2*1024*1024),parent=path.dirname(cli),modules=path.dirname(path.dirname(parent));
 if(path.basename(parent)!=='cli'||path.basename(path.dirname(parent))!=='@playwright'||path.basename(modules)!=='node_modules')return fail();
 for(const slot of [path.join(parent,'node_modules'),path.join(path.dirname(parent),'node_modules')]){await nativeLocalDirectory(slot,true);try{await lstat(path.join(slot,'playwright-core'));return fail();}catch(error){if(error.code!=='ENOENT')throw error;}}
 const core=path.join(modules,'playwright-core');await nativeLocalDirectory(core);
 const packageBytes=await readNativeLocalFile(path.join(parent,'package.json'),65536),driverBytes=await readNativeLocalFile(path.join(core,'package.json'),65536),sourceBytes=await readNativeLocalFile(path.join(core,'lib/coreBundle.js'),16*1024*1024),registryBytes=await readNativeLocalFile(path.join(core,'lib/tools/cli-client/registry.js'),128*1024),decoder=new TextDecoder('utf-8',{fatal:true});
 const metadata=JSON.parse(decoder.decode(packageBytes)),driver=JSON.parse(decoder.decode(driverBytes));
 if(metadata.name!=='@playwright/cli'||metadata.version!=='0.1.25'||metadata.dependencies?.['playwright-core']!=='1.66.0-alpha-2026-11-18'||driver.name!=='playwright-core'||driver.version!=='1.66.0-alpha-2026-11-18'||!decoder.decode(entry).includes('process.env.NO_UPDATE_NOTIFIER')||!browserPinSourceSupported(decoder.decode(sourceBytes),decoder.decode(registryBytes)))return fail();
 const evidence={cliVersion:metadata.version,driverVersion:driver.version,entrySha256:sha(entry),packageSha256:sha(packageBytes),driverPackageSha256:sha(driverBytes),driverSourceSha256:sha(sourceBytes),registrySourceSha256:sha(registryBytes)};
 return {evidence,digest:sha(JSON.stringify(evidence))};
}
/** Settings apply to this single generated session only, including its named cleanup probe. */
export async function projectFindCliSession({root,cli,runId=randomUUID(),signal,execute=exec}){
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId))return fail();
 const support=await projectFindCliSupport(cli),parent=path.join(root,'output/project-find-cli'),directory=path.join(parent,'run-'+runId);
 await nativeLocalDirectory(parent,true);await mkdir(parent,{recursive:true});await nativeLocalDirectory(parent);await mkdir(directory);
 const allocation=await lstat(directory,{bigint:true}),global=path.join(directory,'global'),sessions=path.join(directory,'sessions'),config=path.join(directory,'launch.json');
 await mkdir(path.join(global,'.playwright'),{recursive:true});await mkdir(sessions);await writeFile(path.join(global,'.playwright/cli.config.json'),'{}',{flag:'wx'});
 const values={browser:{browserName:'chromium',isolated:true,launchOptions:{channel:'chrome',headless:true},contextOptions:{serviceWorkers:'block'}},timeouts:{navigation:15000,action:10000}},configBytes=JSON.stringify(values);
 await writeFile(config,configBytes,{flag:'wx'});
 const environment=browserPinChildEnvironment(process.env,global,sessions),expectedConfigSha256=sha(configBytes);
 const configEvidence={schema:'ybh-project-find-cli-config/v1',values,declaredConfigSha256:expectedConfigSha256,actualConfigSha256:'unknown',configBeforeDeleteSha256:'unknown',configFileComparison:'pending',support:support.evidence,globalConfig:'owned-empty',environment:'child-allowlist',binding:'declared-channel-only',processImage:'unknown',binaryBinding:'unknown',endComparison:'pending'};
 let requestedOpen=false;
 const ownedAllocation=async()=>{await nativeLocalDirectory(directory);const current=await lstat(directory,{bigint:true});if(current.dev!==allocation.dev||current.ino!==allocation.ino||current.birthtimeNs!==allocation.birthtimeNs)fail();};
 const readConfig=async()=>{await ownedAllocation();if((await readNativeLocalFile(path.join(global,'.playwright/cli.config.json'),2)).toString('utf8')!=='{}')fail();return sha(await readNativeLocalFile(config,65536));};
 const beforeOpen=async()=>{requestedOpen=true;try{const observed=await readConfig();configEvidence.actualConfigSha256=observed;if(observed!==expectedConfigSha256)throw Error('Changed');}catch{configEvidence.configFileComparison='unconfirmed';throw Error('Owned launch config changed before open');}};
 const isolatedExecute=browserPinExecutor({config,environment,execute});
 const session=mobileRuntimeCliSession({root,cli,signal,execute:async(file,args,options)=>{if(args[0]?.endsWith('playwright-cli.js')&&args[2]==='open')await beforeOpen();return isolatedExecute(file,args,options);}});
 if(session.cliEvidence.entrySha256!==support.evidence.entrySha256||session.cliEvidence.packageSha256!==support.evidence.packageSha256){await unlink(config);return fail();}
 let closing,closeFailed=false;
 const close=()=>closing??=(async()=>{
  let failed=false;try{await session.close();if(session.cleanupFailed())failed=true;}catch{failed=true;}
  try{configEvidence.endComparison=(await projectFindCliSupport(cli)).digest===support.digest?'matched':'unconfirmed';}catch{configEvidence.endComparison='unconfirmed';}
  try{const observed=await readConfig();configEvidence.configBeforeDeleteSha256=observed;configEvidence.configFileComparison=observed===expectedConfigSha256&&(!requestedOpen||configEvidence.actualConfigSha256===expectedConfigSha256)?requestedOpen?'matched':'not-opened':'unconfirmed';}catch{configEvidence.configFileComparison='unconfirmed';}
  // Aliases/replaced directories remain for inspection; never unlink their target.
  try{await ownedAllocation();const file=await lstat(config);if(!file.isFile()||file.isSymbolicLink())fail();await unlink(config);}catch{failed=true;}
  closeFailed=failed||configEvidence.endComparison!=='matched'||!['matched','not-opened'].includes(configEvidence.configFileComparison);if(closeFailed)throw Error('Owned project-find CLI cleanup unconfirmed');
 })();
 return {ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence,invoke:async code=>{await beforeOpen();return session.invoke(code);},close,cleanupFailed:()=>closeFailed||session.cleanupFailed()};
}
export async function runProjectQuickFindCaptureCli({root,cli,signal,execute=exec}){
 root=mobileCaptureRoot(root);const runId=randomUUID(),session=await projectFindCliSession({root,cli,runId,signal,execute});
 try{return await captureProjectQuickFind({root,runId,signal,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:session.close});}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length!==4)fail();for(let i=0;i<args.length;i+=2){if(!['--root','--cli'].includes(args[i])||values[args[i]]||!args[i+1])fail();values[args[i]]=args[i+1];}if(!values['--root']||!values['--cli'])fail();const result=await runProjectQuickFindCaptureCli({root:values['--root'],cli:values['--cli']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"project-find-capture-failed","hint":"Use --root <current-linked-worktree> --cli <existing-playwright-cli.js>; preserve partial staging and do not retry unknown resources."}');process.exitCode=1;}
}
