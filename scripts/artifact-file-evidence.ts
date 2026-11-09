import path from 'node:path';
import {open} from 'node:fs/promises';
import type {OfficeConfig} from '../shared/contracts.ts';
import {inspectArtifactFile} from '../server/artifact-file-evidence.ts';
// Explicit local-only CLI. It creates no HTTP surface, state, watcher, provider call or Git mutation.
const args=process.argv.slice(2),allowed=new Set(['--project','--checkout','--file','--version']),options=new Map<string,string>();
try{
 if(args.length%2)throw Error();for(let i=0;i<args.length;i+=2){if(!allowed.has(args[i])||options.has(args[i])||!args[i+1])throw Error();options.set(args[i],args[i+1]);}
 if(!['--project','--checkout','--file'].every(key=>options.has(key)))throw Error();
 const file=await open(path.resolve('config/projects.json'),'r');let config:OfficeConfig;
 try{const stat=await file.stat();if(!stat.isFile()||stat.size>131072)throw Error();const buffer=Buffer.alloc(131073),{bytesRead}=await file.read(buffer,0,buffer.length,0);if(bytesRead>131072)throw Error();config=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,bytesRead)));}finally{await file.close();}
 const receipt=await inspectArtifactFile(config,{projectId:options.get('--project'),checkout:options.get('--checkout'),relativePath:options.get('--file'),version:options.get('--version')});
 console.log(JSON.stringify(receipt,null,2));
}catch{console.error('명시적 로컬 파일 확인: --project <등록 ID> --checkout <절대 경로> --file <상대 파일> [--version <전체 commit SHA>]. 경로·권한·Git 상태 또는 파일 허용 범위를 확인해 주세요.');process.exitCode=1;}
