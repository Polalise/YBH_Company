import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,realpath,access,utimes} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir,devNull} from 'node:os';
import {execFileSync} from 'node:child_process';
import {assertLayoutApplyWorkspace,layoutHash} from '../scripts/apply-room-layout.ts';
const source='src/office/room-designs.json',contents='[{"id":"synthetic-only"}]\n';
const fixtureGit=(root:string,args:string[])=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:5000,windowsHide:true,env:{...Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.toUpperCase().startsWith('GIT_'))),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':devNull,GIT_TERMINAL_PROMPT:'0'}}).trim();
async function fixture(){
 const root=await realpath(await mkdtemp(path.join(tmpdir(),'office-apply-safety-'))),primary=path.join(root,'primary'),linked=path.join(root,'linked');await mkdir(primary);
 fixtureGit(primary,['init','-b','codex/primary']);fixtureGit(primary,['config','core.autocrlf','false']);await mkdir(path.join(primary,'src','office'),{recursive:true});await writeFile(path.join(primary,source),contents);fixtureGit(primary,['add','--',source]);fixtureGit(primary,['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','synthetic layout']);fixtureGit(primary,['worktree','add','-b','codex/fixture',linked]);
 return {root,primary,linked:await realpath(linked)};
}
test('a feature branch in the primary checkout is never an apply target',async t=>{
 const f=await fixture();t.diagnostic(JSON.stringify({fixture:f.root,preserved:true}));
 await assert.rejects(()=>assertLayoutApplyWorkspace(f.primary),/primary checkout/);assert.equal(await readFile(path.join(f.primary,source),'utf8'),contents);
 const accepted=await assertLayoutApplyWorkspace(f.linked);assert.equal(accepted.branch,'codex/fixture');assert.equal(accepted.sourceHash,layoutHash(JSON.parse(contents)));
});
test('inherited Git redirection and config injection cannot select another repository or branch',async()=>{
 const f=await fixture(),poison={GIT_DIR:path.join(f.primary,'.git'),GIT_WORK_TREE:f.primary,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'core.bare',GIT_CONFIG_VALUE_0:'true'},before=new Map(Object.keys(poison).map(key=>[key,process.env[key]]));
 try{Object.assign(process.env,poison);const accepted=await assertLayoutApplyWorkspace(f.linked);assert.equal(accepted.branch,'codex/fixture');assert.equal(accepted.root,f.linked);}
 finally{for(const [key,value]of before)if(value===undefined)delete process.env[key];else process.env[key]=value;}
});
test('a forged gitfile pointing at a real repository is not a registered linked worktree',async()=>{
 const f=await fixture(),fake=path.join(f.root,'not-registered');await mkdir(path.join(fake,'src','office'),{recursive:true});await writeFile(path.join(fake,'.git'),'gitdir: '+path.join(f.primary,'.git')+'\n');await writeFile(path.join(fake,source),contents);
 await assert.rejects(()=>assertLayoutApplyWorkspace(fake),/not a registered linked worktree/);assert.equal(await readFile(path.join(fake,source),'utf8'),contents);
});
test('source comparison preserves non-EOL edits and never invokes configured clean filters',async()=>{
 const f=await fixture(),sentinel=path.join(f.root,'filter-ran'),previous=process.env.U010_SENTINEL;
 fixtureGit(f.primary,['config','filter.apply-guard-trap.clean','node -e "require(\'fs\').writeFileSync(process.env.U010_SENTINEL,\'ran\')"']);await writeFile(path.join(f.linked,'.gitattributes'),source+' filter=apply-guard-trap\n');process.env.U010_SENTINEL=sentinel;
 try{
  await writeFile(path.join(f.linked,source),contents.replaceAll('\n','\r\n'));const future=new Date(Date.now()+2000);await utimes(path.join(f.linked,source),future,future);
  await assertLayoutApplyWorkspace(f.linked);await assert.rejects(()=>access(sentinel));
  const edited='[ {"id":"synthetic-only"} ]\n';await writeFile(path.join(f.linked,source),edited);await assert.rejects(()=>assertLayoutApplyWorkspace(f.linked),/preserve existing/);assert.equal(await readFile(path.join(f.linked,source),'utf8'),edited);await assert.rejects(()=>access(sentinel));
 }finally{if(previous===undefined)delete process.env.U010_SENTINEL;else process.env.U010_SENTINEL=previous;}
});
test('partial/promisor repositories are refused before committed object reads on older Git',async()=>{
 const f=await fixture();fixtureGit(f.primary,['config','remote.fixture.promisor','true']);await assert.rejects(()=>assertLayoutApplyWorkspace(f.linked),/Partial\/promisor/);assert.equal(await readFile(path.join(f.linked,source),'utf8'),contents);
});
