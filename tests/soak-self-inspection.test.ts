import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createSelfInspectionReview,selfInspectionArguments,SELF_INSPECTION_COMPILER,type SelfInspectionRuntime} from '../scripts/compile-soak-self-inspection.mjs';
const sha=(v:Buffer)=>createHash('sha256').update(v).digest('hex');
const query=(membership='absent')=>({schema:1,mode:'self-query',target:'current-process-pseudo-handle',job:'null-any-job',queryAttempted:true,querySucceeded:membership!=='unknown',membership,jobMutation:false,osAdmission:false,longAcceptance:false});
function fake(membership='absent'){
 const files=new Map<string,Buffer>(),calls:Array<{program:string;args:string[];options:Parameters<SelfInspectionRuntime['exec']>[2]}>=[];
 let compiled='',response:Buffer=Buffer.from(JSON.stringify(query(membership))),stderr:Buffer=Buffer.alloc(0),changeInput=false,changeOutput=false,timeout=false;
 const source=Buffer.from('synthetic source'),compiler=Buffer.from('synthetic compiler'),reference=Buffer.from('synthetic reference');
 const runtime:SelfInspectionRuntime={platform:'win32',arch:'x64',node:'synthetic-node',osRelease:'synthetic-os',synthetic:true,uuid:()=> '12345678-1234-1234-1234-123456789abc',directory:async()=>{},mkdir:async()=>{},
  read:async file=>{if(file===SELF_INSPECTION_COMPILER)return changeInput?Buffer.from('changed compiler'):compiler;if(file.endsWith('mscorlib.dll'))return reference;if(file.endsWith('soak-self-inspection.cs'))return source;const bytes=files.get(file);assert(bytes,'owned fake file exists: '+file);return bytes;},
  write:async(file,bytes)=>{assert(!files.has(file),'exclusive fake write');files.set(file,bytes);},
  exec:async(program,args,options)=>{calls.push({program,args:[...args],options});if(program===SELF_INSPECTION_COMPILER){if(args[0]==='/help')return{stdout:Buffer.from('Compiler version 4.8.9221.0'),stderr:Buffer.alloc(0)};compiled=args.find(a=>a.startsWith('/out:'))!.slice(5);files.set(compiled,Buffer.from('synthetic executable'));return{stdout:Buffer.alloc(0),stderr:Buffer.alloc(0)};}assert.equal(program,compiled);assert.deepEqual(args,['--self-query']);if(timeout)throw Error('FAKE_PRIVATE_TIMEOUT_CANARY');if(changeOutput)files.set(compiled,Buffer.from('changed executable'));return{stdout:response,stderr};}
 };
 return {runtime,calls,files,source,compiler,reference,setResponse:(v:Buffer)=>{response=v;},setStderr:(v:Buffer)=>{stderr=v;},tamperCompiler:()=>{changeInput=true;},tamperOutput:()=>{changeOutput=true;},setTimeout:()=>{timeout=true;}};
}
test('source has only two explicit self-inspection PInvokes; model source is not a dependency',async()=>{
 const source=await readFile('scripts/soak-self-inspection.cs','utf8');
 assert.equal((source.match(/\[DllImport\(/g)||[]).length,2);
 assert.deepEqual([...source.matchAll(/private static extern \w+ (\w+)\(/g)].map(m=>m[1]),['GetCurrentProcess','IsProcessInJob']);
 assert.match(source,/IsProcessInJob\(current, IntPtr.Zero, out member\)/);assert.match(source,/current != new IntPtr\(-1\)/);
 assert.doesNotMatch(source,/\b(?:CreateProcess|CreateJobObject|AssignProcessToJobObject|SetInformationJobObject|TerminateProcess|TerminateJobObject|OpenProcess|OpenJobObject|CloseHandle|GetCurrentProcessId|GetProcesses)\b/);
 const wrapper=await readFile('scripts/compile-soak-self-inspection.mjs','utf8');assert(!wrapper.includes('soak-owned-native.cs'));
});
test('default fake compile never executes the output and records fixed toolchain/source/output evidence',async()=>{
 const f=fake();const {receipt,root}=await createSelfInspectionReview(f.runtime)();
 assert.equal(receipt.compiled,true);assert.equal(receipt.selfQueryRequested,false);assert.equal(receipt.queryAttempted,false);assert.equal(receipt.synthetic,true);assert.equal(receipt.osAdmission,false);assert.equal(receipt.jobMutation,false);assert.equal(receipt.longAcceptance,false);
 assert.equal(receipt.sourceSha256,sha(f.source));assert.equal(receipt.compilerSha256,sha(f.compiler));assert.equal(receipt.outputSha256,sha(Buffer.from('synthetic executable')));assert.equal(receipt.compilerVersion,'4.8.9221.0');
 assert.equal(f.calls.length,2);assert(f.calls.every(c=>c.program===SELF_INSPECTION_COMPILER));
 assert.equal(f.calls[0].options.timeout,10000);assert.equal(f.calls[1].options.timeout,30000);assert(f.calls.every(c=>c.options.maxBuffer===131072&&c.options.windowsHide&&c.options.encoding==='buffer'&&c.options.cwd===root));
 assert(f.calls[1].args.includes('/noconfig'));assert(f.calls[1].args.includes('/nostdlib+'));assert(f.calls[1].args.includes('/platform:x64'));assert.equal(f.calls[1].options.env.USERPROFILE,root);assert(!Object.hasOwn(f.calls[1].options.env,'PATH'));
});
test('explicit fake self-query accepts present/absent/unknown without Job or long admission',async()=>{
 for(const membership of ['present','absent','unknown']){const f=fake(membership);const {receipt}=await createSelfInspectionReview(f.runtime)({selfQuery:true});assert.equal(receipt.query?.membership,membership);assert.equal(receipt.queryAttempted,true);assert.equal(receipt.osAdmission,false);assert.equal(receipt.longAcceptance,false);assert.equal(f.calls.length,3);assert.equal(f.calls[2].options.timeout,5000);assert.equal(f.calls[2].options.maxBuffer,4096);assert.deepEqual(f.calls[2].args,['--self-query']);}
});
test('strict argument parsing has no PID/Job/target/program/environment configuration',()=>{
 assert.deepEqual(selfInspectionArguments([]),{selfQuery:false});assert.deepEqual(selfInspectionArguments(['--self-query']),{selfQuery:true});
 for(const args of [['--pid=123'],['--job=private'],['--plan'],['--self-query','--self-query'],['--self-query','--pid=123'],['--self-query\n'],null,{}])assert.throws(()=>selfInspectionArguments(args));
});
test('fake response errors/timeouts/oversize are fixed failures with no raw output or retry',async()=>{
 const cases=[Buffer.from([0xff]),Buffer.from('{bad PRIVATE_CANARY'),Buffer.from(JSON.stringify({...query(),private:'PRIVATE_CANARY'})),Buffer.from(JSON.stringify({...query(),membership:'absent',querySucceeded:false})),Buffer.alloc(4097,65)];
 for(const value of cases){const f=fake();f.setResponse(value);await assert.rejects(createSelfInspectionReview(f.runtime)({selfQuery:true}),/Self inspection failed/);assert.equal(f.calls.length,3);const receipt=[...f.files].find(([name])=>name.endsWith('receipt.json'))![1].toString();assert(!receipt.includes('PRIVATE_CANARY'));assert.equal(JSON.parse(receipt).failure,'self-inspection-review-failed');assert.equal(JSON.parse(receipt).query,undefined);}
 for(const kind of ['stderr','timeout']){const f=fake();if(kind==='stderr')f.setStderr(Buffer.from('PRIVATE_CANARY'));else f.setTimeout();await assert.rejects(createSelfInspectionReview(f.runtime)({selfQuery:true}),/Self inspection failed/);assert.equal(f.calls.length,3);assert(![...f.files].find(([name])=>name.endsWith('receipt.json'))![1].includes('PRIVATE_CANARY'));}
});
test('changed compiler or output cannot produce accepted self-membership evidence',async()=>{
 const compiler=fake(),read=compiler.runtime.read;let compilerReads=0;compiler.runtime.read=async(file,max)=>{if(file===SELF_INSPECTION_COMPILER&&++compilerReads===2)compiler.tamperCompiler();return read(file,max);};await assert.rejects(createSelfInspectionReview(compiler.runtime)({selfQuery:true}));assert.equal(compiler.calls.length,2);
 const output=fake();output.tamperOutput();await assert.rejects(createSelfInspectionReview(output.runtime)({selfQuery:true}));const receipt=JSON.parse([...output.files].find(([name])=>name.endsWith('receipt.json'))![1].toString());assert.equal(receipt.query,undefined);assert.equal(receipt.queryAttempted,true);
});
