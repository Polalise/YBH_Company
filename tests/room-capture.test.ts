import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import http from 'node:http';
import {studies,inspectStudy} from '../src/office/room-design.ts';
import {roomStudySet,roomV2BatchKeys} from '../scripts/room-study-set.ts';
import {decodeRoomInputBundles,writeRoomInputBundles,roomLogicalPath} from '../scripts/room-capture-inputs.mjs';
import {createRoomCaptureFixture,validateRoomPng,closeRoomCaptureResources,roomListenerClosed} from '../scripts/room-capture-fixture.mjs';
import {validateRoomRender,roomV2DependencyDeclarations} from '../scripts/room-capture-data.mjs';
const root=path.resolve('.'),hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex'),PRIVATE='ROOM_CAPTURE_PRIVATE_FAILURE_CANARY';
const snapshot=async()=>JSON.parse(await readFile('docs/design/room-studies-v2/layout.json','utf8'));
const row=(name:string,bytes=Buffer.from('synthetic'))=>({path:name,roles:['snapshot'],bytes:bytes.length,sha256:hash(bytes),base64:bytes.toString('base64')});
const pack=(rows:unknown[])=>gzipSync(rows.map(r=>JSON.stringify(r)+'\n').join(''));

test('current40 and explicitly selected recorded38 remain different immutable data; malformed selections are refused',async()=>{
 const original=await readFile('docs/design/room-studies-v2/layout.json'),legacy=await snapshot(),current=roomStudySet('v2',studies),selected=roomStudySet('v2',legacy.studies);assert.equal(current.reduce((n,s)=>n+s.stations.length,0),40);assert.equal(selected.reduce((n:any,s:any)=>n+s.stations.length,0),38);assert.equal(selected.map(inspectStudy).reduce((n:any,r:any)=>n+r.paths.length,0),38);selected[0].name='synthetic local clone';assert.notEqual(legacy.studies[0].name,selected[0].name);assert.deepEqual(await readFile('docs/design/room-studies-v2/layout.json'),original);
 for(const change of[(v:any)=>v.pop(),(v:any)=>v[0].id='other',(v:any)=>v[0].size[0]=Infinity,(v:any)=>v[0].stations[0].facing='invented',(v:any)=>v[0].credentials=PRIVATE,(v:any)=>Object.defineProperty(v[0],'name',{get(){throw Error(PRIVATE);}})]){const bad=structuredClone(legacy.studies);change(bad);assert.throws(()=>roomStudySet('v2',bad));}
 const v1=JSON.parse(await readFile('docs/design/room-studies/layout.json','utf8'));assert.equal(roomStudySet('v1',v1.studies).length,12);assert.throws(()=>roomStudySet('v1',legacy.studies));
});

test('selected gzip NDJSON bytes round trip with original SHA and duplicate UUID protection, without extraction writes',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'room-input-roundtrip-'));await mkdir(path.join(directory,'assets'));await mkdir(path.join(directory,'scripts'));const bytes=Buffer.from([0,1,2,255,80,13]);await writeFile(path.join(directory,'assets/example.png'),bytes);await writeFile(path.join(directory,'scripts/example.mjs'),'// synthetic source\n');const runId=randomUUID();
 const result=writeRoomInputBundles({root:directory,sourceRoot:directory,runId,files:[{path:'assets/example.png',roles:['declared-source']},{path:'scripts/example.mjs',roles:['source']}]});assert.deepEqual(result.files.get('assets/example.png')?.bytes,bytes);assert.equal(result.files.get('assets/example.png')?.sha256,hash(bytes));assert.equal(result.index.coverage.selectedFiles,2);assert.equal(result.index.coverage.rawBytes,bytes.length+20);assert.equal(result.inputs.length,2);const before=await readdir(directory,{recursive:true});const archive=await readFile(path.join(directory,result.inputs[1]));const decoded=decodeRoomInputBundles([archive]);assert.deepEqual(decoded.files.get('assets/example.png')?.bytes,bytes);assert.deepEqual(await readdir(directory,{recursive:true}),before);assert.deepEqual(await readFile(path.join(directory,'assets/example.png')),bytes);assert.throws(()=>writeRoomInputBundles({root:directory,sourceRoot:directory,runId,files:[{path:'assets/example.png',roles:['declared-source']}]}));
});

test('bundle validation rejects traversal, duplicate logical names, ambiguous JSON, malformed UTF8/base64 and wrong byte hashes',()=>{
 const valid=row('assets/example.png');assert.equal(decodeRoomInputBundles([pack([valid])]).files.size,1);
 for(const bad of[{...valid,path:'assets/../public/escape.png'},{...valid,path:'C:/private.png'},{...valid,path:'assets/example.png:stream'},{...valid,path:'assets/.env'},{...valid,base64:valid.base64+'\n'},{...valid,base64:valid.base64.slice(0,-1)+'!'},{...valid,sha256:'0'.repeat(64)},{...valid,bytes:999},{...valid,extra:PRIVATE},{...valid,roles:['unknown']}])assert.throws(()=>decodeRoomInputBundles([pack([bad])]));
 assert.throws(()=>decodeRoomInputBundles([pack([valid]),pack([{...valid,path:'ASSETS/EXAMPLE.PNG'}])]));
 assert.throws(()=>decodeRoomInputBundles([gzipSync(Buffer.from([255,10]))]));assert.throws(()=>decodeRoomInputBundles([gzipSync('{"path":"assets/x","path":"assets/y"}\n')]));assert.throws(()=>decodeRoomInputBundles([gzipSync('{broken}\n')]));assert.throws(()=>decodeRoomInputBundles([gzipSync(JSON.stringify(valid))]));assert.throws(()=>decodeRoomInputBundles([gzipSync(Buffer.alloc(1024,65))],{serializedBundleBytes:128}));
});

test('raw, serialized and physical global budgets cannot reset across individually acceptable bundles',()=>{
 const a=pack([row('assets/a.png',Buffer.alloc(9,1))]),b=pack([row('assets/b.png',Buffer.alloc(9,2))]);assert.equal(decodeRoomInputBundles([a,b]).coverage.rawBytes,18);
 assert.throws(()=>decodeRoomInputBundles([a,b],{rawBytes:17}));const serialized=Buffer.byteLength(JSON.stringify(row('assets/a.png',Buffer.alloc(9,1)))+'\n')+Buffer.byteLength(JSON.stringify(row('assets/b.png',Buffer.alloc(9,2)))+'\n');assert.throws(()=>decodeRoomInputBundles([a,b],{serializedBytes:serialized-1}));assert.throws(()=>decodeRoomInputBundles([a,b],{compressedBytes:a.length+b.length-1}));assert.throws(()=>decodeRoomInputBundles([a,b],{files:1}));assert.throws(()=>decodeRoomInputBundles([pack([row('assets/a.png',Buffer.alloc(9)),row('assets/b.png',Buffer.alloc(9))])],{rawBundleBytes:17}));assert.throws(()=>decodeRoomInputBundles([a],{rawBytes:2**31}));
});

test('legacy three entries refuse before writes and name their supported replacement case',async()=>{
 for(const [name,selectedCase]of[['render-room-studies.mjs','render-v1'],['render-room-studies-v2.mjs','render-v2'],['verify-room-studies-v2.mjs','verify-v2']]){const cwd=await mkdtemp(path.join(tmpdir(),'room-legacy-refused-')),run=spawnSync(process.execPath,[path.join(root,'scripts',name)],{cwd,encoding:'utf8',timeout:5000,windowsHide:true});assert.notEqual(run.status,0);assert(run.stderr.includes('scripts/run-room-capture.mjs')&&run.stderr.includes('--case '+selectedCase));assert.deepEqual(await readdir(cwd),[]);}
});

test('room factory import performs no listen, file writes or environment changes',async()=>{
 const cwd=await mkdtemp(path.join(tmpdir(),'room-import-')),source=`const before=JSON.stringify(process.env);await import(${JSON.stringify(pathToFileURL(path.join(root,'scripts/room-capture-fixture.mjs')).href)});console.log(JSON.stringify({servers:process._getActiveHandles().filter(h=>h.constructor.name==='Server').length,environmentUnchanged:JSON.stringify(process.env)===before}));`;
 const run=spawnSync(process.execPath,['--import',pathToFileURL(path.join(root,'node_modules/tsx/dist/loader.mjs')).href,'--input-type=module','-e',source],{cwd,encoding:'utf8',timeout:10000,windowsHide:true});assert.equal(run.status,0);assert.deepEqual(JSON.parse(run.stdout),{servers:0,environmentUnchanged:true});assert.deepEqual(await readdir(cwd),[]);
});

test('owned static fixture separates token/identity and refuses app APIs, source escapes and output replacement',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'room-fixture-')),runId=randomUUID();await mkdir(path.join(directory,'output/capture-staging/run-'+runId),{recursive:true});const written:string[]=[],prepared={root:directory,runId,selectedCase:'render-v1',version:'v1',studies:[],imageNames:['01-reading.png'],template:Buffer.from('<title>Synthetic</title>'),assets:new Map(),runtimeModules:new Set(),bundled:{files:new Map()}};
 const fixture=await createRoomCaptureFixture({prepared,writeOutput:(name)=>{written.push(name);return name;},bindBrowser:async()=>({status:'unknown'})}),headers={Authorization:'Bearer '+fixture.token,'Content-Type':'application/octet-stream'};
 try{assert(![4310,4311].includes(fixture.port));assert.equal((await fetch(fixture.base+'/__room/identity')).status,403);const identity=await fetch(fixture.base+'/__room/identity',{headers}).then(r=>r.json());assert.equal(identity.id,runId);assert.equal(identity.database,false);assert.equal(identity.modelCalls,0);for(const target of['/api/snapshot','/@fs/C:/private','/scripts/not-selected.ts'])assert.equal((await fetch(fixture.base+target,{headers})).status,404);assert.equal((await fetch(fixture.base+'/__room/output?name=../public/bad.png',{method:'POST',headers,body:PRIVATE})).status,400);
 const png=await sharp({create:{width:1600,height:1200,channels:4,background:'#faf8f4'}}).png().toBuffer();await validateRoomPng(png);assert.equal((await fetch(fixture.base+'/__room/output?name=01-reading.png',{method:'POST',headers:{...headers,Origin:'http://foreign.invalid'},body:png})).status,403);assert.equal((await fetch(fixture.base+'/__room/output?name=01-reading.png',{method:'POST',headers,body:png})).status,200);assert.equal((await fetch(fixture.base+'/__room/output?name=01-reading.png',{method:'POST',headers,body:png})).status,400);assert.deepEqual(written,['01-reading.png']);
 }finally{assert.equal(await fixture.close(),true);}await assert.rejects(fetch(fixture.base+'/__room/identity',{headers,signal:AbortSignal.timeout(1000)}));
});

test('recorded v2 reports keep38 paths and36 reports; forged current40, clipped actors and unknown secrets cannot enter outputs',async()=>{
 const original=await snapshot(),selected=roomStudySet('v2',original.studies),geometry=selected.map(inspectStudy),reports=JSON.parse(await readFile('docs/design/room-studies-v2/render-check.json','utf8')).reports,prepared={version:'v2',snapshot:original,studies:selected,geometry};const value={keys:original.assets.map((a:any)=>a.key),studies:selected,geometry,reports};const accepted=validateRoomRender(value,prepared);assert.equal(accepted.reports.length,36);const extra=structuredClone(value);extra.reports[1].actors[0].secret=PRIVATE;assert(!JSON.stringify(validateRoomRender(extra,prepared)).includes(PRIVATE));assert.throws(()=>validateRoomRender({...value,studies},prepared));const clipped=structuredClone(value);clipped.reports[1].actors[0].rect.x=-1;assert.throws(()=>validateRoomRender(clipped,prepared));
});


test('v2 existing eager-key defaults keep exactly two explicit rear dependencies and reject ambiguous duplicate declarations',async()=>{
 const historical=await snapshot(),catalog=JSON.parse(await readFile('public/office-assets/full-v3/catalog.json','utf8')),index=JSON.parse(await readFile('public/office-assets/full-v3/atlas-index.json','utf8'));
 const currentKeys=roomV2BatchKeys(studies),baseline=[...new Set(studies.flatMap(r=>r.items.map(p=>p.key)).filter(k=>!k.startsWith('study/'))),...['cat','rabbit'].flatMap(s=>['idle-front','idle-back','sit','sit-back','read-0','type-0'].map(p=>`characters/${s}/${p}-v3`)),'floor/oak-room-floor-v1','floor/wall-axis-ne-v1','floor/wall-axis-nw-v1'];assert.deepEqual(currentKeys,baseline);
 const extra=roomV2DependencyDeclarations(historical.studies,historical.assets,catalog,index);assert.deepEqual(extra.map(a=>a.key),['characters/cat/sit-back-v3','characters/rabbit/sit-back-v3']);assert.equal(new Set([...historical.assets,...extra].map(a=>a.key)).size,35);
 assert.throws(()=>roomV2DependencyDeclarations(historical.studies,[...historical.assets,historical.assets[0]],catalog,index));assert.throws(()=>roomV2DependencyDeclarations(historical.studies,historical.assets,{assets:[...catalog.assets,catalog.assets[0]]},index));
});


test('a failing Vite teardown still closes the owned HTTP listener and never upgrades an unconfirmed cleanup',async()=>{
 const server=http.createServer((_req,res)=>res.end('synthetic'));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();assert(address&&typeof address!=='string');assert.equal(await closeRoomCaptureResources({close:async()=>{throw Error(PRIVATE);}},server,address.port),false);assert.equal(await roomListenerClosed(address.port),true);assert.equal(server.listening,false);
});


test('room paths share the known-private and Windows ambiguous-name boundary without filesystem access',()=>{
 for(const value of ['assets/design-source/private-work.json','assets/credentials.json','assets/secrets/example.png','assets/.private/example.png','assets/.ssh/example.txt','assets/private/example.png','assets/private.json','assets/tokens.json','assets/auth.json','assets/key.pem','assets/key.pfx','assets/key.p12','assets/key.key','assets/input./example.png','assets/CON','assets/CON.png','assets/PRN.txt','assets/AUX','assets/NUL.bin','assets/COM1.png','assets/LPT9.png','assets/clock$','assets/COM¹.png','assets/input:stream','assets/../public/example.png','assets/.env.production'])assert.throws(()=>roomLogicalPath(value),error=>error instanceof Error&&error.message==='Room input bundle refused');
 for(const value of ['assets/design-source/room-studies-v2/portable-board.png','public/office-assets/full-v3/characters/cat/sit-back@2x.png','docs/design/room-studies-v2/layout.json','scripts/room-capture.mjs','server/native-local-file.ts','package.json'])assert.equal(roomLogicalPath(value),value);
});

test('owned fake private sources cannot be bundled or decoded, and no canary reaches the staging output',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'room-private-boundary-'));const examples=['assets/design-source/private-work.json','assets/credentials.json','assets/secrets/example.png','assets/private/example.json'];
 for(const logical of examples){await mkdir(path.dirname(path.join(directory,logical)),{recursive:true});await writeFile(path.join(directory,logical),PRIVATE);const runId=randomUUID();assert.throws(()=>writeRoomInputBundles({root:directory,sourceRoot:directory,runId,files:[{path:logical,roles:['declared-source']}]}),/Room input bundle refused/);assert.deepEqual(await readdir(path.join(directory,'output/room-capture-inputs/run-'+runId)),[]);assert.equal(await readFile(path.join(directory,logical),'utf8'),PRIVATE);assert.throws(()=>decodeRoomInputBundles([pack([{...row(logical,Buffer.from(PRIVATE)),roles:['declared-source']}])]),/Room input bundle refused/);}
 const output=await readdir(path.join(directory,'output'),{recursive:true});assert(!output.some(name=>name.endsWith('.gz')||name.endsWith('.json')));
});
