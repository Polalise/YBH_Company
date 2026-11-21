import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {createToolchainReceipt,parseReceiptArgs} from '../scripts/adoption-toolchain-receipt.mjs';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
async function fixture(t:{after:(f:()=>Promise<void>)=>void}){
 const root=await mkdtemp(path.join(tmpdir(),'adoption-receipt-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const put=async(p:string,s:string)=>{await mkdir(path.dirname(path.join(root,p)),{recursive:true});await writeFile(path.join(root,p),s);};
 await put('package.json',JSON.stringify({devDependencies:{sharp:'1.2.3'}}));await put('yarn.lock','# yarn lockfile v1\n\nsharp@1.2.3:\n  version "1.2.3"\n  integrity sha512-YQ==\n');await put('node.exe','NOT_AN_EXECUTABLE');
 await put('node_modules/sharp/package.json',JSON.stringify({name:'sharp',version:'1.2.3',license:'Apache-2.0'}));await put('node_modules/sharp/LICENSE','LICENSE_BODY_CANARY');await put('node_modules/sharp/dist/index.mjs',"throw Error('TOOL_EXECUTED_CANARY')");
 return {root,put,options:{root,nodeExecutable:path.join(root,'node.exe')}};
}
test('receipt hashes selected bytes/licenses and lock relation without executing or retaining bodies/paths',async t=>{
 const f=await fixture(t),r=await createToolchainReceipt(f.options),p=r.packages.find(p=>p.name==='sharp')!;
 assert.equal(p.version,'1.2.3');assert.equal(p.lock?.status,'version-present-in-selected-lock');assert.equal(p.licenses?.files[0].sha256,hash('LICENSE_BODY_CANARY'));assert.equal(p.entries?.[0].sha256,hash("throw Error('TOOL_EXECUTED_CANARY')"));
 const text=JSON.stringify(r);assert(!text.includes('LICENSE_BODY_CANARY'));assert(!text.includes('TOOL_EXECUTED_CANARY'));assert(!text.includes(f.root));assert.equal(r.assurance.browserLaunches,0);assert.equal(r.assurance.completeToolchain,false);assert.equal(r.browser.status,'not-selected');assert.equal(r.node.version,null);
});
test('external CLI direct driver versions are separate from the project and never retroactively attributed',async t=>{
 const f=await fixture(t),folder='selected/node_modules/@playwright/cli';await f.put(folder+'/package.json',JSON.stringify({name:'@playwright/cli',version:'0.1.25',license:'Apache-2.0',dependencies:{playwright:'1.66.0-alpha-2026-11-18','playwright-core':'1.66.0-alpha-2026-11-18'}}));await f.put(folder+'/playwright-cli.js',"throw Error('CLI_EXECUTED_CANARY')");
 for(const n of ['playwright','playwright-core']){await f.put('selected/node_modules/'+n+'/package.json',JSON.stringify({name:n,version:'1.66.0-alpha-2026-11-18'}));await f.put('selected/node_modules/'+n+'/cli.js','NO_EXECUTE');}
 const r=await createToolchainReceipt({...f.options,cliFile:path.join(f.root,folder,'playwright-cli.js')});assert.equal(r.cli.status,'installation-observed');assert.equal(r.cli.dependencyEvidence?.length,2);assert(r.cli.dependencyEvidence?.every(p=>p.version==='1.66.0-alpha-2026-11-18'&&p.exactDeclarationMatchesInstalled===true));assert.match(r.assurance.historicalExecution,/unverified/);assert(!JSON.stringify(r).includes('CLI_EXECUTED_CANARY'));
});
test('unrelated lock names are not matching evidence; symlink/private selected paths cannot be read',async t=>{
 const f=await fixture(t);await f.put('yarn.lock','unrelated-sharp@1.2.3:\n  version "1.2.3"\n');await f.put('private/secret.exe','SECRET_FILE_CANARY');await symlink(path.join(f.root,'private'),path.join(f.root,'alias-dir'),process.platform==='win32'?'junction':'dir');
 const r=await createToolchainReceipt({...f.options,nodeExecutable:path.join(f.root,'alias-dir/secret.exe')});assert.equal(r.node.executable.status,'unavailable-or-refused');assert.equal(r.packages.find(p=>p.name==='sharp')?.lock?.status,'version-not-found');assert(!JSON.stringify(r).includes('SECRET_FILE_CANARY'));
 await assert.rejects(createToolchainReceipt({...f.options,root:'\\\\receipt-invalid-host\\share'}));
});
test('duplicate/unknown args and unscoped browser version are rejected before receipt access',()=>{
 for(const args of [['--root','x','--root','y'],['--root','x','--run','yes'],['--root','x','--browser-version','1.2.3'],['--root']])assert.throws(()=>parseReceiptArgs(args));
 assert.deepEqual(parseReceiptArgs(['--root','F:/selected','--browser','F:/browser.exe','--browser-version','157.0.8103']),{root:'F:/selected',browserExecutable:'F:/browser.exe',browserVersion:'157.0.8103'});
});
test('native versioned binary and libvips declaration are hashed without native loading; browser stays declared',async t=>{
 const f=await fixture(t),native='node_modules/@img/sharp-'+process.platform+'-'+process.arch;
 await f.put(native+'/package.json',JSON.stringify({name:'@img/sharp-'+process.platform+'-'+process.arch,version:'0.35.5',license:'Apache-2.0 AND LGPL-3.0-or-later'}));await f.put(native+'/lib/sharp-'+process.platform+'-'+process.arch+'-0.35.5.node','NATIVE_NO_LOAD');await f.put(native+'/lib/libvips-42.dll','DLL_NO_LOAD');await f.put(native+'/versions.json',JSON.stringify({vips:'8.18.7',arbitrary:'PRIVATE_NATIVE_BODY_CANARY'}));
 const r=await createToolchainReceipt({...f.options,browserExecutable:path.join(f.root,'node.exe'),browserVersion:'157.0.8103.80'}),p=r.packages.find(p=>p.id.startsWith('project-native/')&&p.status==='installation-observed')!;
 assert.equal(p.declaredLibvipsVersion,'8.18.7');assert(p.entries?.some(e=>e.sha256===hash('NATIVE_NO_LOAD')));assert(p.entries?.some(e=>e.sha256===hash('DLL_NO_LOAD')));assert.equal(r.browser.version,'157.0.8103.80');assert.equal(r.browser.versionBasis,'operator-declared-not-executed');assert(!JSON.stringify(r).includes('PRIVATE_NATIVE_BODY_CANARY'));
});
test('too many selected-root license files reports bounded unknown without reading bodies',async t=>{
 const f=await fixture(t);for(let i=0;i<13;i++)await f.put('node_modules/sharp/LICENSE.'+i,'NO_READ_CANARY');
 const r=await createToolchainReceipt(f.options),p=r.packages.find(p=>p.name==='sharp')!;assert.equal(p.licenses?.status,'license-list-limit');assert.deepEqual(p.licenses?.files,[]);assert(!JSON.stringify(r).includes('NO_READ_CANARY'));
});
