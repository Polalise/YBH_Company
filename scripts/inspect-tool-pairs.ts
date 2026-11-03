import {pathToFileURL} from 'node:url';
import {ReplayError,type ReplayScope} from '../server/recorded-replay.ts';
import {readReplayRows} from '../server/recorded-replay-source.ts';
import {inspectRecordedToolPairs} from '../server/recorded-tool-pairs.ts';
export function toolPairCommand(args:readonly string[]){
 const required=['db','project','session','provider','from-seq','through-seq'],values=new Map<string,string>();for(let i=0;i<args.length;i+=2){const flag=args[i]?.slice(2),value=args[i+1];if(!args[i]?.startsWith('--')||!required.includes(flag)||values.has(flag)||!value)throw new ReplayError();values.set(flag,value);}if(values.size!==required.length)throw new ReplayError();const number=(key:string)=>{const v=values.get(key)!;if(!/^[1-9][0-9]*$/.test(v)||!Number.isSafeInteger(Number(v)))throw new ReplayError();return Number(v);};
 const scope:ReplayScope={projectId:values.get('project')!,sessionId:values.get('session')!,provider:values.get('provider') as ReplayScope['provider'],fromSeq:number('from-seq'),throughSeq:number('through-seq')};return inspectRecordedToolPairs(scope,readReplayRows(values.get('db')!,scope));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log(JSON.stringify(toolPairCommand(process.argv.slice(2)),null,2));}catch{console.error(new ReplayError().message);process.exitCode=1;}}
