import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {inspectArtifactFile} from '../server/artifact-file-evidence.ts';
import {inspectArtifactFileDiff,parseFileDiffHunks} from '../server/artifact-file-diff.ts';
import {fileDiffLineUrl,validArtifactFileDiff} from '../shared/artifact-file-diff.ts';
import {TaskFileInspector} from '../server/task-file-evidence.ts';
import {receiveTaskFileEvidence,taskFileScope} from '../src/task-file-evidence-state.ts';
import type {OfficeConfig,OfficeBoard} from '../shared/contracts.ts';
import type {FilePullRequestEvidence} from '../shared/file-pr-evidence.ts';
const git=(root:string,...args:string[])=>execFileSync('git',['-C',root,...args],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();
async function fixture(t:any,initial='one\nPRIVATE_OLD_SOURCE\nthree\nfour\nfive\nsix\n'){
 const root=await mkdtemp(path.join(tmpdir(),'office-file-diff-')),repo=path.join(root,'repo');await mkdir(repo);git(repo,'init','--quiet');git(repo,'config','core.autocrlf','false');await writeFile(path.join(repo,'result.ts'),initial);git(repo,'add','.');git(repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','base');
 const base=git(repo,'rev-parse','HEAD'),config={workspaceRoot:root,projects:[{id:'p',root:repo,enabled:true}],observer:{}} as OfficeConfig;
 const commit=()=>{git(repo,'add','.');git(repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','head');return git(repo,'rev-parse','HEAD');};
 const inspect=()=>inspectArtifactFile(config,{projectId:'p',checkout:repo,relativePath:'result.ts'});
 const pr=(head:string):FilePullRequestEvidence=>({schema:'ybh-file-pr-evidence/v1',url:'https://github.com/fixture/project/pull/1',repository:'fixture/project',observedHead:head,observedBase:base,previous:false,checkedAt:new Date().toISOString(),headComparison:'same',headCheckTarget:'unconfirmed'});
 t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});return {root,repo,base,config,commit,inspect,pr};
}
test('selected file diff exposes only bounded positions and fixed SHA links without source or Git changes',async t=>{
 const f=await fixture(t);await writeFile(path.join(f.repo,'result.ts'),'one\nPRIVATE_NEW_SOURCE\nthree\nfour\nfive\nadded\nsix\n');const head=f.commit(),file=await f.inspect(),status=git(f.repo,'status','--porcelain'),diff=await inspectArtifactFileDiff(file,f.pr(head));assert.equal(diff.state,'ready');if(diff.state!=='ready')return;
 assert.deepEqual(diff.hunks,[{oldStart:2,oldLines:1,newStart:2,newLines:1},{oldStart:5,oldLines:0,newStart:6,newLines:1}]);assert.equal(diff.base,f.base);assert(validArtifactFileDiff(diff,file,f.pr(head)));assert.doesNotMatch(JSON.stringify(diff),/PRIVATE|one|added/);assert.equal(git(f.repo,'status','--porcelain'),status);
 assert.equal(fileDiffLineUrl('fixture/project',head,'src/a #?.ts',2,3),'https://github.com/fixture/project/blob/'+head+'/src/a%20%23%3F.ts#L2-L4');assert.equal(fileDiffLineUrl('fixture/project',head,'../x.ts',2,1),undefined);assert.equal(fileDiffLineUrl('fixture/project',head,'x.ts',0,0),undefined);
});
test('comparison uses merge base rather than later target branch bytes',async t=>{
 const f=await fixture(t);await writeFile(path.join(f.repo,'result.ts'),'feature\n');const head=f.commit();git(f.repo,'checkout','--quiet','--detach',f.base);await writeFile(path.join(f.repo,'result.ts'),'target branch unrelated change\n');const target=f.commit();git(f.repo,'checkout','--quiet','--detach',head);
 const diff=await inspectArtifactFileDiff(await f.inspect(),{...f.pr(head),observedBase:target});assert.equal(diff.state,'ready');if(diff.state==='ready'){assert.equal(diff.observedBase,target);assert.equal(diff.base,f.base);assert.equal(diff.oldLines,7);}
});
test('added file supports no prior line link and unchanged bytes return zero hunks',async t=>{
 const f=await fixture(t);git(f.repo,'mv','result.ts','other.ts');f.commit();const base=git(f.repo,'rev-parse','HEAD');await writeFile(path.join(f.repo,'result.ts'),'new\n');const head=f.commit(),file=await f.inspect(),diff=await inspectArtifactFileDiff(file,{...f.pr(head),observedBase:base});
 assert.equal(diff.state,'ready');if(diff.state==='ready'){assert.equal(diff.baseBlob,undefined);assert.equal(diff.oldLines,0);assert.deepEqual(diff.hunks,[{oldStart:0,oldLines:0,newStart:1,newLines:1}]);}
 const same=await inspectArtifactFileDiff(file,{...f.pr(head),observedBase:head});assert.equal(same.state,'ready');if(same.state==='ready')assert.deepEqual(same.hunks,[]);
});
test('dirty untracked stale different head and missing base never yield ready diff',async t=>{
 const f=await fixture(t),file=await f.inspect();for(const [changed,pr] of [[{...file,headFile:{state:'different-bytes'}},f.pr(file.head)],[{...file,headFile:{state:'not-in-head'}},f.pr(file.head)],[file,{...f.pr(file.head),previous:true}],[file,{...f.pr(file.head),observedHead:'a'.repeat(40)}],[file,{...f.pr(file.head),observedBase:undefined}] ] as any[])assert.deepEqual(await inspectArtifactFileDiff(changed,pr),{state:'unavailable',reason:'file-or-pr-unconfirmed'});
 const missing=await inspectArtifactFileDiff(file,{...f.pr(file.head),observedBase:'f'.repeat(40)});assert.equal(missing.state,'unavailable');assert.doesNotMatch(JSON.stringify(missing),/fatal|office-file-diff/);
});
test('partial and shallow history are withheld before missing object reads',async t=>{
 const f=await fixture(t),file=await f.inspect();git(f.repo,'config','remote.fixture.promisor','true');assert.deepEqual(await inspectArtifactFileDiff(file,f.pr(file.head)),{state:'unavailable',reason:'local-history-unavailable'});git(f.repo,'config','--unset','remote.fixture.promisor');await writeFile(path.join(f.repo,'.git/shallow'),file.head+'\n');assert.deepEqual(await inspectArtifactFileDiff(file,f.pr(file.head)),{state:'unavailable',reason:'local-history-unavailable'});
});
test('external diff and textconv commands never run and replace refs cannot change fixed commit bytes',async t=>{
 const f=await fixture(t);await writeFile(path.join(f.repo,'result.ts'),'new\n');const head=f.commit(),file=await f.inspect();git(f.repo,'config','diff.external','MUST_NOT_EXECUTE_PRIVATE');git(f.repo,'config','diff.fixture.textconv','MUST_NOT_EXECUTE_PRIVATE');await writeFile(path.join(f.repo,'.gitattributes'),'*.ts diff=fixture\n');
 assert.equal((await inspectArtifactFileDiff(file,f.pr(head))).state,'ready');
 git(f.repo,'replace',head,f.base);const checked=await f.inspect();assert.equal(checked.headFile.state,'same-bytes');assert.equal(checked.headFile.blob,file.headFile.blob);assert.equal((await inspectArtifactFileDiff(checked,f.pr(head))).state,'ready');assert.equal(git(f.repo,'replace','-l'),head);
});
test('oversized binary old versions and excessive hunk output remain unavailable',async t=>{
 for(const initial of ['x'.repeat(32769),Buffer.from([0,255])]){const f=await fixture(t,initial as any);await writeFile(path.join(f.repo,'result.ts'),'now text\n');const head=f.commit();assert.equal((await inspectArtifactFileDiff(await f.inspect(),f.pr(head))).state,'unavailable');}
 const f=await fixture(t,Array.from({length:120},(_,i)=>'line '+i).join('\n')+'\n');await writeFile(path.join(f.repo,'result.ts'),Array.from({length:120},(_,i)=>i%2?'line '+i:'changed '+i).join('\n')+'\n');const head=f.commit();assert.equal((await inspectArtifactFileDiff(await f.inspect(),f.pr(head))).state,'unavailable');
});
test('hunk parser refuses truncated invalid overlapping excessive and raw binary output',()=>{
 assert.deepEqual(parseFileDiffHunks('@@ -1 +1 @@ PRIVATE_FN\n-old\n+new\n',1,1),[{oldStart:1,oldLines:1,newStart:1,newLines:1}]);for(const patch of ['@@ -1 +1 @@\n-old\n','@@ -9 +9 @@\n-old\n+new\n','@@ -1 +1 @@\n-old\n+new\n@@ -1 +1 @@\n-old\n+new\n','x'.repeat(65537),'\0'])assert.throws(()=>parseFileDiffHunks(patch,3,3));
});
test('task service diff opt-in is strict, does not mutate board, and rechecks file and binding after diff',async t=>{
 const f=await fixture(t);await writeFile(path.join(f.repo,'result.ts'),'new\n');const head=f.commit();git(f.repo,'remote','add','origin','https://github.com/fixture/project.git');
 const board={revision:4,collaborations:[],tasks:[{id:'t',projectId:'p',title:'Task',revision:2,source:'manual',artifact:{id:'a',name:'Artifact',version:head},pullRequestUrl:'https://github.com/fixture/project/pull/1'}]} as unknown as OfficeBoard;
 const input={taskId:'t',taskRevision:2,boardRevision:4,checkout:f.repo,relativePath:'result.ts'},before=structuredClone(board);let calls=0;
 const options={github:{read:async()=>({state:'ready',stale:false,url:board.tasks[0].pullRequestUrl,checkedAt:new Date().toISOString(),data:{url:board.tasks[0].pullRequestUrl,repository:'fixture/project',number:1,headSha:head,baseSha:f.base}} as any)},diff:async(...args:Parameters<typeof inspectArtifactFileDiff>)=>{calls++;return inspectArtifactFileDiff(...args);}};
 const reader=new TaskFileInspector(f.config,()=>board,undefined,options);
 for(const compareDiff of [true,'true',null])await assert.rejects(reader.read({...input,compareDiff}),(e:any)=>e.status===400);assert.equal(calls,0);
 assert.equal((await reader.read({...input,comparePr:true})).diff,undefined);assert.equal(calls,0);
 const receipt=await reader.read({...input,comparePr:true,compareDiff:true});assert.equal(receipt.diff?.state,'ready');assert.equal(calls,1);assert.deepEqual(board,before);
 const scope=taskFileScope(f.root,4,board.tasks[0])!,selected={checkout:f.repo,relative:'result.ts',comparePr:true,compareDiff:true};assert.equal(receiveTaskFileEvidence(receipt,scope,selected).diff?.state,'ready');
 assert.throws(()=>receiveTaskFileEvidence(receipt,scope,{...selected,compareDiff:false}));for(const change of [{head:'f'.repeat(40)},{relativePath:'other.ts'},{base:'bad'},{newLines:9999},{hunks:[{oldStart:999,oldLines:1,newStart:1,newLines:1}]}]){const bad=structuredClone(receipt);Object.assign(bad.diff!,change);assert.throws(()=>receiveTaskFileEvidence(bad,scope,selected));}
 const race=new TaskFileInspector(f.config,()=>board,undefined,{...options,diff:async(...args)=>{const result=await inspectArtifactFileDiff(...args);await writeFile(path.join(f.repo,'result.ts'),'dirty during diff\n');return result;}});
 await assert.rejects(race.read({...input,comparePr:true,compareDiff:true}),(e:any)=>e.status===409);
});
