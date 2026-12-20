import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {stableVisualFile,visualSourceFingerprint,visualBuildPlugin} from '../scripts/visual-build-source.mjs';
async function fixture(){const root=await mkdtemp(path.join(tmpdir(),'office-visual-source-'));await mkdir(path.join(root,'src'));await writeFile(path.join(root,'src','fixture.ts'),'export const value=1;\n');
 const git=(args:string[])=>execFileSync('git',['-C',root,...args],{windowsHide:true,stdio:'pipe'}).toString().trim();git(['init']);git(['config','core.autocrlf','false']);git(['add','src']);git(['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixed visual fixture']);return {root,git};}
test('source trace accepts exact committed inputs and CRLF-only text conversion, refuses staged/untracked/edited runtime',async()=>{
 const {root,git}=await fixture(),first=visualSourceFingerprint(root);assert.equal(first.sourceClean,true);assert.equal(first.sourceCommit,git(['rev-parse','HEAD']));assert.equal(first.inputCount,1);
 await writeFile(path.join(root,'src','fixture.ts'),'export const value=1;\r\n');assert.equal(visualSourceFingerprint(root).sourceClean,true);
 await writeFile(path.join(root,'src','fixture.ts'),'export const value=2;\n');assert.equal(visualSourceFingerprint(root).sourceClean,false);
 git(['checkout','--','src/fixture.ts']);await writeFile(path.join(root,'src','new.ts'),'export const extra=true;\n');assert.equal(visualSourceFingerprint(root).sourceClean,false);git(['add','src/new.ts']);assert.equal(visualSourceFingerprint(root).sourceClean,false,'staged additions are not the committed source');
});

test('committed webmanifest permits only exact CRLF conversion and still rejects changed contents',async()=>{
 const {root,git}=await fixture();await mkdir(path.join(root,'public'));const file=path.join(root,'public','manifest.webmanifest'),lf='{\n  "name": "Synthetic Office",\n  "display": "standalone"\n}\n';await writeFile(file,lf);git(['add','public/manifest.webmanifest']);git(['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','fixed manifest']);const first=visualSourceFingerprint(root);assert.equal(first.sourceClean,true);
 await writeFile(file,lf.replace(/\n/g,'\r\n'));assert.equal(visualSourceFingerprint(root).sourceClean,true,'only raw CRLF versus the same Git LF blob may normalize');assert.equal(visualSourceFingerprint(root).sourceCommit,first.sourceCommit);
 await writeFile(file,lf.replace('Synthetic Office','Changed Office').replace(/\n/g,'\r\n'));assert.equal(visualSourceFingerprint(root).sourceClean,false,'CRLF cannot hide a content change');
});
test('Git environment redirection and promisor configuration cannot manufacture a clean source trace',async()=>{
 const {root,git}=await fixture(),other=await fixture(),before=process.env.GIT_DIR,expected=git(['rev-parse','HEAD']);other.git(['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--allow-empty','-m','different source']);assert.notEqual(other.git(['rev-parse','HEAD']),expected);
 try{process.env.GIT_DIR=path.join(other.root,'.git');assert.equal(visualSourceFingerprint(root).sourceCommit,expected);}
 finally{if(before===undefined)delete process.env.GIT_DIR;else process.env.GIT_DIR=before;}
 git(['config','remote.origin.promisor','true']);assert.deepEqual(visualSourceFingerprint(root),{sourceCommit:'unknown',sourceClean:false,inputDigest:null,fixtureDigest:null,inputCount:0,inputBytes:0});
});
test('bounded descriptor reads reject private/traversal inputs and oversize files without copying them',async()=>{
 const {root}=await fixture();assert.equal(stableVisualFile(root,'src/fixture.ts').toString(),'export const value=1;\n');assert.throws(()=>stableVisualFile(root,'src/fixture.ts',1),/size/);
 for(const input of ['../src/fixture.ts','/src/fixture.ts','src/../fixture.ts','.git/config','.env','src\\fixture.ts','src/fixture.ts:stream'])assert.throws(()=>stableVisualFile(root,input));
});
test('post-write trace hashes final emitted bytes and invalidates source edits during a build',async()=>{
 const {root}=await fixture(),previous=process.cwd();await mkdir(path.join(root,'dist','assets'),{recursive:true});
 try{process.chdir(root);const plugin=visualBuildPlugin() as any;plugin.buildStart();await writeFile(path.join(root,'dist','assets','fixture.js'),'final bytes after mutation');
  plugin.writeBundle.handler({dir:path.join(root,'dist')},{fixture:{type:'chunk',fileName:'assets/fixture.js',code:'old intermediate bytes'}});
  let metadata=JSON.parse(await readFile(path.join(root,'dist','visual-build.json'),'utf8'));assert.equal(metadata.bundleVerification,'final-files');assert.equal(metadata.sourceClean,true);assert.equal(metadata.files[0].sha256,createHash('sha256').update('final bytes after mutation').digest('hex'));
  plugin.buildStart();await writeFile(path.join(root,'src','fixture.ts'),'changed during build');plugin.writeBundle.handler({dir:path.join(root,'dist')},{fixture:{type:'chunk',fileName:'assets/fixture.js',code:'ignored'}});
  metadata=JSON.parse(await readFile(path.join(root,'dist','visual-build.json'),'utf8'));assert.equal(metadata.sourceClean,false);
 }finally{process.chdir(previous);}
});
