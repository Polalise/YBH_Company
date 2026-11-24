import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {validateNativeRequest,verifyNativeStage,executeNativeSoak} from '../scripts/soak-native-owner.mjs';

test('native owner admits only declared short or real 8–24h durations and 10/30 sessions',()=>{
  for(const durationMs of [250,60000,28800000,86400000])for(const sessions of [10,30])assert.equal(validateNativeRequest({sessions,durationMs}).longRequested,durationMs>=28800000);
  for(const durationMs of [0,249,60001,28799999,86400001,NaN,Infinity,3000.5])assert.throws(()=>validateNativeRequest({durationMs}));
  for(const sessions of [0,1,11,29,31])assert.throws(()=>validateNativeRequest({sessions}));
});
test('native owner refuses external paths and invalid run IDs before reading or starting a controller',async()=>{
  for(const id of ['../main','C:/Windows','x','00000000-0000-0000-0000-000000000000']){await assert.rejects(verifyNativeStage(id));await assert.rejects(executeNativeSoak(id));}
});
test('frozen stage tampering is rejected without creating execution marker',async()=>{
  const id=randomUUID(),root=path.resolve('F:/YBH-Owned-Soak-503',id),nonce='a'.repeat(64),hash=(b:string)=>createHash('sha256').update(b).digest('hex');await mkdir(root,{recursive:true});
  const node='frozen-node',worker='frozen-worker',controller='frozen-controller';
  const manifest={schema:1,id,scope:'owned-soak-503',nonce,sessions:10,durationMs:3000,longRequested:false,pins:[],controllerSha256:hash(controller),nodeSha256:hash(node),workerSha256:hash(worker),leafConfigSha256:hash(JSON.stringify({nonce,sessions:10})+'\n')};
  await writeFile(path.join(root,'.owner'),JSON.stringify({id,nonce}));await writeFile(path.join(root,'prepared.json'),JSON.stringify(manifest));
  await writeFile(path.join(root,'controller.exe'),controller);await writeFile(path.join(root,'node.exe'),node);await writeFile(path.join(root,'leaf.mjs'),worker);
  await writeFile(path.join(root,'native.config'),['owned-soak-v1',nonce,path.join(root,'node.exe'),manifest.nodeSha256,path.join(root,'leaf.mjs'),manifest.workerSha256,'3000',manifest.controllerSha256,manifest.leafConfigSha256].join('\n')+'\n');
  await writeFile(path.join(root,'leaf.config'),JSON.stringify({nonce,sessions:10})+'\n');
  assert.equal((await verifyNativeStage(id)).root,root);
  await writeFile(path.join(root,'leaf.mjs'),worker+'tampered');await assert.rejects(verifyNativeStage(id));await assert.rejects(executeNativeSoak(id));assert(!(await readdir(root)).includes('execution-started.json'));
  // Restore bytes but change duration in the native command file: hash checks alone are insufficient.
  await writeFile(path.join(root,'leaf.mjs'),worker);await writeFile(path.join(root,'native.config'),(await readFile(path.join(root,'native.config'),'utf8')).replace('\n3000\n','\n86400000\n'));
  await assert.rejects(verifyNativeStage(id));await assert.rejects(executeNativeSoak(id));assert(!(await readdir(root)).includes('execution-started.json'));
});
