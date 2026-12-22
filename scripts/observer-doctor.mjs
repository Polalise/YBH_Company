// Explicit input only. No environment discovery, provider calls or source writes.
import {open} from 'node:fs/promises';
import {isUtf8} from 'node:buffer';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {diagnosticReport} from '../shared/observer-health.mjs';
export const INPUT_LIMIT=2*1024*1024;
const reasons={
 'diagnostic-unavailable':'Diagnostic failure category is unconfirmed',
 'arguments-invalid':'Use explicit --stdin, --file or --url input',
 'input-unreadable':'Selected diagnostic input could not be read',
 'input-not-regular':'Selected diagnostic input is not a regular file',
 'input-too-large':'Input exceeds diagnostic limit',
 'input-invalid-utf8':'Diagnostic input is not valid UTF8',
 'input-invalid-json':'Diagnostic input is not valid JSON',
 'snapshot-shape-invalid':'Unsupported diagnostic snapshot shape',
 'url-not-allowed':'Use an explicit allowed loopback snapshot URL',
 'endpoint-unavailable':'Selected loopback endpoint could not be reached',
 'endpoint-timeout':'Selected loopback endpoint exceeded its diagnostic deadline',
 'endpoint-redirect-rejected':'Diagnostic endpoint redirects are not allowed',
 'endpoint-http-error':'Selected endpoint returned an unsuccessful HTTP status',
 'endpoint-content-type-invalid':'Selected endpoint did not provide JSON',
 'endpoint-body-unreadable':'Selected endpoint body could not be read',
};
export class DiagnosticInputError extends Error{constructor(reasonCode){const code=typeof reasonCode==='string'&&Object.hasOwn(reasons,reasonCode)?reasonCode:'diagnostic-unavailable';super(reasons[code]);this.name='DiagnosticInputError';this.reasonCode=code;}}
const fail=code=>{throw new DiagnosticInputError(code);};
export function diagnosticFailure(error){const code=error instanceof DiagnosticInputError?Object.getOwnPropertyDescriptor(error,'reasonCode')?.value:undefined;return {schema:'ybh-observer-health/v1',error:'diagnostic-input-invalid',reasonCode:typeof code==='string'&&Object.hasOwn(reasons,code)?code:'diagnostic-unavailable',hint:'Provide an explicit valid snapshot within 2 MiB or a reachable loopback snapshot URL; no environment was discovered.'};}
export async function diagnose(args,input=process.stdin){
 let bytes,live=false;
 if(args.length===1&&args[0]==='--stdin'){
  const chunks=[];let size=0;
  try{for await(const chunk of input){const buffer=Buffer.from(chunk);size+=buffer.length;if(size>INPUT_LIMIT)fail('input-too-large');chunks.push(buffer);}}catch(error){if(error instanceof DiagnosticInputError)throw error;fail('input-unreadable');}
  bytes=Buffer.concat(chunks);
 }else if(args.length===2&&args[0]==='--file'){
  let file;
  try{file=await open(args[1],'r');const stat=await file.stat();if(!stat.isFile())fail('input-not-regular');if(stat.size>INPUT_LIMIT)fail('input-too-large');const buffer=Buffer.alloc(INPUT_LIMIT+1),result=await file.read(buffer,0,buffer.length,0);if(result.bytesRead>INPUT_LIMIT)fail('input-too-large');bytes=buffer.subarray(0,result.bytesRead);}
  catch(error){if(error instanceof DiagnosticInputError)throw error;fail('input-unreadable');}
  finally{if(file)try{await file.close();}catch{fail('input-unreadable');}}
 }else if(args.length===2&&args[0]==='--url'){
  let url;try{url=new URL(args[1]);}catch{fail('url-not-allowed');}
  if(url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||!url.port||url.username||url.password||url.pathname!=='/api/snapshot'||url.search||url.hash)fail('url-not-allowed');
  const signal=AbortSignal.timeout(5000);let response;
  try{response=await fetch(url,{redirect:'manual',signal,headers:{Accept:'application/json'},cache:'no-store'});}catch{fail(signal.aborted?'endpoint-timeout':'endpoint-unavailable');}
  const rejectResponse=async code=>{await response.body?.cancel().catch(()=>{});fail(code);};
  if([301,302,303,307,308].includes(response.status))await rejectResponse('endpoint-redirect-rejected');
  if(!response.ok)await rejectResponse('endpoint-http-error');
  if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))await rejectResponse('endpoint-content-type-invalid');
  if(!response.body)fail('endpoint-body-unreadable');
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>INPUT_LIMIT)fail('input-too-large');chunks.push(Buffer.from(value));}}
  catch(error){if(error instanceof DiagnosticInputError)throw error;fail(signal.aborted?'endpoint-timeout':'endpoint-body-unreadable');}
  finally{await reader.cancel().catch(()=>{});}
  bytes=Buffer.concat(chunks);live=true;
 }else fail('arguments-invalid');
 if(!isUtf8(bytes))fail('input-invalid-utf8');
 let snapshot;try{snapshot=JSON.parse(bytes.toString('utf8'));}catch{fail('input-invalid-json');}
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot)||!snapshot.observer||typeof snapshot.observer!=='object'||Array.isArray(snapshot.observer)||!Array.isArray(snapshot.sessions)||!Array.isArray(snapshot.events))fail('snapshot-shape-invalid');
 return live?diagnosticReport(snapshot,{...snapshot.observer.health?.local,assessedAt:new Date().toISOString(),staleAfterMs:snapshot.observer.health?.local?.pollFreshness?.staleAfterMs}):diagnosticReport(snapshot);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await diagnose(process.argv.slice(2)),null,2));}
 catch(error){console.error(JSON.stringify(diagnosticFailure(error)));process.exitCode=1;}
}
