// Explicit file/stdin or loopback snapshot input. No environment discovery or writes.
import {open} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {observerHealth} from '../shared/observer-health.mjs';
export const INPUT_LIMIT=2*1024*1024;
export async function diagnose(args, input=process.stdin) {
 let bytes,live=false;
 if(args.length===1 && args[0]==='--stdin') {
   const chunks=[];let size=0;
   for await(const chunk of input){const buffer=Buffer.from(chunk);size+=buffer.length;if(size>INPUT_LIMIT)throw Error('Input exceeds diagnostic limit');chunks.push(buffer);}
   bytes=Buffer.concat(chunks);
 }else if(args.length===2 && args[0]==='--file') {
   // Opening a symlink is allowed only for an explicitly selected input, never discovered automatically.
   const file=await open(args[1],'r');
   try{const stat=await file.stat();if(!stat.isFile()||stat.size>INPUT_LIMIT)throw Error('Unsupported diagnostic input');const buffer=Buffer.alloc(INPUT_LIMIT+1);const result=await file.read(buffer,0,buffer.length,0);if(result.bytesRead>INPUT_LIMIT)throw Error('Input exceeds diagnostic limit');bytes=buffer.subarray(0,result.bytesRead);}finally{await file.close();}
 }else if(args.length===2&&args[0]==='--url'){
   const url=new URL(args[1]);
   if(url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||!url.port||url.username||url.password||url.pathname!=='/api/snapshot'||url.search||url.hash)throw Error('Use an explicit loopback snapshot URL');
   const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'},cache:'no-store'});
   if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Unsupported live diagnostic input');
   const reader=response.body.getReader(),chunks=[];let size=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>INPUT_LIMIT)throw Error('Input exceeds diagnostic limit');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
   bytes=Buffer.concat(chunks);live=true;
 }else throw Error('Use --stdin, --file <explicit-snapshot.json> or --url <loopback-snapshot-url>');
 const snapshot=JSON.parse(bytes.toString('utf8'));
 return live?observerHealth(snapshot,{...snapshot.observer?.health?.local,assessedAt:new Date().toISOString(),staleAfterMs:snapshot.observer?.health?.local?.pollFreshness?.staleAfterMs}):observerHealth(snapshot);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await diagnose(process.argv.slice(2)),null,2));}
 catch{console.error(JSON.stringify({schema:'ybh-observer-health/v1',error:'diagnostic-input-invalid',hint:'Provide an explicit valid snapshot within 2 MiB or a reachable loopback snapshot URL; no environment was discovered.'}));process.exitCode=1;}
}
