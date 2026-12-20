import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mobileRuntimeCliSession} from './run-mobile-runtime-capture.mjs';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {captureRoomStudies} from './room-capture.mjs';
import {ROOM_CASES} from './room-capture-data.mjs';
export async function runRoomCaptureCli({root,cli,selectedCase,signal}){
 root=mobileCaptureRoot(root);if(!ROOM_CASES.includes(selectedCase))throw Error('Explicit room case required');const session=mobileRuntimeCliSession({root,cli,signal});
 try{const result=await captureRoomStudies({root,selectedCase,signal,cliFile:cli,cliEvidence:session.cliEvidence,ownedSession:session.ownedSession,invoke:session.invoke,closeCli:session.close});return {...result,...(session.cleanupFailed()?{cleanup:'unconfirmed',ownedSession:session.ownedSession}:{})};}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length!==6)throw Error('Explicit root/CLI/case required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli','--case'].includes(args[i])||Object.hasOwn(values,args[i])||!args[i+1])throw Error('Explicit root/CLI/case required');values[args[i]]=args[i+1];}if(!values['--root']||!values['--cli']||!values['--case'])throw Error('Explicit root/CLI/case required');const result=await runRoomCaptureCli({root:values['--root'],cli:values['--cli'],selectedCase:values['--case']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"room-capture-failed","hint":"Use node --import tsx scripts/run-room-capture.mjs --root <linked-worktree> --cli <existing-playwright-cli.js> --case <render-v1|render-v2|verify-v2>; preserve partial run files."}');process.exitCode=1;}
}
