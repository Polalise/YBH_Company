import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,symlink} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import sharp from 'sharp';
import {proposalLogicalPath,proposalInventory,proposalSourceClosure,decodeProposalInputs,proposalHash,writeProposalInputPack,readProposalInput} from '../scripts/proposal-capture-data.mjs';
import {capturePreparedProposal,proposalBrowserReport,proposalVerifierSource,PROPOSAL_CHECKS} from '../scripts/proposal-capture.mjs';
import {proposalImageNames,decodeProposalPng} from '../scripts/proposal-capture-fixture.mjs';
import {visualSourceFingerprint} from '../scripts/visual-build-source.mjs';
import {validate} from '../scripts/artifact-provenance.mjs';
import {createProposalCliIsolation,proposalLaunchConfiguration} from '../scripts/proposal-cli-isolation.mjs';
const bytes=Buffer.from('synthetic bytes');
const asset={key:'furniture/one',kind:'furniture',frame:[512,512],pivot:[256,448],bounds:{left:0,top:0,width:512,height:512},files:[{file:'public/office-assets/v1/one@2x.png',sha256:proposalHash(bytes)}]};
test('proposal inventory selects current loose images, includes every study, and keeps metadata unknown',()=>{
 const study={...asset,key:'study/one',file:'public/office-assets/room-studies-v2/one@2x.png',sha256:proposalHash(bytes),promptFile:'assets/design-source/room-studies-v2/one-prompt.txt'};
 const index={assets:{[asset.key]:{'2x':{image:asset.files[0].file,pivot:[128,224]}}}};
 const selected=proposalInventory([asset.key],{assets:[{...asset,credentials:'PRIVATE_CANARY',bounds:{...asset.bounds,secret:'PRIVATE_CANARY'}}]},index,{assets:[study]});assert.equal(selected.length,2);assert.equal(selected[0].width,256);assert(!JSON.stringify(selected).includes('PRIVATE_CANARY'));assert(selected.every(a=>a.originalGeneration==='unverified'&&a.rights==='unknown'));
 assert.throws(()=>proposalInventory(['missing'],{assets:[asset]},index,{assets:[]}));assert.throws(()=>proposalInventory([asset.key],{assets:[asset]},{assets:{[asset.key]:{'2x':{page:'atlas.json',frame:'one'}}}},{assets:[]}));
 assert.throws(()=>proposalInventory([asset.key],{assets:[asset]},{assets:{[asset.key]:{'2x':{image:'C:/private.png'}}}},{assets:[]}));
});
test('only one explicit root HTML is logical input; bounded archive rejects private/device/alias syntax and tampering',()=>{
 assert.equal(proposalLogicalPath('office-proposal.html'),'office-proposal.html');
 for(const value of ['index.html','demo.html','../office-proposal.html','C:/private','//server/share','src/.office/a','public/office-assets/v1/CONIN$','src/COM¹','scripts/a.ts:stream','assets/design-source/secrets/x.png'])assert.throws(()=>proposalLogicalPath(value));
 const row={path:'office-proposal.html',sha256:proposalHash(bytes),base64:bytes.toString('base64')};assert.equal(decodeProposalInputs(gzipSync(JSON.stringify([row]))).get(row.path)?.toString(),bytes.toString());
 for(const rows of [[row,row],[{...row,path:'demo.html'}],[{...row,sha256:'0'.repeat(64)}],[{...row,base64:row.base64+'\n'}]])assert.throws(()=>decodeProposalInputs(gzipSync(JSON.stringify(rows))));
 assert.throws(()=>decodeProposalInputs(gzipSync(Buffer.alloc(12*1024*1024+1))));
 const map=new Map([['src/office-proposal.tsx',Buffer.from("import './proposal/a.ts';import './office-proposal.css';")],['src/proposal/a.ts',Buffer.from('export const a=1;')],['src/office-proposal.css',Buffer.from('body{}')]]);assert.equal(proposalSourceClosure(p=>{assert(map.has(p));return map.get(p)!;}).length,3);
 assert.throws(()=>proposalSourceClosure(()=>Buffer.from("import '../../../.office/private.ts';")));
});
test('writer and decoder reject known private canaries before archive writes; local aliases cannot supply selected bytes',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'proposal-private-'));await mkdir(path.join(root,'src/.ssh'),{recursive:true});await writeFile(path.join(root,'src/.ssh/selected.ts'),'OWNED_PRIVATE_CANARY');
 for(const logical of ['src/.ssh/selected.ts','src/private-work.json/x.ts','src/.private/one.ts','server/other.ts','public/office-assets/v1/CONOUT$.txt','src/LPT³']){const contents=Buffer.from('OWNED_PRIVATE_CANARY');assert.throws(()=>writeProposalInputPack(root,randomUUID(),new Map([[logical,contents]])));assert.throws(()=>decodeProposalInputs(gzipSync(JSON.stringify([{path:logical,sha256:proposalHash(contents),base64:contents.toString('base64')}]))));assert.equal(existsSync(path.join(root,'output')),false);}
 assert.equal(await readFile(path.join(root,'src/.ssh/selected.ts'),'utf8'),'OWNED_PRIVATE_CANARY');
 await mkdir(path.join(root,'outside'));await writeFile(path.join(root,'outside/selected.ts'),'OWNED_ALIAS_CANARY');await symlink(path.join(root,'outside'),path.join(root,'src/alias'),process.platform==='win32'?'junction':'dir');assert.throws(()=>readProposalInput(root,'src/alias/selected.ts'));assert.equal(await readFile(path.join(root,'outside/selected.ts'),'utf8'),'OWNED_ALIAS_CANARY');
 const packed=writeProposalInputPack(root,randomUUID(),new Map([['office-proposal.html',bytes],['server/native-local-file.ts',bytes]]));assert.equal(decodeProposalInputs(await readFile(path.join(root,packed.inputs[1]))).size,2);
});
test('PNG acceptance includes full decoding of the staged body',async()=>{const png=await sharp({create:{width:390,height:100,channels:4,background:'#fff'}}).png().toBuffer();assert.equal((await decodeProposalPng(png,'mobile.png')).fullDecode,'passed');await assert.rejects(decodeProposalPng(png.subarray(0,40),'mobile.png'));});
const fakePlan=()=>({rooms:Array.from({length:12},(_,i)=>({id:'room'+String.fromCharCode(97+i),name:'Room '+i,origin:{x:i*5,y:0},items:[],stations:[{},{}]}))});
const browserResult=(prepared:any)=>({schema:'ybh-proposal-browser/v1',id:prepared.runId,synthetic:true,browserVersion:'Fake 1',stage:'completed',checks:[...PROPOSAL_CHECKS],errors:[],metrics:{rooms:12,workpoints:24,assets:1,actors:24,coordinateChecks:12,keyboardDx:-40,offlineNetworkRequests:0,apiRequests:0,osDownloads:0,overflow:false}});
test('browser result requires actual negative before/after keyboard displacement and every complete check',()=>{
 const prepared={runId:randomUUID(),plan:fakePlan(),inventory:[{}]},r=browserResult(prepared);assert.equal(proposalBrowserReport(r,prepared).complete,true);
 assert.throws(()=>proposalBrowserReport({...r,metrics:{...r.metrics,keyboardDx:0}},prepared));assert.throws(()=>proposalBrowserReport({...r,metrics:{...r.metrics,osDownloads:1}},prepared));assert.throws(()=>proposalBrowserReport({...r,rawArgv:'PRIVATE'},prepared));
 assert.equal(proposalBrowserReport({...r,checks:r.checks.slice(0,-1)},prepared).complete,false);assert.throws(()=>proposalBrowserReport({...r,metrics:{...r.metrics,assets:0}},prepared));
});
test('verifier source is the archived self-contained function, without transpiler helpers or CDP/raw arguments',async()=>{const source=proposalVerifierSource(await readFile('scripts/verify-office-proposal.mjs'));assert.equal(typeof new Function('return ('+source+')')(),'function');assert(!source.includes('Browser.getBrowserCommandLine'));assert(source.includes('beforeKeyboard'));assert(source.includes('HTMLAnchorElement.prototype.click'));assert.throws(()=>proposalVerifierSource(Buffer.from('export default broken')));});
test('legacy builder and verifier refuse before any fixed docs/public/review writes',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'proposal-legacy-')),fixed=['docs/design/office-proposal/preview.html','public/office-assets/room-studies-v2/one.png.json','.impeccable/review/desktop.png'];for(const p of fixed){await mkdir(path.dirname(path.join(root,p)),{recursive:true});await writeFile(path.join(root,p),'PROTECTED_FAKE_BYTES');}
 for(const file of ['scripts/build-office-proposal.ts','scripts/verify-office-proposal.mjs']){const result=spawnSync(process.execPath,['--import',pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href,path.resolve(file)],{cwd:root,encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:8192});assert.equal(result.status,2);assert.match(result.stderr,/fixed writes are disabled/);}for(const p of fixed)assert.equal(await readFile(path.join(root,p),'utf8'),'PROTECTED_FAKE_BYTES');
});
async function fakeFixture(){
 const root=await mkdtemp(path.join(tmpdir(),'proposal-core-'));await mkdir(path.join(root,'src'));await writeFile(path.join(root,'src/fake.ts'),'export const fake=1;');await writeFile(path.join(root,'.gitignore'),'output/\n');
 const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('GIT_'))),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'};
 const git=(args:string[])=>execFileSync('git',['-C',root,...args],{env,stdio:'pipe',windowsHide:true});git(['init']);git(['config','core.autocrlf','false']);git(['add','.']);git(['-c','user.name=Synthetic','-c','user.email=synthetic@example.invalid','commit','-m','owned fake source']);
 await mkdir(path.join(root,'output/inputs'),{recursive:true});await writeFile(path.join(root,'output/inputs/selected.json'),'OWNED_FAKE_INPUT');
 const raw=await readFile(path.join(root,'src/fake.ts'));return {root,runId:randomUUID(),fingerprint:visualSourceFingerprint(root),files:new Map([['scripts/verify-office-proposal.mjs',await readFile('scripts/verify-office-proposal.mjs')]]),selection:[{path:'src/fake.ts',sha256:proposalHash(raw)}],inputs:['output/inputs/selected.json'],inventory:[{}],runtimeFiles:{},plan:fakePlan(),historical:{workpoints:38,assets:46},html:'synthetic'};
}
test('fake complete producer produces valid new-run proof; source mutation/cleanup/missing outputs never succeed',async()=>{
 const pixels=new Map<string,Buffer>();for(const [key,w,h]of [['desktop',1920,100],['room',300,200],['export',2560,1800],['mobile',390,100]] as const)pixels.set(key,await sharp({create:{width:w,height:h,channels:4,background:'#fff'}}).png().toBuffer());
 const binding=async()=>({receipt:{node:{file:'synthetic-node',sha256:'a'.repeat(64),bytes:1}},execution:{binarySha256:null},synthetic:true});
 for(const failure of ['none','source','cleanup','missing','policy']){
  const prepared=await fakeFixture();let closes=0,policyReads=0;
  const result=await capturePreparedProposal(prepared,{cliFile:'unused-fake',testExecutor:true,...(failure==='policy'?{cliIsolation:{record:{testExecutor:true},inputs:[],verify:async()=>++policyReads===1}}:{}),tools:()=>[{name:'fake'}],toolchain:binding,buildArtifacts:async()=>({standalone:Buffer.from('<html>owned fake, not browser evidence</html>'),http:Buffer.from('<html>fake</html>'),assets:Buffer.from('{}'),plan:Buffer.from('{}')}),closeCli:async()=>{closes++;if(failure==='cleanup')throw Error('fake close');},invoke:async(_code:string,fixture:any)=>{
   const post=async(route:string,b:Buffer)=>{const response=await fetch(fixture.base+route,{method:'POST',headers:{Authorization:'Bearer '+fixture.token,'Content-Type':'application/octet-stream'},body:new Uint8Array(b)});assert.equal(response.status,200);};
   await post('/__proposal/binding',Buffer.from(JSON.stringify({status:'unavailable',browserVersion:'Fake 1'})));
   const names=proposalImageNames(prepared.plan);for(const name of failure==='missing'?names.slice(1):names){const key=name==='floor-overview.png'?'export':name.startsWith('mobile')?'mobile':name.startsWith('rooms/')?'room':'desktop';await post('/__proposal/output?name='+encodeURIComponent(name),pixels.get(key)!);}
   if(failure==='source')await writeFile(path.join(prepared.root,'src/fake.ts'),'export const fake=2;');return browserResult(prepared);
  }});
  assert.equal(closes,1);if(failure==='none'){assert.equal(result.status,'recorded');assert.equal((validate(JSON.parse(await readFile(path.join(prepared.root,result.sidecarPath),'utf8')),prepared.root) as any).status,'valid');}else{assert.notEqual(result.status,'recorded');assert.equal(result.sidecarPath,undefined);}
 }
});
test('new runner child policy uses owned empty configs and registry on every command without inherited credentials or raw paths in its report',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'proposal-cli-policy-')),runId=randomUUID(),calls:any[]=[],parent={PATH:'synthetic-path',TEMP:root,NODE_OPTIONS:'PRIVATE_CANARY',HTTP_PROXY:'PRIVATE_CANARY',OPENAI_API_KEY:'PRIVATE_CANARY',HOME:'PRIVATE_CANARY',USERPROFILE:'PRIVATE_CANARY',PWTEST_CLI_GLOBAL_CONFIG:'foreign',PWTEST_DAEMON_SESSION_DIR:'foreign'},before={...parent};
 const scope=await createProposalCliIsolation({root,cli:'not-executed',runId,environment:parent},{inspect:async()=>({cliVersion:'synthetic',driverVersion:'synthetic',selected:[{role:'fake-source',sha256:'a'.repeat(64)}]}),execute:async(file,args,options)=>{calls.push({file,args,options});return {stdout:'owned fake'};}});
 const opts={env:parent,maxBuffer:1024*1024,timeout:5000,cwd:root};
 for(const args of [['/fake/playwright-cli.js','-s=owned','open','about:blank'],['/fake/playwright-cli.js','-s=owned','run-code','FAKE_ONLY'],['/fake/playwright-cli.js','-s=owned','close'],['--input-type=module','-e','FAKE_CLEANUP']])await scope.execute('never-executed',args,opts);
 assert.deepEqual(parent,before);assert.equal(calls.length,4);for(const c of calls){assert.equal(c.options.maxBuffer,512*1024);for(const key of ['NODE_OPTIONS','HTTP_PROXY','OPENAI_API_KEY','HOME','USERPROFILE'])assert(!Object.hasOwn(c.options.env,key));assert(c.options.env.PWTEST_CLI_GLOBAL_CONFIG.includes(runId));assert(c.options.env.PWTEST_DAEMON_SESSION_DIR.includes(runId));assert.equal(c.options.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD,'1');}
 assert.equal(calls[0].args.at(-2),'--config');assert(!calls[1].args.includes('--config'));assert.equal(await scope.verify(),true);assert.equal(scope.record.browserBinding,'declared-channel-config-only');assert.equal(scope.record.testExecutor,true);assert(!JSON.stringify(scope.record).includes(root));assert(!JSON.stringify(scope.record).includes('PRIVATE_CANARY'));
 const config=proposalLaunchConfiguration();assert.equal(config.browser.launchOptions.channel,'chrome');assert.equal(config.browser.launchOptions.headless,true);assert.equal(config.browser.isolated,true);assert(!Object.hasOwn(config.browser.launchOptions,'executablePath'));
 const global=calls[0].options.env.PWTEST_CLI_GLOBAL_CONFIG;assert.equal(await readFile(path.join(global,'.playwright/cli.config.json'),'utf8'),'{}');
 await writeFile(calls[0].args.at(-1),'{}');assert.equal(await scope.verify(),false);
});
test('changed selected CLI source cannot satisfy the new policy comparison',async()=>{const root=await mkdtemp(path.join(tmpdir(),'proposal-cli-change-'));let hash='a';const scope=await createProposalCliIsolation({root,cli:'never-executed',runId:randomUUID()},{inspect:async()=>({selected:[{role:'synthetic',sha256:hash.repeat(64)}]})});assert.equal(await scope.verify(),true);hash='b';assert.equal(await scope.verify(),false);});
