import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {mobileCaptureRoot} from './mobile-runtime-capture.mjs';
import {projectFindCliSession} from './run-project-quick-find-capture.mjs';
import {captureMobileResume,readMobileResumeResult} from './mobile-resume-capture.mjs';
import {stableVisualFile} from './visual-build-source.mjs';
import {captureLightLifecycle,observeLifecycleHttp} from './light-lifecycle-capture.mjs';
export async function lifecycleFixtureChild({channel=process,environment=process.env,loadFactory=async()=>(await import('./mobile-runtime-probe.ts')).createMobileRuntimeFixture}={}){
 const nonce=environment.LIFECYCLE_OWNER,id=environment.LIFECYCLE_ID;if(!channel.send||!/^[a-f0-9]{64}$/.test(nonce||'')||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id||''))throw Error('Owned lifecycle IPC required');
 let fixture,httpObserver,ownerLost=!channel.connected,finishing;
 const finish=()=>{if(!fixture)return Promise.resolve();return finishing??=(async()=>{let closed=false;try{await fixture.close();closed=true;}catch{}const http=httpObserver?.close();channel.exitCode=closed?0:1;if(channel.connected)await new Promise(resolve=>{try{channel.send({type:'lifecycle-fixture-closed',nonce,id,closed,http},()=>{if(channel.connected)channel.disconnect();resolve();});}catch{if(channel.connected)channel.disconnect();resolve();}});})();};
 const lost=()=>{ownerLost=true;void finish();};channel.on('message',value=>{if(value?.type==='stop'&&value.nonce===nonce)lost();});channel.once('disconnect',lost);channel.once('SIGTERM',lost);channel.once('SIGINT',lost);
 if(ownerLost)return;
 try{const create=await loadFactory();if(ownerLost||!channel.connected){if(channel.connected)channel.disconnect();return;}fixture=await create({port:0,distRoot:environment.LIFECYCLE_DIST,stateRoot:environment.LIFECYCLE_STATE,capture:true,captureId:id});httpObserver=observeLifecycleHttp({port:fixture.port});}catch{channel.exitCode=1;if(channel.connected)channel.disconnect();throw Error('Owned lifecycle fixture startup failed');}
 if(ownerLost||!channel.connected){await finish();return;}
 try{await new Promise((resolve,reject)=>{try{channel.send({type:'lifecycle-fixture-ready',nonce,id,base:fixture.base,token:fixture.capture.token},error=>error?reject(error):resolve());}catch{reject(Error('Ready delivery failed'));}});}catch{ownerLost=true;await finish();throw Error('Owned lifecycle ready delivery failed');}
 if(ownerLost||!channel.connected)await finish();
}
export async function runLightLifecycleCaptureCli({root,cli,caseName='cache',signal,execute}){
 if(!['cache','resume'].includes(caseName))throw Error('Explicit lifecycle case required');root=mobileCaptureRoot(root);const runId=randomUUID(),session=await projectFindCliSession({root,cli,runId,signal,execute});try{const result=await (caseName==='resume'?captureMobileResume:captureLightLifecycle)({root,runId,signal,ownedSession:session.ownedSession,cliEvidence:session.cliEvidence,configEvidence:session.configEvidence,invoke:session.invoke,closeCli:session.close});if(caseName==='resume'&&result.status==='recorded'){const request=JSON.parse(stableVisualFile(root,'output/capture-staging/run-'+runId+'/request.json',2*1024*1024));readMobileResumeResult({root,runId,sourceCommit:request.reported.sourceCommit});}return result;}finally{await session.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length===3&&process.argv[2]==='--fixture-child')await lifecycleFixtureChild();else{const args=process.argv.slice(2),values={};if(![4,6].includes(args.length))throw Error('Explicit root and CLI required');for(let i=0;i<args.length;i+=2){if(!['--root','--cli','--case'].includes(args[i])||values[args[i]]||!args[i+1])throw Error('Explicit arguments required');values[args[i]]=args[i+1];}if(!values['--root']||!values['--cli']||values['--case']!==undefined&&values['--case']!=='resume')throw Error('Explicit arguments required');const result=await runLightLifecycleCaptureCli({root:values['--root'],cli:values['--cli'],caseName:values['--case']??'cache'});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}}catch{console.error('{"error":"light-lifecycle-capture-failed","hint":"Use node --import tsx scripts/run-light-lifecycle-capture.mjs --root <current-linked-worktree> --cli <existing-playwright-cli.js>; preserve staging and do not retry unknown resources."}');process.exitCode=1;}
}
