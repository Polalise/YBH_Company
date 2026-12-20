// Linux/WSL2: unshare --net node scripts/verify-network-outage.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readlinkSync } from 'node:fs';
import http from 'node:http';
import { once } from 'node:events';
import { createRemoteGateway } from './remote-gateway.mjs';

assert.notEqual(readlinkSync('/proc/self/ns/net'), readlinkSync('/proc/1/ns/net'));
const links = () => JSON.parse(execFileSync('ip', ['-j', 'link'], { encoding: 'utf8' }));
assert.deepEqual(links().map(link => link.ifname), ['lo']);
assert(!links()[0].flags.includes('UP'));
const link = state => execFileSync('ip', ['link', 'set', 'lo', state]);
link('up');
let seq = 1;
const upstream = http.createServer((req, res) => {
  assert.equal(req.url, '/api/snapshot');
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ lastSeq: seq, sessions: [], board: { revision: seq, tasks: [], collaborations: [] } }));
});
upstream.listen(0, '127.0.0.1');
await once(upstream, 'listening');
const gateway = createRemoteGateway({ upstreamPort: upstream.address().port, intervalMs: 80, upstreamTimeoutMs: 500 });
gateway.listen(0, '127.0.0.1');
await once(gateway, 'listening');
const base = 'http://127.0.0.1:' + gateway.address().port;
async function snapshotFrame(cursor, signal) {
  const response = await fetch(base + '/api/events', { headers: { 'Last-Event-ID': String(cursor) }, signal });
  assert.equal(response.status, 200);
  const reader = response.body.getReader();
  let text = '';
  while (!text.includes('\n\n')) {
    const { value, done } = await reader.read();
    assert(!done);
    text += Buffer.from(value).toString();
  }
  const frame = text.split('\n\n')[0];
  assert.match(frame, /^event: snapshot$/m);
  const state = JSON.parse(frame.match(/^data: (.+)$/m)[1]);
  assert.equal(Number(frame.match(/^id: (\d+)$/m)[1]), state.lastSeq);
  return state;
}
const initial = new AbortController();
try {
  const seen = await snapshotFrame(0, AbortSignal.any([initial.signal, AbortSignal.timeout(5000)]));
  assert.equal(seen.lastSeq, 1);
  link('down');
  assert(!links()[0].flags.includes('UP'));
  seq = 3; // Upstream state advances while the client cannot route to the gateway.
  const deadline = AbortSignal.timeout(2500);
  const code = await new Promise((resolve, reject) => {
    const req = http.get(base + '/api/snapshot', { agent: false, signal: deadline },
      res => { res.resume(); reject(Error('Unexpected connection during outage')); });
    req.on('error', error => resolve(error.code));
  });
  assert(code === 'ENETUNREACH' || (code === 'ABORT_ERR' && deadline.aborted && deadline.reason.name === 'TimeoutError'));
  initial.abort();
  link('up');
  const recovered = await snapshotFrame(seen.lastSeq, AbortSignal.timeout(5000));
  const current = await (await fetch(base + '/api/snapshot', { signal: AbortSignal.timeout(5000) })).json();
  assert.deepEqual(recovered, current);
  assert.equal(recovered.lastSeq, 3);
  assert.equal(recovered.board.revision, 3);
  console.log(JSON.stringify({ outage: code === 'ABORT_ERR' ? 'connect-timeout' : code, before: seen.lastSeq, recovered: recovered.lastSeq, fullSnapshot: true }));
} finally {
  initial.abort();
  await gateway.stop();
  upstream.closeAllConnections();
  upstream.close();
}
