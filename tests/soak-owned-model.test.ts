import {describe,test,before} from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import path from 'node:path';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {compileOwnedSoakReview,type OwnedModelReceipt} from '../scripts/compile-soak-owned-model.mjs';
const exec=promisify(execFile),hash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
describe('compiled Windows x64 ownership review is models/plan only',{skip:process.platform!=='win32'||process.arch!=='x64'},()=>{
 let root:string,receipt:OwnedModelReceipt;
 before(async()=>{({root,receipt}=await compileOwnedSoakReview({models:true}));});
 test('actual source snapshot, compiler and output identities accompany pure model evidence',async()=>{
  assert.equal(receipt.compiled,true);assert.equal(receipt.nativeRuntimeEntry,false);assert.equal(receipt.actualJobAcceptance,false);assert.equal(receipt.longAcceptance,false);assert.equal(receipt.installationOrRightsProof,false);assert.match(receipt.compilerVersion!,/^\d+\.\d+\.\d+\.\d+/);assert.equal(hash(await readFile(receipt.compilerPath)),receipt.compilerSha256);assert.equal(hash(await readFile(path.join(root,'review.cs'))),receipt.sourceSha256);assert.equal(hash(await readFile(path.join(root,'review.exe'))),receipt.outputSha256);
  assert.equal(receipt.models?.mode,'pure-models');assert((receipt.models?.cases??0)>=100);assert((receipt.models?.assertions??0)>receipt.models!.cases);assert.equal(receipt.models?.nativeJobCalls,0);assert.equal(receipt.models?.nativeProcessCreates,0);assert.equal(receipt.models?.osAdmission,false);assert.equal(receipt.models?.longAcceptance,false);
 });
 test('compiled entry exposes plan and rejects native/PID/job arguments without echoing private input',async()=>{
  const executable=path.join(root,'review.exe'),options={timeout:10000,maxBuffer:8192,windowsHide:true,env:{SystemRoot:'C:/Windows',HOME:root,USERPROFILE:root,TEMP:root,TMP:root}};const plan=JSON.parse((await exec(executable,['--plan'],options)).stdout);assert.equal(plan.nativeEntry,false);assert.equal(plan.osAdmission,false);assert.equal(plan.longAcceptance,false);
  for(const args of [['--native'],['--pid=123'],['--job=PRIVATE_MODEL_ARGUMENT_CANARY'],['--models','--native'],['--run']])await assert.rejects(exec(executable,args,options),error=>{const result=error as {code:number;stdout:string;stderr:string};assert.equal(result.code,2);assert(!result.stdout.includes('PRIVATE_MODEL_ARGUMENT_CANARY'));assert(!result.stderr.includes('PRIVATE_MODEL_ARGUMENT_CANARY'));assert.equal(JSON.parse(result.stderr).nativeEntry,false);return true;});
 });
 test('compile wrapper rejects a runtime request before creating a new stage',async()=>{
  const parent=path.resolve('output','owned-soak-model-394'),before=new Set(await readdir(parent));await assert.rejects(exec(process.execPath,[path.resolve('scripts/compile-soak-owned-model.mjs'),'--native','--pid=123'],{timeout:10000,maxBuffer:8192,windowsHide:true}),error=>{assert.equal((error as {code:number}).code,2);return true;});assert.deepEqual(new Set(await readdir(parent)),before);
 });
});
