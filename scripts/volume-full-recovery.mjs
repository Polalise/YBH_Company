import assert from 'node:assert/strict';
import { appendFileSync, closeSync, constants, mkdirSync, mkdtempSync, openSync, statfsSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { Collector } from '../server/collector.ts';
import { Store } from '../server/store.ts';

const [volume, input] = process.argv.slice(2);
assert.match(volume ?? '', /^\/dev\/shm\/ybh-volume\.[a-zA-Z0-9]+\/volume$/);
assert.match(input ?? '', /^\/tmp\/ybh-input\.[a-zA-Z0-9]+$/);
const device = execFileSync('findmnt', ['-n', '-o', 'SOURCE', '--mountpoint', volume], { encoding: 'utf8' }).trim();
assert.match(device, /^\/dev\/loop\d+$/);
assert.equal(execFileSync('losetup', ['-n', '-O', 'BACK-FILE', device], { encoding: 'utf8' }).trim(), join(volume, '..', 'disk.img'));
const capacity = statfsSync(volume);
assert.equal(capacity.type, 0xef53);
assert(capacity.blocks * capacity.bsize <= 32 * 1024 * 1024);
const free = () => statfsSync(volume).bavail * capacity.bsize;

function fill(file) {
  const before = free();
  assert(before > 0);
  const block = Buffer.alloc(capacity.bsize);
  const fd = openSync(file, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_SYNC);
  try {
    assert.throws(() => {
      for (let n = 0; n <= capacity.blocks; n++) assert.equal(writeSync(fd, block), block.length);
    }, { code: 'ENOSPC' });
  } finally {
    closeSync(fd);
  }
  assert.equal(free(), 0);
  return before;
}

for (const reopen of [false, true]) {
  const root = mkdtempSync(join(input, 'source-'));
  const codex = join(root, 'codex');
  const claude = join(root, 'claude');
  const inbox = join(root, 'inbox');
  const project = join(root, 'project');
  for (const dir of [join(codex, 'sessions'), join(claude, 'projects'), inbox, project]) mkdirSync(dir, { recursive: true });
  const file = join(codex, 'sessions', 'rollout-target.jsonl');
  const at = new Date().toISOString();
  const row = payload => JSON.stringify({ type: 'event_msg', timestamp: at, payload }) + '\n';
  writeFileSync(file, JSON.stringify({ type: 'session_meta', payload: { id: 'target', cwd: project, timestamp: at } }) + '\n' +
    row({ type: 'task_started', turn_id: 'turn' }), { flag: 'wx' });
  const config = { workspaceRoot: root, projects: [{ id: 'p', root: project, name: 'p', enabled: true, floor: 1, color: '#123456' }],
    observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 86400000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
  const dir = mkdtempSync(join(volume, 'db-'));
  const db = join(dir, 'fixture.sqlite');
  const filler = join(dir, 'filler');
  const board = { revision: 7, tasks: [], collaborations: [] };
  let store = new Store(db);
  function observe() {
    const collector = new Collector(config, store, () => {}, codex, claude, inbox);
    collector.workCatalog = async () => ({ sessions: [], state: { status: 'watching', sessions: 0 } });
    return collector;
  }
  let collector = observe();
  try {
    store.saveBoard(board);
    await collector.poll();
    const initial = store.after(0);
    assert.equal(initial.length, 1);
    const sessions = store.sessions();
    assert.equal(store.db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get().busy, 0);
    const before = fill(filler);
    appendFileSync(file, row({ type: 'item_started', turn_id: 'turn', item: { type: 'CommandExecution', id: 'call', command: 'echo fixture' } }));
    let sqliteCode;
    const append = store.append.bind(store);
    store.append = (...args) => {
      try { return append(...args); } catch (error) { sqliteCode = error.errcode; throw error; }
    };
    await collector.poll();
    assert.equal(sqliteCode & 255, 13);
    const health = collector.snapshot().observer;
    assert.equal(health.status, 'error');
    assert(health.health.local.issues.includes('storage-retry'));
    assert.equal(store.db.isTransaction, false);
    assert.deepEqual(store.after(0), initial);
    assert.deepEqual(store.sessions(), sessions);
    assert.deepEqual(store.board(), board);

    unlinkSync(filler);
    const released = free();
    assert(released > 0);
    if (reopen) {
      await collector.stop();
      store.close();
      store = new Store(db);
      collector = observe();
    }
    await collector.poll();
    assert.equal(collector.snapshot().observer.status, 'watching');
    const recovered = store.after(0);
    assert.equal(recovered.length, 2);
    assert.deepEqual(recovered[0], initial[0]);
    assert.equal(recovered[1].toolId, 'call');
    await collector.poll();
    assert.deepEqual(store.after(0), recovered);
    await collector.stop();
    store.close();
    store = new Store(db);
    assert.deepEqual(store.after(0), recovered);
    assert.equal(store.sessions()[0].activeTools.call, 'executing');
    assert.deepEqual(store.board(), board);
    assert.equal(store.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    console.log(JSON.stringify({ reopen, before, exhausted: 0, released, sqliteCode, events: recovered.length, integrity: 'ok' }));
  } finally {
    await collector.stop();
    store.close();
  }
}
