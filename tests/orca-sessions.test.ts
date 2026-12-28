import assert from 'node:assert/strict';
import {execFileSync, fork, spawn} from 'node:child_process';
import {once} from 'node:events';
import {basename, dirname, join} from 'node:path';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {unlink} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import test, {type TestContext} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {createMemoryHttp} from '../server/memory-http.ts';
import {readOrcaSessions} from '../server/orca-sessions.ts';
import {orcaCopyRoot, removeStaleOrcaCopies} from '../server/orca-session-copies.ts';
import type {Snapshot} from '../shared/contracts.ts';
import {continueOrcaSessionPage, jumpOrcaSessionPage, orcaListReceipt, orcaPageSummary, ORCA_SESSIONS_PATH, ORCA_SESSIONS_PAGE_SIZE, restartOrcaSessionPage, type OrcaSessionPage, type OrcaSessionPageRequest} from '../shared/orca-sessions.ts';

const timestamp = Date.parse('2026-12-01T00:00:00Z');
const localDispatch = JSON.stringify({kind: 'local', hostId: 'local'});
const metadata = (provider: string, updatedAt: number, location = {executionHostId: 'local', wslDistro: null as string | null}, createdAt = timestamp) =>
  JSON.stringify({
    schemaVersion: 2, location, provider, createdAt, updatedAt,
    conversationName: 'PRIVATE_CANARY', launchDirectory: 'PRIVATE_CANARY',
    lastTurn: {prompt: 'PRIVATE_CANARY', reply: 'PRIVATE_CANARY'},
  });

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'office-orca-sessions-'));
  const sessionFile = join(root, 'agent-session-domain.db');
  const orchestrationFile = join(root, 'orchestration.db');
  const sessions = new DatabaseSync(sessionFile);
  const orchestration = new DatabaseSync(orchestrationFile);
  sessions.exec('PRAGMA journal_mode=WAL; CREATE TABLE agent_session_records(session_id TEXT PRIMARY KEY, record_json TEXT)');
  orchestration.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE dispatch_contexts(assignee_orca_session_id TEXT, host_scope TEXT);
    CREATE TABLE bot_conversation_acts_for(session_id TEXT);
  `);
  let closed = false;
  const close = () => {
    if (closed) return;
    sessions.close();
    orchestration.close();
    closed = true;
  };
  t.after(() => {
    close();
    rmSync(root, {recursive: true, force: true});
  });
  return {
    root, sessionFile, orchestrationFile, sessions, orchestration, close,
    record: sessions.prepare('INSERT INTO agent_session_records VALUES (?, ?)'),
    dispatch: orchestration.prepare('INSERT INTO dispatch_contexts VALUES (?, ?)'),
    bot: orchestration.prepare('INSERT INTO bot_conversation_acts_for VALUES (?)'),
  };
}

test('Orca catalog pages only local Bot and dispatch records without private fields or files written', async t => {
  const f = fixture(t);
  for (let index = 0; index < ORCA_SESSIONS_PAGE_SIZE; index++) {
    const id = `PRIVATE_WORKER_${index}`;
    f.record.run(id, metadata('codex', timestamp + index + 1));
    f.dispatch.run(id, localDispatch);
    f.dispatch.run(id, localDispatch);
  }
  f.record.run('PRIVATE_BOT', metadata('claude', timestamp));
  f.bot.run('PRIVATE_BOT');
  f.record.run('ordinary', metadata('claude', timestamp));
  f.record.run('remote-dispatch', metadata('codex', timestamp));
  f.dispatch.run('remote-dispatch', JSON.stringify({kind: 'remote', hostId: 'peer'}));
  f.record.run('remote-bot', metadata('claude', timestamp, {executionHostId: 'peer', wslDistro: null}));
  f.bot.run('remote-bot');
  f.record.run('wsl-bot', metadata('claude', timestamp, {executionHostId: 'local', wslDistro: 'fixture'}));
  f.bot.run('wsl-bot');
  f.record.run('broken', '{PRIVATE_CANARY');
  f.bot.run('broken');
  f.close();

  const filesBefore = readdirSync(f.root);
  const sourceBefore = filesBefore.map(name => readFileSync(join(f.root, name)));
  const first = await readOrcaSessions(f.root, {page: 1});
  assert.equal(first.status, 'available');
  assert.equal(first.hasNext, true);
  assert.equal(first.total, 51);
  assert.equal(first.sessions.length, ORCA_SESSIONS_PAGE_SIZE);
  assert.deepEqual(first.sessions[0], {
    kind: 'worker', provider: 'codex', createdAt: new Date(timestamp).toISOString(),
    updatedAt: new Date(timestamp + ORCA_SESSIONS_PAGE_SIZE).toISOString(),
  });
  assert.ok(first.snapshot);
  const second = await readOrcaSessions(f.root, {page: 2, snapshot: first.snapshot});
  assert.deepEqual(second, {
    status: 'available', total: 51, hasNext: false, snapshot: first.snapshot,
    sessions: [{kind: 'bot', provider: 'claude', createdAt: new Date(timestamp).toISOString(), updatedAt: new Date(timestamp).toISOString()}],
  });
  assert.deepEqual(await readOrcaSessions(f.root, {page: 1, kind: 'all', snapshot: first.snapshot}), first);
  const bots = await readOrcaSessions(f.root, restartOrcaSessionPage('bot'));
  assert.equal(bots.status, 'available');
  assert.deepEqual(bots.sessions, second.sessions);
  assert.equal(bots.hasNext, false);
  assert.doesNotMatch(JSON.stringify([first, second]), /PRIVATE_/);
  assert.deepEqual(readdirSync(f.root), filesBefore);
  assert.deepEqual(filesBefore.map(name => readFileSync(join(f.root, name))), sourceBefore);
});

test('Orca filters providers beyond page one and intersects them with session kind', async t => {
  const f = fixture(t);
  for (let index = 0; index < ORCA_SESSIONS_PAGE_SIZE; index++) {
    const id = `worker-${index}`;
    f.record.run(id, metadata('codex', timestamp + index + 3));
    f.dispatch.run(id, localDispatch);
  }
  f.record.run('bot', metadata('claude', timestamp + 2));
  f.bot.run('bot');
  f.record.run('worker', metadata('unknown', timestamp + 1));
  f.dispatch.run('worker', localDispatch);
  f.close();

  const first = await readOrcaSessions(f.root, {page: 1});
  assert.equal(first.status, 'available');
  const next = continueOrcaSessionPage({page: 1}, first, 2);
  const second = await readOrcaSessions(f.root, next);
  assert.equal(second.status, 'available');
  assert.deepEqual(second.sessions.map(row => row.provider), ['claude', 'other']);

  const claude = await readOrcaSessions(f.root, restartOrcaSessionPage(next.kind, 'claude'));
  assert.equal(claude.status, 'available');
  assert.equal(claude.hasNext, false);
  assert.deepEqual(claude.sessions, [second.sessions[0]]);
  const workers = restartOrcaSessionPage('worker', 'other');
  const other = await readOrcaSessions(f.root, workers);
  assert.equal(other.status, 'available');
  assert.equal(other.total, 1);
  assert.deepEqual(other.sessions, [second.sessions[1]]);
  const reopened = continueOrcaSessionPage(workers, other);
  assert.deepEqual(await readOrcaSessions(f.root, reopened), other);
  assert.deepEqual(await readOrcaSessions(f.root, {...reopened, provider: 'codex'}), {status: 'expired'});
  const empty = await readOrcaSessions(f.root, restartOrcaSessionPage('bot', reopened.provider));
  assert.equal(empty.status, 'available');
  assert.equal(empty.total, 0);
  assert.equal(orcaPageSummary(1, empty), '총 0건');
  assert.deepEqual(empty.sessions, []);
  assert.equal(empty.hasNext, false);
});

test('Orca catalog refuses an alias in a parent directory', async t => {
  const f = fixture(t);
  f.record.run('bot', metadata('claude', timestamp));
  f.bot.run('bot');
  f.close();
  const aliasRoot = mkdtempSync(join(tmpdir(), 'office-orca-alias-'));
  t.after(() => rmSync(aliasRoot, {recursive: true, force: true}));
  const parentAlias = join(aliasRoot, 'alias');
  symlinkSync(dirname(f.root), parentAlias, process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal((await readOrcaSessions(f.root, {page: 1})).status, 'available');
  assert.deepEqual(await readOrcaSessions(join(parentAlias, basename(f.root)), {page: 1}), {status: 'unavailable'});
});

test('Orca catalog refuses a Windows root without a drive', {skip: process.platform !== 'win32'}, async t => {
  const f = fixture(t);
  f.close();
  const cwd = process.cwd();
  try {
    process.chdir(f.root);
    const driveLessRoot = f.root.slice(2);
    assert.ok(readdirSync(driveLessRoot).includes('agent-session-domain.db'));
    assert.deepEqual(await readOrcaSessions(driveLessRoot, {page: 1}), {status: 'unavailable'});
  } finally {
    process.chdir(cwd);
  }
});

test('Orca catalog reads committed live WAL records without changing either source SHM', async t => {
  const f = fixture(t);
  f.sessions.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  f.orchestration.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  f.record.run('live-bot', metadata('claude', timestamp));
  f.bot.run('live-bot');
  const directoryBefore = readdirSync(f.root);
  const before = [f.sessionFile, f.orchestrationFile].flatMap(file => [file, file + '-wal', file + '-shm']);
  const bytes = before.map(file => readFileSync(file));
  const result = await readOrcaSessions(f.root, {page: 1});
  assert.equal(result.status, 'available');
  assert.equal(result.sessions.length, 1);
  assert.deepEqual(readdirSync(f.root), directoryBefore);
  assert.deepEqual(before.map(file => readFileSync(file)), bytes);
  assert.deepEqual(await readOrcaSessions(join(f.root, 'missing'), {page: 1}), {status: 'unavailable'});
});

test('Orca page jumps stay within the filtered snapshot and require refresh after expiry', async t => {
  const f = fixture(t);
  for (let i = 0; i < 101; i++) {
    f.record.run(`bot-${i}`, metadata('claude', timestamp));
    f.bot.run(`bot-${i}`);
  }
  const initial = restartOrcaSessionPage('bot', 'claude');
  const first = await readOrcaSessions(f.root, initial);
  assert.equal(first.status, 'available');
  for (const page of [0, -1, 1.5, NaN, Infinity, 4]) {
    assert.equal(jumpOrcaSessionPage(initial, first, page), undefined);
  }
  assert.equal(jumpOrcaSessionPage(initial, {...first, total: 100}, 3), undefined);
  assert.equal(jumpOrcaSessionPage(initial, {...first, total: 0}, 1), undefined);
  const jump = jumpOrcaSessionPage(initial, first, 3);
  assert.ok(jump);
  assert.deepEqual(jump, {...initial, snapshot: first.snapshot, page: 3});
  const receipt = orcaListReceipt(first, undefined, 1000);
  const last = await readOrcaSessions(f.root, jump);
  assert.equal(last.status, 'available');
  assert.equal(orcaPageSummary(jump.page, last), '총 101건 중 101~101번째');
  assert.equal(orcaListReceipt(last, receipt, 2000)?.fetchedAt, 1000);
  assert.deepEqual(jumpOrcaSessionPage(jump, last, 1), {...initial, snapshot: first.snapshot});
  assert.equal(jumpOrcaSessionPage(jump, {status: 'expired'}, 1), undefined);
  assert.deepEqual(restartOrcaSessionPage(jump.kind, jump.provider), initial);
});

test('Orca list keeps the empty snapshot receipt time until refresh or expiry', () => {
  const empty: OrcaSessionPage = {status: 'available', total: 0, sessions: [], hasNext: false, snapshot: 'first'};
  const first = orcaListReceipt(empty, undefined, 1000);
  assert.equal(first?.fetchedAt, 1000);
  const reopened = orcaListReceipt(empty, first, 2000);
  assert.equal(reopened?.fetchedAt, 1000);
  const failed = orcaListReceipt({status: 'unavailable'}, reopened, 2500);
  assert.equal(failed?.fetchedAt, 1000);
  const refreshed = orcaListReceipt({...empty, snapshot: 'new', hasNext: true}, failed, 3000);
  assert.equal(refreshed?.fetchedAt, 3000);
  const next = orcaListReceipt({...empty, snapshot: 'new'}, refreshed, 4000);
  assert.equal(next?.fetchedAt, 3000);
  assert.equal(orcaListReceipt({status: 'expired'}, next, 5000), undefined);
});

test('Orca empty filtered catalog keeps its first result after closing and reopening', async t => {
  const f = fixture(t);
  f.record.run('worker', metadata('codex', timestamp));
  f.dispatch.run('worker', localDispatch);
  const initial = restartOrcaSessionPage('bot');
  const first = await readOrcaSessions(f.root, initial);
  assert.equal(first.status, 'available');
  assert.deepEqual(first.sessions, []);
  assert.equal(first.hasNext, false);

  f.record.run('new-bot', metadata('claude', timestamp));
  f.bot.run('new-bot');
  const reopened = continueOrcaSessionPage(initial, first);
  assert.deepEqual(await readOrcaSessions(f.root, reopened), first);
  const refreshed = await readOrcaSessions(f.root, restartOrcaSessionPage(reopened.kind));
  assert.equal(refreshed.status, 'available');
  assert.equal(refreshed.sessions.length, 1);
  assert.equal(refreshed.sessions[0].kind, 'bot');
  assert.notEqual(refreshed.snapshot, first.snapshot);
});

for (const kind of ['bot', 'worker'] as const) {
  test(`Orca ${kind} filter keeps tied rows stable across pages and refreshes after expiry`, async t => {
    const f = fixture(t);
    const size = ORCA_SESSIONS_PAGE_SIZE;
    const updated = timestamp + size;
    const fixtureId = (index: number) => `${kind}-${String(index).padStart(3, '0')}`;
    for (let index = size; index >= 0; index--) {
      const id = fixtureId(index);
      f.record.run(id, metadata('claude', updated, undefined, timestamp + index));
      if (kind === 'bot') f.bot.run(id);
      else f.dispatch.run(id, localDispatch);
    }
    f.record.run('other-kind', metadata('codex', updated + 1));
    if (kind === 'bot') f.dispatch.run('other-kind', localDispatch);
    else f.bot.run('other-kind');

    let now = timestamp;
    t.mock.method(Date, 'now', () => now);
    const initial = restartOrcaSessionPage(kind);
    const first = await readOrcaSessions(f.root, initial);
    assert.equal(first.status, 'available');
    assert.equal(first.hasNext, true);
    assert.equal(first.sessions.length, size);
    const next = continueOrcaSessionPage(initial, first, 2);
    const second = await readOrcaSessions(f.root, next);
    assert.equal(second.status, 'available');
    assert.equal(second.hasNext, false);
    assert.equal(second.sessions.length, 1);
    assert.equal(orcaPageSummary(initial.page, first), '총 51건 중 1~50번째');
    assert.equal(orcaPageSummary(next.page, second), '총 51건 중 51~51번째');
    const sessions = [...first.sessions, ...second.sessions];
    assert.ok(sessions.every(session => session.kind === kind && Date.parse(session.updatedAt) === updated));
    assert.deepEqual(sessions.map(session => Date.parse(session.createdAt) - timestamp),
      Array.from({length: size + 1}, (_, index) => index));
    assert.deepEqual(await readOrcaSessions(f.root, {...next, kind: 'all'}), {status: 'expired'});

    f.sessions.prepare('UPDATE agent_session_records SET record_json = ? WHERE session_id = ?')
      .run(metadata('claude', updated + 1), fixtureId(size));
    assert.deepEqual(await readOrcaSessions(f.root, continueOrcaSessionPage(next, second, 1)), first);
    now += 10 * 60 * 1000;
    assert.deepEqual(await readOrcaSessions(f.root, next), {status: 'expired'});
    const refreshed = await readOrcaSessions(f.root, restartOrcaSessionPage(next.kind));
    assert.equal(refreshed.status, 'available');
    assert.equal(refreshed.sessions[0].kind, kind);
    assert.equal(Date.parse(refreshed.sessions[0].updatedAt), updated + 1);
    assert.notEqual(refreshed.snapshot, first.snapshot);
  });
}

function pausedReader(root: string) {
  const script = join(root, 'paused-reader.mjs');
  const marker = join(root, 'reader-started');
  const release = join(root, 'reader-release');
  const reader = new URL('../server/orca-sessions-reader.ts', import.meta.url);
  writeFileSync(script, `
import {existsSync, renameSync, writeFileSync} from 'node:fs';
import {serveOrcaCatalog} from ${JSON.stringify(reader.href)};

serveOrcaCatalog(temporary => {
  const marker = ${JSON.stringify(marker)};
  writeFileSync(marker + '.tmp', temporary);
  renameSync(marker + '.tmp', marker);
  const gate = new Int32Array(new SharedArrayBuffer(4));
  while (!existsSync(${JSON.stringify(release)})) Atomics.wait(gate, 0, 0, 10);
});
`);
  return {
    readerFile: pathToFileURL(script),
    unpause: () => writeFileSync(release, ''),
    async started() {
      const deadline = performance.now() + 5000;
      while (!existsSync(marker) && performance.now() < deadline) await delay(10);
      return readFileSync(marker, 'utf8');
    },
  };
}

test('Orca successful read removes only its files from the copy directory', async t => {
  const f = fixture(t);
  const paused = pausedReader(f.root);
  const pending = readOrcaSessions(f.root, {page: 1}, {
    copyRoot: orcaCopyRoot(f.root), readerFile: paused.readerFile, timeoutMs: 8000,
  });
  const copy = await paused.started();
  const other = join(copy, 'unrelated');
  const nested = join(copy, 'unrelated-folder');
  mkdirSync(nested);
  writeFileSync(other, 'unrelated fixture');
  writeFileSync(join(nested, 'canary'), 'nested fixture');
  assert.ok(existsSync(join(copy, 'agent-session-domain.db')));

  paused.unpause();
  assert.equal((await pending).status, 'available');
  assert.deepEqual(readdirSync(copy).sort(), ['unrelated', 'unrelated-folder']);
  assert.equal(readFileSync(other, 'utf8'), 'unrelated fixture');
  assert.equal(readFileSync(join(nested, 'canary'), 'utf8'), 'nested fixture');
});

test('Orca reader timeout kills the reader, removes partial copies and releases the slot', async t => {
  const f = fixture(t);
  const paused = pausedReader(f.root);
  const pending = readOrcaSessions(f.root, {page: 1}, {readerFile: paused.readerFile, timeoutMs: 2000});
  const copy = await paused.started();
  assert.equal(existsSync(join(copy, 'agent-session-domain.db')), true);
  assert.deepEqual(await pending, {status: 'unavailable'});
  assert.equal(existsSync(copy), false);
  assert.equal((await readOrcaSessions(f.root, {page: 1})).status, 'available');
});

test('Orca keeps a successful read when Windows temporarily blocks copy deletion', {skip: process.platform !== 'win32'}, async t => {
  const f = fixture(t);
  f.record.run('bot', metadata('claude', timestamp));
  f.bot.run('bot');
  const paused = pausedReader(f.root);
  const pending = readOrcaSessions(f.root, {page: 1}, {
    copyRoot: orcaCopyRoot(f.root), readerFile: paused.readerFile, timeoutMs: 10000,
  });
  const copy = await paused.started();
  const lockedFile = join(copy, 'orchestration.db');
  const locker = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference = 'Stop'
    $file = [IO.File]::Open($env:OFFICE_TEST_ORCA_COPY, 'Open', 'Read', 'ReadWrite')
    try { [Console]::WriteLine('locked'); [Console]::In.ReadLine() | Out-Null }
    finally { $file.Dispose() }
  `], {windowsHide: true, env: {...process.env, OFFICE_TEST_ORCA_COPY: lockedFile}, stdio: ['pipe', 'pipe', 'inherit']});
  const closed = new Promise(resolve => locker.once('close', resolve));
  try {
    const [ready] = await once(locker.stdout, 'data', {signal: AbortSignal.timeout(5000)});
    assert.equal(String(ready).trim(), 'locked');
    await assert.rejects(unlink(lockedFile), error =>
      ['EBUSY', 'EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? ''));
    paused.unpause();
    const firstCopy = join(copy, 'agent-session-domain.db');
    const deadline = performance.now() + 5000;
    while (existsSync(firstCopy) && performance.now() < deadline) await delay(5);
    assert.equal(existsSync(firstCopy), false, 'cleanup reached the locked copy');
    await delay(125);
  } finally {
    paused.unpause();
    locker.stdin.end();
    await closed;
  }
  const result = await pending;
  assert.equal(result.status, 'available');
  assert.equal(result.sessions.length, 1);
  assert.equal(existsSync(copy), false);
});

test('Orca stale copy cleanup after Windows tree termination preserves other directories', {skip: process.platform !== 'win32'}, async t => {
  const f = fixture(t);
  const paused = pausedReader(f.root);
  const copyRoot = orcaCopyRoot(f.root);
  mkdirSync(copyRoot, {recursive: true});
  const fixtureServer = join(f.root, 'server');
  mkdirSync(fixtureServer);
  const cleanup = join(fixtureServer, 'orca-session-copies.mts');
  copyFileSync(new URL('../server/orca-session-copies.ts', import.meta.url), cleanup);
  const unrelated = join(copyRoot, 'reader-OTHER1');
  mkdirSync(unrelated);
  writeFileSync(join(unrelated, 'agent-session-domain.db'), 'unrelated fixture');
  const entry = join(f.root, 'fixture-parent.mjs');
  const api = new URL('../server/orca-sessions.ts', import.meta.url);
  writeFileSync(entry, `
import {readOrcaSessions} from ${JSON.stringify(api.href)};
await readOrcaSessions(${JSON.stringify(f.root)}, {page: 1}, {
  readerFile: new URL(${JSON.stringify(paused.readerFile.href)}),
  copyRoot: ${JSON.stringify(copyRoot)}, timeoutMs: 15000
});
`);
  const parent = fork(entry, [], {execArgv: [], stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true});
  const closed = once(parent, 'close');
  try {
    const copy = await paused.started();
    const database = join(copy, 'agent-session-domain.db');
    assert.deepEqual(readFileSync(database), readFileSync(f.sessionFile));
    removeStaleOrcaCopies(copyRoot);
    assert.equal(existsSync(database), true, 'a live reader keeps its copy');
    execFileSync('taskkill.exe', ['/T', '/F', '/PID', String(parent.pid)], {timeout: 8000, windowsHide: true, stdio: 'ignore'});
    await closed;
    assert.equal(existsSync(database), true, 'a killed parent could not run its finally block');
    execFileSync(process.execPath, ['--no-warnings', cleanup], {windowsHide: true, stdio: 'ignore'});
    assert.equal(existsSync(copy), false);
    assert.equal(readFileSync(join(unrelated, 'agent-session-domain.db'), 'utf8'), 'unrelated fixture');
    assert.equal((await readOrcaSessions(f.root, {page: 1}, {copyRoot})).status, 'available');
  } finally {
    paused.unpause();
    if (parent.exitCode === null && parent.signalCode === null) await closed;
  }
});

test('Orca immediate reopen succeeds while a disconnected HTTP read releases the slot', async t => {
  const f = fixture(t);
  f.record.run('first-bot', metadata('claude', timestamp));
  f.bot.run('first-bot');
  const paused = pausedReader(f.root);
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const port = (server.address() as {port: number}).port;
  const route = `http://127.0.0.1:${port}${ORCA_SESSIONS_PATH}`;
  const headers = {'sec-fetch-site': 'same-origin'};
  let notifyDisconnect!: () => void;
  const disconnected = new Promise<void>(resolve => { notifyDisconnect = resolve; });
  let reads = 0;
  const http = createMemoryHttp({
    port, distRoot: f.root, snapshot: () => { throw Error('No snapshot requested'); }, after: () => [],
    orcaSessions: (request, signal) => {
      if (++reads === 1) {
        signal.addEventListener('abort', notifyDisconnect, {once: true});
        return readOrcaSessions(f.root, request, {signal, readerFile: paused.readerFile, timeoutMs: 8000});
      }
      return readOrcaSessions(f.root, request, {signal});
    },
  });
  server.on('request', http.handle);
  const controller = new AbortController();
  const first = assert.rejects(fetch(route, {headers, signal: controller.signal}), {name: 'AbortError'});
  const copy = await paused.started();
  controller.abort();
  await first;
  await disconnected;
  const reopened = await fetch(route, {headers, signal: AbortSignal.timeout(5000)});
  const result = await reopened.json() as OrcaSessionPage;
  assert.equal(result.status, 'available');
  assert.equal(result.sessions.length, 1);
  assert.equal(existsSync(copy), false);
});

test('Orca catalog HTTP reads only the operator view and lets snapshot and SSE respond during a read', async t => {
  const f = fixture(t);
  const fixtureId = (index: number) => `PRIVATE_WORKER_${String(index).padStart(3, '0')}`;
  for (let index = 0; index <= ORCA_SESSIONS_PAGE_SIZE; index++) {
    const id = fixtureId(index);
    f.record.run(id, metadata('codex', timestamp + Math.max(index, 1), undefined, timestamp + index));
    f.dispatch.run(id, localDispatch);
  }
  let now = timestamp;
  t.mock.method(Date, 'now', () => now);
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const port = (server.address() as {port: number}).port;
  const snapshot: Snapshot = {
    workspaceRoot: 'fixture', projects: [], sessions: [], events: [], lastSeq: 0,
    observer: {mode: 'rollout', status: 'watching', files: 0, parseErrors: 0, unsupported: 0, codexHome: '', scope: ''},
  };
  let reads = 0;
  const paused = pausedReader(f.root);
  let notifyOverlap!: () => void;
  const overlap = new Promise<void>(resolve => { notifyOverlap = resolve; });
  const http = createMemoryHttp({
    port, distRoot: f.root, snapshot: () => snapshot, after: () => [],
    orcaSessions: (request, signal) => {
      reads++;
      if (reads === 2) notifyOverlap();
      return readOrcaSessions(f.root, request, reads === 1 ? {signal, readerFile: paused.readerFile, timeoutMs: 8000} : {signal});
    },
  });
  server.on('request', http.handle);
  const base = `http://127.0.0.1:${port}`;
  const route = base + ORCA_SESSIONS_PATH;
  const headers = {'sec-fetch-site': 'same-origin'};
  assert.equal((await fetch(route)).status, 403);
  assert.equal((await fetch(route + '?kind=bot')).status, 403);
  assert.equal((await fetch(route, {headers, method: 'HEAD'})).status, 200);
  assert.equal((await fetch(route, {headers, method: 'POST'})).status, 405);
  assert.equal((await fetch(route + '?page=-1', {headers})).status, 400);
  assert.equal((await fetch(route + '?kind=unknown', {headers})).status, 400);
  assert.equal((await fetch(route + '?provider=unknown', {headers})).status, 400);
  assert.equal((await fetch(route + '?page=2', {headers})).status, 400);
  assert.equal((await fetch(route + '?page=2&snapshot=invalid', {headers})).status, 400);
  assert.equal((await fetch(route, {headers: {...headers, origin: 'https://invalid.example'}})).status, 403);
  assert.equal(reads, 0);
  let listResponded = false;
  const pending = fetch(route, {headers}).then(response => {
    listResponded = true;
    return response;
  });
  const copy = await paused.started();
  assert.equal(existsSync(join(copy, 'agent-session-domain.db')), true);
  const overlapping = fetch(route + '?kind=bot', {headers});
  await overlap;
  assert.deepEqual(await (await fetch(route, {headers})).json(), {status: 'unavailable'});
  const state = await (await fetch(base + '/api/snapshot', {headers})).json();
  assert.equal(state.sessions.length, 0);
  assert.equal(state.lastSeq, 0);
  const events = await fetch(base + '/api/events', {headers, signal: AbortSignal.timeout(3000)});
  assert.match(events.headers.get('content-type') ?? '', /^text\/event-stream/);
  const stream = events.body!.getReader();
  try {
    let frame = '';
    const decoder = new TextDecoder();
    while (!frame.includes('\n\n')) {
      const {value, done} = await stream.read();
      assert.equal(done, false);
      frame += decoder.decode(value, {stream: true});
    }
    assert.match(frame, /event: snapshot\ndata: /);
  } finally {
    await stream.cancel();
  }
  assert.equal(listResponded, false);
  paused.unpause();
  const response = await pending;
  const bots = await (await overlapping).json() as OrcaSessionPage;
  assert.equal(bots.status, 'available');
  assert.deepEqual(bots.sessions, []);
  assert.equal(bots.hasNext, false);
  assert.equal(existsSync(copy), false);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const first = await response.json() as OrcaSessionPage;
  assert.equal(first.status, 'available');
  assert.equal(first.sessions[0].kind, 'worker');
  assert.equal(first.hasNext, true);
  assert.ok(first.snapshot);
  assert.equal(reads, 3);
  assert.equal((await fetch(`${route}?kind=worker&snapshot=${bots.snapshot}`, {headers})).status, 410);
  assert.equal((await fetch(`${route}?kind=bot&provider=codex&snapshot=${bots.snapshot}`, {headers})).status, 410);

  const getPage = ({page, snapshot}: OrcaSessionPageRequest) => {
    const params = new URLSearchParams({page: String(page)});
    if (snapshot) params.set('snapshot', snapshot);
    return fetch(`${route}?${params}`, {headers});
  };
  const updated = timestamp + ORCA_SESSIONS_PAGE_SIZE + 1;
  f.sessions.prepare('UPDATE agent_session_records SET record_json = ? WHERE session_id = ?')
    .run(metadata('codex', updated, undefined, timestamp + 1), fixtureId(1));
  f.record.run('PRIVATE_NEW_BOT', metadata('claude', updated + 1, undefined, updated + 1));
  f.bot.run('PRIVATE_NEW_BOT');

  const reopened = continueOrcaSessionPage({page: 1}, first);
  assert.deepEqual(await (await getPage(reopened)).json(), first);
  const retried = continueOrcaSessionPage(reopened, {status: 'unavailable'});
  assert.deepEqual(await (await getPage(retried)).json(), first);
  const next = continueOrcaSessionPage(reopened, first, 2);
  const second = await (await getPage(next)).json() as OrcaSessionPage;
  assert.equal(second.status, 'available');
  assert.equal(second.hasNext, false);
  assert.equal(second.snapshot, first.snapshot);
  const indices = Array.from({length: ORCA_SESSIONS_PAGE_SIZE - 1}, (_, index) => ORCA_SESSIONS_PAGE_SIZE - index);
  const created = (sessions: {createdAt: string}[]) => sessions.map(session => Date.parse(session.createdAt) - timestamp);
  assert.deepEqual(created([...first.sessions, ...second.sessions]), [...indices, 0, 1]);
  assert.equal(first.sessions.at(-1)?.updatedAt, second.sessions[0].updatedAt);
  assert.deepEqual(await (await getPage(continueOrcaSessionPage(next, second))).json(), second);
  assert.deepEqual(await (await getPage(continueOrcaSessionPage(next, second, 1))).json(), first);
  assert.doesNotMatch(JSON.stringify([first, second]), /PRIVATE_|session_id|sessionId/);
  assert.equal((await fetch(`${route}?page=2&snapshot=${first.snapshot}`)).status, 403);

  now += 10 * 60 * 1000;
  const expired = await getPage(reopened);
  assert.equal(expired.status, 410);
  assert.deepEqual(await expired.json(), {status: 'expired'});
  assert.equal((await getPage(continueOrcaSessionPage(reopened, {status: 'expired'}))).status, 410);
  const refreshed = await (await getPage({page: 1})).json() as OrcaSessionPage;
  assert.equal(refreshed.status, 'available');
  assert.notEqual(refreshed.snapshot, first.snapshot);
  const refreshedSecond = await (await getPage(continueOrcaSessionPage({page: 1}, refreshed, 2))).json() as OrcaSessionPage;
  assert.equal(refreshedSecond.status, 'available');
  assert.deepEqual(created([...refreshed.sessions, ...refreshedSecond.sessions]),
    [ORCA_SESSIONS_PAGE_SIZE + 2, 1, ...indices, 0]);
});
