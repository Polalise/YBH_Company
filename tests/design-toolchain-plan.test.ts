import test from 'node:test';
import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const fixtureRoot = process.env.YBH_DESIGN_TEST_ROOT || os.tmpdir();

test('pure plan retains historical source and delegates only existing explicit entries',async()=>{
 const {designToolchainPlan,LEGACY_DESIGN_CHECK}=await import('../scripts/check-design-toolchain.mjs');
 const plan=designToolchainPlan();assert.deepEqual(plan,designToolchainPlan(['--plan']));assert.equal(plan.status,'plan-only');assert.equal(plan.execution,'not-run');assert(Object.values(plan.activity).every(n=>n===0));assert.equal(plan.unavailableInThisEntry.length,6);assert(plan.unavailableInThisEntry.every(t=>t.execution==='not-run'&&t.currentAvailability==='unverified'&&!t.activeExecutionSupported));
 assert.deepEqual([plan.historical.reportedChecks,plan.historical.reportedPasses,plan.historical.reportedFailures,plan.historical.includesExistenceChecks],[11,9,2,3]);
 for(const args of [['--execute'],['--plan','--execute'],['krita'],['--case','sharp'],['--root','PRIVATE_CANARY'],['--plan','--plan']])assert.throws(()=>designToolchainPlan(args));
 const bytes=await fsp.readFile(LEGACY_DESIGN_CHECK.path),original=execFileSync('git',['show',LEGACY_DESIGN_CHECK.commit+':scripts/check-design-toolchain.mjs'],{maxBuffer:128*1024,windowsHide:true});assert(bytes.equals(original));assert.equal(bytes.length,LEGACY_DESIGN_CHECK.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),LEGACY_DESIGN_CHECK.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex'),LEGACY_DESIGN_CHECK.blob);
 const source=await fsp.readFile('scripts/check-design-toolchain.mjs','utf8');assert(!/from ['"](?:sharp|@playwright|node:fs|node:child_process)/.test(source));assert(!/\bimport\s*\(/.test(source));
});

test('actual Node import and CLI modes perform zero application IO/native work under canaries',async()=>{
 const owned=await fsp.mkdtemp(path.join(fixtureRoot,'toolchain-plan-455-')),work=path.join(owned,'work'),receipt=path.join(owned,'fake-tools');await fsp.mkdir(work);await fsp.mkdir(receipt);await fsp.writeFile(path.join(work,'sentinel'),'unchanged');for(const tool of ['krita','tiled','blender'])await fsp.writeFile(path.join(receipt,tool+'.json'),'{"executable":"PRIVATE_EXECUTION_CANARY"}');
 const runner=path.resolve('scripts/run-design-check.mjs');
 const entry=path.resolve('scripts/check-design-toolchain.mjs'),url=pathToFileURL(entry).href,negative=path.join(owned,'negative-application.mjs');await fsp.writeFile(negative,"import fs from 'node:fs';fs.readFileSync(process.env.YBH_DESIGN_TOOLS+'/krita.json');");
 // Node itself loads entry/built-ins. These canaries cover application-requested IO after setup.
 const preload=path.join(owned,'deny-application-work.mjs');await fsp.writeFile(preload,`import fs from 'node:fs';import fsp from 'node:fs/promises';import cp from 'node:child_process';import{syncBuiltinESMExports}from'node:module';const deny=()=>{throw Error('APPLICATION_IO_CANARY');};for(const o of [fs,fsp])for(const k of ['access','accessSync','readFile','readFileSync','readdir','readdirSync','stat','statSync','mkdir','mkdirSync','mkdtemp','mkdtempSync','writeFile','writeFileSync','open','openSync'])if(typeof o[k]==='function'){const original=o[k].bind(o);o[k]=(...args)=>{const file=String(args[0]);if(['readFileSync','openSync'].includes(k)&&[${JSON.stringify(runner)},${JSON.stringify(pathToFileURL(runner).href)},${JSON.stringify(entry)},${JSON.stringify(url)},${JSON.stringify(negative)},${JSON.stringify(pathToFileURL(negative).href)}].includes(file)&&new Error().stack.includes('at getSourceSync (node:internal/modules/esm/load:'))return original(...args);return deny();};}for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync','fork'])cp[k]=deny;syncBuiltinESMExports();`);
 const env={...process.env,YBH_DESIGN_TOOLS:receipt,TEMP:owned,TMP:owned},options={cwd:work,env,encoding:'utf8' as const,timeout:10000,maxBuffer:32768};
 const {designToolchainPlan} = await import('../scripts/check-design-toolchain.mjs');
 for (const script of [entry, runner]) {
   const checkImport = `const before=JSON.stringify(process.env);await import(${JSON.stringify(pathToFileURL(script).href)});if(before!==JSON.stringify(process.env))throw Error('ENV_CANARY');`;
   const imported = spawnSync(process.execPath, ['--import',pathToFileURL(preload).href,'--input-type=module','-e',checkImport], options);
   assert.equal(imported.status, 0, imported.stderr);
   assert.equal(imported.stdout, '');
   assert.equal(imported.stderr, '');
   for (const args of [[], ['--plan'], ['--execute'], ['--plan','--execute'], ['--execute','sxs'],
     ['--execute','sxs','--tools','relative','--output',work], ['--execute','full'],
     ['--execute','full','--tools','relative','--output',work],
     ['--execute','full','--tools',receipt,'--output',work,'--plan'],
     ['--execute','sxs','--tools',receipt,'--output',work,'--plan']]) {
     const result = spawnSync(process.execPath, ['--import',pathToFileURL(preload).href,script,...args], options);
     assert.equal(result.status, args.includes('--execute') ? 2 : 0, result.stderr);
     assert(!result.stderr.includes('PRIVATE_EXECUTION_CANARY'));
     if (result.status === 0) assert.deepEqual(JSON.parse(result.stdout), designToolchainPlan());
     else { assert.equal(result.stdout, ''); assert.match(result.stderr, /arguments-refused/); }
   }
 }
 const denied=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,negative],options);assert.equal(denied.status,1);assert.match(denied.stderr,/APPLICATION_IO_CANARY/);
 await fsp.writeFile(negative,"import cp from 'node:child_process';cp.execFileSync('PRIVATE_EXECUTION_CANARY');");const deniedExec=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,negative],options);assert.equal(deniedExec.status,1);assert.match(deniedExec.stderr,/APPLICATION_IO_CANARY/);
 assert.deepEqual(await fsp.readdir(work),['sentinel']);assert.equal(await fsp.readFile(path.join(work,'sentinel'),'utf8'),'unchanged');assert.equal((await fsp.readdir(receipt)).length,3);
});

test('toolchain instructions use portable Windows user paths', async () => {
  const doc = await fsp.readFile('docs/design/TOOLCHAIN.md', 'utf8');
  assert.match(doc, /%LOCALAPPDATA%[\\/]YBH-DesignTools/);
  assert.doesNotMatch(doc, /[A-Z]:[\\/]Users[\\/]/i);
});

test('the published full run preserves its eleven checks and separate October evidence', async () => {
  const text = await fsp.readFile('docs/design/toolchain-verification.json', 'utf8');
  assert.doesNotMatch(text, /[A-Z]:[\\/]Users[\\/]/i);
  const {scope, fullToolchain, run, checkedAt, checks, errors, notRun, exitCode, reportSha256, historical} = JSON.parse(text);
  assert.deepEqual([scope, fullToolchain, errors, notRun, exitCode], ['full', true, [], [], 0]);
  assert.deepEqual(checks.map((check: {name: string}) => check.name), [
    'blender executable', 'krita executable', 'tiled executable', 'sharp PNG and WebP', 'AssetPack two-frame atlas',
    'Krita CLI startup', 'Tiled object map export', 'Blender CPU orthographic RGBA render',
    'Playwright chromium Canvas image', 'Playwright firefox Canvas image', 'Playwright webkit Canvas image',
  ]);
  const report = JSON.stringify({scope, fullToolchain, run, checkedAt, checks, errors, notRun}, null, 2) + '\n';
  assert.equal(crypto.createHash('sha256').update(report).digest('hex'), reportSha256);
  assert.deepEqual([historical.checks.length, historical.errors.length], [9, 2]);
});

test('SxS and native paths reject mixed UNC and drive-less inputs before probing either argument', {
  skip: process.platform !== 'win32' || process.arch !== 'x64',
}, () => {
  // In a separate process, replace directory probes before running the regression.
  // Even a broken guard cannot send the test paths to the network.
  const check = String.raw`
    import assert from 'node:assert/strict';
    import fs from 'node:fs/promises';
    import {syncBuiltinESMExports} from 'node:module';
    import {checkDesignSxs} from './scripts/check-design-sxs.mjs';
    import {assertNativeLocalSyntax, nativeLocalDirectory, NativeLocalPathError} from './server/native-local-file.ts';
    const probes = [];
    for (const key of ['lstat', 'realpath', 'mkdtemp']) fs[key] = async () => {
      probes.push(key);
      throw Error('Unexpected filesystem probe');
    };
    syncBuiltinESMExports();
    assert.throws(() => assertNativeLocalSyntax('/\\host.invalid/share/file'), NativeLocalPathError);
    for (const invalid of ['/\\host.invalid/share/file', '\\/host.invalid/share/file', '/rooted', '\\rooted', 'D:relative']) {
      await assert.rejects(nativeLocalDirectory(invalid), NativeLocalPathError);
      for (const scope of ['sxs', 'full']) {
        await assert.rejects(checkDesignSxs(invalid, 'D:/output', scope), NativeLocalPathError);
        await assert.rejects(checkDesignSxs('D:/tools', invalid, scope), NativeLocalPathError);
      }
    }
    assert.deepEqual(probes, []);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', check], {encoding: 'utf8', timeout: 10000});
  assert.equal(result.status, 0, result.stderr);
});

test('SxS and full refuse repository tools before creating output, independently of the working directory', {
  skip: process.platform !== 'win32' || process.arch !== 'x64',
}, async () => {
  const output = await fsp.mkdtemp(path.join(fixtureRoot, 'design-sxs-repo-'));
  const entry = path.resolve('scripts/run-design-check.mjs');
  for (const scope of ['sxs', 'full']) for (const tools of [path.resolve('.'), path.resolve('tests'), path.resolve('tests').toUpperCase()]) {
    const result = spawnSync(process.execPath, [entry, '--execute', scope, '--tools', tools, '--output', output],
      {cwd: output, encoding: 'utf8', timeout: 10000});
    assert.equal(result.status, 1);
    assert.match(result.stderr, /design-sxs-run-refused/);
    assert.equal(result.stdout, '');
    assert.deepEqual(await fsp.readdir(output), []);
  }
});

test('SxS and full refuse incomplete or replaced bundles without falling back to receipts or browser cache', {
  skip: process.platform !== 'win32' || process.arch !== 'x64',
}, async () => {
  const owned = await fsp.mkdtemp(path.join(fixtureRoot, 'design-sxs-test-'));
  const tools = path.join(owned, 'tools'), output = path.join(owned, 'output');
  const blender = path.join(tools, 'blender-4.5.10', 'blender-4.5.10-windows-x64');
  await fsp.mkdir(blender, {recursive: true});
  await fsp.writeFile(path.join(blender, 'blender.exe'), 'PRIVATE_EXECUTION_CANARY');
  await fsp.writeFile(path.join(tools, 'blender.json'), JSON.stringify({executable: process.execPath}));
  await fsp.mkdir(output);
  await fsp.writeFile(path.join(output, 'latest.json'), 'keep');
  const run = (target: string, scope = 'sxs') => spawnSync(process.execPath, ['scripts/run-design-check.mjs',
    '--execute', scope, '--tools', tools, '--output', target], {encoding: 'utf8', timeout: 10000});
  const overlap = run(tools);
  assert.equal(overlap.status, 1);
  assert.match(overlap.stderr, /design-sxs-run-refused/);
  const failure = run(output);
  assert.equal(failure.status, 1, failure.stderr);
  const report = JSON.parse(failure.stdout);
  assert.equal(report.fullToolchain, false);
  assert.deepEqual(report.checks, []);
  assert.equal(report.notRun.length, 8);
  assert.equal(report.errors.length, 2);
  assert.match(report.errors[0], /blender\.exe/);
  assert.match(report.errors[1], /firefox\.exe/);
  assert(!failure.stdout.includes('PRIVATE_EXECUTION_CANARY'));
  assert.deepEqual(await fsp.readdir(path.join(output, report.run)), ['report.json']);
  const full = run(output, 'full');
  assert.equal(full.status, 1, full.stderr);
  const incomplete = JSON.parse(full.stdout);
  assert.equal(incomplete.scope, 'full');
  assert.equal(incomplete.fullToolchain, false);
  assert.deepEqual(incomplete.checks, []);
  assert.equal(incomplete.notRun.length, 8);
  assert.deepEqual(incomplete.errors.map((s: string) => s.split(':')[0]),
    ['blender', 'krita', 'tiled', 'chromium', 'firefox', 'webkit']);
  assert.deepEqual(await fsp.readdir(path.join(output, incomplete.run)), ['report.json']);
  assert.equal(await fsp.readFile(path.join(output, 'latest.json'), 'utf8'), 'keep');
});
