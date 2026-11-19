import {pathToFileURL} from 'node:url';
import {ReplayError,type ReplayScope} from '../server/recorded-replay.ts';
import {readReplayRows} from '../server/recorded-replay-source.ts';
import {exportRecordedReplay,type ReplayExportFormat} from '../server/recorded-replay-export.ts';
/** Explicit local read-only DB and scope only. Writes to stdout, never a default file or endpoint. */
export function replayExportCommand(args:readonly string[]):string{
 const flags=['db','project','session','provider','from-seq','through-seq','format'],values=new Map<string,string>();
 for(let i=0;i<args.length;i+=2){const flag=args[i]?.slice(2),value=args[i+1];if(!args[i]?.startsWith('--')||!flags.includes(flag)||values.has(flag)||!value)throw new ReplayError();values.set(flag,value);}
 if(values.size!==flags.length||!['json','markdown','csv'].includes(values.get('format')!))throw new ReplayError();
 const number=(key:string)=>{const raw=values.get(key)!;if(!/^[1-9][0-9]*$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw new ReplayError();return Number(raw);};
 const scope:ReplayScope={projectId:values.get('project')!,sessionId:values.get('session')!,provider:values.get('provider') as ReplayScope['provider'],fromSeq:number('from-seq'),throughSeq:number('through-seq')};
 return exportRecordedReplay(scope,readReplayRows(values.get('db')!,scope),values.get('format') as ReplayExportFormat);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{process.stdout.write(replayExportCommand(process.argv.slice(2)));}catch{console.error(new ReplayError().message);process.exitCode=1;}}
