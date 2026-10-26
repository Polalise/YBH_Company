import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,writeFile,appendFile,rm,open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import { JsonlTailer,RecordHandlerError,readJsonlWindow } from '../server/tailer.ts';

type Delivery={n:number;offset:number;historical:boolean};
const line=(n:number,pad=0)=>JSON.stringify({n,pad:'x'.repeat(pad)})+'\n';
async function withDir(run:(dir:string)=>Promise<void>){
  const dir=await mkdtemp(path.join(tmpdir(),'office-tailer-'));
  try{await run(dir);}finally{await rm(dir,{recursive:true,force:true});}
}
// Delivers records, throwing once for each record number listed in failOnce.
function recorder(failOnce:number[]){
  const delivered:Delivery[]=[],pending=new Set(failOnce);let errors=0;
  const onRecord=(record:unknown,offset:number,_generation:string,historical:boolean)=>{
    const n=(record as {n:number}).n;
    if(pending.delete(n))throw new Error(`write failed for ${n}`);
    delivered.push({n,offset,historical});
  };
  return {delivered,onRecord,onError:()=>{errors++;},errors:()=>errors};
}

test('an asynchronous reset must finish before replacement records are delivered and rejection keeps the old cursor',async()=>withDir(async dir=>{
  const file=path.join(dir,'async-reset.jsonl'),delivered:number[]=[];let fail=true,resetComplete=false,resets=0;await writeFile(file,line(1));
  const tailer=new JsonlTailer(file,10000,r=>{const n=(r as {n:number}).n;if(n===2)assert.ok(resetComplete);delivered.push(n);},()=>assert.fail('valid record rejected'),async()=>{resets++;await new Promise<void>(resolve=>setImmediate(resolve));if(fail){fail=false;throw Error('reset storage failed');}resetComplete=true;});
  await tailer.poll();const offset=tailer.offset;await writeFile(file,line(2));await assert.rejects(tailer.poll(),RecordHandlerError);assert.equal(tailer.offset,offset);assert.deepEqual(delivered,[1]);assert.equal(resetComplete,false);
  await tailer.poll();assert.deepEqual(delivered,[1,2]);assert.equal(resets,2);assert.ok(resetComplete);
}));

test('same-file replacement with an unchanged head is detected at an equal or larger size',async()=>withDir(async dir=>{
  const file=path.join(dir,'rewrite.jsonl'),header=JSON.stringify({padding:'x'.repeat(400)})+'\n',delivered:Delivery[]=[];let resets=0;
  await writeFile(file,header+line(1));const tailer=new JsonlTailer(file,10000,(r,offset,_generation,historical)=>{if((r as {n?:number}).n)delivered.push({n:(r as {n:number}).n,offset,historical});},()=>assert.fail('valid rewritten records rejected'),()=>{resets++;});
  await tailer.poll();await writeFile(file,header+line(2));await tailer.poll();assert.equal(resets,1);assert.deepEqual(delivered.map(d=>d.n),[1,2]);
  await writeFile(file,header+line(3)+line(4));await tailer.poll();assert.equal(resets,2);assert.deepEqual(delivered.map(d=>d.n),[1,2,3,4]);assert.ok(delivered.every(d=>d.historical));
  await appendFile(file,line(5));await tailer.poll();assert.equal(resets,2);assert.deepEqual(delivered.at(-1),{n:5,offset:Buffer.byteLength(header+line(3)+line(4)),historical:false});
}));

test('a failed checkpoint reset preserves its old checkpoint and retries before delivery',async()=>withDir(async dir=>{
  const file=path.join(dir,'rewrite-retry.jsonl'),header=line(0,400),r=recorder([]);let fail=true,resets=0;
  await writeFile(file,header+line(1));const tailer=new JsonlTailer(file,10000,r.onRecord,r.onError,()=>{if(fail){fail=false;throw Error('save failed');}resets++;});await tailer.poll();const offset=tailer.offset;
  await writeFile(file,header+line(2));await assert.rejects(tailer.poll(),RecordHandlerError);assert.equal(tailer.offset,offset);assert.equal(resets,0);assert.deepEqual(r.delivered.map(d=>d.n),[0,1]);
  await tailer.poll();assert.equal(resets,1);assert.deepEqual(r.delivered.map(d=>d.n),[0,1,0,2]);assert.equal(r.errors(),0);
}));

test('checkpoint reads preserve a split UTF-8 append and a failed handler retry',async()=>withDir(async dir=>{
  const file=path.join(dir,'checkpoint-partial.jsonl'),header=line(0,400),record=Buffer.from(JSON.stringify({n:2,text:'한글🐱'})+'\n'),split=record.indexOf(Buffer.from('한'))+1,r=recorder([2]);let resets=0;
  await writeFile(file,Buffer.concat([Buffer.from(header+line(1)),record.subarray(0,split)]));const tailer=new JsonlTailer(file,10000,r.onRecord,r.onError,()=>{resets++;});await tailer.poll();
  await appendFile(file,record.subarray(split));await assert.rejects(tailer.poll(),RecordHandlerError);await tailer.poll();assert.equal(resets,0);assert.deepEqual(r.delivered.map(d=>d.n),[0,1,2]);assert.equal(r.errors(),0);
}));

test('an asynchronous handler rejection rewinds and retries before later records are delivered',async()=>withDir(async dir=>{
  const file=path.join(dir,'async.jsonl'),rows=[line(1),line(2),line(3)],delivered:number[]=[];await writeFile(file,rows.join(''));let fail=true,errors=0;
  const tailer=new JsonlTailer(file,10000,async record=>{
    await new Promise<void>(resolve=>setImmediate(resolve));const n=(record as {n:number}).n;
    if(n===2&&fail){fail=false;throw new Error('asynchronous storage failure');}delivered.push(n);
  },()=>{errors++;});
  await assert.rejects(tailer.poll(),(error:unknown)=>{assert.ok(error instanceof RecordHandlerError);assert.equal(error.offset,Buffer.byteLength(rows[0]));assert.match(String(error.cause),/asynchronous storage failure/);return true;});
  assert.deepEqual(delivered,[1]);assert.equal(tailer.offset,Buffer.byteLength(rows[0]));assert.equal(errors,0);
  await tailer.poll();assert.deepEqual(delivered,[1,2,3]);assert.equal(tailer.offset,Buffer.byteLength(rows.join('')));assert.equal(errors,0);
  await tailer.poll();assert.deepEqual(delivered,[1,2,3]);
}));

test('metadata windows return only complete original records at every UTF-8 byte boundary',async()=>withDir(async dir=>{
  const rows=[JSON.stringify({text:'한글🐱'})+'\r\n',JSON.stringify({text:'é'})+'\n','{}\n'],content=Buffer.from(rows.join('')+'{"pending":"미완성');
  let cursor=0;const records=rows.map(text=>{const start=cursor;cursor+=Buffer.byteLength(text);return {text,start,end:cursor};});
  const file=path.join(dir,'windows.jsonl');await writeFile(file,content);const handle=await open(file,'r');
  try{
    for(let offset=0;offset<=content.length+1;offset++)for(const length of [0,1,5,13,Math.max(0,content.length-offset),content.length+10]){
      const window=await readJsonlWindow(handle,offset,length),expected=records.filter(r=>r.start>=offset&&r.end<=offset+length).map(r=>r.text).join('');
      assert.equal(window.text,expected,`byte ${offset}, length ${length}`);assert.equal(window.bytesRead,Math.max(0,Math.min(length,content.length-offset)));assert.ok(!window.text.includes('\ufffd'));
    }
  }finally{await handle.close();}
}));

test('a failing record handler rewinds to that line, keeps earlier deliveries, and retries exactly once without a parse error',async()=>withDir(async dir=>{
  const file=path.join(dir,'events.jsonl'),rows=[line(1),line(2),line(3)];await writeFile(file,rows.join(''));
  const starts=[0,Buffer.byteLength(rows[0]),Buffer.byteLength(rows[0]+rows[1])];
  const r=recorder([2]),t=new JsonlTailer(file,10000,r.onRecord,r.onError);
  await assert.rejects(t.poll(),(error:unknown)=>{
    assert.ok(error instanceof RecordHandlerError);assert.equal(error.offset,starts[1]);
    assert.match(String((error.cause as Error).message),/write failed for 2/);return true;
  });
  assert.equal(r.errors(),0);assert.deepEqual(r.delivered,[{n:1,offset:0,historical:true}]);assert.equal(t.offset,starts[1]);
  await t.poll();
  assert.equal(r.errors(),0);
  // Lines present when the generation began stay historical even though they arrive on a later poll.
  assert.deepEqual(r.delivered,[1,2,3].map((n,i)=>({n,offset:starts[i],historical:true})));
  assert.equal(t.offset,Buffer.byteLength(rows.join('')));
  await t.poll();assert.equal(r.delivered.length,3);
  await appendFile(file,line(4));await t.poll();
  assert.deepEqual(r.delivered.at(-1),{n:4,offset:Buffer.byteLength(rows.join('')),historical:false});
}));

test('retry after a bounded start does not skip the rewound line, and malformed lines are still skipped as parse errors',async()=>withDir(async dir=>{
  const file=path.join(dir,'events.jsonl'),rows=[line(1,40),line(2),'not json\n',line(3),line(4)];await writeFile(file,rows.join(''));
  // The window starts inside line 1, so that partial line is skipped once.
  const max=Buffer.byteLength(rows.slice(1).join(''))+5,r=recorder([3]),t=new JsonlTailer(file,max,r.onRecord,r.onError);
  await assert.rejects(t.poll(),RecordHandlerError);
  assert.deepEqual(r.delivered.map(d=>d.n),[2]);assert.equal(r.errors(),1);
  await t.poll();
  assert.deepEqual(r.delivered.map(d=>d.n),[2,3,4]);assert.equal(r.errors(),1);assert.ok(r.delivered.every(d=>d.historical));
}));

test('a bounded window retains a complete first line and skips only an incomplete prefix',async()=>withDir(async dir=>{
  const file=path.join(dir,'events.jsonl'),rows=[JSON.stringify({text:'한글🐱'})+'\r\n',line(2),line(3)];
  const content=Buffer.from(rows.join('')),boundary=Buffer.byteLength(rows[0]);await writeFile(file,content);
  for(const start of [boundary,boundary-1,Buffer.from(rows[0]).indexOf(Buffer.from('한'))+1]){
    const r=recorder([]),t=new JsonlTailer(file,content.length-start,r.onRecord,r.onError);
    await t.poll();assert.deepEqual(r.delivered,[{n:2,offset:boundary,historical:true},{n:3,offset:boundary+Buffer.byteLength(rows[1]),historical:true}],`window byte ${start}`);
    assert.equal(r.errors(),0);await t.poll();assert.equal(r.delivered.length,2);
  }
}));

test('an aligned initial window keeps split UTF-8 records and retries the first complete record',async()=>withDir(async dir=>{
  const file=path.join(dir,'events.jsonl'),prefix=line(1),record=Buffer.from(JSON.stringify({n:2,text:'한글🐱'})+'\n');
  const split=record.indexOf(Buffer.from('한'))+1;await writeFile(file,Buffer.concat([Buffer.from(prefix),record.subarray(0,split)]));
  const r=recorder([2]),t=new JsonlTailer(file,split,r.onRecord,r.onError);await t.poll();assert.equal(r.delivered.length,0);
  await appendFile(file,record.subarray(split));await assert.rejects(t.poll(),RecordHandlerError);
  await t.poll();assert.deepEqual(r.delivered,[{n:2,offset:Buffer.byteLength(prefix),historical:true}]);assert.equal(r.errors(),0);
}));

test('a failing reset handler leaves the tailer unchanged so the replacement is detected and reset again next poll',async()=>withDir(async dir=>{
  const file=path.join(dir,'events.jsonl');await writeFile(file,line(1)+line(2));
  let failures=1,resets=0;const r=recorder([]);
  const t=new JsonlTailer(file,10000,r.onRecord,r.onError,()=>{if(failures-->0)throw new Error('save failed');resets++;});
  await t.poll();const offset=t.offset;assert.deepEqual(r.delivered.map(d=>d.n),[1,2]);
  await writeFile(file,line(3));
  await assert.rejects(t.poll(),RecordHandlerError);assert.equal(resets,0);assert.equal(t.offset,offset);assert.equal(r.delivered.length,2);
  await t.poll();assert.equal(resets,1);assert.deepEqual(r.delivered.at(-1),{n:3,offset:0,historical:true});assert.equal(r.errors(),0);
}));

test('initial catch-up split across bounded polls stays historical; later appends are new',async()=>withDir(async dir=>{
  // Over 4 MiB so the initial window needs more than one poll.
  const file=path.join(dir,'events.jsonl'),rows=Array.from({length:5200},(_,i)=>line(i,1000));await writeFile(file,rows.join(''));
  const r=recorder([]),t=new JsonlTailer(file,16*1024*1024,r.onRecord,r.onError);
  await t.poll();const first=r.delivered.length;assert.ok(first>0&&first<rows.length);
  await t.poll();assert.equal(r.delivered.length,rows.length);assert.ok(r.delivered.every(d=>d.historical));
  await appendFile(file,line(9999));await t.poll();
  assert.deepEqual(r.delivered.at(-1),{n:9999,offset:Buffer.byteLength(rows.join('')),historical:false});
}));

for(const valid of [true,false])test(`long ${valid?'valid':'malformed'} record batches yield to queued I/O without changing deliveries`,async()=>withDir(async dir=>{
  const file=path.join(dir,'fairness.jsonl'),count=32,text=Array.from({length:count},(_,i)=>valid?line(i):'not JSON\n').join('');await writeFile(file,text);
  const delivered:number[]=[];let errors=0,processed=0,scheduled:Promise<number>|undefined;
  const work=()=>{processed++;if(processed===1)scheduled=new Promise(resolve=>setImmediate(()=>resolve(processed)));const until=performance.now()+2;while(performance.now()<until){/* Simulate bounded synchronous per-record work. */}};
  const tailer=new JsonlTailer(file,200000,record=>{delivered.push((record as {n:number}).n);work();},()=>{errors++;work();});
  await tailer.poll();assert.ok(scheduled);const beforeDone=await scheduled;
  assert.ok(beforeDone>0&&beforeDone<count,`Queued I/O only ran after all ${beforeDone} records`);
  assert.deepEqual(delivered,valid?Array.from({length:count},(_,i)=>i):[]);assert.equal(errors,valid?0:count);assert.equal(tailer.offset,Buffer.byteLength(text));
}));
