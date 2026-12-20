import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {createAssetLabCliSession} from './run-asset-lab-capture.mjs';
import {captureBoardReceipt} from './board-receipt-capture.mjs';
/** Reuse the reviewed single-session environment/config/cleanup adapter without changing it. */
export async function runBoardReceiptCapture({root,cli,signal,execute}){root=mobileCaptureRoot(root);const session=await createAssetLabCliSession({root,cli,signal,execute});try{return await captureBoardReceipt({root,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,invoke:session.invoke,closeCli:session.close,signal});}finally{await session.close();}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const args=process.argv.slice(2);if(args.length!==4||args[0]!=='--root'||args[2]!=='--cli')throw Error('Explicit existing CLI required');const result=await runBoardReceiptCapture({root:args[1],cli:args[3]});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"owned-board-receipt-capture-failed"}');process.exitCode=1;}}
