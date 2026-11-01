// Explicit snapshot input only. No environment discovery, network or configuration writes.
import {open} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {observerHealth} from '../shared/observer-health.mjs';
export const INPUT_LIMIT=2*1024*1024;
export async function diagnose(args, input=process.stdin) {
 let bytes;
 if(args.length===1 && args[0]==='--stdin') {
   const chunks=[];let size=0;
   for await(const chunk of input){const buffer=Buffer.from(chunk);size+=buffer.length;if(size>INPUT_LIMIT)throw Error('Input exceeds diagnostic limit');chunks.push(buffer);}
   bytes=Buffer.concat(chunks);
 }else if(args.length===2 && args[0]==='--file') {
   // Opening a symlink is allowed only for an explicitly selected input, never discovered automatically.
   const file=await open(args[1],'r');
   try{const stat=await file.stat();if(!stat.isFile()||stat.size>INPUT_LIMIT)throw Error('Unsupported diagnostic input');const buffer=Buffer.alloc(INPUT_LIMIT+1);const result=await file.read(buffer,0,buffer.length,0);if(result.bytesRead>INPUT_LIMIT)throw Error('Input exceeds diagnostic limit');bytes=buffer.subarray(0,result.bytesRead);}finally{await file.close();}
 }else throw Error('Use --stdin or --file <explicit-snapshot.json>');
 return observerHealth(JSON.parse(bytes.toString('utf8')));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await diagnose(process.argv.slice(2)),null,2));}
 catch{console.error(JSON.stringify({schema:'ybh-observer-health/v1',error:'diagnostic-input-invalid',hint:'Provide an explicit valid snapshot within 2 MiB; no live environment was inspected.'}));process.exitCode=1;}
}
