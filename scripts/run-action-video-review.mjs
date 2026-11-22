import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {createAssetLabCliSession} from './run-asset-lab-capture.mjs';
import {captureActionVideoReview} from './action-video-review.mjs';
/** Explicit existing CLI only; reviewed child env/config ownership is reused without modification. */
export async function runActionVideoReview({root,cli,signal,execute}){root=mobileCaptureRoot(root);const session=await createAssetLabCliSession({root,cli,signal,execute});try{return await captureActionVideoReview({root,invoke:session.invoke,closeCli:session.close,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,signal});}finally{await session.close();}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const a=process.argv.slice(2);if(a.length!==4||a[0]!=='--root'||a[2]!=='--cli')throw Error('Explicit selection required');const result=await runActionVideoReview({root:a[1],cli:a[3]});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"action-video-review-failed"}');process.exitCode=1;}}
