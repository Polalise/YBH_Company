import {pathToFileURL} from 'node:url';
import {ReplayError,type ReplayScope} from '../server/recorded-replay.ts';
import {readReplayScopes} from '../server/recorded-replay-source.ts';
import {compareRecordedToolPairs,validateToolComparisonRequest} from '../server/recorded-tool-comparison.ts';
/** Two caller-selected sessions from one explicit local DB snapshot. JSON stdout only. */
export function toolComparisonCommand(args:readonly string[]){
 const flags=['db','project','first-session','first-provider','second-session','second-provider','from-seq','through-seq','from','to'],v=new Map<string,string>();
 for(let i=0;i<args.length;i+=2){const flag=args[i]?.slice(2),value=args[i+1];if(!args[i]?.startsWith('--')||!flags.includes(flag)||v.has(flag)||!value)throw new ReplayError();v.set(flag,value);}if(v.size!==flags.length)throw new ReplayError();
 const number=(key:string)=>{const raw=v.get(key)!;if(!/^[1-9][0-9]*$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw new ReplayError();return Number(raw);};
 const scopes:ReplayScope[]=['first','second'].map(side=>({projectId:v.get('project')!,sessionId:v.get(side+'-session')!,provider:v.get(side+'-provider') as ReplayScope['provider'],fromSeq:number('from-seq'),throughSeq:number('through-seq')}));
 const period={from:v.get('from')!,to:v.get('to')!};validateToolComparisonRequest(scopes,period);const report=compareRecordedToolPairs(scopes,readReplayScopes(v.get('db')!,scopes),period);return {...report,sourceSnapshot:'single-read-transaction'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{console.log(JSON.stringify(toolComparisonCommand(process.argv.slice(2)),null,2));}catch{console.error(new ReplayError().message);process.exitCode=1;}}
