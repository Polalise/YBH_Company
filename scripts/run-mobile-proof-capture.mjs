import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {captureMobileProof} from './mobile-proof-capture.mjs';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {mobileRuntimeCliSession} from './run-mobile-runtime-capture.mjs';
export async function runMobileProofCaptureCli({root,cli,signal,execute}){
 root=mobileCaptureRoot(root);const session=mobileRuntimeCliSession({root,cli,signal,...(execute?{execute}:{})});
 try{return await captureMobileProof({root,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,invoke:session.invoke,closeCli:session.close,signal});}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2);if(args.length!==4||args[0]!=='--root'||args[2]!=='--cli')throw Error('Explicit root and existing CLI required');const result=await runMobileProofCaptureCli({root:args[1],cli:args[3]});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('Owned mobile proof capture failed');process.exitCode=1;}
}
