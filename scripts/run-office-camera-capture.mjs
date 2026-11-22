import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {projectFindCliSession} from './run-project-quick-find-capture.mjs';
import {captureOfficeCamera} from './office-camera-capture.mjs';
export async function runOfficeCameraCaptureCli({root,cli,signal,execute}){
 root=mobileCaptureRoot(root);const runId=randomUUID(),session=await projectFindCliSession({root,cli,runId,signal,execute});
 try{return await captureOfficeCamera({root,runId,signal,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:session.close});}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2),values={};if(args.length!==4)throw Error('Explicit root and CLI required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli'].includes(args[i])||values[args[i]]||!args[i+1])throw Error('Explicit arguments required');values[args[i]]=args[i+1];}if(!values['--root']||!values['--cli'])throw Error('Explicit arguments required');const result=await runOfficeCameraCaptureCli({root:values['--root'],cli:values['--cli']});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch{console.error('{"error":"office-camera-capture-failed","hint":"Use node --import tsx scripts/run-office-camera-capture.mjs --root <current-linked-worktree> --cli <existing-playwright-cli.js>; preserve staging and do not retry unknown resources."}');process.exitCode=1;}
}
