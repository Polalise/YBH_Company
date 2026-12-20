import path from 'node:path';
import {lstat} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {nativeLocalDirectory,readNativeLocalFile} from '../server/native-local-file.ts';
import {createToolchainReceipt} from './adoption-toolchain-receipt.mjs';
import {roomHash} from './room-capture-data.mjs';
/** Explicit selected CLI and, only when reported by own CDP, argv0. No discovery or launch. */
export async function roomToolchainBinding({root,cliFile,signal}){
 let installedProtocol={status:'unavailable'},driverSource={status:'unavailable'};
 try{
  const require=createRequire(cliFile),driver=path.dirname(require.resolve('playwright-core/package.json'));
  const protocol=await readNativeLocalFile(path.join(driver,'types/protocol.d.ts'),8*1024*1024),bundle=await readNativeLocalFile(path.join(driver,'lib/coreBundle.js'),16*1024*1024);
  installedProtocol={status:'selected-source-observed',file:'selected-cli-driver/types/protocol.d.ts',sha256:roomHash(protocol),bytes:protocol.length,methodDeclared:protocol.includes(Buffer.from('"Browser.getBrowserCommandLine"')),condition:'requires-enable-automation; type declaration is not successful runtime observation'};
  driverSource={status:'selected-source-observed',file:'selected-cli-driver/lib/coreBundle.js',sha256:roomHash(bundle),bytes:bundle.length};
 }catch{}
 const selected=signal.status==='reported'&&typeof signal.executable==='string'&&signal.executable.length<=2048&&path.isAbsolute(signal.executable)&&!/[\p{Cc}\p{Cf}]/u.test(signal.executable);
 let additionalNoticeProbe={name:'LICENSES.chromium.html',status:'not-selected-unverified'};
 if(selected)try{const folder=await nativeLocalDirectory(path.dirname(signal.executable)),stat=await lstat(path.join(folder,'LICENSES.chromium.html'));additionalNoticeProbe={name:'LICENSES.chromium.html',status:stat.isFile()&&!stat.isSymbolicLink()?'present-not-covered-by-receipt-pattern':'unavailable-or-refused',bytes:stat.isFile()?stat.size:undefined,overReceiptTextLimit:stat.size>2*1024*1024};}catch(error){additionalNoticeProbe={name:'LICENSES.chromium.html',status:error.code==='ENOENT'?'not-seen-at-this-fixed-name':'unavailable-or-refused'};}
 const licenseCoverage={receiptNames:'singular LICENSE/NOTICE/COPYING conventions only',receiptTextBytes:2*1024*1024,additionalNoticeProbe,meaning:'missing selected receipt entries are not proof that browser notices do not exist'};
 let receipt;
 try{receipt=await createToolchainReceipt({root,cliFile,...(selected?{browserExecutable:signal.executable,browserVersion:signal.browserVersion}:{})});}catch{return {schema:'ybh-room-toolchain-binding/v1',status:'unknown',reasonCode:'selected-receipt-unavailable',licenseCoverage,installedProtocol,driverSource,runtimeBinding:'unverified',rawArgumentsStored:false};}
 const binary=receipt.browser.executable;const observed=selected&&typeof binary?.sha256==='string';
 if(binary)receipt.browser.executable={...binary,file:'browser/runtime-selected-executable'};
 return {schema:'ybh-room-toolchain-binding/v1',status:observed?'owned-cdp-path-and-current-file-linked':'unknown',reasonCode:observed?'owned-cdp-argv0-selected':signal.status==='unsupported'?'cdp-method-unsupported-or-unavailable':'runtime-file-unavailable-or-unselected',licenseCoverage,installedProtocol,driverSource,execution:{cli:'adapter-executed-selected-cli-entry; complete package authentication unverified',browserVersion:signal.browserVersion,browserVersionBasis:'owned-browser-playwright-api',binarySha256:observed?binary.sha256:null,link:observed?'own-browser-reported-argv0-to-current-selected-file-sha':'unverified',mappedProcessImage:'unverified; no OS process image or signature authentication',rawArgumentsStored:false,profilePathStored:false},receipt,rights:'not-determined; selected license bytes only'};
}

/** Stable known-file subset only. No path discovery and no complete package authentication. */
export function roomReceiptFingerprint(binding){
 const selected=binding?.receipt;if(!selected)return null;const files=[];
 const visit=(value,depth=0)=>{if(depth>16||files.length>256)throw Error('Room receipt bound refused');if(!value||typeof value!=='object')return;if(typeof value.file==='string'&&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256))files.push([value.file,value.sha256,value.bytes??null]);for(const child of Object.values(value))if(child&&typeof child==='object')visit(child,depth+1);};
 visit({producer:selected.producer,node:selected.node,packages:selected.packages,cli:selected.cli,project:selected.project,installedProtocol:binding.installedProtocol,driverSource:binding.driverSource});files.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));return {sha256:roomHash(Buffer.from(JSON.stringify(files))),knownFiles:files.length,scope:'known selected file hashes only; missing evidence is not verified'};
}
