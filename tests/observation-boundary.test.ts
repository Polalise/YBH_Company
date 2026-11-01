import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicSupport,publicSessionObservation,snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {observationSupport} from '../shared/observation-support.ts';
const at='2026-10-31T00:00:00.000Z';
const row={surface:'local-hook',signal:'session-end',basis:'explicit',coverage:'partial',restoredOnly:false,lastOccurredAt:at,lastObservedAt:at,lastLiveObservedAt:at};
const privateFields={prompt:'CANARY_PROMPT',reasoning:'CANARY_PRIVATE_REASONING',token:'CANARY_AUTH',rawToolOutput:'CANARY_TOOL',config:{secret:'CANARY_CONFIG'},error:'CANARY_ERROR',file:'CANARY_PATH',runtimeVersion:'CANARY_VERSION',verifiedAt:at};
test('U001 boundary copies only fixed public metadata and never upgrades support verification',()=>{
 const support=observationSupport().map(r=>({...r,...privateFields}));
 assert.deepEqual(publicSupport(support),observationSupport());
 assert.equal(publicSupport([...support,...support]).length,25);
 assert.equal(publicSupport(Array.from({length:1000},()=>support[0])).length,1);
 const invalid={...support[0],status:'supported',reasonCode:'unverified-path'};
 assert.deepEqual(publicSupport([invalid]),[]);
 assert.deepEqual(publicSupport(null),[]);
});
test('session metadata excludes arbitrary data, invalid paths, clocks and unbounded duplicates',()=>{
 const clean=publicSessionObservation([{...row,...privateFields}], 'claude');
 assert.deepEqual(clean,[row]); assert.doesNotMatch(JSON.stringify(clean),/CANARY/);
 assert.equal(publicSessionObservation(Array(1000).fill(row),'claude').length,1);
 for(const patch of [{surface:'remote-hook'},{signal:'tool'},{basis:'complete'},{coverage:'complete'},{restoredOnly:'false'}])assert.deepEqual(publicSessionObservation([{...row,...patch}],'claude'),[]);
 assert.deepEqual(publicSessionObservation([row],'work'),[]);
 assert.equal(publicSessionObservation([{...row,lastObservedAt:'2026-02-30T00:00:00Z'}],'claude')[0].lastObservedAt,undefined);
 assert.equal(publicSessionObservation([{...row,restoredOnly:true}],'claude')[0].lastLiveObservedAt,undefined);
});
test('snapshot U001 projection is immutable, idempotent and compatible with absent legacy metadata',()=>{
 const snapshot={observer:{support:observationSupport().map(r=>({...r,...privateFields}))},sessions:[{provider:'claude',observation:[{...row,...privateFields}]}],lastSeq:4};
 const before=structuredClone(snapshot),clean=snapshotObservationBoundary(snapshot);
 assert.deepEqual(snapshot,before); assert.doesNotMatch(JSON.stringify(clean),/CANARY/);
 assert.deepEqual(snapshotObservationBoundary(clean),clean);
 const old={observer:{status:'watching'},sessions:[{id:'old'}],lastSeq:4};assert.deepEqual(snapshotObservationBoundary(old),old);
});
test('object coercion cannot leak metadata and incomplete clocks cannot invent live receipts',()=>{
 const forged={toString:()=> 'local-hook',toJSON:()=> 'CANARY_COERCION'};
 assert.deepEqual(publicSessionObservation([{...row,surface:forged}],'claude'),[]);
 assert.deepEqual(publicSupport([{...observationSupport()[0],provider:{toString:()=> 'codex',toJSON:()=> 'CANARY_COERCION'}}]),[]);
 for(const lastObservedAt of [undefined,'bad','2026-10-30T00:00:00Z'])assert.equal(publicSessionObservation([{...row,lastObservedAt}],'claude')[0].lastLiveObservedAt,undefined);
 const work=publicSessionObservation([{...row,surface:'desktop-catalog',signal:'session-list'}],'work')[0];
 assert.equal(work.basis,'metadata');assert.equal(work.coverage,'unknown');assert.equal(work.lastOccurredAt,undefined);assert.equal(work.lastLiveObservedAt,undefined);
});
test('malformed snapshot envelopes fail closed while valid legacy envelopes remain readable',()=>{
 for(const snapshot of [null,[],{}, {sessions:'CANARY',lastSeq:1},{sessions:[null],lastSeq:1},{sessions:[['CANARY']],lastSeq:1},{sessions:[],lastSeq:-1},{sessions:[],lastSeq:1.5},{sessions:[],lastSeq:1,observer:'CANARY'}])assert.throws(()=>snapshotObservationBoundary(snapshot),/Unsupported snapshot/);
 const legacy={sessions:[{id:'old'}],lastSeq:0};assert.deepEqual(snapshotObservationBoundary(legacy),legacy);
 const malformed={sessions:[{provider:'claude',observation:{secret:'CANARY'}}],lastSeq:1,observer:{support:'CANARY'}};
 assert.deepEqual(snapshotObservationBoundary(malformed),{sessions:[{provider:'claude',observation:[]}],lastSeq:1,observer:{support:[]}});
});
