import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs,{mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import childProcess from 'node:child_process';
import os from 'node:os';
import {syncBuiltinESMExports} from 'node:module';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {validateNativeRequest,verifyNativeStage,executeNativeSoak,assessNativeSoakCompletion,selectNativeRootDrive,readNativeStartSample} from '../scripts/soak-native-owner.mjs';

test('native owner keeps the omitted F default and restricts explicit choices to unprotected drive letters',()=>{
  const host={systemDirectory:'E:/WinNT/System32',checkout:'F:/DevSpace/YBH_Company'};
  assert.equal(selectNativeRootDrive(undefined,host),'F');
  assert.equal(selectNativeRootDrive('d',host),'D');
  for(const value of ['','DD','D:','D:/','../D','D\n','1','Ｄ','C','c','e','F']){
    assert.throws(()=>selectNativeRootDrive(value,host),/admission refused/);
  }
  assert.throws(()=>selectNativeRootDrive(undefined,{systemDirectory:'F:/WinNT/System32'}),/admission refused/);
});

test('native owner rejects the OS system volume before writes and passes only the verified D drive to synthetic admission',{skip:process.platform!=='win32'||process.arch!=='x64'},async t=>{
  const id='2055cc62-06cf-4de9-9474-ef016ff99626',nonce='a'.repeat(64);
  const parent='D:\\YBH-Owned-Soak-503',root=path.join(parent,id),checkout='F:\\DevSpace\\YBH_Company';
  const hash=(bytes:string)=>createHash('sha256').update(bytes).digest('hex');
  const leafConfig=JSON.stringify({nonce,sessions:10})+'\n';
  const manifest={
    schema:1,id,scope:'owned-soak-503',nonce,sessions:10,durationMs:3000,longRequested:false,pins:[],
    nodeSha256:hash('frozen-node'),workerSha256:hash('frozen-worker'),
    controllerSha256:hash('frozen-controller'),leafConfigSha256:hash(leafConfig),
  };
  const files=new Map(Object.entries({
    '.owner':JSON.stringify({id,nonce}),'prepared.json':JSON.stringify(manifest),
    'node.exe':'frozen-node','leaf.mjs':'frozen-worker','controller.exe':'frozen-controller',
    'leaf.config':leafConfig,
    'native.config':['owned-soak-v1',nonce,path.join(root,'node.exe'),manifest.nodeSha256,path.join(root,'leaf.mjs'),manifest.workerSha256,'3000',manifest.controllerSha256,manifest.leafConfigSha256].join('\n')+'\n',
  }).map(([name,bytes])=>[path.join(root,name),Buffer.from(bytes)]));
  const originalFs={lstat:fs.lstat,realpath:fs.realpath,readFile:fs.readFile,writeFile:fs.writeFile,statfs:fs.statfs};
  const originalChild={execFile:childProcess.execFile,spawn:childProcess.spawn};
  const env={SystemDrive:process.env.SystemDrive,SystemRoot:process.env.SystemRoot};
  t.after(()=>{
    t.mock.restoreAll();
    Object.assign(fs,originalFs);
    Object.assign(childProcess,originalChild);
    syncBuiltinESMExports();
    for(const [key,value] of Object.entries(env)){
      if(value===undefined)delete process.env[key];
      else process.env[key]=value;
    }
  });
  const modulePaths=['E:\\WinNT\\SYSTEM32\\ntdll.dll','e:\\winnt\\System32\\KERNEL32.DLL'];
  let sharedObjects=modulePaths,hasWindowsDirectory=false;
  const diskReads:string[]=[],launches:unknown[][]=[],writes:string[]=[];
  const missing=()=>Object.assign(new Error('synthetic missing path'),{code:'ENOENT'});
  t.mock.method(process.report!,'getReport',()=>({sharedObjects}));
  t.mock.method(os,'freemem',()=>6*1024**3);
  Object.assign(fs,{
    lstat:async (file:string)=>{
      const bytes=files.get(file);
      const existsAsDirectory=[parent,root].includes(file)||hasWindowsDirectory&&file==='D:\\Windows\\System32';
      if(!bytes&&!existsAsDirectory)throw missing();
      return {isFile:()=>!!bytes,isDirectory:()=>existsAsDirectory,isSymbolicLink:()=>false,size:bytes?.length??0};
    },
    realpath:async (file:string)=>file,
    readFile:async (file:string)=>{const bytes=files.get(file);if(!bytes)throw missing();return bytes;},
    writeFile:async (file:string,data:string)=>{assert(!files.has(file));writes.push(file);files.set(file,Buffer.from(data));},
    statfs:async (volume:string)=>{diskReads.push(volume);return {bavail:volume==='C:/'?30:20,bsize:1024**3};},
  });
  const admission={schema:1,mode:'admission-only',safeToMutate:false,nativeJobCalls:0,synthetic:true};
  Object.assign(childProcess,{
    execFile:(file:string,args:string[],_options:unknown,done:(error:Error|null,result?:unknown)=>void)=>{
      assert.equal(file,'git');
      if(args[2]==='worktree')done(null,{stdout:`worktree ${checkout}\0HEAD fake\0\0`});
      else{
        assert.deepEqual(args,['-C',root,'rev-parse','--is-inside-work-tree']);
        done(Object.assign(new Error('synthetic outside Git'),{code:128}));
      }
    },
    spawn:(file:string,args:string[],options:{cwd:string;env:NodeJS.ProcessEnv})=>{
      launches.push([file,args,options.cwd,options.env.TEMP,options.env.TMP]);
      const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough()});
      child.stdin.once('data',()=>{
        files.set(path.join(root,'admission-result.json'),Buffer.from(JSON.stringify(admission)));
        setImmediate(()=>child.emit('close',0,null));
      });
      return child;
    },
  });
  syncBuiltinESMExports();
  const ownerUrl=new URL('../scripts/soak-native-owner.mjs',import.meta.url);
  ownerUrl.search='synthetic-system-drive';
  const {executeNativeSoak:execute}=await import(ownerUrl.href) as typeof import('../scripts/soak-native-owner.mjs');
  delete process.env.SystemDrive;
  delete process.env.SystemRoot;
  await assert.rejects(execute(id,{admissionOnly:true,rootDrive:'E'}),/admission refused/);
  process.env.SystemDrive='C:';
  process.env.SystemRoot='C:/Windows';
  await assert.rejects(execute(id,{admissionOnly:true,rootDrive:'e'}),/admission refused/);
  sharedObjects=[];
  await assert.rejects(execute(id,{admissionOnly:true,rootDrive:'D'}),/admission refused/);
  sharedObjects=modulePaths;
  hasWindowsDirectory=true;
  await assert.rejects(execute(id,{admissionOnly:true,rootDrive:'D'}),/admission refused/);
  assert.deepEqual([writes,diskReads,launches],[[],[],[]]);

  hasWindowsDirectory=false;
  const result=await execute(id,{admissionOnly:true,rootDrive:'d'});
  assert.equal(result.root,root);
  assert.deepEqual(result.report.admission,admission);
  assert.deepEqual(diskReads,['C:/','D:/']);
  assert.deepEqual(launches,[[path.join(root,'controller.exe'),['--admission',root,'D'],root,root,root]]);
  assert.deepEqual(writes,['execution-started.json','controller-output.jsonl','owner-result.json'].map(name=>path.join(root,name)));
  assert.equal(JSON.parse(files.get(writes[0])!.toString()).sample.rootDrive,'D');
});

test('native owner samples C and the selected volume with the original disk and RAM thresholds',async()=>{
  const GiB=1024**3,cFreeBytes=30*GiB,rootFreeBytes=20*GiB,availableRamBytes=6*GiB;
  const reads:string[]=[];
  const resources=(c:number,volume:number,ram=availableRamBytes)=>({
    free:async (root:string)=>{
      reads.push(root);
      return root==='C:/'?c:volume;
    },
    availableRam:()=>ram,
  });
  const {at:defaultAt,...legacy}=await readNativeStartSample(selectNativeRootDrive(),resources(cFreeBytes,rootFreeBytes));
  assert(Number.isFinite(Date.parse(defaultAt)));
  assert.deepEqual(legacy,{cFreeBytes,fFreeBytes:rootFreeBytes,availableRamBytes});
  assert.deepEqual(reads.splice(0),['C:/','F:/']);

  const {at,...selected}=await readNativeStartSample(selectNativeRootDrive('D'),resources(cFreeBytes,rootFreeBytes));
  assert(Number.isFinite(Date.parse(at)));
  assert.deepEqual(selected,{cFreeBytes,rootDrive:'D',rootFreeBytes,availableRamBytes});
  assert.deepEqual(reads.splice(0),['C:/','D:/']);

  await assert.rejects(readNativeStartSample('D',resources(cFreeBytes-1,rootFreeBytes)),/admission refused/);
  await assert.rejects(readNativeStartSample('D',resources(cFreeBytes,rootFreeBytes-1)),/admission refused/);
  await assert.rejects(readNativeStartSample('D',resources(cFreeBytes,rootFreeBytes,availableRamBytes-1)),/admission refused/);
  assert.deepEqual(reads,['C:/','D:/','C:/','D:/','C:/','D:/']);
});

test('native owner completion requires a final frame for this run and a normal controller exit',()=>{
  const id='2055cc62-06cf-4de9-9474-ef016ff99626';
  const prepared='{"type":"terminal-close","reason":"duration-complete"}\r\n';
  const frame={type:'terminal-final',schema:1,runId:id,finalCensusConfirmed:true,jobHandleClosed:true};
  const final=JSON.stringify(frame);
  const evidence:Parameters<typeof assessNativeSoakCompletion>[0]={
    id,output:prepared+final+'\r\n',exitCode:0,exitSignal:null,
    admissionOnly:false,watchdogFailure:false,spawnError:false,overflow:false,
    native:{hardPolicyVerified:true,childExitConfirmed:true,drained:true,closed:true,workerExitCode:0,terminalClosePrepared:true,reason:'duration-complete',durationReached:true,readyElapsedMs:28800000},
    leaf:{closed:true,cycles:5760,events:57600,frames:5760},
    manifest:{sessions:10,longRequested:true,durationMs:28800000},elapsedMs:28800000,
  };
  assert.deepEqual(assessNativeSoakCompletion(evidence),{terminalEvidenceVerified:true,completed:true,longAcceptance:true});
  const invalidTerminal: Array<[string,Partial<typeof evidence>]>=[
    ['pre-close result only',{output:prepared}],
    ['absent frame',{output:''}],
    ['truncated JSON',{output:prepared+final.slice(0,-1)+'\n'}],
    ['missing line terminator',{output:prepared+final}],
    ['missing close proof',{output:JSON.stringify({...frame,jobHandleClosed:undefined})+'\n'}],
    ['unconfirmed census',{output:JSON.stringify({...frame,finalCensusConfirmed:false})+'\n'}],
    ['mismatched run ID',{output:JSON.stringify({...frame,runId:'ea5ded88-8740-4cd5-9119-cad55ce08dbd'})+'\n'}],
    ['mismatched schema',{output:JSON.stringify({...frame,schema:2})+'\n'}],
    ['duplicate field',{output:final.replace('"schema":1','"schema":2,"schema":1')+'\n'}],
    ['duplicate frame',{output:final+'\n'+final+'\n'}],
    ['followed by another record',{output:final+'\n'+prepared}],
    ['abnormal exit before any failure marker',{exitCode:77,output:prepared}],
    ['nonzero exit despite final frame',{exitCode:77}],
    ['signal exit despite final frame',{exitCode:null,exitSignal:'SIGTERM'}],
    ['zero exit code accompanied by a signal',{exitSignal:'SIGTERM'}],
    ['no controller close status',{exitCode:null}],
    ['spawn failure',{spawnError:true}],
    ['overflow',{overflow:true}],
    ['admission only',{admissionOnly:true}],
  ];
  for(const [name,patch] of invalidTerminal){
    assert.deepEqual(assessNativeSoakCompletion({...evidence,...patch}),{terminalEvidenceVerified:false,completed:false,longAcceptance:false},name);
  }
  for(const patch of [{watchdogFailure:true},{aborted:true},{native:null},{leaf:null}]){
    assert.deepEqual(assessNativeSoakCompletion({...evidence,...patch}),{terminalEvidenceVerified:true,completed:false,longAcceptance:false});
  }
  assert.deepEqual(assessNativeSoakCompletion({...evidence,elapsedMs:28799999}),{terminalEvidenceVerified:true,completed:true,longAcceptance:false});
});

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
