import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,link,symlink,open,stat,utimes} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import {createServer} from 'node:http';
import {spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {inspectRuntimeFiles,inspectRuntime,SOURCE_HEAD_LIMIT,SOURCE_TAIL_LIMIT} from '../scripts/inspect-runtime.mjs';
import {diagnose,diagnosticFailure,DiagnosticInputError,INPUT_LIMIT} from '../scripts/observer-doctor.mjs';
const PRIVATE='LOCAL_DIAGNOSTIC_PRIVATE_CANARY';
const line=(record:unknown)=>JSON.stringify(record)+'\n';
const snapshot=()=>({sessions:[],events:[],observer:{status:'watching',files:0,parseErrors:0,unsupported:0}});
async function fixture(t:{diagnostic:(message:string)=>void}){const root=await mkdtemp(path.join(tmpdir(),'office-local-metadata-'));t.diagnostic(JSON.stringify({root,synthetic:true,preserved:true,externalProviderCalls:false}));return root;}
test('runtime inspector requires explicit source/provider without falling back to environment discovery',async()=>{
 for(const args of [[],['--provider','codex'],['--file','PRIVATE_PATH'],['--provider','work','--file','PRIVATE_PATH'],['--provider','codex','--provider','claude','--file','PRIVATE_PATH'],['--provider','codex',...Array(4).fill(['--file','PRIVATE_PATH']).flat()]])await assert.rejects(inspectRuntime(args));
 const run=spawnSync(process.execPath,['scripts/inspect-runtime.mjs'],{encoding:'utf8',timeout:5000,env:{...process.env,CODEX_HOME:PRIVATE,CLAUDE_CONFIG_DIR:PRIVATE}});assert.equal(run.status,1);assert.equal(run.stdout,'');assert.equal(JSON.parse(run.stderr).reasonCode,'arguments-invalid');assert.doesNotMatch(run.stderr,/LOCAL_DIAGNOSTIC_PRIVATE_CANARY|PRIVATE_PATH|\.codex|\.claude/);
});
for(const provider of ['codex','claude'] as const)test('selected '+provider+' metadata is bounded, anonymous, role/meta aware and value-free',async t=>{
 const root=await fixture(t),file=path.join(root,PRIVATE+'.jsonl');
 const rows=provider==='codex'?[
  {type:'session_meta',payload:{id:PRIVATE,cwd:root,cli_version:'0.169.1',base_instructions:PRIVATE}},
  {type:'session_meta',payload:{id:PRIVATE,cwd:root,cli_version:'0.171.0-alpha.13'}},
  {type:'response_item',payload:{type:'function_call',role:'assistant',name:PRIVATE,call_id:PRIVATE,arguments:PRIVATE}},
  {type:'response_item',payload:{type:'reasoning',role:'user',summary:[{type:'summary_text',text:PRIVATE}]}},
  {type:'event_msg',isMeta:true,payload:{type:'task_complete',turn_id:PRIVATE}},
  {type:PRIVATE,payload:{private:PRIVATE}}
 ]:[
  {type:'assistant',sessionId:PRIVATE,cwd:root,version:'2.1.317',message:{role:'assistant',content:[{type:'tool_use',name:PRIVATE,id:PRIVATE,input:{secret:PRIVATE}},{type:'text',text:PRIVATE},{type:'thinking',thinking:PRIVATE}]}},
  {type:'user',version:'2.1.304',message:{role:'user',content:[{type:'tool_result',tool_use_id:PRIVATE,content:PRIVATE}]}},
  {type:'assistant',version:'9.9.9',message:{role:'user',content:[{type:'tool_use',name:PRIVATE}]}},
  {type:'assistant',isMeta:true,version:'8.8.8',message:{content:[{type:'text',text:PRIVATE}]}},
  {type:PRIVATE,message:{role:PRIVATE,content:PRIVATE}}
 ];
 const bytes=Buffer.from(rows.map(line).join(''));await writeFile(file,bytes,{flag:'wx'});const report=await inspectRuntimeFiles(provider,[file]),source=report.sources[0];assert.equal(source.state,'metadata-observed');
 assert.equal(source.partial,true);assert.equal(source.runtimeCompatibility,'unverified');assert.equal(source.contradictoryRoleRows,1);assert.equal(source.excludedCopyRows,1);assert.deepEqual(source.recordedGeneratorVersions,provider==='codex'?['0.169.1','0.171.0-alpha.13']:['2.1.304','2.1.317']);assert.equal(source.unknownEnvelopeRows,1);assert.doesNotMatch(JSON.stringify(report),new RegExp(PRIVATE));assert(!JSON.stringify(report).includes(root));assert(!Object.hasOwn(report,'runtimeVersion'));assert(!Object.hasOwn(report,'verifiedAt'));assert.deepEqual(await readFile(file),bytes);
 const run=spawnSync(process.execPath,['scripts/inspect-runtime.mjs','--provider',provider,'--file',file],{encoding:'utf8',timeout:5000});assert.equal(run.status,0);assert.equal(run.stderr,'');assert.doesNotMatch(run.stdout,new RegExp(PRIVATE));assert(!run.stdout.includes(root));assert.equal(JSON.parse(run.stdout).sources[0].state,'metadata-observed');
});
test('selected source windows do not double-count an overlapping small file or claim unseen middle history',async t=>{
 const root=await fixture(t),small=path.join(root,'small.jsonl'),large=path.join(root,'large.jsonl');const header=line({type:'session_meta',payload:{cli_version:'0.169.1',id:PRIVATE,cwd:root}}),call=line({type:'response_item',payload:{type:'function_call',name:PRIVATE,arguments:PRIVATE}});
 await writeFile(small,header+call);const one=(await inspectRuntimeFiles('codex',[small])).sources[0];assert.equal(one.state,'metadata-observed');assert.equal(one.parsedRows,2);assert.equal(one.envelopeKinds['response_item.function_call'],1);
 await writeFile(large,header+line({type:PRIVATE,body:PRIVATE.repeat(40000)})+call);const data=await readFile(large),two=(await inspectRuntimeFiles('codex',[large])).sources[0];assert.equal(two.state,'metadata-observed');assert(two.bytesRead<=SOURCE_HEAD_LIMIT+SOURCE_TAIL_LIMIT);assert.equal(two.envelopeKinds['response_item.function_call'],1);assert.equal(two.partial,true);assert.equal(two.unknownEnvelopeRows,0,'unseen middle is not counted');assert.deepEqual(await readFile(large),data);assert.doesNotMatch(JSON.stringify(two),new RegExp(PRIVATE));
});
test('missing, empty, incomplete, malformed, invalid UTF8, directory and duplicate physical sources remain explicit unknown',async t=>{
 const root=await fixture(t),empty=path.join(root,'empty.jsonl'),incomplete=path.join(root,'incomplete.jsonl'),malformed=path.join(root,'malformed.jsonl'),badUtf8=path.join(root,'utf8.jsonl'),original=path.join(root,'source.jsonl'),alias=path.join(root,'alias.jsonl');
 await writeFile(empty,'');await writeFile(incomplete,'{"type":"session_meta"');await writeFile(malformed,'not-json\n');await writeFile(badUtf8,Buffer.from([255,10]));await writeFile(original,line({type:'session_meta',payload:{cli_version:'0.169.1'}}));await link(original,alias);
 for(const [file,reason]of [[path.join(root,PRIVATE),'source-unreadable'],[root,'source-not-regular'],[empty,'empty-source'],[incomplete,'incomplete-record-window'],[malformed,'no-object-records'],[badUtf8,'source-invalid-utf8']] as const){const row=(await inspectRuntimeFiles('codex',[file])).sources[0];assert.equal(row.state,'metadata-unavailable');if(row.state==='metadata-unavailable')assert.equal(row.reasonCode,reason);assert.doesNotMatch(JSON.stringify(row),new RegExp(PRIVATE));}
 const duplicates=await inspectRuntimeFiles('codex',[original,original,alias]);assert.equal(duplicates.sources[0].state,'metadata-observed');assert.deepEqual(duplicates.sources.slice(1).map(row=>row.state==='metadata-unavailable'?row.reasonCode:''),['duplicate-selected-source','duplicate-selected-source']);
 const unknown=path.join(root,'future.jsonl');await writeFile(unknown,line({type:PRIVATE,version:PRIVATE}));assert.equal((await inspectRuntimeFiles('codex',[unknown])).sources[0].state,'format-unconfirmed');
});
test('doctor reason codes distinguish input failure without changing the legacy error field or exposing values',async t=>{
 const root=await fixture(t),directory=path.join(root,'directory');await mkdir(directory);const reason=async(args:string[],input?:AsyncIterable<string|Uint8Array>)=>{let caught:unknown;try{await diagnose(args,input);}catch(error){caught=error;}assert(caught instanceof DiagnosticInputError,'expected typed diagnostic rejection');return diagnosticFailure(caught);};
 for(const [args,input,code]of [[[],undefined,'arguments-invalid'],[['--file',path.join(root,PRIVATE)],undefined,'input-unreadable'],[['--file',directory],undefined,'input-not-regular'],[['--stdin'],Readable.from([Buffer.alloc(INPUT_LIMIT+1)]),'input-too-large'],[['--stdin'],Readable.from([Buffer.from([255])]),'input-invalid-utf8'],[['--stdin'],Readable.from([PRIVATE]),'input-invalid-json'],[['--stdin'],Readable.from(['{"sessions":[],"events":[]}']),'snapshot-shape-invalid'],[['--url','http://'+PRIVATE+'/api/snapshot'],undefined,'url-not-allowed']] as const){const report=await reason([...args],input);assert.equal(report.error,'diagnostic-input-invalid');assert.equal(report.reasonCode,code);assert.doesNotMatch(JSON.stringify(report),new RegExp(PRIVATE));assert(!JSON.stringify(report).includes(root));}
 const changed=new DiagnosticInputError('arguments-invalid');(changed as any).reasonCode=PRIVATE;assert.equal(diagnosticFailure(changed).reasonCode,'diagnostic-unavailable');assert.doesNotMatch(JSON.stringify(diagnosticFailure(new Error(PRIVATE))),new RegExp(PRIVATE));
 const run=spawnSync(process.execPath,['scripts/observer-doctor.mjs','--stdin'],{input:PRIVATE,encoding:'utf8',timeout:5000});assert.equal(run.status,1);assert.equal(run.stdout,'');assert.equal(JSON.parse(run.stderr).error,'diagnostic-input-invalid');assert.equal(JSON.parse(run.stderr).reasonCode,'input-invalid-json');assert.doesNotMatch(run.stderr,new RegExp(PRIVATE));
 const empty=await diagnose(['--stdin'],Readable.from([JSON.stringify(snapshot())]));assert.equal(empty.local.state,'no-data');assert.equal(empty.local.lastCompletedPollDurationMs,undefined);assert.equal(empty.local.lastSuccessfulCheckAt,undefined);
});

test('doctor keeps its trusted explicit snapshot alias contract separate from strict source selection',async t=>{
 const root=await fixture(t),directory=path.join(root,'owned'),alias=path.join(root,'explicit-snapshot-directory');await mkdir(directory);
 const file=path.join(directory,'snapshot.json');await writeFile(file,JSON.stringify(snapshot()));
 await symlink(directory,alias,process.platform==='win32'?'junction':'dir');
 const direct=await diagnose(['--file',file]),selected=await diagnose(['--file',path.join(alias,'snapshot.json')]);
 assert.deepEqual(selected,direct);assert.equal(selected.local.state,'no-data');assert.doesNotMatch(JSON.stringify(selected),new RegExp(PRIVATE));
});

test('strict source selection rejects lexical network/device/ADS paths and owned ancestor aliases',async t=>{
 // These lexical inputs are rejected before any filesystem operation; no share is contacted.
 for(const file of ['\\\\host.invalid\\share\\input.jsonl','//host.invalid/share/input.jsonl','\\\\?\\C:\\owned\\input.jsonl','\\\\.\\NUL','C:\\owned\\input.jsonl:stream','C:\\owned\\auth.json']){
  const source=(await inspectRuntimeFiles('codex',[file])).sources[0];assert.deepEqual(source,{input:'selected-1',state:'metadata-unavailable',reasonCode:'source-selection-rejected'});
 }
 const root=await fixture(t),directory=path.join(root,'owned'),alias=path.join(root,'alias');await mkdir(directory);const file=path.join(directory,'source.jsonl');await writeFile(file,line({type:'session_meta',payload:{cli_version:'0.169.1'}}));await symlink(directory,alias,process.platform==='win32'?'junction':'dir');
 assert.equal((await inspectRuntimeFiles('codex',[file])).sources[0].state,'metadata-observed');
 assert.deepEqual((await inspectRuntimeFiles('codex',[path.join(alias,'source.jsonl')])).sources[0],{input:'selected-1',state:'metadata-unavailable',reasonCode:'source-selection-rejected'});
});

test('actual same-size source edit with restored mtime is rejected through same-FD ctime',async t=>{
 const root=await fixture(t),file=path.join(root,'mutable.jsonl'),body=line({type:'session_meta',payload:{cli_version:'0.169.1',private:PRIVATE}});await writeFile(file,body);const fixed=new Date('2020-01-01T00:00:00.000Z');await utimes(file,fixed,fixed);const before=await stat(file,{bigint:true});
 const probe=await open(file,'r'),prototype=Object.getPrototypeOf(probe),read=prototype.read;await probe.close();let mutated=false;
 t.mock.method(prototype,'read',async function(this:Awaited<ReturnType<typeof open>>,...args:Parameters<typeof probe.read>){
  const result=await read.apply(this,args);const current=await this.stat({bigint:true});
  if(!mutated&&current.dev===before.dev&&current.ino===before.ino){
   mutated=true;
   // Windows can stamp both the setup utimes and an immediate edit in the same clock tick.
   await delay(50);
   const writer=await open(file,'r+');try{await writer.write(Buffer.from('X'),0,1,body.indexOf(PRIVATE));}finally{await writer.close();}await utimes(file,fixed,fixed);
  }
  return result;
 });
 const report=await inspectRuntimeFiles('codex',[file]);t.mock.restoreAll();const after=await stat(file,{bigint:true});assert(mutated);assert.equal(after.size,before.size);assert.equal(after.mtimeNs,before.mtimeNs);assert.notEqual(after.ctimeNs,before.ctimeNs);assert.deepEqual(report.sources[0],{input:'selected-1',state:'metadata-unavailable',reasonCode:'source-changed'});assert.doesNotMatch(JSON.stringify(report),new RegExp(PRIVATE));
});
test('doctor rejects local redirect, HTTP, type, UTF8, JSON, shape and response-limit failures without following or copying bodies',async t=>{
 let mode='ok',hits=0;const server=createServer((_req,res)=>{hits++;if(mode==='redirect'){res.writeHead(302,{Location:'http://'+PRIVATE+'/'}).end(PRIVATE);return;}if(mode==='http'){res.writeHead(503).end(PRIVATE);return;}if(mode==='not-modified'){res.writeHead(304).end();return;}if(mode==='type'){res.writeHead(200,{'Content-Type':'text/plain'}).end(PRIVATE);return;}res.writeHead(200,{'Content-Type':'application/json'});res.end(mode==='large'?' '.repeat(INPUT_LIMIT+1):mode==='utf8'?Buffer.from([255]):mode==='json'?PRIVATE:mode==='shape'?'[]':JSON.stringify(snapshot()));});await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise<void>(resolve=>server.close(()=>resolve())));const address=server.address();assert(address&&typeof address==='object');const url='http://127.0.0.1:'+address.port+'/api/snapshot';
 for(const [value,code]of [['redirect','endpoint-redirect-rejected'],['http','endpoint-http-error'],['not-modified','endpoint-http-error'],['type','endpoint-content-type-invalid'],['utf8','input-invalid-utf8'],['json','input-invalid-json'],['shape','snapshot-shape-invalid'],['large','input-too-large']] as const){mode=value;let error:unknown;try{await diagnose(['--url',url]);}catch(caught){error=caught;}assert(error instanceof DiagnosticInputError,'expected typed endpoint rejection');const report=diagnosticFailure(error);assert.equal(report.reasonCode,code);assert.doesNotMatch(JSON.stringify(report),new RegExp(PRIVATE));assert(!JSON.stringify(report).includes(url));}
 assert.equal(hits,8);mode='ok';assert.equal((await diagnose(['--url',url])).local.state,'no-data');assert.equal(hits,9);
});
test('doctor reports unavailable owned endpoint and bounds a stalled body deadline',async t=>{
 const unavailable=createServer((_req,res)=>res.destroy());await new Promise<void>(resolve=>unavailable.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise<void>(resolve=>unavailable.close(()=>resolve())));const address=unavailable.address();assert(address&&typeof address==='object');await assert.rejects(diagnose(['--url','http://127.0.0.1:'+address.port+'/api/snapshot']),error=>diagnosticFailure(error).reasonCode==='endpoint-unavailable');
 const stalled=createServer((_req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.write('{');});await new Promise<void>(resolve=>stalled.listen(0,'127.0.0.1',resolve));t.after(()=>{stalled.closeAllConnections();return new Promise<void>(resolve=>stalled.close(()=>resolve()));});const slow=stalled.address();assert(slow&&typeof slow==='object');const started=performance.now();await assert.rejects(diagnose(['--url','http://127.0.0.1:'+slow.port+'/api/snapshot']),error=>diagnosticFailure(error).reasonCode==='endpoint-timeout');assert(performance.now()-started<10000);
});
