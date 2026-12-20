import {mkdirSync,lstatSync,realpathSync,writeFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {schema,localFile,readArtifactBytes,writeExclusive} from './artifact-provenance.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
function fields(value,keys){requireValue(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key)),'Invalid capture metadata fields');}
function metadata(value){
 fields(value,['fixtureId','synthetic','sourceCommit','invocation','browser','viewport','inputs']);
 requireValue(typeof value.fixtureId==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value.fixtureId)&&typeof value.synthetic==='boolean','Invalid fixture identity');
 requireValue(value.sourceCommit==='unknown'||typeof value.sourceCommit==='string'&&/^[a-f0-9]{40}$/.test(value.sourceCommit),'Invalid reported source commit');
 requireValue(Array.isArray(value.invocation)&&value.invocation.length>0&&value.invocation.length<=12&&value.invocation.every(v=>typeof v==='string'&&v.length>0&&v.length<=2048),'Invalid reported invocation');
 fields(value.browser,['name','version']);requireValue([value.browser.name,value.browser.version].every(v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._ +:-]{0,99}$/.test(v)),'Invalid reported browser');
 fields(value.viewport,['width','height','deviceScaleFactor']);requireValue(['width','height'].every(k=>Number.isSafeInteger(value.viewport[k])&&value.viewport[k]>0&&value.viewport[k]<=8192)&&Number.isFinite(value.viewport.deviceScaleFactor)&&value.viewport.deviceScaleFactor>0&&value.viewport.deviceScaleFactor<=4,'Invalid reported viewport');
 requireValue(Array.isArray(value.inputs)&&value.inputs.length>0&&value.inputs.length<=64&&value.inputs.every(v=>typeof v==='string'),'Input originals required');
 return structuredClone(value);
}
function parts(value){requireValue(typeof value==='string'&&value.length>0&&value.length<=512,'Invalid output path');const items=value.split('/');requireValue(items.every(p=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(p)&&!/[. ]$/.test(p)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)),'Unsafe output path');return items;}
function directory(root,segments){let current=root;for(const segment of segments){current=path.join(current,segment);try{mkdirSync(current);}catch(error){if(error.code!=='EEXIST')throw error;}const entry=lstatSync(current);requireValue(entry.isDirectory()&&!entry.isSymbolicLink(),'Linked or non-directory staging path');requireValue(realpathSync(current).startsWith(root+path.sep),'Staging outside root');}return current;}
/** Trusted producer API, not a sandbox. No browser, commands, upload or public asset replacement is performed. */
export async function captureToStaging(root,context,producer,{runId=randomUUID(),signal}={}){
 requireValue(uuid(runId)&&typeof producer==='function','Invalid capture invocation');const meta=metadata(context),base=realpathSync(root);
 requireValue(!signal?.aborted,'Capture already cancelled');
 const identities=new Set(),bounds=new Map();let inputBytes=0;
 const read=(relative,maximum)=>readArtifactBytes(base,relative,maximum);
 const entry=(relative,role,maximum)=>{const bytes=read(relative,maximum);bounds.set(relative,bytes.length);return {path:relative,role,sha256:sha(bytes)};};
 const originals=meta.inputs.map(relative=>{const file=localFile(base,relative),identity=file.toLowerCase();requireValue(!identities.has(identity),'Duplicate input');identities.add(identity);const bytes=read(relative,Math.min(16*1024*1024,64*1024*1024-inputBytes));inputBytes+=bytes.length;requireValue(bytes.length<=16*1024*1024&&inputBytes<=64*1024*1024,'Input archive limit exceeded');return {original:relative,bytes,sha256:sha(bytes)};});
 const parent=directory(base,['output','capture-staging']),relative=`output/capture-staging/run-${runId}`,run=path.join(parent,'run-'+runId);mkdirSync(run); // Exclusive allocation; never reuse or remove a previous run.
 const startedAt=new Date().toISOString(),archived=[];
 directory(base,[...relative.split('/'),'inputs']);
 for(let index=0;index<originals.length;index++){const item=originals[index],archivedPath=`${relative}/inputs/${index}-${path.basename(item.original)}`;writeFileSync(localFile(base,archivedPath,true),item.bytes,{flag:'wx'});archived.push({original:item.original,path:archivedPath,sha256:item.sha256});bounds.set(archivedPath,item.bytes.length);}
 const requestPath=relative+'/request.json';writeFileSync(localFile(base,requestPath,true),JSON.stringify({schema:'ybh-capture-request/v1',runId,startedAt,reported:meta,environment:{node:process.version,platform:process.platform,arch:process.arch},inputs:archived},null,2)+'\n',{flag:'wx'});
 const requestEntry=entry(requestPath,'reference',2*1024*1024);
 let accepting=true,poisoned=false,total=0,reason,completed=false;const outputs=[],names=new Set();
 const writeOutput=(name,bytes)=>{
  try{requireValue(accepting&&!signal?.aborted,'Capture output is closed or cancelled');const segments=parts(name);requireValue(Buffer.isBuffer(bytes)||bytes instanceof Uint8Array,'Capture output must be bytes');requireValue(bytes.byteLength>0&&bytes.byteLength<=32*1024*1024&&outputs.length<256&&total+bytes.byteLength<=256*1024*1024,'Capture output limit exceeded');
   const targetRelative=relative+'/outputs/'+segments.join('/');requireValue(!names.has(targetRelative.toLowerCase()),'Duplicate output identity');names.add(targetRelative.toLowerCase());directory(base,[...relative.split('/'),'outputs',...segments.slice(0,-1)]);const copy=Buffer.from(bytes);writeFileSync(localFile(base,targetRelative,true),copy,{flag:'wx'});outputs.push({path:targetRelative,role:'output',sha256:sha(copy)});total+=copy.length;bounds.set(targetRelative,copy.length);return targetRelative;
  }catch(error){poisoned=true;throw error;}
 };
 try{completed=(await producer({runId,writeOutput,signal}))===true;}catch{reason='producer-error';}finally{accepting=false;}
 if(signal?.aborted)reason='cancelled';else if(poisoned)reason='output-write-error';else if(!reason&&!completed)reason='producer-incomplete';else if(!reason&&!outputs.length)reason='no-outputs';
 if(!reason)try{for(const input of archived)requireValue(sha(read(input.original,bounds.get(input.path)))===input.sha256,'Input changed');}catch{reason='input-changed';}
 if(!reason)try{for(const file of [requestEntry,...archived,...outputs])requireValue(sha(read(file.path,bounds.get(file.path)))===file.sha256,'Staged bytes changed');}catch{reason='staged-bytes-changed';}
 const captureStatus=reason==='cancelled'?'cancelled':reason?'failed':'completed',reportPath=relative+'/capture-report.json',finishedAt=new Date().toISOString();
 writeFileSync(localFile(base,reportPath,true),JSON.stringify({schema:'ybh-capture-report/v1',runId,startedAt,finishedAt,captureStatus,reasonCode:reason??null,semanticValidation:'not-evaluated',request:requestEntry,inputs:archived,outputs},null,2)+'\n',{flag:'wx'});
 if(reason)return {status:captureStatus,runId,reportPath,reasonCode:reason};
 const sidecarPath=relative+'/capture.provenance.json',record={schema,recordId:randomUUID(),recordedAt:new Date().toISOString(),kind:'execution-record',assurance:'file-integrity-only',rights:{status:'unknown'},execution:{runId,startedAt,endedAt:finishedAt,command:JSON.stringify(meta.invocation),reportedResult:'passed'},parent:null,files:[requestEntry,entry(reportPath,'execution-evidence',2*1024*1024),...archived.map(f=>({path:f.path,role:'input',sha256:f.sha256})),...outputs]};
 // Failure/collision here is a failed finalization, never an excuse to rewrite a report or sidecar.
 writeExclusive(path.join(base,...sidecarPath.split('/')),record,base,(_base,relative)=>{requireValue(bounds.has(relative),'Unregistered capture file');return read(relative,bounds.get(relative));});return {status:'recorded',runId,reportPath,sidecarPath,recordId:record.recordId};
}
