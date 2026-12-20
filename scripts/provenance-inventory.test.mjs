import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {inventory,inventoryValid} from './provenance-inventory.mjs';
import {legacyRecord} from './artifact-provenance.mjs';
const manifest='assets/design-source/test/manifest.json',destination='docs/provenance/test.json';
function fixture(t,document){const root=mkdtempSync(path.join(tmpdir(),'office-u008-inventory-'));for(const dir of ['assets/design-source/test','docs/provenance'])mkdirSync(path.join(root,dir),{recursive:true});writeFileSync(path.join(root,'assets/design-source/test/source.png'),'synthetic bytes, not image evidence');writeFileSync(path.join(root,manifest),JSON.stringify(document));t.after(()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));rmSync(root,{recursive:true,force:true})});return root;}
const source='assets/design-source/test/source.png',hash=createHash('sha256').update('synthetic bytes, not image evidence').digest('hex');
test('inventory distinguishes missing files, declared mismatch and unresolved original identity',t=>{const root=fixture(t,{source,sha256:hash,native:'old-execution.png',references:['assets/design-source/test/missing.png'],items:[{file:source,sha256:'0'.repeat(64)}]});const rows=inventory(root,[manifest],[]).manifests[0].references;assert.deepEqual(rows.map(r=>r.status),['present','unresolved-reference','missing','hash-mismatch']);});
test('missing sidecars and uncovered files fail the check without writing an import',t=>{
 const root=fixture(t,{source,sha256:hash,native:'old-execution.png'});
 const before=readFileSync(path.join(root,manifest));
 const report=inventory(root,[manifest],[destination]);
 assert.equal(report.sidecars[0].status,'absent');
 assert.equal(report.summary.uncoveredPresent,1);
 assert.equal(inventoryValid(report),false);
 assert.deepEqual(readFileSync(path.join(root,manifest)),before);
 assert.throws(()=>readFileSync(path.join(root,destination)),{code:'ENOENT'});
});
test('unsafe paths, malformed references and contradictory hashes stay visible',t=>{
 for(const value of ['../private','assets/../private','C:/private',null,42]){
  const root=fixture(t,{source:value}),report=inventory(root,[manifest],[]);
  assert.equal(report.manifests[0].references[0].status,typeof value==='string'?'invalid-path':'invalid-reference');
  assert.equal(inventoryValid(report),false);
 }
 const root=fixture(t,{items:[{file:source,sha256:hash},{file:source,sha256:'f'.repeat(64)}]});
 assert.deepEqual(inventory(root,[manifest],[]).manifests[0].references.map(r=>r.status),['present','hash-mismatch']);
});
test('validated coverage preserves unresolved references and invalidates changed files',t=>{
 const root=fixture(t,{source,sha256:hash,native:'unknown.png'});
 const record=legacyRecord(root,[{path:manifest,role:'source-manifest'},{path:source,role:'input'}]);
 const file=path.join(root,destination),bytes=JSON.stringify(record);
 writeFileSync(file,bytes,{flag:'wx'});
 const checked=inventory(root,[manifest],[destination]);
 assert.equal(inventoryValid(checked),true);
 assert.equal(checked.summary.uncoveredPresent,0);
 assert.equal(checked.summary.counts['unresolved-reference'],1);
 assert.equal(checked.execution,'unknown');assert.equal(checked.rights,'unknown');
 writeFileSync(path.join(root,source),'changed');
 const changed=inventory(root,[manifest],[destination]);
 assert.equal(changed.sidecars[0].status,'invalid');
 assert.equal(changed.manifests[0].references[0].status,'hash-mismatch');
 assert.equal(changed.manifests[0].references[0].covered,false);
 assert.equal(inventoryValid(changed),false);
 assert.equal(readFileSync(file,'utf8'),bytes);
});
test('malformed JSON, empty input and traversal limits cannot pass',t=>{
 const root=fixture(t,{});
 assert.equal(inventoryValid(inventory(root,[manifest],[])),false);
 writeFileSync(path.join(root,manifest),'{');
 assert.equal(inventory(root,[manifest],[]).manifests[0].status,'invalid-manifest');
 let deep={source};for(let i=0;i<40;i++)deep={child:deep};
 writeFileSync(path.join(root,manifest),JSON.stringify(deep));
 assert.equal(inventory(root,[manifest],[]).manifests[0].status,'traversal-limit');
});
