import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {finalizeRunProvenance} from './run-provenance.mjs';
import {validate} from './artifact-provenance.mjs';
const parent=path.resolve(tmpdir());
function fixture(t){
 const root=mkdtempSync(path.join(parent,'run-provenance-test-'));mkdirSync(path.join(root,'output/p0'),{recursive:true});
 t.after(()=>{assert.ok(path.resolve(root).startsWith(parent+path.sep));rmSync(root,{recursive:true,force:true});});
 const runId=randomUUID(),relative=`output/p0/baseline-${runId}.json`,file=path.join(root,...relative.split('/'));
 const report={schemaVersion:2,runId,head:'a'.repeat(40),node:process.version,platform:process.platform,arch:process.arch,invocation:['SYNTHETIC_COMMAND_NEVER_EXECUTE','--fixture'],startedAt:'2026-11-01T01:00:00.000Z',finishedAt:'2026-11-01T01:00:01.000Z',sourceBefore:{head:'a'.repeat(40)},sourceAfter:{head:'a'.repeat(40)},sourceStable:true,baselineStatus:'passed',results:[{name:'synthetic-stage',exitCode:0,signal:null}],notRun:[],coverage:{U009:'not-evaluated'}};
 const save=()=>writeFileSync(file,JSON.stringify(report));save();return{root,report,relative,file,save};
}
test('closed run gets one execution-evidence companion with environment/version tied by the report hash',t=>{
 const f=fixture(t),result=finalizeRunProvenance(f.root,f.relative),record=JSON.parse(readFileSync(path.join(f.root,result.path),'utf8'));
 assert.equal(result.state,'created');assert.equal(record.execution.runId,f.report.runId);assert.equal(record.execution.reportedResult,'passed');assert.equal(record.rights.status,'unknown');assert.equal(record.files.length,1);assert.equal(validate(record,f.root).execution,'operator-reported; not re-executed');assert.equal(f.report.coverage.U009,'not-evaluated');
});
test('same closed run reuses the exact companion without inventing another execution or overwriting bytes',t=>{
 const f=fixture(t),first=finalizeRunProvenance(f.root,f.relative),file=path.join(f.root,first.path),before=readFileSync(file,'utf8'),second=finalizeRunProvenance(f.root,f.relative);
 assert.equal(second.state,'reused');assert.equal(second.recordId,first.recordId);assert.equal(second.runId,first.runId);assert.equal(readFileSync(file,'utf8'),before);
});
test('changed evidence or corrupt companion is rejected and the original artifact is preserved',t=>{
 const f=fixture(t),first=finalizeRunProvenance(f.root,f.relative),file=path.join(f.root,first.path),before=readFileSync(file,'utf8');
 f.report.invocation=['CHANGED'];f.save();assert.throws(()=>finalizeRunProvenance(f.root,f.relative),/hash mismatch/);assert.equal(readFileSync(file,'utf8'),before);
 writeFileSync(file,'broken companion');assert.throws(()=>finalizeRunProvenance(f.root,f.relative));assert.equal(readFileSync(file,'utf8'),'broken companion');
});
test('failed or stopped run remains failed and cannot be repackaged as passed',t=>{
 const f=fixture(t);f.report.baselineStatus='failed';f.report.results=[{name:'stopped',exitCode:null,signal:'SIGTERM'}];f.report.notRun=['later'];f.save();const result=finalizeRunProvenance(f.root,f.relative);assert.equal(JSON.parse(readFileSync(path.join(f.root,result.path),'utf8')).execution.reportedResult,'failed');
 f.report.baselineStatus='passed';f.save();assert.throws(()=>finalizeRunProvenance(f.root,f.relative),/Passed report/);
});
test('running, unstable-success, missing environment and mismatched identity reports are not execution success evidence',t=>{
 for(const patch of [{baselineStatus:'running'},{sourceStable:false},{sourceAfter:{head:'a'.repeat(40),status:'changed'}},{node:''},{platform:undefined},{arch:undefined},{runId:randomUUID()}]){
  const f=fixture(t);Object.assign(f.report,patch);f.save();assert.throws(()=>finalizeRunProvenance(f.root,f.relative));
 }
});
