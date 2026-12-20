import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,mkdir,readFile,open,symlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {budgetFixturePaths,budgetFixtureChildEnvironment,budgetGitEnvironment,createBudgetFixtureCheckout,verifyBudgetFixtureCheckout} from '../scripts/owned-budget-fixture.mjs';
import {createMobileRuntimeFixture} from '../scripts/mobile-runtime-probe.ts';

test('budget Git children cannot inherit repository/config redirection and default fixture drops both root canaries',()=>{
 const keys=['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_CONFIG_COUNT','GIT_CONFIG_KEY_0','GIT_CONFIG_VALUE_0'],old=keys.map(k=>process.env[k]);
 try{for(const k of keys)process.env[k]='PRIVATE_GIT_CANARY';const env=budgetGitEnvironment('owned-empty-config');for(const k of keys)assert.equal(env[k],undefined);assert.equal(env.GIT_CONFIG_NOSYSTEM,'1');assert.equal(env.GIT_CONFIG_GLOBAL,'owned-empty-config');assert.equal(env.GIT_CONFIG_SYSTEM,'owned-empty-config');assert.equal(env.GIT_NO_LAZY_FETCH,'1');assert.equal(env.GIT_TERMINAL_PROMPT,'0');assert.equal(env.GIT_ATTR_NOSYSTEM,'1');}
 finally{keys.forEach((k,i)=>{if(old[i]===undefined)delete process.env[k];else process.env[k]=old[i];});}
 const parent={office_capture_budget_root:'PRIVATE',OFFICE_CAPTURE_BUDGET_MODE:'PRIVATE',keep:'yes'};
 const plain=budgetFixtureChildEnvironment(parent);assert.equal(plain.office_capture_budget_root,undefined);assert.equal(plain.OFFICE_CAPTURE_BUDGET_ROOT,undefined);assert.equal(plain.OFFICE_CAPTURE_BUDGET_MODE,undefined);assert.equal(plain.keep,'yes');assert.equal(parent.office_capture_budget_root,'PRIVATE');
 const selected=budgetFixtureChildEnvironment(parent,'fixed-checkout');assert.equal(selected.OFFICE_CAPTURE_BUDGET_ROOT,'fixed-checkout');assert.equal(selected.OFFICE_CAPTURE_BUDGET_MODE,'synthetic-linked-v1');
});

test('fresh synthetic Git fixture passes production linked root validation and preserves its independent registration',async t=>{
 const folder=await mkdtemp(path.join(tmpdir(),'budget-repo-')),id=randomUUID(),run=path.join(folder,'run-'+id),stateRoot=path.join(run,'runtime-state');await mkdir(run);
 const selected=await createBudgetFixtureCheckout({stateRoot,id});assert.equal(selected.evidence.modelWorkers,0);assert.equal(selected.evidence.retained,true);const checked=await verifyBudgetFixtureCheckout({stateRoot,id,checkout:selected.checkout,mode:selected.mode,capture:true});
 assert.equal(checked.repository,path.join(run,'budget-fixture/repository'));assert.equal(checked.checkout,path.join(run,'budget-fixture/checkout'));assert.match(await readFile(path.join(selected.checkout,'.git'),'utf8'),/^gitdir: /);await assert.rejects(readFile(path.join(stateRoot,'.git')));
 const pointer=path.join(selected.checkout,'.git'),saved=await readFile(pointer),replace=async(bytes:Buffer|string)=>{const file=await open(pointer,'r+');try{await file.truncate(0);await file.writeFile(bytes);}finally{await file.close();}};await replace('gitdir: '+path.join(folder,'not-allowed-private')+'\n');await assert.rejects(verifyBudgetFixtureCheckout({stateRoot,id,checkout:selected.checkout,mode:selected.mode,capture:true}),/refused/);await replace(saved);
 await assert.rejects(verifyBudgetFixtureCheckout({stateRoot,id,checkout:selected.checkout,mode:selected.mode,capture:false}),/refused/);await assert.rejects(verifyBudgetFixtureCheckout({stateRoot,id:randomUUID(),checkout:selected.checkout,mode:selected.mode,capture:true}),/refused/);
 // No Store/listener or model/driver exists: only selected synthetic repository bytes were created.
 t.diagnostic(JSON.stringify({folder,synthetic:true,retained:true,gitOnly:true,browserCalls:0,modelWorkers:0}));
});

test('budget root aliases and existing fixture folders reject before any Git command or Store/listener creation',async()=>{
 const folder=await mkdtemp(path.join(tmpdir(),'budget-git-boundary-')),id=randomUUID(),run=path.join(folder,'run-'+id);await mkdir(run);const stateRoot=path.join(run,'runtime-state');let gitCalls=0;const execute=async()=>{gitCalls++;throw Error('must not run');};
 const p=budgetFixturePaths(stateRoot,id);await mkdir(p.base);await assert.rejects(createBudgetFixtureCheckout({stateRoot,id,execute}),/refused/);assert.equal(gitCalls,0);
 const alias=path.join(folder,'alias');await symlink(run,alias,process.platform==='win32'?'junction':'dir');await assert.rejects(createBudgetFixtureCheckout({stateRoot:path.join(alias,'run-'+id,'runtime-state'),id,execute}),/refused/);assert.equal(gitCalls,0);
 await assert.rejects(createMobileRuntimeFixture({executionRoot:p.checkout,executionMode:'synthetic-linked-v1'}),/Capture-only/);
 await assert.rejects(createMobileRuntimeFixture({capture:true,captureId:id,stateRoot,executionRoot:p.checkout,executionMode:'unknown'}),/Capture-only/);
 await assert.rejects(createMobileRuntimeFixture({capture:true,captureId:id,stateRoot,executionMode:'synthetic-linked-v1'}),/Capture-only/);
});
