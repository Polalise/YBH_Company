import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {schema,localFile,readArtifactBytes,validate,writeExclusive} from './artifact-provenance.mjs';
const uuid='[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
function requireValue(ok,message){if(!ok)throw Error(message);}
function completedReport(report){
 requireValue(report?.schemaVersion===2 && new RegExp('^'+uuid+'$').test(report.runId), 'Invalid run report identity');
 requireValue(/^[a-f0-9]{40}$/.test(report.head) && report.sourceBefore?.head===report.head, 'Run source identity is inconsistent');
 requireValue(typeof report.node==='string' && /^v\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(report.node) && typeof report.platform==='string' && /^[a-z0-9_]{1,32}$/.test(report.platform) && typeof report.arch==='string' && /^[a-z0-9_]{1,32}$/.test(report.arch), 'Run environment is missing');
 requireValue(['passed','failed'].includes(report.baselineStatus) && report.finishedAt, 'Run report is not final');
 requireValue(Array.isArray(report.results) && report.results.length<=32, 'Invalid stage results');
 requireValue(Array.isArray(report.invocation) && report.invocation.length>0 && report.invocation.length<=12 && report.invocation.every(v=>typeof v==='string'&&v.length>0&&v.length<=2048), 'Run invocation is missing');
 if(report.baselineStatus==='passed')requireValue(report.sourceStable===true && isDeepStrictEqual(report.sourceBefore,report.sourceAfter) && report.results.length>0 && report.results.every(r=>r.exitCode===0&&!r.signal&&!r.launchFailed) && Array.isArray(report.notRun)&&report.notRun.length===0, 'Passed report has failed, omitted or unstable stages');
 return report;
}
/** Finalizes a companion for one closed report; never executes its command or rewrites evidence. */
export function finalizeRunProvenance(root,reportRelative){
 requireValue(typeof reportRelative==='string' && new RegExp('^output/p0/baseline-'+uuid+'\\.json$').test(reportRelative), 'Expected a uniquely named baseline report');
 const read=(base,file)=>readArtifactBytes(base,file,2*1024*1024);
 const bytes=read(root,reportRelative),report=completedReport(JSON.parse(bytes.toString('utf8')));
 requireValue(reportRelative===`output/p0/baseline-${report.runId}.json`,'Run identity differs from evidence filename');
 const evidence={path:reportRelative,role:'execution-evidence',sha256:createHash('sha256').update(bytes).digest('hex')};
 const execution={runId:report.runId,startedAt:report.startedAt,endedAt:report.finishedAt,command:JSON.stringify(report.invocation),reportedResult:report.baselineStatus};
 const sidecarRelative=reportRelative.replace(/\.json$/,'.provenance.json'),destination=path.join(root,...sidecarRelative.split('/'));
 const existing=()=>{
  const record=JSON.parse(read(root,sidecarRelative).toString('utf8'));
  requireValue(record.kind==='execution-record' && record.files?.length===1 && record.files[0]?.path===reportRelative,'Unexpected evidence path');
  validate(record,root,new Set(),read);
  requireValue(record.kind==='execution-record' && isDeepStrictEqual(record.execution,execution) && isDeepStrictEqual(record.files,[evidence]),'Existing provenance belongs to different evidence');
  return {state:'reused',runId:report.runId,recordId:record.recordId,path:sidecarRelative};
 };
 try{localFile(root,sidecarRelative);return existing();}catch(error){if(error.code!=='ENOENT')throw error;}
 const record={schema,recordId:randomUUID(),recordedAt:new Date().toISOString(),kind:'execution-record',assurance:'file-integrity-only',rights:{status:'unknown'},execution,parent:null,files:[evidence]};
 try{writeExclusive(destination,record,root,read);}catch(error){if(error.code==='EEXIST')return existing();throw error;}
 return {state:'created',runId:report.runId,recordId:record.recordId,path:sidecarRelative};
}
