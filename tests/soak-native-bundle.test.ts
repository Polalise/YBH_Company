import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createInterface} from 'node:readline';
import {promisify} from 'node:util';
import * as nativeSoakOwner from '../scripts/soak-native-owner.mjs';

type LeafFrame={type:string;nonce:string;[field:string]:unknown};

test('frozen Node leaf survives the Hook deadline with an open stdin and drains ten synthetic sessions',async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'soak-leaf-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const leaf=path.join(root,'leaf.mjs');
  const nonce=randomBytes(32).toString('hex');
  await writeFile(path.join(root,'leaf.config'),JSON.stringify({nonce,sessions:10}));
  assert('bundleNativeSoakLeaf' in nativeSoakOwner&&typeof nativeSoakOwner.bundleNativeSoakLeaf==='function');
  await nativeSoakOwner.bundleNativeSoakLeaf(leaf);

  const child=spawn(process.execPath,[leaf,'--owned-native',root,nonce],{
    cwd:root,stdio:'pipe',windowsHide:true,
    env:{...process.env,TEMP:root,TMP:root,TMPDIR:root,NODE_DISABLE_COMPILE_CACHE:'1'},
    signal:AbortSignal.timeout(30_000),
  });
  const closed=once(child,'close');
  const inputError=once(child.stdin,'error').then(([error])=>{throw error;});
  let stderr='';
  child.stderr.setEncoding('utf8').on('data',chunk=>{stderr+=chunk;});
  const output=createInterface({input:child.stdout,crlfDelay:Infinity});
  const frames:LeafFrame[]=[];
  try{
    const readFrames=async()=>{
      let samples=0;
      for await(const line of output){
        const frame:LeafFrame=JSON.parse(line);
        assert.equal(frame.nonce,nonce);
        frames.push(frame);
        // Two samples span the fixture's five-second cadence with stdin still open.
        if(frame.type==='sample'&&++samples===2)child.stdin.end(`STOP ${nonce}\n`);
      }
    };
    const [[code,signal]]=await Promise.race([Promise.all([closed,readFrames()]),inputError]);
    assert.deepEqual([code,signal],[0,null],stderr);
    assert.deepEqual(frames.map(frame=>frame.type),['ready','sample','sample','drained','closed'],stderr);
    const [ready,first,second,drained,final]=frames;
    assert.equal(ready.sessions,10);
    assert.deepEqual([first.cycles,first.events,first.frames],[1,10,1]);
    assert.deepEqual([second.cycles,second.events,second.frames],[2,20,2]);
    assert(typeof second.lastSeq==='number'&&typeof first.lastSeq==='number'&&second.lastSeq>first.lastSeq);
    assert.deepEqual([drained.cycles,drained.events,drained.frames,drained.lastSeq],[2,20,2,second.lastSeq]);
    assert.equal(final.success,true);
    const receipt=JSON.parse(await readFile(path.join(root,'leaf-result.json'),'utf8'));
    assert.deepEqual([receipt.sessions,receipt.cycles,receipt.events,receipt.frames,receipt.lastSeq,receipt.closed,receipt.modelCalls],
      [10,2,20,2,second.lastSeq,true,0]);
  }finally{
    output.close();
    if(child.exitCode===null&&child.signalCode===null){
      child.kill();
      await closed.catch(()=>{});
    }
  }
});

test('frozen leaf refuses missing, extra and duplicate IDs and cycle keys on JSON and SSE', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'soak-output-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const leaf = path.join(root, 'leaf.mjs');
  assert('bundleNativeSoakLeaf' in nativeSoakOwner && typeof nativeSoakOwner.bundleNativeSoakLeaf === 'function');
  await nativeSoakOwner.bundleNativeSoakLeaf(leaf);
  const execute = promisify(execFile);
  for (const surface of ['snapshot', 'events']) {
    for (const field of ['sessions', 'events']) {
      for (const defect of ['missing', 'extra', 'duplicate']) {
        const label = `${surface}-${field}-${defect}`;
        await t.test(label, async () => {
          const owned = await mkdtemp(path.join(root, label + '-'));
          const nonce = randomBytes(32).toString('hex');
          await writeFile(path.join(owned, 'leaf.config'), JSON.stringify({ nonce, sessions: 10 }));
          const property = field === 'sessions' ? 'id' : 'key';
          const preload = `
            const fetchOriginal = globalThis.fetch;
            const prefix = 'event: snapshot\\ndata: ';
            globalThis.fetch = async (input, options) => {
              const response = await fetchOriginal(input, options);
              if (new URL(input).pathname !== ${JSON.stringify('/api/' + surface)}) return response;
              let snapshot;
              if (${surface === 'events'}) {
                const reader = response.body.getReader();
                let frame = '';
                try {
                  do {
                    const part = await reader.read();
                    if (part.done) throw new Error('No baseline');
                    frame += Buffer.from(part.value).toString('utf8');
                  } while (!frame.endsWith('\\n\\n'));
                } finally { await reader.cancel(); }
                snapshot = JSON.parse(frame.slice(prefix.length, -2));
              } else snapshot = await response.json();
              const rows = snapshot.${field};
              ${defect === 'missing' ? `delete rows[0].${property};`
                : defect === 'extra' ? `rows.push({ ...rows[0], ${property}: 'unexpected' });`
                : 'rows[rows.length - 1] = rows[0];'}
              process.stderr.write('injected\\n');
              const body = JSON.stringify(snapshot);
              return new Response(${surface === 'events'} ? prefix + body + '\\n\\n' : body);
            };
          `;
          await assert.rejects(execute(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(preload),
            leaf, '--owned-native', owned, nonce], {
            cwd: owned, env: { SystemRoot: process.env.SystemRoot, USERPROFILE: owned,
              TEMP: owned, TMP: owned, TMPDIR: owned, NODE_DISABLE_COMPILE_CACHE: '1', YBH_SOAK_CI_TELEMETRY: '1' },
            timeout: 30_000, windowsHide: true,
          }), (error: Error & { code: number; stdout: string; stderr: string }) => {
            assert.equal(error.code, 2);
            assert.match(error.stderr, /^injected$/m);
            const frames: LeafFrame[] = error.stdout.trim().split('\n').map(line => JSON.parse(line));
            assert.equal(frames.find(frame => frame.type === 'failure')?.outputMismatch, true);
            assert.equal(frames.some(frame => frame.type === 'sample'), false);
            return true;
          });
        });
      }
    }
  }
});
