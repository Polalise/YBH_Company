import {pathToFileURL} from 'node:url';
import {recordedReplay,ReplayError,REPLAY_RECORD_LIMIT,type ReplayScope} from '../server/recorded-replay.ts';
import {readReplayRows} from '../server/recorded-replay-source.ts';
export function replayCommand(args:readonly string[]){
 const required=['db','project','session','provider','from-seq','through-seq','position'],values=new Map<string,string>();
 for(let i=0;i<args.length;i+=2){const flag=args[i]?.slice(2),value=args[i+1];if(!args[i]?.startsWith('--')||!required.includes(flag)||values.has(flag)||!value)throw new ReplayError();values.set(flag,value);}
 if(values.size!==required.length)throw new ReplayError();const number=(key:string)=>{const value=values.get(key)!;if(!/^(0|[1-9][0-9]*)$/.test(value))throw new ReplayError();const n=Number(value);if(!Number.isSafeInteger(n))throw new ReplayError();return n;};
 const scope:ReplayScope={projectId:values.get('project')!,sessionId:values.get('session')!,provider:values.get('provider') as ReplayScope['provider'],fromSeq:number('from-seq'),throughSeq:number('through-seq')};
 const position=number('position');if(position>REPLAY_RECORD_LIMIT)throw new ReplayError();return recordedReplay(scope,readReplayRows(values.get('db')!,scope),position);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log(JSON.stringify(replayCommand(process.argv.slice(2)),null,2));}catch{console.error(new ReplayError().message);process.exitCode=1;}}
