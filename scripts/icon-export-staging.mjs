import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {schema,localFile,fileRecord,writeExclusive} from './artifact-provenance.mjs';

export const iconNames=Object.freeze(['home','employees','tasks','history','location','file','connected','disconnected','pause','play','zoom-in','zoom-out','reset','next','check','warning']);
// Selected installed-code evidence, not a complete transitive dependency archive.
export const iconInputPaths=Object.freeze([
 'scripts/export-mobile-icons.tsx','scripts/icon-export-staging.mjs','package.json','yarn.lock',
 ...['lucide-react','react','react-dom','tsx'].flatMap(name=>['package.json','LICENSE'].map(file=>'node_modules/'+name+'/'+file)),
 'node_modules/lucide-react/dist/cjs/lucide-react.js','node_modules/react/index.js','node_modules/react/cjs/react.development.js','node_modules/react/cjs/react.production.js','node_modules/react-dom/server.node.js',
 ...['legacy.node.development','legacy.node.production','node.development','node.production'].map(name=>'node_modules/react-dom/cjs/react-dom-server'+(name.startsWith('legacy.')?'-':'.')+name+'.js')
]);
function finalizationError(runId,runDirectory){const error=Error('Icon export finalization failed; preserve the run');error.runId=runId;error.runDirectory=runDirectory;return error;}
const sha=b=>createHash('sha256').update(b).digest('hex');
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
function sourceFile(root,relative){
 requireValue(iconInputPaths.includes(relative),'Unapproved source input');let current=root;
 for(const segment of relative.split('/')){current=path.join(current,segment);requireValue(!lstatSync(current).isSymbolicLink(),'Linked source input');}
 requireValue(lstatSync(current).isFile()&&realpathSync(current).toLowerCase().startsWith((root+path.sep).toLowerCase()),'Source outside root');return current;
}
function directory(root,parts){let current=root;for(const part of parts){current=path.join(current,part);try{mkdirSync(current);}catch(error){if(error.code!=='EEXIST')throw error;}requireValue(lstatSync(current).isDirectory()&&!lstatSync(current).isSymbolicLink(),'Linked or non-directory output');requireValue(realpathSync(current).toLowerCase().startsWith((root+path.sep).toLowerCase()),'Output outside root');}return current;}
function svgBytes(value){
 requireValue(typeof value==='string'||Buffer.isBuffer(value),'SVG bytes required');const bytes=Buffer.from(value);requireValue(bytes.length>0&&bytes.length<=256*1024,'SVG size limit');const text=bytes.toString('utf8'),opening=text.slice(0,text.indexOf('>')+1);
 requireValue(/^<svg\s[^>]*>[\s\S]*<\/svg>\n?$/.test(text)&&/\bwidth="24"/.test(opening)&&/\bheight="24"/.test(opening)&&/\bviewBox="0 0 24 24"/.test(opening)&&/\bstroke-width="1.8"/.test(opening)&&/\baria-hidden="true"/.test(opening),'SVG export contract');
 requireValue(!/<[!?]|\son[a-z]+\s*=|\b(?:href|style)\s*=|url\s*\(/i.test(text),'Active/external SVG content');
 for(const tag of text.matchAll(/<\/?([A-Za-z][\w:-]*)\b/g))requireValue(['svg','path','line','circle','rect','polyline','polygon','ellipse','g'].includes(tag[1]),'Unsupported SVG element');return bytes;
}
/** Trusted renderer API, not an untrusted SVG importer or filesystem sandbox. */
export async function exportIconsToStaging({root,sourceRoot=root,renderIcon,producer='synthetic-fixture',sourceCommit='unknown',runId=randomUUID(),signal}){
 requireValue(typeof renderIcon==='function'&&['lucide-react','synthetic-fixture'].includes(producer),'Explicit trusted renderer required');
 requireValue(typeof runId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId),'Invalid run ID');
 requireValue(sourceCommit==='unknown'||typeof sourceCommit==='string'&&/^[a-f0-9]{40}$/.test(sourceCommit),'Invalid reported commit');requireValue(!signal?.aborted,'Export already cancelled');
 const base=realpathSync(root),sourceBase=realpathSync(sourceRoot);requireValue(lstatSync(base).isDirectory()&&lstatSync(sourceBase).isDirectory(),'Existing roots required');let inputTotal=0;
 const originals=iconInputPaths.map(relative=>{const file=sourceFile(sourceBase,relative),size=lstatSync(file).size;requireValue(size>0&&size<=16*1024*1024,'Source size limit');const bytes=readFileSync(file);inputTotal+=bytes.length;requireValue(bytes.length<=16*1024*1024&&inputTotal<=64*1024*1024,'Source archive limit');return {original:relative,bytes,sha256:sha(bytes)};});
 const versions=Object.fromEntries(['lucide-react','react','react-dom','tsx'].map(name=>{const pkg=JSON.parse(originals.find(f=>f.original==='node_modules/'+name+'/package.json').bytes);requireValue(pkg.name===name&&typeof pkg.version==='string'&&/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(pkg.version),'Invalid installed package identity');return [name,pkg.version];}));
 directory(base,['output','icon-staging']);const relative='output/icon-staging/run-'+runId;mkdirSync(path.join(base,relative));directory(base,[...relative.split('/'),'inputs']);directory(base,[...relative.split('/'),'outputs']);
 const startedAt=new Date().toISOString(),inputs=[];
 for(let index=0;index<originals.length;index++){const input=originals[index],target=relative+'/inputs/'+index+'-'+path.basename(input.original);writeFileSync(localFile(base,target,true),input.bytes,{flag:'wx'});inputs.push({original:input.original,path:target,sha256:input.sha256});}
 const requestPath=relative+'/request.json',invocation=['export-mobile-icons','--staging'];writeFileSync(localFile(base,requestPath,true),JSON.stringify({schema:'ybh-icon-export-request/v1',runId,startedAt,producer,sourceCommit,invocation,versions,settings:{size:24,strokeWidth:1.8,ariaHidden:true},icons:iconNames,environment:{node:process.version,platform:process.platform,arch:process.arch,nodeEnv:['development','production','test'].includes(process.env.NODE_ENV)?process.env.NODE_ENV:'unset-or-other'},inputs,assurance:'selected-file-evidence; not hermetic dependency certification'},null,2)+'\n',{flag:'wx'});
 const request=fileRecord(base,requestPath,'reference'),outputs=[];let reason;
 const output=(name,bytes)=>{requireValue(!signal?.aborted,'Export cancelled');requireValue([...iconNames.map(n=>n+'.svg'),'LICENSE.txt','icon-manifest.json'].includes(name),'Unapproved output name');const file=relative+'/outputs/'+name;writeFileSync(localFile(base,file,true),bytes,{flag:'wx'});outputs.push({path:file,role:'output',sha256:sha(bytes)});};
 try{
  for(const name of iconNames){if(signal?.aborted){reason='cancelled';break;}const bytes=svgBytes(await renderIcon(name));if(signal?.aborted){reason='cancelled';break;}output(name+'.svg',bytes);}
  if(!reason){const license=originals.find(f=>f.original==='node_modules/lucide-react/LICENSE');output('LICENSE.txt',license.bytes);output('icon-manifest.json',Buffer.from(JSON.stringify({schema:'ybh-icon-export-manifest/v1',producer,versions,settings:{size:24,strokeWidth:1.8,ariaHidden:true},rights:{status:'unknown'},license:{source:license.original,sha256:license.sha256},files:outputs.map(f=>({name:path.basename(f.path),sha256:f.sha256})),visualAcceptance:'not-evaluated'},null,2)+'\n'));}
 }catch{reason=signal?.aborted?'cancelled':'render-or-output-failed';}
 if(!reason&&signal?.aborted)reason='cancelled';
 if(!reason)try{for(const f of originals)requireValue(sha(readFileSync(sourceFile(sourceBase,f.original)))===f.sha256,'Source changed');}catch{reason='source-changed';}
 if(!reason)try{for(const f of [request,...inputs,...outputs])requireValue(fileRecord(base,f.path,'output').sha256===f.sha256,'Staged bytes changed');}catch{reason='staged-bytes-changed';}
 const reportPath=relative+'/export-report.json',endedAt=new Date().toISOString(),status=reason==='cancelled'?'cancelled':reason?'failed':'completed';
 try{writeFileSync(localFile(base,reportPath,true),JSON.stringify({schema:'ybh-icon-export-report/v1',runId,startedAt,endedAt,status,reasonCode:reason??null,request,inputs,outputs,svgContract:reason?'incomplete':'validated',visualAcceptance:'not-evaluated'},null,2)+'\n',{flag:'wx'});}catch{throw finalizationError(runId,relative);}
 if(reason)return {status,runId,reportPath,reasonCode:reason};
 const record={schema,recordId:randomUUID(),recordedAt:new Date().toISOString(),kind:'execution-record',assurance:'file-integrity-only',rights:{status:'unknown'},execution:{runId,startedAt,endedAt,command:JSON.stringify(invocation),reportedResult:'passed'},parent:null,files:[request,fileRecord(base,reportPath,'execution-evidence'),...inputs.map(f=>({path:f.path,role:'input',sha256:f.sha256})),...outputs]};
 const sidecarPath=relative+'/export.provenance.json';try{writeExclusive(path.join(base,sidecarPath),record,base);}catch{throw finalizationError(runId,relative);}return {status:'recorded',runId,reportPath,sidecarPath,recordId:record.recordId};
}
