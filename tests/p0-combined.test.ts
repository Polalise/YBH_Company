import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readdir, writeFile} from 'node:fs/promises';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {enqueueHook, hookEnvelope, type HookEnvelope} from '../scripts/office-hook.mjs';
import {Collector} from '../server/collector.ts';
import {HistoryReader} from '../server/history.ts';
import {createRequestHandler} from '../server/http.ts';
import {Store} from '../server/store.ts';
import type {OfficeBoard, OfficeConfig, Snapshot} from '../shared/contracts.ts';
import {emptyHandoffNotes, handoffText, makeHandoff} from '../shared/history.ts';
import {appendHistoryPage, receiveHistoryPage} from '../src/history-page.ts';

const {createRemoteGateway} = await import(new URL('../scripts/remote-gateway.mjs', import.meta.url).href) as {
  createRemoteGateway(options: {upstreamPort: number}): http.Server & {stop(): Promise<void>};
};
async function listen(server: http.Server) {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = (server.address() as AddressInfo).port;
  assert(![4310, 4311].includes(port));
  return port;
}

test('P0 mixed Hook receipts survive reopen and anchored remote History without changing a manual task', {timeout: 30000}, async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'office-p0-'));
  const cwd = path.join(root, 'p'), inbox = path.join(root, 'inbox'), db = path.join(root, 'fixture.sqlite');
  const claude = path.join(root, 'claude'), transcript = path.join(claude, 'projects', 'p', 's.jsonl');
  const now = Date.now(), at = (age: number) => new Date(now - age * 1000).toISOString();
  const canary = 'P0_PRIVATE_CANARY', sessionId = 'claude:s';
  const config: OfficeConfig = {
    workspaceRoot: root, projects: [{id: 'p', name: 'p', root: cwd, floor: 1, enabled: true, color: '#123456'}],
    observer: {mode: 'rollout', pollMs: 1000, discoveryMs: 60000, maxSessionsPerProject: 4, maxInitialBytes: 2048},
  };
  const board: OfficeBoard = {revision: 7, collaborations: [], tasks: [{
    id: 'manual', projectId: 'p', ownerSessionId: sessionId, title: 'manual', stage: 'implementation',
    state: 'blocked', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document',
    updatedAt: at(300), source: 'manual', revision: 2,
  }]};
  await mkdir(cwd);
  await mkdir(path.dirname(transcript), {recursive: true});
  // The initial byte window cuts through the older line. Only the final tool request is restorable.
  const row = (age: number, content: unknown) => JSON.stringify({
    type: 'assistant', cwd, sessionId: 's', timestamp: at(age), message: {content},
  }) + '\n';
  await writeFile(transcript, row(400, canary.repeat(300)) + row(300, [
    {type: 'tool_use', id: 'call', name: 'Read', input: {file_path: path.join(cwd, 'safe.md')}},
  ]), {flag: 'wx'});
  let store = new Store(db);
  store.saveBoard(board);
  const boot = () => {
    const collector = new Collector(config, store, () => {}, path.join(root, 'codex'), claude, inbox);
    collector.workCatalog = async () => ({sessions: [], state: {status: 'watching', sessions: 0}});
    return collector;
  };
  let collector = boot();
  t.after(async () => { await collector.stop(); store.close(); });
  await collector.poll();
  const [session] = store.sessions();
  assert.equal(session.historyLimited, true);
  assert.equal(session.phase, 'active');
  assert.deepEqual(store.after(0).map(e => [e.kind, e.evidence.historical]), [['tool.started', true]]);

  // A legacy row lacks historical. The other 49 same-time rows split the two Hooks across pages.
  const insert = store.db.prepare('INSERT INTO events(event_key,session_id,data) VALUES(?,?,?)');
  store.db.exec('BEGIN');
  for (let i = 0; i < 50; i++) {
    const key = 'stored-' + i;
    insert.run(key, sessionId, JSON.stringify({
      key, sessionId, projectId: 'p', kind: 'session.observed', activity: 'neutral', summary: 'fixture',
      occurredAt: at(90), observedAt: at(90),
      evidence: {source: 'claude', file: 's.jsonl', lineOffset: i, historical: i ? true : undefined},
    }));
  }
  store.db.exec('COMMIT');
  const packet = (event: HookEnvelope['event'], age: number) => hookEnvelope({
    session_id: 's', hook_event_name: event, cwd, transcript_path: transcript, tool_name: 'Read',
    tool_input: {command: canary}, prompt: canary,
  }, 'claude', new Date(at(age)))!;
  const end = packet('SessionEnd', 1), permission = packet('PermissionRequest', 120);
  delete permission.adapter;
  permission.version = 1;
  let history = new HistoryReader(store, config);
  const server = http.createServer(), port = await listen(server);
  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  });
  server.on('request', createRequestHandler({
    port, clients: new Set(), distRoot: path.join(root, 'unused'), snapshot: () => collector.snapshot(),
    after: seq => store.after(seq), history: params => history.read(params),
  }));
  const gateway = createRemoteGateway({upstreamPort: port});
  t.after(() => gateway.stop());
  const base = 'http://127.0.0.1:' + await listen(gateway);
  const read = async (route: string) => {
    const response = await fetch(base + route, {signal: AbortSignal.timeout(5000)});
    assert.equal(response.status, 200);
    const body = await response.text();
    assert(!body.includes(canary));
    return JSON.parse(body);
  };
  const unchanged = async () => {
    assert.deepEqual(store.sessions(), [session]);
    assert.deepEqual(store.board(), board);
    const remote: Snapshot = await read('/api/snapshot');
    for (const snapshot of [collector.snapshot(), remote]) {
      assert.equal(snapshot.lastSeq, store.seq);
      assert.deepEqual(snapshot.board, board);
      assert.deepEqual(snapshot.sessions.map(({id, projectId, phase, activity, activeTools}) =>
        ({id, projectId, phase, activity, activeTools})), [
        {id: sessionId, projectId: 'p', phase: 'active', activity: 'reading', activeTools: {call: 'reading'}},
      ]);
    }
    return remote;
  };
  const deliver = async (p: HookEnvelope) => {
    assert(!JSON.stringify(p).includes(canary));
    const untrusted = {...p, rawToolOutput: canary};
    assert(await enqueueHook(inbox, untrusted));
    await collector.poll();
    assert.deepEqual(await readdir(inbox), []);
    return unchanged();
  };
  await unchanged();
  await deliver(end);
  await deliver(permission);
  const durable = store.after(0), anchor = store.seq;
  assert.equal(anchor, 53);
  assert.deepEqual(collector.snapshot().observer.hooks?.inputAdapter?.validatedReadAttempts, {v1: 1, v2: 1});
  const query = new URLSearchParams({projectId: 'p', sessionId, from: at(600), to: at(0)});
  const oldCursor = history.read(query).nextCursor;
  assert(oldCursor);
  await collector.stop();
  store.close();
  store = new Store(db);
  collector = boot();
  history = new HistoryReader(store, config);
  await collector.poll();
  await unchanged();
  assert.throws(() => history.read(new URLSearchParams({cursor: oldCursor})));
  await deliver(permission);
  const snapshot = await deliver(end);
  assert.deepEqual(store.after(0), durable);
  assert(!JSON.stringify(durable).includes(canary));
  assert.equal(snapshot.events.length, 35);
  assert.equal(snapshot.lastSeq, anchor);
  assert.deepEqual(snapshot.events.filter(e => e.evidence.source === 'hook'), durable.slice(-2));
  assert.equal((await fetch(base + '/api/board', {method: 'POST'})).status, 405);
  assert.equal((await fetch(base + '/api/execution')).status, 403);

  const first = receiveHistoryPage(await read('/api/history?' + query));
  assert.equal(first.records.length, 50);
  assert(first.nextCursor);
  const late = packet('SessionEnd', 150);
  await deliver(late);
  const afterAppend = store.after(0);
  const next = await read('/api/history?' + new URLSearchParams({cursor: first.nextCursor}));
  const page = appendHistoryPage(first, next, 1);
  assert.equal(page.anchor, anchor);
  assert.equal(page.nextCursor, undefined);
  assert.equal(page.coverage.skipped, 1);
  assert.equal(page.coverage.partialSession, true);
  assert.deepEqual(page.records.map(e => e.seq), [52, ...Array.from({length: 49}, (_, i) => 51 - i), 53, 1]);
  const hooks = page.records.filter(e => e.source.kind === 'hook');
  const bundle = makeHandoff(page, page.records, hooks.map(e => e.seq + ':' + e.key), emptyHandoffNotes());
  assert.equal(bundle.version, 2);
  assert.deepEqual(bundle.evidence.map(e => [e.seq, e.key, e.kind, e.source.historical, e.partialSession]), [
    [53, 'hook:' + permission.id, 'permission.requested', true, true],
    [52, 'hook:' + end.id, 'session.ended', false, true],
  ]);
  const text = handoffText(bundle);
  assert.deepEqual(text.split('\n').filter(line => line.startsWith('[')), [
    `[53:hook:${permission.id}] 권한 요청 hook 관측 · 승인·실행 여부 미확인`,
    `[52:hook:${end.id}] 세션 종료 hook 관측 · 업무 완료와 별도`,
  ]);
  for (const phrase of ['일부 수집', '제외']) assert(text.includes(phrase));
  for (const value of [JSON.stringify(page), JSON.stringify(bundle), text]) {
    assert(!value.includes(canary) && !value.includes(path.basename(root)));
  }
  const fresh = history.read(query);
  assert.equal(fresh.anchor, anchor + 1);
  assert(fresh.nextCursor);
  const tail = history.read(new URLSearchParams({cursor: fresh.nextCursor}));
  assert.deepEqual(tail.records.map(e => e.key), ['hook:' + permission.id, 'hook:' + late.id, durable[0].key]);
  assert.deepEqual(store.after(0), afterAppend);
  await unchanged();
});
