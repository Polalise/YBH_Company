import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createBoardReceiptFixture} from '../scripts/board-create-retry-fixture.ts';
import {BOARD_RECEIPT_CASES,captureBoardReceipt,normalizeBoardReceiptReport,decodeBoardReceiptImage} from '../scripts/board-receipt-capture.mjs';
import {visualSourceFingerprint} from '../scripts/visual-build-source.mjs';
import {validate} from '../scripts/artifact-provenance.mjs';
import sharp from 'sharp';
const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
async function workspace(){const root=await mkdtemp(path.join(tmpdir(),'board-receipt-421-')),dist=path.join(root,'dist');await mkdir(dist);await writeFile(path.join(dist,'index.html'),'<title>explicit unit fixture, no real UI</title>');return {root,dist};}
test('fixture import and retired direct invocation write nothing without an owned factory call',async()=>{
 const {root}=await workspace(),before=await readdir(root),target=path.resolve('scripts/board-create-retry-fixture.ts');
 const loader=pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href;const imported=spawnSync(process.execPath,['--import',loader,'--input-type=module','-e',`await import(${JSON.stringify(pathToFileURL(target).href)})`],{cwd:root,windowsHide:true,encoding:'utf8',timeout:10000});assert.equal(imported.status,0,imported.stderr);assert.deepEqual(await readdir(root),before);
 const direct=spawnSync(process.execPath,['--import',loader,target],{cwd:root,windowsHide:true,encoding:'utf8',timeout:10000});assert.equal(direct.status,1);assert.deepEqual(await readdir(root),before);
});
test('fresh fixture authenticates controls and application, archives SQLite cases and confirms idempotent cleanup',async()=>{
 const w=await workspace(),fixture=await createBoardReceiptFixture({stateRoot:w.root,distRoot:w.dist});const headers={Authorization:'Bearer '+fixture.token};
 try{assert.equal((await fetch(fixture.base+'/api/snapshot')).status,403);assert.equal((await fetch(fixture.base+'/__fixture/newcase',{headers})).status,404);assert.equal((await fetch(fixture.base+'/__fixture/newcase',{method:'POST',headers})).status,200);
 assert.equal((await fetch(fixture.base+'/api/board',{method:'POST',headers:{...headers,Origin:fixture.base,'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({type:'task.save',revision:0,data:{projectId:'p',title:'manual synthetic',stage:'unknown',state:'pending',studioSeat:'document',dependsOn:[],acceptanceCriteria:[],completionNote:''}})})).status,200);
 assert.equal((await fetch(fixture.base+'/__fixture/stats?token='+fixture.token,{headers})).status,404);assert.equal(await fixture.close(),true);assert.equal(await fixture.close(),true);assert.equal(fixture.records().length,1);assert.equal(fixture.records()[0].board.tasks.length,1);assert.equal(fixture.records()[0].seq,0);await assert.rejects(fetch(fixture.base));const db=path.join(fixture.root,'case-1.sqlite');await rename(db,db+'.closed');await rename(db+'.closed',db);
 }finally{await fixture.close();}
});
function rows(family:string){return {passed:true,baseline:false,actualNetworkFailure:false,actualDevice:false,results:BOARD_RECEIPT_CASES.filter(c=>c.family===family).map(c=>({mobile:c.mobile,mode:c.mode,errors:[] as string[],...(family==='nested'?{baseline:false,invalidAckAccepted:false,draftPreserved:c.mode!=='valid',requests:c.mode==='valid'?[0]:[0,0],tasks:1}:['abort','json'].includes(c.mode)?{baselineDuplicate:false,retryProtected:true,sameDraftTasks:1,explicitNewDraftCreates:1,tasks:2,notifications:2,requests:[0,0,0,1]}:{tasks:1,requests:[0],...(c.mode==='ack-refresh'?{acknowledgedDraftClosed:true}:{newDraftPreserved:true})})}))};}
test('ordered ten nested and eight retry results reject empty, duplicate, old-base advancement and raw failures',()=>{
 for(const family of ['nested','retry']){const value=rows(family);assert.equal(normalizeBoardReceiptReport(value,family).results.length,family==='nested'?10:8);assert.throws(()=>normalizeBoardReceiptReport({...value,results:[]},family));const duplicate=structuredClone(value);duplicate.results[1]=duplicate.results[0];assert.throws(()=>normalizeBoardReceiptReport(duplicate,family));const advanced=structuredClone(value);advanced.results[0].requests=[0,1];assert.throws(()=>normalizeBoardReceiptReport(advanced,family));const error=structuredClone(value);error.results[0].errors=['PRIVATE_CANARY'];assert.throws(()=>normalizeBoardReceiptReport(error,family));}
});
test('retired URL/raw output selection refuses before browser access and verifiers retain scoped routes plus PNG capabilities',async()=>{
 for(const name of ['nested-receipt','create-retry']){const source=await readFile('scripts/verify-board-'+name+'.js','utf8'),verify=Function('return ('+source+')')();let access=0;await assert.rejects(verify(new Proxy({},{get(){access++;throw Error('must not access')}})));assert.equal(access,0);assert(!source.includes('proofOut'));assert(!source.includes('path:'));assert(source.includes('ctx.route'));assert(source.includes('options.writeOutput'));}
});
test('PNG validation fully decodes and rejects truncation or wrong CSS viewport',async()=>{
 const image=BOARD_RECEIPT_CASES[0],png=await sharp({create:{width:image.width,height:2,channels:4,background:'#ffffff'}}).png().toBuffer();assert.equal((await decodeBoardReceiptImage(png,image)).fullDecode,'passed');await assert.rejects(decodeBoardReceiptImage(png.subarray(0,24),image));await assert.rejects(decodeBoardReceiptImage(png,{...image,width:390}));
});
test('actual SQLite/fake browser complete proof succeeds, while empty results and CLI cleanup failures preserve failure without sidecar',async()=>{
 const w=await workspace();await mkdir(path.join(w.dist,'assets'));const bytes=Buffer.from('/* synthetic test bundle; not real browser coverage */');await writeFile(path.join(w.dist,'assets/unit.js'),bytes);await writeFile(path.join(w.dist,'visual-build.json'),JSON.stringify({schema:'ybh-visual-build/v1',...visualSourceFingerprint(process.cwd()),bundleVerification:'final-files',files:[{path:'assets/unit.js',sha256:sha(bytes),bytes:bytes.length}]}));
 const pngs=new Map(await Promise.all([390,1440].map(async width=>[width,await sharp({create:{width,height:2,channels:4,background:'#ffffff'}}).png().toBuffer()] as const)));
 let familyIndex=0,empty=false;
 const invoke=async(code:string)=>{const base=JSON.parse(code.match(/base:("http:[^"]+")/)![1]),token=JSON.parse(code.match(/fixtureToken:("[a-f0-9]{64}")/)![1]),headers={Authorization:'Bearer '+token},family=familyIndex++%2===0?'nested':'retry';for(const c of BOARD_RECEIPT_CASES.filter(c=>c.family===family)){assert.equal((await fetch(base+'/__fixture/newcase',{method:'POST',headers})).status,200);const save=async(revision:number,title:string)=>fetch(base+'/api/board',{method:'POST',headers:{...headers,Origin:base,'X-Office-Intent':'manual','Content-Type':'application/json'},body:JSON.stringify({type:'task.save',revision,data:{projectId:'p',title,stage:'unknown',state:'pending',studioSeat:'document',dependsOn:[],acceptanceCriteria:[],completionNote:''}})});assert.equal((await save(0,'unit synthetic')).status,200);if(family==='nested'&&c.mode!=='valid')assert.equal((await save(0,'stale synthetic')).status,409);if(family==='retry'&&['abort','json'].includes(c.mode)){assert.equal((await save(0,'stale synthetic')).status,409);assert.equal((await save(0,'stale again')).status,409);assert.equal((await save(1,'explicit new synthetic')).status,200);}assert.equal((await fetch(base+'/output?name='+encodeURIComponent(c.name),{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:new Uint8Array(pngs.get(c.width)!)})).status,200);}return empty?{...rows(family),results:[]}:rows(family);};
 const options={root:w.root,buildRoot:w.dist,ownedSession:'mobile-capture-'+randomUUID(),invoke,closeCli:async()=>{}};
 const success=await captureBoardReceipt(options);assert.equal(success.status,'recorded');assert.equal(validate(JSON.parse(await readFile(path.join(w.root,success.sidecarPath!),'utf8')),w.root).status,'valid');const capture=JSON.parse(await readFile(path.join(w.root,success.reportPath),'utf8'));assert.equal(capture.outputs.filter((o:{path:string})=>o.path.endsWith('.png')).length,18);
 empty=true;const partial=await captureBoardReceipt({...options,ownedSession:'mobile-capture-'+randomUUID()});assert.equal(partial.status,'failed');assert.equal(partial.sidecarPath,undefined);
 empty=false;familyIndex=0;const cleanup=await captureBoardReceipt({...options,ownedSession:'mobile-capture-'+randomUUID(),closeCli:async()=>{throw Error('PRIVATE_CANARY')}});assert.equal(cleanup.status,'failed');assert.equal(cleanup.sidecarPath,undefined);assert(!(await readFile(path.join(w.root,'output/capture-staging/run-'+cleanup.runId+'/outputs/capture-status.json'),'utf8')).includes('PRIVATE_CANARY'));
});
