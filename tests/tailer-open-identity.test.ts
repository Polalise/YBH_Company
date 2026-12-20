import {test} from 'node:test';
import assert from 'node:assert/strict';
import fsp,{mkdtemp,writeFile,appendFile,readFile,rename,stat} from 'node:fs/promises';
import {syncBuiltinESMExports} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {JsonlTailer} from '../server/tailer.ts';
const line=(n:number)=>JSON.stringify({n,pad:'x'.repeat(400)})+'\n';
for(const warm of [false,true])test('JSONL opened handle owns identity and bytes across controlled rename: warm='+warm,async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-tailer-open-identity-')),file=path.join(root,'source.jsonl'),incoming=path.join(root,'incoming.jsonl'),retired=path.join(root,'retired.jsonl'),rows:{n:number;generation:string;historical:boolean;offset:number}[]=[];let resets=0,swapped=false;const previous=line(1),replacement=line(2)+line(3);
 t.diagnostic(JSON.stringify({root,warm,synthetic:true,preserved:true}));await writeFile(file,previous,{flag:'wx'});await writeFile(incoming,replacement,{flag:'wx'});const originalOpen=fsp.open;
 const tailer=new JsonlTailer(file,10000,(r,offset,generation,historical)=>{rows.push({n:(r as {n:number}).n,generation,historical,offset});},()=>assert.fail('valid fixture rejected'),()=>{resets++;});
 try{
  if(warm)await tailer.poll();
  // Control only the owned path: the rename happens after a path stat in the old code, before open.
  fsp.open=(async(...args:Parameters<typeof fsp.open>)=>{if(args[0]===file&&!swapped){swapped=true;await rename(file,retired);await rename(incoming,file);}return originalOpen(...args);}) as typeof fsp.open;syncBuiltinESMExports();
  await tailer.poll();fsp.open=originalOpen;syncBuiltinESMExports();
  const actual=await stat(file),generation=actual.dev+':'+actual.ino+':'+actual.birthtimeMs;
  assert(swapped);assert.deepEqual(rows.map(r=>r.n),warm?[1,2,3]:[2,3]);assert(rows.filter(r=>r.n!==1).every(r=>r.generation===generation&&r.historical));assert.equal(tailer.offset,Buffer.byteLength(replacement));assert.equal(resets,warm?1:0);
  const before=JSON.stringify(rows);await tailer.poll();assert.equal(JSON.stringify(rows),before);assert.equal(resets,warm?1:0);
  await appendFile(file,line(4));await tailer.poll();assert.equal(rows.at(-1)?.n,4);assert.equal(rows.at(-1)?.historical,false);assert.equal(rows.at(-1)?.generation,generation);assert.equal(await readFile(retired,'utf8'),previous);assert.equal(await readFile(file,'utf8'),replacement+line(4));
  await writeFile(path.join(root,'passed.json'),JSON.stringify({warm,rows,resets,generation,sourceUnchanged:true},null,2),{flag:'wx'});
 }catch(e){await writeFile(path.join(root,'failure.json'),JSON.stringify({message:String(e),stack:(e as Error).stack,rows,resets,swapped},null,2),{flag:'wx'});throw e;}finally{fsp.open=originalOpen;syncBuiltinESMExports();await writeFile(path.join(root,'cleanup.json'),JSON.stringify({openRestored:true,noExternalCalls:true,ownedOnly:true}),{flag:'wx'});}
});

test('opened-handle stat failure closes the handle and leaves delivery retryable',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-tailer-open-stat-failure-')),file=path.join(root,'source.jsonl'),originalOpen=fsp.open,rows:number[]=[];let closed=0;
 t.diagnostic(JSON.stringify({root,synthetic:true,preserved:true}));await writeFile(file,line(1),{flag:'wx'});const tailer=new JsonlTailer(file,10000,r=>{rows.push((r as {n:number}).n);},()=>assert.fail('valid row rejected'));
 try{
  fsp.open=(async(...args:Parameters<typeof fsp.open>)=>{const handle=await originalOpen(...args);if(args[0]===file){const close=handle.close.bind(handle);handle.stat=(async()=>{throw Object.assign(Error('owned synthetic fstat failure'),{code:'EIO'});}) as typeof handle.stat;handle.close=async()=>{closed++;await close();};}return handle;}) as typeof fsp.open;syncBuiltinESMExports();
  await assert.rejects(tailer.poll(),(e:NodeJS.ErrnoException)=>e.code==='EIO');assert.equal(closed,1);assert.equal(tailer.offset,0);assert.equal(tailer.initialReadComplete,false);assert.deepEqual(rows,[]);
  fsp.open=originalOpen;syncBuiltinESMExports();await tailer.poll();assert.deepEqual(rows,[1]);await tailer.poll();assert.deepEqual(rows,[1]);assert.equal(await readFile(file,'utf8'),line(1));await writeFile(path.join(root,'passed.json'),JSON.stringify({closed,rows,offset:tailer.offset}),{flag:'wx'});
 }finally{fsp.open=originalOpen;syncBuiltinESMExports();}
});
