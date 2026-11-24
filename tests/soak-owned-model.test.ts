import {describe,test,before} from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import path from 'node:path';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {compileOwnedSoakReview,type OwnedModelReceipt} from '../scripts/compile-soak-owned-model.mjs';
const exec=promisify(execFile),hash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
describe('compiled Windows x64 compile wrapper does not execute the native runtime',{skip:process.platform!=='win32'||process.arch!=='x64'},()=>{
 let root:string,receipt:OwnedModelReceipt;
 before(async()=>{({root,receipt}=await compileOwnedSoakReview({models:true}));});
 test('actual source snapshot, compiler and output identities accompany pure model evidence',async()=>{
  assert.equal(receipt.compiled,true);assert.equal(receipt.nativeRuntimeEntry,true);assert.equal(receipt.actualJobAcceptance,false);assert.equal(receipt.longAcceptance,false);assert.equal(receipt.installationOrRightsProof,false);assert.match(receipt.compilerVersion!,/^\d+\.\d+\.\d+\.\d+/);assert.equal(hash(await readFile(receipt.compilerPath)),receipt.compilerSha256);assert.equal(hash(await readFile(path.join(root,'review.cs'))),receipt.sourceSha256);assert.equal(hash(await readFile(path.join(root,'review.exe'))),receipt.outputSha256);
  assert.equal(receipt.models?.mode,'pure-models');assert((receipt.models?.cases??0)>=100);assert((receipt.models?.assertions??0)>receipt.models!.cases);assert.equal(receipt.models?.nativeJobCalls,0);assert.equal(receipt.models?.nativeProcessCreates,0);assert.equal(receipt.models?.osAdmission,false);assert.equal(receipt.models?.longAcceptance,false);
 });
 test('compiled entry exposes plan and rejects native/PID/job arguments without echoing private input',async()=>{
  const executable=path.join(root,'review.exe'),options={timeout:10000,maxBuffer:8192,windowsHide:true,env:{SystemRoot:'C:/Windows',HOME:root,USERPROFILE:root,TEMP:String(receipt.temporaryDirectory),TMP:String(receipt.temporaryDirectory)}};const plan=JSON.parse((await exec(executable,['--plan'],options)).stdout);assert.equal(plan.nativeEntry,true);assert.equal(plan.osAdmission,false);assert.equal(plan.longAcceptance,false);
  for(const args of [['--native'],['--pid=123'],['--job=PRIVATE_MODEL_ARGUMENT_CANARY'],['--models','--native'],['--run']])await assert.rejects(exec(executable,args,options),error=>{const result=error as {code:number;stdout:string;stderr:string};assert.equal(result.code,2);assert(!result.stdout.includes('PRIVATE_MODEL_ARGUMENT_CANARY'));assert(!result.stderr.includes('PRIVATE_MODEL_ARGUMENT_CANARY'));assert.equal(JSON.parse(result.stderr).nativeEntry,true);return true;});
 });
 test('compile wrapper rejects a runtime request before creating a new stage',async()=>{
  const parent=path.resolve('output','owned-soak-model-394'),before=new Set(await readdir(parent));await assert.rejects(exec(process.execPath,[path.resolve('scripts/compile-soak-owned-model.mjs'),'--native','--pid=123'],{timeout:10000,maxBuffer:8192,windowsHide:true}),error=>{assert.equal((error as {code:number}).code,2);return true;});assert.deepEqual(new Set(await readdir(parent)),before);
 });
 test('frozen runtime refuses malformed and long configs before owner or native admission',async()=>{
  const directory=path.join(root,'invalid-frozen-config');await mkdir(directory);const executable=path.join(root,'review.exe');
  for(const config of ['invalid\n','owned-soak-v1\n'+'a'.repeat(64)+'\nmissing.exe\n'+'0'.repeat(64)+'\nmissing.mjs\n'+'0'.repeat(64)+'\n28800000\n'+'0'.repeat(64)+'\n'+'0'.repeat(64)+'\n']){
   await writeFile(path.join(directory,'native.config'),config);await assert.rejects(exec(executable,['--admission',directory],{timeout:2000,maxBuffer:8192,windowsHide:true}),error=>{assert.equal((error as {code:number}).code,3);assert.equal((error as {stdout:string}).stdout,'');return true;});
  }
  assert.deepEqual(await readdir(directory),['native.config']);
 });
 test('direct native Job entry cannot bypass original caller provenance gate',async()=>{
  await assert.rejects(exec(path.join(root,'review.exe'),['--run','DO_NOT_OPEN_PRIVATE_CANARY'],{timeout:2000,maxBuffer:8192,windowsHide:true}),error=>{const result=error as {code:number;stdout:string;stderr:string};assert.equal(result.code,2);assert.equal(result.stdout,'');const parsed=JSON.parse(result.stderr);assert.equal(parsed.reason,'caller-provenance-unverified');assert.equal(parsed.nativeJobCalls,0);assert.equal(parsed.nativeProcessCreates,0);assert(!result.stderr.includes('PRIVATE_CANARY'));return true;});
 });
});
