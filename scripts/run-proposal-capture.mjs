import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {mobileRuntimeCliSession} from './run-mobile-runtime-capture.mjs';
import {captureOfficeProposal} from './proposal-capture.mjs';
import {createProposalCliIsolation} from './proposal-cli-isolation.mjs';
export async function runProposalCapture({root,cli,signal}){root=mobileCaptureRoot(root);const runId=randomUUID(),cliIsolation=await createProposalCliIsolation({root,cli,runId}),session=mobileRuntimeCliSession({root,cli,signal,execute:cliIsolation.execute});try{return await captureOfficeProposal({root,runId,cliFile:cli,cliEvidence:session.cliEvidence,cliIsolation,signal,invoke:session.invoke,closeCli:session.close});}finally{await session.close();}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const args=process.argv.slice(2),values={};if(args.length!==4)throw Error('Explicit root and CLI required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli'].includes(args[i])||Object.hasOwn(values,args[i])||!args[i+1])throw Error('Explicit root and CLI required');values[args[i]]=args[i+1];}if(!values['--root']||!values['--cli'])throw Error('Explicit root and CLI required');const result=await runProposalCapture({root:values['--root'],cli:values['--cli']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"proposal-capture-failed","hint":"Use explicit linked checkout and existing CLI; preserve partial files"}');process.exitCode=1;}}
