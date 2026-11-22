import {readdirSync,realpathSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {nativeLocalDirectory} from '../server/native-local-file.ts';
import {readArtifactBytes,validate} from './artifact-provenance.mjs';
import {captureToStaging} from './capture-staging.mjs';
import {assetRelativePath} from './asset-stage.mjs';
import {visualSourceFingerprint} from './visual-build-source.mjs';
import {sanitizeBoardReceiptFixtureProof} from './board-receipt-proof.mjs';
const sourceRoot=realpathSync(fileURLToPath(new URL('..',import.meta.url))),sha=b=>createHash('sha256').update(b).digest('hex');
const check=v=>{if(!v)throw Error('Board proof derivation refused');},uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const decoder=new TextDecoder('utf-8',{fatal:true});
async function original(root,id,source){
 check(uuid(id)&&typeof source==='string'&&/^[a-f0-9]{40}$/.test(source));const base='output/capture-staging/run-'+id,selected=[];
 const read=(relative,max=2*1024*1024)=>{assetRelativePath(relative);const bytes=readArtifactBytes(root,relative,max);selected.push({relative,sha256:sha(bytes),bytes:bytes.length});return bytes;};
 const json=leaf=>JSON.parse(decoder.decode(read(base+'/'+leaf)));
 const sidecar=json('capture.provenance.json');check(sidecar.kind==='execution-record'&&sidecar.assurance==='file-integrity-only'&&sidecar.execution?.runId===id&&sidecar.execution?.reportedResult==='passed'&&Array.isArray(sidecar.files)&&sidecar.files.length<=128);
 for(const f of sidecar.files){assetRelativePath(f.path);check(f.path.startsWith(base+'/inputs/')||f.path.startsWith(base+'/outputs/')||[base+'/request.json',base+'/capture-report.json'].includes(f.path));}
 let remaining=320*1024*1024;validate(sidecar,root,new Set(),(r,file)=>{const bytes=readArtifactBytes(r,file,Math.min(16*1024*1024,remaining));remaining-=bytes.length;return bytes;});
 const request=json('request.json'),capture=json('capture-report.json'),trace=json('outputs/source-trace.json'),report=json('outputs/board-receipt-report.json');
 check(request.runId===id&&request.reported?.fixtureId==='board-receipt-'+id&&request.reported.synthetic===true&&request.reported.sourceCommit===source&&capture.runId===id&&capture.captureStatus==='completed'&&capture.startedAt===sidecar.execution.startedAt&&capture.finishedAt===sidecar.execution.endedAt&&trace.source?.sourceCommit===source&&trace.source.sourceClean===true&&trace.endMatched===true&&report.runId===id&&report.stateProof===true&&report.caseCount===18);
 // A sidecar cannot contain its own hash; the new derivation archives that FD's bytes separately.
 for(const f of selected.filter(f=>f.relative!==base+'/capture.provenance.json'))check(sidecar.files.some(s=>s.path===f.relative&&s.sha256===f.sha256));
 const state=base+'/fixture-state';await nativeLocalDirectory(path.join(root,state));const folders=readdirSync(path.join(root,state));check(folders.length===1&&/^office-board-create-retry-[A-Za-z0-9_-]{6}$/.test(folders[0]));const relative=state+'/'+folders[0];await nativeLocalDirectory(path.join(root,relative));
 check(readdirSync(path.join(root,relative)).filter(f=>/^case-[0-9]+\.json$/.test(f)).length===18);
 const rows=Array.from({length:18},(_,i)=>JSON.parse(decoder.decode(read(relative+'/case-'+(i+1)+'.json',256*1024))));
 const proof=sanitizeBoardReceiptFixtureProof(rows,id),ui=report.reports?.flatMap(r=>r.results);check(Array.isArray(ui)&&ui.length===18&&proof.cases.every((c,i)=>ui[i]?.mobile===c.mobile&&ui[i].mode===c.mode&&ui[i].tasks===c.taskCount&&JSON.stringify(ui[i].revisions)===JSON.stringify(c.requests.map(q=>q.requestRevision))));
 return {selected,proof,originalRecordId:sidecar.recordId,originalTimes:{startedAt:capture.startedAt,finishedAt:capture.finishedAt}};
}
/** A new post-read receipt. It cannot attest that raw records were unchanged since the original UI run. */
export async function deriveBoardReceiptProof({root,originalRunId,originalSource,runId=randomUUID()}){
 check(uuid(runId));root=realpathSync(root);const before=visualSourceFingerprint(sourceRoot);check(before.sourceClean);const data=await original(root,originalRunId,originalSource),observedAt=new Date().toISOString();
 const sources=['scripts/record-board-receipt-proof.mjs','scripts/board-receipt-proof.mjs','scripts/capture-staging.mjs','scripts/artifact-provenance.mjs','scripts/visual-build-source.mjs','scripts/asset-stage.mjs','server/native-local-file.ts'];
 // Production uses this module's exact worktree. Unit fixtures copy only these selected sources.
 const inputs=[...data.selected.map(f=>f.relative),...sources];check(inputs.length<=64);
 return captureToStaging(root,{fixtureId:'board-proof-derivation-'+runId,synthetic:true,sourceCommit:before.sourceCommit,invocation:['node','--import','tsx','scripts/record-board-receipt-proof.mjs','--root','current-worktree','--run',originalRunId,'--source',originalSource],browser:{name:'none',version:'not-executed'},viewport:{width:1,height:1,deviceScaleFactor:1},inputs},async api=>{
  const after=await original(root,originalRunId,originalSource);check(JSON.stringify(after)===JSON.stringify(data));const end=visualSourceFingerprint(sourceRoot);check(end.sourceClean&&end.sourceCommit===before.sourceCommit&&end.inputDigest===before.inputDigest);
  api.writeOutput('fixture-proof.json',Buffer.from(JSON.stringify({...data.proof,derivation:{runId,observedAt,originalRunId,originalSource,originalRecordId:data.originalRecordId,originalTimes:data.originalTimes,source:before,inputs:data.selected,uiRerun:false,browserCalls:0,modelCalls:0,scope:'Current bounded post-read bytes and consistency only; no retroactive immutability, original-time or source authentication'}},null,2)));
  return true;
 },{runId});
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const a=process.argv.slice(2);check(a.length===6&&a[0]==='--root'&&a[2]==='--run'&&a[4]==='--source'&&realpathSync(a[1])===sourceRoot);console.log(JSON.stringify(await deriveBoardReceiptProof({root:sourceRoot,originalRunId:a[3],originalSource:a[5]})));}catch{console.error('{"error":"board-proof-derivation-refused"}');process.exitCode=1;}}
