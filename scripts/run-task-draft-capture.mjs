import 'tsx/esm';
import path from 'node:path';import {fileURLToPath} from 'node:url';import {randomUUID} from 'node:crypto';
const {mobileCaptureRoot}=await import('./mobile-runtime-capture.mjs');
const {projectFindCliSession}=await import('./run-project-quick-find-capture.mjs');
const {captureTaskDraft,readTaskDraftResult}=await import('./task-draft-capture.mjs');
const {stableVisualFile}=await import('./visual-build-source.mjs');
export async function runTaskDraftCaptureCli({root,cli,signal,execute}){
 root=mobileCaptureRoot(root);const runId=randomUUID(),session=await projectFindCliSession({root,cli,runId,signal,execute});
 try{const result=await captureTaskDraft({root,runId,signal,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:session.close});if(result.status==='recorded'){const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+runId+'/request.json',2*1024*1024));await readTaskDraftResult({root,runId,sourceCommit:request.reported.sourceCommit});}return result;}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length!==4)throw Error('Explicit root and CLI required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli'].includes(args[i])||values[args[i]]||!args[i+1])throw Error('Explicit arguments required');values[args[i]]=args[i+1];}const result=await runTaskDraftCaptureCli({root:values['--root'],cli:values['--cli']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"task-draft-capture-failed","hint":"Use node scripts/run-task-draft-capture.mjs --root <current-linked-worktree> --cli <existing-playwright-cli.js>; preserve failed staging, no unchanged retry."}');process.exitCode=1;}
}
