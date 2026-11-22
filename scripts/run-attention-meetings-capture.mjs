import 'tsx/esm';
import path from 'node:path';import {fileURLToPath} from 'node:url';import {randomUUID} from 'node:crypto';
const {mobileCaptureRoot}=await import('./mobile-runtime-capture.mjs');
const {projectFindCliSession}=await import('./run-project-quick-find-capture.mjs');
const {captureAttentionMeetings,readAttentionMeetingsResult}=await import('./attention-meetings-capture.mjs');
const {stableVisualFile}=await import('./visual-build-source.mjs');
export async function runAttentionMeetingsCaptureCli({root,cli,caseName,signal,execute}){
 if(!['attention','meetings'].includes(caseName))throw Error('Explicit capture case required');root=mobileCaptureRoot(root);const runId=randomUUID(),session=await projectFindCliSession({root,cli,runId,signal,execute});
 try{const result=await captureAttentionMeetings({root,runId,caseName,signal,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:session.close});if(result.status==='recorded'){const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+runId+'/request.json',2*1024*1024));await readAttentionMeetingsResult({root,runId,sourceCommit:request.reported.sourceCommit,caseName});}return result;}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length!==6)throw Error('Explicit root and CLI required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli','--case'].includes(args[i])||values[args[i]]||!args[i+1])throw Error('Explicit arguments required');values[args[i]]=args[i+1];}const result=await runAttentionMeetingsCaptureCli({root:values['--root'],cli:values['--cli'],caseName:values['--case']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"attention-meetings-capture-failed","hint":"Use node scripts/run-attention-meetings-capture.mjs --case attention|meetings --root <current-linked-worktree> --cli <existing-playwright-cli.js>; preserve failed staging, no unchanged retry."}');process.exitCode=1;}
}
