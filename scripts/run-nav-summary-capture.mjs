// Bootstrap before dynamic imports so bare Node and --import tsx share the same TS loader.
import 'tsx/esm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
const {mobileCaptureRoot}=await import('./mobile-runtime-capture.mjs');
const {projectFindCliSession}=await import('./run-project-quick-find-capture.mjs');
const {captureNavSummary,readNavSummaryResult,NAV_SUMMARY_SUPPORTED_CASES}=await import('./nav-summary-capture.mjs');
const {TASK_FIND_CASE,captureTaskFind,readTaskFindResult}=await import('./task-find-capture.mjs');
const {stableVisualFile}=await import('./visual-build-source.mjs');
export async function runNavSummaryCaptureCli({root,cli,caseName,signal,execute}){
 if(!NAV_SUMMARY_SUPPORTED_CASES.includes(caseName)&&caseName!==TASK_FIND_CASE)throw Error('Explicit navigation-summary case required');root=mobileCaptureRoot(root);const runId=randomUUID(),session=await projectFindCliSession({root,cli,runId,signal,execute});
 try{const task=caseName===TASK_FIND_CASE,result=await (task?captureTaskFind:captureNavSummary)({root,caseName,runId,signal,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:session.close});if(result.status==='recorded'){const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+runId+'/request.json',2*1024*1024));await (task?readTaskFindResult:readNavSummaryResult)({root,runId,sourceCommit:request.reported.sourceCommit,caseName});}return result;}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length!==6)throw Error('Explicit root, CLI and case required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli','--case'].includes(args[i])||values[args[i]]||!args[i+1])throw Error('Explicit arguments required');values[args[i]]=args[i+1];}const result=await runNavSummaryCaptureCli({root:values['--root'],cli:values['--cli'],caseName:values['--case']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"nav-summary-capture-failed","hint":"Use node scripts/run-nav-summary-capture.mjs --case action-search|tool-summary|session-quick-find|task-quick-find --root <current-linked-worktree> --cli <existing-playwright-cli.js>; preserve failed staging."}');process.exitCode=1;}
}
