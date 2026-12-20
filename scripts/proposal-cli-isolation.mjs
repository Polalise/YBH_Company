import path from 'node:path';
import {mkdir,writeFile,lstat} from 'node:fs/promises';
import {browserPinChildEnvironment,browserPinSourceSupported} from './browser-pin.mjs';
import {browserPinExecutor} from './run-browser-pin.mjs';
import {readNativeLocalFile,nativeLocalDirectory,assertNativeLocalSyntax} from '../server/native-local-file.ts';
import {proposalHash,proposalCheck} from './proposal-capture-data.mjs';

/** Selected CLI source only. No browser candidate, installation lookup or pin. */
export async function proposalCliSourceContract(cli){
 assertNativeLocalSyntax(cli);proposalCheck(path.isAbsolute(cli)&&path.basename(cli)==='playwright-cli.js');
 const modules=path.dirname(path.dirname(path.dirname(cli)));proposalCheck(path.basename(path.dirname(cli))==='cli'&&path.basename(path.dirname(path.dirname(cli)))==='@playwright'&&path.basename(modules)==='node_modules');
 for(const folder of [path.join(path.dirname(cli),'node_modules'),path.join(path.dirname(path.dirname(cli)),'node_modules')]){await nativeLocalDirectory(folder,true);try{await lstat(path.join(folder,'playwright-core'));throw Error('CLI shadow source refused');}catch(e){if(e.code!=='ENOENT')throw e;}}
 const core=path.join(modules,'playwright-core'),definitions=[['cli-entry',cli,2*1024*1024],['cli-package',path.join(path.dirname(cli),'package.json'),65536],['driver-package',path.join(core,'package.json'),65536],['driver-source',path.join(core,'lib/coreBundle.js'),16*1024*1024],['registry-source',path.join(core,'lib/tools/cli-client/registry.js'),128*1024]],contents=new Map(),selected=[];
 for(const [role,file,limit]of definitions){const bytes=await readNativeLocalFile(file,limit);contents.set(role,bytes);selected.push({role,sha256:proposalHash(bytes),bytes:bytes.length});}
 const text=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes),pkg=JSON.parse(text(contents.get('cli-package'))),driver=JSON.parse(text(contents.get('driver-package')));
 proposalCheck(pkg.name==='@playwright/cli'&&pkg.version==='0.1.25'&&pkg.dependencies?.['playwright-core']==='1.66.0-alpha-2026-11-18'&&driver.name==='playwright-core'&&driver.version==='1.66.0-alpha-2026-11-18'&&browserPinSourceSupported(text(contents.get('driver-source')),text(contents.get('registry-source'))));
 return {cliVersion:pkg.version,driverVersion:driver.version,selected,meaning:'selected source contract; complete installation and runtime image unverified'};
}
export function proposalLaunchConfiguration(){return {browser:{browserName:'chromium',isolated:true,launchOptions:{channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--no-first-run'],ignoreDefaultArgs:[]},contextOptions:{serviceWorkers:'block'}},timeouts:{navigation:10000,action:5000}};}
/** New UUID, owned empty global config and session registry; never parent mutation. */
export async function createProposalCliIsolation({root,cli,runId,environment=process.env},{inspect=proposalCliSourceContract,execute}={}){
 proposalCheck(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId));const initialText=JSON.stringify(await inspect(cli)),prefix='output/proposal-cli-state/run-'+runId,directory=path.join(root,prefix),parent=path.dirname(directory);
 await nativeLocalDirectory(parent,true);await mkdir(parent,{recursive:true});await nativeLocalDirectory(parent);await mkdir(directory);
 const globalRoot=path.join(directory,'global'),sessionRoot=path.join(directory,'sessions'),config=path.join(directory,'launch.json'),configuration=proposalLaunchConfiguration(),configBytes=Buffer.from(JSON.stringify(configuration));
 await mkdir(path.join(globalRoot,'.playwright'),{recursive:true});await mkdir(sessionRoot);await writeFile(path.join(globalRoot,'.playwright/cli.config.json'),'{}',{flag:'wx'});await writeFile(config,configBytes,{flag:'wx'});
 const childEnvironment=browserPinChildEnvironment(environment,globalRoot,sessionRoot),configSha256=proposalHash(configBytes),record={schema:'ybh-proposal-cli-policy/v1',testExecutor:inspect!==proposalCliSourceContract||!!execute,globalConfig:'owned-empty-at-start',sessionRegistry:'owned-directory',environment:'child-allowlist',config:configuration,configSha256,selectedCli:JSON.parse(initialText),browserBinding:'declared-channel-config-only',processImage:'unverified',cdpCommandLine:'not-requested',browserPin:'not-performed',rawArgumentsStored:false};
 await writeFile(path.join(directory,'scope.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
 return {record,inputs:[prefix+'/scope.json',prefix+'/launch.json'],execute:browserPinExecutor({config,environment:childEnvironment,...(execute?{execute}:{})}),verify:async()=>{
  try{return proposalHash(await readNativeLocalFile(config,8192))===configSha256&&JSON.stringify(await inspect(cli))===initialText;}catch{return false;}
 }};
}
