import test from 'node:test';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

test('pure plan retains historical source and delegates only existing explicit entries',async()=>{
 const {designToolchainPlan,LEGACY_DESIGN_CHECK}=await import('../scripts/check-design-toolchain.mjs');
 const plan=designToolchainPlan();assert.deepEqual(plan,designToolchainPlan(['--plan']));assert.equal(plan.status,'plan-only');assert.equal(plan.execution,'not-run');assert(Object.values(plan.activity).every(n=>n===0));assert.equal(plan.unavailableInThisEntry.length,6);assert(plan.unavailableInThisEntry.every(t=>t.execution==='not-run'&&t.currentAvailability==='unverified'&&!t.activeExecutionSupported));
 assert.deepEqual([plan.historical.reportedChecks,plan.historical.reportedPasses,plan.historical.reportedFailures,plan.historical.includesExistenceChecks],[11,9,2,3]);
 for(const args of [['--execute'],['--plan','--execute'],['krita'],['--case','sharp'],['--root','PRIVATE_CANARY'],['--plan','--plan']])assert.throws(()=>designToolchainPlan(args));
 const bytes=await fsp.readFile(LEGACY_DESIGN_CHECK.path),original=execFileSync('git',['show',LEGACY_DESIGN_CHECK.commit+':scripts/check-design-toolchain.mjs'],{maxBuffer:128*1024,windowsHide:true});assert(bytes.equals(original));assert.equal(bytes.length,LEGACY_DESIGN_CHECK.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),LEGACY_DESIGN_CHECK.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex'),LEGACY_DESIGN_CHECK.blob);
 const source=await fsp.readFile('scripts/check-design-toolchain.mjs','utf8');assert(!/from ['"](?:sharp|@playwright|node:fs|node:child_process)/.test(source));assert(!/\bimport\s*\(/.test(source));
});

test('actual Node import and CLI modes perform zero application IO/native work under canaries',async()=>{
 const owned=await fsp.mkdtemp(path.join(os.tmpdir(),'toolchain-plan-455-')),work=path.join(owned,'work'),receipt=path.join(owned,'fake-tools');await fsp.mkdir(work);await fsp.mkdir(receipt);await fsp.writeFile(path.join(work,'sentinel'),'unchanged');for(const tool of ['krita','tiled','blender'])await fsp.writeFile(path.join(receipt,tool+'.json'),'{"executable":"PRIVATE_EXECUTION_CANARY"}');
 const entry=path.resolve('scripts/check-design-toolchain.mjs'),url=pathToFileURL(entry).href,negative=path.join(owned,'negative-application.mjs');await fsp.writeFile(negative,"import fs from 'node:fs';fs.readFileSync(process.env.YBH_DESIGN_TOOLS+'/krita.json');");
 // Node itself loads entry/built-ins. These canaries cover application-requested IO after setup.
 const preload=path.join(owned,'deny-application-work.mjs');await fsp.writeFile(preload,`import fs from 'node:fs';import fsp from 'node:fs/promises';import cp from 'node:child_process';import{syncBuiltinESMExports}from'node:module';const deny=()=>{throw Error('APPLICATION_IO_CANARY');};for(const o of [fs,fsp])for(const k of ['access','accessSync','readFile','readFileSync','readdir','readdirSync','stat','statSync','mkdir','mkdirSync','mkdtemp','mkdtempSync','writeFile','writeFileSync','open','openSync'])if(typeof o[k]==='function'){const original=o[k].bind(o);o[k]=(...args)=>{const file=String(args[0]);if(['readFileSync','openSync'].includes(k)&&[${JSON.stringify(entry)},${JSON.stringify(url)},${JSON.stringify(negative)},${JSON.stringify(pathToFileURL(negative).href)}].includes(file)&&new Error().stack.includes('at getSourceSync (node:internal/modules/esm/load:'))return original(...args);return deny();};}for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync','fork'])cp[k]=deny;syncBuiltinESMExports();`);
 const env={...process.env,YBH_DESIGN_TOOLS:receipt,TEMP:owned,TMP:owned},options={cwd:work,env,encoding:'utf8' as const,timeout:10000,maxBuffer:32768};
 const imported=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,'--input-type=module','-e',`const before=JSON.stringify(process.env);await import(${JSON.stringify(url)});if(before!==JSON.stringify(process.env))throw Error('ENV_CANARY');`],options);assert.equal(imported.status,0,imported.stderr);assert.equal(imported.stdout,'');assert.equal(imported.stderr,'');
 for(const args of [[],['--plan'],['--execute'],['--plan','--execute']]){const r=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,entry,...args],options);assert.equal(r.status,args.includes('--execute')?2:0,r.stderr);assert(!r.stderr.includes('PRIVATE_EXECUTION_CANARY'));if(r.status===0)assert.equal(JSON.parse(r.stdout).status,'plan-only');else{assert.equal(r.stdout,'');assert.match(r.stderr,/arguments-refused/);}}
 const denied=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,negative],options);assert.equal(denied.status,1);assert.match(denied.stderr,/APPLICATION_IO_CANARY/);
 await fsp.writeFile(negative,"import cp from 'node:child_process';cp.execFileSync('PRIVATE_EXECUTION_CANARY');");const deniedExec=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,negative],options);assert.equal(deniedExec.status,1);assert.match(deniedExec.stderr,/APPLICATION_IO_CANARY/);
 assert.deepEqual(await fsp.readdir(work),['sentinel']);assert.equal(await fsp.readFile(path.join(work,'sentinel'),'utf8'),'unchanged');assert.equal((await fsp.readdir(receipt)).length,3);
});
