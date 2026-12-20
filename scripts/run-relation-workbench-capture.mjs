import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {stableVisualFile} from './visual-build-source.mjs';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {createAssetLabCliSession} from './run-asset-lab-capture.mjs';
import {captureRelationWorkbench,readRelationWorkbenchResult} from './relation-workbench-capture.mjs';
/** Explicit existing CLI only; reviewed child env/config ownership is reused without modification. */
export async function runRelationWorkbenchCapture({root,cli,signal,execute}){root=mobileCaptureRoot(root);const session=await createAssetLabCliSession({root,cli,signal,execute});try{const result=await captureRelationWorkbench({root,invoke:session.invoke,closeCli:session.close,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,signal});if(result.status==='recorded'){const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+result.runId+'/request.json',2*1024*1024).toString('utf8'));result.acceptance=await readRelationWorkbenchResult({root,runId:result.runId,sourceCommit:request.reported.sourceCommit});}return result;}finally{await session.close();}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const a=process.argv.slice(2);if(a.length!==4||a[0]!=='--root'||a[2]!=='--cli')throw Error('Explicit selection required');const result=await runRelationWorkbenchCapture({root:a[1],cli:a[3]});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"relation-workbench-capture-failed"}');process.exitCode=1;}}
