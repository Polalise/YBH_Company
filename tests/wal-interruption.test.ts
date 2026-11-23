import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {copyFile,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Store} from '../server/store.ts';

test('killed WAL writer: intact commit, torn commit page and damaged checksum recover coherent event and projection', {timeout:30000},async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'office-wal-interruption-'));
  const source=path.join(root,'source.sqlite');
  const child=fork(new URL('./fixtures/wal-interruption-writer.ts',import.meta.url),[source],{
    execArgv:['--import','tsx'],stdio:['ignore','ignore','inherit','ipc']
  });
  const exited=once(child,'exit');
  t.after(async()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await exited;});
  const [message]=await Promise.race([once(child,'message'),exited.then(()=>{throw Error('Writer exited before commit');})]);
  assert(child.kill('SIGKILL'));await exited;
  // Preserve the exact crash image, omit shm so SQLite rebuilds the transient index on open.
  const wal=await readFile(source+'-wal');
  const pageSize=wal.readUInt32BE(8),frameSize=24+pageSize,lastHeader=wal.length-frameSize;
  assert.equal(wal.length,message.bytes);
  assert(message.prefix>32&&lastHeader>message.prefix);
  assert.equal((message.prefix-32)%frameSize,0);
  assert.equal((wal.length-32)%frameSize,0);
  assert(wal.readUInt32BE(lastHeader+4)>0,'last frame is a commit marker');
  const corrupt=Buffer.from(wal);corrupt[corrupt.length-1]^=1;
  for(const [name,bytes,expected] of [
    ['intact',wal,2],['prefix',wal.subarray(0,message.prefix),1],
    ['torn',wal.subarray(0,wal.length-Math.floor(pageSize/2)),1],['checksum',corrupt,1]
  ] as const){
    const file=path.join(root,name+'.sqlite');
    await copyFile(source,file);await writeFile(file+'-wal',bytes,{flag:'wx'});
    const store=new Store(file);
    try{
      assert.equal(store.db.prepare('PRAGMA integrity_check').get()?.integrity_check,'ok',name);
      assert.deepEqual(store.after(0).map(e=>[e.seq,e.key]),[[1,'first'],[2,'second']].slice(0,expected),name);
      assert.equal(store.sessions()[0].summary,expected===2?'second':'first',name);
      assert.deepEqual(store.board(),{revision:1,tasks:[],collaborations:[]});
      const original=store.after(0)[0];
      store.append({...original,key:'recovered'},store.sessions()[0]);
    }finally{store.close();}
    const reopened=new Store(file);
    try{assert.deepEqual(reopened.after(expected).map(e=>[e.seq,e.key]),[[expected+1,'recovered']],name);}
    finally{reopened.close();}
  }
  t.diagnostic(JSON.stringify({root,pageSize,bytes:wal.length,firstCommitBytes:message.prefix,physicalPowerLoss:false}));
});
